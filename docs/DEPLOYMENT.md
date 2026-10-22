# Deployment and local production verification

No live deployment exists in Phase 1. Render/Atlas provisioning, provider setup and deployed smoke evidence belong to Phase 11; never treat a local check as proof of a hosted deployment.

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

The API and built SPA share port 3000. `/nope` serves the app, whose router displays the 404 screen; `/api/nope` and missing assets retain HTTP 404. Secure-cookie policy will apply when auth ships; this localhost preview does not weaken production validation globally.

SMTP settings in this local launcher are dummy loopback values because there are no email endpoints. It proves production routing/configuration, not delivery of real email or payments.

## Real production prerequisites

Use Node 24 LTS, install dependencies, build the client, and supply the production fields in `.env.example` through the hosting service's secret settings. `npm start` explicitly selects production and fails fast when database, origin, stable secrets or SMTP configuration are missing.

A deployed APP_URL must use HTTPS. Use a persistent MongoDB replica set; local-disk uploads remain disabled without Cloudinary. The server handles graceful termination, returns JSON readiness at `/api/health`, and does not expose the dev mailbox in production.

## CI and reproducibility

`.github/workflows/ci.yml` runs clean install, lint, server/client tests, Postman, build and Chromium E2E on Node 24. Browser artifacts are retained on failure; tests own fresh databases and never reuse a developer's configured MongoDB URI.
