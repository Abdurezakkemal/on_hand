import dbConnect from '../../../lib/dbConnect';
import ProviderProfile from '../../../models/ProviderProfile';
import { getUserFromReq } from '../../../lib/auth';

// Allow a slightly larger body since the "document" is a base64 data URL
// (a simulated upload, per the project's scope decisions).
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '8mb',
    },
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = getUserFromReq(req);
    if (!user) return res.status(401).json({ error: 'Not authenticated' });
    if (user.role !== 'provider') {
      return res.status(403).json({ error: 'Only providers can submit verification documents' });
    }

    const { docUrl } = req.body || {};
    if (!docUrl) {
      return res.status(400).json({ error: 'docUrl (the uploaded document) is required' });
    }

    await dbConnect();

    const profile = await ProviderProfile.findOneAndUpdate(
      { userId: user.id },
      {
        $set: {
          verificationDocUrl: docUrl,
          verificationStatus: 'pending',
          verificationRejectionReason: '',
        },
      },
      { new: true, upsert: true }
    );

    return res.status(200).json({ profile });
  } catch (err) {
    console.error('verification upload error:', err);
    return res.status(500).json({ error: 'Failed to submit verification document' });
  }
}
