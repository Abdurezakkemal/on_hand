import dbConnect from '../../../../lib/dbConnect';
import ProviderProfile from '../../../../models/ProviderProfile';
import { getUserFromReq, isAdminEmail } from '../../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = getUserFromReq(req);
    if (!user) return res.status(401).json({ error: 'Not authenticated' });
    if (!isAdminEmail(user.email)) {
      return res.status(403).json({ error: 'Admin access only' });
    }

    await dbConnect();

    const pending = await ProviderProfile.find({ verificationStatus: 'pending' })
      .populate('userId', 'name email')
      .sort({ _id: 1 });

    const results = pending
      .filter((p) => p.userId)
      .map((p) => ({
        id: p._id,
        providerName: p.userId.name,
        providerEmail: p.userId.email,
        category: p.category,
        verificationDocUrl: p.verificationDocUrl,
      }));

    return res.status(200).json({ submissions: results });
  } catch (err) {
    console.error('admin verifications list error:', err);
    return res.status(500).json({ error: 'Failed to load verification queue' });
  }
}
