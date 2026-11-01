# ebd bn'b

A short-term-rental marketplace for GIU BINF 602, written in plain JavaScript and delivered in gated phases. Traveling, hosting and admin workspaces support dated search, maps, availability, listing publication, calendars, reservations, simulated and Stripe test payments, refunds, reviews, wishlists, profiles and live messaging. Phase 8 adds actionable Host Today queues, ledger earnings, insights, calculated Superhost progress, admin analytics and reversible report moderation. The seed contains 53 fictional properties: 52 are discoverable and one awaits publication review. Search from the home pill; shareable `/s` URLs preserve dates, guests, filters and map bounds.

## Run locally

Use Node 24 LTS (`.nvmrc`; verified with 24.22.0) and npm 11. The engine floor is `>=24.15.0`, the minimum Node 24 release supported by the pinned jsdom dependency tree.

```sh
npm install
npm run build
npm run dev
```

Open [localhost:5173](http://localhost:5173). The API runs on port 3000; Vite proxies `/api` and `/socket.io`. No `.env` or third-party keys are needed: missing secrets are generated with warnings and a disposable MongoDB replica set starts automatically. The first run needs internet to download npm packages and MongoDB; data disappears when this database stops.

The disposable database auto-seeds 45 Egyptian and 8 Berlin listings and prints these verified demo accounts. Their passwords are bcrypt-hashed at cost 12; sign in from the Account menu.

| Account                          | Email              | Password       |
| -------------------------------- | ------------------ | -------------- |
| Guest                            | guest@ebdbnb.test  | Nile!Stay602   |
| Host                             | host@ebdbnb.test   | Cedar!Home602  |
| Admin (local development only)   | admin@ebdbnb.test  | Atlas!Desk602  |
| Secure demo (2FA; dev/test only) | secure@ebdbnb.test | Cobalt!Lock602 |

Production uses the same guest/host demo credentials, but its admin password is private `SEED_ADMIN_PASSWORD` and is never printed or documented. The secure demo is excluded from production.

The secure demo’s **public TOTP setup secret** is `GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ`. Add it to an authenticator as a time-based SHA-1 account with six digits and a 30-second period (issuer **ebd bn'b**, account **secure@ebdbnb.test**). This deliberately public seed identity exists only in development/test seeding and its setup secret is printed in the dev banner. Never use this secret for a real account. A stable `TWO_FACTOR_ENCRYPTION_KEY` in `.env` protects saved authenticators; the ephemeral fallback warns that secrets will not decrypt after restart.

The demo host owns six listings, including **Nile View Apartment**, **Beach House** and **Desert Eco-Lodge**. The reviewed property photographs are bundled as WebP masters and credited in [CREDITS.md](CREDITS.md). They illustrate fictional listings, rather than the advertised addresses. Seeding and startup regenerate missing responsive derivatives locally without changing a persistent database; browsing these photos needs no external image service. Nour’s demo account has one upcoming confirmed trip, two completed stays, one cancelled booking and one pending request on Salma’s listing. One completed stay has a published review in both directions; the other remains inside its review window. Inventory, ledger records, conversations and notifications are coherent and all stay dates are relative to the injected clock. Phase 6 adds double-blind review writing, 150 published reviews backed by legitimate historical stays, shared wishlist hearts, public profiles and an account hub.

## Commands

| Command                                        | Purpose                                                                       |
| ---------------------------------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`                                  | API watch process + Vite client                                               |
| `npm test`                                     | Server unit/integration and client tests                                      |
| `npm run lint`                                 | ESLint flat-config checks                                                     |
| `npm run format` / `npm run format:check`      | Prettier; preserves the three authored planning files                         |
| `npm run build`                                | Build `client/dist`                                                           |
| `npm start`                                    | Production server; requires valid production environment and a built client   |
| `npm run prod:local`                           | Production server with isolated disposable DB/dummy secrets                   |
| `npm run test:e2e`                             | Chromium checks with fresh DB and isolated ports 3100/5273                    |
| `npm run test:postman`                         | Newman with fresh DB and an ephemeral API port                                |
| `npm run test:coverage`                        | Server V8 coverage report and configured thresholds                           |
| `npm run smoke -- --url http://localhost:3000` | Health, email config, photos, SPA/assets and production boundary checks       |
| `npm run screenshots`                          | Built production-local screenshots into `docs/screenshots`                    |
| `npm run photos:fetch`                         | One-time optional property-photo discovery and explicit visual/license review |

Before browser tests or screenshots, run `npx playwright install chromium`. Build before screenshots or production-local preview. `npm run seed` checks known seed identities, then drops and reseeds the database named by `MONGODB_URI`; it refuses non-seed users unless `--force` is supplied. Production requires a private `SEED_ADMIN_PASSWORD`; `npm run make-admin -- <email>` adds the admin role to an existing active account. Both require an explicit URI; development loads root `.env`, while production commands use explicit environment values or the private environment file in [DEPLOYMENT.md](docs/DEPLOYMENT.md). Neither silently creates a throwaway database. Seed and CLI use the same internal promotion service, with no public admin-grant endpoint. Normal startup with an explicit URI never drops or seeds it.

## Try the zero-key account flow

Use Account → Sign up, then Open development mailbox → Verify your email → Open verification link → Verify email. The account menu shows your verified badge and My listings; a verified guest can save a private draft before receiving the host role. Log in → Forgot password sends a reset link to the same mailbox and resets all devices. The mailbox is intentionally local/test-only and unavailable in production.

## Current screens

![Desktop home](docs/screenshots/home-desktop.png)

![Guest checkout in TEST MODE](docs/screenshots/checkout-test-mode-desktop.png)

![Host calendar](docs/screenshots/host-calendar-desktop.png)

The mobile layout has bottom navigation, and the About dialog supports keyboard focus trapping, Escape and focus restoration. Config loads from the server and has a skeleton, failure state and retry.

## Configuration and documentation

Copy `.env.example` to `.env` only to override defaults. It documents provider settings; [provider setup](docs/SETUP_KEYS.md) explains configuration and fallbacks. Development/test is the zero-key path; production requires persistent MongoDB, newly generated stable secrets and working Brevo or SMTP. Render Free uses Brevo HTTPS because SMTP ports are blocked. Cloudinary enables persistent user uploads; bundled seed photos also work without it.

| Environment setting                                                    | Local default / production value                                                                                                                 |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`, `PORT`, `APP_URL`                                          | Development, port 3000, browser origin `http://localhost:5173`; production uses `production`, Render's supplied port and the exact HTTPS origin. |
| `MONGODB_URI`                                                          | Empty starts disposable MongoDB in dev/test; production requires the Atlas URI with `/ebd_bnb`.                                                  |
| `JWT_ACCESS_SECRET`                                                    | Generated ephemerally in development; generate a new stable production secret of at least 32 bytes.                                              |
| `TWO_FACTOR_ENCRYPTION_KEY`, `LOCATION_PRIVACY_SECRET`                 | Independent 32-byte base64 keys; ephemeral locally, newly generated and stable in production.                                                    |
| `BREVO_API_KEY`, `EMAIL_FROM`                                          | Empty uses the local mailbox when SMTP is also absent; Render requires a new Brevo API key and its active verified sender address.               |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`                     | Optional SMTP on other hosts; default port 587. Leave unset on Render Free; Brevo takes precedence.                                              |
| `CLOUDINARY_URL`                                                       | Empty uses local uploads in development; production uses Cloudinary or disables new uploads while preserving bundled seed photos.                |
| `GOOGLE_CLIENT_ID`                                                     | Optional Web application client ID; empty hides Google sign-in.                                                                                  |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | Complete test-mode trio or all empty for simulated payments; production uses separate new test keys and its deployed webhook secret.             |
| `GEOCODER_USER_AGENT`, `GEOCODER_URL`                                  | Optional contact-bearing identity; default endpoint `https://nominatim.openstreetmap.org/search`. Empty identity keeps manual map placement.     |
| `CURRENCY`, `SERVICE_FEE_GUEST_BPS`, `SERVICE_FEE_HOST_BPS`, `TAX_BPS` | `USD`, `1200`, `300`, `0`; effective fee settings can be changed through the admin console.                                                      |
| `LOG_LEVEL`                                                            | `info`.                                                                                                                                          |
| `SEED_ADMIN_PASSWORD`                                                  | Private laptop environment only; required for production seed, never printed or committed.                                                       |
| `MONGOMS_DISABLE_POSTINSTALL`                                          | Set `1` on Render/CI to prevent MongoDB's install-time binary download.                                                                          |
| `PIXABAY_API_KEY`                                                      | Optional historical photo-curation tool; never needed by startup or seeding.                                                                     |

- [Execution plan and verification matrix](PLANS.md)
- [Product specification](SPEC.md)
- [Exam walkthrough](docs/WALKTHROUGH.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Production/local deployment](docs/DEPLOYMENT.md)
- [Postman collection](postman/ebd-bnb.postman_collection.json)

The P0/P1 product and Phase 11 deployment tooling are implemented. Follow the [click-by-click deployment checklist](docs/DEPLOYMENT.md) for one Render Free service plus Atlas M0 in Frankfurt. Live deployment remains unverified (DEP-1 ◐) until the deployed URL passes smoke and real email delivery. [PLANS.md](PLANS.md) records gate counts and GitHub CI evidence. Database-heavy suites run sequentially; Google/Brevo/Stripe calls are mocked in automation.

`npm run check:docs` verifies relative links. After `npm run build`, `npm run verify:production` boots a disposable production server with an owned HTTP email fixture and runs smoke; `npm run prod:local` keeps that preview open for manual inspection.

### Role workspaces (through Phase 11)

- Traveling: **Explore**, **Wishlists**, **Trips**, **Inbox** and **Profile** (the account hub) for signed-in users; visitors have Explore and the Profile/login menu. Verified guests can select **Switch to hosting** and create drafts before becoming hosts.
- Hosting: **Today**, **Listings**, **Reservations**, **Calendar**, **Inbox**, **Reviews**, **Earnings** and **Insights** for hosts, live fee-aware pricing preview, and **Switch to traveling**. The mode is remembered per user; draft-only guests see Listings and Inbox.
- Admin: avatar → **Admin console** (admins only), or the demo admin's default landing page. **Dashboard**, **Users**, **Listings**, **Review queue**, **Bookings**, **Reports**, **Analytics**, **Audit log** and **Settings** provide search, moderation, safe User 360 security/recovery, session controls and audited operational changes.

Future tabs appear only when their features ship. The complete current/planned/forbidden role matrix is in [PLANS.md](PLANS.md). Run `npm run test:e2e -- e2e/roles.spec.js` for the five-role navigation/access gate; the cumulative server suite includes the API authorization table and transaction/snapshot tests. Do not run database-heavy suites simultaneously on the development laptop.

### Guest discovery (Phase 3)

Categories and infinite cards lead into a URL-based search with live filters, a desktop price-pin map and a mobile map toggle. Open a stay for all photos, a two-month availability calendar, approximate location, host summary, published reviews with category scores and a server-generated quote. Prices and availability agree across search, calendar and detail; a quote does not reserve nights. Reserve or Request to book opens checkout. Hearts save stays to private wishlists; reservation conversations work from trips and host reservations. Contact host starts a masked pre-booking inquiry in the shared Inbox.

### Hosting (Phase 4)

Any verified guest can open My listings → Create a listing, save each step, upload five photos and publish. Direct publication grants the host role and switches into hosting mode. My listings shows completeness, the shared quality score and actionable improvements; edit, preview, unlist/relist and delete are available. Host calendars support range blocks and custom prices with history preserved. The review step and per-listing calendar generate revocable secret iCal links.

Admin → Settings can require publication approval. Valid submissions appear in Review queue; reasoned rejection returns an editable draft with feedback, and approval makes it public and grants hosting access. Hosts receive approval/rejection notifications in their bell and email; calendar reservations link to their booking. Zero-key development supports local processed uploads and manual map-pin placement; production enables uploads only with Cloudinary.

## Try a reservation

As Nour, use **Explore → a listing → dates → Reserve**, review the trip and continue to the clearly labelled **TEST MODE** payment form. Only `4242 4242 4242 4242` (success), `4000 0000 0000 0002` (decline) and `4000 0000 0000 9995` (insufficient funds) are accepted. No real money moves and card inputs are not stored or logged. **Trips** shows status/history and the private guidebook for a confirmed stay; cancellation always starts with a refund preview. **Account → Payments & receipts** keeps the payment/refund records.

As Salma, open **Reservations → Pending requests**, inspect Nour’s profile/reviews and send a masked message before accepting or declining. Accepted dates are held for up to 24 hours while the guest pays. **My listings → Guest guidebook** edits Wi-Fi, the manual and local recommendations. Notification bells show the latest ten updates. Admin **Users → a user** includes paginated bookings as guest and host.

The simulated adapter is the default. A complete Stripe test-key trio selects Stripe and its Payment Element; partial configuration fails fast. The repository’s Phase 5 Stripe tests use a mocked SDK and signed test payloads, so all gates remain runnable without keys.

## Reviews and your account

Use **Trips → Past → Review this stay** as Nour and **Reviews → To write** as Salma to try double-blind feedback. Open a listing heart to save to **Wishlists**, or **Profile → Account** for personal info/avatar, login/security, notifications, receipts and privacy. Public profiles link from hosts and reviewers. Seeded listings show actual aggregate scores from 150 published reviews with supporting completed stays. Reproduce the Phase 6 mobile/desktop evidence with `node scripts/phase6-screenshots.js` after `npm run build`.

Phase 6 screenshot evidence (375 / 1280 px):

| Screen          | Mobile                                                    | Desktop                                                     |
| --------------- | --------------------------------------------------------- | ----------------------------------------------------------- |
| Listing reviews | [375 px](docs/screenshots/phase6/listing-reviews-375.png) | [1280 px](docs/screenshots/phase6/listing-reviews-1280.png) |
| Review form     | [375 px](docs/screenshots/phase6/review-form-375.png)     | [1280 px](docs/screenshots/phase6/review-form-1280.png)     |
| Wishlist        | [375 px](docs/screenshots/phase6/wishlist-375.png)        | [1280 px](docs/screenshots/phase6/wishlist-1280.png)        |
| Public profile  | [375 px](docs/screenshots/phase6/public-profile-375.png)  | [1280 px](docs/screenshots/phase6/public-profile-1280.png)  |
| Account hub     | [375 px](docs/screenshots/phase6/account-hub-375.png)     | [1280 px](docs/screenshots/phase6/account-hub-1280.png)     |

### Messaging and host tools

Open **Inbox** in traveling or hosting mode. The same conversations show a stay panel for the guest and a guest profile/reservation panel for the host. Nav, bell and tab-title counts update across tabs; reconnecting refetches missed changes. As Salma, use **Inbox → Quick replies** for saved templates and **Schedule a message** on a confirmed upcoming stay. Preview actual text before sending/scheduling, then manage cancellations under **Scheduled messages**. **Account → Notifications** controls email categories; security email remains enabled.

The seed includes realistic inquiry and booking threads, system history, a permanently masked pre-booking message, demo notifications, two quick replies and an upcoming arrival reminder. Run `node scripts/email-previews.js` for 21 responsive HTML/text email examples and 42 screenshots in [email previews](docs/screenshots/emails/manifest.json). After building, `node scripts/phase7-screenshots.js` captures the guest/host inbox, bell, preferences and quick-reply manager at 375/1280 px.

Phase 7 screenshot evidence (375 / 1280 px):

| Surface                  | Mobile                                                             | Desktop                                                              |
| ------------------------ | ------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Guest inbox              | [375 px](docs/screenshots/phase7/inbox-guest-375.png)              | [1280 px](docs/screenshots/phase7/inbox-guest-1280.png)              |
| Host inbox               | [375 px](docs/screenshots/phase7/inbox-host-375.png)               | [1280 px](docs/screenshots/phase7/inbox-host-1280.png)               |
| Notification dropdown    | [375 px](docs/screenshots/phase7/notification-dropdown-375.png)    | [1280 px](docs/screenshots/phase7/notification-dropdown-1280.png)    |
| Notification preferences | [375 px](docs/screenshots/phase7/notification-preferences-375.png) | [1280 px](docs/screenshots/phase7/notification-preferences-1280.png) |
| Quick replies            | [375 px](docs/screenshots/phase7/quick-replies-375.png)            | [1280 px](docs/screenshots/phase7/quick-replies-1280.png)            |
| Scheduled messages       | [375 px](docs/screenshots/phase7/scheduled-messages-375.png)       | [1280 px](docs/screenshots/phase7/scheduled-messages-1280.png)       |

Phase 8 adds Host Today, earnings/CSV, insights, computed Superhost badges and simulated payout preferences. Admins land on the dashboard and can inspect analytics/CSV, bookings/refunds, User 360 payment/report context and reversible report moderation. The zero-key seed includes current arrivals/departures, all report types, a resolved report and audit history. See `docs/API.md` for the reporting cohorts and reconciliation definitions; run `node scripts/phase8-screenshots.js` after `npm run build` for the seven operational screens at 375/1280 px.

Phase 8 screenshot evidence (375 / 1280 px):

| Screen          | Mobile                                                    | Desktop                                                     |
| --------------- | --------------------------------------------------------- | ----------------------------------------------------------- |
| Host Today      | [375 px](docs/screenshots/phase8/host-today-375.png)      | [1280 px](docs/screenshots/phase8/host-today-1280.png)      |
| Earnings        | [375 px](docs/screenshots/phase8/earnings-375.png)        | [1280 px](docs/screenshots/phase8/earnings-1280.png)        |
| Insights        | [375 px](docs/screenshots/phase8/insights-375.png)        | [1280 px](docs/screenshots/phase8/insights-1280.png)        |
| Admin dashboard | [375 px](docs/screenshots/phase8/admin-dashboard-375.png) | [1280 px](docs/screenshots/phase8/admin-dashboard-1280.png) |
| Analytics       | [375 px](docs/screenshots/phase8/analytics-375.png)       | [1280 px](docs/screenshots/phase8/analytics-1280.png)       |
| User 360        | [375 px](docs/screenshots/phase8/user-360-375.png)        | [1280 px](docs/screenshots/phase8/user-360-1280.png)        |
| Reports queue   | [375 px](docs/screenshots/phase8/reports-queue-375.png)   | [1280 px](docs/screenshots/phase8/reports-queue-1280.png)   |

### Advanced login and security (Phase 9)

Account → **Login & security** provides current-password changes, Google link/unlink, authenticator QR setup, one-time backup codes with copy/text download, and active-device revocation. Sensitive changes prompt for your password or linked Google identity after ten minutes; enabled 2FA is required too. Signing in with 2FA opens a separate challenge before issuing session cookies. Google-only users set a first password using the reset email. Admin User 360 shows safe factor/provider status and supports reasoned, audited lost-device recovery with all-session revocation and mandatory email. See [Google and authenticator setup](docs/SETUP_KEYS.md) for manual provider configuration.

Reproduce the five requested Phase 9 screenshot states at 375/1280 pixels with `npm run build && node scripts/phase9-screenshots.js`. Google button rendering is locally mocked for automated captures; QR, backup codes, challenges and sessions use the real isolated application API.

| Surface                     | Mobile                                                         | Desktop                                                          |
| --------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------- |
| Login with Google button    | [375 px](docs/screenshots/phase9/login-google-375.png)         | [1280 px](docs/screenshots/phase9/login-google-1280.png)         |
| Authenticator setup and QR  | [375 px](docs/screenshots/phase9/two-factor-setup-375.png)     | [1280 px](docs/screenshots/phase9/two-factor-setup-1280.png)     |
| Two-factor challenge        | [375 px](docs/screenshots/phase9/two-factor-challenge-375.png) | [1280 px](docs/screenshots/phase9/two-factor-challenge-1280.png) |
| One-time backup codes       | [375 px](docs/screenshots/phase9/backup-codes-375.png)         | [1280 px](docs/screenshots/phase9/backup-codes-1280.png)         |
| Active sessions and devices | [375 px](docs/screenshots/phase9/sessions-375.png)             | [1280 px](docs/screenshots/phase9/sessions-1280.png)             |

The [capture manifest](docs/screenshots/phase9/manifest.json) records layout measurements and the isolated environment. Visible QR/backup material belongs to the discarded capture database.
