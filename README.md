# Creators.app

Creators.app is a React/Vite frontend with an Express/TypeScript API, Prisma and PostgreSQL. Authentication, creator profiles, uploaded photos, website settings and booking availability are stored by the backend. The first-time bookings introduction is available at `/bookings`, and weekly hours at `/bookings/availability`, after sign-in and profile completion.

## Docker quick start

With Docker Desktop running:

```sh
docker compose up --build
```

Open **http://localhost:8080**. The frontend serves the production build and proxies `/api` to the backend on the same origin. PostgreSQL has no host-published port. Named volumes retain PostgreSQL data and profile images across container restarts. Startup applies committed Prisma migrations and runs the demo seed; it never resets the database. The published frontend port binds to the host's interfaces by default, so use this development stack only on a trusted network.

Copy `.env.example` to `.env` to override development defaults. `APP_PORT`, `PUBLIC_APP_URL`, PostgreSQL credentials, `JWT_SECRET`, `OTP_SECRET`, `DEMO_EMAIL` and `DEMO_PASSWORD` are configurable. If changing the exposed port, also set `PUBLIC_APP_URL` to the browser origin. **The bundled passwords and secrets are development-only.** Once PostgreSQL has initialized its volume, changing `POSTGRES_PASSWORD` in `.env` does not change the existing database password.

Default demo login: `aanya@example.com` / `Demo@1234`. When that email does not already exist, the seed creates a creator with a completed profile, website, Asia/Kolkata schedule, pricing, a four-day unavailable range 30 days ahead, two pending requests and three confirmed calls. Database initialization is atomic: a failed transaction leaves no partially initialized account and can be retried. Calls are scheduled one to five days after initialization. Requests expire at the earlier of 48 hours after their creation time or two hours before the call; the demo requests are created with a timestamp 26 hours in the past, so ordinarily expire about 22 hours after initialization. Existing accounts are left untouched, including their passwords, bookings and schedules. Re-running the seed does not refresh expired requests or restore deleted records.

## Local development

Frontend: `npm install`, then `npm run dev` at http://localhost:5173. The Vite dev server proxies `/api` to http://127.0.0.1:3000. Backend: `cd server && npm install && npm run prisma:generate && npm run dev`. Supply a reachable `DATABASE_URL`, `JWT_SECRET`, `OTP_SECRET`, `PUBLIC_APP_URL=http://localhost:5173`, `UPLOAD_DIR`, `PORT=3000`, and `NODE_ENV=development` to the backend. The Compose database is intentionally not published to the host; use a separately reachable PostgreSQL instance for host-side backend development.

Apply migrations and run the seed against the running Compose database without resetting it:

```sh
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npm run seed
```

Frontend checks: `npm test`, `node --test src/features/booking/callTime.test.ts`, `node --test src/features/booking/availability/unavailable/BookedCallsWarning.test.ts`, `npm run lint`, `npm run typecheck`, `npm run build`. Backend: `cd server && npm run prisma:generate && npm run typecheck && npm run build`. With the development Compose stack running, `npm run test:integration --prefix server` and `node --test server/test/booking-lifecycle.mjs server/test/call-notifications.mjs` exercise the API with disposable test accounts; the integration test reads development OTP and reset delivery from local Docker logs. The development-only component preview remains at `/component-preview`.

## Booking page URL

Set `VITE_BOOKING_BASE_URL` when building the frontend to override the example `https://creator.link` booking URL format. The availability page appends the signed-in profile's username and offers the resulting URL for copying. The URL is not an operational booking page in this application. Open remains disabled until a public booking destination is implemented.

## Authentication and delivery

Passwords are bcrypt-hashed. Sessions use signed JWTs in HTTP-only, SameSite cookies; tokens, passwords and OTPs are not stored in browser storage. Logout and password reset revoke previously issued sessions. Authentication endpoints are rate-limited. OTPs are random, expire, have a resend cooldown and limited attempts, and are single-use. Reset tokens are randomly generated, stored as hashes and single-use.

No SMS or email provider is configured. **Only with `NODE_ENV=development`**, the backend prints generated OTPs and password reset links to its local console (`docker compose logs backend`); no message is actually sent. Open a printed reset link to use the existing password form. In production, delivery requests fail until a real provider adapter is implemented. Google and Apple buttons do not perform OAuth; provider credentials and integration are still required.

## API

All `/api` endpoints return JSON errors as `{ "error": "..." }` and authenticated requests use the session cookie.

- `GET /api/health`.
- `POST /api/auth/lookup`, `/register`, `/login`, `/otp/request`, `/otp/verify`, `/reset/request`, `/reset/complete`, and `/logout`; `GET /api/auth/me`.
- `GET /api/profile`, `PUT /api/profile`, `GET /api/profile/availability?username=...`, `POST /api/profile/photo` (multipart field `photo`), and `GET /api/profile/photo`.
- `GET /api/website` and `PUT /api/website`.
- `GET /api/bookings/setup-status` for the authenticated creator's booking setup and checklist progress.
- `GET` and `PUT /api/bookings/availability` for the authenticated creator's timezone, weekly hours, unavailable date ranges and booking rules.
- `GET /api/bookings/dashboard` and `GET /api/bookings/:bookingId` for creator-scoped requests, upcoming calls and details.
- `GET /api/bookings/availability/conflicts?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` for confirmed upcoming calls overlapping local calendar dates.
- `POST /api/bookings/:bookingId/accept`, `/decline`, `/undo-decline`, and `/cancel`; `POST /api/bookings/cancel-upcoming` requires the complete expected set of future booking IDs.
- `GET /api/bookings/notification-preferences` and `POST /api/bookings/:bookingId/notification-preference` persist creator-scoped upcoming reminders and state-specific dismissals.

Dashboard call statistics count completed bookings by scheduled start in the creator's local Monday–Sunday week; live streams are zero because streaming is not implemented. Earnings count completed calls with simulated released payments, grouped by currency and creator-local month. Acceptance serializes changes per creator and respects the configured break between calls. Declines and eligible refunds are recorded together, with a 30-second undo window that reverses only simulated refunds. All payment and refund operations are simulated: no money is transferred, and no messages or booking links are sent. Cancellation APIs are available, but their dashboard controls remain disabled pending a confirmation design. Joining calls and pricing configuration are not implemented; new creators cannot complete mandatory pricing setup until the pricing flow is available.

Confirmed calls enter the join window 10 minutes before their scheduled start and display a live presentation from start until end. These are schedule-based states, not evidence of attendance or completion; the reference's “waiting” wording is illustrative. No video provider or meeting destination is configured, so join and lobby controls remain disabled. Notifications use a 10-minute lead (the Figma annotation says 30 minutes), and a five-minute reminder and upcoming/live dismissals persist independently. Only one notification is displayed: live calls take priority, then the earliest start time and booking ID break ties. The browser clock is calibrated against server time and refreshes on focus and call boundaries.

## Fresh isolated demo

Demo requests expire and normal seeding never recreates them. For a fresh demo without touching an existing database, choose a **new, unique** Compose project name and an unused port. In PowerShell, from the repository root:

```powershell
$env:COMPOSE_PROJECT_NAME = "creators-demo-$([guid]::NewGuid().ToString('N'))"
$env:APP_PORT = "8081"
$env:PUBLIC_APP_URL = "http://localhost:8081"
$env:NODE_ENV = "development"
docker compose up --build -d
```

Open `http://localhost:8081`. This creates separate project-scoped database and upload volumes; it does not reset any existing project. Compose also reads `.env`, so check any custom demo credentials and other overrides there. Keep the project name in the same shell for `docker compose logs backend` and `docker compose down`. To delete **only this disposable project's** data after use, explicitly run `docker compose down --volumes` with that same project name; this permanently removes its database and uploads. Do not run it against a project whose data you want to keep. Clear the four environment variables afterward if using the same shell for another project.

For a hosted evaluator environment, provision a dedicated demo deployment/database and initialize it shortly before evaluation. Re-provision that isolated environment when its requests expire; never refresh the records automatically or reset the application database. This requires an operator and does not itself keep an unattended hosted demo fresh indefinitely.

Profile photos are validated as PNG/JPEG, limited to 5 MB and stored in the upload volume. The creator website URL and profile identity come from the authenticated user's profile; explicitly illustrative preview feed content is separate.

## Deployment

Hosted application URL: not deployed; hosting account access is unavailable. Use a single Render Node web service for the Express API and compiled React frontend, with a managed PostgreSQL database and a persistent disk mounted at `UPLOAD_DIR`. This preserves same-origin cookie/API behavior and direct SPA routes; Render public web-service disks may require a paid instance, so check pricing and obtain account approval before creating resources. Do not expose PostgreSQL.

Build command (run from repository root):

```sh
npm ci
npm --prefix server ci
npm run build
npm --prefix server run prisma:generate
npm --prefix server run build
```

Start command:

```sh
cd server && npm run prisma:migrate && npm start
```

Express serves `../dist` for static assets and frontend route fallback; `/api` unknown routes remain JSON 404s. The backend startup command applies only committed migrations and starts the server; it does not seed. Initialize the demo exactly once as a separate operator command after configuring a unique demo account:

```sh
cd server && npm run seed
```

Required production server variables (the app validates these at startup): `NODE_ENV=production`, provider-assigned `PORT`, `DATABASE_URL`, unique HTTPS `PUBLIC_APP_URL`, unique random `JWT_SECRET` and `OTP_SECRET` (at least 32 characters each), and writable `UPLOAD_DIR`. To initialize the demo, additionally set `DEMO_EMAIL` and a non-default `DEMO_PASSWORD` in the one-time seed environment. The demo values are not needed for normal server startup. `VITE_BOOKING_BASE_URL` is only a frontend build-time override when a real public booking service exists; do not set a fictional destination. `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `APP_PORT`, and Compose development defaults are local Compose settings, not hosted API variables.

Generate secrets using a secure random source, for example in PowerShell:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

Never put production secrets in GitHub. Apply migrations with `prisma migrate deploy`; never use `migrate dev`, reset or automatic database refresh in production. Set the provider's trusted-proxy/HTTPS configuration so secure HTTP-only SameSite cookies work, allow only the exact app origin for mutations, and verify health at `/api/health`. Do not use the development OTP console adapter in production: with no email/SMS provider the delivery APIs fail, and no OTP/reset secret is exposed in public responses. The README's local Docker section remains the development startup recipe; Docker Compose includes development secrets and its backend startup seeds, so do not expose it as the production service unchanged.
 
## Production considerations

The included Compose configuration is a development/demo stack, not a production deployment recipe. Before deployment, provide unique high-entropy secrets and database credentials via a secret manager, set `NODE_ENV=production`, use HTTPS and a matching `PUBLIC_APP_URL`, and implement real SMS and email delivery. The current Compose backend always receives demo credentials and runs the seed on startup: production requires an explicit decision about whether to provision a demo account, and must not use the bundled password. Put the app behind a trusted TLS reverse proxy and review forwarded-header trust, back up both PostgreSQL and uploaded photos, and replace local uploads with durable shared storage for multi-instance deployments. Review rate-limit storage for multi-instance deployments. The account lookup intentionally reveals whether an email is registered; assess enumeration risk before production. Weekly intervals belong to a single local calendar day; overnight intervals are not supported. Pricing configuration, real payment processing, video calling, OAuth and unrelated destination screens are not implemented.

Prisma's migration and seed paths are configured in `server/prisma.config.ts`.

## Release status

- GitHub repository: not created or pushed; GitHub authentication is unavailable in this environment. The local `main` branch contains the initial assignment commit.
- Hosted application: not deployed. Render account access and managed database provisioning are required; a persistent upload disk may incur a charge.
- Final checks after the backend Zod update: frontend lint/typecheck/build and 14 frontend tests passed; backend Prisma generation, typecheck/build and schema validation passed. Backend integration and lifecycle suites passed before the Zod update; a post-update Docker rebuild hit a Docker Desktop containerd metadata I/O error before containers could be recreated.
- `npm audit` reports no root/frontend advisories. Backend Zod was upgraded to 4.6.7 and `sharp` to 0.35.6. Four high-severity advisories remain in Prisma 6.19 CLI/config dependency packages (`prisma`, `@prisma/config`, `deepmerge-ts`, `effect`); npm offers no compatible Prisma 6 fix. These packages are used for schema/configuration and migrations, not in the Express request handlers. Do not expose the service publicly until the host dependency/build policy and these findings have been reviewed.

The supplied Figma design remains the visual reference. Some original preview artwork and small text were unavailable; reference-derived placeholders remain separate from persisted creator data.
