import mongoose from 'mongoose';

const ServiceRequestSchema = new mongoose.Schema({
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, default: '' },
  category: { type: String, default: '' },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'declined', 'cancelled', 'completed'],
    default: 'pending',
  },
  scheduledDate: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  completedAt: { type: Date, default: null },
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
});

export default mongoose.models.ServiceRequest ||
  mongoose.model('ServiceRequest', ServiceRequestSchema);
