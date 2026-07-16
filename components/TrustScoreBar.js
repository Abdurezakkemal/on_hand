/**
 * TrustScoreBar — visual centrepiece of the product.
 *
 * Shows the score number, a colour-graded progress bar, and a tier label.
 * Tier thresholds:
 *   < 30  → "New"
 *   30–59 → "Established"
 *   60–79 → "Trusted"
 *   ≥ 80  → "Highly Trusted"
 *
 * Colour is interpolated across the bar (red → amber → green → teal).
 * Accepts an optional `large` prop for profile pages.
 */
export default function TrustScoreBar({ score, large = false }) {
  const value = Math.max(0, Math.min(100, score || 0));

  let tier, tierClass, barColor;
  if (value >= 80) {
    tier = 'Highly Trusted';
    tierClass = 'trust-great';
    barColor = 'var(--color-accent)';
  } else if (value >= 60) {
    tier = 'Trusted';
    tierClass = 'trust-good';
    barColor = 'var(--color-accent)';
  } else if (value >= 30) {
    tier = 'Established';
    tierClass = 'trust-mid';
    barColor = 'var(--color-accent)';
  } else {
    tier = 'New';
    tierClass = 'trust-low';
    barColor = 'var(--color-accent)';
  }

  return (
    <div className={`trust-score-widget ${tierClass}`}>
      <div className="trust-score-header">
        <span className="trust-score-label">Trust Score</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            className="trust-score-tier badge"
            style={{
              background: 'var(--color-surface-2)',
              color: 'var(--color-text-2)',
              border: '1px solid var(--color-border)',
              marginLeft: 0,
            }}
          >
            {tier}
          </span>
          <div className="trust-score-value">
            <span
              className="trust-score-number"
              style={{
                fontSize: large ? 36 : 22,
                color: 'var(--color-accent)',
              }}
            >
              {value}
            </span>
            <span className="trust-score-denom">/100</span>
          </div>
        </div>
      </div>
      <div className="trust-bar-track">
        <div
          className="trust-bar-fill"
          style={{ width: `${value}%`, background: barColor }}
        />
      </div>
    </div>
  );
}
