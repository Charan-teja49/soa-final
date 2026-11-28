# Admission update verification — 31 October 2026

- Automated suite: **79 tests passed in 12 files**. Includes movie-only numbered seats, mixed seated/standing pricing, invalid admission modes, unavailable seats and zones, holds and expiry, ownership, cancellation, payment format validation, finished events, custom places, and legacy-booking migration.
- TypeScript and Vite production demo build: **passed**. Vite reports non-blocking annotation warnings in Zod dependency comments.
- Browser: Afterglow Gold + General standing checkout → ₹5,000 subtotal, ₹5,295 including sample fees → successful sample UPI payment → ticket shows both category entry rules and no seat number.
- Browser: Movies catalogue → Paper Moon → Prime seat C1 at ₹250 → ₹265 with sample fees → successful sample-card payment → ticket retains C1.
- Browser: manager form switches automatically between live-event categories and numbered movie seating. A Tenali draft saved with manually entered venue and Silver price ₹1,200; the dashboard displayed ₹1,200 as its lowest ticket price.
- Browser: the legacy `/events/paper-moon/seats` URL renders zone passes instead of a seat map.
- Responsive check at 390 × 844: ticket cards, diagram navigation and quantity buttons fit without page-width overflow. Desktop layout inspected visually. No browser console errors in the final check.
- Original source backup saved before editing. Existing confirmed tickets are preserved during migration; invalid unfinished live-event seat holds are released with an explanation.

These checks cover the browser demo. They do not establish cross-device inventory safety, verified live Razorpay payments or production deployment readiness. No real payment was attempted.
