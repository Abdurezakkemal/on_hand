import Link from 'next/link';
import TrustScoreBar from './TrustScoreBar';

function renderStars(avg) {
  const full  = Math.floor(avg);
  const half  = avg - full >= 0.5;
  const empty = 5 - full - (half ? 1 : 0);
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(empty);
}

export default function ProviderCard({ provider }) {
  const initial = (provider.name || '?')[0].toUpperCase();

  return (
    <Link href={`/providers/${provider.id}`} className="provider-card">
      <div className="provider-card-header">
        <div className="provider-avatar">{initial}</div>
        <div className="provider-card-meta">
          <h3>{provider.name}</h3>
          {provider.category && (
            <span className="provider-card-cat">{provider.category}</span>
          )}
          {provider.location && (
            <div className="provider-location">📍 {provider.location}</div>
          )}
        </div>
        {provider.verificationStatus === 'approved' && (
          <span className="badge badge-verified" style={{ marginLeft: 'auto', flexShrink: 0 }}>
            ✓ Verified
          </span>
        )}
      </div>

      {provider.bio && (
        <p className="provider-bio">{provider.bio}</p>
      )}

      <TrustScoreBar score={provider.trustScore} />

      <div style={{ marginTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="muted">
          {provider.completedJobs || 0} job{provider.completedJobs === 1 ? '' : 's'} completed
        </span>
        {provider.avgRating != null && (
          <div className="avg-rating">
            <span className="avg-rating-stars">{renderStars(provider.avgRating)}</span>
            <span className="avg-rating-value">{provider.avgRating.toFixed(1)}</span>
          </div>
        )}
      </div>
    </Link>
  );
}
