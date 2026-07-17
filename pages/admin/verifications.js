import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth, apiFetch } from '../../lib/useAuth';

export default function AdminVerifications() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [submissions, setSubmissions]   = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');
  const [notAuthorized, setNotAuthorized] = useState(false);
  const [rejectingId, setRejectingId]   = useState(null);
  const [reason, setReason]             = useState('');
  const [actionMsg, setActionMsg]       = useState('');

  // Fix 5: polling interval ref so we can clear it on unmount
  const pollRef = useRef(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push('/login'); return; }
    load();

    // Fix 5: poll every 15 seconds (silent — no spinner)
    pollRef.current = setInterval(() => load(true), 15000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  // silent=true used by the poller — skips loading spinner
  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    setNotAuthorized(false);
    try {
      const data = await apiFetch('/api/admin/verifications');
      setSubmissions(data.submissions || []);
    } catch (err) {
      if (err.message.toLowerCase().includes('admin')) {
        setNotAuthorized(true);
      } else {
        setError(err.message);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const decide = async (id, action, decisionReason) => {
    setError('');
    setActionMsg('');
    try {
      await apiFetch(`/api/admin/verifications/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, reason: decisionReason }),
      });
      setRejectingId(null);
      setReason('');
      setActionMsg(action === 'approve' ? 'Provider approved.' : 'Provider rejected.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (authLoading || loading) {
    return (
      <>
        <h1>Admin Verification Queue</h1>
        {[1, 2].map((n) => (
          <div className="card" key={n}>
            <div className="skeleton skeleton-title" style={{ width: '45%' }} />
            <div className="skeleton skeleton-sub"  style={{ marginTop: 8, width: '30%' }} />
            <div className="skeleton skeleton-line" style={{ marginTop: 16 }} />
          </div>
        ))}
      </>
    );
  }

  if (notAuthorized) {
    return (
      <>
        <h1>Admin Verification Queue</h1>
        <div className="card" style={{ textAlign: 'center', padding: 'var(--space-10)' }}>
          <div style={{ fontSize: 40, marginBottom: 'var(--space-4)' }}>🔒</div>
          <h3 style={{ color: 'var(--color-text-2)', marginBottom: 'var(--space-2)' }}>
            Admin access required
          </h3>
          <p className="muted">
            This page is restricted to admin accounts. Ask a team member to add your email
            to <code style={{ color: 'var(--color-accent)' }}>ADMIN_EMAILS</code> if you
            should have access.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Fix 5: header with refresh button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 'var(--space-2)' }}>
        <div>
          <h1 style={{ margin: 0 }}>Admin Dashboard</h1>
          <p className="subtitle" style={{ marginTop: 4, marginBottom: 0 }}>
            Welcome back, <strong>{user?.name || 'Admin'}</strong>. Review pending provider verifications.
          </p>
        </div>
        <button className="btn secondary" onClick={() => load()} style={{ fontSize: 13 }}>↻ Refresh</button>
      </div>

      {error     && <p className="error-text">⚠ {error}</p>}
      {actionMsg && <p className="success-text">✓ {actionMsg}</p>}

      {/* Admin Stats Card */}
      <div className="card" style={{ background: 'var(--color-surface-2)', marginBottom: 'var(--space-4)' }}>
        <h3 style={{ marginBottom: 'var(--space-3)' }}>Verification Queue</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
          <div>
            <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--color-accent)' }}>{submissions.length}</div>
            <div className="muted">Pending Submissions</div>
          </div>
          <div>
            <div style={{ fontSize: 14, color: 'var(--color-text-2)', lineHeight: 1.6 }}>
              Review provider credentials to maintain platform trust and quality. 
              Approved providers receive +25 trust score bonus.
            </div>
          </div>
        </div>
      </div>

      {submissions.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">✅</div>
          <h3>Queue is clear</h3>
          <p>No pending verification submissions right now.</p>
        </div>
      )}

      {submissions.map((s) => (
        <div key={s.id} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ marginBottom: 2 }}>{s.providerName}</h3>
              <p className="muted" style={{ marginBottom: 4 }}>{s.providerEmail}</p>
              {s.category && (
                <span className="badge badge-status">{s.category}</span>
              )}
            </div>
            <span className="badge badge-pending">⏳ Pending</span>
          </div>

          {s.verificationDocUrl && s.verificationDocUrl.startsWith('data:image') && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={s.verificationDocUrl}
              alt="Verification document"
              style={{
                maxWidth: '100%',
                maxHeight: 280,
                borderRadius: 'var(--radius-md)',
                marginTop: 'var(--space-4)',
                border: '1px solid var(--color-border)',
              }}
            />
          )}
          {s.verificationDocUrl && !s.verificationDocUrl.startsWith('data:image') && (
            <div style={{ marginTop: 'var(--space-3)' }}>
              <a
                href={s.verificationDocUrl}
                target="_blank"
                rel="noreferrer"
                className="btn secondary"
              >
                📄 View submitted document
              </a>
            </div>
          )}

          <div className="btn-row" style={{ marginTop: 'var(--space-4)' }}>
            <button
              className="btn success"
              onClick={() => decide(s.id, 'approve')}
            >
              ✓ Approve
            </button>

            {rejectingId === s.id ? (
              <>
                <input
                  type="text"
                  placeholder="Rejection reason (optional)"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  style={{ width: 240, flex: 'none' }}
                />
                <button className="btn danger" onClick={() => decide(s.id, 'reject', reason)}>
                  ✗ Confirm Reject
                </button>
                <button className="btn secondary" onClick={() => { setRejectingId(null); setReason(''); }}>
                  Cancel
                </button>
              </>
            ) : (
              <button className="btn danger" onClick={() => setRejectingId(s.id)}>
                ✗ Reject
              </button>
            )}
          </div>
        </div>
      ))}
    </>
  );
}
