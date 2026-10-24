# Deployment and local production verification

No live deployment exists in Phase 2. Render/Atlas provisioning, provider setup and deployed smoke evidence belong to Phase 11; never treat a local check as proof of a hosted deployment.

## Production-style local check

```sh
npm run build
npm run prod:local
```

In another terminal:

```sh
npm run smoke -- --url http://localhost:3000
```

The launcher creates and explicitly seeds a temporary replica set with generated dummy secrets, then starts the real server in production mode. It passes an explicit MongoDB URI, so `server/src/server.js` follows its normal production path; stopping the launcher releases its child and database.

The API and built SPA share port 3000. `/nope` serves the app, whose router displays the 404 screen; `/api/nope` and missing assets retain HTTP 404. Authentication cookies are Secure in production; this localhost preview does not weaken production validation globally.

SMTP settings in this local launcher are dummy loopback values. It proves production routing/configuration and cookie/production-mailbox policy; it cannot deliver signup/reset emails. Use development mode for the local mailbox or configure real SMTP on the normal production path. Integration tests separately verify adapter delivery with an injected transport.

## Real production prerequisites

Use Node 24 LTS, install dependencies, build the client, and supply the production fields in `.env.example` through the hosting service's secret settings. `npm start` explicitly selects production and fails fast when database, origin, stable secrets or SMTP configuration are missing.

A deployed APP_URL must use HTTPS. Use a persistent MongoDB replica set; local-disk uploads remain disabled without Cloudinary. The server handles graceful termination, returns JSON readiness at `/api/health`, and does not expose the dev mailbox in production.

## CI and reproducibility

`.github/workflows/ci.yml` runs clean install, lint, server/client tests, Postman, build and Chromium E2E on Node 24. Browser artifacts are retained on failure; tests own fresh databases and never reuse a developer's configured MongoDB URI.

Phase 4 adds Cloudinary-backed host uploads and a listing approval toggle under Admin → Settings. Local production smoke retains the upload-disabled message unless Cloudinary is configured. After configuration, verify one upload and its 400/800/1600 maximum-width variants; seed and host uploads use the same metadata-stripping sharp module. Review-queue submissions remain private until approval. iCal links are bearer secrets: the app stores only hashes, logs only request paths, and sends `Cache-Control: no-store`. Rotating a link revokes its previous token immediately. Geocoding is serialized in the supported single server process; do not horizontally duplicate that queue without a shared rate limiter.
