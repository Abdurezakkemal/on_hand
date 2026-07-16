import dbConnect from '../../../lib/dbConnect';
import ServiceRequest from '../../../models/ServiceRequest';
import { getUserFromReq } from '../../../lib/auth';
import { recalculateTrustScore } from '../../../lib/trustScore';

export default async function handler(req, res) {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', ['PATCH']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = getUserFromReq(req);
    if (!user) return res.status(401).json({ error: 'Not authenticated' });

    await dbConnect();

    const { id } = req.query;
    const { action } = req.body || {};

    if (!['accept', 'decline', 'cancel', 'complete'].includes(action)) {
      return res
        .status(400)
        .json({ error: 'action must be one of accept, decline, cancel, complete' });
    }

    const serviceRequest = await ServiceRequest.findById(id);
    if (!serviceRequest) {
      return res.status(404).json({ error: 'Request not found' });
    }

    const isCustomer = serviceRequest.customerId.toString() === user.id;
    const isProvider = serviceRequest.providerId.toString() === user.id;

    if (!isCustomer && !isProvider) {
      return res.status(403).json({ error: 'You are not part of this request' });
    }

    const now = new Date();

    if (action === 'accept' || action === 'decline') {
      if (!isProvider) {
        return res.status(403).json({ error: 'Only the provider can accept or decline a request' });
      }
      if (serviceRequest.status !== 'pending') {
        return res.status(409).json({ error: `Cannot ${action} a request that is "${serviceRequest.status}"` });
      }
      serviceRequest.status = action === 'accept' ? 'accepted' : 'declined';
    }

    if (action === 'cancel') {
      if (serviceRequest.status !== 'accepted') {
        return res.status(409).json({ error: 'Only an accepted request can be cancelled' });
      }
      if (now >= serviceRequest.scheduledDate) {
        return res
          .status(409)
          .json({ error: 'This request cannot be cancelled after its scheduled date has passed' });
      }
      serviceRequest.status = 'cancelled';
      serviceRequest.cancelledBy = user.id;
    }

    if (action === 'complete') {
      // Only the customer can mark completion, and only on/after the
      // scheduled date - this is what prevents providers from inflating
      // their own trust score.
      if (!isCustomer) {
        return res.status(403).json({ error: 'Only the customer can mark a request complete' });
      }
      if (serviceRequest.status !== 'accepted') {
        return res.status(409).json({ error: 'Only an accepted request can be completed' });
      }
      if (now < serviceRequest.scheduledDate) {
        return res
          .status(409)
          .json({ error: 'This request cannot be marked complete before its scheduled date' });
      }
      serviceRequest.status = 'completed';
      serviceRequest.completedAt = now;
    }

    await serviceRequest.save();

    // Recalculate after any event that can shift the trust score.
    // - 'complete'  → completedJobs / repeatCustomers change
    // - 'cancel'    → providerCancellations may change (only if cancelledBy === provider)
    // - 'approve' / 'reject' handled in the admin verifications route
    if (action === 'complete' || action === 'cancel') {
      await recalculateTrustScore(serviceRequest.providerId);
    }

    return res.status(200).json({ request: serviceRequest });
  } catch (err) {
    console.error('update request error:', err);
    return res.status(500).json({ error: 'Failed to update request' });
  }
}
