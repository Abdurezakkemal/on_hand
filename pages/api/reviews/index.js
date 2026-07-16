import dbConnect from '../../../lib/dbConnect';
import ServiceRequest from '../../../models/ServiceRequest';
import Review from '../../../models/Review';
import ProviderProfile from '../../../models/ProviderProfile';
import { getUserFromReq } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = getUserFromReq(req);
    if (!user) return res.status(401).json({ error: 'Not authenticated' });
    if (user.role !== 'customer') {
      return res.status(403).json({ error: 'Only customers can leave reviews' });
    }

    const { serviceRequestId, rating, comment } = req.body || {};

    if (!serviceRequestId || !rating) {
      return res.status(400).json({ error: 'serviceRequestId and rating are required' });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: 'rating must be an integer from 1 to 5' });
    }

    await dbConnect();

    const serviceRequest = await ServiceRequest.findById(serviceRequestId);
    if (!serviceRequest) {
      return res.status(404).json({ error: 'Service request not found' });
    }
    if (serviceRequest.customerId.toString() !== user.id) {
      return res.status(403).json({ error: 'You can only review your own completed requests' });
    }
    if (serviceRequest.status !== 'completed') {
      return res.status(409).json({ error: 'You can only review a completed request' });
    }

    const existing = await Review.findOne({ serviceRequestId });
    if (existing) {
      return res.status(409).json({ error: 'This request has already been reviewed' });
    }

    const review = await Review.create({
      serviceRequestId,
      customerId: serviceRequest.customerId,
      providerId: serviceRequest.providerId,
      rating: numericRating,
      comment: comment || '',
    });

    // Recompute and persist avgRating for this provider.
    // This is a display-only field — it does NOT feed into the trust score.
    // Reviews are opinions; the trust score is built from verified behaviour only.
    const allReviews = await Review.find({ providerId: serviceRequest.providerId }).select('rating');
    if (allReviews.length > 0) {
      const total = allReviews.reduce((sum, r) => sum + r.rating, 0);
      const avg = Math.round((total / allReviews.length) * 10) / 10; // 1 decimal place
      await ProviderProfile.findOneAndUpdate(
        { userId: serviceRequest.providerId },
        { $set: { avgRating: avg } }
      );
    }

    return res.status(201).json({ review });
  } catch (err) {
    console.error('create review error:', err);
    return res.status(500).json({ error: 'Failed to submit review' });
  }
}
