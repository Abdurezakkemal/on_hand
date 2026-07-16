import { useEffect, useState } from 'react';
import ProviderCard from '../components/ProviderCard';

const CATEGORIES = [
  'Electrician',
  'Plumber',
  'Tutor',
  'Cleaner',
  'Mover',
  'Personal Trainer',
  'Pet Sitter',
  'Photographer',
  'Private Chef / Caterer',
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
  const [providers, setProviders] = useState([]);
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (location) params.set('location', location);

    setLoading(true);
    setError('');

    fetch(`/api/providers?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setError(data.error);
        } else {
          setProviders(data.providers || []);
        }
      })
      .catch(() => setError('Failed to load providers'))
      .finally(() => setLoading(false));
  }, [category, location]);

  return (
    <>
      <div className="hero">
        <h1>
          Find a <span className="accent">trusted</span> provider
        </h1>
        <p>
          Providers are ranked by a trust score built from verified activity — completed jobs,
          repeat customers, and admin-verified credentials — not just star ratings.
        </p>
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
          placeholder="Filter by location…"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        />
      </div>

      {error && <p className="error-text">⚠ {error}</p>}

      {loading && (
        <div className="grid">
          {[1, 2, 3, 4, 5, 6].map((n) => <SkeletonCard key={n} />)}
        </div>
      )}

      {!loading && !error && providers.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">🔍</div>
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
  );
}
