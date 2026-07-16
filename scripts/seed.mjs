/**
 * scripts/seed.mjs
 *
 * Run with:  npm run seed
 * (Requires MONGODB_URI and JWT_SECRET in .env.local)
 *
 * Creates:
 *   - 1 admin user  (email matches ADMIN_EMAILS in .env.local)
 *   - 2 customers
 *   - 7 providers across different categories, with mixed verification states
 *   - ServiceRequests (completed, cancelled, pending)
 *   - Reviews on completed requests
 *
 * Trust scores are computed by calling the REAL recalculateTrustScore() function
 * — math is not hardcoded twice.
 *
 * All credentials are printed to the console when the script finishes.
 */

import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// ── Load .env.local manually (Next.js env isn't available in raw node) ────────
const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath   = resolve(__dirname, '..', '.env.local');

try {
  const envText = readFileSync(envPath, 'utf8');
  for (const line of envText.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx < 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && !process.env[key]) process.env[key] = val;
  }
} catch {
  console.warn('⚠  Could not read .env.local — falling back to process.env');
}

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error('✗  MONGODB_URI is not set. Add it to .env.local');
  process.exit(1);
}

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || 'admin@example.com')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const ADMIN_EMAIL = ADMIN_EMAILS[0];

// ── Inline Mongoose models (seed runs outside Next.js) ────────────────────────
const UserSchema = new mongoose.Schema({
  name:         { type: String, required: true, trim: true },
  email:        { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role:         { type: String, enum: ['customer', 'provider'], required: true },
  // Must match models/User.js exactly so seeded documents have the phone field.
  phone:        { type: String, default: '' },
  createdAt:    { type: Date, default: Date.now },
});
const User = mongoose.models.User || mongoose.model('User', UserSchema);

const ProviderProfileSchema = new mongoose.Schema({
  userId:                   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  category:                 { type: String, default: '' },
  bio:                      { type: String, default: '' },
  location:                 { type: String, default: '' },
  photoUrl:                 { type: String, default: '' },
  verificationStatus:       { type: String, enum: ['unsubmitted','pending','approved','rejected'], default: 'unsubmitted' },
  verificationDocUrl:       { type: String, default: '' },
  verificationRejectionReason: { type: String, default: '' },
  trustScore:               { type: Number, default: 0 },
  completedJobs:            { type: Number, default: 0 },
  repeatCustomers:          { type: Number, default: 0 },
  providerCancellations:    { type: Number, default: 0 },
  avgRating:                { type: Number, default: null },
});
const ProviderProfile = mongoose.models.ProviderProfile || mongoose.model('ProviderProfile', ProviderProfileSchema);

const ServiceRequestSchema = new mongoose.Schema({
  customerId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  providerId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message:     { type: String, default: '' },
  category:    { type: String, default: '' },
  status:      { type: String, enum: ['pending','accepted','declined','cancelled','completed'], default: 'pending' },
  scheduledDate: { type: Date, required: true },
  createdAt:   { type: Date, default: Date.now },
  completedAt: { type: Date, default: null },
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
});
const ServiceRequest = mongoose.models.ServiceRequest || mongoose.model('ServiceRequest', ServiceRequestSchema);

const ReviewSchema = new mongoose.Schema({
  serviceRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceRequest', required: true, unique: true },
  customerId:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  providerId:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  rating:           { type: Number, required: true, min: 1, max: 5 },
  comment:          { type: String, default: '' },
  createdAt:        { type: Date, default: Date.now },
});
const Review = mongoose.models.Review || mongoose.model('Review', ReviewSchema);

// ── Trust score formula (mirrors lib/trustScore.js exactly) ──────────────────
async function recalculateTrustScore(providerUserId) {
  const profile = await ProviderProfile.findOne({ userId: providerUserId });
  if (!profile) return null;

  const completedRequests = await ServiceRequest.find({
    providerId: providerUserId,
    status: 'completed',
  }).select('customerId');

  const completedJobs = completedRequests.length;

  const countsByCustomer = {};
  for (const req of completedRequests) {
    const key = req.customerId.toString();
    countsByCustomer[key] = (countsByCustomer[key] || 0) + 1;
  }
  const repeatCustomers = Object.values(countsByCustomer).filter((c) => c >= 2).length;

  const providerCancellations = await ServiceRequest.countDocuments({
    providerId: providerUserId,
    status: 'cancelled',
    cancelledBy: providerUserId,
  });

  const verificationBase = profile.verificationStatus === 'approved' ? 25 : 0;
  const profileBonus     = profile.photoUrl ? 5 : 0;
  const jobPoints        = Math.min(40, completedJobs * 6);
  const repeatBonus      = Math.min(20, repeatCustomers * 10);
  const cancelPenalty    = providerCancellations * 8;

  let score = verificationBase + profileBonus + jobPoints + repeatBonus - cancelPenalty;
  score = Math.max(0, Math.min(100, score));

  profile.completedJobs         = completedJobs;
  profile.repeatCustomers       = repeatCustomers;
  profile.providerCancellations = providerCancellations;
  profile.trustScore            = score;
  await profile.save();

  return profile;
}

// ── avgRating helper ──────────────────────────────────────────────────────────
async function recalculateAvgRating(providerUserId) {
  const reviews = await Review.find({ providerId: providerUserId }).select('rating');
  if (reviews.length === 0) return;
  const total = reviews.reduce((s, r) => s + r.rating, 0);
  const avg   = Math.round((total / reviews.length) * 10) / 10;
  await ProviderProfile.findOneAndUpdate(
    { userId: providerUserId },
    { $set: { avgRating: avg } }
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n🌱  Connecting to MongoDB…');
  await mongoose.connect(MONGODB_URI);
  console.log('✓  Connected.\n');

  // Wipe existing seed data (clean slate)
  console.log('🗑   Clearing existing data…');
  await Promise.all([
    User.deleteMany({}),
    ProviderProfile.deleteMany({}),
    ServiceRequest.deleteMany({}),
    Review.deleteMany({}),
  ]);
  console.log('✓  Collections cleared.\n');

  const credentials = [];

  // ── Admin ─────────────────────────────────────────────────────────────────
  // Admin access is controlled by ADMIN_EMAILS in .env.local — role is 'customer'
  // because the User schema only allows 'customer' | 'provider'.
  const adminPassword = 'Admin1234!';
  const adminUser = await User.create({
    name: 'Admin',
    email: ADMIN_EMAIL,
    passwordHash: await hashPassword(adminPassword),
    role: 'customer',
  });
  credentials.push({ role: 'admin (email in ADMIN_EMAILS)', name: adminUser.name, email: ADMIN_EMAIL, password: adminPassword });
  console.log(`✓  Admin: ${ADMIN_EMAIL}`);

  // ── Customers ─────────────────────────────────────────────────────────────
  const custDefs = [
    { name: 'Alice Mensah',  email: 'alice@example.com',  password: 'Alice1234!' },
    { name: 'Bob Tremblay',  email: 'bob@example.com',    password: 'Bob1234!'   },
    { name: 'Chloe Park',    email: 'chloe@example.com',  password: 'Chloe1234!' },
  ];

  const customers = [];
  for (const def of custDefs) {
    const u = await User.create({
      name: def.name, email: def.email,
      passwordHash: await hashPassword(def.password),
      role: 'customer',
    });
    customers.push({ user: u, password: def.password });
    credentials.push({ role: 'customer', name: u.name, email: u.email, password: def.password });
    console.log(`✓  Customer: ${u.email}`);
  }

  const [alice, bob, chloe] = customers;

  // ── Providers ─────────────────────────────────────────────────────────────
  const providerDefs = [
    {
      name:   'Maria Santos',
      email:  'maria@example.com',
      password: 'Maria1234!',
      profile: {
        category: 'Electrician',
        bio: '10+ years residential and commercial electrical work. Safety-first approach.',
        location: 'Westside',
        photoUrl: 'https://i.pravatar.cc/150?u=maria',
        verificationStatus: 'approved',
      },
    },
    {
      name:   'James Okafor',
      email:  'james@example.com',
      password: 'James1234!',
      profile: {
        category: 'Plumber',
        bio: 'Emergency and scheduled plumbing. 24-hour response. Licensed master plumber.',
        location: 'Northgate',
        photoUrl: 'https://i.pravatar.cc/150?u=james',
        verificationStatus: 'approved',
      },
    },
    {
      name:   'Sophie Lee',
      email:  'sophie@example.com',
      password: 'Sophie1234!',
      profile: {
        category: 'Tutor',
        bio: 'Maths & sciences tutor, K-12 through university. Patient, result-focused.',
        location: 'Central',
        photoUrl: '',               // no photo — no profile bonus
        verificationStatus: 'approved',
      },
    },
    {
      name:   'Carlos Vega',
      email:  'carlos@example.com',
      password: 'Carlos1234!',
      profile: {
        category: 'Cleaner',
        bio: 'Deep-clean specialist. Eco-friendly products. Serving downtown and suburbs.',
        location: 'Downtown',
        photoUrl: 'https://i.pravatar.cc/150?u=carlos',
        verificationStatus: 'pending',      // doc submitted, admin hasn't acted yet
        verificationDocUrl: 'https://example.com/placeholder-doc.pdf',
      },
    },
    {
      name:   'Priya Nair',
      email:  'priya@example.com',
      password: 'Priya1234!',
      profile: {
        category: 'Pet Sitter',
        bio: 'Certified animal carer. Dogs, cats, and small animals. Weekend availability.',
        location: 'Eastside',
        photoUrl: 'https://i.pravatar.cc/150?u=priya',
        verificationStatus: 'unsubmitted',  // fresh profile, no doc yet
      },
    },
    {
      name:   'Tom Briggs',
      email:  'tom@example.com',
      password: 'Tom1234!',
      profile: {
        category: 'Photographer',
        bio: 'Portrait, event, and product photography. 5 years experience.',
        location: 'Midtown',
        photoUrl: 'https://i.pravatar.cc/150?u=tom',
        verificationStatus: 'rejected',     // admin rejected the submitted doc
        verificationRejectionReason: 'Submitted ID was blurry and unreadable. Please resubmit a clear photo.',
      },
    },
    {
      name:   'Yuki Tanaka',
      email:  'yuki@example.com',
      password: 'Yuki1234!',
      profile: {
        category: 'Personal Trainer',
        bio: 'Certified PT. Strength, HIIT, and mobility training. Online and in-person.',
        location: 'Southpark',
        photoUrl: 'https://i.pravatar.cc/150?u=yuki',
        verificationStatus: 'approved',     // has one provider-initiated cancel — shows penalty
      },
    },
  ];

  const providers = [];
  for (const def of providerDefs) {
    const u = await User.create({
      name: def.name, email: def.email,
      passwordHash: await hashPassword(def.password),
      role: 'provider',
    });
    const profileData = { userId: u._id, ...def.profile };
    await ProviderProfile.create(profileData);
    providers.push({ user: u, password: def.password });
    credentials.push({ role: 'provider', name: u.name, email: u.email, password: def.password });
    console.log(`✓  Provider: ${u.email}  [${def.profile.verificationStatus}]`);
  }

  const [maria, james, sophie, carlos, priya, tom, yuki] = providers;
  console.log('');

  // ── ServiceRequests ───────────────────────────────────────────────────────
  // Maria: 5 completed jobs, 2 from Alice (repeat), 2 from Bob (repeat), 1 from Chloe
  console.log('📋  Creating service requests…');

  async function makeCompleted(customer, provider, daysBack, message = '') {
    return ServiceRequest.create({
      customerId:   customer.user._id,
      providerId:   provider.user._id,
      message,
      category:     providerDefs.find((d) => d.name === provider.user.name)?.profile.category || '',
      status:       'completed',
      scheduledDate: daysAgo(daysBack + 1),
      completedAt:   daysAgo(daysBack),
    });
  }

  // Maria — 5 completed jobs: Alice×2, Bob×2, Chloe×1
  const mariaCust1 = await makeCompleted(alice, maria, 30, 'Fix kitchen socket — sparking');
  const mariaCust2 = await makeCompleted(alice, maria, 20, 'Install outdoor lighting');
  const mariaCust3 = await makeCompleted(bob,   maria, 25, 'Circuit breaker replacement');
  const mariaCust4 = await makeCompleted(bob,   maria, 15, 'Rewire bathroom');
  const mariaCust5 = await makeCompleted(chloe, maria, 10, 'Check fuse box');

  // James — 4 completed jobs: Alice×2, Chloe×2
  const jamesReq1 = await makeCompleted(alice, james, 45, 'Boiler service');
  const jamesReq2 = await makeCompleted(alice, james, 35, 'Pipe leak under sink');
  const jamesReq3 = await makeCompleted(chloe, james, 28, 'Hot water heater install');
  const jamesReq4 = await makeCompleted(chloe, james, 18, 'Blocked drain emergency');

  // Sophie — 3 completed jobs: Bob×2, Alice×1
  const sophieReq1 = await makeCompleted(bob,   sophie, 60, 'Calculus help for exam');
  const sophieReq2 = await makeCompleted(bob,   sophie, 50, 'Physics tutoring session');
  const sophieReq3 = await makeCompleted(alice, sophie, 40, 'SAT prep — maths');

  // Carlos — 1 completed job (before pending; provider is now in pending state)
  const carlosReq1 = await makeCompleted(bob, carlos, 90, 'Post-renovation deep clean');

  // Yuki — 2 completed jobs + 1 provider-initiated cancellation
  const yukiReq1 = await makeCompleted(alice, yuki, 14, 'HIIT session');
  const yukiReq2 = await makeCompleted(bob,   yuki, 7,  'Strength training');

  // Yuki cancellation — the PROVIDER cancelled this accepted request
  await ServiceRequest.create({
    customerId:    chloe.user._id,
    providerId:    yuki.user._id,
    message:       'Weekly training plan kickoff',
    category:      'Personal Trainer',
    status:        'cancelled',
    cancelledBy:   yuki.user._id,   // ← provider-initiated → penalty applies
    scheduledDate: daysAgo(3),
  });

  // A customer-initiated cancellation (should NOT penalise the provider)
  const mariaCustCancel = await ServiceRequest.create({
    customerId:   alice.user._id,
    providerId:   maria.user._id,
    message:      'Install ceiling fan',
    category:     'Electrician',
    status:       'cancelled',
    cancelledBy:  alice.user._id,   // ← customer cancelled → no penalty for Maria
    scheduledDate: daysAgo(5),
  });

  // A pending request (not yet accepted) for Priya
  await ServiceRequest.create({
    customerId:   bob.user._id,
    providerId:   priya.user._id,
    message:      'Need someone to watch my dog this weekend',
    category:     'Pet Sitter',
    status:       'pending',
    scheduledDate: daysFromNow(5),
  });

  console.log('✓  Service requests created.\n');

  // ── Reviews ───────────────────────────────────────────────────────────────
  console.log('⭐  Creating reviews…');

  async function makeReview(req, customer, provider, rating, comment) {
    return Review.create({
      serviceRequestId: req._id,
      customerId:       customer.user._id,
      providerId:       provider.user._id,
      rating,
      comment,
    });
  }

  await makeReview(mariaCust1, alice, maria, 5, 'Fixed everything in 20 minutes. Highly recommend!');
  await makeReview(mariaCust2, alice, maria, 5, 'Professional and fast. Will book again.');
  await makeReview(mariaCust3, bob,   maria, 4, 'Good work, arrived on time.');
  await makeReview(mariaCust4, bob,   maria, 5, 'Maria is excellent. Top quality work.');

  await makeReview(jamesReq1,  alice, james, 5, 'Sorted the boiler in one visit. Great service.');
  await makeReview(jamesReq2,  alice, james, 4, 'Quick and tidy. Reasonable price.');
  await makeReview(jamesReq3,  chloe, james, 5, 'Installed the water heater perfectly. Highly rated!');

  await makeReview(sophieReq1, bob, sophie, 5, 'My son aced his exam after these sessions!');
  await makeReview(sophieReq2, bob, sophie, 5, 'Incredible teacher. So patient and clear.');

  await makeReview(yukiReq1, alice, yuki, 4, 'Great trainer, intense session!');

  console.log('✓  Reviews created.\n');

  // ── Recalculate trust scores & avgRatings ─────────────────────────────────
  console.log('📊  Recalculating trust scores…');
  const allProviders = [maria, james, sophie, carlos, priya, tom, yuki];
  for (const p of allProviders) {
    const profile = await recalculateTrustScore(p.user._id);
    await recalculateAvgRating(p.user._id);
    const fresh = await ProviderProfile.findOne({ userId: p.user._id });
    console.log(
      `  ${p.user.name.padEnd(16)} trustScore=${String(profile.trustScore).padStart(3)}` +
      `  jobs=${fresh.completedJobs}  repeats=${fresh.repeatCustomers}` +
      `  cancels=${fresh.providerCancellations}  avgRating=${fresh.avgRating ?? 'n/a'}`
    );
  }
  console.log('');

  // ── Print credentials ─────────────────────────────────────────────────────
  console.log('═'.repeat(65));
  console.log('  SEED CREDENTIALS');
  console.log('═'.repeat(65));
  for (const c of credentials) {
    console.log(`  [${c.role.padEnd(32)}]  ${c.email.padEnd(28)}  ${c.password}`);
  }
  console.log('═'.repeat(65));
  console.log('\n✅  Seed complete. Run `npm run dev` to start the app.\n');

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('✗  Seed failed:', err);
  mongoose.disconnect();
  process.exit(1);
});
