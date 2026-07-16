import dbConnect from '../../../lib/dbConnect';
import ServiceRequest from '../../../models/ServiceRequest';
import Review from '../../../models/Review';
import { getUserFromReq } from '../../../lib/auth';

export default async function handler(req, res) {
  await dbConnect();

  const user = getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });

  if (req.method === 'GET') {
    try {
      // A logged-in user might be a customer (requests they sent) or a
      // provider (requests they received) - return whichever applies.
      const asCustomer = await ServiceRequest.find({ customerId: user.id })
        .populate('providerId', 'name')
        .sort({ createdAt: -1 });

      const asProvider = await ServiceRequest.find({ providerId: user.id })
        .populate('customerId', 'name')
        .sort({ createdAt: -1 });

      const completedSentIds = asCustomer
        .filter((r) => r.status === 'completed')
        .map((r) => r._id);
      const existingReviews = await Review.find({
        serviceRequestId: { $in: completedSentIds },
      }).select('serviceRequestId');
      const reviewedIds = new Set(existingReviews.map((rv) => rv.serviceRequestId.toString()));

      const format = (r, otherPartyField, otherPartyLabel) => ({
        id: r._id,
        message: r.message,
        category: r.category,
        status: r.status,
        scheduledDate: r.scheduledDate,
        createdAt: r.createdAt,
        completedAt: r.completedAt,
        [otherPartyLabel]: r[otherPartyField] ? r[otherPartyField].name : 'Unknown',
      });

      return res.status(200).json({
        sent: asCustomer.map((r) => ({
          ...format(r, 'providerId', 'providerName'),
          providerUserId: r.providerId ? r.providerId._id : null,
          hasReview: reviewedIds.has(r._id.toString()),
        })),
        received: asProvider.map((r) => format(r, 'customerId', 'customerName')),
      });
    } catch (err) {
      console.error('list requests error:', err);
      return res.status(500).json({ error: 'Failed to load requests' });
    }
  }

  if (req.method === 'POST') {
    try {
      if (user.role !== 'customer') {
        return res.status(403).json({ error: 'Only customers can send service requests' });
      }

      const { providerId, message, category, scheduledDate } = req.body || {};

      if (!providerId || !scheduledDate) {
        return res.status(400).json({ error: 'providerId and scheduledDate are required' });
      }

      const parsedDate = new Date(scheduledDate);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({ error: 'scheduledDate is not a valid date' });
      }

      if (providerId === user.id) {
        return res.status(400).json({ error: 'You cannot send a request to yourself' });
      }

      const serviceRequest = await ServiceRequest.create({
        customerId: user.id,
        providerId,
        message: message || '',
        category: category || '',
        scheduledDate: parsedDate,
        status: 'pending',
      });

      return res.status(201).json({ request: serviceRequest });
    } catch (err) {
      console.error('create request error:', err);
      return res.status(500).json({ error: 'Failed to create request' });
    }
  }

  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).json({ error: 'Method not allowed' });
}
