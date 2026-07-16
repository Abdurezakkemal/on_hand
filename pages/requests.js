import { useEffect, useState } from 'react';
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
        <label htmlFor={`rating-${requestId}`}>Rating</label>
        <select
          id={`rating-${requestId}`}
          value={rating}
          onChange={(e) => setRating(Number(e.target.value))}
        >
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {'★'.repeat(n)}{'☆'.repeat(5 - n)} ({n} star{n === 1 ? '' : 's'})
            </option>
          ))}
        </select>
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
  const [tab, setTab]         = useState('sent');
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [actionError, setActionError] = useState('');
  const [reviewingId, setReviewingId] = useState(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push('/login'); return; }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/api/requests');
      setSent(data.sent || []);
      setReceived(data.received || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const doAction = async (id, action) => {
    setActionError('');
    try {
      await apiFetch(`/api/requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      load();
    } catch (err) {
      setActionError(err.message);
    }
  };

  if (authLoading || loading) {
    return (
      <>
        <h1>My Requests</h1>
        <div className="tabs" style={{ marginBottom: 'var(--space-5)' }}>
          <button className="active">Sent</button>
          <button>Received</button>
        </div>
        {[1, 2, 3].map((n) => <SkeletonCard key={n} />)}
      </>
    );
  }

  const now = new Date();

  return (
    <>
      <h1>My Requests</h1>
      <p className="subtitle">Requests you&apos;ve sent and requests you&apos;ve received.</p>

      <div className="tabs">
        <button
          id="tab-sent"
          className={tab === 'sent' ? 'active' : ''}
          onClick={() => setTab('sent')}
        >
          Sent ({sent.length})
        </button>
        <button
          id="tab-received"
          className={tab === 'received' ? 'active' : ''}
          onClick={() => setTab('received')}
        >
          Received ({received.length})
        </button>
      </div>

      {error       && <p className="error-text">⚠ {error}</p>}
      {actionError && <p className="error-text">⚠ {actionError}</p>}

      {/* ── Sent tab ───────────────────────────────────────── */}
      {tab === 'sent' && (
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
                      onDone={() => { setReviewingId(null); load(); }}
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

      {/* ── Received tab ───────────────────────────────────── */}
      {tab === 'received' && (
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
    </>
  );
}
