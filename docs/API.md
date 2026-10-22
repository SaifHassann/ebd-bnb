# API reference

Phase 0 exposes the two routes below. All paths begin with `/api`; later phase routes are described in SPEC.md but are **not mounted yet**. The mounted route metadata is in `server/src/routes/platformRoutes.js`.

## GET /api/health

Public readiness probe; no parameters. Healthy: **200**:

```json
{ "status": "ok", "db": "up", "uptime": 42, "version": "0.1.0" }
```

Disconnected database: **503**, with `status: "degraded"`, `db: "down"`. `uptime` is process uptime in whole seconds; it is not a business timestamp. Includes `X-Request-Id` and `Cache-Control: no-store`.

## GET /api/config

Public runtime settings; no parameters. **200**, default development configuration:

```json
{
  "currency": "USD",
  "fees": { "guestBps": 1200, "hostBps": 300, "taxBps": 0 },
  "features": {
    "stripe": false,
    "cloudinary": false,
    "smtp": false,
    "google": false,
    "uploads": true,
    "geocoding": false
  },
  "stripePublishableKey": null,
  "googleClientId": null
}
```

Feature flags describe provider configuration, not the completion of future feature endpoints. Uploads reflect environment eligibility (development local storage or production Cloudinary); the upload UI/API arrives in Phase 4. Only public Stripe/Google identifiers may be returned; secret keys, database URIs and SMTP credentials never appear.

## Validation and errors

Unknown query parameters on these two endpoints return **400**:

```json
{
  "error": "Please check your input",
  "code": "VALIDATION_ERROR",
  "details": [{ "path": "", "message": "Unrecognized key: roles" }]
}
```

Exact zod wording can vary; clients use the stable code and paths. Unknown API paths return **404** `{ "error": "Resource not found", "code": "NOT_FOUND" }`. API misses never receive SPA HTML, including in production.

Mutations require the configured `APP_URL` origin, or a matching Referer when Origin is absent; bad/missing origins return **403 BAD_ORIGIN** before route handling. There are no application mutation endpoints in Phase 0; tests exercise middleware behavior with unknown paths and isolated test-only routes, which are never mounted in the application. The signed Stripe webhook will be mounted ahead of this middleware and JSON parsing in Phase 5.

Malformed JSON returns **400 INVALID_JSON**, JSON over 64 KiB returns **400 BODY_TOO_LARGE**. Unexpected failures return **500 INTERNAL_ERROR**, with no stack or private provider message. `details` is validation-only; later throttling uses `retryAfter` plus `Retry-After`, and changed cancellation previews use a dedicated `preview` field.

## Postman

Import the collection and `local.postman_environment.json`; start development and use the local base URL. The production environment intentionally has an empty baseUrl until a deployment exists. `npm run test:postman` overrides baseUrl with its own isolated server, so it never mutates a configured external database.
