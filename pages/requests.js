import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth, apiFetch } from '../lib/useAuth';

function formatDate(d) {
  return new Date(d).toLocaleString(undefined, {
    dateStyle: 'medium', timeStyle: 'short',
  });
}

function StatusBadge({ status }) {
  return <span className={`badge status-${status}`}>{status}</span>;
}

function SkeletonCard() {
  return (
    <div className="card">
      <div className="skeleton skeleton-title" style={{ width: '55%' }} />
      <div className="skeleton skeleton-sub" style={{ marginTop: 8, width: '35%' }} />
      <div className="skeleton skeleton-line" style={{ marginTop: 16, width: '80%' }} />
    </div>
  );
}

// Fix 8: display the other party's phone once a request is accepted/completed.
function ContactInfo({ name, phone, status }) {
  if (!phone || (status !== 'accepted' && status !== 'completed')) return null;
  return (
    <div
      style={{
        marginTop: 'var(--space-3)',
        padding: 'var(--space-3) var(--space-4)',
        background: 'var(--color-surface-2)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        fontSize: 14,
      }}
    >
      <p style={{ margin: 0, fontWeight: 600 }}>📞 Contact {name}: {phone}</p>
      <p className="muted" style={{ margin: '4px 0 0', fontSize: 12 }}>
          Now that this request is accepted, contact them directly to confirm the exact address, price, and timing.
        </p>
    </div>
  );
}

// Clickable star rating (1-5). Hover previews a rating; click locks it in.
// The parent controls `value` (integer 1-5) and receives updates via `onChange(n)`.
function StarRating({ value, onChange }) {
  const [hovered, setHovered] = useState(null);
  const display = hovered ?? value;
  return (
    <div
      role="group"
      aria-label="Rating"
      style={{ display: 'flex', gap: 4, cursor: 'pointer', fontSize: 28, userSelect: 'none' }}
      onMouseLeave={() => setHovered(null)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          role="radio"
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          aria-checked={value === n}
          tabIndex={0}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHovered(n)}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onChange(n)}
          style={{
            color: n <= display ? '#f5a623' : 'var(--color-border)',
            transition: 'color 0.1s ease',
            lineHeight: 1,
          }}
        >
          ★
        </span>
      ))}
      <span style={{ fontSize: 13, color: 'var(--color-text-3)', alignSelf: 'center', marginLeft: 6 }}>
        {display} / 5
      </span>
    </div>
  );
}

function ReviewForm({ requestId, onDone }) {
  const [rating, setRating]       = useState(5);
  const [comment, setComment]     = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]         = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ serviceRequestId: requestId, rating, comment }),
      });
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      style={{
        marginTop: 'var(--space-4)',
        background: 'var(--color-surface-2)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        padding: 'var(--space-4)',
      }}
    >
      <div className="form-group">
        <label>Rating</label>
        <StarRating value={rating} onChange={setRating} />
      </div>
      <div className="form-group">
        <label htmlFor={`comment-${requestId}`}>Comment</label>
        <textarea
          id={`comment-${requestId}`}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="How did it go?"
        />
      </div>
      {error && <p className="error-text">⚠ {error}</p>}
      <button className="btn" type="submit" disabled={submitting}>
        {submitting ? 'Submitting…' : 'Leave Review'}
      </button>
    </form>
  );
}

export default function Requests() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [sent, setSent]       = useState([]);
  const [received, setReceived] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [actionError, setActionError] = useState('');
  const [reviewingId, setReviewingId] = useState(null);

  // Fix 5: polling interval ref so we can clear it on unmount
  const pollRef = useRef(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push('/login'); return; }
    load();

    // Fix 5: poll every 15 seconds
    pollRef.current = setInterval(() => {
      load(/* silent */ true);
    }, 15000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  // silent=true suppresses the loading spinner (used by the poller)
  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/api/requests');
      setSent(data.sent || []);
      setReceived(data.received || []);
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const doAction = async (id, action) => {
    setActionError('');
    try {
      await apiFetch(`/api/requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      load(true);
    } catch (err) {
      setActionError(err.message);
    }
  };

  if (authLoading || loading) {
    return (
      <>
        <h1>My Requests</h1>
        {[1, 2, 3].map((n) => <SkeletonCard key={n} />)}
      </>
    );
  }

  const now = new Date();
  // Fix 4: derive the view from role, no tab bar
  const isProvider = user && user.role === 'provider';

  // Fix 5: Refresh button header shared by both views
  const header = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 'var(--space-2)' }}>
      <h1 style={{ margin: 0 }}>My Requests</h1>
      <button className="btn secondary" onClick={() => load()} style={{ fontSize: 13 }}>
        ↻ Refresh
      </button>
    </div>
  );

  return (
    <>
      {header}
      <p className="subtitle">
        {isProvider ? 'Service requests you\'ve received from customers.' : 'Service requests you\'ve sent to providers.'}
      </p>

      {error       && <p className="error-text">⚠ {error}</p>}
      {actionError && <p className="error-text">⚠ {actionError}</p>}

      {/* ── Fix 4: Providers see received only ─────────────── */}
      {isProvider && (
        <>
          {received.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon">📥</div>
              <h3>No requests received yet</h3>
              <p>When customers send you service requests, they&apos;ll appear here.</p>
            </div>
          )}
          {received.map((r) => {
            const canCancel = r.status === 'accepted' && new Date(r.scheduledDate) > now;
            return (
              <div key={r.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                  <h3>{r.customerName}</h3>
                  <StatusBadge status={r.status} />
                </div>
                <p className="muted" style={{ marginTop: 4 }}>
                  Scheduled: {formatDate(r.scheduledDate)}
                </p>
                {r.message && (
                  <p style={{ fontSize: 14, color: 'var(--color-text-2)', marginTop: 8 }}>
                    {r.message}
                  </p>
                )}
                {/* Fix 8: show customer phone once accepted/completed */}
                <ContactInfo name={r.customerName} phone={r.otherPartyPhone} status={r.status} />
                <div className="btn-row">
                  {r.status === 'pending' && (
                    <>
                      <button className="btn success" onClick={() => doAction(r.id, 'accept')}>
                        ✓ Accept
                      </button>
                      <button className="btn danger" onClick={() => doAction(r.id, 'decline')}>
                        ✗ Decline
                      </button>
                    </>
                  )}
                  {canCancel && (
                    <button className="btn secondary" onClick={() => doAction(r.id, 'cancel')}>
                      Cancel
                    </button>
                  )}
                  {r.status === 'accepted' && (
                    <span className="muted">Waiting for customer to mark complete.</span>
                  )}
                </div>
              </div>
            );
          })}
        </>
      )}

      {/* ── Fix 4: Customers see sent only ─────────────────── */}
      {!isProvider && (
        <>
          {sent.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon">📤</div>
              <h3>No requests sent yet</h3>
              <p>Browse providers and send your first service request.</p>
            </div>
          )}
          {sent.map((r) => {
            const canCancel  = r.status === 'accepted' && new Date(r.scheduledDate) > now;
            const canComplete = r.status === 'accepted' && new Date(r.scheduledDate) <= now;
            return (
              <div key={r.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                  <h3>{r.providerName}</h3>
                  <StatusBadge status={r.status} />
                </div>
                <p className="muted" style={{ marginTop: 4 }}>
                  Scheduled: {formatDate(r.scheduledDate)}
                </p>
                {r.message && (
                  <p style={{ fontSize: 14, color: 'var(--color-text-2)', marginTop: 8 }}>
                    {r.message}
                  </p>
                )}
                {/* Fix 8: show provider phone once accepted/completed */}
                <ContactInfo name={r.providerName} phone={r.otherPartyPhone} status={r.status} />
                <div className="btn-row">
                  {canCancel && (
                    <button className="btn secondary" onClick={() => doAction(r.id, 'cancel')}>
                      Cancel
                    </button>
                  )}
                  {canComplete && (
                    <button className="btn success" onClick={() => doAction(r.id, 'complete')}>
                      ✓ Mark Complete
                    </button>
                  )}
                  {r.status === 'accepted' && !canComplete && (
                    <span className="muted">Can be marked complete after the scheduled date.</span>
                  )}
                </div>
                {r.status === 'completed' && !r.hasReview && (
                  reviewingId === r.id ? (
                    <ReviewForm
                      requestId={r.id}
                      onDone={() => { setReviewingId(null); load(true); }}
                    />
                  ) : (
                    <div className="btn-row">
                      <button className="btn secondary" onClick={() => setReviewingId(r.id)}>
                        💬 Leave a Review
                      </button>
                    </div>
                  )
                )}
                {r.status === 'completed' && r.hasReview && (
                  <p className="success-text">✓ You&apos;ve reviewed this job.</p>
                )}
              </div>
            );
          })}
        </>
      )}
    </>
  );
}
