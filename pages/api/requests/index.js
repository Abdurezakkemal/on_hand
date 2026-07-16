import dbConnect from '../../../lib/dbConnect';
import ServiceRequest from '../../../models/ServiceRequest';
// IMPORTANT: User must be imported here so Mongoose registers the 'User' model
// before .populate() tries to resolve the ref — in Next.js API routes each
// handler can run in a fresh module context where User may not yet be loaded.
import User from '../../../models/User';
import Review from '../../../models/Review';
import { getUserFromReq } from '../../../lib/auth';
import mongoose from 'mongoose';

export default async function handler(req, res) {
  await dbConnect();

  const user = getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });

  if (req.method === 'GET') {
    try {
      // Cast the JWT string id to a real ObjectId so Mongoose compares
      // BSON ObjectId ↔ BSON ObjectId. This also ensures legacy documents
      // that were saved before proper casting was in place are still matched.
      let userOid;
      try {
        userOid = new mongoose.Types.ObjectId(user.id);
      } catch {
        // If id is somehow not a valid ObjectId hex string, fall back to the
        // raw string — Mongoose will do its best to cast it.
        userOid = user.id;
      }

      // A logged-in user might be a customer (requests they sent) or a
      // provider (requests they received) - return whichever applies.
      const asCustomer = await ServiceRequest.find({ customerId: userOid })
        .populate('providerId', 'name phone')
        .sort({ createdAt: -1 });

      const asProvider = await ServiceRequest.find({ providerId: userOid })
        .populate('customerId', 'name phone')
        .sort({ createdAt: -1 });

      // Debug: log the first raw result of each populate so we can confirm
      // fields are hydrated (remove once confirmed working).
      if (process.env.NODE_ENV !== 'production') {
        if (asCustomer.length > 0) {
          console.log('[DEBUG] asCustomer[0].providerId after populate:', asCustomer[0].providerId);
        }
        if (asProvider.length > 0) {
          console.log('[DEBUG] asProvider[0].customerId after populate:', asProvider[0].customerId);
        }
      }

      const completedSentIds = asCustomer
        .filter((r) => r.status === 'completed')
        .map((r) => r._id);
      const existingReviews = await Review.find({
        serviceRequestId: { $in: completedSentIds },
      }).select('serviceRequestId');
      const reviewedIds = new Set(existingReviews.map((rv) => rv.serviceRequestId.toString()));

      // Phone is only revealed once both sides have agreed (accepted or completed).
      const shouldSharePhone = (status) =>
        status === 'accepted' || status === 'completed';

      const format = (r, otherPartyField, otherPartyLabel) => {
        const otherParty = r[otherPartyField];
        const contactPhone =
          shouldSharePhone(r.status) && otherParty && otherParty.phone
            ? otherParty.phone
            : null;
        return {
          id: r._id,
          message: r.message,
          category: r.category,
          status: r.status,
          scheduledDate: r.scheduledDate,
          createdAt: r.createdAt,
          completedAt: r.completedAt,
          [otherPartyLabel]: otherParty ? otherParty.name : 'Unknown',
          otherPartyPhone: contactPhone,
        };
      };

      return res.status(200).json({
        sent: asCustomer.map((r) => ({
          ...format(r, 'providerId', 'providerName'),
          providerUserId: r.providerId ? r.providerId._id : null,
          hasReview: reviewedIds.has(r._id.toString()),
        })),
        received: asProvider.map((r) => ({
          ...format(r, 'customerId', 'customerName'),
          customerUserId: r.customerId ? r.customerId._id : null,
        })),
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
