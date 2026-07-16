# Home Service Directory (Trust Score MVP)

A directory of personalized, scheduled service providers (electricians, plumbers,
tutors, cleaners, movers, personal trainers, pet sitters, photographers,
private chefs/caterers) where providers earn a **trust score** from verified
activity — completed jobs, repeat customers, and identity verification —
instead of plain star ratings.

Built with Next.js (pages + API routes in one app), MongoDB/Mongoose, and
plain JWT + bcrypt auth, per the project's architecture decisions.

## Setup

1. Install dependencies:
   ```
   npm install
   ```

2. Copy the env example and fill in real values:
   ```
   cp .env.local.example .env.local
   ```
   - `MONGODB_URI` — a local MongoDB instance (`mongodb://localhost:27017/home-service-directory`)
     or a MongoDB Atlas connection string.
   - `JWT_SECRET` — any long random string.
   - `ADMIN_EMAILS` — comma-separated emails allowed to access `/admin/verifications`.
     Register a normal account with one of these emails to get admin access —
     there's no separate admin signup flow (see project spec, section 5.3).

3. Run the dev server:
   ```
   npm run dev
   ```
   Visit http://localhost:3000

## How the trust score works

```
score = (completedJobs * 10) + (repeatCustomers * 15) + (verified ? 15 : 0) + (hasProfilePhoto ? 5 : 0)
capped at 100
```

It's recalculated from scratch (not incremented) every time:
- A request is marked `completed`
- A provider's verification is `approved`
- A provider's profile (photo) is updated

This avoids the score ever drifting out of sync with the real data — see
`lib/trustScore.js`.

## Key design decisions carried over from the spec

- **Only the customer can mark a request "completed"**, and only on/after the
  scheduled date — this is what stops a provider from inflating their own
  score.
- Verification documents are uploaded as base64 data and stored directly on
  the `ProviderProfile` document — this simulates a real ID-verification
  pipeline without needing a third-party service or file storage setup.
- Admin access is a hardcoded email allowlist (`ADMIN_EMAILS`), not a full
  role/permission system — kept intentionally minimal per the spec.
- Counter-proposing a new date/time on a request is out of scope (v2 feature).

## Demo flow (the "wow moment")

1. Register a provider account, fill out their profile (score starts low/at 0).
2. Register a customer account (or use a second browser/incognito window),
   send that provider a service request with a near-future scheduled date.
3. As the provider, accept the request.
4. As an admin (an account whose email is in `ADMIN_EMAILS`), go to
   `/admin/verifications`, approve the provider's submitted document — watch
   the badge and score update.
5. Wait until the scheduled time passes (or just pick a scheduled date/time
   a minute in the future for the demo), then as the customer, mark the
   request "Complete" — watch the score jump again.
6. As the customer, leave a review.

## Project structure

```
pages/            Next.js pages (frontend) + pages/api (backend API routes)
models/           Mongoose schemas: User, ProviderProfile, ServiceRequest, Review
lib/              dbConnect, auth helpers, trust score calculation, client auth hook
components/       Navbar, ProviderCard, TrustScoreBar
styles/           Global CSS (no framework, just plain classes)
```
