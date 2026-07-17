import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth, apiFetch } from '../lib/useAuth';
import TrustScoreBar from '../components/TrustScoreBar';

const CATEGORIES = [
  'Electrician',
  'Plumber',
  'Handyman',
  'Appliance Repair',
  'HVAC',
  'Painter',
  'Landscaper',
  'Tutor',
  'Cleaner',
  'Mover',
];

const STATUS_BADGE = {
  unsubmitted: { className: 'badge-status',   label: 'Not submitted' },
  pending:     { className: 'badge-pending',   label: '⏳ Pending review' },
  approved:    { className: 'badge-verified',  label: '✓ Verified' },
  rejected:    { className: 'badge-rejected',  label: '✗ Rejected' },
};

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export default function Profile() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [profile, setProfile]       = useState(null);
  // Edit-form state (only used while isEditing === true)
  const [category, setCategory]     = useState('');
  const [bio, setBio]               = useState('');
  const [location, setLocation]     = useState('');
  const [photoUrl, setPhotoUrl]     = useState('');
  const [phone, setPhone]           = useState('');
  const [docFile, setDocFile]       = useState(null);

  // Fix 3: default to read-only view; flip to true to show edit form.
  const [isEditing, setIsEditing]   = useState(false);

  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');
  const [message, setMessage]           = useState('');
  const [savingProfile, setSavingProfile]   = useState(false);
  const [submittingDoc, setSubmittingDoc]   = useState(false);
  // FIX 3: doc section is collapsed (read-only) by default
  const [isDocEditing, setIsDocEditing]     = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push('/login'); return; }
    // Redirect admins to their dashboard
    if (user.isAdmin) {
      router.push('/admin/verifications');
      return;
    }
    if (user.role !== 'provider') { router.push('/'); return; }
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const loadProfile = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/api/providers/${user.id}`);
      setProfile(data.provider);
      setCategory(data.provider.category || '');
      setBio(data.provider.bio || '');
      setLocation(data.provider.location || '');
      setPhotoUrl(data.provider.photoUrl || '');
      setPhone(data.provider.phone || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSavingProfile(true);
    try {
      await apiFetch('/api/providers', {
        method: 'POST',
        body: JSON.stringify({ category, bio, location, photoUrl, phone }),
      });
      setMessage('Profile saved successfully.');
      setIsEditing(false);
      loadProfile();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelEdit = () => {
    // Reset edit fields back to saved profile values and return to view mode.
    if (profile) {
      setCategory(profile.category || '');
      setBio(profile.bio || '');
      setLocation(profile.location || '');
      setPhotoUrl(profile.photoUrl || '');
      setPhone(profile.phone || '');
    }
    setError('');
    setMessage('');
    setIsEditing(false);
  };

  const handleSubmitDoc = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!docFile) { setError('Choose a file to upload first.'); return; }
    setSubmittingDoc(true);
    try {
      const dataUrl = await fileToDataUrl(docFile);
      await apiFetch('/api/providers/verification', {
        method: 'POST',
        body: JSON.stringify({ docUrl: dataUrl }),
      });
      setMessage('Verification document submitted for review.');
      setDocFile(null);
      setIsDocEditing(false); // FIX 3: collapse back to read-only summary
      loadProfile();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingDoc(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="card">
        <div className="skeleton skeleton-title" style={{ marginBottom: 16 }} />
        <div className="skeleton skeleton-bar" />
      </div>
    );
  }

  if (!profile) return <p className="error-text">⚠ {error || 'Profile not found'}</p>;

  const statusInfo = STATUS_BADGE[profile.verificationStatus] || STATUS_BADGE.unsubmitted;

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 'var(--space-2)' }}>
        <h1 style={{ margin: 0 }}>My Profile</h1>
        {/* Fix 5: manual refresh button */}
        <button className="btn secondary" onClick={loadProfile} style={{ fontSize: 13 }}>
          ↻ Refresh
        </button>
      </div>
      <p className="subtitle">What customers see when they view your listing.</p>

      {/* ── Trust Score card ──────────────────────────────── */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
          <h2 style={{ margin: 0 }}>Trust Score</h2>
          <span className={`badge ${statusInfo.className}`}>{statusInfo.label}</span>
        </div>

        <TrustScoreBar score={profile.trustScore} large />

        {profile.verificationStatus === 'rejected' && profile.verificationRejectionReason && (
          <p className="error-text" style={{ marginTop: 'var(--space-3)' }}>
            ✗ Rejection reason: {profile.verificationRejectionReason}
          </p>
        )}

        {/* Score breakdown tiles */}
        <div className="trust-breakdown">
          <div className="trust-breakdown-item">
            <span className="val">{profile.completedJobs}</span>
            <span className="lbl">Jobs Done</span>
          </div>
          <div className="trust-breakdown-item">
            <span className="val">{profile.repeatCustomers}</span>
            <span className="lbl">Repeat Customers</span>
          </div>
          <div className="trust-breakdown-item">
            <span
              className="val"
              style={{ color: (profile.providerCancellations || 0) > 0 ? 'var(--color-danger)' : 'var(--color-accent)' }}
            >
              {profile.providerCancellations || 0}
            </span>
            <span className="lbl">Your Cancels</span>
          </div>
          <div className="trust-breakdown-item">
            <span
              className="val"
              style={{ color: profile.verificationStatus === 'approved' ? 'var(--color-success)' : 'var(--color-text-3)' }}
            >
              {profile.verificationStatus === 'approved' ? '+25' : '0'}
            </span>
            <span className="lbl">Verified Bonus</span>
          </div>
        </div>

        <p className="muted" style={{ marginTop: 'var(--space-3)', fontSize: 12 }}>
          Score = verified(25) + photo(5) + jobs(min 40) + repeats(min 20) − cancels×8
        </p>
      </div>

      {/* ── Fix 3: Profile card — read-only view by default ─ */}
      <div className="card">
        {!isEditing ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
              <h2 style={{ margin: 0 }}>Profile</h2>
              <button className="btn secondary" onClick={() => setIsEditing(true)}>
                ✏ Edit Profile
              </button>
            </div>

            {profile.photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.photoUrl}
                alt={profile.name}
                style={{ width: 72, height: 72, borderRadius: 12, objectFit: 'cover', marginBottom: 'var(--space-4)', border: '2px solid var(--color-border)' }}
              />
            )}

            <dl style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '6px 16px', fontSize: 14 }}>
              <dt className="muted">Name</dt>
              <dd style={{ margin: 0 }}>{profile.name}</dd>

              <dt className="muted">Category</dt>
              <dd style={{ margin: 0 }}>{profile.category || <span className="muted">Not set</span>}</dd>

              <dt className="muted">Location</dt>
              <dd style={{ margin: 0 }}>{profile.location || <span className="muted">Not set</span>}</dd>

              <dt className="muted">Bio</dt>
              <dd style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{profile.bio || <span className="muted">Not set</span>}</dd>

              <dt className="muted">Phone</dt>
              <dd style={{ margin: 0 }}>
                {profile.phone
                  ? profile.phone
                  : <span className="muted">Not set — add one so customers can reach you once accepted</span>}
              </dd>
            </dl>
          </>
        ) : (
          <>
            <h2>Edit Profile</h2>
            <form onSubmit={handleSaveProfile}>
              <div className="form-group">
                <label htmlFor="prof-category">Category</label>
                <select id="prof-category" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">Select a category</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="prof-bio">Bio</label>
                <textarea
                  id="prof-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell customers about your experience…"
                />
              </div>
              <div className="form-group">
                <label htmlFor="prof-location">Location</label>
                <input
                  id="prof-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Downtown, Springfield"
                />
              </div>
              <div className="form-group">
                <label htmlFor="prof-photo">Photo URL (optional)</label>
                <input
                  id="prof-photo"
                  type="text"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="https://…"
                />
              </div>
              {/* Fix 8: phone field for existing providers to add/update */}
              <div className="form-group">
                <label htmlFor="prof-phone">Phone number <span className="muted">(optional)</span></label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. (555) 123-4567"
                />
                <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                  Only shared with a customer once their request is accepted.
                </p>
              </div>
              {error && <p className="error-text">⚠ {error}</p>}
              <div className="btn-row">
                <button className="btn" type="submit" disabled={savingProfile}>
                  {savingProfile ? 'Saving…' : 'Save Profile'}
                </button>
                <button className="btn secondary" type="button" onClick={handleCancelEdit}>
                  Cancel
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      {/* ── FIX 3: Verification Document card ────────────── */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
          <h2 style={{ margin: 0 }}>Verification Document</h2>
          <span className={`badge ${statusInfo.className}`}>{statusInfo.label}</span>
        </div>

        {!isDocEditing ? (
          /* ── read-only summary ── */
          <>
            {profile.verificationStatus === 'unsubmitted' && (
              <p className="muted" style={{ marginBottom: 'var(--space-4)' }}>
                You haven&apos;t submitted a verification document yet. Upload a business license,
                certification, or ID photo to get verified and earn +25 to your trust score.
              </p>
            )}
            {profile.verificationStatus === 'pending' && (
              <p className="muted" style={{ marginBottom: 'var(--space-4)' }}>
                Document submitted — awaiting admin review.
              </p>
            )}
            {profile.verificationStatus === 'approved' && (
              <p className="muted" style={{ marginBottom: 'var(--space-4)' }}>
                Your document has been verified. ✓
              </p>
            )}
            {profile.verificationStatus === 'rejected' && (
              <p className="muted" style={{ marginBottom: 'var(--space-4)' }}>
                Your previous document was rejected.
                {profile.verificationRejectionReason && (
                  <> Reason: <em>{profile.verificationRejectionReason}</em>.</>)}
                {' '}Submit a new document below.
              </p>
            )}

            {/* Show upload button only if unsubmitted or rejected */}
            {(profile.verificationStatus === 'unsubmitted' || profile.verificationStatus === 'rejected') && (
              <button
                className="btn secondary"
                type="button"
                onClick={() => { setDocFile(null); setIsDocEditing(true); }}
              >
                {profile.verificationStatus === 'rejected' ? 'Resubmit Document' : 'Submit Document'}
              </button>
            )}
          </>
        ) : (
          /* ── upload form ── */
          <form onSubmit={handleSubmitDoc}>
            <p className="muted" style={{ marginBottom: 'var(--space-4)' }}>
              Upload a business license, certification, or ID photo. An admin will review it manually.
              Getting verified adds +25 to your trust score.
            </p>
            <div className="form-group">
              <label htmlFor="prof-doc">Document file</label>
              <input
                id="prof-doc"
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setDocFile(e.target.files[0])}
              />
            </div>
            <div className="btn-row">
              <button className="btn secondary" type="submit" disabled={submittingDoc}>
                {submittingDoc ? 'Submitting…' : 'Submit for Review'}
              </button>
              <button
                className="btn secondary"
                type="button"
                onClick={() => { setDocFile(null); setIsDocEditing(false); }}
                disabled={submittingDoc}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {error   && <p className="error-text">⚠ {error}</p>}
      {message && <p className="success-text">✓ {message}</p>}
    </>
  );
}
