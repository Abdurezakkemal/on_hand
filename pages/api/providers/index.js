import dbConnect from '../../../lib/dbConnect';
import ProviderProfile from '../../../models/ProviderProfile';
import User from '../../../models/User'; // eslint-disable-line no-unused-vars -- needed for populate
import { getUserFromReq } from '../../../lib/auth';
import { recalculateTrustScore } from '../../../lib/trustScore';

const VISIBLE_CATEGORIES = [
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

export default async function handler(req, res) {
  await dbConnect();

  if (req.method === 'GET') {
    try {
      const user = getUserFromReq(req);
      if (!user) return res.status(401).json({ error: 'Not authenticated' });

      const { category, location } = req.query;
      const filter = { category: { $in: VISIBLE_CATEGORIES } };
      if (category) filter.category = category;
      if (location) filter.location = new RegExp(location, 'i');

      const profiles = await ProviderProfile.find(filter)
        .populate('userId', 'name email')
        .sort({ trustScore: -1 });

      const results = profiles
        .filter((p) => p.userId) // guard against orphaned profiles
        .map((p) => ({
          id: p.userId._id,
          name: p.userId.name,
          category: p.category,
          bio: p.bio,
          location: p.location,
          photoUrl: p.photoUrl,
          verificationStatus: p.verificationStatus,
          trustScore: p.trustScore,
          completedJobs: p.completedJobs,
          avgRating: p.avgRating,
        }));

      return res.status(200).json({ providers: results });
    } catch (err) {
      console.error('list providers error:', err);
      return res.status(500).json({ error: 'Failed to load providers' });
    }
  }

  if (req.method === 'POST') {
    try {
      const user = getUserFromReq(req);
      if (!user) return res.status(401).json({ error: 'Not authenticated' });
      if (user.role !== 'provider') {
        return res.status(403).json({ error: 'Only providers have a provider profile' });
      }

      const { category, bio, location, photoUrl, phone } = req.body || {};

      const profile = await ProviderProfile.findOneAndUpdate(
        { userId: user.id },
        {
          $set: {
            ...(category !== undefined ? { category } : {}),
            ...(bio !== undefined ? { bio } : {}),
            ...(location !== undefined ? { location } : {}),
            ...(photoUrl !== undefined ? { photoUrl } : {}),
          },
        },
        { new: true, upsert: true }
      );

      // Update phone on the User document if provided (Fix 8).
      if (phone !== undefined) {
        await User.findByIdAndUpdate(user.id, { phone: phone.trim() });
      }

      // photoUrl affects the trust score formula, so recalculate.
      await recalculateTrustScore(user.id);

      return res.status(200).json({ profile });
    } catch (err) {
      console.error('update provider profile error:', err);
      return res.status(500).json({ error: 'Failed to update profile' });
    }
  }

  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).json({ error: 'Method not allowed' });
}
