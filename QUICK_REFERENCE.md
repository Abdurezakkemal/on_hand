# OnHand - Quick Reference Card

## 🎯 30-Second Elevator Pitch
"OnHand is a service provider directory that uses a Trust Score (0-100) calculated from verified behaviors—completed jobs, repeat customers, identity verification—instead of manipulable star ratings. Built with Next.js, React, MongoDB, and JWT authentication."

## 🔑 Trust Score Formula
```
verified(25) + photo(5) + jobs(max 40) + repeats(max 20) - cancels×8 = score (0-100)
```

## 📊 Tech Stack at a Glance
- **Frontend:** React 18 + Next.js 14 (Pages Router)
- **Backend:** Next.js API Routes
- **Database:** MongoDB + Mongoose ODM
- **Auth:** JWT (jsonwebtoken) + bcrypt
- **Styling:** Plain CSS (custom design system)
- **Date Picker:** react-datepicker

## 🗂️ Database Schema Quick View
```
users (email unique)
  ↓ userId
providerprofiles (one per provider)
  
servicerequests (customerId → users, providerId → users)

reviews (serviceRequestId unique)
```

## 🔐 Authentication Flow
```
1. Login → verify password (bcrypt)
2. Sign JWT (7-day expiration)
3. Store in localStorage
4. Send "Authorization: Bearer <token>" on every request
5. Server verifies with getUserFromReq()
```

## 📈 Request Status Flow
```
pending → [provider accepts] → accepted
       ↘ [provider declines] → declined

accepted → [customer completes] → completed → trust score increases
        ↘ [either cancels] → cancelled
```

## 🛡️ Anti-Gaming Mechanisms
1. ✅ Only customer can mark "complete" (provider can't self-complete)
2. ✅ Must be on/after scheduled date to complete
3. ✅ Only provider-initiated cancels hurt score (not customer cancels)
4. ✅ Caps prevent inflation (jobs max 40, repeats max 20)
5. ✅ Admin-verified credentials can't be faked

## ⚠️ Known Limitations & Answers
1. **No tests** → "Would add Jest + React Testing Library for production"
2. **JWT in localStorage** → "XSS risk; would use HTTP-only cookies in production"
3. **No rate limiting** → "Would add express-rate-limit for brute force protection"
4. **Polling not WebSockets** → "Simpler for MVP; would add Socket.io for real-time"
5. **Base64 docs** → "Bloats DB; would use S3 in production"

## 🎤 Most Likely Questions

**"Did you write this yourself?"**
→ "Used AI as a starting point but made all design decisions. The trust score formula, anti-gaming logic, and status flow are my design. Let me explain [technical detail] to show my understanding."

**"Why Next.js?"**
→ "Full-stack in one framework, built-in API routes, automatic code splitting, faster than separate React + Express."

**"How does trust score prevent gaming?"**
→ "Only customer can mark complete, must wait until scheduled date, only verified behaviors count, provider cancels penalized heavily, caps prevent inflation."

**"What security vulnerabilities exist?"**
→ "JWT in localStorage (XSS risk), no rate limiting (brute force), no input sanitization beyond Mongoose, no immediate token invalidation."

**"How would you scale this?"**
→ "Add Redis caching, database indexes, WebSockets on separate service, CDN for static assets, horizontal scaling with Vercel/Kubernetes."

## 🚀 If Asked to Code Live

**Add a feature: "Mark provider as blocked"**
1. Add `isBlocked: Boolean` to User schema
2. Check in getUserFromReq(): if blocked, return 403
3. Add admin route: PATCH /api/admin/users/:id with { action: 'block' }
4. UI: Add "Block Provider" button in admin panel

**Fix a bug: "Trust score not updating"**
1. Check if recalculateTrustScore() is called after status change
2. Add console.log to verify it's running
3. Check if ServiceRequest status is actually 'completed'
4. Manually query completed jobs count
5. Verify formula calculation

## 🎓 Technical Vocabulary to Use Confidently
- RESTful API
- Stateless authentication
- ODM (Object-Document Mapper)
- Schema validation
- Client-side rendering (CSR)
- Code splitting
- Idempotent operations
- Race condition
- ACID properties
- Horizontal scaling

## 📝 Key Files to Know Inside-Out
1. **lib/trustScore.js** - The core algorithm
2. **lib/auth.js** - JWT signing/verification
3. **pages/api/requests/[id].js** - Status transitions
4. **models/ProviderProfile.js** - Trust score fields

## ✅ Final Checklist Before Presenting
- [ ] Can draw architecture diagram from memory
- [ ] Can explain trust score formula without notes
- [ ] Know 5 improvements you'd make
- [ ] Have demo accounts ready (customer, provider, admin)
- [ ] Database seeded with test data
- [ ] Can answer "Why this tech stack?"
- [ ] Prepared for "Did AI write this?"

---

**Remember:** It's better to say "I don't know but here's how I'd figure it out" than to guess.

**You built something that works. Now show you understand why it works. Good luck! 🎯**
