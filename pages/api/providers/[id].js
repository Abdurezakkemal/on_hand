import dbConnect from '../../../lib/dbConnect';
import ProviderProfile from '../../../models/ProviderProfile';
import User from '../../../models/User';
import Review from '../../../models/Review';
import { getUserFromReq } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    await dbConnect();
    const viewer = getUserFromReq(req);
    if (!viewer) return res.status(401).json({ error: 'Not authenticated' });

    const { id } = req.query;

    const profile = await ProviderProfile.findOne({ userId: id });
    if (!profile) {
      return res.status(404).json({ error: 'Provider not found' });
    }

    const user = await User.findById(id).select('name phone');
    if (!user) {
      return res.status(404).json({ error: 'Provider not found' });
    }

    const reviews = await Review.find({ providerId: id })
      .populate('customerId', 'name')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      provider: {
        id: user._id,
        name: user.name,
        category: profile.category,
        bio: profile.bio,
        location: profile.location,
        photoUrl: profile.photoUrl,
        // Own phone — only exposed here for the provider editing their own profile.
        phone: user.phone || '',
        verificationStatus: profile.verificationStatus,
        trustScore: profile.trustScore,
        completedJobs: profile.completedJobs,
        repeatCustomers: profile.repeatCustomers,
        providerCancellations: profile.providerCancellations,
        avgRating: profile.avgRating,
      },
      reviews: reviews.map((r) => ({
        id: r._id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    console.error('provider detail error:', err);
    return res.status(500).json({ error: 'Failed to load provider' });
  }
}
