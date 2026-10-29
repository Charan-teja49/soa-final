# Spring backend — updated integration

The frontend now uses src/lib/transport.ts and the live store adapter by default. See ../README.md for startup, credentials and deployment boundaries.

Gateway public API additions:
- GET /api/payments/config — provider readiness/mode, no secret keys
- POST /api/payments/orders {bookingId} — creates or reuses an owned server-priced order
- POST /api/payments/verify {bookingId,orderId,paymentId,signature} — validates signature and fetches provider payment state
- GET /api/payments/bookings/{id} — owned payment/booking status
- GET /api/payments — own payment/refund history
- POST /api/payments/webhook — raw-body signed provider notifications, no JWT required
- GET /api/admin/payments — administrator payment/refund monitor
- GET /api/events/cancellations — cancellation IDs used for internal reconciliation
- POST /api/venues accepts latitude/longitude and capacity1–50,000. Venues up to312 include a starter numbered layout; larger venues support zone passes until an explicit numbered layout is configured.

All protected actions still require JWT authentication. New events are owned by the authenticated creator. Drafts may be edited, published events protect seating/schedule/pricing, and cancellations are reconciled to bookings/refunds. Each service owns a separate PostgreSQL database.

Docker-only local run: use ../Start-StageFront.ps1. Maven-based verification: mvn -B -f pom.xml verify with Java 21+ and Docker running. Missing Docker fails the integration gate rather than silently skipping it.

Real payment confirmation uses a server-side fetched captured Razorpay payment, verified against stored order, amount and INR currency. Do not re-enable DEMO_PAYMENTS in a live environment. Refund outcomes marked REVIEW require operator reconciliation before retrying. Sample events reject live charges.

## Zone-pass API

POST/PATCH events accepts admissionMode RESERVED_SEATING or ZONE_PASSES. Zone events include zones:[{id?,name,price,capacity,admissionType}], where admissionType is FIRST_COME_SEATED or STANDING. Draft configuration is editable; publication locks admission and prices. Combined zone capacity cannot exceed venue capacity.

POST /api/bookings/holds accepts either {eventId,seatIds} or {eventId,zoneItems:[{zoneId,quantity}]}. The server accepts1–6 total passes, rejects fractional/duplicate/excessive selections, and allocates capacity transactionally. Prices and booking amounts come from stored server records.

GET /api/events/{id}/availability returns seats for reserved events, or seats:[] plus zones with available/held/sold counts for pass events. Internal allocation tokens are not exposed in availability, booking or ticket responses. Zone booking responses include admission_mode and immutable zone_items summaries with quantities, prices and admission types. The existing captured-payment, expiry, cancellation and refund rules apply to both modes.

28 October verification: all7 Maven modules passed;35 tests,0failures/errors/skips, with actual PostgreSQL. Root verification/runtime-zones.json records19 successful live API checks.
