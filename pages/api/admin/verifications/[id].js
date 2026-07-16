import dbConnect from '../../../../lib/dbConnect';
import ProviderProfile from '../../../../models/ProviderProfile';
import { getUserFromReq, isAdminEmail } from '../../../../lib/auth';
import { recalculateTrustScore } from '../../../../lib/trustScore';

export default async function handler(req, res) {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', ['PATCH']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = getUserFromReq(req);
    if (!user) return res.status(401).json({ error: 'Not authenticated' });
    if (!isAdminEmail(user.email)) {
      return res.status(403).json({ error: 'Admin access only' });
    }

    const { id } = req.query;
    const { action, reason } = req.body || {};

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'action must be "approve" or "reject"' });
    }

    await dbConnect();

    const profile = await ProviderProfile.findById(id);
    if (!profile) {
      return res.status(404).json({ error: 'Submission not found' });
    }
    if (profile.verificationStatus !== 'pending') {
      return res.status(409).json({ error: 'This submission is not currently pending' });
    }

    if (action === 'approve') {
      profile.verificationStatus = 'approved';
      profile.verificationRejectionReason = '';
      await profile.save();
      await recalculateTrustScore(profile.userId);
    } else {
      profile.verificationStatus = 'rejected';
      profile.verificationRejectionReason = reason || '';
      await profile.save();
      // Recalculate immediately — verificationBase drops to 0 on rejection so
      // the trust score must be updated right away, not deferred to the next event.
      await recalculateTrustScore(profile.userId);
    }

    return res.status(200).json({ profile });
  } catch (err) {
    console.error('admin verification decision error:', err);
    return res.status(500).json({ error: 'Failed to process verification decision' });
  }
}
