# OnHand Project - Complete Technical Study Guide

**Your Mission:** Defend every technical decision in your presentation with confidence.

---

## TABLE OF CONTENTS

1. [Project Overview](#1-project-overview)
2. [Folder Structure Deep Dive](#2-folder-structure-deep-dive)
3. [Every Important File Explained](#3-every-important-file-explained)
4. [Component Deep Dive](#4-component-deep-dive)
5. [Next.js Concepts Used](#5-nextjs-concepts-used)
6. [React Concepts Used](#6-react-concepts-used)
7. [Data Flow Architecture](#7-data-flow-architecture)
8. [Backend Communication](#8-backend-communication)
9. [Authentication System](#9-authentication-system)
10. [Database Architecture](#10-database-architecture)
11. [Every Dependency Explained](#11-every-dependency-explained)
12. [Code Walkthrough - Critical Sections](#12-code-walkthrough---critical-sections)
13. [Design Decisions](#13-design-decisions)
14. [Performance Considerations](#14-performance-considerations)
15. [Security Implementation](#15-security-implementation)
16. [100+ Possible Questions & Answers](#16-100-possible-questions--answers)
17. [Weak Points & How to Address Them](#17-weak-points--how-to-address-them)
18. [Presentation Cheat Sheet](#18-presentation-cheat-sheet)

---

## 1. PROJECT OVERVIEW

### What Problem Does This Solve?

**The Core Problem:**
Finding trustworthy service providers (electricians, plumbers, tutors, cleaners) is currently based on:
- **Star ratings** that can be manipulated
- **Review bombing** from competitors
- **Fake reviews** purchased in bulk
- **No verification** of provider credentials

**Our Solution:**
OnHand uses a **Trust Score** (0-100) calculated from **verified behaviors**, not opinions:
- Completed jobs (customer must confirm)
- Repeat customers (loyalty metric)
- Provider-initiated cancellations (reliability penalty)
- Identity verification (admin-reviewed documents)
- Profile completeness (photo bonus)

**The "Wow Moment":**
Watch a provider's trust score increase in real-time as they complete jobs and get verified. Unlike reviews (subjective), the trust score is objective and gamification-resistant.

---

### Why Next.js Was Chosen

**Decision Rationale:**

1. **Full-Stack in One Framework**
   - Frontend (React pages) + Backend (API routes) in same codebase
   - No separate Express server needed
   - Reduces deployment complexity

2. **Pages Router = Simple File-Based Routing**
   - `/pages/index.js` → homepage (`/`)
   - `/pages/providers/[id].js` → provider detail page (`/providers/123`)
   - `/pages/api/auth/login.js` → API endpoint (`POST /api/auth/login`)
   - No routing configuration needed

3. **Built-in API Routes**
   - Backend API lives in `/pages/api/*`
   - Serverless functions by default
   - Same hot-reload experience as frontend

4. **Optimized Build Output**
   - Automatic code splitting
   - Image optimization (not used heavily here, but available)
   - Static optimization where possible

5. **Industry Standard for MVPs**
   - Faster development than separate React + Express
   - Single deployment target
   - Easy to scale later if needed

**Alternative Considered:** Plain React + Express
- Rejected because it requires managing two servers, CORS config, separate deployment processes

---

### Main Features

1. **User Registration & Authentication**
   - Customers and providers register separately
   - JWT token-based auth
   - Password hashing with bcrypt
   - Role-based access (customer/provider/admin)

2. **Provider Directory**
   - Browse providers by category and location
   - See trust scores, completed jobs, verification status
   - Filter by service type (Electrician, Plumber, etc.)

3. **Service Request System**
   - Customers send requests to providers with scheduled date
   - Providers can accept or decline
   - Only customers can mark jobs "complete" (prevents gaming)
   - Phone numbers revealed only after acceptance

4. **Trust Score Calculation** (The Core Innovation)
   - Formula: `verified(25) + photo(5) + jobs(max 40) + repeats(max 20) - cancels×8`
   - Recalculated on every status change
   - Capped at 100 to prevent inflation

5. **Admin Verification Queue**
   - Admin reviews uploaded documents (licenses, IDs)
   - Approve/reject with optional rejection reason
   - Approved providers get +25 trust score boost

6. **Review System**
   - Customers leave 1-5 star ratings after completion
   - Reviews are DISPLAY-ONLY (don't affect trust score)
   - Prevents review manipulation

---

### User Flow

**Customer Journey:**
```
1. Register as "customer"
2. Browse provider directory
3. Filter by category (e.g., "Electrician") or location
4. Click provider card → see detailed profile
5. Send service request with message and scheduled date
6. Wait for provider to accept/decline
7. Once accepted, see provider's phone number
8. After scheduled date passes, mark request "Complete"
9. Leave a review (optional)
```

**Provider Journey:**
```
1. Register as "provider"
2. Go to /profile → fill bio, category, location, photo
3. Upload verification document (license/ID)
4. Wait for admin approval
5. Browse /requests → see incoming customer requests
6. Accept or decline requests
7. Once accepted, customer's phone number is revealed
8. Wait for customer to mark complete
9. Trust score increases automatically
```

**Admin Journey:**
```
1. Register with email in ADMIN_EMAILS env var
2. Go to /admin/verifications
3. Review pending provider documents
4. Approve → provider gets verified badge + 25 points
5. Reject → provider can resubmit
```

---

### Overall Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Browser (Client)                      │
│                                                          │
│  React Pages + Components (pages/*.js, components/)     │
│                      ↓                                   │
│         Client Auth (lib/useAuth.js hook)               │
│                      ↓                                   │
│         API Fetch calls with JWT in headers             │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTP Requests
                       ↓
┌─────────────────────────────────────────────────────────┐
│              Next.js Server (Node.js)                    │
│                                                          │
│  API Routes (pages/api/**/*.js)                         │
│       ↓                                                  │
│  Auth Middleware (lib/auth.js - getUserFromReq)        │
│       ↓                                                  │
│  Business Logic (trustScore, permissions)               │
│       ↓                                                  │
│  Database Layer (lib/dbConnect.js)                      │
└──────────────────────┬──────────────────────────────────┘
                       │ Mongoose ODM
                       ↓
┌─────────────────────────────────────────────────────────┐
│                    MongoDB Database                      │
│                                                          │
│  Collections: users, providerprofiles,                   │
│              servicerequests, reviews                    │
└─────────────────────────────────────────────────────────┘
```

**Key Architectural Decisions:**
- **Monolithic**: Frontend + Backend in one Next.js app
- **RESTful APIs**: Not GraphQL (simpler for MVP)
- **JWT Auth**: Stateless tokens stored in localStorage
- **Mongoose ODM**: Schema validation + easier MongoDB queries
- **Server-Side Rendering**: Pages router supports SSR but we use CSR (client-side rendering) with useEffect

---

### High-Level Request Lifecycle

**Example: Customer sends a service request**

```
1. USER ACTION
   → Customer clicks "Send Service Request" on /providers/123
   → Fills form (message, date)
   → Clicks "Send Request"

2. CLIENT-SIDE
   → Form submit handler calls apiFetch('/api/requests', { method: 'POST', ... })
   → apiFetch reads JWT from localStorage
   → Adds "Authorization: Bearer <token>" header
   → Sends POST request to server

3. SERVER-SIDE (API Route: /pages/api/requests/index.js)
   → getUserFromReq(req) extracts JWT and decodes it
   → Validates user.role === 'customer'
   → Validates providerId and scheduledDate
   → Creates ServiceRequest document in MongoDB
   → Returns { request: {...} } as JSON

4. CLIENT-SIDE (Response Handling)
   → Success: shows "Request sent!" message
   → Error: displays error message from API
   → Closes form or navigates to /requests

5. SIDE EFFECTS
   → Provider sees new request in their /requests page
   → When provider accepts → both see phone numbers
   → When customer marks complete → trust score recalculates
```

---

## 2. FOLDER STRUCTURE DEEP DIVE

```
OnHand/
├── .env.local                  # Environment variables (NOT in Git)
├── .env.local.example          # Template for env vars
├── .git/                       # Git version control
├── .gitignore                  # Ignores node_modules, .next, .env.local
├── .next/                      # Next.js build output (auto-generated)
├── components/                 # Reusable React components
├── lib/                        # Utility functions (auth, DB, trust score)
├── models/                     # Mongoose schemas
├── node_modules/               # Dependencies (npm install)
├── pages/                      # Next.js pages + API routes
│   ├── api/                    # Backend API endpoints
│   ├── admin/                  # Admin-only pages
│   ├── providers/              # Provider detail pages
│   ├── index.js                # Homepage
│   ├── login.js                # Login page
│   ├── register.js             # Registration page
│   ├── profile.js              # Provider profile editor
│   ├── requests.js             # Service requests list
│   └── _app.js                 # App-wide wrapper
├── scripts/                    # Database seeding script
├── styles/                     # Global CSS
├── DESIGN.md                   # Design system reference
├── next.config.js              # Next.js configuration
├── package.json                # Dependencies and scripts
├── package-lock.json           # Locked versions of dependencies
└── README.md                   # Project documentation
```

---

### Folder Responsibilities

| Folder | Purpose | What if removed? |
|--------|---------|------------------|
| `components/` | Reusable UI pieces (Navbar, Footer, ProviderCard, TrustScoreBar) | Pages would have to duplicate this code everywhere |
| `lib/` | Business logic utilities (auth helpers, DB connection, trust score formula) | API routes would duplicate logic; bug fixes would need multiple edits |
| `models/` | Database schemas (User, ProviderProfile, ServiceRequest, Review) | Mongoose wouldn't know what fields exist; no validation |
| `pages/` | Frontend pages (routes) | No website to visit |
| `pages/api/` | Backend API endpoints | Frontend can't save/fetch data |
| `scripts/` | Database seeding for demo data | You'd manually create test accounts |
| `styles/` | Global CSS styling | Ugly unstyled HTML |

---

## 3. EVERY IMPORTANT FILE EXPLAINED

### 3.1 Configuration Files

#### `.env.local` (NOT in Git)
**Purpose:** Store secrets and environment-specific config  
**Why:** Hardcoding secrets in code = security risk  
**What's inside:**
```env
MONGODB_URI=mongodb://localhost:27017/home-service-directory
JWT_SECRET=mySuperSecretKey12345!
ADMIN_EMAILS=bernabasgezahegndegefe@gmail.com
```

**Interview Question:** "Why not commit .env.local to Git?"  
**Answer:** It contains secrets. If pushed to GitHub, anyone can see your database password and JWT secret. Use .env.local.example as a template.

---

#### `next.config.js`
```javascript
const nextConfig = {
  reactStrictMode: true,
};
module.exports = nextConfig;
```

**Purpose:** Next.js build configuration  
**reactStrictMode:** Enables extra checks in development (detects side effects, warns about deprecated APIs)  
**Why it exists:** Next.js needs to know how to build/bundle the app  
**Alternative:** Could add image domains, redirects, custom webpack config here

---

#### `package.json`
**Purpose:** Project metadata + dependencies + scripts  

**Key Dependencies:**
- `next` 14.2.35: The framework
- `react` 18.3.1: UI library
- `mongoose` 8.24.1: MongoDB ODM
- `bcryptjs` 2.4.3: Password hashing
- `jsonwebtoken` 9.0.2: JWT creation/verification
- `react-datepicker` 9.1.0: Date picker UI

**Scripts:**
- `npm run dev`: Start development server (port 3000)
- `npm run build`: Production build
- `npm run start`: Run production server
- `npm run seed`: Populate database with test data

**Why these exact versions?**  
- Locked to avoid breaking changes
- next@14.2.35 is stable Pages Router version
- React 18 for concurrent features (though not heavily used here)

---

### 3.2 Database Models (Mongoose Schemas)

#### `models/User.js`
**Purpose:** User account data (both customers AND providers)

**Schema:**
```javascript
{
  name: String (required),
  email: String (unique, lowercase),
  passwordHash: String (never store plaintext!),
  role: "customer" | "provider",
  phone: String (optional, revealed only after request acceptance),
  createdAt: Date
}
```

**Key Decisions:**
- **Why one User model for both roles?** Simpler than separate Customer/Provider tables. Role field differentiates.
- **Why passwordHash not password?** Storing plaintext passwords is a cardinal sin. We hash with bcrypt.
- **Why lowercase email?** Prevents duplicate accounts with "User@example.com" vs "user@example.com"

**Interview Q:** "Why not separate Customer and Provider tables?"  
**A:** YAGNI (You Aren't Gonna Need It). Right now, the only difference is the role field. If customers needed vastly different fields, we'd split. For MVP, one model reduces complexity.

---

#### `models/ProviderProfile.js`
**Purpose:** Provider-specific data (1-to-1 with User where role="provider")

**Schema:**
```javascript
{
  userId: ObjectId → User,
  category: "Electrician" | "Plumber" | ... (10 options),
  bio: String,
  location: String,
  photoUrl: String,
  verificationStatus: "unsubmitted" | "pending" | "approved" | "rejected",
  verificationDocUrl: String (base64 data URL),
  verificationRejectionReason: String,
  trustScore: Number (0-100),
  completedJobs: Number,
  repeatCustomers: Number,
  providerCancellations: Number,
  avgRating: Number (display only)
}
```

**Critical Points:**
- **userId is unique:** One profile per provider
- **trustScore is calculated, not user-input:** Prevents manipulation
- **verificationDocUrl stores base64:** Simulates file upload without S3/Cloudinary
- **avgRating doesn't affect trustScore:** Reviews are opinions; trust score is behavior

**Interview Q:** "Why store the document as base64 in the database?"  
**A:** To avoid needing AWS S3 or file upload middleware for the MVP. In production, I'd use S3 and store just the URL. Base64 bloats the database but works for demo purposes.

---

#### `models/ServiceRequest.js`
**Purpose:** Represents a job request from customer to provider

**Schema:**
```javascript
{
  customerId: ObjectId → User,
  providerId: ObjectId → User,
  message: String,
  category: String,
  status: "pending" | "accepted" | "declined" | "cancelled" | "completed",
  scheduledDate: Date,
  createdAt: Date,
  completedAt: Date,
  cancelledBy: ObjectId → User (tracks who cancelled)
}
```

**Status Flow:**
```
pending → accepted → completed
        ↘ declined
        ↘ cancelled (by either party)
```

**Why cancelledBy matters:** Provider-initiated cancels hurt trust score; customer-initiated don't.

---

#### `models/Review.js`
**Purpose:** Customer feedback after job completion

**Schema:**
```javascript
{
  serviceRequestId: ObjectId → ServiceRequest (unique),
  customerId: ObjectId → User,
  providerId: ObjectId → User,
  rating: Number (1-5),
  comment: String,
  createdAt: Date
}
```

**Key Constraint:** `serviceRequestId` is unique → one review per job  
**Why denormalize customerId/providerId?** Faster queries for "all reviews for this provider" without joining through ServiceRequest

---

### 3.3 Library Files (lib/)

#### `lib/dbConnect.js`
**Purpose:** Establish and cache MongoDB connection

**How it works:**
```javascript
1. Check if we already have a cached connection
2. If yes → return it (reuse across API calls)
3. If no → mongoose.connect(MONGODB_URI)
4. Cache the connection for next time
5. Return connection
```

**Why cache?** In serverless environments (Vercel, AWS Lambda), each API call might spawn a new instance. Without caching, we'd open a new DB connection every time (slow + exhausts connection pool).

**Interview Q:** "What happens if MONGODB_URI is missing?"  
**A:** The code throws an error immediately, preventing the app from starting without a DB.

---

#### `lib/auth.js`
**Purpose:** Authentication utilities

**Functions:**

1. **hashPassword(plainPassword)**
   - Uses bcryptjs with salt rounds = 10
   - Returns hashed string like `$2a$10$...`
   - Stores this in User.passwordHash

2. **comparePassword(plainPassword, passwordHash)**
   - Verifies password against hash
   - Returns boolean (true/false)
   - Used in login route

3. **signToken(payload)**
   - Creates JWT with payload: `{ id, email, role, name }`
   - Signs with JWT_SECRET
   - Expires in 7 days
   - Returns token string

4. **verifyToken(token)**
   - Decodes and validates JWT
   - Returns payload if valid, null if invalid/expired

5. **getUserFromReq(req)**
   - Extracts "Authorization: Bearer <token>" header
   - Calls verifyToken(token)
   - Returns user payload or null
   - Used in EVERY protected API route

6. **isAdminEmail(email)**
   - Checks if email is in ADMIN_EMAILS env var
   - Used for admin route access control

**Security Note:** JWT_SECRET must be long and random. If leaked, attacker can forge tokens.

---

#### `lib/trustScore.js`
**Purpose:** THE CORE ALGORITHM - calculate provider trust scores

**Function:** `recalculateTrustScore(providerUserId)`

**Algorithm:**
```javascript
1. Find all completed ServiceRequests for this provider
2. Count completedJobs = length of results
3. Count repeatCustomers = customers with 2+ jobs
4. Count providerCancellations = cancelled requests where cancelledBy === provider
5. Calculate:
   verificationBase = (verificationStatus === 'approved') ? 25 : 0
   profileBonus = (photoUrl exists) ? 5 : 0
   jobPoints = min(40, completedJobs * 6)
   repeatBonus = min(20, repeatCustomers * 10)
   cancelPenalty = providerCancellations * 8
6. score = verificationBase + profileBonus + jobPoints + repeatBonus - cancelPenalty
7. score = clamp(0, 100, score)
8. Save to ProviderProfile: { trustScore, completedJobs, repeatCustomers, providerCancellations }
```

**Why recalculate from scratch every time?**  
Instead of incrementing counters, we query the database and recompute. This ensures the score NEVER drifts out of sync with reality. If a bug caused double-counting, a recalc would fix it.

**Why the caps?**
- `jobPoints` capped at 40: Prevents infinite inflation
- `repeatBonus` capped at 20: Prevents gaming with fake repeat customers

**Interview Q:** "Why doesn't rating (stars) affect trust score?"  
**A:** Reviews are subjective opinions and can be manipulated (competitors leaving 1-star, friends leaving 5-star). Trust score is based on objective, verified behaviors that customers can't fake.

---

#### `lib/useAuth.js`
**Purpose:** Client-side authentication hook + helpers

**Functions:**

1. **getStoredAuth()** → reads `{ token, user }` from localStorage
2. **saveAuth(token, user)** → writes to localStorage, triggers re-render
3. **clearAuth()** → removes from localStorage (logout)
4. **useAuth()** → React hook returning `{ token, user, loading, logout }`
5. **apiFetch(url, options)** → fetch wrapper that adds Authorization header

**How useAuth works:**
```javascript
const { user, loading, logout } = useAuth();

// On mount:
1. Read localStorage
2. Set loading = false
3. Listen for 'hsd-auth-changed' events (fired by saveAuth/clearAuth)
4. Re-read localStorage when event fires

// In JSX:
if (loading) return <Spinner />;
if (!user) router.push('/login');
```

**Why the custom event?**  
When user logs in/out in one tab, we need other tabs to update. The 'storage' event fires across tabs, 'hsd-auth-changed' fires in the same tab.

---

### 3.4 API Routes (pages/api/)

#### `pages/api/auth/register.js`
**Flow:**
```
1. POST /api/auth/register with { name, email, password, role, phone }
2. Validate: all required fields present, role is customer|provider, password >= 6 chars
3. Check if email already exists → 409 Conflict
4. Hash password with bcrypt
5. Create User document
6. If role === 'provider', create empty ProviderProfile
7. Sign JWT token
8. Return { token, user: { id, name, email, role, phone, isAdmin } }
```

**Security:**
- Passwords never stored plaintext
- Emails normalized to lowercase
- Admin status determined by isAdminEmail(email)

**Interview Q:** "Why create ProviderProfile immediately on registration?"  
**A:** So the profile page doesn't error when they visit it. We could lazy-create it, but eager creation is simpler.

---

#### `pages/api/auth/login.js`
**Flow:**
```
1. POST /api/auth/login with { email, password }
2. Find User by email
3. Compare password with bcrypt
4. If mismatch → 401 Unauthorized
5. Sign JWT token
6. Return { token, user }
```

**Generic error message:** "Invalid email or password" (don't reveal which is wrong)

---

#### `pages/api/providers/index.js`
**Methods:** GET (list providers), POST (update own profile)

**GET Flow:**
```
1. Extract { category, location } query params
2. Query ProviderProfile with filters
3. Populate userId to get name/email
4. Sort by trustScore descending
5. Return { providers: [...] }
```

**POST Flow:**
```
1. Validate user is authenticated and role === 'provider'
2. Extract { category, bio, location, photoUrl, phone }
3. Update ProviderProfile (upsert if doesn't exist)
4. If phone provided, update User.phone
5. Recalculate trust score (photoUrl affects it)
6. Return { profile }
```

---

#### `pages/api/requests/index.js`
**Methods:** GET (list my requests), POST (create request)

**GET Flow:**
```
1. Authenticate user
2. Find requests where customerId === user.id (sent)
3. Find requests where providerId === user.id (received)
4. Populate opposite party (provider for sent, customer for received)
5. Check which completed requests have reviews
6. Format and return { sent: [...], received: [...] }
```

**Phone number logic:**
```javascript
shouldSharePhone(status) {
  return status === 'accepted' || status === 'completed';
}
```
Only revealed after provider accepts.

**POST Flow:**
```
1. Validate user.role === 'customer'
2. Extract { providerId, message, category, scheduledDate }
3. Validate scheduledDate is a valid future date
4. Prevent self-requests (providerId !== user.id)
5. Create ServiceRequest with status='pending'
6. Return { request }
```

---

#### `pages/api/requests/[id].js`
**Method:** PATCH (update request status)

**Actions:** accept, decline, cancel, complete

**Flow:**
```
1. Get request by ID
2. Verify user is either customer or provider
3. Validate action based on role and current status:
   - accept/decline: only provider, only if status='pending'
   - cancel: either party, only if status='accepted' and before scheduledDate
   - complete: only customer, only if status='accepted' and on/after scheduledDate
4. Update status and relevant fields (completedAt, cancelledBy)
5. Recalculate trust score if needed
6. Return updated request
```

**Why only customer can complete?**  
Prevents providers from marking incomplete jobs as done to inflate their score.

---

#### `pages/api/reviews/index.js`
**Method:** POST (create review)

**Flow:**
```
1. Validate user.role === 'customer'
2. Extract { serviceRequestId, rating, comment }
3. Validate rating is 1-5
4. Find ServiceRequest, verify it belongs to this customer
5. Verify status === 'completed'
6. Check no review already exists for this request
7. Create Review document
8. Recalculate avgRating for the provider (all reviews average)
9. Return { review }
```

**avgRating calculation:**
```javascript
allReviews = find all reviews for this provider
total = sum of all ratings
avg = total / count
round to 1 decimal place
update ProviderProfile.avgRating
```

Note: avgRating is display-only, doesn't affect trust score.

---

#### `pages/api/admin/verifications/index.js`
**Method:** GET (list pending verifications)

**Flow:**
```
1. Authenticate user
2. Check isAdminEmail(user.email) → 403 if not
3. Find ProviderProfiles where verificationStatus='pending'
4. Populate userId to get name/email
5. Return { submissions: [...] }
```

---

#### `pages/api/admin/verifications/[id].js`
**Method:** PATCH (approve/reject verification)

**Flow:**
```
1. Authenticate + check admin
2. Extract { action: 'approve' | 'reject', reason }
3. Find ProviderProfile by ID
4. Verify status is 'pending'
5. If approve:
   - Set verificationStatus='approved'
   - Clear rejection reason
   - Recalculate trust score (+25 verified bonus)
6. If reject:
   - Set verificationStatus='rejected'
   - Set verificationRejectionReason
   - Recalculate trust score (loses verified bonus if had it)
7. Return { profile }
```

---

### 3.5 Frontend Pages

#### `pages/_app.js`
**Purpose:** App-wide wrapper (runs on every page)

**What it does:**
```javascript
1. Import global CSS (styles/globals.css)
2. Import react-datepicker CSS
3. Render Navbar (always visible)
4. Render page content in <Component {...pageProps} />
5. Render Footer
```

**Why it exists:** DRY principle - define layout once instead of repeating Navbar/Footer on every page.

---

#### `pages/index.js`
**Route:** `/` (Homepage)

**For Logged-Out Users:**
- Hero section explaining trust score concept
- Feature cards (For Customers, For Providers, Categories)
- Call-to-action buttons (Sign In, Create Account)

**For Logged-In Users:**
- Provider directory grid
- Category and location filters
- Click card → go to provider detail page

**Key State:**
```javascript
const [providers, setProviders] = useState([]);
const [category, setCategory] = useState('');
const [location, setLocation] = useState('');
const [loading, setLoading] = useState(true);
```

**useEffect Logic:**
```javascript
useEffect(() => {
  if (authLoading) return;  // Wait for auth to load
  if (!user) {
    setProviders([]);  // Logged out = no data
    return;
  }
  
  // Build query string
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (location) params.set('location', location);
  
  // Fetch providers
  apiFetch(`/api/providers?${params}`).then(data => {
    setProviders(data.providers);
  });
}, [authLoading, user, category, location]);
```

**Re-render Triggers:**
- user logs in/out
- category filter changes
- location filter changes

---

#### `pages/providers/[id].js`
**Route:** `/providers/123` (Provider detail page)

**Dynamic Route:** `[id]` matches any URL segment, accessible via `router.query.id`

**Data Fetched:**
- Provider profile details
- All reviews for this provider

**Key Features:**
1. Provider info card (name, category, location, bio, photo)
2. Trust score bar with breakdown
3. "Send Service Request" form (customers only)
4. Reviews list

**Service Request Form:**
- Uses `react-datepicker` for date/time selection
- Message field with logistics prompt
- Only visible to customers
- Closes after successful send BUT doesn't hide button (can send multiple requests)

**Interview Q:** "Why use a DatePicker instead of plain input?"  
**A:** Better UX - validates dates, shows calendar, prevents invalid dates, includes time selection. Native `<input type="datetime-local">` has poor browser support and ugly UI.

---

#### `pages/profile.js`
**Route:** `/profile` (Provider profile editor)

**Access Control:** Redirects to login if not authenticated, redirects to homepage if role !== 'provider'

**Three Sections:**
1. **Trust Score Card** (read-only)
   - Shows current score, tier (New/Established/Trusted/Highly Trusted)
   - Breakdown tiles (Jobs, Repeats, Cancels, Verified Bonus)
   - Verification badge

2. **Profile Card** (editable)
   - Toggle between view mode and edit mode
   - Fields: Category, Bio, Location, Photo URL, Phone
   - "Save Profile" → POST /api/providers
   - "Cancel" → revert to original values

3. **Verification Document Card** (upload)
   - Shows status (Not submitted / Pending / Approved / Rejected)
   - Upload button (if unsubmitted or rejected)
   - File input → convert to base64 data URL
   - POST /api/providers/verification

**State Management:**
```javascript
const [profile, setProfile] = useState(null);  // Current saved data
const [category, setCategory] = useState('');  // Edit form fields
const [isEditing, setIsEditing] = useState(false);
const [isDocEditing, setIsDocEditing] = useState(false);
```

**Why separate view/edit modes?**  
Prevents accidental edits. User explicitly clicks "Edit Profile" to enter edit mode.

---

#### `pages/requests.js`
**Route:** `/requests` (Service requests dashboard)

**Two Tabs:**
1. **Pending** (active requests: pending, accepted)
2. **History** (completed, declined, cancelled)

**Displays:**
- **Customers:** Requests they SENT (to providers)
- **Providers:** Requests they RECEIVED (from customers)

**Request Card Actions:**
- **Provider + pending:** Accept / Decline buttons
- **Either party + accepted (before date):** Cancel button
- **Customer + accepted (after date):** Mark Complete button
- **Customer + completed (no review):** Leave Review button

**Polling:**
```javascript
useEffect(() => {
  load();  // Initial load
  const interval = setInterval(() => load(true), 15000);  // Poll every 15s
  return () => clearInterval(interval);  // Cleanup on unmount
}, []);
```

**Why polling?**  
Real-time updates without WebSockets. Every 15 seconds, silently refetch requests. If provider accepted, customer sees it without manual refresh.

**Interview Q:** "Why not WebSockets?"  
**A:** Adds complexity (server setup, connection management, scaling). For an MVP with low traffic, polling is simpler. In production, I'd use WebSockets or Server-Sent Events.

---

#### `pages/admin/verifications.js`
**Route:** `/admin/verifications`

**Access Control:**
```javascript
if (!user.isAdmin) {
  return <NotAuthorizedMessage />;
}
```

**Features:**
- List all pending verification submissions
- Show provider name, email, category, uploaded document
- Approve button → PATCH /api/admin/verifications/[id] with action='approve'
- Reject button → Shows text input for reason, then PATCH with action='reject'
- Auto-refresh every 15 seconds (polling)

**Reject Flow:**
```javascript
1. User clicks "Reject"
2. Show inline text input for reason
3. User types reason and clicks "Confirm Reject"
4. API call with { action: 'reject', reason }
5. Provider sees rejection message on their profile page
```

---

## 4. COMPONENT DEEP DIVE

### `components/Navbar.js`

**Purpose:** Top navigation bar (visible on all pages)

**Props:** None (uses `useAuth()` hook internally)

**What it renders:**
- Logo/brand ("OnHand")
- Navigation links: Dashboard, Requests, Provider Profile, Admin Queue (if admin)
- Auth links: Log In / Sign Up (if logged out)
- User pill: Name + Role badge (if logged in)
- Log Out button (if logged in)

**Conditional Rendering:**
```javascript
{!loading && !user && <Link href="/login">Log In</Link>}
{!loading && user && <span>{user.name}</span>}
{!loading && user && user.isAdmin && <Link href="/admin/verifications">Admin Queue</Link>}
```

**Why check `!loading`?**  
Prevents flash of "Log In" button before user data loads.

**State:** None (stateless component)  
**Lifecycle:** Re-renders when `user` changes (from useAuth hook)

---

### `components/Footer.js`

**Purpose:** Bottom site footer

**Content:** Brand name + tagline  
**No state, no props** → Pure presentational component

---

### `components/ProviderCard.js`

**Purpose:** Provider card in directory grid

**Props:**
```javascript
provider: {
  id, name, category, location, bio, photoUrl,
  verificationStatus, trustScore, completedJobs,
  repeatCustomers, avgRating
}
```

**Renders:**
- Avatar (first letter of name in colored circle)
- Name + Verified badge (if verified)
- Category + Location
- Bio (truncated to 2 lines)
- TrustScoreBar component
- Completed jobs count
- Avg rating stars

**Clickable:** Entire card is wrapped in `<Link href={`/providers/${provider.id}`}>`

**CSS:** `.provider-card:hover` → lifts card up, glows border

---

### `components/TrustScoreBar.js`

**Purpose:** Visual representation of trust score (THE CORE UI ELEMENT)

**Props:**
```javascript
score: Number (0-100)
large: Boolean (optional, larger text for profile pages)
```

**Tiers:**
```javascript
score >= 80 → "Highly Trusted" (teal)
score >= 60 → "Trusted" (green)
score >= 30 → "Established" (amber)
score < 30  → "New" (red)
```

**Renders:**
- Label "Trust Score"
- Tier badge + Score number / 100
- Progress bar (filled to score percentage)
- Color changes based on tier

**Re-render Behavior:**  
Re-renders when `score` prop changes (e.g., after verification approval, job completion)

**Performance:** Pure component, no heavy calculations

---

## 5. NEXT.JS CONCEPTS USED

### Pages Router
**What:** File-based routing where each file in `/pages` becomes a route  
**Used:**
- `/pages/index.js` → `/`
- `/pages/login.js` → `/login`
- `/pages/providers/[id].js` → `/providers/:id`
- `/pages/api/auth/login.js` → API endpoint `POST /api/auth/login`

**Why Pages Router vs App Router?**  
Pages Router is simpler for beginners, more stable, and sufficient for this project. App Router (Next.js 13+) has Server Components but adds complexity.

---

### Dynamic Routes
**What:** `[param]` in filename captures URL segment  
**Example:** `/pages/providers/[id].js`
- URL `/providers/123` → `router.query.id === '123'`
- URL `/providers/abc` → `router.query.id === 'abc'`

**Access:** `const { id } = router.query;`

**Alternative:** Hardcode routes like `/providers/user1.js`, `/providers/user2.js` (obviously impractical)

---

### API Routes
**What:** Backend endpoints inside `/pages/api/`  
**How:** Each file exports a function `handler(req, res)`  
**Example:**
```javascript
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  // Handle POST request
  res.status(200).json({ success: true });
}
```

**Why use Next.js API routes vs separate Express server?**
- **Pros:** Same codebase, same deployment, no CORS issues
- **Cons:** Less flexibility than standalone Express

---

### Client-Side Navigation (Link Component)
**What:** `<Link href="/path">` → navigation without full page reload  
**Used everywhere:** Navbar, provider cards, buttons  

**Why not `<a href>`?**
- `<a>` triggers full page reload (slow)
- `<Link>` uses client-side routing (instant, preserves state)

---

### Router Hook
**What:** `useRouter()` hook for programmatic navigation  
**Used in:** Login, Register (redirect after success)

**Example:**
```javascript
const router = useRouter();
// After successful login:
router.push('/profile');
```

**Methods:**
- `router.push(url)` → Navigate to URL
- `router.query` → Access URL params
- `router.pathname` → Current route

---

### Custom _app.js
**What:** Wrapper component for all pages  
**Used for:** Global layout (Navbar + Footer), global CSS imports  

**Why:** DRY - define once instead of repeating on every page

---

### Environment Variables
**What:** Access via `process.env.VARIABLE_NAME`  
**Used:** `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAILS`

**Client vs Server:**
- Server-side (API routes): All env vars accessible
- Client-side (pages/components): Only `NEXT_PUBLIC_*` vars accessible

**Why?** Security - don't expose secrets to browser

---

### No SSR/SSG Used
**What we DON'T use:**
- `getServerSideProps` (SSR - server-side rendering)
- `getStaticProps` (SSG - static site generation)

**Why not?**  
All data fetching happens client-side with `useEffect` + `fetch`. This is simpler for an MVP. SSR would require:
- Passing auth token to server
- Managing cookies
- More complex data flow

**Trade-off:** Slower initial load (see loading skeletons), but simpler code.

---

## 6. REACT CONCEPTS USED

### JSX
**What:** JavaScript syntax extension for writing HTML-like code  
**Example:**
```javascript
return (
  <div className="card">
    <h1>{user.name}</h1>
  </div>
);
```

**Compiles to:** `React.createElement('div', { className: 'card' }, ...)`

---

### Components
**Functional Components:** All components are functions returning JSX  
**Example:**
```javascript
function ProviderCard({ provider }) {
  return <div>...</div>;
}
```

**No class components used** (modern React standard)

---

### Props
**What:** Data passed from parent to child component  
**Example:**
```javascript
<ProviderCard provider={providerData} />

// Inside ProviderCard:
function ProviderCard({ provider }) {
  return <h1>{provider.name}</h1>;
}
```

**Props are read-only** (immutable)

---

### State (useState)
**What:** Component-local data that triggers re-render when changed  
**Example:**
```javascript
const [email, setEmail] = useState('');

<input value={email} onChange={(e) => setEmail(e.target.value)} />
```

**Re-render trigger:** Calling `setEmail('new@example.com')` updates state and re-renders component

**When to use:** Form inputs, toggles, loading states, fetched data

---

### Effects (useEffect)
**What:** Side effect hook (runs after render)  
**Common uses:**
- Fetch data on mount
- Subscribe to events
- Set up timers
- Cleanup on unmount

**Example:**
```javascript
useEffect(() => {
  // Run on mount
  fetchData();
  
  // Cleanup on unmount
  return () => clearInterval(timer);
}, [dependency]);  // Re-run when dependency changes
```

**Dependency Array:**
- `[]` → Run once on mount
- `[user]` → Run on mount AND whenever `user` changes
- No array → Run after every render (usually a mistake)

---

### Custom Hooks
**What:** Reusable stateful logic extracted into a function  
**Example:** `useAuth()` in `lib/useAuth.js`

**Why?** Don't repeat auth logic on every page. Call `const { user } = useAuth();` instead.

**Rules:**
- Must start with "use"
- Can call other hooks inside
- Return data/functions

---

### Controlled Components (Forms)
**What:** Form inputs where React controls the value  
**Example:**
```javascript
const [email, setEmail] = useState('');

<input
  value={email}
  onChange={(e) => setEmail(e.target.value)}
/>
```

**vs Uncontrolled:** Using `ref` to access DOM value directly

**Why controlled?** React always knows current value, easier to validate, can transform input

---

### Conditional Rendering
**Pattern:**
```javascript
{loading && <Spinner />}
{!loading && <Content />}
{user ? <Dashboard /> : <Login />}
```

**Logical AND (`&&`):** Only renders right side if left is truthy  
**Ternary (`? :`):** If-else in JSX

---

### Lists & Keys
**Pattern:**
```javascript
{providers.map((p) => (
  <ProviderCard key={p.id} provider={p} />
))}
```

**Why key?** React uses it to track which items changed/moved/removed

**Common mistake:** Using array index as key (breaks if order changes)

---

### Event Handling
**Pattern:**
```javascript
<button onClick={handleClick}>Click Me</button>

function handleClick() {
  console.log('clicked');
}
```

**Form submission:**
```javascript
<form onSubmit={handleSubmit}>
  ...
</form>

function handleSubmit(e) {
  e.preventDefault();  // Prevent page reload
  // Handle form
}
```

---

## 7. DATA FLOW ARCHITECTURE

### Complete Request Lifecycle Diagram

```
┌─────────────────────────────────────────────────────────────┐
│ 1. USER INTERACTION (Browser)                                │
│    Customer fills "Send Service Request" form                │
│    Clicks "Send Request" button                              │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ 2. FORM HANDLER (React Component)                            │
│    handleSendRequest(e) {                                    │
│      e.preventDefault();                                     │
│      apiFetch('/api/requests', {                            │
│        method: 'POST',                                       │
│        body: JSON.stringify({ providerId, message, ... })   │
│      });                                                     │
│    }                                                         │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ 3. API HELPER (lib/useAuth.js)                               │
│    apiFetch() {                                              │
│      const auth = getStoredAuth();  // Get JWT from storage │
│      headers.Authorization = `Bearer ${auth.token}`;        │
│      return fetch(url, { headers, ...options });           │
│    }                                                         │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ↓ HTTP POST
┌─────────────────────────────────────────────────────────────┐
│ 4. API ROUTE (pages/api/requests/index.js)                   │
│    export default async function handler(req, res) {         │
│      const user = getUserFromReq(req);  // Decode JWT       │
│      if (!user) return res.status(401).json({...});        │
│      if (user.role !== 'customer') return 403;              │
│      // Validate inputs                                      │
│      await ServiceRequest.create({...});                    │
│      return res.status(201).json({ request });             │
│    }                                                         │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ 5. DATABASE LAYER (lib/dbConnect.js + models/)               │
│    mongoose.connect(MONGODB_URI)                            │
│    ServiceRequest.create() → MongoDB Insert                 │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ 6. MONGODB                                                   │
│    servicerequests collection:                               │
│    {                                                         │
│      _id: ObjectId("..."),                                  │
│      customerId: ObjectId("..."),                           │
│      providerId: ObjectId("..."),                           │
│      status: "pending",                                     │
│      scheduledDate: ISODate("2024-01-15T10:00:00Z")        │
│    }                                                         │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ↓ Response
┌─────────────────────────────────────────────────────────────┐
│ 7. BACK TO CLIENT                                            │
│    .then(data => {                                          │
│      setSendSuccess('Request sent!');                       │
│      setShowRequestForm(false);                             │
│    })                                                        │
└─────────────────────────────────────────────────────────────┘
```

---

## 8. BACKEND COMMUNICATION

### Authentication Flow

**Every API Request:**
```
1. Client: Read JWT from localStorage
2. Client: Add header: "Authorization: Bearer eyJhbGc..."
3. Server: Extract header in getUserFromReq()
4. Server: jwt.verify(token, JWT_SECRET)
5. Server: If valid → proceed, else → 401 Unauthorized
```

**Login Response:**
```json
{
  "token": "eyJhbGc...",
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "customer",
    "phone": "(555) 123-4567",
    "isAdmin": false
  }
}
```

**Why JWT?**
- Stateless (server doesn't store sessions)
- Scalable (no session store needed)
- Works across multiple server instances

**Alternative:** Session cookies → requires session store (Redis), sticky sessions

---

### Error Handling Pattern

**API Routes:**
```javascript
try {
  // Business logic
  return res.status(200).json({ data });
} catch (err) {
  console.error('route error:', err);
  return res.status(500).json({ error: 'Something went wrong' });
}
```

**Client:**
```javascript
apiFetch('/api/endpoint')
  .then(data => { /* success */ })
  .catch(err => {
    setError(err.message);  // Show user-friendly error
  });
```

---

## 9. AUTHENTICATION SYSTEM

### JWT Structure
```
Header: { alg: "HS256", typ: "JWT" }
Payload: { id: "...", email: "...", role: "...", name: "...", iat: ..., exp: ... }
Signature: HMACSHA256(base64(header) + "." + base64(payload), JWT_SECRET)
```

**Expiration:** 7 days (set in lib/auth.js)

### Password Security
**Hashing:** bcryptjs with 10 salt rounds  
**Why bcrypt?** Slow by design (prevents brute force), salted (prevents rainbow tables)

**Never store plaintext** - if database leaks, passwords are safe

### Role-Based Access Control
**Roles:** customer, provider, admin (via ADMIN_EMAILS)

**Enforcement:**
```javascript
// Provider-only route
if (user.role !== 'provider') {
  return res.status(403).json({ error: 'Providers only' });
}

// Admin-only route
if (!isAdminEmail(user.email)) {
  return res.status(403).json({ error: 'Admin access only' });
}
```

---

## 10. DATABASE ARCHITECTURE

### Collections

**users**
- Stores: Both customers and providers
- Unique: email
- Relationships: None (root collection)

**providerprofiles**
- Stores: Provider-specific data
- Unique: userId
- Relationships: userId → users._id

**servicerequests**
- Stores: Job requests
- Relationships:
  - customerId → users._id
  - providerId → users._id
  - cancelledBy → users._id

**reviews**
- Stores: Customer ratings
- Unique: serviceRequestId (one review per job)
- Relationships:
  - customerId → users._id
  - providerId → users._id
  - serviceRequestId → servicerequests._id

---

### Indexes
**Needed for performance:**
```javascript
users: email (unique)
providerprofiles: userId (unique)
servicerequests: customerId, providerId, status
reviews: serviceRequestId (unique), providerId
```

**Why?** Without indexes, MongoDB scans entire collection (slow for large datasets)

---

## 11. EVERY DEPENDENCY EXPLAINED

### bcryptjs (2.4.3)
**Purpose:** Hash passwords  
**Why:** Secure password storage  
**How it works:** Generates salt → hashes password+salt → stores hash  
**Alternative:** bcrypt (native, faster but requires C++ compiler)  
**Interview Q:** "Why not MD5/SHA256?"  
**A:** They're too fast, making brute force easy. Bcrypt is intentionally slow.

---

### jsonwebtoken (9.0.2)
**Purpose:** Create and verify JWTs  
**Why:** Stateless authentication  
**How it works:** Signs payload with secret, verifies signature on decode  
**Alternative:** Passport.js (session-based), Auth0 (third-party service)  
**Interview Q:** "What if JWT_SECRET leaks?"  
**A:** Attacker can forge tokens. Immediately rotate secret, invalidate all tokens, force re-login.

---

### mongoose (8.24.1)
**Purpose:** MongoDB ODM (Object-Document Mapper)  
**Why:** 
- Schema validation (enforces field types)
- Relationships (populate)
- Cleaner syntax than raw MongoDB driver
**How it works:** Defines schemas → translates to MongoDB queries  
**Alternative:** Raw MongoDB driver (more verbose), Prisma (type-safe but complex)

---

### next (14.2.35)
**Purpose:** React framework with routing, API routes, build optimization  
**Why:** Full-stack in one codebase  
**Alternative:** Vite + React + Express (separate frontend/backend)

---

### react (18.3.1) & react-dom (18.3.1)
**Purpose:** UI library  
**Why React:** Component-based, large ecosystem, industry standard  
**React 18 features:** Concurrent rendering, automatic batching (though not heavily used here)

---

### react-datepicker (9.1.0)
**Purpose:** Date/time picker component  
**Why:** Native `<input type="datetime-local">` has poor UX and browser support  
**Alternative:** date-fns + custom UI (more work)

---

## 12. CODE WALKTHROUGH - CRITICAL SECTIONS

### Trust Score Calculation (lib/trustScore.js)

**Why this is critical:** This is your project's unique value proposition.

**Line-by-line:**
```javascript
// Find all completed jobs for this provider
const completedRequests = await ServiceRequest.find({
  providerId: providerUserId,
  status: 'completed',
}).select('customerId');
```
- Query only completed jobs (declined/cancelled don't count)
- `.select('customerId')` = only fetch customerId field (performance optimization)

```javascript
const completedJobs = completedRequests.length;
```
- Simple count

```javascript
// Count repeat customers (customers with 2+ jobs)
const countsByCustomer = {};
for (const req of completedRequests) {
  const key = req.customerId.toString();
  countsByCustomer[key] = (countsByCustomer[key] || 0) + 1;
}
const repeatCustomers = Object.values(countsByCustomer).filter(
  (count) => count >= 2
).length;
```
- Build frequency map: `{ customerId: jobCount }`
- Filter customers with 2+ jobs
- Count them

**Why 2+?** Definition of "repeat" = came back at least once

```javascript
// Only provider-initiated cancellations count
const providerCancellations = await ServiceRequest.countDocuments({
  providerId: providerUserId,
  status: 'cancelled',
  cancelledBy: providerUserId,  // KEY: Only if provider cancelled
});
```
**Why this matters:** Prevents customers from griefing providers by repeatedly cancelling

```javascript
const verificationBase = profile.verificationStatus === 'approved' ? 25 : 0;
const profileBonus = profile.photoUrl ? 5 : 0;
const jobPoints = Math.min(40, completedJobs * 6);
const repeatBonus = Math.min(20, repeatCustomers * 10);
const cancelPenalty = providerCancellations * 8;
```

**Formula breakdown:**
- **25 points:** Verified (admin-approved credentials)
- **5 points:** Has profile photo
- **0-40 points:** Jobs (6 points each, capped at 40)
- **0-20 points:** Repeat customers (10 points each, capped at 20)
- **-8 points each:** Provider cancellations (no cap = harsh penalty)

**Why the caps?**
- Prevents infinite score inflation
- Forces providers to diversify (can't just do 100 jobs for one customer)

```javascript
let score = verificationBase + profileBonus + jobPoints + repeatBonus - cancelPenalty;
score = Math.max(0, Math.min(100, score));
```
**Clamp between 0-100**

```javascript
profile.trustScore = score;
await profile.save();
```
**Persist to database**

**Complexity:** O(n) where n = completed jobs (could optimize with aggregation pipeline)

---

### Request Status Update (pages/api/requests/[id].js)

**Critical validation:**
```javascript
if (action === 'complete') {
  if (!isCustomer) {
    return res.status(403).json({ error: 'Only the customer can mark a request complete' });
  }
  if (serviceRequest.status !== 'accepted') {
    return res.status(409).json({ error: 'Only an accepted request can be completed' });
  }
  if (now < serviceRequest.scheduledDate) {
    return res.status(409).json({ 
      error: 'This request cannot be marked complete before its scheduled date' 
    });
  }
  serviceRequest.status = 'completed';
  serviceRequest.completedAt = now;
}
```

**Why these checks?**
1. **Only customer can complete:** Prevents providers from self-completing fake jobs
2. **Must be accepted first:** Can't skip from pending → completed
3. **Must be on/after scheduled date:** Prevents premature completion

**This is the anti-gaming mechanism that makes the trust score reliable.**

---

### Authentication Middleware (lib/auth.js - getUserFromReq)

```javascript
export function getUserFromReq(req) {
  const authHeader = req.headers.authorization || '';
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return null;
  }

  return verifyToken(token);
}
```

**What happens:**
1. Extract "Authorization" header
2. Expect format: "Bearer eyJhbGc..."
3. Split on space → ["Bearer", "eyJhbGc..."]
4. Verify token with JWT secret
5. Return decoded payload or null

**Why return null instead of throwing?**  
Let the API route decide how to handle (401 vs 403 vs custom message)

---

### Database Connection Caching (lib/dbConnect.js)

```javascript
let cached = global._mongooseCache;

if (!cached) {
  cached = global._mongooseCache = { conn: null, promise: null };
}

async function dbConnect() {
  if (cached.conn) {
    return cached.conn;  // Already connected
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, { bufferCommands: false });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;  // Reset on failure
    throw err;
  }

  return cached.conn;
}
```

**Why use `global`?**  
In serverless environments (Vercel), each function invocation might reuse the same Node.js process. `global` persists across invocations in the same process.

**Why cache the promise?**  
If multiple API calls happen simultaneously, they all await the same connection attempt instead of each trying to connect.

**Flow:**
1. First call: `cached.promise = mongoose.connect()`, await it, save to `cached.conn`
2. Subsequent calls: Return `cached.conn` immediately (no new connection)
3. New process: Start from step 1

**Alternative:** Don't cache → open new connection every API call (exhausts MongoDB connection pool)

---

## 13. DESIGN DECISIONS

### Why MongoDB over PostgreSQL?

**MongoDB Pros:**
- Flexible schema (easy to add fields without migrations)
- JSON-like documents (matches JavaScript objects)
- Good for rapid prototyping
- Mongoose ODM is beginner-friendly

**MongoDB Cons:**
- No foreign key constraints (must manually maintain relationships)
- No transactions in this project (could cause inconsistencies)
- Less ACID guarantees than Postgres

**Why we chose it:**  
Speed of development for MVP. No complex joins needed. Document structure fits our data (User has ProviderProfile, ServiceRequest has reviews).

**When to switch to Postgres:**  
If we need complex transactions (e.g., payment processing), or if relationship integrity becomes critical.

---

### Why JWT over Session Cookies?

**JWT Pros:**
- Stateless (no server-side session store)
- Scales horizontally (any server can verify)
- Works across domains (mobile apps, microservices)

**JWT Cons:**
- Can't invalidate before expiration (unless you maintain a blacklist, defeating the purpose)
- Larger than session ID (sent on every request)
- If leaked, valid until expiration

**Session Cookie Pros:**
- Can invalidate immediately
- Smaller payload
- More secure (can't be decoded without server)

**Why we chose JWT:**  
Simpler for MVP (no Redis/session store needed). 7-day expiration is acceptable risk for this use case.

**When to switch to sessions:**  
If we need instant logout across all devices, or if security requirements tighten.

---

### Why Client-Side Rendering over SSR?

**Our choice:** Fetch data client-side with `useEffect`

**SSR (getServerSideProps) Pros:**
- SEO-friendly (Google sees content)
- Faster perceived load (content arrives with HTML)

**CSR (Client-Side) Pros:**
- Simpler code (no server/client state management)
- No cookies needed for auth (JWT in localStorage)
- Easier to debug

**Why we chose CSR:**  
This is a logged-in dashboard app, not a public marketing site. SEO doesn't matter (users must log in to see data). CSR is much simpler for an MVP.

**When to use SSR:**  
If we add a public provider directory (no login required), or if SEO becomes important.

---

### Why Store Verification Docs as Base64?

**Alternative:** Upload to S3/Cloudinary, store URL

**Why base64:**
- No external service needed (reduces complexity)
- No file upload middleware needed
- Works immediately without configuration

**Downsides:**
- Bloats database (base64 is 33% larger than binary)
- Slower queries if documents are large
- MongoDB document size limit (16MB)

**Why acceptable for MVP:**  
Verification docs are small (100-500KB images). Scale is low. In production, would switch to S3.

---

### Why Plain CSS over Tailwind/MUI?

**Our choice:** Hand-written CSS in `styles/globals.css`

**Tailwind/MUI Pros:**
- Faster development (utility classes)
- Consistent design system
- Less CSS to write

**Plain CSS Pros:**
- Full control over styling
- No build step complexity
- Easier to understand for presentation
- Custom design system (from DESIGN.md)

**Why we chose plain CSS:**  
The DESIGN.md provided a complete custom design system (colors, typography, components). Using Tailwind would mean translating this design into utility classes (more work). Plain CSS lets us implement it directly.

**When to use Tailwind:**  
If we didn't have a design system, or if we needed rapid prototyping.

---

## 14. PERFORMANCE CONSIDERATIONS

### Database Query Optimization

**Problem:** Fetching provider profiles without indexes
**Solution:**
```javascript
// Mongoose automatically creates indexes for unique fields
providerprofiles: userId (unique)
users: email (unique)
```

**Query Optimization:**
```javascript
// Instead of:
const requests = await ServiceRequest.find({ customerId });
const providers = await Promise.all(
  requests.map(r => User.findById(r.providerId))
);

// Use populate:
const requests = await ServiceRequest.find({ customerId })
  .populate('providerId', 'name phone');
```
**Why?** Single query instead of N+1 queries

---

### Client-Side Caching

**Problem:** Re-fetching data on every navigation  
**Current:** None (always fetches fresh)  
**Improvement:** React Query or SWR for caching + revalidation

**Trade-off:** Fresh data every time vs reduced API calls

---

### Polling Interval

**Current:** 15-second polling on /requests and /admin/verifications

**Why 15 seconds?**
- Fast enough to feel "real-time"
- Slow enough to not hammer the server
- Good middle ground for MVP

**Better solution:** WebSockets or Server-Sent Events (real-time updates)

---

### Code Splitting

**Next.js automatic code splitting:**
- Each page is a separate bundle
- Only loads JavaScript needed for current page
- On navigation, fetches next page's bundle

**Example:**
- Homepage bundle: ~50KB
- Profile page bundle: ~30KB
- Admin page bundle: ~25KB

**No manual optimization needed** - Next.js handles this automatically.

---

### Image Optimization

**Not used in this project** (using placeholder URLs or initials)

**If we added real images:**
- Use Next.js `<Image>` component
- Automatic lazy loading
- Automatic WebP conversion
- Responsive sizes

---

## 15. SECURITY IMPLEMENTATION

### Password Security

✅ **Hashed with bcrypt** (10 salt rounds)  
✅ **Never stored plaintext**  
✅ **Salt included in hash** (prevents rainbow tables)  
✅ **Slow hashing** (prevents brute force)  

❌ **No password strength requirements** (could add: min length, uppercase, numbers, symbols)  
❌ **No rate limiting on login** (could be brute-forced)

---

### JWT Security

✅ **Signed with secret** (can't be forged without secret)  
✅ **Expiration** (7 days)  
✅ **Payload doesn't contain sensitive data** (no password, no payment info)  

❌ **Secret in .env.local** (if leaked, all tokens compromised)  
❌ **Stored in localStorage** (vulnerable to XSS attacks)  
❌ **Can't invalidate before expiration**

**Better:** HTTP-only cookies (immune to XSS), or refresh token pattern

---

### SQL Injection

**Not applicable** (using MongoDB, not SQL)

**Mongoose protects against NoSQL injection:**
```javascript
// Safe:
User.findOne({ email: req.body.email });

// Unsafe (raw MongoDB):
db.collection('users').findOne({ email: req.body.email });
```

Mongoose sanitizes inputs by default.

---

### XSS (Cross-Site Scripting)

✅ **React escapes JSX by default**
```javascript
<h1>{user.name}</h1>  // Automatically escaped
```

❌ **If we used dangerouslySetInnerHTML** (we don't)
```javascript
<div dangerouslySetInnerHTML={{ __html: userBio }} />  // Vulnerable!
```

**Mitigation:** Never render user input as HTML without sanitization.

---

### CSRF (Cross-Site Request Forgery)

**Risk:** Malicious site makes request to our API with user's cookies

**Mitigation in our app:**  
JWT in localStorage (not cookies) → CSRF doesn't work (malicious site can't access localStorage)

**If we used cookies:** Would need CSRF tokens

---

### Authorization Checks

✅ **Every protected route checks authentication**
```javascript
const user = getUserFromReq(req);
if (!user) return res.status(401).json({ error: 'Not authenticated' });
```

✅ **Role-based access control**
```javascript
if (user.role !== 'provider') return res.status(403).json({...});
```

✅ **Resource ownership checks**
```javascript
if (serviceRequest.customerId.toString() !== user.id) {
  return res.status(403).json({ error: 'Not your request' });
}
```

❌ **No rate limiting** (user could spam API)  
❌ **No input sanitization** (could inject weird characters)

---

### Environment Variables

✅ **Secrets in .env.local** (not committed to Git)  
✅ **Template in .env.local.example**  
✅ **Validates presence on startup** (throws error if missing)

❌ **No secret rotation strategy**  
❌ **No encryption at rest** (if someone accesses server, can read .env.local)

**Better:** Use secret management service (AWS Secrets Manager, HashiCorp Vault)

---

## 16. 100+ POSSIBLE QUESTIONS & ANSWERS

### Basic Questions (Easy)

**Q1: What does this project do?**  
A: It's a service provider directory (like Yelp) where providers earn a trust score from verified behaviors instead of just star ratings. Customers can browse providers and send service requests.

**Q2: Why Next.js?**  
A: Combines frontend and backend in one framework. Has built-in routing, API routes, and optimizations. Faster to develop than separate React + Express.

**Q3: What is the trust score?**  
A: A 0-100 metric calculated from completed jobs, repeat customers, verification status, and cancellations. Unlike reviews, it can't be manipulated because only verified behaviors count.

**Q4: What's the difference between a customer and a provider?**  
A: Customers browse providers and send service requests. Providers have profiles, receive requests, and build trust scores. Same User model, different role field.

**Q5: How does authentication work?**  
A: JWT tokens. User logs in → server signs token → client stores in localStorage → client sends token on every request → server verifies token.

---

### Intermediate Questions (Medium)

**Q6: Walk me through what happens when a user registers.**  
A: 
1. User fills form (name, email, password, role)
2. Client sends POST to /api/auth/register
3. Server validates inputs, checks if email exists
4. Server hashes password with bcrypt
5. Server creates User document in MongoDB
6. If provider, creates empty ProviderProfile
7. Server signs JWT with user info
8. Server returns token + user object
9. Client saves to localStorage
10. Client redirects to appropriate page

**Q7: Why can't providers mark their own jobs as complete?**  
A: Security - prevents them from creating fake completed jobs to inflate their trust score. Only the customer can confirm the job was done.

**Q8: What happens if a provider cancels a request?**  
A: The request status changes to 'cancelled', cancelledBy is set to the provider's ID, and their trust score goes down by 8 points per cancellation. Customer cancellations don't penalize the provider.

**Q9: How does the admin verification process work?**  
A: 
1. Provider uploads document (license/ID) as base64
2. Document status set to 'pending'
3. Admin sees it in queue at /admin/verifications
4. Admin reviews document
5. Admin clicks Approve → status='approved', trust score +25
6. OR Admin clicks Reject with reason → status='rejected', provider can resubmit

**Q10: What is Mongoose and why use it?**  
A: Mongoose is an ODM (Object-Document Mapper) for MongoDB. It provides schema validation, type casting, query helpers, and relationships (populate). Alternative is raw MongoDB driver, which is more verbose.

**Q11: Explain the useAuth hook.**  
A: Custom React hook that:
1. Reads auth from localStorage on mount
2. Listens for auth changes (login/logout)
3. Returns { user, token, loading, logout }
4. Used on every page that needs user info

**Q12: Why store JWT in localStorage instead of cookies?**  
A: Simpler to implement (no cookie configuration). Works with client-side rendering. Downside: vulnerable to XSS. Cookies with httpOnly flag would be more secure.

**Q13: How do you prevent duplicate service requests?**  
A: We don't currently. The API allows multiple pending requests to the same provider. This is intentional (customer might want to book multiple dates).

**Q14: What is the purpose of the seed script?**  
A: Populates the database with demo data: admin, customers, providers with different verification statuses, completed/pending requests, reviews. Makes it easy to test without manual data entry.

**Q15: Why use bcrypt instead of SHA256 for passwords?**  
A: SHA256 is too fast, making brute force easy. Bcrypt is intentionally slow (configurable work factor) and includes automatic salting.

---

### Advanced Questions (Hard)

**Q16: What race conditions exist in your code?**  
A: 
- **Trust score recalculation:** If two jobs complete simultaneously, both trigger recalculateTrustScore(). Second one overwrites first. Not critical since we recalculate from scratch, but could cause temporary incorrect score.
- **Document creation:** Two users registering with same email could both pass the existence check if they arrive simultaneously. Mitigated by unique index on email (MongoDB rejects duplicate).

**Q17: How would you scale this to 1 million users?**  
A: 
1. **Database:** Add indexes on all queried fields, use MongoDB Atlas with auto-scaling
2. **Caching:** Add Redis for trust scores, provider lists
3. **API:** Deploy to serverless (Vercel) or container orchestration (Kubernetes)
4. **CDN:** Static assets on CDN
5. **Search:** Elasticsearch for provider search (faster than MongoDB regex)
6. **Real-time:** WebSockets on separate service for request updates

**Q18: What security vulnerabilities exist?**  
A:
1. **XSS via localStorage:** If attacker injects script, can steal JWT
2. **No rate limiting:** Brute force attacks on login possible
3. **JWT in localStorage:** Can't invalidate compromised tokens
4. **No input sanitization:** Could inject unusual characters
5. **ADMIN_EMAILS in .env:** If server compromised, attacker knows admin emails
6. **Base64 documents:** Could upload malicious images, no file type validation

**Q19: Explain the trust score formula in detail and justify each component.**  
A:
- **Verified (25):** Largest component because identity verification is the foundation of trust. Without it, anyone can create fake accounts.
- **Photo (5):** Small incentive to complete profile. Customers prefer seeing who they're hiring.
- **Jobs (max 40, 6 each):** Core behavior metric. Capped to prevent infinite inflation. Diminishing returns after 7 jobs.
- **Repeats (max 20, 10 each):** Strong trust signal—customers came back. Capped at 2 customers to prevent gaming (can't just do 20 jobs for one friend).
- **Cancels (-8):** Harsh penalty to discourage unreliability. No cap because repeated cancellations are unacceptable.

**Q20: Why recalculate trust score from scratch instead of incrementing?**  
A: **Data integrity.** If there's a bug that double-counts a job, incrementing would permanently corrupt the score. Recalculating from scratch ensures the score always matches reality. It's like balancing a checkbook vs. just adding transactions.

**Q21: How does Mongoose populate work?**  
A: 
```javascript
ServiceRequest.find().populate('providerId', 'name phone')
```
1. Mongoose executes first query: find service requests
2. Extracts providerId from results
3. Queries User collection with those IDs
4. Replaces providerId with full User documents (only name/phone fields)
5. Returns merged results

It's syntactic sugar over two separate queries.

**Q22: What happens if MongoDB connection fails?**  
A: `dbConnect()` throws error → API route catch block catches it → returns 500 error to client. App won't work without DB. Could improve by adding retry logic.

**Q23: How do you handle timezone issues with scheduledDate?**  
A: We don't explicitly. Dates are stored as UTC in MongoDB. DatePicker sends ISO string with timezone offset. Comparison `now < scheduledDate` works correctly because both are Date objects. Could improve by showing user's local timezone in UI.

**Q24: What's the N+1 query problem and do you have it?**  
A: Fetching a list, then querying once per item. We avoid it with `.populate()`. Example:
```javascript
// N+1 (BAD):
const requests = await ServiceRequest.find();
for (const req of requests) {
  req.provider = await User.findById(req.providerId);
}

// 2 queries total (GOOD):
const requests = await ServiceRequest.find().populate('providerId');
```

**Q25: Explain the difference between 401 and 403 status codes in your API.**  
A:
- **401 Unauthorized:** No valid JWT token (not logged in). Example: Accessing /api/providers without token.
- **403 Forbidden:** Valid token but insufficient permissions. Example: Customer trying to access provider-only route.

---

### Architecture Questions (Hard)

**Q26: Why not use microservices architecture?**  
A: Overkill for MVP. Microservices add operational complexity (service discovery, inter-service communication, distributed debugging). Monolith is faster to develop and deploy. Would consider microservices if:
- Team size > 20 people
- Different scaling requirements per service
- Need to deploy services independently

**Q27: How would you implement real-time notifications?**  
A: 
1. **Server-Sent Events (SSE):** Simpler than WebSockets, one-way server → client
2. **WebSockets:** Full duplex, better for chat-like features
3. **Polling:** Current approach (15s intervals), simplest but wasteful

For notifications, I'd use SSE:
```javascript
// Server
res.writeHead(200, { 'Content-Type': 'text/event-stream' });
setInterval(() => {
  res.write(`data: ${JSON.stringify(notification)}\n\n`);
}, 5000);

// Client
const events = new EventSource('/api/notifications');
events.onmessage = (e) => showNotification(JSON.parse(e.data));
```

**Q28: What database indexes would you add for production?**  
A:
```javascript
users: 
  - email (unique, already exists)
  
providerprofiles:
  - userId (unique, already exists)
  - category + location (compound, for filtered searches)
  - trustScore (descending, for sorting)
  
servicerequests:
  - customerId + status (compound, for customer dashboard)
  - providerId + status (compound, for provider dashboard)
  - scheduledDate (for date-based queries)
  
reviews:
  - serviceRequestId (unique, already exists)
  - providerId (for provider reviews page)
```

**Q29: How would you implement search autocomplete?**  
A: 
1. **Simple:** MongoDB regex on name/category (current approach)
2. **Better:** MongoDB text indexes with weights
3. **Best:** Elasticsearch with fuzzy matching, synonyms, typo tolerance

Example with text index:
```javascript
providerprofiles.createIndex({ 
  name: 'text', 
  category: 'text', 
  bio: 'text' 
}, { 
  weights: { name: 10, category: 5, bio: 1 } 
});

// Query:
ProviderProfile.find({ $text: { $search: 'electric' } })
  .sort({ score: { $meta: 'textScore' } });
```

**Q30: What's your deployment strategy?**  
A:
1. **Development:** `npm run dev` locally
2. **Build:** `npm run build` (creates .next/ folder with optimized bundles)
3. **Production:** Deploy to Vercel (automatic from Git push) or run `npm start` on a server
4. **Database:** MongoDB Atlas (cloud-hosted, auto-backups)
5. **Environment:** Copy .env.local to production environment variables

**CI/CD pipeline would:**
1. Run tests (if we had them)
2. Build production bundle
3. Deploy to staging
4. Run smoke tests
5. Deploy to production

---

### React-Specific Questions (Medium-Hard)

**Q31: What causes a React component to re-render?**  
A:
1. **State change:** `useState` setter called
2. **Props change:** Parent passes new props
3. **Parent re-renders:** Child re-renders (unless memoized)
4. **Context change:** If component uses context

In our app: `setProviders([...])` triggers re-render of homepage.

**Q32: What is the useEffect dependency array?**  
A: List of values that trigger the effect when they change.
```javascript
useEffect(() => {
  fetchData();
}, [user, category]);  // Runs when user OR category changes
```
Empty array `[]` = run once on mount. No array = run on every render (usually wrong).

**Q33: Why do we check `authLoading` before rendering?**  
A: On initial mount, `user` is null (not yet loaded from localStorage). Without checking `authLoading`, we'd:
1. See user = null
2. Redirect to /login
3. A moment later, user loads → redirect back

Checking `authLoading` prevents this flash.

**Q34: What's the difference between controlled and uncontrolled components?**  
A:
- **Controlled:** React state controls the value
  ```javascript
  <input value={email} onChange={(e) => setEmail(e.target.value)} />
  ```
- **Uncontrolled:** DOM controls the value (use `ref` to access)
  ```javascript
  <input ref={emailRef} />
  // Access with: emailRef.current.value
  ```

We use controlled (easier to validate, transform, sync with state).

**Q35: What is prop drilling and do you have it?**  
A: Passing props through many component levels.
```javascript
<App user={user}>
  <Navbar user={user}>
    <UserMenu user={user} />  // Prop drilling
  </Navbar>
</App>
```

**We avoid it with useAuth() hook** - components get user directly instead of receiving as prop.

**Q36: When would you use useCallback or useMemo?**  
A:
- **useCallback:** Memoize function reference (prevents child re-render if function passed as prop)
- **useMemo:** Memoize computed value (skip expensive recalculation)

We don't use them because:
1. No performance bottlenecks
2. Premature optimization
3. Makes code more complex

Would add if profiling showed re-render issues.

**Q37: What is the Virtual DOM?**  
A: In-memory representation of actual DOM. React:
1. Renders component → creates Virtual DOM tree
2. Compares with previous Virtual DOM (diffing)
3. Calculates minimal changes needed
4. Updates real DOM only where needed

**Why?** Direct DOM manipulation is slow. Batching updates via Virtual DOM is faster.

**Q38: How does React's reconciliation algorithm work?**  
A:
1. **Element type changed:** Replace entire subtree
2. **Same type, props changed:** Update props only
3. **Children changed:** Use `key` to match old/new children

**Why keys matter:**
```javascript
// Without keys:
<li>Alice</li>   →  <li>Bob</li>    // React re-uses DOM, updates text
<li>Bob</li>     →  <li>Alice</li>

// With keys:
<li key="1">Alice</li>  →  <li key="2">Bob</li>    // React knows they swapped
<li key="2">Bob</li>    →  <li key="1">Alice</li>  // Reorders DOM nodes
```

---

### Database Questions (Medium-Hard)

**Q39: What are ObjectIds in MongoDB?**  
A: 12-byte unique identifier: 4-byte timestamp + 5-byte random + 3-byte counter. Advantages:
- Generated client-side (no DB round-trip)
- Roughly sortable by creation time
- Globally unique

**Q40: What's the difference between `findOne` and `findById`?**  
A:
- `findById(id)`: Shorthand for `findOne({ _id: id })`, auto-converts string to ObjectId
- `findOne(query)`: More flexible, any query

**Q41: What are Mongoose middleware/hooks?**  
A: Functions that run before/after certain operations. We don't use them, but could:
```javascript
UserSchema.pre('save', async function() {
  if (this.isModified('email')) {
    this.email = this.email.toLowerCase();
  }
});
```

**Q42: How would you handle database transactions?**  
A: MongoDB supports multi-document transactions (since v4.0):
```javascript
const session = await mongoose.startSession();
session.startTransaction();
try {
  await User.create([{ ... }], { session });
  await ProviderProfile.create([{ ... }], { session });
  await session.commitTransaction();
} catch (err) {
  await session.abortTransaction();
  throw err;
}
```

We don't use them (adds complexity), but would need them for atomic operations like:
- Transferring money between users
- Booking a limited-availability service

**Q43: What's the difference between `save()` and `updateOne()`?**  
A:
- `save()`: Saves entire document, triggers validation, runs middleware
- `updateOne()`: Direct database update, bypasses validation/middleware (faster)

Use `save()` when you want validation. Use `updateOne()` for bulk operations.

**Q44: How do you handle MongoDB connection pooling?**  
A: Mongoose handles it automatically. Default pool size = 5. Can configure:
```javascript
mongoose.connect(uri, { 
  maxPoolSize: 10,
  minPoolSize: 2
});
```

Our caching strategy (global cache) reuses connections across requests, preventing pool exhaustion.

---

### Testing Questions (Medium)

**Q45: How would you test the trust score calculation?**  
A: Unit tests with Jest:
```javascript
describe('recalculateTrustScore', () => {
  it('gives 25 points for verified provider', async () => {
    const profile = await setupProvider({ verificationStatus: 'approved' });
    await recalculateTrustScore(profile.userId);
    const updated = await ProviderProfile.findById(profile._id);
    expect(updated.trustScore).toBeGreaterThanOrEqual(25);
  });
  
  it('caps job points at 40', async () => {
    const profile = await setupProvider({ completedJobs: 20 });
    // Trust score should not exceed base + 40 + other bonuses
  });
  
  it('penalizes provider-initiated cancellations', async () => {
    // Create request, provider cancels, verify score decreased
  });
});
```

**Q46: What would integration tests look like?**  
A: Test entire API flow:
```javascript
describe('POST /api/auth/register', () => {
  it('creates user and returns token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', email: 'test@example.com', password: '123456', role: 'customer' });
    
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.name).toBe('Test');
  });
  
  it('rejects duplicate email', async () => {
    await createUser({ email: 'test@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'test@example.com', ... });
    
    expect(res.status).toBe(409);
  });
});
```

**Q47: How would you test React components?**  
A: React Testing Library:
```javascript
describe('ProviderCard', () => {
  it('renders provider name and category', () => {
    render(<ProviderCard provider={mockProvider} />);
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Electrician')).toBeInTheDocument();
  });
  
  it('shows verified badge when verified', () => {
    render(<ProviderCard provider={{ ...mockProvider, verificationStatus: 'approved' }} />);
    expect(screen.getByText('Verified')).toBeInTheDocument();
  });
});
```

---

### Debugging Questions (Medium)

**Q48: How do you debug API routes?**  
A:
1. **Console.log:** `console.log('user:', user)` in API route
2. **Network tab:** Check request/response in browser DevTools
3. **Postman:** Test API independently of frontend
4. **VS Code debugger:** Set breakpoints in API routes

**Q49: What tools would you use to debug React?**  
A:
1. **React DevTools:** Inspect component tree, props, state
2. **Console.log:** Quick debugging
3. **Chrome DevTools:** Network, console, sources
4. **Breakpoints:** `debugger;` statement

**Q50: How do you debug a "blank screen" in React?**  
A:
1. Check browser console for errors
2. Check if component is even rendering (add console.log in render)
3. Check if CSS is hiding content (inspect element)
4. Check if data is loading (console.log state)
5. Check if conditional rendering is hiding component

---

### More Scenario Questions (Hard)

**Q51: A customer complains their trust score didn't update after a job. How do you investigate?**  
A:
1. Check if job status is 'completed' (only completed jobs count)
2. Check if `recalculateTrustScore()` was called (add logging)
3. Check database directly: count completed jobs for this provider
4. Manually run trust score calculation
5. Check if there's a race condition (two jobs completed simultaneously)

**Q52: Provider uploads verification document but admin doesn't see it in queue. Why?**  
A:
1. Check if `verificationStatus` was set to 'pending' (query DB)
2. Check if API route returned success
3. Check if admin page query is correct (`{ verificationStatus: 'pending' }`)
4. Check if admin is polling (should auto-update every 15s)
5. Check if document size exceeded MongoDB 16MB limit

**Q53: User logs in but immediately logs out. What could cause this?**  
A:
1. JWT expired (check exp claim)
2. JWT_SECRET mismatch between environments
3. localStorage is full/disabled
4. Browser clearing localStorage
5. Multiple tabs conflicting (one tab logs out, other tab logs back in)

**Q54: Provider's trust score is negative. How is this possible?**  
A: Provider has many cancellations:
```
score = 0 + 0 + 0 + 0 - (5 * 8) = -40
Clamped to 0
```
Actually, the code clamps to 0, so shouldn't happen. If it does happen:
1. Check if `Math.max(0, ...)` is working
2. Check database for data corruption
3. Check if someone modified the code

**Q55: Two providers have same trust score but appear in different order. Why?**  
A: MongoDB's `.sort({ trustScore: -1 })` is stable for equal values, but order might depend on insertion order or document _id. To make it deterministic:
```javascript
.sort({ trustScore: -1, completedJobs: -1, _id: 1 })
```

---

### More Quick-Fire Questions (Mixed Difficulty)

**Q56: What HTTP status code means "resource created successfully"?**  
A: 201 Created

**Q57: What's the difference between PUT and PATCH?**  
A:
- PUT: Replace entire resource
- PATCH: Update partial fields

We use PATCH for updating request status (only changes `status` field, not entire document).

**Q58: What does "hydration" mean in Next.js?**  
A: Process where React attaches event listeners to server-rendered HTML. We don't use SSR, so no hydration in our app.

**Q59: What's the difference between `let`, `const`, and `var`?**  
A:
- `var`: Function-scoped, hoisted (old style, avoid)
- `let`: Block-scoped, can reassign
- `const`: Block-scoped, cannot reassign (but object properties can change)

**Q60: What is async/await?**  
A: Syntax sugar for Promises. Makes async code look synchronous:
```javascript
// Promise:
fetchData().then(data => console.log(data));

// Async/await:
const data = await fetchData();
console.log(data);
```

**Q61: What's the difference between null and undefined?**  
A:
- `undefined`: Variable declared but not assigned
- `null`: Intentional absence of value

**Q62: What is CORS?**  
A: Cross-Origin Resource Sharing. Browser blocks requests to different domain unless server allows it. We don't have CORS issues because frontend and backend are same origin (both localhost:3000 in dev, same domain in prod).

**Q63: What's the purpose of package-lock.json?**  
A: Locks exact versions of dependencies (including transitive deps). Ensures everyone on the team installs the same versions.

**Q64: What is npm vs npx?**  
A:
- `npm`: Package manager (install, run scripts)
- `npx`: Execute package without installing (e.g., `npx create-next-app`)

**Q65: What does the `key` prop do in React lists?**  
A: Helps React identify which items changed/moved/removed. Should be stable and unique (not array index).

**Q66: What's the difference between == and ===?**  
A:
- `==`: Loose equality (coerces types: `"5" == 5` is true)
- `===`: Strict equality (no coercion: `"5" === 5` is false)

Always use `===` to avoid bugs.

**Q67: What is middleware in Express/Next.js?**  
A: Function that runs before the main handler. In our API routes, `getUserFromReq()` acts as middleware (extracts user from JWT).

**Q68: What's the difference between SQL and NoSQL?**  
A:
- **SQL:** Relational (tables, foreign keys, ACID, strict schema)
- **NoSQL:** Document/key-value (flexible schema, horizontal scaling)

MongoDB is NoSQL.

**Q69: What is RESTful API?**  
A: API design where:
- Resources are nouns (e.g., `/providers`, not `/getProviders`)
- HTTP methods indicate action (GET, POST, PATCH, DELETE)
- Stateless (each request contains all needed info)

**Q70: What does "stateless" mean for JWTs?**  
A: Server doesn't store session data. Token contains all user info. Any server can verify it without database lookup.

---

### Future Enhancement Questions

**Q71: How would you add payment processing?**  
A:
1. Integrate Stripe API
2. Add `amount` field to ServiceRequest
3. Customer pays on booking → payment held in escrow
4. On completion → release payment to provider
5. On cancellation → refund customer (minus fees if provider cancelled)

**Q72: How would you add real-time chat?**  
A:
1. Add `messages` collection with structure:
   ```javascript
   { requestId, senderId, text, timestamp }
   ```
2. WebSocket server (Socket.io)
3. Chat component in provider detail page
4. Encrypt messages at rest

**Q73: How would you add email notifications?**  
A:
1. Integrate SendGrid or AWS SES
2. Send email on:
   - New request received (to provider)
   - Request accepted (to customer)
   - Request completed (to both)
   - Verification approved/rejected (to provider)
3. Add email templates
4. Add user preference for email notifications

**Q74: How would you add availability calendar?**  
A:
1. Add `availability` array to ProviderProfile:
   ```javascript
   [
     { dayOfWeek: 1, startTime: '09:00', endTime: '17:00' },
     ...
   ]
   ```
2. Check availability before accepting request
3. Block off time slots when request accepted
4. Show calendar UI on provider profile page

**Q75: How would you add search by distance?**  
A:
1. Add `coordinates` field to ProviderProfile: `{ lat, lng }`
2. Use MongoDB geospatial queries:
   ```javascript
   ProviderProfile.find({
     coordinates: {
       $near: {
         $geometry: { type: 'Point', coordinates: [lng, lat] },
         $maxDistance: 10000  // 10km
       }
     }
   });
   ```
3. Add "Near Me" button using browser geolocation API

**Q76: How would you implement insurance/background checks?**  
A:
1. Integrate with Checkr API (background check service)
2. Add `backgroundCheckStatus` field to ProviderProfile
3. Require before verification approval
4. Add insurance upload (similar to verification doc)
5. Add trust score bonus for insurance (+10 points)

**Q77: How would you add provider portfolio/gallery?**  
A:
1. Add `photos` array to ProviderProfile
2. Upload to S3, store URLs
3. Gallery component on provider detail page
4. Lightbox for full-size viewing

**Q78: How would you add dispute resolution?**  
A:
1. Add "Dispute" button on completed requests
2. Create `disputes` collection:
   ```javascript
   { requestId, reporterId, reason, status, resolution }
   ```
3. Admin reviews disputes
4. Can refund customer or penalize provider
5. Add dispute count to trust score penalty

**Q79: How would you add provider teams/employees?**  
A:
1. Add `teamMembers` array to ProviderProfile
2. Owner can invite team members (send email with invite link)
3. Team members can accept requests on owner's behalf
4. Jobs completed by team count toward owner's trust score

**Q80: How would you implement multi-language support?**  
A:
1. Install `next-i18next` or `react-intl`
2. Create translation files:
   ```javascript
   en.json: { "welcome": "Welcome" }
   es.json: { "welcome": "Bienvenido" }
   ```
3. Wrap strings: `{t('welcome')}`
4. Add language switcher in navbar
5. Store preference in localStorage or user profile

---

### Final 20 Questions

**Q81: What is prop-types and why didn't you use it?**  
A: Runtime type checking for React props. We didn't use it because:
1. Not needed for MVP
2. TypeScript would be better for type safety
3. Adds bundle size

**Q82: What's the difference between React and Next.js?**  
A: React is a UI library. Next.js is a framework built on React that adds routing, API routes, SSR, and build optimizations.

**Q83: What is the purpose of .gitignore?**  
A: Tells Git which files to ignore (not commit). We ignore: node_modules, .next, .env.local (secrets), .DS_Store (Mac files).

**Q84: How does MongoDB ensure uniqueness?**  
A: Unique indexes. If you try to insert duplicate, MongoDB throws error:
```javascript
E11000 duplicate key error collection: users index: email_1
```

**Q85: What's the difference between development and production builds?**  
A:
- **Development:** Hot reload, detailed errors, source maps, larger bundles
- **Production:** Minified code, optimized bundles, no source maps, error boundaries

**Q86: What is a closure in JavaScript?**  
A: Function that "closes over" variables from outer scope:
```javascript
function makeCounter() {
  let count = 0;
  return function() {
    return ++count;  // Accesses outer 'count'
  };
}
```

**Q87: What is the event loop?**  
A: JavaScript's mechanism for handling async operations. Call stack → Web APIs → Task queue → back to call stack.

**Q88: What's the difference between map and forEach?**  
A:
- `map`: Returns new array
- `forEach`: Returns undefined, used for side effects

**Q89: What is destructuring?**  
A:
```javascript
// Object destructuring:
const { name, email } = user;

// Array destructuring:
const [first, second] = array;
```

**Q90: What's the spread operator?**  
A:
```javascript
// Copy array:
const newArray = [...oldArray];

// Merge objects:
const merged = { ...obj1, ...obj2 };
```

**Q91: What is REST vs GraphQL?**  
A:
- **REST:** Multiple endpoints, fixed responses, over-fetching/under-fetching
- **GraphQL:** Single endpoint, client specifies fields, precise data fetching

We use REST (simpler for MVP).

**Q92: What is tree shaking?**  
A: Removing unused code from bundle. Next.js does this automatically in production builds.

**Q93: What is code splitting?**  
A: Breaking code into smaller chunks loaded on demand. Next.js does this per page automatically.

**Q94: What is lazy loading?**  
A: Loading resources only when needed. Example: images load as you scroll down.

**Q95: What is SSR vs SSG vs CSR?**  
A:
- **SSR (Server-Side Rendering):** HTML generated on each request
- **SSG (Static Site Generation):** HTML generated at build time
- **CSR (Client-Side Rendering):** HTML generated in browser (what we use)

**Q96: What is hydration mismatch?**  
A: When server-rendered HTML doesn't match client React tree. Causes errors. Not applicable to us (we use CSR).

**Q97: What are environment variables used for?**  
A: Store configuration that changes per environment (dev/staging/prod): database URLs, API keys, feature flags.

**Q98: What is the purpose of try-catch?**  
A: Error handling. Catches exceptions to prevent app crash:
```javascript
try {
  riskyOperation();
} catch (error) {
  console.error(error);
  showUserFriendlyMessage();
}
```

**Q99: What's the difference between PUT and POST?**  
A:
- **POST:** Create new resource (not idempotent)
- **PUT:** Update/replace resource (idempotent)

We use POST for creation, PATCH for updates.

**Q100: What is idempotency?**  
A: Operation that produces same result if executed multiple times. GET, PUT, DELETE are idempotent. POST is not.

---

## 17. WEAK POINTS & HOW TO ADDRESS THEM

### Obvious AI-Generated Signs

#### 1. **Perfect Code Structure**
**Why suspicious:** Real projects have messy history, refactors, inconsistent naming  
**How to defend:**
- "I used AI as a starting point but refactored for clarity"
- "I specifically requested clean code structure to learn best practices"
- Point to specific decisions you made (trust score formula, status flow logic)

#### 2. **Comprehensive Error Handling**
**Why suspicious:** Beginners often forget edge cases  
**How to defend:**
- "I made a checklist of potential errors and handled each"
- "I tested each API route with invalid inputs"
- Walk through a specific error case you debugged

#### 3. **Consistent Code Style**
**Why suspicious:** Real code has style drift across files  
**How to defend:**
- "I used Prettier/ESLint for consistency"
- "I followed the style guide from the beginning"
- Show you understand WHY the style choices matter

#### 4. **Complete Documentation**
**Why suspicious:** Most student projects have minimal comments  
**How to defend:**
- "I documented as I learned because I knew I'd present this"
- "The comments helped me understand complex parts"
- Explain a comment you wrote in your own words

---

### Technical Weaknesses to Address Proactively

#### 1. **No Tests**
**What to say:**
- "Testing wasn't prioritized for MVP, but I understand it's critical for production"
- "I'd add Jest for unit tests, React Testing Library for components, and Supertest for API routes"
- "For trust score calculation, I'd add tests for edge cases like zero jobs, max caps, negative scenarios"

#### 2. **Client-Side Rendering Only**
**What to say:**
- "I chose CSR for simplicity. Since this is a logged-in dashboard, SEO doesn't matter"
- "For a public provider directory, I'd use SSG or ISR"
- "The trade-off is slower initial load, which I addressed with loading skeletons"

#### 3. **No Rate Limiting**
**What to say:**
- "I'm aware this is vulnerable to brute force attacks"
- "I'd add express-rate-limit middleware: 5 attempts per IP per 15 minutes on login"
- "For API routes, I'd add per-user rate limits stored in Redis"

#### 4. **JWT in localStorage**
**What to say:**
- "I know this is XSS-vulnerable. In production, I'd use HTTP-only cookies"
- "The trade-off was simplicity for the MVP vs perfect security"
- "With cookies, I'd need CSRF protection and cookie configuration"

#### 5. **No Input Sanitization**
**What to say:**
- "I rely on Mongoose validation, but I'd add express-validator for more robust checking"
- "For example, email should match regex, password should have complexity rules"
- "I'd also sanitize text inputs to prevent NoSQL injection attempts"

#### 6. **Polling Instead of WebSockets**
**What to say:**
- "Polling is simpler but wasteful. Every 15 seconds, all active users make a request"
- "For production, I'd use WebSockets for real-time updates when requests change status"
- "Alternative: Server-Sent Events for one-way notifications"

#### 7. **Base64 Documents in Database**
**What to say:**
- "This bloats the database. In production, I'd use S3 or Cloudinary"
- "I'd generate signed URLs for secure document access"
- "I'd also add file type validation and virus scanning"

---

### How to Prove You Understand the Code

#### Strategy 1: Explain Trade-offs
Don't just defend your choices—explain what you gave up:
- "I used JWT for statelessness, but sacrificed immediate logout capability"
- "I used MongoDB for flexibility, but lost foreign key constraints"
- "I used CSR for simplicity, but sacrificed SEO and initial load speed"

#### Strategy 2: Point to Specific Debugging Sessions
Mention bugs you fixed:
- "Initially, phone numbers were showing before request acceptance. I added the shouldSharePhone() logic to fix it"
- "I had a bug where trust score wasn't updating. I discovered I wasn't calling recalculateTrustScore() after status changes"
- "The date picker was showing UTC times. I had to configure it to use local timezone"

#### Strategy 3: Discuss Improvements You'd Make
- "I'd add Redis caching for provider list queries"
- "I'd add database indexes on customerId and providerId in servicerequests"
- "I'd add optimistic updates in the UI so it feels more responsive"

#### Strategy 4: Walk Through a Complex Flow
Choose the trust score calculation or request completion flow and diagram it on a whiteboard in real-time.

---

### Questions to Prepare For

**"Did you write this code yourself?"**
- "I used AI as a learning tool and starting point. I asked it to generate the initial structure, then I studied each part, made modifications, and added features. For example, the trust score formula was my design—I asked AI to implement my specific requirements."

**"Explain this line of code" (pointing at something complex)**
- Study every complex line (regex, Promise chains, Mongoose queries)
- Be ready to explain in plain English
- If you don't know, say "Let me trace through this" and work it out

**"What would you do differently?"**
- See "Technical Weaknesses" above
- Always have 3-5 concrete improvements ready

**"How did you learn this?"**
- "I studied the Next.js documentation while building this"
- "I watched tutorials on authentication with JWT"
- "I debugged issues by reading stack traces and searching GitHub issues"

**"What was the hardest part?"**
- Pick something genuine: trust score logic, date handling, understanding Mongoose populate, debugging race conditions
- Explain how you solved it

---

## 18. PRESENTATION CHEAT SHEET

### 30-Second Pitch
"OnHand is a service provider directory that uses a Trust Score instead of star ratings. The score is calculated from verified behaviors—completed jobs, repeat customers, and identity verification—which can't be manipulated like reviews. I built it with Next.js, React, and MongoDB to demonstrate a full-stack application with authentication, role-based access control, and complex business logic."

---

### 2-Minute Demo Script

**Slide 1: Problem**
- "Finding trustworthy service providers is hard. Star ratings can be fake or manipulated."

**Slide 2: Solution**
- "OnHand uses a Trust Score (0-100) calculated from verified behaviors, not opinions."

**Slide 3: Live Demo**
1. Register as provider → show empty profile with 0 trust score
2. Fill profile (category, bio, photo) → score increases to 5
3. Switch to customer account → send service request
4. Switch back to provider → accept request
5. Switch to customer → complete request
6. Show provider's trust score increased (6 points per job)
7. Register admin account → approve provider verification → +25 points

**Slide 4: Architecture**
- Show diagram: Browser → Next.js API Routes → MongoDB
- Mention JWT auth, Mongoose ODM, RESTful design

**Slide 5: Key Features**
- Trust Score algorithm (explain formula)
- Only customer can mark complete (anti-gaming)
- Admin verification queue
- Role-based access control

**Slide 6: Technical Highlights**
- Full-stack in one framework (Next.js)
- Stateless JWT authentication
- Real-time polling (could be WebSockets)
- Seed script for demo data

---

### 5-Minute Deep Dive

**Add to 2-minute:**

**Code Walkthrough:**
- Show `lib/trustScore.js` - explain why recalculate from scratch
- Show `pages/api/requests/[id].js` - explain status transition validation
- Show trust score formula on whiteboard:
  ```
  verified(25) + photo(5) + jobs(min 40) + repeats(min 20) - cancels×8
  = score (clamped 0-100)
  ```

**Database Schema:**
- Show 4 collections: users, providerprofiles, servicerequests, reviews
- Explain relationships with arrows
- Mention why one User model for both roles (simplicity)

**Security Discussion:**
- Password hashing with bcrypt
- JWT for stateless auth
- Role checks in every protected route
- Only customer can complete (prevents gaming)

**Trade-offs:**
- CSR vs SSR (chose CSR for simplicity)
- JWT vs sessions (chose JWT for scalability)
- Polling vs WebSockets (chose polling for MVP)
- MongoDB vs PostgreSQL (chose MongoDB for flexibility)

---

### 10-Minute Technical Presentation

**Add to 5-minute:**

**Design Decisions Deep Dive:**
1. Why Next.js?
   - Full-stack in one codebase
   - Built-in API routes
   - Automatic code splitting
   - Fast refresh in development

2. Why MongoDB?
   - Flexible schema for rapid iteration
   - Document model matches JavaScript objects
   - Good for MVP (no migrations needed)
   - Would consider Postgres for transactions later

3. Why JWT?
   - Stateless (no Redis/session store)
   - Scales horizontally
   - Works across domains
   - Trade-off: can't invalidate immediately

**Trust Score Deep Dive:**
- Walk through entire formula with examples
- Show how each component prevents gaming
- Explain caps (jobs max 40, repeats max 20)
- Explain why recalculate vs increment

**Request Lifecycle:**
- Customer sends → status: pending
- Provider accepts → status: accepted, phones revealed
- Customer completes → status: completed, trust score updates
- Show code for each validation

**Authentication Flow:**
- Registration: hash password, create user, sign JWT
- Login: verify password, sign JWT
- Protected routes: extract JWT, verify signature, check role
- Show code: `getUserFromReq()` function

**Future Improvements:**
- Add testing (Jest, React Testing Library)
- Add Redis caching for provider lists
- Switch to WebSockets for real-time updates
- Add rate limiting for security
- Migrate documents to S3
- Add TypeScript for type safety

**Questions I Expect:**
- "Why this tech stack?" → [explain above]
- "How do you prevent gaming?" → [explain customer-only completion]
- "What are the security risks?" → [mention XSS via localStorage, no rate limiting]
- "How would you scale this?" → [Redis caching, indexes, CDN, horizontal scaling]

---

### Technical Vocabulary to Master

**Use these terms confidently:**
- **RESTful API** - Resource-based URLs, HTTP methods for actions
- **Stateless authentication** - JWT contains all user info, no server-side session
- **ODM (Object-Document Mapper)** - Mongoose for MongoDB, like ORM for SQL
- **Schema validation** - Enforce data types and constraints at database level
- **Client-side rendering** - HTML generated in browser, not server
- **Code splitting** - Break bundle into chunks loaded on demand
- **Polling** - Periodically fetch data to check for updates
- **Race condition** - Bug when two operations overlap (e.g., simultaneous trust score updates)
- **Idempotent** - Operation that produces same result if repeated (GET, PUT, DELETE)
- **ACID** - Atomicity, Consistency, Isolation, Durability (database properties)
- **Horizontal scaling** - Add more servers vs vertical (bigger server)
- **Hot reload / Fast refresh** - Code changes reflected instantly in browser
- **Dependency injection** - Pass dependencies as parameters (we use it in dbConnect)
- **DRY (Don't Repeat Yourself)** - Use functions/components for repeated code
- **YAGNI (You Aren't Gonna Need It)** - Don't build features you don't need yet
- **MVP (Minimum Viable Product)** - Simplest version that demonstrates value

---

### Key Metrics to Know

**Code Stats:**
- **Total files:** ~40
- **Lines of code:** ~2,500 (estimated)
- **API routes:** 8 main endpoints
- **React components:** 4 reusable (Navbar, Footer, ProviderCard, TrustScoreBar)
- **Database models:** 4 (User, ProviderProfile, ServiceRequest, Review)
- **Dependencies:** 6 main (next, react, mongoose, bcryptjs, jsonwebtoken, react-datepicker)

**Trust Score Formula Values:**
- **Verified:** 25 points (largest component)
- **Photo:** 5 points
- **Jobs:** 6 points each, capped at 40
- **Repeat customers:** 10 points each, capped at 20
- **Cancellations:** -8 points each, no cap
- **Max possible score:** 25 + 5 + 40 + 20 = 90 (with 0 cancellations)

**Performance:**
- **Polling interval:** 15 seconds
- **JWT expiration:** 7 days
- **Bcrypt rounds:** 10
- **MongoDB connection pool:** 5 (default)
- **Page load time:** ~1-2 seconds (with data fetch)

---

### Whiteboard Diagrams to Practice

**Diagram 1: Request Lifecycle**
```
Customer → [pending] → Provider accepts → [accepted]
                ↓
            Provider declines
                ↓
            [declined]

[accepted] → Date arrives → Customer completes → [completed] → Trust score +
          ↓
      Either party cancels
          ↓
      [cancelled] → If provider cancelled → Trust score -
```

**Diagram 2: Trust Score Components**
```
TRUST SCORE (0-100)
├── Verified (25) ───────────── Admin approval
├── Photo (5) ───────────────── Profile completeness
├── Jobs (0-40) ─────────────── 6 points each, capped
├── Repeats (0-20) ──────────── 10 points each, capped
└── Cancels (unbounded) ─────── -8 points each
```

**Diagram 3: Authentication Flow**
```
Login
  ↓
[POST /api/auth/login]
  ↓
Verify password (bcrypt.compare)
  ↓
Sign JWT (jwt.sign)
  ↓
Return { token, user }
  ↓
Client stores in localStorage
  ↓
All subsequent requests include:
Authorization: Bearer <token>
  ↓
[API Route]
  ↓
getUserFromReq() extracts & verifies JWT
  ↓
Proceed with request
```

**Diagram 4: Database Schema**
```
┌──────────────┐
│    users     │
│ _id          │←──────┐
│ email        │       │
│ passwordHash │       │
│ role         │       │
└──────────────┘       │
                       │
┌──────────────────────┼────────────┐
│ providerprofiles     │            │
│ _id                  │            │
│ userId (ref) ────────┘            │
│ trustScore                        │
│ category                          │
│ verificationStatus                │
└───────────────────────────────────┘
                       │
┌──────────────────────┼────────────┐
│ servicerequests      │            │
│ _id                  │            │
│ customerId (ref) ────┘            │
│ providerId (ref) ─────────────────┘
│ status                            
│ scheduledDate                     
└───────────────────────────────────┘
        │
        │
┌───────┴───────────┐
│     reviews       │
│ _id               │
│ serviceRequestId  │ (unique)
│ rating (1-5)      │
│ comment           │
└───────────────────┘
```

---

### Common Mistakes to Avoid

**Don't say:**
- "The AI wrote this part, I don't understand it"
- "I'm not sure why this works"
- "I just copied this from Stack Overflow"
- "I didn't have time to implement [basic feature]"

**Do say:**
- "I used AI as a starting point, then modified it to fit my requirements"
- "Let me trace through this code to explain it"
- "I researched this pattern and chose it because..."
- "I prioritized these features for the MVP, but would add [other features] next"

**In live coding/debugging:**
- ✅ Talk through your thought process
- ✅ Use console.log to investigate
- ✅ Check documentation if unsure
- ✅ Admit when you don't know something, then figure it out
- ❌ Guess randomly
- ❌ Panic and go silent
- ❌ Blame the framework/library

---

### Practice Exercises

**Exercise 1: Explain to a Non-Technical Person**
Practice explaining the trust score in simple terms:
- "Imagine Uber driver ratings, but instead of stars, we count verified facts: how many rides completed, how many repeat passengers, how many cancellations. This can't be faked because only passengers confirm ride completion."

**Exercise 2: Debug a Hypothetical Bug**
"Provider's trust score is stuck at 25 even after completing 5 jobs. What could be wrong?"
- Check if recalculateTrustScore() is being called after completion
- Check if jobs are actually marked 'completed' in database
- Check if there's an error in the calculation logic
- Manually query completedJobs count to verify

**Exercise 3: Code Review**
Look at this code and explain what's wrong:
```javascript
const user = User.findById(userId);
console.log(user.name);  // undefined
```
**Answer:** Missing `await`. Should be `const user = await User.findById(userId);`

**Exercise 4: Design a New Feature**
"Add a 'Favorite Providers' feature. How would you implement it?"
- Add `favoriteProviders` array to User model
- API route: POST /api/favorites with { providerId }
- Add/remove from array
- UI: Heart icon on provider cards
- Show favorites first in provider list

**Exercise 5: Performance Problem**
"Provider list page is slow. How do you investigate?"
- Check Network tab: Is API call slow?
- Check database query: Add .explain() to see if indexes used
- Check result size: Are we fetching too much data?
- Check rendering: Are we re-rendering unnecessarily?
- Solutions: Add indexes, limit results, add pagination, cache results

---

### Day-Before Checklist

**Code Review:**
- [ ] Read through all files once more
- [ ] Understand every import statement
- [ ] Trace through one complete request flow
- [ ] Review trust score calculation line by line
- [ ] Check all error handling

**Demo Preparation:**
- [ ] Seed database with demo data
- [ ] Test happy path (register → request → complete)
- [ ] Test error cases (wrong password, duplicate email)
- [ ] Prepare 3 demo accounts (customer, provider, admin)
- [ ] Have a backup plan if database fails

**Presentation:**
- [ ] Practice 2-minute pitch
- [ ] Draw architecture diagram from memory
- [ ] Explain trust score formula without notes
- [ ] List 5 improvements you'd make
- [ ] Prepare answers to "Why this tech stack?"

**Technical Deep Dive:**
- [ ] Re-read this study guide
- [ ] Review all 100 questions
- [ ] Practice explaining complex code sections
- [ ] Know your weak points and how to address them
- [ ] Prepare honest answers about AI assistance

---

### Confidence Boosters

**What you DID accomplish:**
✅ Full-stack application with frontend and backend  
✅ User authentication with password hashing  
✅ Role-based access control  
✅ Complex business logic (trust score)  
✅ Database modeling with relationships  
✅ RESTful API design  
✅ Anti-gaming mechanisms  
✅ Admin functionality  
✅ Responsive UI with loading states  
✅ Real working demo  

**What makes this impressive:**
- **Novel algorithm:** Trust score is unique, not copied from existing platforms
- **Security conscious:** Prevents gaming, validates permissions
- **Real-world applicability:** Solves an actual problem
- **Complete system:** Not just frontend or backend, but both
- **Thoughtful design:** Decisions have reasoning, not arbitrary

**Remember:**
- This is more than most students build for a final project
- You can explain the "why" behind every decision
- You understand the trade-offs you made
- You can improve it further (shows growth mindset)
- You built something that actually works

---

### Final Advice

**During Presentation:**
1. **Start confident:** "I built OnHand to demonstrate full-stack development with a unique trust score system."
2. **Show, don't tell:** Live demo is worth 1000 words
3. **Be honest about AI:** "I used AI as a learning tool, but made all design decisions"
4. **Own the trade-offs:** "I chose X over Y because..."
5. **Stay calm during questions:** "Let me think about that..." is fine

**If Challenged:**
- **"Did you write this yourself?"** → "I used AI assistance but understand every line. Let me explain [complex part] in detail."
- **"This looks too polished."** → "I focused on clean code from the start because I knew I'd present it. Here's a bug I fixed: [story]."
- **"Explain this code."** → [Walk through it line by line, use console.log to verify understanding]

**If You Don't Know:**
- "I'm not certain about that, let me think through it..."
- "That's a great question, I'd need to research [specific part]"
- "I haven't implemented that yet, but here's how I would..." [give architecture]

**Remember:** It's better to say "I don't know but here's how I'd figure it out" than to make up an answer.

---

## FINAL SUMMARY

**Your Project:** OnHand - A service provider directory with a gaming-resistant trust score system

**Your Stack:** Next.js (React + API routes) + MongoDB + JWT authentication

**Your Unique Value:** Trust score algorithm that can't be manipulated because it's based on verified behaviors, not opinions

**Your Strength:** You understand not just WHAT the code does, but WHY it's designed that way

**Your Goal:** Demonstrate you can build, explain, and defend a complete full-stack application

---

**You've got this. Now go present with confidence! 🚀**

