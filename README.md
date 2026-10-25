# ebd bn'b

A short-term-rental marketplace for GIU BINF 602, written in plain JavaScript. The implementation is delivered in gated phases; **Phase 3 adds dated search, filters, maps, galleries, availability and exact server quotes** alongside the distinct traveling/hosting/admin workspaces. Browse 53 fictional stays, sign up and verify through the local mailbox, reset a password, and create/edit/delete your own drafts through Account → My listings. Phase 4 adds the nine-step hosting wizard, processed photo uploads, quality checklists, publication, calendars, iCal export and admin listing review. Phase 5 implements instant/request booking, expiring holds, simulated and Stripe test payments, cancellations/refunds, receipts, private guidebooks and request conversations. Search from the home pill; shareable `/s` URLs preserve dates, guests, filters and map bounds.

## Run locally

Use Node 24 LTS (`.nvmrc`; verified with 24.22.0) and npm 11. The engine floor is `>=24.15.0`, the minimum Node 24 release supported by the pinned jsdom dependency tree.

```sh
npm install
npm run build
npm run dev
```

Open [localhost:5173](http://localhost:5173). The API runs on port 3000; Vite proxies `/api` and `/socket.io`. No `.env` or third-party keys are needed: missing secrets are generated with warnings and a disposable MongoDB replica set starts automatically. The first run needs internet to download npm packages and MongoDB; data disappears when this database stops.

The disposable database auto-seeds 45 Egyptian and 8 Berlin listings and prints these verified demo accounts. Their passwords are bcrypt-hashed at cost 12; sign in from the Account menu.

| Account | Email             | Password      |
| ------- | ----------------- | ------------- |
| Guest   | guest@ebdbnb.test | Nile!Stay602  |
| Host    | host@ebdbnb.test  | Cedar!Home602 |
| Admin   | admin@ebdbnb.test | Atlas!Desk602 |

The demo host owns six listings, including **Nile View Apartment**, **Beach House** and **Desert Eco-Lodge**. The reviewed property photographs are bundled as WebP masters and credited in [CREDITS.md](CREDITS.md). They illustrate fictional listings, rather than the advertised addresses. Seeding and startup regenerate missing responsive derivatives locally without changing a persistent database; browsing these photos needs no external image service. Nour’s demo account has one upcoming confirmed trip, two completed stays, one cancelled booking and one pending request on Salma’s listing. One completed stay has a published review in both directions; the other remains inside its review window. Inventory, ledger records, conversations and notifications are coherent and all stay dates are relative to the injected clock. Full review-writing arrives in Phase 6.

## Commands available now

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
| `npm run smoke -- --url http://localhost:3000` | Health/config/listings contract checks                                        |
| `npm run screenshots`                          | Built production-local screenshots into `docs/screenshots`                    |
| `npm run photos:fetch`                         | One-time optional property-photo discovery and explicit visual/license review |

Before browser tests or screenshots, run `npx playwright install chromium`. Build before screenshots or production-local preview. `npm run seed` drops and reseeds the database named by `MONGODB_URI`; `npm run make-admin -- <email>` adds the admin role to an existing active account. Both require an explicit URI and load root `.env`; neither silently creates a throwaway database. Seed and CLI use the same internal promotion service, with no public admin-grant endpoint. Normal startup with an explicit URI never drops or seeds it.

## Try the zero-key account flow

Use Account → Sign up, then Open development mailbox → Verify your email → Open verification link → Verify email. The account menu shows your verified badge and My listings; a verified guest can save a private draft before receiving the host role. Log in → Forgot password sends a reset link to the same mailbox and resets all devices. The mailbox is intentionally local/test-only and unavailable in production.

## Current screens

![Desktop home](docs/screenshots/home-desktop.png)

The mobile layout has bottom navigation, and the About dialog supports keyboard focus trapping, Escape and focus restoration. Config loads from the server and has a skeleton, failure state and retry.

## Configuration and documentation

Copy `.env.example` to `.env` only to override defaults. It documents every planned provider variable; [provider setup](docs/SETUP_KEYS.md) explains which are used now and which accompany later phases. Development/test is the zero-key path; production needs a persistent MongoDB URI, stable secrets and SMTP configuration, with Cloudinary required to enable uploads.

- [Execution plan and verification matrix](PLANS.md)
- [Product specification](SPEC.md)
- [Exam walkthrough](docs/WALKTHROUGH.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Production/local deployment](docs/DEPLOYMENT.md)
- [Postman collection](postman/ebd-bnb.postman_collection.json)

No remote deployment has been performed. Phase 5 is complete: 305 server and 24 client tests, 31 cumulative browser journeys (including all role checks), 181 Postman requests/246 assertions, lint/format/build and production-local smoke/captures pass. See [PLANS.md](PLANS.md) for the complete verification and remaining phases.

### Role workspaces (Phase 2b)

- Traveling: Explore and Profile/account menu. Verified guests can select **Switch to hosting** and create drafts before becoming hosts.
- Hosting: its own workspace, **Listings**, live fee-aware pricing preview, and **Switch to traveling**. The mode is remembered per user.
- Admin: avatar → **Admin console** (admins only), or the demo admin's default landing page. **Users**, **Listings**, **Audit log**, **Settings** are working destinations with search, moderation, session controls and audited fees/banner changes.

Future tabs appear only when their features ship. The complete current/planned/forbidden role matrix is in [PLANS.md](PLANS.md). Run `npm run test:e2e -- e2e/roles.spec.js` for the five-role navigation/access gate; the cumulative server suite includes the API authorization table and transaction/snapshot tests. Do not run database-heavy suites simultaneously on the development laptop.

### Guest discovery (Phase 3)

Categories and infinite cards lead into a URL-based search with live filters, a desktop price-pin map and a mobile map toggle. Open a stay for all photos, a two-month availability calendar, approximate location, host summary and a server-generated quote. Prices and availability agree across search, calendar and detail; a quote does not reserve nights. Reserve or Request to book opens checkout. Wishlists, full listing reviews and contact-before-booking remain in their owning later phases; reservation conversations work from trips and host reservations.

### Hosting (Phase 4)

Any verified guest can open My listings → Create a listing, save each step, upload five photos and publish. Direct publication grants the host role and switches into hosting mode. My listings shows completeness, the shared quality score and actionable improvements; edit, preview, unlist/relist and delete are available. Host calendars support range blocks and custom prices with history preserved. The review step and per-listing calendar generate revocable secret iCal links.

Admin → Settings can require publication approval. Valid submissions appear in Review queue; reasoned rejection returns an editable draft with feedback, and approval makes it public and grants hosting access. Notifications and reservation links remain assigned to later phases. Zero-key development supports local processed uploads and manual map-pin placement; production enables uploads only with Cloudinary.

## Try a reservation

As Nour, use **Explore → a listing → dates → Reserve**, review the trip and continue to the clearly labelled **TEST MODE** payment form. Only `4242 4242 4242 4242` (success), `4000 0000 0000 0002` (decline) and `4000 0000 0000 9995` (insufficient funds) are accepted. No real money moves and card inputs are not stored or logged. **Trips** shows status/history and the private guidebook for a confirmed stay; cancellation always starts with a refund preview. **Account → Payments & receipts** keeps the payment/refund records.

As Salma, open **Reservations → Pending requests**, inspect Nour’s profile/reviews and send a masked message before accepting or declining. Accepted dates are held for up to 24 hours while the guest pays. **My listings → Guest guidebook** edits Wi-Fi, the manual and local recommendations. Notification bells show the latest ten updates. Admin **Users → a user** includes paginated bookings as guest and host.

The simulated adapter is the default. A complete Stripe test-key trio selects Stripe and its Payment Element; partial configuration fails fast. The repository’s Phase 5 Stripe tests use a mocked SDK and signed test payloads, so all gates remain runnable without keys.
