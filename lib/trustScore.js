import ServiceRequest from '../models/ServiceRequest';
import ProviderProfile from '../models/ProviderProfile';

/**
 * Recalculates and saves the trust score for a single provider (identified
 * by their User _id, i.e. ProviderProfile.userId).
 *
 * Formula:
 *   verificationBase  = verified ? 25 : 0
 *   profileBonus      = hasPhoto ? 5 : 0
 *   jobPoints         = min(40, completedJobs * 6)   — diminishing returns cap
 *   repeatBonus       = min(20, repeatCustomers * 10) — capped to limit gaming
 *   cancelPenalty     = providerCancellations * 8     — provider-initiated only
 *   score             = clamp(0, 100, sum)
 *
 * IMPORTANT: only cancellations where cancelledBy === the provider's own userId
 * count as providerCancellations. Customer-initiated cancellations are ignored so
 * a customer cannot grief a provider's score by cancelling repeatedly.
 *
 * We recompute everything from scratch each time (rather than incrementing
 * counters) so numbers can never drift out of sync with actual request history.
 */
export async function recalculateTrustScore(providerUserId) {
  const profile = await ProviderProfile.findOne({ userId: providerUserId });
  if (!profile) return null;

  // ── Completed jobs & repeat customers ───────────────────────────────────
  const completedRequests = await ServiceRequest.find({
    providerId: providerUserId,
    status: 'completed',
  }).select('customerId');

  const completedJobs = completedRequests.length;

  // Count distinct customers who have 2+ completed requests with this provider.
  const countsByCustomer = {};
  for (const req of completedRequests) {
    const key = req.customerId.toString();
    countsByCustomer[key] = (countsByCustomer[key] || 0) + 1;
  }
  const repeatCustomers = Object.values(countsByCustomer).filter(
    (count) => count >= 2
  ).length;

  // ── Provider-initiated cancellations ─────────────────────────────────────
  // Only count requests where the provider themselves cancelled (cancelledBy
  // matches the provider's own userId). Customer-initiated cancellations
  // (cancelledBy === customerId) are excluded so a customer cannot weaponise
  // cancellations to tank a provider's trust score.
  const providerCancellations = await ServiceRequest.countDocuments({
    providerId: providerUserId,
    status: 'cancelled',
    cancelledBy: providerUserId,
  });

  // ── Score components ──────────────────────────────────────────────────────
  const verificationBase = profile.verificationStatus === 'approved' ? 25 : 0;
  const profileBonus = profile.photoUrl ? 5 : 0;

  // Diminishing returns: 1 job → 6 pts, caps at 40 pts after ≥7 jobs.
  const jobPoints = Math.min(40, completedJobs * 6);

  // Capped so 2 friends can't fully game the score.
  const repeatBonus = Math.min(20, repeatCustomers * 10);

  // Only provider-initiated cancellations are penalised.
  const cancelPenalty = providerCancellations * 8;

  let score = verificationBase + profileBonus + jobPoints + repeatBonus - cancelPenalty;
  score = Math.max(0, Math.min(100, score));

  // ── Persist ───────────────────────────────────────────────────────────────
  profile.completedJobs = completedJobs;
  profile.repeatCustomers = repeatCustomers;
  profile.providerCancellations = providerCancellations;
  profile.trustScore = score;

  await profile.save();

  return profile;
}
