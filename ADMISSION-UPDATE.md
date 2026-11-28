# Movie seats and live-event passes — 31 October 2026

This Desktop edition is an interactive browser demo. No real payment is charged and a demo ticket does not grant entry.

## What changed

- Every non-movie event uses ticket categories with a price, capacity, description, and either first-come seated or standing admission. No seat number is assigned.
- Movies have their own catalogue at `/movies` and numbered cinema seats. Classic rows A–B, Prime rows C–F, and Recliner rows G onward use configurable prices.
- Afterglow and the new Vijayawada Riverfront showcase use sample Platinum ₹5,000, Gold ₹3,500, Silver ₹2,500 and General standing ₹1,500 tickets, before displayed demo fees.
- Creators select Live event or Movie screening. The form enforces the corresponding admission model. Draft prices and categories are editable; published admission configuration is locked.
- Existing live-event `/seats` links open the zone selector. Confirmed older bookings retain their original details and count against venue inventory. Incompatible unfinished seat holds are released with a visible notice.
- Vijayawada, Guntur, manual city/venue entry, finished listings, maps, and sample UPI/card payments remain available.

## Reference and pricing

District's Ilaiyaraaja 50 listing was used as a reference for category-based concert admission. The currently accessible listing identifies seated admission but does not expose its historical tier prices. StageFront prices are editable illustrative samples, not a current offer or a copy of an official price list. Standing admission is included according to this project's requirements. All catalogue events are fictional.

Reference: https://www.district.in/events/ilaiyaraaja-50-live-concert-music-for-meals-bengaluru-2026-buy-tickets

## Run

In this folder run `npm install` once, then `npm run dev`. Open the address printed by Vite. The default port is 5181. Use `npm run dev -- --port 5182` for an alternate port.

Run `npm test` for automated checks and `npm run build` for the TypeScript/production bundle check.

This extracted project does not include a production booking backend. Storage and synchronization apply to this browser, not all customers. Real sales require authenticated server-side inventory, payment verification and a live deployment of the separate backend. Never configure demo payment success as verification for a real order.
