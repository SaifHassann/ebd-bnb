# Walkthrough — explain the code, not just the screen

This document covers implemented Phase 0 code. Later phases extend it with their real paths, flows and tests; no booking/auth behavior is claimed yet.

## L1.7 npm, L2.7 local installs, L2.8 package.json and lockfile

The root `package.json` declares three npm workspaces: `server`, `client` and `shared`. `npm install` resolves approved dependencies once into the lockfile, while `npm ci` reproduces that lock in CI; local npm scripts find project tools without global installations.

Each workspace is an ES module package (`type: module`) using plain JavaScript. `@ebd/shared` resolves to `shared/src/index.js`; client and server import the same contracts instead of copying validation rules.

We retain Node's declared course minimum but use the current Node 24 LTS toolchain in `.nvmrc` and CI because current React Router/jsdom require newer minor releases than the original 22.12 floor. ESLint 9 is pinned because the approved React plugin's peer range does not yet include ESLint 10; the approved coverage adapter matches Vitest exactly.

## L1.8 MERN and L2.6 the HTTP module

MongoDB is the database, Express handles HTTP, React renders the browser UI and Node executes the server. `server/src/server.js` explicitly creates an HTTP server around the Express app, preserving the attachment point for authenticated Socket.IO in Phase 5.

`server/src/config/database.js` connects Mongoose to the supplied URI or starts a disposable replica set in development/test. A replica set allows later transactions; Phase 0 has no marketplace models or seed, and the warning accurately says so.

## L3.2 app.js and L2.2 MVC boundaries

`server/src/app.js` assembles middleware/routes without opening a port, letting Supertest exercise real Express request handling. Startup is separate, so tests do not accidentally start a production server or load real secrets.

For `GET /api/config`, the request crosses request logging, Helmet, cookies, origin rules, JSON handling and the platform router. `validate()` checks the empty query schema, `platformController.config` calls one service, and `platformService.getPublicConfig` constructs an allowlisted response validated by shared zod.

The route only maps method/path/middleware/controller, the controller picks status/response, and the service owns data/business decisions. Phase 1 introduces Mongoose models accessed only through services, extending the course's routes → controllers → model layering rather than hiding it.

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
