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
    barColor = 'linear-gradient(90deg, #22c55e, #06b6d4)';
  } else if (value >= 60) {
    tier = 'Trusted';
    tierClass = 'trust-good';
    barColor = 'linear-gradient(90deg, #f59e0b, #22c55e)';
  } else if (value >= 30) {
    tier = 'Established';
    tierClass = 'trust-mid';
    barColor = 'linear-gradient(90deg, #ef4444, #f59e0b)';
  } else {
    tier = 'New';
    tierClass = 'trust-low';
    barColor = '#ef4444';
  }

  return (
    <div className={`trust-score-widget ${tierClass}`}>
      <div className="trust-score-header">
        <span className="trust-score-label">Trust Score</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            className="trust-score-tier badge"
            style={{
              background: tierClass === 'trust-great' ? 'rgba(6,182,212,0.12)' :
                          tierClass === 'trust-good'  ? 'rgba(34,197,94,0.12)' :
                          tierClass === 'trust-mid'   ? 'rgba(245,158,11,0.12)' :
                                                        'rgba(239,68,68,0.12)',
              color: tierClass === 'trust-great' ? '#06b6d4' :
                     tierClass === 'trust-good'  ? '#22c55e' :
                     tierClass === 'trust-mid'   ? '#f59e0b' :
                                                   '#ef4444',
              border: `1px solid ${
                tierClass === 'trust-great' ? 'rgba(6,182,212,0.25)' :
                tierClass === 'trust-good'  ? 'rgba(34,197,94,0.25)' :
                tierClass === 'trust-mid'   ? 'rgba(245,158,11,0.25)' :
                                              'rgba(239,68,68,0.25)'
              }`,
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
                color: tierClass === 'trust-great' ? '#06b6d4' :
                       tierClass === 'trust-good'  ? '#22c55e' :
                       tierClass === 'trust-mid'   ? '#f59e0b' :
                                                     '#ef4444',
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
