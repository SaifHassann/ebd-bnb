# API reference

Phase 1 exposes platform reads and listing reads below. All paths begin with `/api`; later phase routes are described in SPEC.md but are **not mounted yet**. The mounted route metadata is in `server/src/routes/platformRoutes.js` and `server/src/routes/listingRoutes.js`.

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

Mutations require the configured `APP_URL` origin, or a matching Referer when Origin is absent; bad/missing origins return **403 BAD_ORIGIN** before route handling. There are no application mutation endpoints in Phase 1; tests exercise middleware behavior with unknown paths and isolated test-only routes, which are never mounted in the application. The signed Stripe webhook will be mounted ahead of this middleware and JSON parsing in Phase 5.

Malformed JSON returns **400 INVALID_JSON**, JSON over 64 KiB returns **400 BODY_TOO_LARGE**. Unexpected failures return **500 INTERNAL_ERROR**, with no stack or private provider message. `details` is validation-only; later throttling uses `retryAfter` plus `Retry-After`, and changed cancellation previews use a dedicated `preview` field.

## Postman

Import the collection and `local.postman_environment.json`; start development and use the local base URL. The production environment intentionally has an empty baseUrl until a deployment exists. `npm run test:postman` overrides baseUrl with its own isolated server, so it never mutates a configured external database.

## GET /api/listings

Public; **200**. Query: `q` (trimmed text, at most 100 characters), `category` (one shared category label), `page` (integer ≥1, default 1), `limit` (integer 1–50, default 20). Unknown parameters, duplicate/non-scalar values and invalid bounds return **400 VALIDATION_ERROR** with validation details. Text search uses MongoDB's text index on title/city/region/country; category matches exactly. Ordering is published date descending, then ObjectId ascending for stable pages.

Example: `/api/listings?q=Berlin&category=City&page=1&limit=20`:

```json
{
  "data": [
    {
      "_id": "000000000000000000000416",
      "title": "Kreuzberg Retreat 46",
      "address": { "city": "Berlin", "region": "Berlin", "country": "Germany" },
      "pricePerNight": 15750
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 8
}
```

The example abbreviates `data`; the complete public listing also includes hostId, description, property/room type, categories, capacity, amenities, neighbourhood, approximate publicLocation, timezone, public photos, pricing, settings, houseRules, safety, ratingSummary and publishedAt. Photos contain url/widths/caption/order, never provider storage IDs. Lists contain only listed, undeleted properties belonging to active hosts; the same visibility rule applies to detail reads. No matches or an out-of-range page gives `data: []` with the correct total.

**Price migration from the lab:** top-level `pricePerNight` is preserved but now always integer minor units (4500 = USD 45.00). It equals `pricing.pricePerNight`; the UI alone formats currency. This endpoint provides base prices, not date-specific quotes; the quote endpoint arrives in Phase 3.

## GET /api/listings/:id

Public; no query parameters. **200** returns the full public listing. Example: `/api/listings/0000000000000000000003e9` returns Nile View Apartment at `pricePerNight: 4500`. Malformed IDs such as `abc` return **400** `{ "error": "Expected a valid ObjectId", "code": "INVALID_ID" }`. A valid but missing/nonpublic ID returns **404** `{ "error": "Listing not found", "code": "LISTING_NOT_FOUND" }`; unexpected query fields return **400 VALIDATION_ERROR**.

Neither list nor detail includes exact `location`, `address.line1`, `address.postalCode`, `checkInInstructions`, moderation fields or user secrets. Public coordinates are a deterministic 150–400 metre offset keyed by LOCATION_PRIVACY_SECRET. Exact-location authorization will be introduced with the relevant authenticated flows.

The Listings Postman folder checks seeded pagination, filtering, detail, private-field exclusions, cents, empty pages, 400 and 404 responses. The existing Platform folder remains cumulative.
