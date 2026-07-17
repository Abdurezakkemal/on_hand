import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth, apiFetch } from '../../lib/useAuth';
import TrustScoreBar from '../../components/TrustScoreBar';
import DatePicker from 'react-datepicker';

const STATUS_BADGE = {
  approved:    { className: 'badge-verified', label: '✓ Verified' },
  pending:     { className: 'badge-pending',  label: '⏳ Pending' },
  rejected:    { className: 'badge-rejected', label: '✗ Not verified' },
  unsubmitted: { className: 'badge-status',   label: 'Not verified' },
};

function renderStars(avg) {
  if (avg == null) return null;
  const full  = Math.floor(avg);
  const half  = avg - full >= 0.5;
  const empty = 5 - full - (half ? 1 : 0);
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(empty);
}

function SkeletonDetail() {
  return (
    <div className="card">
      <div className="provider-hero">
        <div className="skeleton" style={{ width: 72, height: 72, borderRadius: 14 }} />
        <div style={{ flex: 1 }}>
          <div className="skeleton skeleton-title" style={{ width: '50%' }} />
          <div className="skeleton skeleton-sub" style={{ width: '30%', marginTop: 8 }} />
        </div>
      </div>
      <div className="skeleton skeleton-bar" style={{ marginTop: 16 }} />
    </div>
  );
}

export default function ProviderDetail() {
  const router = useRouter();
  const { id } = router.query;
  const { user, loading: authLoading } = useAuth();

  const [provider, setProvider]   = useState(null);
  const [reviews, setReviews]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');

  const [showRequestForm, setShowRequestForm] = useState(false);
  const [message, setMessageText]             = useState('');
  // scheduledDate holds a JS Date object (for DatePicker), or null.
  // We convert to ISO string only when submitting to the API.
  const [scheduledDate, setScheduledDate]     = useState(null);
  const [sending, setSending]                 = useState(false);
  const [sendError, setSendError]             = useState('');
  const [sendSuccess, setSendSuccess]         = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    // Redirect admins to their dashboard
    if (user.isAdmin) {
      router.push('/admin/verifications');
      return;
    }
    if (!id) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, id]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/api/providers/${id}`);
      setProvider(data.provider);
      setReviews(data.reviews || []);
    } catch (err) {
      setError(err.message || 'Failed to load provider');
    } finally {
      setLoading(false);
    }
  };

  const handleSendRequest = async (e) => {
    e.preventDefault();
    setSendError('');
    setSendSuccess('');
    if (!scheduledDate) { setSendError('Pick a date and time for the job.'); return; }
    setSending(true);
    try {
      await apiFetch('/api/requests', {
        method: 'POST',
        // Convert the Date object to ISO string for the API — same format as before.
        body: JSON.stringify({ providerId: id, message, category: provider.category, scheduledDate: scheduledDate.toISOString() }),
      });
      setSendSuccess('Request sent! Track it under "My Requests".');
      setMessageText('');
      setScheduledDate(null);
      // Bug 2 fix: close the form after success but DON'T hide the "Send Service Request" button.
      // The API has no restriction on multiple pending requests to the same provider, so the
      // customer should be able to send another request if they want to.
      setShowRequestForm(false);
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  };

  if (authLoading || loading) return <SkeletonDetail />;
  if (error)   return <p className="error-text">⚠ {error}</p>;
  if (!provider) return null;

  const statusInfo = STATUS_BADGE[provider.verificationStatus] || STATUS_BADGE.unsubmitted;
  const canRequest = user && user.role === 'customer' && user.id !== provider.id;
  const initial    = (provider.name || '?')[0].toUpperCase();

  return (
    <>
      {/* ── Provider header card ─────────────────────────── */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, marginBottom: 'var(--space-4)' }}>
          <div className="provider-hero" style={{ marginBottom: 0, flex: 1 }}>
            <div className="provider-hero-avatar">{initial}</div>
            <div className="provider-hero-info">
              <h1>
                {provider.name}
                <span className={`badge ${statusInfo.className}`}>{statusInfo.label}</span>
              </h1>
              <p className="muted">
                {provider.category || 'Uncategorized'}
                {provider.location ? ` · 📍 ${provider.location}` : ''}
              </p>
            </div>
          </div>
          {/* Fix 5: Refresh button */}
          <button className="btn secondary" onClick={load} style={{ fontSize: 13, flexShrink: 0 }}>
            ↻ Refresh
          </button>
        </div>

        {provider.bio && (
          <p style={{ color: 'var(--color-text-2)', marginBottom: 'var(--space-5)', fontSize: 15 }}>
            {provider.bio}
          </p>
        )}

        {/* Trust Score — visual centrepiece */}
        <TrustScoreBar score={provider.trustScore} large />

        <div
          style={{
            display: 'flex',
            gap: 'var(--space-4)',
            marginTop: 'var(--space-3)',
            flexWrap: 'wrap',
          }}
        >
          <span className="muted">
            {provider.completedJobs} completed job{provider.completedJobs === 1 ? '' : 's'}
          </span>
          <span className="muted">
            {provider.repeatCustomers} repeat customer{provider.repeatCustomers === 1 ? '' : 's'}
          </span>
          {provider.avgRating != null && (
            <div className="avg-rating">
              <span className="avg-rating-stars">{renderStars(provider.avgRating)}</span>
              <span className="avg-rating-value">{provider.avgRating.toFixed(1)}</span>
              <span className="avg-rating-count">({reviews.length} review{reviews.length === 1 ? '' : 's'})</span>
            </div>
          )}
        </div>

        <hr className="divider" />

        {/* Bug 2 fix: always show the "Send Service Request" button for eligible customers.
            sendSuccess is displayed BELOW the button, not instead of it, so they can send another. */}
        {canRequest && !showRequestForm && (
          <div className="btn-row">
            <button
              id="send-request-btn"
              className="btn"
              onClick={() => { setSendSuccess(''); setSendError(''); setShowRequestForm(true); }}
            >
              Send Service Request
            </button>
          </div>
        )}

        {/* Fix 7: relabelled Message field with logistics-focused label + placeholder */}
        {canRequest && showRequestForm && (
          <form onSubmit={handleSendRequest} style={{ marginTop: 'var(--space-4)' }}>
            <div className="form-group">
              <label htmlFor="req-message">
                Message to provider{' '}
                <span className="muted" style={{ fontWeight: 400 }}>
                  (include your address, budget, and any other details they&apos;ll need)
                </span>
              </label>
              <textarea
                id="req-message"
                value={message}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="e.g. 123 Main St, Apt 4 — need 2 rooms cleaned, budget around $80, please bring supplies."
                rows={4}
              />
            </div>
            <div className="form-group">
              <label htmlFor="req-date">Proposed date &amp; time</label>
              <DatePicker
                id="req-date"
                selected={scheduledDate}
                onChange={(date) => setScheduledDate(date)}
                showTimeSelect
                timeFormat="HH:mm"
                timeIntervals={15}
                dateFormat="MMMM d, yyyy h:mm aa"
                placeholderText="Pick a date and time…"
                minDate={new Date()}
                required
                className="datepicker-input"
                popperPlacement="bottom-start"
                autoComplete="off"
              />
            </div>
            {sendError && <p className="error-text">⚠ {sendError}</p>}
            <div className="btn-row">
              <button className="btn" type="submit" disabled={sending}>
                {sending ? 'Sending…' : 'Send Request'}
              </button>
              <button
                className="btn secondary"
                type="button"
                onClick={() => setShowRequestForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {sendSuccess && <p className="success-text" style={{ marginTop: 'var(--space-3)' }}>✓ {sendSuccess}</p>}
        {!user && (
          <p className="muted" style={{ marginTop: 'var(--space-3)' }}>
            Log in as a customer to send a request.
          </p>
        )}
      </div>

      {/* ── Reviews ──────────────────────────────────────── */}
      <div className="section-header" style={{ marginTop: 'var(--space-6)' }}>
        <h2>Reviews ({reviews.length})</h2>
      </div>

      {reviews.length === 0 && (
        <div className="empty-state" style={{ padding: 'var(--space-8) 0' }}>
          <div className="empty-state-icon">💬</div>
          <h3>No reviews yet</h3>
          <p>Reviews from customers who have completed jobs will appear here.</p>
        </div>
      )}

      {reviews.map((r) => (
        <div key={r.id} className="review-card">
          <div className="review-stars">
            {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}
          </div>
          <div className="review-meta">
            {new Date(r.createdAt).toLocaleDateString()}
          </div>
          {r.comment && <p className="review-comment">{r.comment}</p>}
        </div>
      ))}
    </>
  );
}
