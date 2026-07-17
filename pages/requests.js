import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth, apiFetch } from '../lib/useAuth';

const HISTORY_STATUSES = ['completed', 'cancelled', 'declined'];

function formatDate(d) {
  return new Date(d).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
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

function ContactInfo({ name, phone, status }) {
  if (!phone || (status !== 'accepted' && status !== 'completed')) return null;
  return (
    <div className="contact-info">
      <p>Contact {name}: {phone}</p>
      <span>Use this after acceptance to confirm address, price, and timing.</span>
    </div>
  );
}

function StarRating({ value, onChange }) {
  const [hovered, setHovered] = useState(null);
  const display = hovered ?? value;
  return (
    <div
      role="radiogroup"
      aria-label="Rating"
      className="star-rating"
      onMouseLeave={() => setHovered(null)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          aria-checked={value === n}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHovered(n)}
          className={n <= display ? 'active' : ''}
        >
          *
        </button>
      ))}
      <span>{display} / 5</span>
    </div>
  );
}

function ReviewForm({ requestId, onDone }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
    <form onSubmit={submit} className="inline-form">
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
      {error && <p className="error-text">Warning: {error}</p>}
      <button className="btn" type="submit" disabled={submitting}>
        {submitting ? 'Submitting...' : 'Leave Review'}
      </button>
    </form>
  );
}

function RequestCard({ request, role, now, onAction, reviewingId, setReviewingId, onReviewDone }) {
  const isCustomer = role === 'customer';
  const displayName = isCustomer ? request.providerName : request.customerName;
  const canCancel = request.status === 'accepted' && new Date(request.scheduledDate) > now;
  const canComplete = isCustomer && request.status === 'accepted' && new Date(request.scheduledDate) <= now;

  return (
    <div className="card request-card">
      <div className="request-card-header">
        <div>
          <p className="eyebrow">{isCustomer ? 'Provider' : 'Customer'}</p>
          <h3>{displayName}</h3>
        </div>
        <StatusBadge status={request.status} />
      </div>
      <p className="muted">Scheduled: {formatDate(request.scheduledDate)}</p>
      {request.message && <p className="request-message">{request.message}</p>}
      <ContactInfo name={displayName} phone={request.otherPartyPhone} status={request.status} />

      <div className="btn-row">
        {!isCustomer && request.status === 'pending' && (
          <>
            <button className="btn success" onClick={() => onAction(request.id, 'accept')}>Accept</button>
            <button className="btn danger" onClick={() => onAction(request.id, 'decline')}>Decline</button>
          </>
        )}
        {canCancel && (
          <button className="btn secondary" onClick={() => onAction(request.id, 'cancel')}>Cancel</button>
        )}
        {canComplete && (
          <button className="btn success" onClick={() => onAction(request.id, 'complete')}>Mark Complete</button>
        )}
        {isCustomer && request.status === 'accepted' && !canComplete && (
          <span className="muted">Can be marked complete after the scheduled date.</span>
        )}
        {!isCustomer && request.status === 'accepted' && (
          <span className="muted">Waiting for the customer to mark complete.</span>
        )}
      </div>

      {isCustomer && request.status === 'completed' && !request.hasReview && (
        reviewingId === request.id ? (
          <ReviewForm requestId={request.id} onDone={onReviewDone} />
        ) : (
          <div className="btn-row">
            <button className="btn secondary" onClick={() => setReviewingId(request.id)}>
              Leave a Review
            </button>
          </div>
        )
      )}
      {isCustomer && request.status === 'completed' && request.hasReview && (
        <p className="success-text">You have reviewed this job.</p>
      )}
    </div>
  );
}

export default function Requests() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [sent, setSent] = useState([]);
  const [received, setReceived] = useState([]);
  const [activeTab, setActiveTab] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [reviewingId, setReviewingId] = useState(null);
  const pollRef = useRef(null);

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
    load();
    pollRef.current = setInterval(() => load(true), 15000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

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
  const isProvider = user?.role === 'provider';
  const requests = isProvider ? received : sent;
  const pendingRequests = requests.filter((r) => !HISTORY_STATUSES.includes(r.status));
  const historyRequests = requests.filter((r) => HISTORY_STATUSES.includes(r.status));
  const visibleRequests = activeTab === 'pending' ? pendingRequests : historyRequests;

  return (
    <>
      <div className="page-header">
        <div>
          <span className="eyebrow">{isProvider ? 'Provider Requests' : 'Customer Requests'}</span>
          <h1>{isProvider ? 'Requests From Customers' : 'Requests You Sent'}</h1>
        </div>
        <button className="btn secondary" onClick={() => load()}>Refresh</button>
      </div>
      <p className="subtitle">
        {isProvider
          ? 'Review customer requests, accept or decline pending jobs, and track completed work.'
          : 'Track your pending provider requests separately from completed, declined, or cancelled history.'}
      </p>

      {error && <p className="error-text">Warning: {error}</p>}
      {actionError && <p className="error-text">Warning: {actionError}</p>}

      <div className="tabs">
        <button
          type="button"
          className={activeTab === 'pending' ? 'active' : ''}
          onClick={() => setActiveTab('pending')}
        >
          {isProvider ? 'Incoming' : 'Pending'} ({pendingRequests.length})
        </button>
        <button
          type="button"
          className={activeTab === 'history' ? 'active' : ''}
          onClick={() => setActiveTab('history')}
        >
          History ({historyRequests.length})
        </button>
      </div>

      {visibleRequests.length === 0 && (
        <div className="empty-state">
          <h3>{activeTab === 'pending' ? 'No pending requests' : 'No request history yet'}</h3>
          <p>
            {isProvider
              ? 'Customer requests sent to your provider profile will appear here.'
              : 'Browse providers and send a service request to get started.'}
          </p>
        </div>
      )}

      {visibleRequests.map((request) => (
        <RequestCard
          key={request.id}
          request={request}
          role={isProvider ? 'provider' : 'customer'}
          now={now}
          onAction={doAction}
          reviewingId={reviewingId}
          setReviewingId={setReviewingId}
          onReviewDone={() => {
            setReviewingId(null);
            load(true);
          }}
        />
      ))}
    </>
  );
}
