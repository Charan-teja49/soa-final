# StageFront Events — interactive demonstration

Run `npm install`, then `npm run dev:demo` from this folder. Open the local URL printed by Vite (default port 5181).

Live events now use first-come seated or standing ticket categories. Only Movies offer numbered seats. See [ADMISSION-UPDATE.md](ADMISSION-UPDATE.md) for the full change list, sample prices and migration behavior.

This build explicitly uses the browser demo adapter. Catalogue changes, places, bookings and sample payments are stored in this browser only. They are not shared across devices and are not production transactions.

## Try the flows

- Open Afterglow or Vijayawada Riverfront Live for Platinum, Gold, Silver and General standing categories. Select quantities across categories and continue to checkout.
- Open Movies, choose Paper Moon or River of Stars, and select an exact seat in Classic, Prime or Recliner.
- Use a sample name/email. For UPI enter a formatted ID such as `9876543210@ybl` or a 10-digit mobile number. Card accepts sample cardholder, 13–19 digits, current or future expiry, and a 3–4 digit security code. Other demo method accepts a wallet mobile number. Use Generate sample details for a quick trial, accept the terms, and confirm the demo booking.
- Open Management demo, enter a manager session and create a Live event or Movie screening. Category prices, capacities and entry rules can be configured while a draft. Any city or venue can be entered, including Vijayawada, Guntur or a new place.
- Browse Finished to view past events. Booking is closed for these listings.
- Maps open venue directions. Optional location access measures straight-line distance on the device; this is not road-distance or organizer surveillance.

`npm test` runs the regression suite. `npm run build:demo` checks TypeScript and produces the static demo bundle.

The extracted Desktop demo has no production backend. Real authentication, shared inventory, and Razorpay payment verification require the separate server project. A sample success never verifies a real payment.
