import mongoose from 'mongoose';

const ProviderProfileSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  category: {
    type: String,
    default: '',
    enum: [
      '',
      'Electrician',
      'Plumber',
      'Tutor',
      'Cleaner',
      'Mover',
      'Personal Trainer',
      'Pet Sitter',
      'Photographer',
      'Private Chef / Caterer',
    ],
  },
  bio: { type: String, default: '' },
  location: { type: String, default: '' },
  photoUrl: { type: String, default: '' },
  verificationStatus: {
    type: String,
    enum: ['unsubmitted', 'pending', 'approved', 'rejected'],
    default: 'unsubmitted',
  },
  verificationDocUrl: { type: String, default: '' },
  verificationRejectionReason: { type: String, default: '' },
  trustScore: { type: Number, default: 0 },
  completedJobs: { type: Number, default: 0 },
  repeatCustomers: { type: Number, default: 0 },
  // Count of cancellations the provider themselves initiated (cancelledBy === userId).
  // Customer-initiated cancellations do NOT count — see trustScore.js.
  providerCancellations: { type: Number, default: 0 },
  // Average of all Review.rating for this provider. Display-only — does NOT
  // feed into the trust score (reviews are opinions, not verified behaviour).
  avgRating: { type: Number, default: null },
});

export default mongoose.models.ProviderProfile ||
  mongoose.model('ProviderProfile', ProviderProfileSchema);
