import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import ProviderCard from '../components/ProviderCard';
import { useAuth, apiFetch } from '../lib/useAuth';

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

function SkeletonCard() {
  return (
    <div className="skeleton-card">
      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <div className="skeleton skeleton-avatar" />
        <div style={{ flex: 1 }}>
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-sub" />
        </div>
      </div>
      <div className="skeleton skeleton-line" style={{ width: '90%' }} />
      <div className="skeleton skeleton-line" style={{ width: '70%' }} />
      <div className="skeleton skeleton-bar" />
    </div>
  );
}

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [providers, setProviders] = useState([]);
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    
    // Redirect admins to their verification queue
    if (user && user.isAdmin) {
      router.push('/admin/verifications');
      return;
    }
    
    if (!user) {
      setProviders([]);
      setLoading(false);
      return;
    }

    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (location) params.set('location', location);

    setLoading(true);
    setError('');

    apiFetch(`/api/providers?${params.toString()}`)
      .then((data) => {
        if (data.error) {
          setError(data.error);
        } else {
          setProviders(data.providers || []);
        }
      })
      .catch(() => setError('Failed to load providers'))
      .finally(() => setLoading(false));
  }, [authLoading, user, category, location]);

  return (
    <>
      <div className="hero home-dashboard">
        <div>
          <span className="eyebrow">OnHand service dashboard</span>
          <h1>
            Find a <span style={{ color: '#141413' }}>trusted</span> provider without the guesswork.
          </h1>
          <p>
            OnHand ranks providers by verified activity, completed jobs, repeat customers,
            and approved credentials. Provider lists and profile details are available after sign in.
          </p>
          {!authLoading && !user && (
            <div className="btn-row hero-actions">
              <Link href="/login" className="btn">Sign In</Link>
              <Link href="/register" className="btn secondary-link">Create Account</Link>
            </div>
          )}
        </div>
        <div className="dashboard-panel" aria-label="OnHand dashboard summary" style={{ background: '#EFE9DE', color: '#141413', border: '1px solid #e6dfd8' }}>
          <div className="dashboard-panel-top">
            <span style={{ color: '#141413' }}>Trust Signals</span>
            <span className="badge badge-verified">Verified</span>
          </div>
          <div className="dashboard-metric">
            <strong style={{ color: '#141413' }}>100</strong>
            <span style={{ color: '#3d3d3a' }}>maximum trust score</span>
          </div>
          <div className="dashboard-list">
            <span style={{ color: '#3d3d3a', borderTop: '1px solid #e6dfd8' }}>Completed jobs</span>
            <span style={{ color: '#3d3d3a', borderTop: '1px solid #e6dfd8' }}>Repeat customers</span>
            <span style={{ color: '#3d3d3a', borderTop: '1px solid #e6dfd8' }}>Credential review</span>
          </div>
        </div>
      </div>

      {!authLoading && !user && (
        <div className="home-section-grid">
          <section className="feature-card">
            <h2>For Customers</h2>
            <p>Sign in to browse provider details, send service requests, and track pending or completed jobs.</p>
          </section>
          <section className="feature-card" style={{ background: '#EFE9DE', color: '#141413' }}>
            <h2>For Providers</h2>
            <p>Create a profile, submit verification, receive customer requests, and build your trust score.</p>
          </section>
          <section className="feature-card">
            <h2>Focused Categories</h2>
            <p>Home repair, cleaning, tutoring, moving, landscaping, painting, HVAC, and appliance repair.</p>
          </section>
        </div>
      )}

      {!authLoading && user && (
        <>
          <div className="section-header">
            <div>
              <h2>{user.role === 'provider' ? 'Provider Directory' : 'Browse Providers'}</h2>
              <p className="subtitle" style={{ marginBottom: 0 }}>
                {user.role === 'provider'
                  ? 'See how provider listings appear to customers.'
                  : 'Choose a provider and send a service request.'}
              </p>
            </div>
          </div>

          <div className="filters">
            <select value={category} onChange={(e) => setCategory(e.target.value)} id="category-filter">
              <option value="">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              id="location-filter"
              type="text"
              placeholder="Filter by location..."
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          {error && <p className="error-text">Warning: {error}</p>}

          {loading && (
            <div className="grid">
              {[1, 2, 3, 4, 5, 6].map((n) => <SkeletonCard key={n} />)}
            </div>
          )}

          {!loading && !error && providers.length === 0 && (
            <div className="empty-state">
              <h3>No providers found</h3>
              <p>Try clearing your filters or searching a different location.</p>
            </div>
          )}

          {!loading && !error && providers.length > 0 && (
            <div className="grid">
              {providers.map((p) => (
                <ProviderCard key={p.id} provider={p} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
