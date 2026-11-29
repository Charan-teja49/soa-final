# StageFront Events — Desktop upgrade

This version defaults to real Spring services. It no longer silently uses browser demo bookings when the backend is unavailable. The earlier hosted chatgpt.site preview is a separate static demo and is not changed by editing this Desktop folder.

## Start locally

Install/start Docker Desktop. Open a terminal in this folder. For the development website with live backend, run:

```powershell
cd frontend
npm ci
npm run dev
```

`npm run dev` starts the PostgreSQL, Redis, Eureka, User, Event, Booking, and Gateway containers first. It waits for all service health checks and routed authentication, catalogue, availability, and payment-configuration responses before starting Vite at **http://127.0.0.1:5173**. If a service fails, the command stops with service state and redacted error details. It does not silently switch to demo data. Keep Docker Desktop running.

For the packaged website at **http://localhost:3001**, run either command:

```powershell
npm start
```

or:

```powershell
.\Start-StageFront.ps1
```

The first build downloads Node/Maven/Java/nginx images and dependencies and can take several minutes. Readiness waits up to four minutes after the containers start. `-TimeoutSeconds 600` extends that wait if necessary; `-SkipBuild` reuses existing images when source has not changed.

The stable Compose project name is **stagefront-organized**, regardless of which extracted folder is used. The script preserves `backend/.env` and the PostgreSQL volume. When a new extraction lacks configuration, it reuses the existing project's original local configuration when available. It verifies the configured database password over the Docker network on every restart. If needed, it reuses a different saved credential only after that credential passes real network authentication. It never prints credentials, changes the database password or deletes data during normal startup. Other configured secrets are preserved. If verification fails, startup stops and asks for the original configuration rather than resetting anything. Do not delete `backend/.env` between restarts. Razorpay is disabled until configured.

To create development-only customer, manager and admin accounts explicitly:

```powershell
.\Start-StageFront.ps1 -EnableLocalTestAccounts
```

Accounts: `customer@stagefront.local`, `event_manager@stagefront.local`, `admin@stagefront.local`. Local test password: `StageFront-Test-Only-2026!`. Never enable these on a public deployment. Production users register normally; a trusted database administrator must assign `ADMIN` or `EVENT_MANAGER` to the intended organizer account. Customers cannot choose or elevate their role.

Stop the local stack without deleting data:

```powershell
npm run stop
```

## Razorpay: your own events, one merchant

Edit **backend/.env locally**, not frontend source:

```dotenv
RAZORPAY_KEY_ID=your_Razorpay_test_key_id
RAZORPAY_KEY_SECRET=your_Razorpay_test_key_secret
RAZORPAY_WEBHOOK_SECRET=your_separate_webhook_secret
ALLOW_LIVE_PAYMENTS=false
```

Restart/recreate the booking container after changing these values. Keys must be actual Razorpay test credentials (`rzp_test_...`). Placeholder or missing keys do not create functioning payments. Never put secret values in `VITE_` variables, screenshots, chat, Git, or a ZIP.

Configure a publicly reachable HTTPS webhook endpoint in the Razorpay dashboard:

`https://YOUR-DOMAIN/api/payments/webhook`

Subscribe to `payment.captured` and relevant `refund.*` events. The endpoint checks HMAC over the original raw body. Orders, amounts and currency are checked on the server; captured payment is required before tickets are issued. Duplicate notifications are idempotent. API reconciliation covers interrupted client callbacks. A late captured payment that cannot claim its held seats is queued for a full refund rather than double-booking.

Payment/refund states appear in **Payment history** and **Management → Payments**. `REVIEW` means an uncertain provider operation must be reconciled against Razorpay before retrying. The software does not blindly issue another order or refund after an ambiguous timeout. Automatic event-cancellation reconciliation runs every minute; refund work runs every 30 seconds in bounded batches. Refund completion depends on the provider, not the website timer.

The provider checkout, a real test payment, public webhook delivery and a provider refund have **not** been exercised without merchant test credentials. Do not treat mocked provider tests as proof of successful external payments.

For live sales, finish Razorpay activation, validate test payments/refunds and configure live keys, `ALLOW_LIVE_PAYMENTS=true`, a nonempty webhook secret, HTTPS and `COOKIE_SECURE=true`. Original sample events are marked as samples and cannot accept live payments. Replace sample events/artwork with your actual events and verify fees, taxes, venue capacity and refund terms before opening sales.

## Places, maps and monitoring

- Vijayawada and Guntur are included in the catalogue and selectors.
- Management → Venues → **Add place** accepts any city, address, optional coordinate pair, and starting numbered capacity.
- Create event can select an existing venue or create a new place. It does not restrict creators to the original city list.
- Coordinate pairs are validated client-side and server-side. Venue coordinates persist and appear in public event details.
- **Open venue map** and **Open directions** use encoded Google Maps URLs without requiring a Maps API key.
- In-page venue maps use OpenStreetMap. Sample pins are illustrative and require organizer verification.
- **Use my location** explicitly requests device permission. It updates straight-line distance while the page remains open and stops on request or unmount. Coordinates stay in the page and are not sent to organizers.
- Straight-line distance is not a driving route, traffic estimate or ETA. Google Maps provides route navigation separately. Browser background tracking is not promised.
- Venue monitors use actual seat inventory. SSE revision updates trigger refreshes; polling fallback and connection labels handle reconnects. Customer/admin account data refreshes while visible.

## Development and tests

Frontend: Node 22.12+ (or supported newer Node), `npm ci`, then `npm run dev`. This command starts/checks the complete backend before Vite. `npm run dev:ui` starts only Vite for advanced development when the backend is already running. Vite uses a fixed port 5173 and proxies `/api` to the gateway at localhost:18081. It reports a port collision instead of silently moving to a different origin. Use `VITE_DATA_MODE=demo` only for an isolated visual demonstration; live is the default.

Backend: Java 21+, Maven and a running Docker engine. Testcontainers uses a scoped Docker API setting for current Docker Desktop. Run:

```powershell
npm test
npm run build
mvn -B -f backend/pom.xml verify
```

`Verify-StageFront.ps1` runs these gates and stops on failure. `scripts/integration-check.mjs` exercises a local API using explicit test accounts only; it creates fictional test venues/events/users and should never target production.

See **PHASES.md** and **VERIFICATION.md** for executed evidence and remaining launch gates. Payment tests use a mocked provider plus real PostgreSQL. The 100-request same-seat test uses the real reservation engine and PostgreSQL; it is not a claim of Internet-scale throughput.

## Production deployment boundary

Java, PostgreSQL and Redis need container/server hosting; the previous static Sites host cannot execute them. `compose.yml` includes a same-origin nginx frontend and gateway for local validation. Public hosting still needs domain/TLS, private networking, a secret manager, least-privilege database accounts, tested backups/restores, monitoring/alerts, dependency/security review, operator processes and real provider acceptance tests. Configure the published hostname as `FRONTEND_ORIGIN` and enable secure cookies. Default host bindings are loopback-only.

Ticket scanning/check-in, account recovery and a configurable venue layout editor remain separate launch features. Booking confirmations are available for live bookings and, when explicitly enabled, demo bookings; demo receipts clearly state that no money was charged. The provided numbered layout must match your actual venue. The current tax/fee calculation is illustrative configuration and requires your business review. These are not silently represented as finished production integrations.

## UPI and card payment choices

The payment section offers **UPI**, **Credit / debit card**, and **More options** through Razorpay. The Pay button opens the selected method inside Razorpay Standard Checkout. Card number, expiry, CVV, and bank verification are entered in the provider window, not a StageFront form. UPI uses app intent or a provider-generated QR and approval in the UPI app; StageFront never asks for a UPI PIN. Methods must also be enabled for your merchant account and supported on the customer device.

Selecting a method only changes Razorpay presentation. The server still determines the order/amount and verifies captured payment before issuing tickets. In-modal retries remain supported after a failed attempt, and dismissed checkout preserves the original hold expiry. Missing credentials continue disabling all real payment submission.

Configuration follows the official Razorpay docs: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/configure-payment-methods/sample-code

## Reserved seats and zone passes

When creating a draft event, choose **Reserved seats** for a numbered map or **Zone passes** for a quantity-based booking. Zone events can include Gold, Silver or custom names. Set each zone’s own price, capacity and admission type: **Seated — first come, first served** or **Standing**. Combined zone capacity must fit the saved venue capacity. Admission configuration becomes immutable when published.

Customers can reserve up to six passes across zones. An existing hold must be continued or explicitly released before changing quantities. Checkout uses the server’s accepted prices, fees and tax amounts. Zone bookings and tickets display zone names, quantities and admission types; internal allocation identifiers are never displayed as seat numbers. Razorpay handles secure UPI/card entry and the backend verifies capture before issuing tickets.

The fictional **Riverfront Sounds: Gold & Silver** sample is in Vijayawada. Use it to inspect the pass experience. District/Ilaiyaraaja listings informed the general interaction pattern; StageFront is independent and has no affiliated artist ticket inventory.

Live runtime verification: with local fixture accounts enabled, run `node scripts/verify-zones.mjs` (default gateway8080; `TEST_API_BASE` can point to localhost3000/api or localhost5173/api). This creates explicitly named local fixtures, releases holds and cancels fixture events. It never submits a real payment. See PHASES.md and verification/runtime-zones.json for the executed checks.

Latest checks (28 October 2026): 54 frontend tests, 35 backend tests, 19 live API checks and 17 recorded browser checks passed. All test holds were released and the browser-created fictional event was cancelled. Local database role credentials were repaired once without deleting data; routine startup never resets that role. Both npm run dev and the packaged website were run from the Desktop UPI/Card folder. Payment acceptance still requires merchant test keys and provider testing.

For the browser-only demo, see [Demo setup](DEMO.md).

## Project folders

The React application is in `frontend/` and the Spring services are in `backend/`. From `frontend/`, run `npm run dev:demo` for the standalone demo, or `npm run dev` with Docker Desktop running for the live backend. The root `compose.yml` builds the services and frontend.

## Separate local database

This project uses its own Docker Compose project, PostgreSQL volume, and credentials. The PostgreSQL server is exposed to pgAdmin on 127.0.0.1 port 55433 with username stagefront. Use the DB_PASSWORD value from backend/.env. The event-service database is stagefront_event. Start Docker Desktop, then run the project startup script to create the databases and apply the schema.
