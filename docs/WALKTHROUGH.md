# Walkthrough — explain the code, not just the screen

This document covers implemented Phases 0–1. Later phases extend it with their real paths, flows and tests; no booking/auth behavior is claimed yet.

## L1.7 npm, L2.7 local installs, L2.8 package.json and lockfile

The root `package.json` declares three npm workspaces: `server`, `client` and `shared`. `npm install` resolves approved dependencies once into the lockfile, while `npm ci` reproduces that lock in CI; local npm scripts find project tools without global installations.

Each workspace is an ES module package (`type: module`) using plain JavaScript. `@ebd/shared` resolves to `shared/src/index.js`; client and server import the same contracts instead of copying validation rules.

We retain Node's declared course minimum but use the current Node 24 LTS toolchain in `.nvmrc` and CI because current React Router/jsdom require newer minor releases than the original 22.12 floor. ESLint 9 is pinned because the approved React plugin's peer range does not yet include ESLint 10; the approved coverage adapter matches Vitest exactly.

## L1.8 MERN and L2.6 the HTTP module

MongoDB is the database, Express handles HTTP, React renders the browser UI and Node executes the server. `server/src/server.js` explicitly creates an HTTP server around the Express app, preserving the attachment point for authenticated Socket.IO in Phase 5.

`server/src/config/database.js` connects Mongoose to the supplied URI or starts a disposable replica set in development/test. A replica set allows later transactions; a newly created disposable database is seeded before startup is declared ready, and the warning prints the demo accounts. An explicit URI is never auto-seeded.

## L3.2 app.js and L2.2 MVC boundaries

`server/src/app.js` assembles middleware/routes without opening a port, letting Supertest exercise real Express request handling. Startup is separate, so tests do not accidentally start a production server or load real secrets.

For `GET /api/config`, the request crosses request logging, Helmet, cookies, origin rules, JSON handling and the platform router. `validate()` checks the empty query schema, `platformController.config` calls one service, and `platformService.getPublicConfig` constructs an allowlisted response validated by shared zod.

The route only maps method/path/middleware/controller, the controller picks status/response, and the service owns data/business decisions. Phase 1 adds Mongoose models accessed only through services, extending the course's routes → controllers → model layering rather than hiding it.

## L3.5 dev dependencies and scripts

Vitest, Supertest, mongodb-memory-server and Newman support tests/development; they are not public endpoints. `scripts/local-server.js` owns an isolated child server and disposable database for test/preview commands, kills only its own child and releases its database in cleanup.

`npm start` sets production mode before importing startup; it requires production configuration. `npm run prod:local` supplies a disposable MongoDB URI and generated dummy secrets to that same startup path, so production never silently chooses an in-memory database.

## Configuration and public contracts

`server/src/config/env.js` parses configuration once and reports invalid field names without echoing values. Development generates missing secrets with warnings; production rejects missing database, stable secrets, public origin or SMTP configuration, while partial Stripe settings fail in every mode.

`server/src/services/platformService.js` exposes only currency, fees, feature eligibility and public provider identifiers. Provider flags describe configuration and do not enable unfinished UI routes; uploads and auth arrive with their owning phases.

## Middleware and security

`server/src/middleware/originCheck.js` compares the browser Origin (or Referer fallback) to APP_URL for mutations, rejecting missing/mismatched origins. The future signature-verified webhook must be mounted before origin checking and JSON parsing because its raw bytes are required for verification.

`validate.js` stores parsed data in `req.validated`; it never assigns to Express 5's read-only `req.query`. Shared strict schemas reject unknown/operator-shaped inputs, and Mongoose sanitizeFilter is enabled as a separate defense.

`errorHandler.js` normalizes expected errors and masks unexpected failures. Request logs serialize only request ID, method and path without query/body/cookies; error logs record type/code rather than potentially secret-bearing messages or stacks.

Helmet applies a resource-specific CSP and other response headers. Production API misses stay JSON 404s and missing asset files stay 404s; the named `/{*splat}` fallback serves the app only for browser routes.

## Clock and shutdown

`server/src/utils/clock.js` returns a defensive Date copy and supports a test-controlled reader. Business services/jobs will use it for expiry decisions; process uptime remains a diagnostic duration rather than a business clock.

Startup installs SIGINT/SIGTERM handlers that stop accepting HTTP traffic, close idle connections, disconnect MongoDB and stop its owned in-memory server. A bounded shutdown deadline prevents abandoned test/watch processes from hanging indefinitely.

## Client flow and accessible primitives

`client/src/services/apiClient.js` is the sole HTTP gateway and normalizes transport/API errors, JSON and no-content responses. The config service validates the response; a Query hook caches it and ConfigContext exposes skeleton, retryable failure and success states without baking provider values into the build.

`client/src/router.jsx` uses React Router's data-router API and lazy page imports. The shell renders only Explore and the working About dialog; it does not advertise login, search or booking routes before they exist.

`Dialog.jsx` uses the native dialog top layer, keyboard Tab wrapping, Escape cancellation and trigger-focus restoration. Unit tests model dialog state in jsdom, while Playwright verifies actual browser focus behavior and axe audits the rendered result.

Input associates its label/help/error with its control; Button preserves disabled and keyboard behavior. Motion respects reduced-motion preferences and the mobile layout keeps visible navigation above the device safe area.

## Testing evidence

- `server/test/unit/env.test.js`: required production settings, ephemeral secrets, invalid values, partial Stripe and no secret disclosure.
- `server/test/unit/clock.test.js`: deterministic time travel and defensive copies.
- `server/test/unit/schemas.test.js`: pagination/operator injection and ID syntax.
- `server/test/integration/platform.test.js`: real replica-set readiness, safe config, origins, malformed bodies, logs, security headers and production routing.
- `server/test/integration/startup.test.js`: real HTTP startup, idempotent shutdown, port-conflict cleanup and credential-safe startup failures.
- `client/src/components/ui/primitives.test.jsx`: keyboard controls, labels and dialog focus.
- `client/src/context/ConfigContext.test.jsx`: loading and recoverable failure.
- `client/src/services/apiClient.test.js`: JSON/no-content/API/network responses.
- `e2e/foundation.spec.js`: real browser navigation, focus, mobile layout, retry and axe.
- `postman/ebd-bnb.postman_collection.json`: HTTP status and platform contract assertions.

Final examiner questions and additional course mappings are completed against actual later-phase code, as required by Phase 11.

## Official references used for Phase 0

- [Express 5 migration guide](https://expressjs.com/en/guide/migrating-5/): named wildcards, query getter and rejected async handlers.
- [Vite guide](https://vite.dev/guide/): development server and production builds.
- [Tailwind Vite installation](https://tailwindcss.com/docs/installation/using-vite): the Tailwind 4 Vite plugin.

## Phase 1: L1.1 CRUD/stack, L2.1 SPA/JSON and L2.2 MVC

A browser catalogue request goes through `client/src/services/listingService.js` and `hooks/useListings.js` to Express. The JSON response is cached by TanStack Query, and React updates cards without reloading the whole document; only the read part of CRUD ships here, with authenticated writes in Phase 2.

`server/src/routes/listingRoutes.js` maps GET paths through shared validation to `controllers/listingController.js`. The controller calls `services/listingService.js`, which alone queries `models/Listing.js` and `models/User.js`; routes and controllers never read MongoDB directly.

## L2.4 REST, L2.5 routers/controllers, L3.6 routing/params and L3.7 Postman

`GET /api/listings` returns a paginated collection, while `GET /api/listings/:id` returns one resource. Zod parses query and path parameters into `req.validated`, and a malformed ObjectId becomes 400 INVALID_ID before Mongoose receives it; a valid missing ID becomes 404 LISTING_NOT_FOUND.

Run `npm run test:postman` to boot a fresh disposable server and exercise both Platform and Listings folders. Status-code assertions are paired with JSON-shape, privacy, filter and cents assertions; the collection can also be imported into Postman with the local environment.

## Labs 1–4 and Lab → project evolution

The course's JavaScript/npm and HTTP foundations remain visible in the workspace scripts and request/controller boundary. Lab 3's listing array becomes a MongoDB collection through a Mongoose schema; Lab 4's plural REST resource and top-level `pricePerNight` survive, while its authenticated write behavior is implemented next.

The old `Number(req.params.id)` conversion becomes shared ObjectId validation, so `abc` now returns 400 rather than the lab's 404, as Lab 3 anticipated. Prices move from informal numeric amounts to integer cents: a stored 4500 is formatted as USD 45.00 in `client/src/lib/format.js`, while calculations never use formatted strings.

## Mongoose primer and privacy

Mongoose schemas define stored fields and database indexes; MongoDB's unique `(listingId, date)` index in `ReservedNight.js` prevents two inventory rows for the same night. `PriceOverride.js` uses the same unique key for nightly prices, and its expiry-independent dates are validated through the shared date schema; reserved-night expiry is an ordinary index, never a TTL that could bypass later booking transitions.

The listing service uses lean reads, positive projections and an allowlisted DTO, exposing neighbourhood/city and offset coordinates but no exact address or check-in instructions. `User.js` additionally uses select:false and an allowlisted toJSON transform for defense in depth; a public listing never embeds a user document.

`utils/publicLocation.js` converts an ID/secret-derived distance and bearing into a spherical offset of 150–400 metres. This prerequisite ships with seeded public reads; preserving LOCATION_PRIVACY_SECRET keeps offsets stable, while full authenticated location access and maps remain Phase 3/5 work.

## Shared dates and pricing

`shared/src/dates.js` validates date-only strings, generates checkout-exclusive nights and detects Friday/Saturday using UTC, with server re-exports in `server/src/utils/dates.js`. Local check-in conversion uses IANA timezone offsets on both sides of DST changes, rejects nonexistent local times and chooses the earlier instant for ambiguous repeated times; table-driven tests cover Berlin and Cairo.

`shared/src/pricing.js` picks an override before weekend/base rates, sums accommodation, then applies the monthly (≥28 nights) or weekly (≥7 nights) discount. Each fee/tax line rounds once in cents; guest tax includes the guest fee, while the host fee applies only to discounted accommodation plus cleaning, and the result includes the per-night list and all line items.

## Seed lifecycle and admin CLI

`server/seed/fixtures.js` uses Faker seed 602, fixed IDs, realistic city coordinates and the injected clock; only the three demo accounts have documented login credentials. `services/seedService.js` hashes those passwords at bcrypt cost 12, resets the selected database, creates indexes and inserts 45 users, 53 listings, one future price override and one future host block; booking/review/ledger fixtures arrive with their owning phases.

`npm run seed` explicitly targets MONGODB_URI, while memory startup automatically invokes the same service only for the fresh database it owns. `npm run make-admin -- <email>` and seed both call `services/adminService.js` for an idempotent active-account promotion; no HTTP route can grant admin.

Photos are generic Picsum illustrations with honest captions, not property-specific images. Ratings stay zero until real supporting review fixtures are introduced, so no invented ratings appear in the catalogue.

## Phase 1 evidence

- `server/test/unit/pricing.test.js`: override precedence, zero rates/fees, 7/28-night thresholds, discount and fee rounding, invalid money.
- `server/test/unit/dates.test.js`: leap years, checkout exclusion, back-to-back dates, Fri/Sat, Berlin/Cairo DST and invalid wall times.
- `server/test/unit/publicLocation.test.js`: stable secret-derived distance bounds.
- `server/test/integration/listings.test.js`: seeded counts/credentials, repeatability, reads, validation/privacy, visibility, indexes, admin promotion, CLI and empty data.
- `e2e/listings.spec.js`: catalogue → filters/pages → detail, recovery/empty/mobile states, photo-provider failure fallback and detail axe audit.

[Faker's official usage guide](https://fakerjs.dev/guide/usage) documents ESM imports and seeded reproducibility; the seed pins the version because generated content can change between releases.
