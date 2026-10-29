# Current verification — 28 October 2026

The Desktop UPI/Card project was upgraded in fixed phases. The previous report is retained below as historical evidence.

| Phase | Change | Current verification |
|---|---|---|
| 1 — Startup repair | Preserve/reuse the original database credentials; stable Compose project identity; full readiness checks and readable failure messages; npm run dev starts the backend before Vite | Persisted PostgreSQL role did not match the saved project secret. The local role was aligned without deleting tables/volumes. Startup now checks actual network authentication rather than trust-authenticated loopback. Full Windows PowerShell5 startup passed with all8 containers healthy and routed API checks. |
| 2 — Zone passes | Reserved seating or capacity-limited Gold/Silver/custom passes; separate prices; first-come seated or standing; creator capacity controls | Frontend suite: 54 tests passed. Backend reactor: 35 tests passed, zero failures/errors/skips, with real PostgreSQL. |
| 3 — Reservation and checkout | Mixed-zone quantities, server-priced totals, hidden allocation units, active-hold resume/release, Razorpay UPI/card choices, booking/ticket labels | Automated tests cover atomic last-pass contention, expiry/cancellation, payment verification/refunds and reserved-seat regressions. Real Razorpay charge acceptance remains pending merchant configuration. |
| 4 — Running project | Desktop transfer, Docker rebuild, live API and browser checks, source hash comparison | PASS:19 live API checks and17 recorded browser checks. Final tests/build also passed inside the actual Desktop folder. Evidence: verification/runtime-zones.json and verification/browser-zones.json. |

Production holds remain 600 seconds. The contention test uses a longer test-only hold to prevent host pauses from turning an expiry test into a second legitimate reservation. The controlled 100-attempt same-seat test accepted exactly one request and rejected 99 conflicts. Separate tests cover expiry.

Zone passes reserve admission and guest quantity, without assigning a numbered chair. First-come seated and standing admission are separate choices per zone. The stage diagram is schematic. Riverfront Sounds is a fictional Vijayawada sample; no Ilaiyaraaja tickets are being sold.

Device GPS was component-tested with mocked positions. No live GPS permission or real payment was used for automated verification.

---

# Phased verification — 27 October 2026

| Phase | Delivered | Verification |
|---|---|---|
| 1 — Locations | Vijayawada/Guntur, arbitrary creator cities, coordinates, maps, directions, foreground distance tracking | Build passed; location validation/distance/link tests passed; opt-in, update, stop and denied-permission component tests passed. Browser verified saved pins and directions links. |
| 2 — Live services | Password authentication, API-backed catalogue/holds/bookings, owner/role checks, shared SSE scheduler, fallback polling, account/dashboard refresh | Real Docker stack started. Browser server login and custom-city event creation/publishing passed. Running API checks cover persisted data, authorization, invalid coordinates, custom venues, publishing and holds. |
| 3 — Razorpay | Single-merchant orders, signature verification, captured-payment checks, idempotency, late-payment refund queue, cancellation refunds, payment history/monitoring | Real PostgreSQL payment-state tests and known HMAC vectors pass. Missing keys disable payments; demo confirmation bypass and unsigned webhooks are rejected. External provider acceptance is PENDING merchant test keys/webhook configuration. |
| 4 — Cross-check | Frontend production build, actual PostgreSQL concurrency tests, browser/API checks, Desktop source checksums, startup/verification scripts | 22 frontend tests; 24 backend tests with zero skipped; 14 running-service API checks. Final Desktop hashes checked after transfer. |

The backend tests include 100 simultaneous same-seat requests (one winner, 99 conflicts), atomic multi-seat holds, expiry/confirmation races, ownership, duplicate confirmation, captured-payment idempotency, amount tampering, uncaptured payment rejection, late capture, cancellation refunds, forged webhooks and cancelled-event ticket invalidation.

GPS behavior was tested with mocked device positions; no actual user GPS permission was requested. Google road navigation/traffic is external to StageFront. Provider payments/refunds and a public webhook require your Razorpay test credentials and reachable staging endpoint, and have not been claimed as executed.

The old Desktop source was backed up before changes. No live payment credentials were added and the earlier hosted demo was not republished.

Additional browser evidence: the nginx-served frontend authenticated through the real gateway, held and released a Guntur seat, preserved its hold through Back navigation, and disabled checkout without payment keys. Standalone Add place and event creation in an arbitrary city persisted to PostgreSQL. The administrator monitor changed from 96 available / 0 held to 95 available / 1 held after a separate customer session reserved a seat, and back after release. Desktop/mobile pages had no horizontal overflow in the checked viewports. The frontend container built and ran successfully.

### UPI/card checkout follow-up

Added UPI, credit/debit card and other Razorpay method choices; method-specific provider configuration; secure-entry guidance; retry-safe handling of failed attempts; and recoverable checkout-script initialization/loading errors. The current frontend suite has **44 passing tests** (including 18 provider/configuration tests and 4 payment-selector component tests). Browser checks verified all three choices, card-entry guidance, missing-key payment blocking and mobile layout without page overflow. Card data and UPI PIN are not collected by StageFront. No actual provider charge was made; merchant credentials/provider acceptance remain pending. The backend was unchanged in this follow-up; its last verified result remains 24 passing tests.
