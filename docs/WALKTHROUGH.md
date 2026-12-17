# Walkthrough — explain the code, not just the screen

This document explains the implemented P0/P1 product through Phase 11, with real paths, request flows, course mappings and verification evidence. Phase headings identify when a capability was introduced; all described capabilities are now implemented unless explicitly marked P2.

The seed review moves catalogue copy into `backend/seed/catalogue.js`: 53 named properties have explicit location-appropriate prices and property types, with descriptions, capacities and amenities derived from those curated entries. `fixtures.js` retains deterministic IDs, geographic distribution and the three original lab listings. `Amenities.jsx` renders labels and decorative icons, while `format.js` handles singular/plural counts. The gallery uses four columns with a two-column cover to fill its five-photo mosaic; one detail-page caption identifies the demo listing. `backend/seed/photos.js` assigns reviewed photographs by property type and cover suitability. The shared sharp processor creates 400/800/1600 maximum-width WebP variants, removes metadata, and reports actual widths for responsive `srcset`. Content-addressed local storage makes repeat seeds deterministic; startup rebuilds missing bundled derivatives without reseeding persistent data; only reviewed masters are tracked in Git. Acquisition licenses and review evidence are in CREDITS and the asset manifest; verification is recorded in PLANS.

## L1.7 npm, L2.7 local installs, L2.8 package.json and lockfile

The root `package.json` declares three npm workspaces: `backend`, `frontend` and `shared`. `npm install` resolves approved dependencies once into the lockfile, while `npm ci` reproduces that lock in CI; local npm scripts find project tools without global installations.

`scripts/e2e.js` runs each browser spec with a fresh Playwright webServer lifecycle and disposable seeded database, then merges the native reports. This isolates demo-account mutations and IP rate-limit windows across independent specs without disabling the application's real security limits or changing journey assertions; `npm run test:e2e -- e2e/roles.spec.js` selects one spec.

Each workspace is an ES module package (`type: module`) using plain JavaScript. `@ebd/shared` resolves to `shared/src/index.js`; client and server import the same contracts instead of copying validation rules.

The root engine floor is Node 24.15.0, matching the actual Node 24 minimum of the pinned jsdom dependency tree; `.nvmrc` and CI use Node 24. ESLint 9 is pinned because the approved React plugin's peer range does not yet include ESLint 10; the approved coverage adapter matches Vitest exactly.

## L1.8 MERN and L2.6 the HTTP module

MongoDB is the database, Express handles HTTP, React renders the browser UI and Node executes the server. `backend/server.js` explicitly creates an HTTP server around the Express app, providing the attachment point for authenticated Socket.IO.

`backend/db.js` connects Mongoose to the supplied URI or starts a disposable replica set in development/test. A replica set enables multi-document transactions; a newly created disposable database is seeded before startup is declared ready, and the warning prints the demo accounts. An explicit URI is never auto-seeded.

For a disposable database, automatic index creation is disabled before the seed drops the database; the seed explicitly creates every schema index afterward. Historical listing summaries are computed concurrently because each updates a different listing, removing serial database waits while preserving the fixtures and startup test limits.

## L3.2 app.js and L2.2 MVC boundaries

`backend/app.js` assembles middleware/routes without opening a port, letting Supertest exercise real Express request handling. Startup verifies the production email provider and reserves the HTTP port before seeding. Requests receive 503 during initialization. Express and sockets start serving once the database and bundled photos are ready. An occupied port fails immediately.

For `GET /api/config`, the request crosses request logging, Helmet, cookies, JSON handling and the platform router. `validate()` checks the empty query schema, `platformController.config` calls one service, and `platformService.getPublicConfig` constructs an allowlisted response validated by shared zod.

The route only maps method/path/middleware/controller, the controller picks status/response, and the service owns data/business decisions. Phase 1 adds Mongoose models accessed only through services, extending the course's routes → controllers → model layering rather than hiding it.

## L3.5 dev dependencies and scripts

Vitest, Supertest, mongodb-memory-server and Newman support tests/development; they are not public endpoints. `scripts/local-server.js` owns an isolated child server and disposable database for test/preview commands, kills only its own child and releases its database in cleanup.

`npm start` sets production mode before importing startup; it requires production configuration. `npm run prod:local` supplies a disposable MongoDB URI and generated dummy secrets to that same startup path, so production never silently chooses an in-memory database.

## Configuration and public contracts

`backend/config/env.js` parses configuration once and reports invalid field names without echoing values. The course launch reads backend/.env. With only the two course settings it derives stable development encryption and location keys from JWT_SECRET and announces missing-provider fallbacks. A zero-key disposable development run generates ephemeral keys; production rejects missing database, stable secrets, public origin or Resend/Brevo/SMTP configuration, while partial Stripe settings fail in every mode.

`backend/services/platformService.js` exposes only currency, fees, feature eligibility and public provider identifiers. Provider flags describe configuration and do not enable unfinished UI routes; uploads are implemented in Phase 4 and auth in Phase 2.

## Middleware and security

`backend/middleware/originCheck.js` compares the Origin or Referer to `APP_URL` on writes that use the browser’s session cookie. Cross-site request forgery is possible because a browser can send a cookie automatically. An explicit Bearer credential must be supplied by the caller. Refresh consumes a cookie and always checks its origin. The webhook verifies its signature against the raw body.

`validate.js` stores parsed data in `req.validated`; it never assigns to Express 5's read-only `req.query`. Shared strict schemas reject unknown/operator-shaped inputs, and Mongoose sanitizeFilter is enabled as a separate defense.

`errorHandler.js` normalizes expected errors and masks unexpected failures. Request logs serialize only request ID, method and path without query/body/cookies; error logs record type/code rather than potentially secret-bearing messages or stacks.

Helmet applies a resource-specific CSP and other response headers. Production API misses stay JSON 404s and missing asset files stay 404s; the named `/{*splat}` fallback serves the app only for browser routes.

## Clock and shutdown

`backend/utils/clock.js` returns a defensive Date copy and supports a test-controlled reader. Business services/jobs use it for expiry decisions; process uptime remains a diagnostic duration rather than a business clock.

Startup installs SIGINT/SIGTERM handlers that stop accepting HTTP traffic, close idle connections, disconnect MongoDB and stop its owned in-memory server. A bounded shutdown deadline prevents abandoned test/watch processes from hanging indefinitely.

## Client flow and accessible primitives

`frontend/src/services/apiClient.js` is the sole HTTP gateway and normalizes transport/API errors, JSON and no-content responses. The config service validates the response; a Query hook caches it and ConfigContext exposes skeleton, retryable failure and success states without baking provider values into the build.

`frontend/src/router.jsx` uses React Router's data-router API and lazy page imports. The shell renders Explore, the About dialog and an account menu with working authentication, draft listing and local mailbox destinations.

`Dialog.jsx` uses the native dialog top layer, keyboard Tab wrapping, Escape cancellation and trigger-focus restoration. Unit tests model dialog state in jsdom, while Playwright verifies actual browser focus behavior and axe audits the rendered result.

Input associates its label/help/error with its control; Button preserves disabled and keyboard behavior. Motion respects reduced-motion preferences and the mobile layout keeps visible navigation above the device safe area.

## Testing evidence

- `backend/test/unit/env.test.js`: required production settings, ephemeral secrets, invalid values, partial Stripe and no secret disclosure.
- `backend/test/unit/clock.test.js`: deterministic time travel and defensive copies.
- `backend/test/unit/schemas.test.js`: pagination/operator injection and ID syntax.
- `backend/test/integration/platform.test.js`: real replica-set readiness, safe config, origins, malformed bodies, logs, security headers and production routing.
- `backend/test/integration/startup.test.js`: real HTTP startup, idempotent shutdown, port-conflict cleanup and credential-safe startup failures.
- `frontend/src/components/ui/primitives.test.jsx`: keyboard controls, labels and dialog focus.
- `frontend/src/context/ConfigContext.test.jsx`: loading and recoverable failure.
- `frontend/src/services/apiClient.test.js`: JSON/no-content/API/network responses.
- `e2e/foundation.spec.js`: real browser navigation, focus, mobile layout, retry and axe.
- `postman/ebd-bnb.postman_collection.json`: HTTP status and platform contract assertions.

The final section provides 30 examiner questions with model answers and direct source links.

## Official references used for Phase 0

- [Express 5 migration guide](https://expressjs.com/en/guide/migrating-5/): named wildcards, query getter and rejected async handlers.
- [Vite guide](https://vite.dev/guide/): development server and production builds.
- [Tailwind Vite installation](https://tailwindcss.com/docs/installation/using-vite): the Tailwind 4 Vite plugin.

## Phase 1: L1.1 CRUD/stack, L2.1 SPA/JSON and L2.2 MVC

A browser catalogue request goes through `frontend/src/services/listingService.js` and `hooks/useListings.js` to Express. The JSON response is cached by TanStack Query, and React updates cards without reloading the whole document; only the read part of CRUD ships here, with authenticated writes in Phase 2.

`backend/routes/listingRoutes.js` maps GET paths through shared validation to `controllers/listingController.js`. The controller calls `services/listingService.js`, which alone queries `models/Listing.js` and `models/User.js`; routes and controllers never read MongoDB directly.

## L2.4 REST, L2.5 routers/controllers, L3.6 routing/params and L3.7 Postman

`GET /api/listings` returns a paginated collection, while `GET /api/listings/:id` returns one resource. Zod parses query and path parameters into `req.validated`, and a malformed ObjectId becomes 400 INVALID_ID before Mongoose receives it; a valid missing ID becomes 404 LISTING_NOT_FOUND.

Run `npm run test:postman` to boot a fresh disposable server and exercise both Platform and Listings folders. Status-code assertions are paired with JSON-shape, privacy, filter and cents assertions; the collection can also be imported into Postman with the local environment.

## Labs 1–4 and Lab → project evolution

The course's JavaScript/npm and HTTP foundations remain visible in the workspace scripts and request/controller boundary. Lab 3's listing array becomes a MongoDB collection through a Mongoose schema; Lab 4's plural REST resource and top-level `pricePerNight` survive, and Phase 2 adds protected create/update/delete.

The old `Number(req.params.id)` conversion becomes shared ObjectId validation, so `abc` now returns 400 rather than the lab's 404, as Lab 3 anticipated. Prices move from informal numeric amounts to integer cents: a stored 4500 is formatted as USD 45.00 in `frontend/src/lib/format.js`, while calculations never use formatted strings.

## Mongoose primer and privacy

Mongoose schemas define stored fields and database indexes; MongoDB's unique `(listingId, date)` index in `ReservedNight.js` prevents two inventory rows for the same night. `PriceOverride.js` uses the same unique key for nightly prices, and its expiry-independent dates are validated through the shared date schema; reserved-night expiry is an ordinary index, never a TTL that could bypass later booking transitions.

The listing service uses lean reads, positive projections and an allowlisted DTO, exposing neighbourhood/city and offset coordinates but no exact address or check-in instructions. `User.js` additionally uses select:false and an allowlisted toJSON transform for defense in depth; a public listing never embeds a user document.

`utils/publicLocation.js` converts an ID/secret-derived distance and bearing into a spherical offset of 150–400 metres. This prerequisite ships with seeded public reads; preserving LOCATION_PRIVACY_SECRET keeps offsets stable, while full authenticated location access and maps remain Phase 3/5 work.

## Shared dates and pricing

`shared/src/dates.js` validates date-only strings, generates checkout-exclusive nights and detects Friday/Saturday using UTC, with server re-exports in `backend/utils/dates.js`. Local check-in conversion uses IANA timezone offsets on both sides of DST changes, rejects nonexistent local times and chooses the earlier instant for ambiguous repeated times; table-driven tests cover Berlin and Cairo.

`shared/src/pricing.js` picks an override before weekend/base rates, sums accommodation, then determines the applicable length discount (configured monthly at ≥28 nights, otherwise weekly at ≥7). It compares that percentage with eligible early-bird and last-minute offers and applies one discount. Each fee/tax line rounds once in cents; guest tax includes the guest fee, while the host fee applies only to discounted accommodation plus cleaning, and the result includes the per-night list and all line items.

## Seed lifecycle and admin CLI

`backend/seed/fixtures.js` uses Faker seed 602, fixed IDs, realistic city coordinates and the injected clock. `backend/services/seedService.js` hashes passwords at bcrypt cost 12, creates indexes and inserts 45 base users, 53 listings and coherent booking/review/ledger/message/report fixtures. Development/test adds the deliberately public secure demo; persistent seeding excludes it, gives sample guest and host accounts random passwords and requires a private `SEED_ADMIN_PASSWORD`. The seed preserves unrelated database collections. Exact ID/email checks refuse a destructive reset when a non-seed user exists, unless the operator explicitly supplies `--force`.

`npm run seed` explicitly targets MONGODB_URI, while memory startup automatically invokes the same service only for the fresh database it owns. `npm run make-admin -- <email>` and seed both call `services/adminService.js` for an idempotent active-account promotion; no HTTP route can grant admin.

Photos are reviewed, locally bundled property photographs illustrating fictional listings. The footer links to provider/author/source/license credits; runtime startup regenerates local derivatives without calling image providers. Explicit production seeding uploads to Cloudinary when configured; otherwise the bundled derivatives remain reachable under `/uploads/`. Phase 6 computes catalogue ratings from the 150 published review fixtures and their legitimate completed stays; listings with no published guest reviews show New.

## Phase 1 evidence

- `backend/test/unit/pricing.test.js`: override precedence, zero rates/fees, 7/28-night thresholds, discount and fee rounding, invalid money.
- `backend/test/unit/dates.test.js`: leap years, checkout exclusion, back-to-back dates, Fri/Sat, Berlin/Cairo DST and invalid wall times.
- `backend/test/unit/publicLocation.test.js`: stable secret-derived distance bounds.
- `backend/test/integration/listings.test.js`: seeded counts/credentials, repeatability, reads, validation/privacy, visibility, indexes, admin promotion, CLI and empty data.
- `e2e/listings.spec.js`: catalogue → filters/pages → detail, recovery/empty/mobile states, photo failure fallback and detail axe audit.

[Faker's official usage guide](https://fakerjs.dev/guide/usage) documents ESM imports and seeded reproducibility; the seed pins the version because generated content can change between releases.

## Phase 2: L3.4 HTTP headers, JWTs, cookies and bcrypt

`authRoutes.js` selects rate limits, shared schemas and authentication middleware. The controller returns only the allowlisted user and access JWT for successful sign-in. The 2FA challenge branch issues its own single-use challenge before creating a login session.

The access JWT contains the user ID, session family, issue time and expiry. The API signs it with `JWT_SECRET`. A client sends `Authorization: Bearer <token>`. The React app uses the HttpOnly access cookie and rotating refresh cookie and does not persist the JSON token. Both transports call the same indexed session lookup, so logout, suspension and revocation take effect on the next authenticated operation.

Bcrypt is intentionally expensive and one-way; cost 12 slows password guessing without storing a reversible password. `shared/src/authSchemas.js` enforces length, the 72-byte bcrypt boundary, email-local-part exclusion and the pinned, licensed common-password list on both client and server; the signup strength meter uses the same rules.

The earlier product returned 202 and an identical message for every signup to hide whether an address existed. BINF 503 requires a new registration to return 201 and a token (PDF p. 6). The account, verification record and new session are written together. Duplicate signup still returns 202, sends its owner a notice, and grants no session. The different statuses reveal whether the address was newly registered. The browser directs both signups to the inbox. A new account can immediately use its Bearer token or log in before verification. The existing product gates still require email verification for booking, publishing and messaging. Verification consumes the hashed 24-hour token and signs the user in. Password reset consumes a 30-minute token and revokes outstanding sessions.

On a cookie-authenticated write, the browser supplies credentials automatically. The Origin check ties that write to the configured app. An API client must explicitly attach its Bearer token. The API verifies that token and the same stored session before it authorizes the operation. An unverified new member can complete all PDF checker operations. Booking, publication and other verified-only product actions retain their operation-specific gates.

## Sessions, revocation and cross-tab refresh

Each device has a stable family identifier; refresh marks the current token record rotated and inserts its replacement within a transaction, retaining the original authenticatedAt. Presenting a rotated token revokes every active record in that family and sends a security email, while every authenticated request uses one indexed active-family lookup and then checks the user's current status, with no session cache.

`frontend/src/services/apiClient.js` shares a single refresh promise among concurrent failures and takes a Web Lock across tabs. Inside the lock it first probes `/auth/me` to see whether another tab already refreshed, then rotates only if needed; browsers without Web Locks use the same per-tab single-flight/probe logic.

The client also recovers a missing access cookie after its browser Max-Age expires, using the refresh cookie when present. It retries the original request at most once, never refreshes credential-entrypoint failures or revoked sessions, and preserves typed errors and retryAfter countdowns.

## Email adapter and zero-key journeys

`backend/providers/email/index.js` prefers Resend HTTPS when `RESEND_API_KEY` is present, then Brevo HTTPS, then Nodemailer SMTP with TLS, or delegates local persistence to `services/emailService.js`, the only layer accessing `models/DevEmail.js`. With a verified Resend sender domain, startup checks that domain's sending capability. For a no-domain demo, `EMAIL_FROM=onboarding@resend.dev` requires `RESEND_TEST_RECIPIENT`; delivery is hard-limited to that Resend account email and other recipients are rejected before the provider call. One responsive HTML template escapes text and supplies a plain-text alternative; provider failures emit only a redacted error code, so signup/reset cannot disclose account existence through delivery errors.

The dev mailbox is mounted only outside production and the UI labels its all-account visibility explicitly. HTML renders in a sandbox with no script or same-origin capability, with explicit safe action links, so a student can complete signup/verification and reset without any external keys.

## Full Lab 4 CRUD and draft ownership

`listingWriteService.js` supplies create/update/delete and private own-list reads for verified guests; public Phase 1 list/detail DTOs remain restricted. Shared partial schemas discard explicitly protected fields, strictly validate the rest and merge nested allowlisted changes without replacing siblings or allowing a suspension override.

A draft is usable before a guest becomes a host, through Account → My listings → Create/Edit/Delete. The wizard, photo upload and publication extend the same ownership path. Screens display loading, empty, error, confirmation and retry states.

`models/Booking.js` defines the complete booking record, money/policy/booked-location/time snapshots and required indexes. Deletion guards read fixture-backed requests, holds and confirmed stays using the overridable clock, soft-delete listings with history and leave existing booking snapshots unchanged when listing fields change. Snapshot children and array elements set both Mongoose's query-casting immutable option and document-setter flag. Booked location uses a fresh schema from the shared point definition, avoiding a cloned positional-path cache while leaving listing coordinates editable. Regression tests cover titles, totals, policy, nightly prices, photos, address and coordinates.

## Authentication UI and guards

`AuthContext.jsx` holds the Query-backed safe user, accepts signed-in users and clears account-scoped cached data when identity changes. The lazy auth forms use react-hook-form plus shared zod, remount when their route changes to avoid retaining fields from another strict form, show lockout/resend countdowns and return to a validated local destination after login.

`RequireAuth`, `RequireVerified` and `RequireRole` cover missing sessions, unverified emails and role membership, with waiting/error states. Server guards remain authoritative; the client guards only make navigation understandable, and `listingWriteService.js` separately enforces ownership.

## Phase 2 evidence and references

- `backend/test/integration/auth.test.js`: 201 signup and duplicate owner notice, bcrypt, lockout/IP limits, origin checks, safe DTOs, session/query indexes, immediate revocation, concurrent refresh/verification, clock expiry, resend, reset-all-sessions, role guards, SMTP and production mailbox/cookies.
- `backend/test/integration/listingWrites.test.js`: create/edit/delete status cases, allowlists, ownership, prices, active/history guards and immutable booking snapshots.
- `frontend/src/services/apiClient.test.js`: three concurrent 401s → one refresh, independent module instances under Web Locks, no retry loops, normalized errors and aborts.
- `frontend/src/components/auth/Guards.test.jsx`: loading/error/auth/verification/role branches and local redirect validation.
- `e2e/auth.spec.js`: J1, J8, independent draft CRUD, unverified resend/guards/logout, mobile and axe.
- Postman Auth and listing writes folder: fresh-user Bearer read, logout and revoked token, real cookie jar, complete signup/reset flows and HTTP status assertions, cumulative with Platform/Listings.
- [Nodemailer SMTP documentation](https://nodemailer.com/smtp) and [password-list provenance/license](../shared/src/data/README.md).

## Phase 2b — distinct role workspaces and administrative controls

Start with zero keys (`npm run dev`). Log in as the demo guest and use **Switch to hosting** to manage private drafts; verified guests do not need a host grant to onboard. The host demo opens its green hosting workspace with **Listings** and a pricing preview in the editor. **Switch to traveling** saves a per-user preference. Traveling has Explore and the Profile account-menu action; other role destinations join navigation only when implemented.

Log in as the demo admin: the separate blue console opens **Users**. Search by name/email and filter role/status; click a user for safe profile/roles, active sessions, their listings and private notes. Try a reasoned suspension, reactivation, device/all-device sign-out or password-reset email. The local mailbox receives the normal single-use reset link. Another signed-in browser immediately loses access when its session is revoked, and a suspended user cannot log in.

Use **Listings** to suspend/restore a property. Its public detail/list visibility changes immediately; restore respects its previous publication status and the owner's status. The host receives email. **Audit log** shows who changed what, why, and before/after metadata. **Settings** changes guest/host fees, tax and the announcement; an open draft preview refreshes within 15 seconds and calculates new values with the shared pricing engine. Previously booked snapshots stay unchanged (integration fixture proof).

Course mapping: L3 REST controllers choose HTTP status and delegate to services; shared zod schemas validate all inputs, including filter/query and reason bodies. L4 model relationships connect User to Session/AdminNote and AuditLog actor/target. MongoDB transactions commit each admin mutation with its audit record; a test injects an audit write failure to prove rollback. Indexed session-family lookups make authorization depend on current database state, not a stale JWT role claim. `adminRoutes.js` supplies the authorization table; `e2e/roles.spec.js` exercises five identities, exact navigation and frontend/API boundaries. Existing CRUD/ownership/immutable-snapshot tests remain in place.

Role upgrade requirements and future host/admin capabilities are recorded in SPEC.md with the pre-code audit and living role matrix in PLANS.md. Booking-dependent admin work, approval review, host dashboards, messaging and payout tooling remain in their approved later phases.

## Phase 3: finding and pricing a stay

`SearchPill` submits destination, unrestricted date inputs and guest counts into `/s` query parameters. `ListingBrowser`, `Filters` and `lib/search.js` read/write that URL, so reloads, links and browser history reproduce the same search. TanStack Query handles loading/retry and infinite pages; an IntersectionObserver requests the next page, with a keyboard-accessible Load more button as a fallback. This applies L1.5 DOM events, L2.3 components/services/router and L3.3 asynchronous requests: components use hooks, hooks call services, and the API client owns HTTP.

The shared strict search schemas parse query strings once, including explicit true/false booleans. `listingService` queries public listings and indexed public coordinates, batches reserved nights and price overrides, then filters/sorts by the exact requested stay before pagination. `availabilityService` supplies the same eligibility rules to search, calendar and quotes: `[checkIn,checkOut)` permits back-to-back stays; expired holds do not block; local today and clamped calendar-month booking windows respect the listing timezone. A quote is a read, not a reservation; Phase 5 will acquire inventory atomically.

`QuoteWidget` renders the server's full line-item response rather than recomputing a competing total. `calculatePrice` remains the single calculation used by the server and hosting preview. A dated search filters and sorts on discounted accommodation per night, while cards display the all-in total; fees and taxes come from current platform settings. Invalid trip rules produce typed errors with useful messages.

`ListingMap` lazy-loads Leaflet and shows only offset coordinates, price pins, accessible popups and card-hover highlighting. Search-as-move sends the visible bbox back to the server; mobile has an explicit list/map toggle. Detail uses a circle rather than an exact marker, a full-screen gallery, a two-month availability calendar and a sticky quote widget. Tile failure leaves a visible message and usable listing content; OpenStreetMap attribution remains visible. Review/profile/save/reserve/contact controls arrive with their owning phases and are not placeholders here.

`ListingView` has a unique (listingId,date,visitorHash) index and a three-day TTL. `listingViewService` HMACs a first-party anonymous cookie with the privacy secret and transactionally inserts the dedup record plus increments `ListingStatsDaily` only for a new daily visitor. Daily aggregates have no TTL; raw visitor identifiers never enter MongoDB or public responses. This direct transaction is small enough to explain without an event bus or availability snapshots.

Verification: `search.test.js` integration covers overlapping/expired/back-to-back nights, every quote error, capacity/pets, public bbox index use, full shared pricing, filters/sorts, suggestions, private field exclusions, concurrent view deduplication and 50 sequential searches with p95 ≤300 ms. Client tests round-trip URLs and render a deliberately irregular server quote; E2E J2 follows normal search/filter/detail/quote navigation and checks accessibility.

### Phase 4 — from verified guest to host

The nine-step wizard saves shared-schema draft fields and resumes through `/hosting/listings/:id/edit/:step`. The final publication response includes the refreshed self-user DTO; AuthContext adopts it immediately so a verified guest gains host navigation and hosting mode without signing out. With approval enabled, the submitted listing stays private; the admin queue can return feedback or approve it. Approval, role changes and audit entries commit together. Editing pending content withdraws the submission, preventing approval of a silently changed draft.

**L3.8 multipart body parsing:** photo bodies are multipart, not JSON. `middleware/upload.js` uses multer to bound a single file to 8 MiB. `photoService` passes its bytes to the exact `providers/storage/images.js` processor used for seed photographs: actual decode, size/pixel/format validation, auto-orientation, WebP variants, and EXIF/GPS removal. Storage adapters only persist these processed buffers. The local adapter supports zero-key development; Cloudinary stores the same variants; production without Cloudinary exposes a clear disabled-upload state. Seed keys are shared and cannot be deleted by a listing edit.

Shared `hosting.js` computes both the publication checklist and quality recommendations. Quality weights: ≥8 photos **20**, first photo as cover **10**, description ≥300 characters **25**, ≥10 distinct amenities **15**, explicit pets/smoking/events rules **15**, positive nightly price **15**. Total **100**. The publish minimum remains five photos. Cards and wizard call this same scoring function.

Calendar range mutations operate on date-only `[start,end)` nights in a transaction and reject past or booked/live-held dates. Availability reads, quotes and search consume the same reserved-night/override collections. The calendar shows booked first names only to the owner/admin. Reservation links belong to Phase 5. Deletion retains historical reserved nights. iCal uses stable listing/date UIDs and exclusive all-day ends; only a SHA-256 token hash is stored and query strings are omitted from logs. No guest name, address or instructions enter the feed.

Geocoding runs only after Find on map: one server queue, normalized query cache and contact User-Agent. Uncached calls wait at least one second after the previous attempt finishes. A monotonic deadline keeps that spacing even when a timer wakes early. Manual coordinates and a draggable/clickable pin work with no provider configuration. The configurable endpoint and restrictions follow the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/): no autocomplete, at most one request per second, attribution and caching.

## Phase 5 — from a reservation to a receipt

Sign in as Nour, open **Trips**, and inspect the seeded upcoming stay, two completed stays, cancelled stay and pending request. The completed stays have retained inventory and paid-out earnings; one has a legitimate published pair of reviews and the other is inside the review window. All dates derive from the injected clock. Salma's **Reservations → Pending requests** opens the guest profile, verification, published host-review summary and a working **Message guest** conversation before deciding. **My listings → Guest guidebook** edits private operational instructions that appear only on a currently confirmed verified guest's trip.

On a listing select dates and **Reserve**, review/edit the trip, then **Continue to payment**. The prominently labelled TEST MODE form documents three accepted card numbers; a decline keeps the hold so the guest can retry. Stripe mode uses the Payment Element with the runtime public key, and only a signed, validated webhook confirms a reservation. The browser waits for a booking update or polling response. **Cancel reservation** first displays a server refund preview; a changed policy tier requires an explicit second confirmation. **View receipt** includes payments/refunds, immutable currency and prices, and a print stylesheet.

**L4 relationships and unique indexes:** ReservedNight has a unique `(listingId,date)` index, so overlapping writers cannot both own the same night. An attemptId limits standalone partial-insert rollback to that attempt's records; normal Mongo replica-set transactions commit the booking state, nights, notifications, messages and ledger together. Five rounds of ten concurrent instant requests yield exactly one winner each. Competing accepts and calendar blocks use the same listing/inventory serialization.

**State machines and asynchronous jobs:** legal transitions are explicit, not arbitrary status assignment. Requests are unheld; instant/accepted payment states have different deadlines, both capped by scheduled check-in. Reads reconcile expiry and completion with the same guarded transitions as jobs, so sleeping free hosting cannot leave stale holds. A late success may recover only an expired payment hold with eligible inventory; otherwise a stable-key refund preserves the terminal state. Hold cleanup never removes inventory already converted to a confirmed booking.

**L3.8 parsing and webhook trust:** raw webhook bytes are mounted before JSON parsing and origin checks, and Stripe's SDK validates the signature. The service then compares bookingId, provider payment identity, amount and currency. The unique processed-event marker is written last in the same transaction as its effects; interrupted work leaves no marker and can retry with the same provider idempotency keys. External delivery is best-effort after commit with redacted logs, without an outbox or general event bus.

**Time and money:** date-only nights are UTC-string arithmetic; listing-local check-in/checkout become booked UTC instants. Refund tiers use elapsed hours (24/120/168/336), tested at every boundary ±1 minute across Berlin and Cairo DST. Refund accommodation uses the discounted line, tax follows refunded taxable lines, and the host fee is recalculated on retained revenue. The difference in host payout becomes an adjustment, including after payout. Earning availability at +24h and payout at +72h are separate from completion/review eligibility.

**L2 client state and L3 authorization:** the client services own HTTP and attach narrowly scoped idempotency headers. Query hooks supply loading/error/empty states, current deadlines and refetch on socket reconnect/window focus. Cookie-authenticated user/session rooms disconnect on logout, reset, suspension or force sign-out. Private guidebooks never enter public DTOs, and are withheld from former/cancelled/unverified guests. Report context and message participants are rechecked on the server; pre-confirmation contact masking occurs before persistence. Phase 6 adds review writing below; full inbox, reporting dashboards and payout charts remain in their owning later phases.

## UI consistency contract — 2026-10-26

The existing marketplace, hosting and admin journeys share `frontend/src/components/layout/Layout.jsx`: one PageContainer owns width and gutters, PageHeader owns the h1 and browser title, and Section/Stack/Inline/Toolbar/FormRow supply named spacing and responsive behavior. `docs/UI_GUIDELINES.md` is the design contract. Shared Card, Badge, Button, Input, Select and Dialog styles use the same type scale and 4 px spacing tokens; mobile controls, including checkboxes and map controls, have 44 px minimum targets.

All three role shells render `Shell.jsx` from `nav-config.js`. The logo, primary links and utilities retain the same positions; utilities follow mode switch, notifications, inbox, avatar order. Phase 7 adds the shared Inbox destination for signed-in users. Below 1024 px every shell uses the same bottom-tab behavior. The role filters and route/API guards retain the existing permissions; tests still exercise the five identities and every restricted destination.

`lib/format.js` centralizes integer-minor-unit currency, UTC stay/timestamp dates and grouped counts with correct plurals. Empty-state descriptions now render consistently, loading and failure screens retain a page title, and dialogs preserve their keyboard and confirmation behavior. `/photo-credits` presents the already-bundled attribution in the normal shell; non-HTML clients retain the plain-text resource.

`npm run lint:ui`, included in lint, rejects arbitrary/off-scale spacing. Unit tests lock the layout/nav/formatter contract. `e2e/ui-contract.spec.js` checks one container, one h1, a meaningful tab title, document width and every mobile target across the built route matrix. `e2e/ui-states.spec.js` checks loading, empty, error/retry, confirmation, dialogs and below-fold controls. The reproducible screenshot inventory and before/after evidence are under `docs/screenshots/ui-audit/`, with review findings and dispositions in PLANS.md. These checks apply the course's reusable-component, responsive-design, accessibility and UI-testing principles without adding marketplace features.

## Phase 6 — feedback and a personal account

Sign in as Nour, open **Trips → Past → Nile View Apartment → Review this stay**, choose the seven scores and submit a comment. The receipt explains when feedback becomes visible. Sign in separately as Salma, open **Reviews → To write → Review guest**, and submit an overall score/comment; neither side sees the other's pending text. Both now appear publicly, and Salma can post one response from **Reviews → Received**. A single submission instead publishes at checkout +14 days. Listing and public-profile sections provide preview cards, a paginated **Show all** dialog and review reporting.

The MVC path is review route metadata → thin controller → `reviewService` → models. Strict shared Zod schemas define directional scores and comments once for server and form. A transaction writes the booking revision before checking duplicates and eligibility, preventing concurrent submissions or the publication job from racing. Publication, all six category averages/overall/count, and durable notifications commit together; email and sockets run afterward. `reconcileReviewWindows` runs hourly and on relevant reads, preserving correctness when a sleeping deployment misses a scheduled job. `reviews.test.js` travels to the exact boundary, races both directions/duplicates/responses, injects transaction/delivery failures and verifies private-content exclusions.

Use any listing heart to select a private wishlist or create one. **Wishlists** opens the list grid; a list contains saved cards, an approximate-location map, remove controls, rename and delete confirmations. The TanStack Query mutation snapshots and updates shared cached membership immediately, restores it after a failed request, then refetches canonical server data. The browser test holds a failed request open to verify both the optimistic change and rollback. Services authorize ownership even for admins; unavailable listings remain removable without exposing their private details.

**Profile → Account** links to Personal info, Login & security, Notifications, Payments & receipts and Privacy. Personal info edits the shared validated fields and uploads a real image through the storage adapter: decoded, metadata stripped, square-cropped and resized to 400 px. Public profiles show initials derived from user ID if no image exists, joined year, verification/Superhost badges, bio/languages, received reviews and active host listings. The public DTO explicitly excludes email, credentials, roles and storage identifiers. Login & security uses the existing single-use reset email and session logout; privacy explains actual visibility rules. Notification preferences and advanced security remain in their approved later phases; every displayed hub destination works today.

OQ-56 now seeds 150 published reviews: 133 guest-to-listing and 17 host-to-guest across 133 completed stays. The 132 new historical stays have deterministic IDs, dates relative to the injected clock, paid simulated bookings, reserved nights, coherent price snapshots/ledger, conversations and system messages. Review authors are actual participants; submission/publication timing follows the real window and listing/user chronology predates bookings. `reviewSeed.test.js` checks those relationships, all 53 rating summaries/category averages and absence of overlapping inventory or guest stays. Nour retains five manageable demo bookings and one open review window; **Next escapes** provides a seeded wishlist.

All new pages use PageContainer/PageHeader and shared layout primitives. The role matrix, discovered API authorization table and 57-route × five-identity mobile crawl expand with this phase. `reviews.spec.js` (J7), `wishlists.spec.js` and `account.spec.js` cover the real UI flows, privacy, retry/empty states and axe checks. Reproduce the ten production-local 375/1280 screenshots with `node scripts/phase6-screenshots.js` after building; its manifest checks the UI contract and page errors. The existing universal gates still run cumulatively.

## Phase 7 — one conversation from inquiry to arrival

`shared/src/messagingSchemas.js` defines strict inquiry, preference, quick-reply and scheduling inputs once for both workspaces (Lab3 validation). Routes and controllers remain HTTP-only; `conversationService`, `messagingService`, `notificationService` and `hostMessagingService` own all model access and business rules (course MVC). The existing Phase 5 BookingCommunication models and cookie/session-authenticated Socket.IO layer are extended, including participant-checked conversation rooms, user-room delivery and read receipts.

As Nour, open a listing → **Contact host**, send an inquiry and open **Inbox**. As Salma in a second browser context, open **Hosting → Inbox** and reply. Both shells mount the same inbox and thread; the server's actual participant role selects the guest's stay panel or the host's guest profile/reservation actions. Try an email/phone/URL before confirmation: only masked text reaches storage, previews, sockets and email. A confirmed or completed relationship permits new contact details while older masks remain (OQ-46).

Unread badges and the browser title read one server-authoritative count response. Socket events, reconnect/focus and BroadcastChannel mutations invalidate query caches across tabs; visible conversations mark incoming messages seen and clear their message notifications. The bell presents the latest 10, mark-one/all and full history; **Account → Notifications** controls booking/message/review email while security updates remain enabled.

As Salma, use **Inbox → Quick replies** to create a template with the three supported placeholders. In a thread, choose **Quick reply**, inspect the substituted preview, then use/edit/send it. On a confirmed upcoming stay choose **Schedule a message**, preview its real text/time and confirm. **Scheduled messages** lists upcoming occurrences with cancellation and terminal history. Listing-local date conversion, a durable occurrence key, transactional eligibility and saved text prevent duplicate/private sends after retries, cancellation or account ineligibility (Lab5 persistence and state invariants).

Notification records commit with their event; delivery uses the existing email adapter afterwards. Offline message email claims a persisted recipient timestamp inside the same transaction, enforcing one email/conversation/15 minutes across concurrency and restarts. `email-previews.js` renders the shared responsive layout for all 21 catalog types with text alternatives; files and 375/640 px captures live in `docs/screenshots/emails/`. Resend, Brevo, SMTP and the development mailbox receive the same content. Report decisions produce notifications in the implemented moderation flow; review reminders remain P2 (Phase 12).

Verification: `messaging.test.js` uses real Socket.IO clients and tests privacy, participant ownership, cross-tab read delivery, durable throttles and email failure isolation. `hostMessaging.test.js` tests preview substitution/ownership, scheduling time, stale preview, duplicate workers, restart, cancellation and private-content suppression. `e2e/messaging.spec.js` supplies J6 plus host-tool and notification-preference journeys, with mobile axe checks. `roles.spec.js` and the 65-route/five-role UI crawl include the new destinations; Postman adds 38 status-tested requests. Production screenshot reproduction: `npm run build && node scripts/phase7-screenshots.js`; email reproduction: `node scripts/email-previews.js`.

## Phase 8 — operational host and admin workflows

Start as `host@ebdbnb.test`: Today links directly to requests, arrivals/departures, unanswered messages and review tasks. Earnings reads the existing ledger, with monthly bars, an exact table, per-listing/year filters and CSV. Insights recomputes occupancy from retained night records, views from daily aggregates, and prices from booking snapshots. Every chart uses token colours plus patterns/labels, labelled axes, a No data state and an expandable table. Payout preferences explicitly simulate the method/schedule and accept no credentials. Salma's Superhost badge is calculated from seeded completed stays, published reviews and timely request decisions.

Start as `admin@ebdbnb.test`: Dashboard and Analytics extend the Phase 2b shell. Bookings lead to participant User 360, receipts, partial goodwill refunds and full remaining cancellation. User 360 retains sessions/listings/notes and adds paginated payment/refund and report context. Reports support all four existing PLT-5 menus, reversible moderation, resolution/dismissal notes and reporter notifications. The audit viewer includes booking/report/review/message targets.

Course mapping: L3 routing/validation uses declarative resource routes and shared schemas; L4 MVC keeps queries and transactions in services. Aggregations demonstrate deriving business measures from source records. MongoDB transactions serialize refund caps, moderation state and audit entries; provider idempotency keys cover retries. Socket/email delivery happens after durable commit. `reporting.test.js` independently recomputes every reporting number from raw ledger/bookings/nights/views/reviews. `adminOperations.test.js` covers refund races, final provider outcomes, reversible moderation, masking, notification and audit rollback. The discovered-route authorization test automatically checks every admin endpoint for anonymous/guest/host denial.

The Phase 8 seed extends the existing OQ-07 fixtures: five additional live operational stays, daily view aggregates for every listing, a computed Superhost, all report target types, a resolved case and its audit entry. One of the original 53 properties awaits publication review (52 are discoverable), and User 360 has an audited support note. Existing review and trip fixtures remain coherent. Reporting metric cohorts and rounding are documented in API.md; no environment-specific values are built into the client.

Reproduce the seven requested screens at 375 and 1280 px with `npm run build && node scripts/phase8-screenshots.js`. The manifest in `docs/screenshots/phase8/` records production-local smoke, one-container/one-heading, no-overflow, 44 px targets and browser error checks. `e2e/operations.spec.js` covers Host Today actions, earnings/CSV/preferences, J9 moderation/notification, refunds and loading/error/empty states; the route crawl includes all 74 destinations for five identities.

## Phase 9 — identity, authenticators and device recovery

Demonstrate Account → Login & security. Start authenticator setup, scan its QR (or use the manual key), confirm a live six-digit code, then copy or download the ten one-time backup codes. After dismissing them they cannot be read again. Sign out and log in: the first step grants no session, and `/login/2fa` completes the sign-in. The development-only `secure@ebdbnb.test` account provides an already-enabled demonstration; its deliberately public setup secret is in README and the development banner. Normal production seed/startup never includes that identity.

The course MVC path is `securityRoutes` → `securityController` → focused Google/challenge/2FA/security services → Mongoose. Shared strict zod schemas serve both React validation and API middleware. The Google provider is an adapter around `google-auth-library`; tests inject claims without contacting Google. Matching by Google subject before email preserves identity when a provider email changes. Verified-email linking preserves an established password. Taking over an unverified preregistration removes the attacker's password, authenticator, sessions and outstanding reset/verification/challenge tokens in one transaction (OQ-42). A Google-only user gets a first password via the normal email reset flow.

AES-256-GCM protects pending and enabled TOTP secrets using the configured 32-byte key, a fresh 12-byte nonce and authenticated owner ID. Tampering, wrong keys and cross-user ciphertext substitution fail closed. A SHA-256 hash is sufficient for each randomly generated 64-bit backup code; unlike a human password these codes have uniform entropy. Ten codes are hashed separately and consumed atomically with the challenge. Passwords continue to use bcrypt cost 12. Neither factor material nor hashes appear in account/admin DTOs, logs, audit records or email.

A five-minute, separate-audience challenge JWT contains a random nonce whose hash is stored in `AuthToken`. A transaction checks expiry, maximum five attempts and single use, consumes the factor and creates a normal refresh family. Concurrent use of the same challenge or backup code has exactly one winner. Services use the injected UTC clock, so tests cover expiry, exact ten-minute reauthentication boundaries and key failure without sleeps.

One recent-auth middleware protects sensitive changes. Session refresh carries forward the original authentication time; only a full login or `POST /auth/reauthentication` advances it. Established 2FA is required during reauthentication, including Google-only accounts. The reusable prompt preserves the pending UI action for explicit resubmission. Password change and enabling/disabling 2FA revoke other devices; self session revocation invalidates both access and refresh and disconnects sockets. The AUTH-13 check remains one indexed session lookup, now an atomic find-and-update that also records last activity. Parsed UA labels, masked IPs and UTC timestamps make the device list useful without exposing tokens.

For lost-device recovery, open Admin → Users → User 360. Review safe Google/2FA status and sessions, choose Reset 2FA, provide a reason and confirm identity if requested. The reset removes all factor data, revokes every target session and outstanding auth token, writes an audit record in the same transaction and delivers a mandatory security email. An audit failure rolls back the reset. The administrator has no interface or API field for a setup secret or backup code.

Verification lives in `backend/test/integration/security.test.js`, `backend/test/unit/security.test.js`, the environment tests, Google button client tests, `e2e/security.spec.js` (J10, copy/download, recovery, devices, password and prompt), the cumulative authorization table and the Phase 9 Postman folder. The UI crawl includes `/login/2fa` and `/account/login-security` for all five identities. Google browser rendering uses a local SDK mock; a real Google consent/sign-in remains the manual check described in SETUP_KEYS.

## Phase 10 — executable security and quality evidence

A pinned lockfile can fail a later audit when a new advisory is published. The 24 November run still installed the same packages as its parent commit, but npm flagged Mongoose 9.11.2. The dependency update and history scan have separate evidence. [Dependency review](qa/supply-chain.md) · [Credential review](qa/history-scan.md)

The security suite is executable, not a manual checklist. `securityCases.js` discovers the same exported route registries used to mount the API. Operator tests cover every declared query field and raw JSON operator objects before route authentication and allowlist preprocessing. Write-contract tests start from valid request bodies, then attack roles, ownership, status, ratings, ledger amounts and booking totals; HTTP tests confirm middleware enforces those contracts. Table-driven foreign-record attempts cover read/change/delete paths and actual state-transition resources. They also compare persisted records before and after denial, check owner access and reject mixed notification batches atomically.

This connects L3 request parsing, shared validation and status-code contracts to L4 service ownership and persisted-data invariants. The new shared input safety schema supplements strict per-resource zod schemas and Mongoose `sanitizeFilter`; it does not construct database filters. The signed Stripe webhook still receives raw bytes before JSON parsing. Notification ownership checks remain in the service layer, canonicalizing ObjectId case before deduplication so repeated owned IDs remain idempotent.

Stored-XSS browser tests persist both script and image-event payloads through real APIs, then visit listing/editor, inbox, profile, review, moderation, notification and email views. The source audit rejects unreviewed HTML sinks. Every email template is parameterized with both payloads, and a separate adversarial iframe fixture proves the development mailbox cannot execute scripts or read its parent. Production-local tests launch the real production server and assert Helmet/CSP, secure cookie flags, disabled development mail and generic error bodies. `npm run build` measures the entry/home dependency closure from the Vite manifest and scans every output file for configured secrets without printing their values.

`queryPlans.test.js` captures actual service queries during API requests, then uses MongoDB `explain('executionStats')` without hints. `docs/qa/query-plans.json` preserves winning plans and examined/returned counts. The expanded browser audit visits every route/view for five identities, two database states and two widths; `docs/qa/route-audit.md` and the per-cell JSON retain layout, control and network evidence. Expected access denials and deliberate absent records are distinguished from unexpected failures. Existing J1–J11 journeys continue to exercise stateful controls and axe checks. The three-run cumulative gate is counted only after code and dependencies are frozen.

The final Phase 10 stability record is `docs/qa/stability.json`: all nine suite commands exit successfully across three consecutive rounds with the same source SHA256. Each round includes 882 server tests, 37 client tests, 370 Newman requests/496 assertions and 66 browser tests. An earlier machine-sleep interruption and an inbox outage-fixture race are documented and excluded. The corrected fixture keeps background reconnect reads failing until the actual retry-button click, then verifies a real API 200 and the restored conversation list; existing timeouts and assertions remain intact.

## Beginner primers beyond Lecture 3

**Mongoose** is the library connecting JavaScript objects to MongoDB documents. A schema describes stored fields and indexes; a model reads/writes a collection. A transaction commits several related writes together or none of them. See [Listing.js](../backend/models/Listing.js) and [reservationService.js](../backend/services/reservationService.js): the application still needs explicit ownership/business checks because a schema alone cannot decide who may book a stay.

**JWTs, cookies and bcrypt** solve different problems. A JWT is a signed claim the server can verify; a cookie is the browser's transport/storage mechanism; bcrypt is a deliberately expensive one-way password check. HttpOnly prevents application JavaScript reading the cookie, while the server still checks an active stored session. [sessionService.js](../backend/services/sessionService.js), [authCookies.js](../backend/utils/authCookies.js) and [authService.js](../backend/services/authService.js) implement those responsibilities separately.

**WebSockets** keep a connection open so the server can notify a browser without waiting for its next request. Socket.IO supplies connection/event handling, but the database remains authoritative: a missed event is recovered by fetching fresh JSON. The attachment/authentication point is [sockets/index.js](../backend/sockets/index.js); client recovery lives in [SocketContext.jsx](../frontend/src/context/SocketContext.jsx).

**Webhooks** are HTTP calls from another service to our server. Stripe calls our webhook after a payment event, even if the guest has closed the browser. A signature proves which service sent the bytes; a unique processed-event record prevents duplicate effects. See [providers/payments/stripe.js](../backend/providers/payments/stripe.js) and [paymentService.js](../backend/services/paymentService.js).

**TOTP** means time-based one-time password. The authenticator and server share a secret and independently calculate a six-digit code from the current time; the phone does not need a network connection to generate it. The secret must be recoverable by the server, so it is encrypted, while random recovery codes can be stored only as hashes. [twoFactorCrypto.js](../backend/utils/twoFactorCrypto.js) handles the cryptography; [authChallengeService.js](../backend/services/authChallengeService.js) limits attempts and makes login challenges single-use.

## Phase 11 — deployment, adapters and verifiable documentation

[backend/providers/email/resend.js](../backend/providers/email/resend.js) implements the same `send` contract as SMTP using built-in fetch. Before production listens, [server.js](../backend/server.js) verifies the Resend API key and a sender domain enabled for sending, or Brevo readiness, or SMTP connectivity/authentication. Provider bodies and keys never enter errors. [emailProviders.test.js](../backend/test/unit/emailProviders.test.js) injects HTTP responses; no automated test needs a paid provider or sends real mail. Delivery is a post-commit side effect, so a later outage does not undo a booking or leak account existence through registration responses.

[render.yaml](../render.yaml) defines one Frankfurt Free service. Its build includes devDependencies because Vite is a build tool even when Render sets `NODE_ENV=production`; `MONGOMS_DISABLE_POSTINSTALL=1` prevents the development Mongo binary download during installation. [.nvmrc](../.nvmrc) selects Node 24. The Ubuntu [CI job](../.github/workflows/ci.yml) performs the clean install, an actual sharp conversion, build and suites. [verify-production.js](../scripts/verify-production.js) runs normal production startup with a disposable database and an owned loopback HTTP email fixture, then checks assets, deep links, database health, photos and production-only boundaries. This applies L3.5 dependency/script lifecycle and L2.6 server startup; it is separate from live provider delivery.

[seedService.js](../backend/services/seedService.js) guards non-seed identities before Cloudinary upload and again before dropping data. [photos.js](../backend/seed/photos.js) shares the actual sharp processor with host uploads. Cloudinary uploads reuse cached processed derivatives; cold-cache decoding/uploads run in bounded batches of four and settle before a failure returns. A Cloudinary failure leaves the existing database intact; deterministic shared seed assets are not removed on a partial retry. Production takes the administrator password only from the operator's environment, never an examiner handout. [productionSeed.test.js](../backend/test/integration/productionSeed.test.js) checks password hashing, secret-free output, uploaded URLs, refusal and explicit force. These apply CRUD ownership, validation and separation of configuration from code.

[API.md](API.md) documents the actual mount registry; [apiDocumentation.test.js](../backend/test/unit/apiDocumentation.test.js) compares every method/path and all resource arrays. [check-docs.js](../scripts/check-docs.js) resolves relative links and Markdown anchors. [DEPLOYMENT.md](DEPLOYMENT.md) is the operator checklist; live DEP-1 remains partial until the user's deployed URL passes smoke and real delivery checks.

## Phase 12 examiner journeys

| Feature                | Walk it in the application                                                                                                                                                                                    | What to inspect                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account privacy        | Open Account → Privacy → Download my data. Inspect the JSON. Use a throwaway account without an upcoming confirmed stay to try Delete account. Enter its current credential and its second factor if enabled. | The export contains the participant's profile, listings, reservations, reviews and messages. Deletion withdraws open requests, releases holds, signs out all devices and removes account identifiers and owned uploads. Former listings and reviews retain their financial and authorship links. [Privacy service](../backend/services/accountPrivacyService.js) |
| New-device email       | Sign in to a verified account from a fresh browser profile. Open Notifications and the development mailbox. Follow the notice to Login & security and inspect the device list.                                | A successful second-factor challenge completes the sign-in. A remembered installation produces one notice on first use, including browser, operating system and UTC time. Choosing to turn off optional mail leaves security alerts enabled. [Device recognition](../backend/services/authChallengeService.js)                                                   |
| Review reminders       | In the populated demo, sign in as the guest, open Notifications → How was your stay? and follow the link to the review form. Look for the corresponding development email.                                    | One-day and ten-day milestones use checkout time. Each participant receives one reminder per due milestone while their side is unwritten and the 14-day window is open. Review-email preferences control email delivery. [Lifecycle](../backend/services/reviewLifecycleService.js)                                                                              |
| Wishlist sharing       | Open a saved list and create its share link. Open the link in a signed-out browser, then replace or stop sharing and reload the previous link.                                                                | The public view shows available properties. The random token stays in the URL fragment during navigation. The API receives a token and stores its digest. A replaced or revoked link returns 404. [Wishlist service](../backend/services/wishlistService.js)                                                                                                     |
| Live typing            | Open the same reservation conversation as the guest and host in separate browser profiles. Type without submitting, then stop or leave the thread.                                                            | A verified participant's signal is visible while typing. It times out when typing stops, and no chat message is written. [Socket handlers](../backend/sockets/index.js)                                                                                                                                                                                          |
| Price distribution     | In Explore → Filters, compare nightly price bins and their stay counts. Move a price limit, then change dates or amenities.                                                                                   | Price limits change the matching results. Each bin counts the candidate set before those limits. With dates, prices reflect discounts and availability. [Histogram](../backend/utils/priceHistogram.js)                                                                                                                                                          |
| Appearance             | Choose the light/dark control in the footer, reload, then choose Use device setting and change the system preference. Use Tab and Escape in Filters in both themes.                                           | Explicit choices persist in this browser. Semantic colors, chart labels, focus rings and status text follow the selected theme. [Theme preferences](../frontend/src/lib/theme.js)                                                                                                                                                                                |
| Host promotions        | Under Hosting → Listings → Edit → Pricing, configure an early-bird or last-minute percentage and lead time. Move the preview check-in across its threshold and compare a public quote for those dates.        | The largest of the applicable length discount and eligible timing discounts applies once to nightly accommodation after overrides. The booking keeps the offer and amount accepted at checkout. [Shared calculation](../shared/src/pricing.js)                                                                                                                   |
| Payment reconciliation | As an administrator, open a booking, choose Reconcile payment and enter a reason. Inspect its payment, timeline and audit log.                                                                                | The hourly job and administrator action compare a saved simulated outcome or a server-retrieved Stripe test outcome to the booking. Matching identity, amount and currency pass through the ordinary idempotent accounting transaction. [Reconciliation](../backend/services/paymentReconciliationService.js)                                                    |

## Examiner questions and model answers

1. **What makes this a MERN application, and what runs where?** MongoDB stores documents, Express handles HTTP, React renders the browser DOM and Node runs the server. The entry points are [backend/server.js](../backend/server.js) and [frontend/src/main.jsx](../frontend/src/main.jsx); the browser talks JSON to one origin rather than accessing Mongo directly. This applies L1.5/L1.8.

2. **Why are app creation and listening separate?** [backend/app.js](../backend/app.js) constructs Express without opening ports; [backend/server.js](../backend/server.js) owns validated configuration, email readiness, database, HTTP, sockets, jobs and shutdown. Supertest can import the app without accidentally starting production infrastructure (L3.2/L2.6).

3. **Show MVC on a real request.** `POST /api/bookings` crosses [bookingRoutes.js](../backend/routes/bookingRoutes.js), shared validation, [bookingController.js](../backend/controllers/bookingController.js), then [bookingService.js](../backend/services/bookingService.js). Only the service uses models; the controller selects 201 and JSON. This is the course's MVC split with business logic separated from HTTP (L2.2/L2.5).

4. **How did the labs evolve into this project?** Lab arrays became [Listing.js](../backend/models/Listing.js) documents and indexed service queries. The lab's `Number(req.params.id)` became ObjectId validation in [shared/src/schemas.js](../shared/src/schemas.js): malformed `abc` is 400, whereas a well-formed missing ID is 404. React screens and service modules replace one-off fetch/DOM logic (Labs 1–4).

5. **Why workspaces and a lockfile?** [package.json](../package.json) connects backend/frontend/shared packages; [package-lock.json](../package-lock.json) pins the dependency graph for `npm ci`. Local scripts find tools without global installs. A single [shared/src/index.js](../shared/src/index.js) exports validation contracts to both sides (L1.7/L2.7/L2.8).

6. **Why use GET, POST, PATCH, PUT and DELETE differently?** Reads use GET; creation uses POST; partial edits use PATCH; complete range/avatar replacements use PUT; removal uses DELETE. State changes are noun resources such as `/cancellation`, not verb URLs. See [listingRoutes.js](../backend/routes/listingRoutes.js), [bookingRoutes.js](../backend/routes/bookingRoutes.js) and [API.md](API.md) (L2.4/L3.7).

7. **Why not assign parsed values to req.query?** Express 5 exposes it as a read-only getter. [validate.js](../backend/middleware/validate.js) stores schema output in `req.validated`, preventing operator/unknown-field injection while retaining Express's contract. Shared strict schemas and Mongoose sanitizeFilter are complementary defenses (L3.6).

8. **How do asynchronous failures become JSON errors?** Express 5 forwards rejected async controllers to [errorHandler.js](../backend/middleware/errorHandler.js). Business rules throw [AppError.js](../backend/utils/AppError.js) with status/code/message; unexpected details remain private. No wrapper exists merely to call `next(error)` (L3.3).

9. **Why is a password hashed but a TOTP secret encrypted?** Login can compare a bcrypt hash without recovering the password. TOTP verification needs the original secret, so [twoFactorCrypto.js](../backend/utils/twoFactorCrypto.js) uses authenticated encryption bound to the owner. [authService.js](../backend/services/authService.js) uses bcrypt cost 12 and shared password rules; neither value belongs in a public DTO.

10. **What is in the access JWT, and why use cookies?** [sessionService.js](../backend/services/sessionService.js) signs short-lived identity/session claims, not a password or full user record. [authCookies.js](../backend/utils/authCookies.js) sets HttpOnly, SameSite and production Secure cookies. [originCheck.js](../backend/middleware/originCheck.js) checks the origin of cookie-authenticated writes against APP_URL (L3.4).

11. **How does refresh-token theft get detected?** Each opaque token is stored only as a hash and rotates transactionally. Reuse of a rotated token revokes its family in [sessionService.js](../backend/services/sessionService.js). [apiClient.js](../frontend/src/services/apiClient.js) coordinates refresh within/across tabs so legitimate concurrent requests do not race rotation.

12. **Are client guards sufficient authorization?** No: they make navigation understandable. [Guards.jsx](../frontend/src/components/auth/Guards.jsx) redirects screens, while [auth.js](../backend/middleware/auth.js) checks active sessions/roles/verification and services check resource ownership. [admin.test.js](../backend/test/integration/admin.test.js) exercises metadata-driven API boundaries.

13. **Why are money and percentages integers?** Floating-point currency calculations accumulate rounding surprises. [shared/src/pricing.js](../shared/src/pricing.js) uses minor units and basis points, rounding each fee line once. Server quotes and immutable booking snapshots prevent a browser from choosing its own total.

14. **Why are stay dates strings and checkout excluded?** A stay occupies nights `[checkIn, checkOut)`, allowing back-to-back reservations. [shared/src/dates.js](../shared/src/dates.js) uses date-only/UTC helpers rather than the machine's timezone; booked arrival instants use the listing's IANA zone. [clock.js](../backend/utils/clock.js) makes deadlines reproducible in tests.

15. **How do two guests competing for the same dates get one winner?** [reservationService.js](../backend/services/reservationService.js) locks the listing and inserts inventory transactionally; [ReservedNight.js](../backend/models/ReservedNight.js) has a unique listing/date index. A conflicting acquisition aborts without partial nights and becomes 409.

16. **What does idempotency mean here?** A replay with the same key and payload returns the original booking/payment; reusing the key for different input conflicts. [bookingService.js](../backend/services/bookingService.js) and [paymentService.js](../backend/services/paymentService.js) store request identity alongside their domain records, avoiding duplicate charges or a generic operation store.

17. **Why does Stripe need the raw request body?** The signature authenticates exact bytes; parsing/re-encoding changes them. [app.js](../backend/app.js) mounts the raw webhook before global JSON/origin middleware, and [providers/payments/stripe.js](../backend/providers/payments/stripe.js) verifies Stripe's signature and rejects live events (L3.8).

18. **How are duplicate or late payment events handled?** [paymentService.js](../backend/services/paymentService.js) validates provider ID, amount and currency and records [ProcessedWebhookEvent.js](../backend/models/ProcessedWebhookEvent.js) in the same committed transaction as effects. Late success only confirms after all nights are reacquired; otherwise an idempotent refund preserves terminal state.

19. **Why retain booking snapshots after a listing edit?** The guest agreed to particular prices, policy and arrival terms. [Booking.js](../backend/models/Booking.js) stores immutable snapshots, while [listingWriteService.js](../backend/services/listingWriteService.js) edits the current listing. Receipts and refunds therefore remain based on the purchased contract.

20. **How is a cancellation preview kept honest?** [cancellationService.js](../backend/services/cancellationService.js) recalculates the policy-based amount and validates its preview version before execution. A changed amount returns 409 for reconfirmation; signed adjustments in [ledgerService.js](../backend/services/ledgerService.js) preserve the financial history.

21. **What if a WebSocket notification is missed?** Durable messages/notifications live in MongoDB; sockets carry invalidation signals. [backend/sockets/index.js](../backend/sockets/index.js) authenticates cookie sessions, while [frontend/src/context/SocketContext.jsx](../frontend/src/context/SocketContext.jsx) and query hooks refetch on reconnect/focus. Correctness does not depend on delivery of every socket event.

22. **How are private conversations and scheduled messages protected?** [messagingService.js](../backend/services/messagingService.js) checks participants and masks contact details before a confirmed relationship. [hostMessagingService.js](../backend/services/hostMessagingService.js) snapshots scheduled text and rechecks the confirmed relationship at execution. Transactional unread counts and unique occurrence keys prevent duplicate sends.

23. **What makes reviews double-blind?** [reviewService.js](../backend/services/reviewService.js) authorizes each booking participant and allows one review per direction. [reviewLifecycleService.js](../backend/services/reviewLifecycleService.js) publishes after both submit or the deadline, then recomputes visible aggregates. Pending content is not leaked to the other participant.

24. **How do uploaded photos lose GPS metadata?** [providers/storage/images.js](../backend/providers/storage/images.js) decodes/re-encodes with sharp into responsive WebP variants without copying EXIF. [photoService.js](../backend/services/photoService.js) enforces ownership/count/size/type and uses local or Cloudinary storage. [scripts/check-native.js](../scripts/check-native.js) actually processes an image in Ubuntu CI.

25. **What prevents an administrator's mutation from losing its audit?** [adminUserService.js](../backend/services/adminUserService.js) and [adminListingService.js](../backend/services/adminListingService.js) write the mutation and [AuditLog.js](../backend/models/AuditLog.js) entry in one transaction. An audit failure aborts the change; metadata contains only allowlisted values, never credentials.

26. **How do Google login and recent authentication differ?** [googleAuthService.js](../backend/services/googleAuthService.js) validates provider identity/verified email and resolves the account safely. [recentAuth.js](../backend/middleware/recentAuth.js) additionally requires a recent full authentication for sensitive changes; refresh does not extend that age. Established second factors are still required.

27. **How does TOTP recovery avoid exposing the secret?** [twoFactorService.js](../backend/services/twoFactorService.js) hashes one-use backup codes; [authChallengeService.js](../backend/services/authChallengeService.js) consumes code/challenge atomically. Reasoned administrator recovery in [adminSecurityService.js](../backend/services/adminSecurityService.js) clears factors and sessions with an audit and mandatory email, rather than revealing the secret.

28. **Why use Resend on Render, and what happens without keys?** Render Free blocks outbound SMTP ports. [providers/email/resend.js](../backend/providers/email/resend.js) uses HTTPS fetch and verifies that the sender domain can send; [providers/email/index.js](../backend/providers/email/index.js) retains Brevo and SMTP adapters and the dev mailbox locally. Production refuses missing/unready email; zero-key development still works end to end.

29. **How can you seed a persistent database safely?** Check the intended host and database with `npm run --silent db:check`, then use the private `SEED_ADMIN_PASSWORD`. The seed checks existing identities before replacing application records, preserves unrelated collections and gives persistent sample guest and host accounts random passwords. A database containing real users requires an explicit override. [Seed service](../backend/services/seedService.js)

30. **What evidence would you show an examiner?** [PLANS.md](../PLANS.md) records actual gates, [ci.yml](../.github/workflows/ci.yml) runs Ubuntu install/native/build/tests, and [postman](../postman/ebd-bnb.postman_collection.json) has status assertions and saved responses. [apiDocumentation.test.js](../backend/test/unit/apiDocumentation.test.js) checks mounted routes; [check-docs.js](../scripts/check-docs.js) checks links. [DEPLOYMENT.md](DEPLOYMENT.md) explicitly reserves live verification until the deployed URL, smoke and real email flow are checked.
