# API reference

The application exposes 147 method/path contracts for the marketplace, hosting, messaging, reviews, administration, account privacy, wishlist sharing and payment reconciliation. Resource paths begin with `/api`. The exported route metadata in `backend/routes/*Routes.js` drives authorization and security coverage.

The local Postman collection exercises registration, explicit Bearer authentication and revocation. Both environment files leave `accessToken` blank. For the deployed URL, select the production environment and the eight-request read-only smoke collection. [Postman files](../postman/)

## GET /api/health

The public liveness check takes no parameters. Its exact 200 response is `{"status":"ok"}`.

## GET /api/diagnostics

The readiness check also reports the database connection, process uptime and package version. A connected database returns 200.

```json
{ "status": "ok", "db": "up", "uptime": 42, "version": "1.0.0" }
```

Disconnected database: **503**, with `status: "degraded"`, `db: "down"`. `uptime` is process uptime in whole seconds; it is not a business timestamp. Includes `X-Request-Id` and `Cache-Control: no-store`.

## GET /api/config

Public runtime settings; no parameters. **200**, default development configuration:

```json
{
  "currency": "USD",
  "fees": { "guestBps": 1200, "hostBps": 300, "taxBps": 0 },
  "announcement": { "enabled": false, "text": "" },
  "approvalRequired": false,
  "features": {
    "stripe": false,
    "cloudinary": false,
    "smtp": false,
    "brevo": false,
    "resend": false,
    "google": false,
    "uploads": true,
    "geocoding": false
  },
  "stripePublishableKey": null,
  "googleClientId": null
}
```

Feature flags describe provider configuration. Exactly one of `resend`, `brevo`, or `smtp` may be true; the HTTP providers use HTTPS and SMTP is supported on hosts that permit it. Uploads reflect environment eligibility (development local storage or production Cloudinary). Only public Stripe/Google identifiers may be returned; secret keys, database URIs and provider credentials never appear.

## Validation and errors

Every API query and parsed JSON body is checked for MongoDB operator keys, bracket/dotted operator keys and serialized JSON operators (including `{ "$gt": "" }` and `{ "$ne": null }`) before route-specific allowlists and authentication. They return **400 VALIDATION_ERROR**, including operators hidden in otherwise ignored client totals. Ordinary prose, monetary text and literal HTML remain strings. The signed Stripe raw-body webhook retains its separate signature validation.

Unknown query parameters on these two endpoints return **400**:

```json
{
  "error": "Please check your input",
  "code": "VALIDATION_ERROR",
  "details": [{ "path": "", "message": "Unrecognized key: roles" }]
}
```

Exact zod wording can vary; clients use the stable code and paths. Unknown API paths return **404** `{ "error": "Resource not found", "code": "NOT_FOUND" }`. API misses never receive SPA HTML, including in production.

A write authenticated by the access or refresh cookie requires the configured `APP_URL` origin or a matching Referer. A missing or mismatched origin returns **403 BAD_ORIGIN**. Explicit Bearer and public credential requests work without either header. Stripe verifies the webhook signature against the raw body.

Malformed JSON returns **400 INVALID_JSON**, JSON over 64 KiB returns **400 BODY_TOO_LARGE**. Unexpected failures return **500 INTERNAL_ERROR**, with no stack or private provider message. `details` is validation-only; throttling uses `retryAfter` plus `Retry-After`, and changed cancellation previews use a dedicated `preview` field.

## Postman

Import the collection and `local.postman_environment.json`; start development and use the local base URL. The production environment intentionally has an empty baseUrl until a deployment exists. The local `appUrl` is the expected browser origin; set it to your deployed origin for production. `npm run test:postman` overrides baseUrl and appUrl with its own isolated server, so it never mutates a configured external database.

## GET /api/listings

Public; **200**. Query: `q` (trimmed text, at most 100 characters), `category` (one shared category label), `page` (integer ≥1, default 1), `limit` (integer 1–50, default 20). Unknown parameters, duplicate/non-scalar values and invalid bounds return **400 VALIDATION_ERROR** with validation details. Text search uses MongoDB's text index on title/city/region/country; category matches exactly. Ordering is published date descending, then ObjectId ascending for stable pages.

Example: `/api/listings?q=Berlin&category=City&page=1&limit=20`:

```json
{
  "data": [
    {
      "_id": "000000000000000000000416",
      "title": "Kreuzberg Canal Loft",
      "address": { "city": "Berlin", "region": "Berlin", "country": "Germany" },
      "pricePerNight": 11600
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 8
}
```

The example abbreviates `data`; the complete public listing also includes hostId, description, property/room type, categories, capacity, amenities, neighbourhood, approximate publicLocation, timezone, public photos, pricing, settings, houseRules, safety, ratingSummary and publishedAt. Photos contain url/widths/caption/order, never provider storage IDs. Lists contain only listed, undeleted properties belonging to active hosts; the same visibility rule applies to detail reads. No matches or an out-of-range page gives `data: []` with the correct total.

Seed photo URLs are same-origin `/uploads/seed-v1-<content-hash>/<width>.webp` files. `widths` maps actual pixel widths to URLs (400, 800 and a maximum of 1600; smaller originals are not enlarged). `GET /photo-credits` serves the bundled attribution as plain text for non-HTML clients (`Accept: text/plain`). Browser navigation (`Accept: text/html`) uses the accessible React credits page in the Traveling shell; production Express varies the response on `Accept`. Both routes return 200 for bundled resources; unknown upload files return 404. Normal seed startup and image delivery require no photo-provider request.

**Price migration from the lab:** top-level `pricePerNight` is preserved but now always integer minor units (4500 = USD 45.00). It equals `pricing.pricePerNight`; the UI alone formats currency. This endpoint provides base prices, not date-specific quotes; the quote endpoint arrives in Phase 3.

## GET /api/listings/:id

Public; no query parameters. **200** returns the full public listing. Example: `/api/listings/0000000000000000000003e9` returns Nile View Apartment at `pricePerNight: 4500`. Malformed IDs such as `abc` return **400** `{ "error": "Expected a valid ObjectId", "code": "INVALID_ID" }`. A valid but missing/nonpublic ID returns **404** `{ "error": "Listing not found", "code": "LISTING_NOT_FOUND" }`; unexpected query fields return **400 VALIDATION_ERROR**.

Neither list nor detail includes exact `location`, `address.line1`, `address.postalCode`, `checkInInstructions`, moderation fields or user secrets. Public coordinates are a deterministic 150–400 metre offset keyed by LOCATION_PRIVACY_SECRET. Private owner/admin draft reads below return the exact address and coordinates; confirmed-guest access arrives with bookings.

The Listings Postman folder checks seeded pagination, filtering, detail, private-field exclusions, cents, empty pages, 400 and 404 responses. The existing Platform folder remains cumulative.

## Authentication and cookies (Phase 2)

Send `Authorization: Bearer <token>` on protected routes or use the browser cookie jar. Both use the same JWT signature, expiry, active-session and account checks. Cookie-authenticated writes also verify Origin or Referer. Credential entry endpoints accept JSON directly. Successful registration and login return `{token,user}`. The user is an allowlisted profile and the refresh credential stays in an HttpOnly cookie.

| Method and path                                | Auth                    | Body / result                                                                                      | Status and errors                                                                                                   |
| ---------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| POST /api/auth/register                        | Public                  | `{name,email,password}` → `{token,user}`                                                           | 201 created. Existing email receives a generic 202 notice with no token. 400 for invalid input, 429 for rate limit. |
| POST /api/auth/login                           | Public                  | `{email,password}` → access JWT, safe user and cookies                                             | 200; 401 INVALID_CREDENTIALS; 403 ACCOUNT_SUSPENDED; 429 ACCOUNT_LOCKED or RATE_LIMITED                             |
| POST /api/auth/refresh                         | Refresh cookie          | Empty body → access JWT, safe user and rotated cookies                                             | 200; 401 INVALID_REFRESH / REFRESH_REUSE; 403 suspended; 429 IP limit                                               |
| POST /api/auth/logout                          | Bearer or access cookie | Empty body; revokes current family and clears both cookies                                         | 204; 401                                                                                                            |
| GET /api/auth/me                               | Bearer or access cookie | Safe current user, one indexed session-family lookup                                               | 200; 401 UNAUTHENTICATED / TOKEN_EXPIRED / SESSION_REVOKED; 403 suspended                                           |
| POST /api/auth/email-verification              | Bearer or access cookie | Empty body → `{message,retryAfter:60}`                                                             | 200; 401; 409 EMAIL_ALREADY_VERIFIED; 429 VERIFICATION_COOLDOWN / VERIFICATION_RATE_LIMIT                           |
| POST /api/auth/email-verification/confirmation | Public                  | `{token}` → verified user and session cookies                                                      | 200; 400 INVALID_TOKEN / validation; 403 suspended; 429 IP limit                                                    |
| POST /api/auth/password-reset                  | Public                  | `{email}` → `{message:"If an account exists, check your inbox for a password reset link"}`         | 200 regardless of existence; 400 validation; 429 IP limit                                                           |
| POST /api/auth/password-reset/confirmation     | Public                  | `{token,password}` → `{message:"Password reset. Sign in with your new password."}`; clears cookies | 200; 400 INVALID_TOKEN / validation; 403 suspended; 429 IP limit                                                    |

The 15-minute HS256 JWT is `ebd_at` (HttpOnly, SameSite=Lax, Path=/). The opaque 32-byte refresh token is `ebd_rt` (HttpOnly, SameSite=Lax, Path=/api/auth, sliding 30 days). Both are Secure in production. Registration deliberately sets neither cookie. Tokens are hashed with SHA-256 in MongoDB; raw token links appear only in delivered email, including the explicitly local development mailbox.

Passwords require at least 10 characters, at most 72 UTF-8 bytes, no email local-part (case-insensitive), and exclusion from the vendored top-1000 list plus documented `password123` supplement. Bcrypt cost is 12. Five consecutive failed logins lock an account for 15 minutes; successful login resets the count. Login allows 10 attempts/minute/IP; reset requests allow 5/hour/IP. Registration is additionally limited to 10/hour/IP, confirmation to 20/minute/IP, and refresh to 60/minute/IP. In-process IP windows reset on server restart; account lockout and resend throttling persist in MongoDB. A 429 includes integer `retryAfter` seconds and `Retry-After`.

Verification links expire after 24 hours; reset links after 30 minutes. They are single-use, consumed transactionally, and newer links invalidate previous links of the same type. Verification also signs in. Password reset revokes all sessions and outstanding tokens, clears lockout and sends a security email. Resend permits three resends per hour with a 60-second cooldown starting at signup delivery. Refresh reuse revokes the whole family and sends a security email; access authorization never caches session validity.

## Draft listing writes and private reads

Verified guests can use these endpoints before receiving the host role. Ownership is enforced in the service; admin can read/edit/delete a specific listing. The host role is granted by direct publication or the first approved publication (Phase 4).

| Method and path               | Input / result                                                                   | Status and errors                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| POST /api/listings            | Partial draft object, including `{}` → created private listing                   | 201; 400 validation; 401; 403 EMAIL_NOT_VERIFIED                                       |
| PATCH /api/listings/:id       | Partial draft object → updated private listing                                   | 200; 400 validation/INVALID_ID; 401; 403 verification/ownership; 404 LISTING_NOT_FOUND |
| DELETE /api/listings/:id      | Empty body; deletes draft or soft-deletes a listing with history                 | 204; 400 INVALID_ID/validation; 401; 403; 404; 409 LISTING_HAS_BOOKINGS                |
| GET /api/hosting/listings     | `page,limit` → `{data,page,limit,total}` for the current owner, including drafts | 200; 400 pagination; 401; 403 unverified                                               |
| GET /api/hosting/listings/:id | No query; owner/admin private detail for the draft editor                        | 200; 400 INVALID_ID/validation; 401; 403 verification/ownership; 404                   |

Example create: `{ "title": "Courtyard retreat", "description": "A quiet place to unwind", "pricePerNight": 8550, "propertyType": "apartment", "roomType": "entire" }`. The returned resource has `_id`, server-derived `hostId`, `status:"draft"`, defaults and `pricePerNight:8550`. PATCH `{ "pricing": { "cleaningFee": 1200 } }` preserves existing sibling pricing values. Conflicting top-level/nested nightly prices return 400. Prices are always integer minor units; the editor displays currency amounts and converts at its boundary.

Allowed fields and canonical bounds live in `shared/src/listingSchemas.js`: title ≤50, description ≤500; shared property/room/category/amenity enums; partial capacity/address/pricing/settings/houseRules/safety; valid IANA timezone; bounded GeoJSON coordinates; private check-in instructions ≤2,000. `hostId`, `status`, `ratingSummary`, IDs, publication/moderation/deletion metadata, public coordinates and photo-provider fields are discarded. Unrelated unknown fields and operator objects are rejected. Nested partial updates preserve siblings; merged min/max-night contradictions are rejected. Changing private coordinates recomputes the public offset.

Deletion is blocked by unexpired requests, live payment holds, or confirmed stays whose scheduled checkout is still future, including currently hosting stays. Expired deadlines are derived from the clock without a job. Any booking history requires soft deletion and keeps booked snapshots; with no history, deletion removes the listing and its blocks/price overrides. Edits cannot clear a suspension or alter booking snapshots. Booking fixtures and reservation API tests exercise these guards.

## GET /api/dev/mail

Development/test only; production returns 404 and never falls back to this storage. Query `page,limit` uses standard bounds. **200** `{data:[{_id,to,subject,html,text,createdAt}],page,limit,total}`; malformed pagination → **400**. This intentionally public local mailbox is visibly labelled in the UI, renders HTML in a sandboxed iframe without script or same-origin permission, and exposes explicit verification/reset links. SMTP configuration chooses Nodemailer instead; successful delivery is tested with an injected transport, while delivery failures log a redacted code and preserve registration/reset anti-enumeration responses.

## Role mode and admin foundation (Phase 2b)

`PATCH /api/users/me/mode` accepts `{ "mode": "traveling" | "hosting" }` and returns `{user}` including `preferredMode` and its explicit choice timestamp `modeChosenAt`. Authentication is required (401); hosting also requires verified email (403). It never grants a role. The saved mode is per user; an explicit safe return URL takes precedence at login. Admins without an explicit saved choice land on `/admin/users`; their saved traveling/hosting choice otherwise wins.

Every `/api/admin/*` request, including an unknown sub-route, requires an active authenticated admin (401 logged out/revoked; 403 wrong role) and verified email. Cookie-authenticated mutations require the normal Origin check. IDs and all body/query fields are strictly validated: malformed IDs → 400 INVALID_ID, missing resources → 404, conflicting states → 409. There is no arbitrary role-assignment API: direct or approved publication grants host, while only the CLI grants admin. Admins cannot suspend/reactivate themselves or another admin (403 ADMIN_PROTECTED); deleted accounts cannot change status (409 INVALID_USER_STATE).

| Method and path                                 | Input / result                                                                                          | Success |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------- |
| GET /api/admin/users                            | `q` literal name/email search, `role`, `status`, `page`, `limit`; safe user list                        | 200     |
| GET /api/admin/users/:id                        | Profile/roles, verification, status and suspension reason; no auth secrets                              | 200     |
| PATCH /api/admin/users/:id                      | `{status,reason}`; status is `active` or `suspended`; safe updated user                                 | 200     |
| GET /api/admin/users/:id/sessions               | `page,limit`; active sessions with ID, user agent and timestamps; no IP, hash or family credentials     | 200     |
| DELETE /api/admin/users/:id/sessions            | `{reason}`; revoke all active sessions, empty response                                                  | 204     |
| DELETE /api/admin/users/:id/sessions/:sessionId | `{reason}`; revoke that user's device family; wrong-user/missing session → 404                          | 204     |
| GET /api/admin/users/:id/notes                  | `page,limit`; private notes with text, actor ID and timestamp                                           | 200     |
| POST /api/admin/users/:id/notes                 | `{text}` (trimmed, 1–2,000 chars); returns created note                                                 | 201     |
| POST /api/admin/users/:id/password-reset        | `{reason}`; existing single-use email flow, no token in response; inactive account → 409                | 200     |
| GET /api/admin/listings                         | `q` literal title search, `status`, `hostId`, `page`, `limit`; non-deleted listing moderation summaries | 200     |
| PATCH /api/admin/listings/:id                   | `{suspended:boolean,reason}`; returns ID/title/resulting status                                         | 200     |
| GET /api/admin/audit-logs                       | `action,targetType,targetId,actorId,page,limit`; immutable administrative history                       | 200     |
| GET /api/admin/settings                         | Effective `{fees:{guestBps,hostBps,taxBps},announcement:{enabled,text},approvalRequired}`               | 200     |
| PATCH /api/admin/settings                       | Complete fees/announcement plus `reason`; returns effective settings                                    | 200     |

All lists use `{data,page,limit,total}`, default 20/max 50, sorted newest first with stable ID tie-break. Reasons are trimmed 3–500 characters. Fees are integer basis points in 0–10,000. Announcement text is plain text up to 500 characters and cannot be empty while enabled. Phase 4 also accepts the boolean `approvalRequired` toggle; omitting it preserves the current setting.

User suspension revokes sessions in the same transaction as the status and audit entry. Old access and refresh credentials fail immediately; reactivation allows new logins without reviving sessions. Public listing reads require both a listed, undeleted listing and an active host. Listing suspension remembers/restores the previous state independently of host suspension; it sends a host email after commit. Booking records/snapshots are unchanged. Durable in-app notifications accompany these implemented moderation events.

`/api/config` now includes `announcement` and reads current fees/banner from the MongoDB singleton, falling back to environment fee defaults plus a disabled empty announcement when no override exists. The UI refreshes config on focus and every 15 seconds. A host's draft pricing preview uses the shared integer-cent calculator and effective fees. Existing booked prices/terms remain immutable.

Each successful admin mutation appends one audit record in the same transaction (actor, action, target, reason, before/after, UTC time); rollback leaves neither mutation nor audit. Notes log their created note ID rather than duplicating private text. Reset audits never contain tokens. Existing admin overrides of another owner's draft edit/delete also append audit entries with their fixed correction/deletion purpose. Regular own-listing actions remain ordinary hosting actions. All email delivery happens after commit via the existing adapter.

### Phase 3 — discovery, availability and quotes

All four endpoints below are public for every identity. Active listed properties with active hosts only; drafts, deleted/suspended listings and inactive hosts return 404. Responses never include exact location, street/postcode, instructions, host email or storage IDs.

- `GET /api/listings`: retains `q`, `category`, `page=1`, `limit=20` (max 50). Adds paired `checkIn/checkOut`, `adults=1` (1–16), `children=0` (0–15), `infants=0` and `pets=0` (0–5), `minPrice/maxPrice` (integer cents), `roomType`, `propertyType`, minimum `bedrooms/beds/bathrooms`, comma-separated `amenities`, `instantBook=true|false`, `superhost=true|false`, `bbox=west,south,east,north`, and `sort=recommended|price_asc|price_desc|rating|newest`. Returns `{data,page,limit,total}`. With dates every row includes `quote`; unavailable/min-max-night/capacity/pet/advance/window mismatches are removed before pagination. Price filters/sorts use discounted accommodation divided by nights with dates, base nightly price without. Recommended uses rating × log1p(review count), then publication recency and ID. `bbox` queries the indexed, offset `publicLocation`, never exact coordinates.
- `GET /api/listings/destinations?q=ber` → `200 {"data":["Berlin"]}`. Case-insensitive substring suggestions from distinct listed city, region and country values. No third-party request.
- `GET /api/listings/:id/calendar?from=2026-12-01&to=2026-12-04` → `200 {"from":"2026-12-01","to":"2026-12-04","data":[{"date":"2026-12-01","available":true,"price":4500},...]}`. `[from,to)` contains 1–366 nights. Each price includes the nightly override or weekend price; stay discounts/fees belong to the quote. Live holds, bookings, blocks, listing-local advance notice and booking window make nights unavailable. Expired holds are ignored on read; history is retained.
- `GET /api/listings/:id/quote?checkIn=2026-12-01&checkOut=2026-12-04&adults=2&children=0&infants=0&pets=0` → `200 {nights,perNight:[{date,price}],accommodation,lengthDiscount,promotion?,discounted,cleaningFee,guestServiceFee,taxes,total,hostServiceFee,hostPayout}`. Integer cents; effective platform fees and the shared pricing engine are authoritative. Only adults + children count against overnight capacity. This read does not hold inventory.

Quote errors: `409 DATES_UNAVAILABLE`; `400 MIN_NIGHTS`, `MAX_NIGHTS`, `CAPACITY_EXCEEDED`, `PETS_NOT_ALLOWED`, `ADVANCE_NOTICE`, `OUTSIDE_BOOKING_WINDOW`. Invalid/partial/reversed/>366-night ranges, unknown filters and malformed bbox are `400 VALIDATION_ERROR`; malformed IDs are `400 INVALID_ID`, missing/nonpublic IDs `404 LISTING_NOT_FOUND`. Errors have the standard `{error,code}` body, with `details` only for schema validation.

Detail reads additionally return an allowlisted `host` summary (firstName, avatar URL, joinedAt, hostingSince, superhost, responseRate or null). A successful detail read sets anonymous `ebd_visitor` (HttpOnly, SameSite=Lax, Secure in production); its keyed hash, never its raw value, deduplicates one view per listing/UTC day. Hash records expire after three days; daily aggregate counts persist. Neither collection is a public endpoint.

### Phase 4 hosting, photos and availability

All writes use shared strict zod schemas. Listing ownership is checked in services; verified admins can perform audited overrides. Draft onboarding, photos, publication and token generation permit verified owners who have never hosted. Calendar management additionally requires host/admin. Every response is `no-store`; token query strings are excluded from request logs.

| Method and resource                            | Input / result                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/listings/:id/photos`                | Multipart field `photo`, one JPEG/PNG/WebP ≤8 MiB; 201 owner listing. At most 30 photos. Actual sharp decoding rejects spoofed formats, animation and excessive pixel dimensions; all derivatives have metadata stripped. 400 `INVALID_PHOTO`/`PHOTO_LIMIT`, 403 `UPLOADS_DISABLED` in production without Cloudinary.              |
| `PATCH /api/listings/:id/photos`               | `{photos:[{id,caption}]}` includes every existing photo exactly once; first is cover; 200 owner listing. 400 `INVALID_PHOTO_ORDER`.                                                                                                                                                                                                |
| `DELETE /api/listings/:id/photos/:photoId`     | 204 with no body; 404 `PHOTO_NOT_FOUND`. Published listings retain ≥5 photos. Shared seed assets are never removed.                                                                                                                                                                                                                |
| `POST /api/listings/:id/publication`           | Empty body; 201 `{listing,user}`. 400 `LISTING_INCOMPLETE` includes all missing `{step,path,message}` entries. Direct publication grants host and saves hosting mode; approval-required publication becomes private `pending_review` until approval. 409 for already submitted/published or suspended listings.                    |
| `DELETE /api/listings/:id/publication`         | Empty body; 204 with no body; changes status to `unlisted`; existing bookings are retained. Suspensions require admin restoration.                                                                                                                                                                                                 |
| `GET /api/hosting/listings/:id/calendar`       | `start,end` date-only, checkout-exclusive, 1–366 nights. Owner/admin only plus host role (admins exempt). Returns title, listingId, isOwner, local today and nights with kind, price, customPrice, readOnly, bookingId and booked guest first name. Owners link to host reservations; admin overrides link to the authorized trip. |
| `PUT /api/listings/:id/calendar`               | `{start,end,action,price?}`; action `block`, `unblock`, `price`, `reset_price`; price integer cents. 200 updated range; 400 past/invalid range, 409 booked/live-held nights. No past inventory or booking snapshots are edited.                                                                                                    |
| `GET /api/hosting/calendar`                    | Same range plus standard page/limit; host/admin own listings only, paginated rows.                                                                                                                                                                                                                                                 |
| `POST /api/listings/:id/calendar-token`        | Empty body; 201 `{url}`. Generates 32 random bytes, stores SHA-256 only, revokes the old token immediately. Owner/admin, including verified draft owners.                                                                                                                                                                          |
| `GET /api/listings/:id/calendar.ics?token=…`   | No session required; exact 64-character hex token. 200 `text/calendar`, one stable all-day event per booked/blocked night, exclusive DTEND. No holds, identities, exact address or instructions. Missing/malformed token 400; invalid/revoked/deleted listing 404.                                                                 |
| `GET /api/geocode?q=…`                         | Verified user; 3–250 characters; explicit Find on map only. Returns `{label,latitude,longitude}[]`. Cached, serialized to ≤1 upstream request/sec with configured contact User-Agent. 503 disabled/unavailable retains manual pin fallback.                                                                                        |
| `GET /api/admin/listing-reviews`               | Admin only; standard pagination; pending listings with private review details.                                                                                                                                                                                                                                                     |
| `POST /api/admin/listing-reviews/:id/decision` | `{decision:"approve"                                                                                                                                                                                                                                                                                                               | "reject",reason}` (3–500 characters), 200 owner-format listing. Approve revalidates and grants host/hosting mode transactionally; reject returns draft and visible feedback. 409 stale review/inactive owner. Every decision is audited in the same transaction. |
| `PATCH /api/admin/settings`                    | Existing fees/announcement/reason plus optional boolean `approvalRequired`; omitted toggle preserves current setting. Public config includes the effective flag; default false.                                                                                                                                                    |

Owner listings include photo IDs, `quality:{score,checklist}`, `missingSteps` and review feedback, never storage IDs or calendar hashes. Editing a pending submission withdraws it to draft so the changed content must be resubmitted. Listed edits must preserve completeness. Amenities/categories are optional; categories are capped at three. Completeness requires property/room type, exact address+pin+timezone, capacity, five photos, title/description, positive nightly price, rules and safety declarations. Empty required fields return links to the corresponding wizard step. Quality recommendations use the documented shared weights and do not change publication requirements.

## Phase 5 — reservations, payments and trip experience

The mounted metadata now also includes `bookingRoutes.js` and `bookingExperienceRoutes.js`. All routes below accept an active Bearer or cookie session unless noted. Every input uses shared zod schemas; ObjectId errors are 400 `INVALID_ID`, missing resources 404, unrelated participants 403. Lists use `{ data, page, limit, total }` (default 20/max 50), except cursor-based messages. Monetary fields are integer minor units.

| Method and path                                        | Authorization / input                                                                                                                                    | Success and notable errors                                                                                                                                                                                                                                  |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/bookings`                                   | Verified; `Idempotency-Key` (8–128 letters/digits/underscore/hyphen); `listingId, checkIn, checkOut, adults, children?, infants?, pets?, messageToHost?` | 201 booking; server ignores client totals/snapshots/roles. Message required for request listings. 403 self-booking; 409 dates/rules/deadline/idempotency conflict                                                                                           |
| `GET /api/bookings`                                    | Self; `role=guest\|host`, `tab=upcoming\|past\|cancelled\|pending\|current\|completed`, pagination. `role=host` requires actual host role                | 200 paginated bookings; expiry derived before return                                                                                                                                                                                                        |
| `GET /api/bookings/:id`                                | Participant or admin                                                                                                                                     | 200 safe booking plus participant profiles and conversationId. Exact address/location/instructions/guidebook only owner/admin or currently confirmed verified guest                                                                                         |
| `POST /api/bookings/:id/decision`                      | Verified owning host; `{ decision: "accept"\|"decline", message? }`                                                                                      | 200 booking; accept reserves nights atomically, 409 if taken or no longer requested                                                                                                                                                                         |
| `POST /api/bookings/:id/withdrawal`                    | Verified owning guest; empty body                                                                                                                        | 200 withdrawn booking; 409 if no longer requested                                                                                                                                                                                                           |
| `POST /api/bookings/:id/payment`                       | Verified owning guest; empty body and Idempotency-Key                                                                                                    | 201 `{ bookingId, provider, paymentId, clientSecret?, status, amount, currency, holdExpiresAt }`; clientSecret appears only here. Same key returns same payment; conflicting key 409                                                                        |
| `POST /api/payments/simulated/:paymentId/confirmation` | Verified owning guest; `{ cardNumber }`; simulated provider only                                                                                         | 200 booking for 4242424242424242; 402 PAYMENT_DECLINED for 4000000000000002, 402 INSUFFICIENT_FUNDS for 4000000000009995; any other number 400. Spaces accepted. Cards never persisted/logged                                                               |
| `POST /api/payments/webhook`                           | Public signed Stripe raw body; mounted before JSON/origin middleware                                                                                     | 200 `{ received:true }`; bad signature/live events/identity/amount/currency mismatch 400; unavailable simulated-mode webhook 404. Duplicate events are acknowledged after atomic effects/marker commit                                                      |
| `GET /api/bookings/:id/cancellation`                   | Guest/host participant; no body                                                                                                                          | 200 `{ version, policy, currency, actor, paid, accommodation, cleaningFee, guestServiceFee, taxes, amount, hostAdjustment }`; illegal state/check-in cutoff 409                                                                                             |
| `POST /api/bookings/:id/cancellation`                  | Same participant; `{ version, reason }`, reason 3–1000 chars                                                                                             | 200 booking; stale preview 409 REFUND_PREVIEW_CHANGED with fresh `preview` field, never validation `details`. Failed provider refund 500 REFUND_FAILED leaves booking unchanged. Admin cancellation tools belong to Phase 8                                 |
| `GET /api/bookings/:id/receipt`                        | Participant/admin                                                                                                                                        | 200 immutable booked terms/price, method, paidAt/refunds; unpaid 409 PAYMENT_REQUIRED. Owner/admin additionally receives booking ledger entries                                                                                                             |
| `GET /api/payments`                                    | Self guest history; pagination                                                                                                                           | 200 paid bookings/refunds and receipt IDs                                                                                                                                                                                                                   |
| `GET /api/bookings/:id/guest-reviews`                  | Verified owning host; pagination                                                                                                                         | 200 published, non-hidden host-to-guest reviews with author first name, overall rating/comment/publishedAt, total and average (null if none). Review writing and publication are documented in Phase 6 below                                                |
| `GET /api/conversations/:id/messages`                  | Strict participant (admin has no override); `before?` ObjectId, `limit?` max50                                                                           | 200 `{ data, nextCursor, conversationId }`, oldest-to-newest within page; nextCursor loads older page                                                                                                                                                       |
| `POST /api/conversations/:id/messages`                 | Verified strict participant; `{ body }` 1–2000 chars                                                                                                     | 201 message; 30 messages/min/user then 429. Contact masked unless the relationship has a currently confirmed stay. Scoped reservation conversation only; full inbox remains Phase 7                                                                         |
| `GET /api/hosting/listings/:id/guidebook`              | Verified owner/admin, including draft owner                                                                                                              | 200 `{ listingId, title, guidebook }`; unrelated 403                                                                                                                                                                                                        |
| `PUT /api/listings/:id/guidebook`                      | Same; `wifiName, wifiPassword` ≤100, `houseManual, recommendations` ≤5000; all default empty                                                             | 200 updated guidebook; admin edits audited without private contents                                                                                                                                                                                         |
| `GET /api/notifications`                               | Self; pagination                                                                                                                                         | 200 safe notification list                                                                                                                                                                                                                                  |
| `GET /api/notifications/unread-count`                  | Self                                                                                                                                                     | 200 `{ count, messages, total }`                                                                                                                                                                                                                            |
| `POST /api/notifications/read`                         | Self; `{ ids:[...] }` max50 or `{ all:true }`, mutually exclusive                                                                                        | 200 `{ updated }`; any absent/foreign ID → 404 `NOTIFICATION_NOT_FOUND`, with no partial update; duplicate owned IDs are idempotent                                                                                                                         |
| `POST /api/reports`                                    | Verified; `targetType=listing\|user\|message\|review`, targetId, optional authorized bookingId, reason enum, details 10–2000 chars                       | 201 `{ _id,status,createdAt }`; inconsistent booking/target 400, unrelated booking or conversation 403. Authorized historical booking context permits soft-deleted listing targets. Published review targets are supported; report handling remains Phase 8 |
| `GET /api/admin/users/:id/bookings`                    | Verified admin; `role=guest\|host`, pagination                                                                                                           | 200 all booking states for User 360; absent user404, nonadmin403                                                                                                                                                                                            |

Only booking creation and payment initiation use Idempotency-Key. Other writes use guarded current status/revision. Status/history, inventory, durable notifications/system messages and ledger effects commit together. Socket/email delivery occurs after commit and does not determine success. Stripe provider operations have stable idempotency keys; a failed database commit can safely retry the provider operation. No generic operation store or reconciliation worker is introduced.

Instant holds last 15 minutes; requests expire after 24 hours without holding nights; accepted requests hold for 24 hours. Every deadline is capped at the immutable scheduled check-in instant. Scheduled local times become UTC instants using the listing timezone, including DST; guest cancellation closes at check-in. Only a verified late payment on an expired hold can recover eligible nights. Otherwise the payment is refunded, the terminal state stays terminal, and history records LATE_PAYMENT_REFUNDED.

Refunds use discounted accommodation and proportional tax, recompute the fee on retained host revenue, and record the exact reduction in host payout as a negative adjustment. Pending provider refunds are explicitly marked pending in refunds/receipts. Earnings transition at check-in +24h/+72h, independently of checkout; reads and hourly jobs reconcile them. Every-minute expiry and hourly completion jobs are idempotent.

Socket.IO authenticates the same access cookie/session family at handshake, joins only the user's `user:<id>` and `session:<familyId>` rooms, rechecks incoming packets and disconnects at token expiry/revocation. Events: `booking:updated { bookingId,status }`, `notification:new` safe notification. Phase 7 adds a participant-checked conversation room join action (see below). The browser refetches on events, reconnect and focus, with polling for pending reservations.

## Phase 6 — reviews, wishlists, profiles

All lists use `{data,page,limit,total}` (default 20, max 50). IDs are validated before service access: malformed → 400 `INVALID_ID`, missing resource → 404. Mutations retain the existing origin check. Profile and wishlist writes require a session; reviews and responses also require verified email. No administrator override exists for another person's wishlist or review authorship.

| Method and path                                 | Input / access                                                               | Result                                                                                                                                                                                                                                                              |
| ----------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/listings/:id/reviews`                 | Public listing; pagination                                                   | 200 published, non-hidden guest reviews, newest first                                                                                                                                                                                                               |
| `GET /api/users/:id/reviews`                    | Public active user; pagination                                               | 200 published reviews received, from both guests and hosts                                                                                                                                                                                                          |
| `GET /api/bookings/:id/reviews`                 | Verified booking guest or host                                               | 200 `{booking,direction,closesAt,eligible,reason,ownReview}`; only the caller's own private review is included                                                                                                                                                      |
| `POST /api/bookings/:id/reviews`                | Same participant; `{ratings,comment}`                                        | 201 created review. Guest ratings require integer overall plus cleanliness, accuracy, checkIn, communication, location, value (1–5); host ratings require only overall. Comment 20–1,000 chars. 403 before completion/at or after deadline; 409 duplicate direction |
| `POST /api/reviews/:id/response`                | Verified original host with host role; `{text}` 1–1,000 chars                | 201 review with public response; 404 unpublished/hidden/missing, 403 wrong host/direction, 409 second response                                                                                                                                                      |
| `GET /api/hosting/reviews`                      | Verified host; pagination and `tab=received` (default), `pending`, `written` | 200 received published reviews; eligible completed bookings to review; or own host reviews (including private submissions)                                                                                                                                          |
| `GET /api/wishlists`                            | Signed-in user; pagination                                                   | 200 own summaries: `_id,name,listingIds,count,cover,createdAt`                                                                                                                                                                                                      |
| `POST /api/wishlists`                           | Signed-in user; `{name}` 1–60 chars                                          | 201 empty private wishlist                                                                                                                                                                                                                                          |
| `GET /api/wishlists/:id`                        | Owner; pagination                                                            | 200 `{wishlist,data,page,limit,total,unavailableCount,unavailableListingIds}`; data contains public listing/map DTOs only                                                                                                                                           |
| `PATCH /api/wishlists/:id`                      | Owner; `{name}`                                                              | 200 renamed summary                                                                                                                                                                                                                                                 |
| `DELETE /api/wishlists/:id`                     | Owner                                                                        | 204                                                                                                                                                                                                                                                                 |
| `PUT /api/wishlists/:id/listings/:listingId`    | Owner; currently public listing                                              | 200 summary; adding again is idempotent                                                                                                                                                                                                                             |
| `DELETE /api/wishlists/:id/listings/:listingId` | Owner                                                                        | 204; removing again is idempotent; unavailable listings can still be removed                                                                                                                                                                                        |
| `GET /api/users/:id`                            | Public active user                                                           | 200 public profile: names, photo URL, bio, languages, home city, joined timestamp, boolean email verification/host/Superhost badges; excludes email, credentials, roles, sessions and storage identifiers                                                           |
| `GET /api/users/:id/listings`                   | Public active user; pagination                                               | 200 their currently public listings, excluding unlisted/suspended/deleted places                                                                                                                                                                                    |
| `PATCH /api/users/me`                           | Session; any nonempty subset of `firstName,lastName,bio,languages,homeCity`  | 200 `{user}` safe self DTO; strict schema rejects protected fields; bio ≤500, names/city ≤100, ≤20 unique language names ≤50                                                                                                                                        |
| `PUT /api/users/me/avatar`                      | Session; multipart field `photo`, JPEG/PNG/WebP ≤8 MB                        | 200 `{user}`; decoded/re-encoded 400×400 square WebP without metadata. 400 missing/invalid bytes, 413 too large, 403 production uploads disabled without Cloudinary                                                                                                 |

Both review directions are unique per booking. Submission increments the booking revision inside a MongoDB transaction, serializing concurrent submissions with the hourly job and reads. The second submission, or the first read/job at the 14-day deadline, publishes pending reviews, recomputes all listing averages and inserts publication/receipt notifications in the same transaction. Retries do not duplicate notifications; socket/email delivery happens after commit and respects review-email preferences. Public reads never disclose another participant's unpublished content or submission status. Published review DTOs contain the author’s public name/photo, ratings/comment, timestamps and optional host response. Listings with fewer than three published guest reviews display **New**.

`POST /api/reports` now accepts `targetType: "review"` for published, non-hidden reviews. Existing verified-user rules, reason enum and 10–2,000 character details apply. Profile reporting uses the existing `user` target. Moderation is documented in Phase 8 below.

The cumulative collection includes 49 Phase 6 requests covering every new endpoint, private/public reads, strict input, multipart avatar, double-blind submission/publication, duplicate responses, role/owner boundaries and wishlist CRUD/idempotency. Clock-boundary and transaction races are exercised in integration tests.

## Phase 7 — inbox, host messaging and notification preferences

All routes require a session; sending/inquiries require verified email, and host tools require verified host role. Conversation access is participant-only with no administrator override. Shared strict zod schemas reject unknown fields. List pagination remains default20/max50; malformed IDs return400 and missing resources404.

| Method and path                                | Input                                                    | Result / access                                                                                                                                          |
| ---------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/conversations`                       | Pagination; `role=all` (default), `guest`, `host`        | 200 own relationships with participant avatar/name, safe listing summary, latest preview/time, viewerRole, unread and contactAllowed                     |
| `POST /api/conversations`                      | `{listingId,message}`; trimmed message1–2000             | 201 `{_id,message}` creates/reuses unique listing/guest relationship and sends inquiry; self403, unavailable listing404; shared30/min/user send limit429 |
| `GET /api/conversations/:id`                   | Participant                                              | 200 summary plus safe guest profile and active/latest `booking` or null                                                                                  |
| `GET /api/conversations/:id/messages`          | Participant; `before` ObjectId, `limit`20/max50          | 200 chronological `{data,nextCursor,limit,conversationId}`; only safe persisted bodies and read timestamps                                               |
| `POST /api/conversations/:id/messages`         | Verified participant; `{body}`1–2000                     | 201 safe message; shared30/min/user send limit429                                                                                                        |
| `POST /api/conversations/:id/read`             | Participant; empty object                                | 200 `{conversationId,readAt}`; atomically clears own unread, marks incoming text seen and associated new-message notifications read                      |
| `GET /api/users/me/notification-preferences`   | Self                                                     | 200 `{booking,messages,reviews}` booleans, default true                                                                                                  |
| `PATCH /api/users/me/notification-preferences` | Same three booleans, all required                        | 200 saved preferences; `security` and other unknown keys 400                                                                                             |
| `GET /api/hosting/quick-replies`               | Host; pagination                                         | 200 own saved replies                                                                                                                                    |
| `POST /api/hosting/quick-replies`              | Host; `{name,body}`; name 1–80, body 1–2000              | 201 reply; only `{guestFirstName}`, `{checkIn}`, `{listingTitle}` placeholders; unknown/unbalanced braces 400                                            |
| `PATCH /api/hosting/quick-replies/:id`         | Owner; same complete fields                              | 200 reply; another host 403                                                                                                                              |
| `DELETE /api/hosting/quick-replies/:id`        | Owner; empty object                                      | 204; scheduled occurrences retain their snapshots                                                                                                        |
| `POST /api/hosting/quick-replies/:id/preview`  | Owner; `{conversationId}`, actual hosting participant    | 200 `{name,body}` with actual guest/stay substitutions and applicable masking; substituted body over 2,000 returns 400                                   |
| `GET /api/hosting/scheduled-messages`          | Host; pagination, `tab=upcoming` (default) or `history`  | 200 own pending or terminal occurrences with saved body/time, booking code/title and status                                                              |
| `POST /api/hosting/scheduled-messages/preview` | Host; `{bookingId,quickReplyId,daysBefore}` integer 0–30 | 200 substituted text, UTC scheduledFor and previewVersion; own upcoming confirmed booking and active verified guest required 409                         |
| `POST /api/hosting/scheduled-messages`         | Same plus returned 64-hex `previewVersion`               | 201 durable occurrence; stale preview 409 `SCHEDULE_PREVIEW_CHANGED`, duplicate 409 `SCHEDULE_EXISTS`, past send time 409 `SCHEDULE_IN_PAST`             |
| `DELETE /api/hosting/scheduled-messages/:id`   | Owner; empty object                                      | 204 pending→cancelled; terminal 409 `SCHEDULE_NOT_PENDING`; other host 403                                                                               |

`GET /api/notifications/unread-count` now returns `{count,messages,total}`: unread notifications, unread conversation messages and their sum. Existing notification list and mark-one/all routes are unchanged. Message reads clear the associated new-message alerts; reading a bell alert alone does not claim the message was seen.

OQ-46: the conversation represents a listing/guest relationship. Its panel queries all related bookings, preferring the earliest active upcoming/current booking and otherwise the latest booking. A confirmed **or completed** booking permits newly sent contact information. Earlier masked text is stored only in masked form and never reconstructed in API responses, previews, emails or sockets.

Socket.IO retains Phase 5 cookie/session handshake, packet authorization, expiry and user/session rooms. `conversation:join(id,ack)` checks a valid ID and participant membership; replies `{joined:true}` or `{error,code,status}`. `conversation:leave(id)` leaves that room. `message:new` carries the safe message DTO to both participant user rooms; `conversation:read` carries conversationId/readerId/readAt; `unread:counts {refresh:true}` requests authoritative refetch. `booking:updated` and `notification:new` remain. Clients refetch on reconnect/focus and use BroadcastChannel for cross-tab mutation invalidation.

Message creation, conversation counters, durable notification and email-throttle claim commit together. OQ-47 throttle timestamps live on the conversation, separately per recipient; no-open-socket recipients with message email enabled may receive at most one email per 15 minutes, including concurrent sends and process restarts. Delivery occurs after commit and failure leaves durable state intact. Booking/review email respects its category preferences; security emails are mandatory. Existing listing suspension/restoration/review and password-reset/session-reuse events now also persist in-app notifications. Listing workflow types add `listing_restored`, `listing_approved`, `listing_rejected`; report moderation also produces durable notifications; review reminders remain P2.

Scheduling uses listing-local check-in time N calendar days before arrival, converted through the existing DST-aware helper. The saved body and unique booking/template/UTC-occurrence key remain after template edits or deletion. The minute job rechecks booking, host/guest status and verification, participant identities and host role. Ineligible messages become suppressed; only authorized confirmed guests receive private text. Transactional booking revisions and occurrence status serialize worker retries with cancellation, preventing duplicate durable sends. History preserves sent/cancelled/suppressed rows.

## Phase 8 — host operations and admin reporting

All routes below accept Bearer or cookie sessions, strict shared zod validation and standard error/pagination envelopes. Host routes require a verified **host**; admin alone does not grant host reporting. Admin routes require admin. Lists default to 20, maximum 50. Malformed IDs return 400, absent resources 404; stale actions return 409. No payment provider identifiers, secrets or bank details are returned. Moderation reads the stored message body; contact details masked at send time are never reconstructed.

| Method and path                                 | Input                                                                                 | Result                                                                                                                                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET `/api/hosting/today`                        | none                                                                                  | Action queues, request deadlines, local today/tomorrow arrivals/departures, current/upcoming stays, unanswered guest messages, review tasks, recent reviews, Superhost progress |
| GET `/api/hosting/earnings`                     | `year`, owned `listingId`, page/limit                                                 | Signed ledger totals/YTD, twelve monthly buckets and per-booking rows                                                                                                           |
| GET `/api/hosting/earnings.csv`                 | Same period/listing filters                                                           | All filtered booking rows, integer cents, escaped CSV                                                                                                                           |
| GET `/api/hosting/insights`                     | `days=30\|90`, owned `listingId`, page/limit                                          | Historical occupancy, views, conversion, nightly rate and rating trend per listing                                                                                              |
| GET `/api/hosting/insights.csv`                 | Same period/listing filters                                                           | All filtered listing metrics                                                                                                                                                    |
| GET/PATCH `/api/hosting/payouts`                | PATCH `{method:"demo_wallet"\|"demo_transfer",schedule:"daily"\|"weekly"\|"monthly"}` | Private simulated preferences; unknown fields such as bank details rejected                                                                                                     |
| GET `/api/admin/stats`                          | none                                                                                  | Dashboard metrics for last 30 UTC dates including today                                                                                                                         |
| GET `/api/admin/analytics`                      | Optional paired `from`, `to` inclusive; maximum 366 days                              | KPIs, daily series, top cities, rates; null means No data                                                                                                                       |
| GET `/api/admin/analytics.csv`                  | Same date filters                                                                     | Daily series underlying the charts, integer cents                                                                                                                               |
| GET `/api/admin/bookings`                       | `q` code/guest/host, status, page/limit                                               | Safe booking summaries and participants                                                                                                                                         |
| GET `/api/admin/bookings/:id`                   | ObjectId                                                                              | Booking/payment context, revision, refunded/pending and remaining paid                                                                                                          |
| GET/POST `/api/admin/bookings/:id/cancellation` | POST `{version,reason}` from preview                                                  | Full **remaining** refund, cancellation, ledger adjustment and audit; 200                                                                                                       |
| POST `/api/admin/bookings/:id/refunds`          | `{amount,expectedRevision,reason}`; positive integer cents                            | 201 provider outcome (`pending`, `succeeded`, `failed`, `canceled`), remaining paid and new revision                                                                            |
| GET `/api/admin/users/:id/payments`             | page/limit                                                                            | Payments/refunds as guest or host                                                                                                                                               |
| GET `/api/admin/users/:id/reports`              | `relation=filed\|against`, page/limit                                                 | Filed reports or reports against the user and their content                                                                                                                     |
| GET `/api/admin/reports`                        | status, targetType, page/limit                                                        | Report queue including resolved/dismissed history                                                                                                                               |
| GET `/api/admin/reports/:id`                    | ObjectId                                                                              | Authorized target context, reporter, booking context and moderation state                                                                                                       |
| PATCH `/api/admin/reports/:id`                  | `{status:"resolved"\|"dismissed",reason}`                                             | Atomic decision, audit and notification/email to reporter                                                                                                                       |
| POST `/api/admin/reports/:id/moderation`        | `{action:"apply"\|"restore",reason}`                                                  | Reversible listing/user suspension or review/message hiding; audit before/after                                                                                                 |

### Reporting definitions and reconciliation

Earnings select bookings by **check-in year** and optional owned listing. Each signed ledger entry appears once: pending entries before scheduled check-in are `upcoming`; other entries retain pending/available/paid_out. Monthly totals use the booking's check-in month. Net equals earnings plus negative adjustments (and any failed-refund reversal). YTD includes check-in dates through today, within the selected year. Ledger transitions remain +24/+72 hours after check-in; simulated preferences do not change them.

Insights use the last 30/90 complete UTC dates, ending before today. The API defaults to 30 days; the UI initially selects 90 days to show the longer history. Bookable nights begin at initial publication and exclude retained host blocks; booked nights come from retained reservation history. No historical availability snapshot is invented. Occupancy is booked/bookable; conversion is bookings created in the period that ever confirmed and were paid, divided by daily views. Nightly rate is discounted accommodation allocated to occupied nights from the immutable per-night snapshot, divided by occupied nights. Rating trends average visible published guest reviews by publication month. Empty denominators are null. Daily view aggregates contain no visitor identity; hashed first-party visitor deduplication records expire after three days.

Admin analytics use the **booking-created cohort** for the selected inclusive UTC dates. GMV is captured snapshot total; refunds include succeeded and pending amounts; net = GMV − refunds; host balance sums signed ledger entries for those bookings. Daily series and top cities use the same cohort. Cancellations count confirmed bookings subsequently cancelled; conversion divides ever-confirmed bookings by period views. New users are registrations in the period; active listings are current discoverable listings from active hosts. These definitions intentionally do not imply cash-settlement dates or unique-view attribution. Charts, tables and CSV use these same service results.

Goodwill uses the remaining host ledger balance proportionally to the remaining paid amount, rounding once; a final full refund closes the ledger exactly. Revision locking and stable provider keys prevent concurrent/stale over-refunds. Pending amounts reserve the cap; failed/canceled attempts do not. Signed Stripe `refund.updated`/`refund.failed` events settle pending outcomes; failed pending refunds reverse their ledger adjustment once. Delayed events cannot regress a final outcome. Cancellation previews subtract prior refunds and adjustments. Cancelling an ongoing stay releases nights from the current listing-local date onward; earlier occupied nights remain available to historical calendars and occupancy reports (OQ-48).

Superhost recomputes daily and on stale public reads; booking/review changes invalidate the stored progress. Trailing 365 elapsed days include boundary instants. Completed stays use scheduled checkout; confirmed reservations use confirmation time; host cancellations are from that confirmed cohort. Response eligibility includes answered requests and unanswered requests whose 24-hour deadline passed, excluding withdrawn unanswered requests. Visible published guest reviews supply ratings. All five thresholds must pass; zero denominators show No data.

Moderation preserves existing bookings and prior listing status. A report-owned marker prevents restore from overwriting an independent later action. User suspension revokes sessions and hides discovery without rewriting individual listings. Hidden messages retain their stored contact mask. Closing a report does not silently undo its moderation action. Admin notes, payment internals and report context remain private.

## Advanced authentication (Phase 9)

`GET /api/config` exposes `googleClientId` and `features.google`; no private provider credentials. Automated verification injects a Google verifier and never calls Google. The production adapter verifies the ID token signature, expiry and audience using Google's library; the service also checks the configured audience and verified email. Google IDs are matched first, then normalized email. A verified password account retains its password when linked. An unverified account takeover removes its password and all pending/enabled 2FA, revokes every session and invalidates verification/reset/challenge tokens. Google-only accounts set their first password through the existing reset-email flow.

All protected operations require an active session. Strict shared schemas reject unknown input keys. IDs, pagination and error bodies use the common API contract. `GET /auth/security` is the self-only status endpoint used by Login & security; User 360 exposes only `{ twoFactorEnabled, googleLinked }` under `security`, never secrets, backup codes or their hashes.

| Method and path under `/api`      | Input / permission                                                                                                       | Success                                                                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/google`               | `{ credential }`, Google ID token; 10/min/IP                                                                             | `200 { token, user }` and session cookies, or a 2FA challenge                                                                                                   |
| `POST /auth/login/2fa`            | `{ challengeToken, code }`; 6-digit TOTP or 16 hexadecimal backup characters (optional hyphens); 10/min/IP               | `200 { token, user }` and session cookies                                                                                                                       |
| `GET /auth/security`              | Signed in, self                                                                                                          | `200 { hasPassword, googleLinked, twoFactorEnabled, backupCodesRemaining, recentlyAuthenticated }`                                                              |
| `POST /auth/reauthentication`     | Exactly one of `{ password }` or `{ credential }`; also `code` when 2FA is enabled; 5/min/user                           | `200 { message }`; current session family gets a new authentication timestamp                                                                                   |
| `PATCH /auth/password`            | Recent authentication; `{ currentPassword, password }`; shared password rules, 5/min/user                                | `200 { message }`; other session families and outstanding auth tokens revoked, security email sent                                                              |
| `GET /auth/sessions?page=&limit=` | Self; standard pagination                                                                                                | `200 { data, page, limit, total }`, active unexpired devices                                                                                                    |
| `DELETE /auth/sessions/:id`       | Self-owned session ID                                                                                                    | `204`; its entire refresh family is revoked; current-device cookies cleared if applicable                                                                       |
| `DELETE /auth/sessions`           | Self                                                                                                                     | `204`; all other device families revoked                                                                                                                        |
| `POST /auth/2fa/setup`            | Verified, recent authentication; empty body; 5/min/user                                                                  | `201 { secret, otpauthUri, qrCode, expiresAt }`; PNG data URL, pending setup expires after ten minutes                                                          |
| `POST /auth/2fa`                  | Verified, recent authentication; `{ code }`; valid pending TOTP setup; 10/min/user                                       | `201 { backupCodes }`; ten codes shown once; other devices and old auth tokens revoked; security email                                                          |
| `DELETE /auth/2fa`                | Recent authentication; `{ password }` for password accounts or `{ code }` with TOTP for Google-only accounts; 5/min/user | `204`; clears all factor data, revokes other devices and auth tokens, emails user                                                                               |
| `POST /auth/2fa/backup-codes`     | Recent authentication, enabled 2FA; empty body; 5/min/user                                                               | `201 { backupCodes }`; ten new one-time codes replace all old codes; security email                                                                             |
| `POST /auth/google-link`          | Recent authentication; `{ credential }` for the same verified email; 5/min/user                                          | `200 { user, message }`; security email; takeover rules apply                                                                                                   |
| `DELETE /auth/google-link`        | Recent authentication, password already set; empty body; 5/min/user                                                      | `204`; unlink notification                                                                                                                                      |
| `DELETE /admin/users/:id/2fa`     | Verified admin, recent authentication, `{ reason }`                                                                      | `204`; clears all target factor data and tokens, revokes **all** target sessions, sends mandatory recovery email and atomically records `user.two-factor.reset` |

A password/Google login for an enabled account returns only `200 { twoFactorRequired: true, challengeToken }` and clears authentication cookies. The JWT lasts five minutes, has a separate audience and a stored hashed nonce. It cannot authenticate API calls. Challenges are single-use; five wrong attempts consume the challenge. Backup consumption and successful challenge/session creation are one transaction, including concurrent requests. TOTP allows one 30-second step of clock skew. Codes are not logged. The client keeps setup/backup results only in component memory; copies/downloads are explicit user actions.

Recent authentication means less than ten minutes since sign-in or explicit reauthentication. Refresh rotation preserves this timestamp. The same middleware protects all factor changes, Google link/unlink, password change and admin factor recovery. Reauthentication requires the established second factor (an unused backup code is accepted); confirming it does not automatically resubmit a sensitive UI action. The user reviews and submits again. Revocation also disconnects affected Socket.IO session rooms. Device records contain browser, operating system, device label, masked `approximateIp`, original `createdAt`, `authenticatedAt`, `lastUsedAt`, expiry and `current`, without raw IP/refresh hashes. Last activity is updated by the same indexed lookup that authorizes an access token.

Notable errors: `400 VALIDATION_ERROR` / `INVALID_ID`; `401 INVALID_GOOGLE_TOKEN`, `INVALID_TWO_FACTOR_CODE`, `INVALID_CHALLENGE` or `INVALID_CREDENTIALS`; `403 EMAIL_NOT_VERIFIED`, `GOOGLE_EMAIL_MISMATCH` or `RECENT_AUTH_REQUIRED`; `404 SESSION_NOT_FOUND` / `USER_NOT_FOUND`; `409 GOOGLE_DISABLED`, `GOOGLE_ALREADY_LINKED`, `GOOGLE_LINK_CONFLICT`, `PASSWORD_REQUIRED`, `PASSWORD_RESET_REQUIRED`, `TWO_FACTOR_ENABLED`, `TWO_FACTOR_DISABLED`, `TWO_FACTOR_SETUP_EXPIRED` or `TWO_FACTOR_KEY_UNAVAILABLE`; `429 CHALLENGE_LOCKED` / normal endpoint rate limit. An encryption-key mismatch instructs the user to use a backup code or request support recovery; it never reveals ciphertext or keys.

## Endpoint contracts

The following canonical list is checked against [the actual mounting registry](../backend/routes/registry.js) by [apiDocumentation.test.js](../backend/test/unit/apiDocumentation.test.js). All 140 implemented method/path pairs are included, including development-only mail and the separately mounted raw webhook. P2 routes in SPEC are not mounted.

Every contract states access, parameters, an example request/response and errors. Postman `{{variables}}` identify values obtained from earlier requests; run the local collection in order or replace them with your own resource IDs, future dates and one-use tokens. Response examples come from disposable fixtures, have arrays abbreviated to one item and omit one-use credentials/email content; timestamps/IDs are examples. Login and refresh also set HttpOnly cookies. Examples omit reusable credentials. Full shapes and domain-specific behavior are explained above. Empty bodies are written `{}`; DELETE 204 has no response body. JSON writes use `Content-Type: application/json`.

Field constraints below come from the shared validated schemas. Custom refinements (date order, password strength, exclusive authentication choices, publication completeness and financial/state rules) additionally apply; no client-computed price, owner, role or aggregate is trusted. Unknown query fields fail validation; documented protected listing fields are discarded by their allowlist. Pagination defaults to page 1 / limit 20 with maximum 50. All errors use the common envelope described above.

### DELETE /api/admin/users/:id/2fa

**Access:** Authenticated, email-verified admin; full authentication within ten minutes.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/admin/users/00000000000000000000002e/2fa
Origin: https://<your-app-origin>
Content-Type: application/json

{"reason": "Lost device; identity confirmed through support."}
```

Validated body fields:

- `reason`: string (required), minLength 3, maxLength 500

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 RECENT_AUTH_REQUIRED; 403 (covered by Postman: Guest cannot reset 2FA as admin); 400 (covered by Postman: Reset requires a reason); 409 (covered by Postman: Repeated recovery conflicts). Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/admin/users/:id/sessions

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/admin/users/{{adminTargetId}}/sessions
Origin: https://<your-app-origin>
Content-Type: application/json

{"reason": "Postman support review"}
```

Validated body fields:

- `reason`: string (required), minLength 3, maxLength 500

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/admin/users/:id/sessions/:sessionId

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId); `sessionId` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/admin/users/{{adminTargetId}}/sessions/{{adminDeviceId}}
Origin: https://<your-app-origin>
Content-Type: application/json

{"reason": "Postman support review"}
```

Validated body fields:

- `reason`: string (required), minLength 3, maxLength 500

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 404 (covered by Postman: Missing device is refused). Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/auth/2fa

**Access:** Authenticated; full authentication within ten minutes; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
DELETE /api/auth/2fa
Origin: https://<your-app-origin>
Content-Type: application/json

{"password": "Cobalt!Lock602"}
```

Validated body fields:

- `password`: string, minLength 1, maxLength 200
- `code`: string

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 RECENT_AUTH_REQUIRED; 429 for rate limiting or account lockout. Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/auth/google-link

**Access:** Authenticated; full authentication within ten minutes; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
DELETE /api/auth/google-link
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 RECENT_AUTH_REQUIRED; 429 for rate limiting or account lockout. Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/auth/sessions

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
DELETE /api/auth/sessions
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/auth/sessions/:id

**Access:** Authenticated; caller account only.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/auth/sessions/{{p9Session}}
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Malformed session id); 404 (covered by Postman: Missing session). Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/hosting/quick-replies/:id

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/hosting/quick-replies/{{phase7Reply}}
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 404 (covered by Postman: Missing quick reply). Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/hosting/scheduled-messages/:id

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/hosting/scheduled-messages/{{phase7Schedule}}
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 409 (covered by Postman: Repeated cancellation conflicts). Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/listings/:id

**Access:** Authenticated, email verified; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/listings/{{draftId}}
Origin: https://<your-app-origin>
```

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 404 (covered by Postman: Delete missing draft). Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/listings/:id/photos/:photoId

**Access:** Authenticated, email verified; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId); `photoId` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/listings/{{listingId}}/photos/{{photoId}}
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 204 — no body.

Removes the listing reference; only independently owned upload assets are deleted. Published listings must retain at least five photos (400 LISTING_INCOMPLETE); absent photo is 404 PHOTO_NOT_FOUND.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Reject invalid photo deletion id). Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/listings/:id/publication

**Access:** Authenticated, email verified; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/listings/{{hostingId}}/publication
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/wishlists/:id

**Access:** Authenticated; caller owns the wishlist (no admin bypass).

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/wishlists/{{phase6Wishlist}}
Origin: https://<your-app-origin>
```

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### DELETE /api/wishlists/:id/listings/:listingId

**Access:** Authenticated; caller owns the wishlist (no admin bypass).

**Parameters:** `id` path parameter (ObjectId); `listingId` path parameter (ObjectId). No query parameters.

**Request:**

```http
DELETE /api/wishlists/{{phase6Wishlist}}/listings/0000000000000000000003e9
Origin: https://<your-app-origin>
```

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/analytics

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. Query fields:

- `from`: string
- `to`: string

**Request:**

```http
GET /api/admin/analytics
```

**Response:** 200.

```json
{
  "from": "2026-10-03",
  "to": "2026-11-01",
  "currency": "USD",
  "users": 2,
  "activeListings": 52,
  "totals": {
    "bookings": 12,
    "confirmed": 10,
    "cancellations": 3,
    "gmv": 328944,
    "refunds": 103040,
    "net": 225904,
    "hostNet": 195649,
    "views": 40743
  },
  "cancellationRate": 0.3,
  "conversion": 0.0002454409346390791,
  "series": [
    {
      "date": "2026-10-03",
      "bookings": 0,
      "confirmed": 0,
      "cancellations": 0,
      "gmv": 0,
      "refunds": 0,
      "net": 0,
      "hostNet": 0,
      "views": 1419
    }
  ],
  "cities": [
    {
      "city": "Cairo",
      "bookings": 7,
      "confirmed": 7,
      "cancellations": 1,
      "gmv": 200704,
      "refunds": 17360,
      "net": 183344,
      "hostNet": 158789,
      "views": 0
    }
  ]
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Anonymous analytics denied); 403 (covered by Postman: Host denied analytics). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/analytics.csv

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. Query fields:

- `from`: string
- `to`: string

**Request:**

```http
GET /api/admin/analytics.csv
```

**Response:** 200.

```text
"date","bookings","confirmed","cancellations","gmv","refunds","net","hostNet","views"
"2026-10-03","0","0","0","0","0","0","0","1419"
"2026-10-04","0","0","0","0","0","0","0","1412"
"2026-10-05","0","0","0","0","0","0","0","1405"
"2026-10-06","0","0","0","0","0","0","0","1398"
"2026-10-07","1","1","0","17360","0","17360","15035","1391"
"2026-10-08","0","0","0","0","0","0","0","1384"
"2026-10-09","0","0","0","0","0","0","0","1377"
"2026-10-10","0","0","0","0","0","0","0","1408"
"2026-10-11","0","0","0","0","0","0","0","1401"
"2026-10-12","0","0","0","0","0","0","0","1432"
"2026-10-13","0","0","0","0","0","0","0","1425"
"2026-10-14","0","0","0","0","0","0","0","1418"
"2026-10-15","0","0","0","0","0","0","0","1411"
"2026-10-16","0","0","0","0","0","0","0","1404"
"2026-10-17","0","0","0","0","0","0","0","1397"
"2026-10-18","0","0","0","0","0","0","0","1390"
"2026-10-19","0","0","0","0","0","0","0","1383"
"2026-10-20","2","2","0","87920","0","87920","76145","1414"
"2026-10-21","1","1","0","42560","0","42560","36860","1407"
"2026-10-22","1","1","0","17696","0","17696","15326","1400"
"2026-10-23","1","1","0","43008","0","43008","37248","1393"
"2026-10-24","0","0","0","0","0","0","0","1386"
"2026-10-25","0","0","0","0","0","0","0","1417"
"2026-10-26","0","0","0","0","0","0","0","1410"
"2026-10-27","0","0","0","0","0","0","0","1441"
"2026-10-28","0","0","0","0","0","0","0","1434"
"2026-10-29","0","0","0","0","0","0","0","1427"
"2026-10-30","0","0","0","0","0","0","0","1382"
"2026-10-31","0","0","0","0","0","0","0","1375"
"2026-11-01","6","4","3","120400","103040","17360","15035","2"

```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/audit-logs

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `action`: string, maxLength 100
- `targetType`: "user" / "listing" / "settings" / "booking" / "report" / "review" / "message"
- `targetId`: string, maxLength 100
- `actorId`: string

**Request:**

```http
GET /api/admin/audit-logs?targetType=user&targetId={{adminTargetId}}
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770b2531f3918185f9bf9",
      "actorId": "000000000000000000000003",
      "action": "user.status",
      "targetType": "user",
      "targetId": "000000000000000000000001",
      "reason": "Postman support review",
      "before": {
        "status": "suspended"
      },
      "after": {
        "status": "active"
      },
      "createdAt": "2026-11-01T17:02:42.743Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 7
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 VALIDATION_ERROR (covered by Postman: Reject $gt filter /admin/audit-logs); 400 VALIDATION_ERROR (covered by Postman: Reject $ne filter /admin/audit-logs). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/bookings

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `q`: string, maxLength 100
- `status`: "requested" / "pending_payment" / "confirmed" / "completed" / "expired" / "declined" / "withdrawn" / "cancelled_by_guest" / "cancelled_by_host" / "cancelled_by_admin"

**Request:**

```http
GET /api/admin/bookings?q=Salma
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770ec531f3918185f9d09",
      "code": "EBD-4E1AD0CBD0",
      "listingId": "0000000000000000000003eb",
      "guestId": "000000000000000000000001",
      "hostId": "000000000000000000000002",
      "type": "request",
      "status": "withdrawn",
      "checkIn": "2027-02-19",
      "checkOut": "2027-02-22",
      "nights": 3,
      "guests": {
        "adults": 2,
        "children": 0,
        "infants": 0,
        "pets": 0
      },
      "priceSnapshot": {
        "nights": 3,
        "perNight": [
          {
            "date": "2027-02-19",
            "price": 6900
          }
        ],
        "accommodation": 20000,
        "lengthDiscount": 0,
        "discounted": 20000,
        "cleaningFee": 2000,
        "guestServiceFee": 2640,
        "taxes": 0,
        "total": 24640,
        "hostServiceFee": 660,
        "hostPayout": 21340,
        "currency": "USD",
        "fees": {
          "guestBps": 1200,
          "hostBps": 300,
          "taxBps": 0
        }
      },
      "policySnapshot": "strict",
      "messageToHost": "We hope to enjoy a quiet oasis weekend.",
      "requestExpiresAt": "2026-11-02T17:03:40.303Z",
      "statusHistory": [
        {
          "status": "requested",
          "at": "2026-11-01T17:03:40.303Z",
          "by": "000000000000000000000001"
        }
      ],
      "createdAt": "2026-11-01T17:03:40.306Z",
      "bookedTerms": {
        "title": "Desert Eco-Lodge",
        "photos": ["/uploads/seed-v1-c24bec53b7d17729af037c8a/1024.webp"],
        "timezone": "Africa/Cairo",
        "checkInFrom": "15:00",
        "checkInTo": "22:00",
        "checkOut": "11:00",
        "scheduledCheckInAt": "2027-02-19T13:00:00.000Z",
        "scheduledCheckOutAt": "2027-02-22T09:00:00.000Z",
        "address": {
          "line1": "12 Demo Lane",
          "city": "Siwa",
          "region": "Matrouh",
          "country": "Egypt",
          "postalCode": "11511"
        },
        "location": {
          "type": "Point",
          "coordinates": [25.5182476550598]
        }
      },
      "payment": {},
      "refunds": [],
      "canCancel": false,
      "contactSupport": false,
      "guest": {
        "_id": "000000000000000000000001",
        "firstName": "Nour",
        "lastName": "Adel"
      },
      "host": {
        "_id": "000000000000000000000002",
        "firstName": "Salma",
        "lastName": "Hassan"
      }
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 40
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Host denied bookings); 400 VALIDATION_ERROR (covered by Postman: Reject $gt filter /admin/bookings); 400 VALIDATION_ERROR (covered by Postman: Reject $ne filter /admin/bookings). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/bookings/:id

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/admin/bookings/0000000000000000000128e2
```

**Response:** 200.

```json
{
  "_id": "0000000000000000000128e2",
  "code": "EBD-TODAY02",
  "listingId": "0000000000000000000003ed",
  "guestId": "000000000000000000000011",
  "hostId": "000000000000000000000002",
  "type": "request",
  "status": "confirmed",
  "checkIn": "2026-11-02",
  "checkOut": "2026-11-05",
  "nights": 3,
  "guests": {
    "adults": 2,
    "children": 0,
    "infants": 0,
    "pets": 0
  },
  "priceSnapshot": {
    "nights": 3,
    "perNight": [
      {
        "date": "2026-11-02",
        "price": 11800
      }
    ],
    "accommodation": 35400,
    "lengthDiscount": 0,
    "discounted": 35400,
    "cleaningFee": 3000,
    "guestServiceFee": 4608,
    "taxes": 0,
    "total": 43008,
    "hostServiceFee": 1152,
    "hostPayout": 37248,
    "currency": "USD",
    "fees": {
      "guestBps": 1200,
      "hostBps": 300,
      "taxBps": 0
    }
  },
  "policySnapshot": "moderate",
  "messageToHost": "We are looking forward to our visit. Could you recommend somewhere nearby for breakfast?",
  "statusHistory": [
    {
      "status": "requested",
      "at": "2026-10-23T13:00:00.000Z",
      "by": "000000000000000000000011"
    }
  ],
  "createdAt": "2026-10-23T13:00:00.000Z",
  "bookedTerms": {
    "title": "Maadi Jacaranda Garden",
    "photos": ["/uploads/seed-v1-3e103d477110ce4646d05e54/1024.webp"],
    "timezone": "Africa/Cairo",
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "scheduledCheckInAt": "2026-11-02T13:00:00.000Z",
    "scheduledCheckOutAt": "2026-11-05T09:00:00.000Z",
    "address": {
      "line1": "14 Demo Lane",
      "city": "Cairo",
      "region": "Cairo",
      "country": "Egypt",
      "postalCode": "11511"
    },
    "location": {
      "type": "Point",
      "coordinates": [31.256472410726367]
    }
  },
  "payment": {
    "provider": "simulated",
    "status": "succeeded",
    "paidAt": "2026-10-23T14:00:00.000Z",
    "method": "Simulated test card"
  },
  "refunds": [],
  "canCancel": true,
  "contactSupport": false,
  "listingUnavailable": false,
  "guest": {
    "_id": "000000000000000000000011",
    "firstName": "Dina",
    "lastName": "Bauch",
    "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
    "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
    "languages": ["English"],
    "createdAt": "2025-11-01T17:02:19.366Z"
  },
  "host": {
    "_id": "000000000000000000000002",
    "firstName": "Salma",
    "lastName": "Hassan",
    "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
    "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
    "languages": ["English"],
    "createdAt": "2025-11-01T17:02:19.366Z"
  },
  "conversationId": "6ae770a8530dd956f061f772",
  "guidebook": {},
  "checkInInstructions": "Private demo instructions: meet your host at the entrance.",
  "revision": 0,
  "refunded": 0,
  "remainingPaid": 43008
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/bookings/:id/cancellation

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/admin/bookings/0000000000000000000128e2/cancellation
```

**Response:** 200.

```json
{
  "alreadyRefunded": 1000,
  "policy": "moderate",
  "currency": "USD",
  "accommodation": 34400,
  "cleaningFee": 3000,
  "guestServiceFee": 4608,
  "taxes": 0,
  "amount": 42008,
  "hostAdjustment": -36382,
  "paid": true,
  "actor": "admin",
  "version": "a7855695071a57cea3c213bf3c4e4e64c8eef61b4509564638a13a4492e15be3"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/listing-reviews

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/admin/listing-reviews
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "000000000000000000000415",
      "hostId": "000000000000000000000006",
      "status": "pending_review",
      "quality": {
        "score": 60,
        "checklist": [
          {
            "step": "photos",
            "label": "Add at least 8 photos",
            "weight": 20,
            "complete": true
          }
        ]
      },
      "missingSteps": [],
      "pricePerNight": 7300,
      "title": "Aswan Henna House",
      "description": "Two private bedrooms share a colourful sitting room and shaded courtyard. Your private room has its own bathroom. The courtyard and lounge are shared with other guests; your host is happy to share local tips. Set in Gharb Soheil, Aswan.",
      "propertyType": "guesthouse",
      "roomType": "private",
      "categories": ["Nile views"],
      "capacity": {
        "guests": 4,
        "bedrooms": 2,
        "beds": 2,
        "bathrooms": 1
      },
      "amenities": ["wifi"],
      "address": {
        "line1": "54 Demo Lane",
        "city": "Aswan",
        "region": "Aswan",
        "country": "Egypt",
        "postalCode": "11511"
      },
      "neighbourhood": "Gharb Soheil",
      "location": {
        "type": "Point",
        "coordinates": [32.86917882965009]
      },
      "publicLocation": {
        "type": "Point",
        "coordinates": [32.87039186560867]
      },
      "timezone": "Africa/Cairo",
      "pricing": {
        "pricePerNight": 7300,
        "weekendPrice": 8200,
        "cleaningFee": 0,
        "weeklyDiscountBps": 1500,
        "monthlyDiscountBps": 2000
      },
      "settings": {
        "instantBook": false,
        "minNights": 2,
        "maxNights": 90,
        "advanceNoticeDays": 0,
        "bookingWindowMonths": 12,
        "checkInFrom": "15:00",
        "checkInTo": "22:00",
        "checkOut": "11:00",
        "cancellationPolicy": "strict"
      },
      "houseRules": {
        "pets": true,
        "smoking": false,
        "events": false,
        "quietHours": "22:00–08:00",
        "additional": "Please respect the neighbours."
      },
      "safety": {
        "smokeAlarm": true,
        "carbonMonoxideAlarm": false,
        "exteriorCamera": false,
        "cameraDetails": ""
      },
      "ratingSummary": {
        "avg": 4.5,
        "count": 2,
        "categories": {
          "cleanliness": 3.5,
          "accuracy": 5,
          "checkIn": 3.5,
          "communication": 5,
          "location": 4.5,
          "value": 4.5
        }
      },
      "publishedAt": "2026-02-07T13:00:00.000Z",
      "createdAt": "2026-02-06T13:00:00.000Z",
      "updatedAt": "2026-11-01T17:02:33.329Z",
      "checkInInstructions": "Private demo instructions: meet your host at the entrance.",
      "photos": [
        {
          "_id": "0000000000000000000028c8",
          "url": "/uploads/seed-v1-3aaddfdaf495e2edaee8f9d6/1024.webp",
          "widths": {
            "400": "/uploads/seed-v1-3aaddfdaf495e2edaee8f9d6/400.webp",
            "800": "/uploads/seed-v1-3aaddfdaf495e2edaee8f9d6/800.webp",
            "1024": "/uploads/seed-v1-3aaddfdaf495e2edaee8f9d6/1024.webp"
          },
          "caption": "Blue-and-white guesthouse courtyard with a pool",
          "order": 0
        }
      ]
    }
  ],
  "total": 2,
  "page": 1,
  "limit": 20
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/listings

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `q`: string, maxLength 100
- `hostId`: string
- `status`: "draft" / "pending_review" / "listed" / "unlisted" / "suspended"

**Request:**

```http
GET /api/admin/listings?q=Nile%20View%20Apartment&status=listed
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "0000000000000000000003e9",
      "hostId": "000000000000000000000002",
      "status": "listed",
      "title": "Nile View Apartment",
      "address": {
        "city": "Cairo"
      },
      "pricing": {
        "pricePerNight": 4500
      },
      "createdAt": "2026-08-17T12:00:00.000Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 VALIDATION_ERROR (covered by Postman: Reject $gt filter /admin/listings); 400 VALIDATION_ERROR (covered by Postman: Reject $ne filter /admin/listings). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/reports

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `status`: "open" / "resolved" / "dismissed"
- `targetType`: "listing" / "user" / "review" / "message"

**Request:**

```http
GET /api/admin/reports
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770f4531f3918185f9d25",
      "reporterId": "000000000000000000000001",
      "targetType": "review",
      "targetId": "6ae770ef531f3918185f9d18",
      "reason": "other",
      "details": "Please review the wording of this feedback.",
      "status": "open",
      "createdAt": "2026-11-01T17:03:48.176Z",
      "updatedAt": "2026-11-01T17:03:48.176Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 8
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Host denied reports). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/reports/:id

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/admin/reports/0000000000000000000130b2
```

**Response:** 200.

```json
{
  "_id": "0000000000000000000130b2",
  "reporterId": "000000000000000000000002",
  "targetType": "review",
  "targetId": "000000000000000000011d28",
  "bookingId": "000000000000000000011558",
  "reason": "other",
  "details": "Please review this feedback for relevance to the completed stay.",
  "status": "open",
  "createdAt": "2026-11-01T17:02:33.247Z",
  "updatedAt": "2026-11-01T17:02:33.247Z",
  "__v": 0,
  "target": {
    "_id": "000000000000000000011d28",
    "listingId": "0000000000000000000003e9",
    "authorId": "000000000000000000000010",
    "subjectUserId": "000000000000000000000002",
    "direction": "guest_to_listing",
    "ratings": {
      "overall": 4,
      "cleanliness": 5,
      "accuracy": 4,
      "checkIn": 5,
      "communication": 5,
      "location": 4,
      "value": 5
    },
    "comment": "The apartment was spotless and the arrival instructions were easy to follow. We enjoyed having cafés within walking distance.",
    "publishedAt": "2026-10-03T08:00:00.000Z"
  },
  "reporter": {
    "_id": "000000000000000000000002",
    "firstName": "Salma",
    "lastName": "Hassan"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Bad report ID); 404 (covered by Postman: Missing report). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/settings

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/admin/settings
```

**Response:** 200.

```json
{
  "approvalRequired": false,
  "fees": {
    "guestBps": 1200,
    "hostBps": 300,
    "taxBps": 0
  },
  "announcement": {
    "enabled": false,
    "text": "<omitted one-time or email content>"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/stats

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/admin/stats
```

**Response:** 200.

```json
{
  "from": "2026-10-03",
  "to": "2026-11-01",
  "currency": "USD",
  "users": 2,
  "activeListings": 52,
  "totals": {
    "bookings": 12,
    "confirmed": 10,
    "cancellations": 3,
    "gmv": 328944,
    "refunds": 103040,
    "net": 225904,
    "hostNet": 195649,
    "views": 40743
  },
  "cancellationRate": 0.3,
  "conversion": 0.0002454409346390791,
  "series": [
    {
      "date": "2026-10-03",
      "bookings": 0,
      "confirmed": 0,
      "cancellations": 0,
      "gmv": 0,
      "refunds": 0,
      "net": 0,
      "hostNet": 0,
      "views": 1419
    }
  ],
  "cities": [
    {
      "city": "Cairo",
      "bookings": 7,
      "confirmed": 7,
      "cancellations": 1,
      "gmv": 200704,
      "refunds": 17360,
      "net": 183344,
      "hostNet": 158789,
      "views": 0
    }
  ]
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Host denied stats). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/users

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `q`: string, maxLength 100
- `role`: "guest" / "host" / "admin"
- `status`: "active" / "suspended" / "deleted"

**Request:**

```http
GET /api/admin/users?q=guest%40ebdbnb.test&role=guest&status=active
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "000000000000000000000001",
      "firstName": "Nour",
      "lastName": "Adel",
      "email": "guest@ebdbnb.test",
      "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
      "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
      "languages": ["English"],
      "roles": ["guest"],
      "status": "active",
      "preferredMode": "traveling",
      "notificationPrefs": {
        "booking": true,
        "messages": true,
        "reviews": true
      },
      "hostStats": {
        "averageRating": null,
        "cancellationRate": null,
        "superhost": false,
        "cancellationCount": 0
      },
      "createdAt": "2025-11-01T17:02:19.366Z",
      "updatedAt": "2026-11-01T17:02:19.366Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Admin requires authentication); 403 (covered by Postman: Host cannot administer); 400 VALIDATION_ERROR (covered by Postman: Reject $gt filter /admin/users); 400 VALIDATION_ERROR (covered by Postman: Reject $ne filter /admin/users). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/users/:id

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/admin/users/{{adminTargetId}}
```

**Response:** 200.

```json
{
  "_id": "000000000000000000000001",
  "firstName": "Nour",
  "lastName": "Adel",
  "email": "guest@ebdbnb.test",
  "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
  "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
  "languages": ["English"],
  "roles": ["guest"],
  "status": "active",
  "preferredMode": "traveling",
  "notificationPrefs": {
    "booking": true,
    "messages": true,
    "reviews": true
  },
  "hostStats": {
    "averageRating": null,
    "cancellationRate": null,
    "superhost": false,
    "cancellationCount": 0
  },
  "createdAt": "2025-11-01T17:02:19.366Z",
  "updatedAt": "2026-11-01T17:02:19.366Z",
  "security": {
    "twoFactorEnabled": false,
    "googleLinked": false
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/users/:id/bookings

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `role`: "guest" / "host", default "guest"

**Request:**

```http
GET /api/admin/users/000000000000000000000001/bookings?role=guest&page=1&limit=20
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770ec531f3918185f9d09",
      "code": "EBD-4E1AD0CBD0",
      "listingId": "0000000000000000000003eb",
      "guestId": "000000000000000000000001",
      "hostId": "000000000000000000000002",
      "type": "request",
      "status": "withdrawn",
      "checkIn": "2027-02-19",
      "checkOut": "2027-02-22",
      "nights": 3,
      "guests": {
        "adults": 2,
        "children": 0,
        "infants": 0,
        "pets": 0
      },
      "priceSnapshot": {
        "nights": 3,
        "perNight": [
          {
            "date": "2027-02-19",
            "price": 6900
          }
        ],
        "accommodation": 20000,
        "lengthDiscount": 0,
        "discounted": 20000,
        "cleaningFee": 2000,
        "guestServiceFee": 2640,
        "taxes": 0,
        "total": 24640,
        "hostServiceFee": 660,
        "hostPayout": 21340,
        "currency": "USD",
        "fees": {
          "guestBps": 1200,
          "hostBps": 300,
          "taxBps": 0
        }
      },
      "policySnapshot": "strict",
      "messageToHost": "We hope to enjoy a quiet oasis weekend.",
      "requestExpiresAt": "2026-11-02T17:03:40.303Z",
      "statusHistory": [
        {
          "status": "requested",
          "at": "2026-11-01T17:03:40.303Z",
          "by": "000000000000000000000001"
        }
      ],
      "createdAt": "2026-11-01T17:03:40.306Z",
      "bookedTerms": {
        "title": "Desert Eco-Lodge",
        "photos": ["/uploads/seed-v1-c24bec53b7d17729af037c8a/1024.webp"],
        "timezone": "Africa/Cairo",
        "checkInFrom": "15:00",
        "checkInTo": "22:00",
        "checkOut": "11:00",
        "scheduledCheckInAt": "2027-02-19T13:00:00.000Z",
        "scheduledCheckOutAt": "2027-02-22T09:00:00.000Z",
        "address": {
          "line1": "12 Demo Lane",
          "city": "Siwa",
          "region": "Matrouh",
          "country": "Egypt",
          "postalCode": "11511"
        },
        "location": {
          "type": "Point",
          "coordinates": [25.5182476550598]
        }
      },
      "payment": {},
      "refunds": [],
      "canCancel": false,
      "contactSupport": false
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 8
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Guest cannot read admin booking sections). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/users/:id/notes

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/admin/users/{{adminTargetId}}/notes
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770b1531f3918185f9bea",
      "actorId": "000000000000000000000003",
      "text": "<omitted one-time or email content>",
      "createdAt": "2026-11-01T17:02:41.966Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 2
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/users/:id/payments

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/admin/users/000000000000000000000001/payments
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770bc531f3918185f9ce5",
      "code": "EBD-4955B0560B",
      "listingId": "0000000000000000000003eb",
      "guestId": "000000000000000000000001",
      "hostId": "000000000000000000000002",
      "type": "request",
      "status": "cancelled_by_host",
      "checkIn": "2027-02-19",
      "checkOut": "2027-02-22",
      "nights": 3,
      "guests": {
        "adults": 2,
        "children": 0,
        "infants": 0,
        "pets": 0
      },
      "priceSnapshot": {
        "nights": 3,
        "perNight": [
          {
            "date": "2027-02-19",
            "price": 6900
          }
        ],
        "accommodation": 20000,
        "lengthDiscount": 0,
        "discounted": 20000,
        "cleaningFee": 2000,
        "guestServiceFee": 2640,
        "taxes": 0,
        "total": 24640,
        "hostServiceFee": 660,
        "hostPayout": 21340,
        "currency": "USD",
        "fees": {
          "guestBps": 1200,
          "hostBps": 300,
          "taxBps": 0
        }
      },
      "policySnapshot": "strict",
      "messageToHost": "We hope to enjoy a quiet oasis weekend.",
      "holdExpiresAt": "2026-11-02T17:03:37.460Z",
      "requestExpiresAt": "2026-11-02T17:02:52.046Z",
      "statusHistory": [
        {
          "status": "requested",
          "at": "2026-11-01T17:02:52.046Z",
          "by": "000000000000000000000001"
        }
      ],
      "createdAt": "2026-11-01T17:02:52.049Z",
      "cancellation": {
        "by": "000000000000000000000002",
        "at": "2026-11-01T17:03:39.742Z",
        "reason": "Urgent maintenance at the property.",
        "refundAmount": 24640
      },
      "bookedTerms": {
        "title": "Desert Eco-Lodge",
        "photos": ["/uploads/seed-v1-c24bec53b7d17729af037c8a/1024.webp"],
        "timezone": "Africa/Cairo",
        "checkInFrom": "15:00",
        "checkInTo": "22:00",
        "checkOut": "11:00",
        "scheduledCheckInAt": "2027-02-19T13:00:00.000Z",
        "scheduledCheckOutAt": "2027-02-22T09:00:00.000Z",
        "address": {
          "line1": "12 Demo Lane",
          "city": "Siwa",
          "region": "Matrouh",
          "country": "Egypt",
          "postalCode": "11511"
        },
        "location": {
          "type": "Point",
          "coordinates": [25.5182476550598]
        }
      },
      "payment": {
        "provider": "simulated",
        "status": "refunded",
        "paidAt": "2026-11-01T17:03:38.310Z",
        "method": "Simulated test card"
      },
      "refunds": [
        {
          "amount": 24640,
          "at": "2026-11-01T17:03:39.742Z",
          "reason": "Urgent maintenance at the property.",
          "status": "succeeded"
        }
      ],
      "canCancel": false,
      "contactSupport": false,
      "refunded": 24640,
      "net": 0
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 6
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/users/:id/reports

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `relation`: "filed" / "against", default "filed"

**Request:**

```http
GET /api/admin/users/000000000000000000000001/reports?relation=filed
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770f4531f3918185f9d25",
      "reporterId": "000000000000000000000001",
      "targetType": "review",
      "targetId": "6ae770ef531f3918185f9d18",
      "reason": "other",
      "details": "Please review the wording of this feedback.",
      "status": "open",
      "createdAt": "2026-11-01T17:03:48.176Z",
      "updatedAt": "2026-11-01T17:03:48.176Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 5
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/admin/users/:id/sessions

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/admin/users/{{adminTargetId}}/sessions
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770b0531f3918185f9be7",
      "device": "Computer",
      "browser": "Unknown browser",
      "operatingSystem": "Unknown system",
      "approximateIp": "127.0.0.x",
      "createdAt": "2026-11-01T17:02:40.266Z",
      "authenticatedAt": "2026-11-01T17:02:40.266Z",
      "lastUsedAt": "2026-11-01T17:02:40.266Z",
      "expiresAt": "2026-12-01T17:02:40.266Z",
      "current": false,
      "userAgent": "PostmanRuntime/7.39.1"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/auth/me

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/auth/me
```

**Response:** 200.

```json
{
  "user": {
    "_id": "6ae770ab531f3918185f9bd4",
    "firstName": "Postman",
    "lastName": "Guest",
    "email": "postman-phase2@example.test",
    "emailVerifiedAt": "2026-11-01T17:02:37.359Z",
    "bio": "",
    "languages": [],
    "roles": ["guest"],
    "status": "active",
    "preferredMode": "traveling",
    "notificationPrefs": {
      "booking": true,
      "messages": true,
      "reviews": true
    },
    "hostStats": {
      "averageRating": null,
      "cancellationRate": null,
      "superhost": false,
      "cancellationCount": 0
    },
    "createdAt": "2026-11-01T17:02:35.845Z",
    "updatedAt": "2026-11-01T17:02:37.360Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Me after logout); 401 (covered by Postman: Challenge does not grant account access). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/auth/security

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/auth/security
```

**Response:** 200.

```json
{
  "hasPassword": true,
  "googleLinked": false,
  "twoFactorEnabled": true,
  "backupCodesRemaining": 0,
  "recentlyAuthenticated": true
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Anonymous security is protected). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/auth/sessions

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/auth/sessions
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae7712c531f3918185f9d49",
      "device": "Computer",
      "browser": "Unknown browser",
      "operatingSystem": "Unknown system",
      "approximateIp": "127.0.0.x",
      "createdAt": "2026-11-01T17:04:44.201Z",
      "authenticatedAt": "2026-11-01T17:04:44.736Z",
      "lastUsedAt": "2026-11-01T17:04:44.781Z",
      "expiresAt": "2026-12-01T17:04:44.201Z",
      "current": true
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Anonymous sessions are protected). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/bookings

**Access:** Authenticated.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `role`: "guest" / "host", default "guest"
- `tab`: "upcoming" / "past" / "cancelled" / "pending" / "current" / "completed", default "upcoming"

**Request:**

```http
GET /api/bookings?tab=cancelled
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "000000000000000000011174",
      "code": "EBD-DEMO04",
      "listingId": "0000000000000000000003ea",
      "guestId": "000000000000000000000001",
      "hostId": "000000000000000000000002",
      "type": "instant",
      "status": "cancelled_by_guest",
      "checkIn": "2026-12-19",
      "checkOut": "2026-12-22",
      "nights": 3,
      "guests": {
        "adults": 2,
        "children": 0,
        "infants": 0,
        "pets": 0
      },
      "priceSnapshot": {
        "nights": 3,
        "perNight": [
          {
            "date": "2026-12-19",
            "price": 18500
          }
        ],
        "accommodation": 51500,
        "lengthDiscount": 0,
        "discounted": 51500,
        "cleaningFee": 3000,
        "guestServiceFee": 6540,
        "taxes": 0,
        "total": 61040,
        "hostServiceFee": 1635,
        "hostPayout": 52865,
        "currency": "USD",
        "fees": {
          "guestBps": 1200,
          "hostBps": 300,
          "taxBps": 0
        }
      },
      "policySnapshot": "moderate",
      "messageToHost": "Looking forward to exploring the neighbourhood. Thank you for hosting us!",
      "statusHistory": [
        {
          "status": "pending_payment",
          "at": "2026-11-01T16:02:27.632Z",
          "by": "000000000000000000000001"
        }
      ],
      "createdAt": "2026-11-01T16:02:27.632Z",
      "cancellation": {
        "by": "000000000000000000000001",
        "at": "2026-11-01T17:02:27.632Z",
        "reason": "Travel dates changed",
        "refundAmount": 61040
      },
      "bookedTerms": {
        "title": "Beach House",
        "photos": ["/uploads/seed-v1-3445b442208d6cb70f9327b3/1024.webp"],
        "timezone": "Africa/Cairo",
        "checkInFrom": "15:00",
        "checkInTo": "22:00",
        "checkOut": "11:00",
        "scheduledCheckInAt": "2026-12-19T13:00:00.000Z",
        "scheduledCheckOutAt": "2026-12-22T09:00:00.000Z",
        "address": {
          "city": "North Coast",
          "country": "Egypt"
        }
      },
      "payment": {
        "provider": "simulated",
        "status": "refunded",
        "paidAt": "2026-11-01T16:04:27.632Z",
        "method": "Simulated test card"
      },
      "refunds": [
        {
          "amount": 61040,
          "at": "2026-11-01T17:02:27.632Z",
          "reason": "Travel dates changed",
          "status": "succeeded"
        }
      ],
      "canCancel": false,
      "contactSupport": false
    }
  ],
  "total": 2,
  "page": 1,
  "limit": 20
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Guest cannot list host reservations). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/bookings/:id

**Access:** Authenticated; booking participant/admin subject to the action rules below.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/bookings/{{bookingId}}
```

**Response:** 200.

```json
{
  "_id": "6ae770b9531f3918185f9cc2",
  "code": "EBD-AB28C1FDCB",
  "listingId": "0000000000000000000003e9",
  "guestId": "000000000000000000000001",
  "hostId": "000000000000000000000002",
  "type": "instant",
  "status": "pending_payment",
  "checkIn": "2027-02-09",
  "checkOut": "2027-02-12",
  "nights": 3,
  "guests": {
    "adults": 2,
    "children": 0,
    "infants": 0,
    "pets": 0
  },
  "priceSnapshot": {
    "nights": 3,
    "perNight": [
      {
        "date": "2027-02-09",
        "price": 4500
      }
    ],
    "accommodation": 13500,
    "lengthDiscount": 0,
    "discounted": 13500,
    "cleaningFee": 2000,
    "guestServiceFee": 1860,
    "taxes": 0,
    "total": 17360,
    "hostServiceFee": 465,
    "hostPayout": 15035,
    "currency": "USD",
    "fees": {
      "guestBps": 1200,
      "hostBps": 300,
      "taxBps": 0
    }
  },
  "policySnapshot": "flexible",
  "messageToHost": "Looking forward to a quiet weekend.",
  "holdExpiresAt": "2026-11-01T17:17:49.709Z",
  "statusHistory": [
    {
      "status": "pending_payment",
      "at": "2026-11-01T17:02:49.709Z",
      "by": "000000000000000000000001"
    }
  ],
  "createdAt": "2026-11-01T17:02:49.716Z",
  "bookedTerms": {
    "title": "Nile View Apartment",
    "photos": ["/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp"],
    "timezone": "Africa/Cairo",
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "scheduledCheckInAt": "2027-02-09T13:00:00.000Z",
    "scheduledCheckOutAt": "2027-02-12T09:00:00.000Z",
    "address": {
      "city": "Cairo",
      "country": "Egypt"
    }
  },
  "payment": {},
  "refunds": [],
  "canCancel": true,
  "contactSupport": false,
  "listingUnavailable": false,
  "guest": {
    "_id": "000000000000000000000001",
    "firstName": "Nour",
    "lastName": "Adel",
    "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
    "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
    "languages": ["English"],
    "createdAt": "2025-11-01T17:02:19.366Z"
  },
  "host": {
    "_id": "000000000000000000000002",
    "firstName": "Salma",
    "lastName": "Hassan",
    "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
    "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
    "languages": ["English"],
    "createdAt": "2025-11-01T17:02:19.366Z"
  },
  "conversationId": "6ae770a3530dd956f061f768"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Invalid booking id); 404 (covered by Postman: Missing booking). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/bookings/:id/cancellation

**Access:** Authenticated; booking guest or host (admin cancellation uses the admin resource).

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/bookings/{{bookingId}}/cancellation
```

**Response:** 200.

```json
{
  "alreadyRefunded": 0,
  "policy": "flexible",
  "currency": "USD",
  "accommodation": 13500,
  "cleaningFee": 2000,
  "guestServiceFee": 1860,
  "taxes": 0,
  "amount": 17360,
  "hostAdjustment": -15035,
  "paid": true,
  "actor": "guest",
  "version": "d6db3f129d129814c9d63d50b6034f0af472ab4ceb87a2f72bf69495b9f098d4"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/bookings/:id/guest-reviews

**Access:** Authenticated, email verified, host role; booking participant/admin subject to the action rules below.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/bookings/{{requestId}}/guest-reviews
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "0000000000000000000124f9",
      "authorId": "000000000000000000000002",
      "ratings": {
        "overall": 5
      },
      "comment": "Nour was a considerate guest, communicated arrival plans clearly and left the house beautifully tidy.",
      "publishedAt": "2026-09-26T08:00:00.000Z",
      "authorName": "Salma"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "average": 5
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Guest cannot review own request card). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/bookings/:id/receipt

**Access:** Authenticated; booking participant/admin subject to the action rules below.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/bookings/{{bookingId}}/receipt
```

**Response:** 200.

```json
{
  "_id": "6ae770b9531f3918185f9cc2",
  "code": "EBD-AB28C1FDCB",
  "listingId": "0000000000000000000003e9",
  "guestId": "000000000000000000000001",
  "hostId": "000000000000000000000002",
  "type": "instant",
  "status": "confirmed",
  "checkIn": "2027-02-09",
  "checkOut": "2027-02-12",
  "nights": 3,
  "guests": {
    "adults": 2,
    "children": 0,
    "infants": 0,
    "pets": 0
  },
  "priceSnapshot": {
    "nights": 3,
    "perNight": [
      {
        "date": "2027-02-09",
        "price": 4500
      }
    ],
    "accommodation": 13500,
    "lengthDiscount": 0,
    "discounted": 13500,
    "cleaningFee": 2000,
    "guestServiceFee": 1860,
    "taxes": 0,
    "total": 17360,
    "hostServiceFee": 465,
    "hostPayout": 15035,
    "currency": "USD",
    "fees": {
      "guestBps": 1200,
      "hostBps": 300,
      "taxBps": 0
    }
  },
  "policySnapshot": "flexible",
  "messageToHost": "Looking forward to a quiet weekend.",
  "holdExpiresAt": "2026-11-01T17:17:49.709Z",
  "statusHistory": [
    {
      "status": "pending_payment",
      "at": "2026-11-01T17:02:49.709Z",
      "by": "000000000000000000000001"
    }
  ],
  "createdAt": "2026-11-01T17:02:49.716Z",
  "bookedTerms": {
    "title": "Nile View Apartment",
    "photos": ["/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp"],
    "timezone": "Africa/Cairo",
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "scheduledCheckInAt": "2027-02-09T13:00:00.000Z",
    "scheduledCheckOutAt": "2027-02-12T09:00:00.000Z",
    "address": {
      "line1": "10 Demo Lane",
      "city": "Cairo",
      "region": "Cairo",
      "country": "Egypt",
      "postalCode": "11511"
    },
    "location": {
      "type": "Point",
      "coordinates": [31.222545759936878]
    }
  },
  "payment": {
    "provider": "simulated",
    "status": "succeeded",
    "paidAt": "2026-11-01T17:02:50.870Z",
    "method": "Simulated test card"
  },
  "refunds": [],
  "canCancel": true,
  "contactSupport": false
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 409 (covered by Postman: Receipt requires payment). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/bookings/:id/reviews

**Access:** Authenticated, email verified; actual guest/host participant, no admin authorship bypass.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/bookings/000000000000000000011173/reviews
```

**Response:** 200.

```json
{
  "booking": {
    "_id": "000000000000000000011173",
    "title": "Nile View Apartment",
    "checkIn": "2026-10-27",
    "checkOut": "2026-10-30",
    "listingId": "0000000000000000000003e9",
    "guestId": "000000000000000000000001",
    "hostId": "000000000000000000000002"
  },
  "direction": "guest_to_listing",
  "closesAt": "2026-11-13T09:00:00.000Z",
  "eligible": true,
  "reason": null,
  "ownReview": null
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Visitor review status forbidden). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/config

**Access:** Public; no session required.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/config
```

**Response:** 200.

```json
{
  "approvalRequired": false,
  "currency": "USD",
  "fees": {
    "guestBps": 1200,
    "hostBps": 300,
    "taxBps": 0
  },
  "announcement": {
    "enabled": false,
    "text": "<omitted one-time or email content>"
  },
  "features": {
    "stripe": false,
    "cloudinary": false,
    "smtp": false,
    "brevo": false,
    "resend": false,
    "google": false,
    "uploads": true,
    "geocoding": false
  },
  "stripePublishableKey": null,
  "googleClientId": null
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 VALIDATION_ERROR (covered by Postman: Bad query). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/conversations

**Access:** Authenticated; caller is a conversation participant.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `role`: "all" / "guest" / "host", default "all"

**Request:**

```http
GET /api/conversations?limit=20
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770a4530dd956f061f76e",
      "listingId": "0000000000000000000003eb",
      "viewerRole": "guest",
      "participant": {
        "_id": "000000000000000000000002",
        "firstName": "Salma",
        "lastName": "Hassan",
        "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
        "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
        "languages": ["English"],
        "createdAt": "2025-11-01T17:02:19.366Z"
      },
      "listing": {
        "title": "Desert Eco-Lodge",
        "photo": "/uploads/seed-v1-c24bec53b7d17729af037c8a/1024.webp",
        "available": true
      },
      "lastMessageAt": "2026-11-01T17:03:40.469Z",
      "lastMessagePreview": "EBD-4E1AD0CBD0: request withdrawn.",
      "unread": 9,
      "contactAllowed": false
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 4
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Visitor cannot read inbox). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/conversations/:id

**Access:** Authenticated; caller is a conversation participant.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/conversations/{{phase7Conversation}}
```

**Response:** 200.

```json
{
  "_id": "0000000000000000000128e1",
  "listingId": "0000000000000000000003ec",
  "viewerRole": "guest",
  "participant": {
    "_id": "000000000000000000000002",
    "firstName": "Salma",
    "lastName": "Hassan",
    "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
    "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
    "languages": ["English"],
    "createdAt": "2025-11-01T17:02:19.366Z"
  },
  "listing": {
    "title": "Garden City Reading Room",
    "photo": "/uploads/seed-v1-616f545668ddccc7d985ea1c/1024.webp",
    "available": true
  },
  "lastMessageAt": "2026-11-01T17:03:49.717Z",
  "lastMessagePreview": "Hello! Contact [hidden until booking is confirmed] about arrival.",
  "unread": 1,
  "contactAllowed": false,
  "booking": null,
  "guest": {
    "_id": "000000000000000000000001",
    "firstName": "Nour",
    "lastName": "Adel",
    "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
    "bio": "I enjoy slow travel and exploring local neighbourhoods.",
    "languages": ["Arabic"],
    "createdAt": "2025-11-01T17:02:19.366Z",
    "homeCity": "Cairo",
    "avatar": {
      "url": "/uploads/avatar-22ceef3e-9ad2-4015-bfcc-8d00175edaa4/400.webp"
    }
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Malformed conversation); 404 (covered by Postman: Missing conversation); 403 (covered by Postman: Admin cannot read another relationship). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/conversations/:id/messages

**Access:** Authenticated; caller is a conversation participant.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `before`: string
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/conversations/{{conversationId}}/messages?limit=5
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770a4531f3918185f82f6",
      "conversationId": "6ae770a4530dd956f061f76e",
      "kind": "system",
      "body": "EBD-DEMO05: booking requested.",
      "createdAt": "2026-11-01T15:02:30.987Z"
    }
  ],
  "nextCursor": null,
  "limit": 5,
  "conversationId": "6ae770a4530dd956f061f76e"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/dev/mail

**Access:** Public only in development/test; route is absent (404) in production.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/dev/mail
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770ac531f3918185f9bd7",
      "to": "postman-phase2@example.test",
      "subject": "Someone tried to sign up with your email",
      "html": "<omitted one-time or email content>",
      "text": "<omitted one-time or email content>",
      "createdAt": "2026-11-01T17:02:36.269Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 2
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/geocode

**Access:** Authenticated, email verified.

**Parameters:** No path parameters. Query fields:

- `q`: string (required), minLength 3, maxLength 250

**Request:**

```http
GET /api/geocode?q=Berlin%20Mitte
```

**Response:** 200.

```json
[{ "label": "Mitte, Berlin, Germany", "latitude": 52.52, "longitude": 13.405 }]
```

Illustrative provider result, maximum five candidates. An unset GEOCODER_USER_AGENT returns 503 GEOCODING_DISABLED; upstream failure returns 503 GEOCODING_UNAVAILABLE. Manual pin placement remains available.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 503 (covered by Postman: Manual geocode fallback); 400 VALIDATION_ERROR (covered by Postman: Reject $gt filter /geocode); 400 VALIDATION_ERROR (covered by Postman: Reject $ne filter /geocode). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/health

**Access:** Public.

**Parameters:** No path or query parameters.

**Request:** `GET /api/health`.

**Response:** 200 with exactly `{"status":"ok"}`.

**Errors:** 400 VALIDATION_ERROR for unknown query fields.

### GET /api/diagnostics

**Access:** Public; no session required.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/diagnostics
```

**Response:** 200.

```json
{
  "status": "ok",
  "db": "up",
  "uptime": 23,
  "version": "1.0.0"
}
```

**Errors:** 503 while the database is disconnected. 400 VALIDATION_ERROR (invalid/unknown input). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/calendar

**Access:** Authenticated, email verified, host or admin role.

**Parameters:** No path parameters. Query fields:

- `start`: string (required)
- `end`: string (required)
- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/hosting/calendar?start={{hostStart}}&end={{hostEnd}}
```

**Response:** 200.

```json
{
  "data": [
    {
      "listingId": "0000000000000000000003ea",
      "isOwner": true,
      "title": "Beach House",
      "today": "2026-11-01",
      "nights": [
        {
          "date": "2026-12-31",
          "kind": "available",
          "readOnly": false,
          "customPrice": false,
          "price": 16500
        }
      ]
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 7
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/earnings

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `year`: integer, minimum 2000, maximum 2200
- `listingId`: string

**Request:**

```http
GET /api/hosting/earnings
```

**Response:** 200.

```json
{
  "year": 2026,
  "through": "2026-11-01",
  "currency": "USD",
  "listings": [
    {
      "_id": "0000000000000000000003ea",
      "title": "Beach House"
    }
  ],
  "listingId": null,
  "totals": {
    "upcoming": 52283,
    "pending": 15326,
    "available": 113005,
    "paid_out": 616823,
    "net": 797437
  },
  "ytd": {
    "upcoming": 0,
    "pending": 15326,
    "available": 113005,
    "paid_out": 616823,
    "net": 745154
  },
  "months": [
    {
      "month": "2026-01",
      "upcoming": 0,
      "pending": 0,
      "available": 0,
      "paid_out": 0,
      "net": 0
    }
  ],
  "rows": [
    {
      "bookingId": "0000000000000000000115d0",
      "code": "EBD-HIST121",
      "listingId": "0000000000000000000003ee",
      "title": "New Cairo Courtyard Villa",
      "checkIn": "2026-02-02",
      "checkOut": "2026-02-04",
      "status": "completed",
      "currency": "USD",
      "gross": 47045,
      "adjustments": 0,
      "upcoming": 0,
      "pending": 0,
      "available": 0,
      "paid_out": 47045,
      "net": 47045
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 36,
  "simulated": true
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Anonymous host reporting denied); 403 (covered by Postman: Foreign listing earnings denied). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/earnings.csv

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `year`: integer, minimum 2000, maximum 2200
- `listingId`: string

**Request:**

```http
GET /api/hosting/earnings.csv
```

**Response:** 200.

```text
"code","title","checkIn","checkOut","currency","gross","adjustments","upcoming","pending","available","paid_out","net"
"EBD-HIST121","New Cairo Courtyard Villa","2026-02-02","2026-02-04","USD","47045","0","0","0","0","47045","47045"
"EBD-HIST120","Maadi Jacaranda Garden","2026-02-04","2026-02-06","USD","25802","0","0","0","0","25802","25802"
"EBD-HIST119","Garden City Reading Room","2026-02-06","2026-02-08","USD","16878","0","0","0","0","16878","16878"
"EBD-HIST118","Desert Eco-Lodge","2026-02-08","2026-02-10","USD","13968","0","0","0","0","13968","13968"
"EBD-HIST117","Beach House","2026-02-10","2026-02-12","USD","34920","0","0","0","0","34920","34920"
"EBD-HIST069","New Cairo Courtyard Villa","2026-05-17","2026-05-19","USD","47045","0","0","0","0","47045","47045"
"EBD-HIST068","Maadi Jacaranda Garden","2026-05-19","2026-05-21","USD","25802","0","0","0","0","25802","25802"
"EBD-HIST067","Garden City Reading Room","2026-05-21","2026-05-23","USD","16102","0","0","0","0","16102","16102"
"EBD-HIST066","Desert Eco-Lodge","2026-05-23","2026-05-25","USD","14647","0","0","0","0","14647","14647"
"EBD-HIST065","Beach House","2026-05-25","2026-05-27","USD","34920","0","0","0","0","34920","34920"
"EBD-HIST017","New Cairo Courtyard Villa","2026-08-29","2026-08-31","USD","51410","0","0","0","0","51410","51410"
"EBD-HIST016","Maadi Jacaranda Garden","2026-08-31","2026-09-02","USD","25802","0","0","0","0","25802","25802"
"EBD-HIST015","Garden City Reading Room","2026-09-02","2026-09-04","USD","15326","0","0","0","0","15326","15326"
"EBD-HIST014","Desert Eco-Lodge","2026-09-04","2026-09-06","USD","15326","0","0","0","0","15326","15326"
"EBD-HIST013","Beach House","2026-09-06","2026-09-08","USD","34920","0","0","0","0","34920","34920"
"EBD-HIST012","Nile View Apartment","2026-09-08","2026-09-10","USD","10670","0","0","0","0","10670","10670"
"EBD-HIST011","Nile View Apartment","2026-09-10","2026-09-12","USD","11155","0","0","0","0","11155","11155"
"EBD-HIST010","Nile View Apartment","2026-09-12","2026-09-14","USD","11155","0","0","0","0","11155","11155"
"EBD-HIST009","Nile View Apartment","2026-09-14","2026-09-16","USD","10670","0","0","0","0","10670","10670"
"EBD-HIST008","Nile View Apartment","2026-09-16","2026-09-18","USD","10670","0","0","0","0","10670","10670"
"EBD-HIST007","Nile View Apartment","2026-09-18","2026-09-20","USD","11640","0","0","0","0","11640","11640"
"EBD-HIST006","Nile View Apartment","2026-09-20","2026-09-22","USD","10670","0","0","0","0","10670","10670"
"EBD-DEMO02","Beach House","2026-09-22","2026-09-25","USD","50925","0","0","0","0","50925","50925"
"EBD-HIST005","Nile View Apartment","2026-09-22","2026-09-24","USD","10670","0","0","0","0","10670","10670"
"EBD-HIST004","Nile View Apartment","2026-09-24","2026-09-26","USD","11155","0","0","0","0","11155","11155"
"EBD-HIST003","Nile View Apartment","2026-09-26","2026-09-28","USD","11155","0","0","0","0","11155","11155"
"EBD-HIST002","Nile View Apartment","2026-09-28","2026-09-30","USD","10670","0","0","0","0","10670","10670"
"EBD-HIST001","Nile View Apartment","2026-09-30","2026-10-02","USD","10670","0","0","0","0","10670","10670"
"EBD-DEMO03","Nile View Apartment","2026-10-27","2026-10-30","USD","15035","0","0","0","0","15035","15035"
"EBD-TODAY03","New Cairo Courtyard Villa","2026-10-30","2026-11-01","USD","55775","0","0","0","55775","0","55775"
"EBD-TODAY05","Nile View Apartment","2026-10-30","2026-11-03","USD","20370","0","0","0","20370","0","20370"
"EBD-TODAY04","Beach House","2026-10-31","2026-11-02","USD","36860","0","0","0","36860","0","36860"
"EBD-TODAY01","Garden City Reading Room","2026-11-01","2026-11-03","USD","15326","0","0","15326","0","0","15326"
"EBD-TODAY02","Maadi Jacaranda Garden","2026-11-02","2026-11-05","USD","37248","0","37248","0","0","0","37248"
"EBD-DEMO01","Nile View Apartment","2026-12-06","2026-12-09","USD","15035","0","15035","0","0","0","15035"
"EBD-DEMO04","Beach House","2026-12-19","2026-12-22","USD","52865","-52865","0","0","0","0","0"

```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/insights

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `days`: one of the shared schema alternatives, default 30
- `listingId`: string

**Request:**

```http
GET /api/hosting/insights
```

**Response:** 200.

```json
{
  "from": "2026-10-02",
  "to": "2026-11-01",
  "days": 30,
  "currency": "USD",
  "listings": [
    {
      "_id": "0000000000000000000003ea",
      "title": "Beach House"
    }
  ],
  "rows": [
    {
      "listingId": "0000000000000000000003ea",
      "title": "Beach House",
      "bookedNights": 1,
      "blockedNights": 0,
      "bookableNights": 30,
      "occupancy": 0.03333333333333333,
      "views": 781,
      "bookings": 1,
      "conversions": 1,
      "conversion": 0.0012804097311139564,
      "accommodation": 18500,
      "averageNightlyRate": 18500,
      "reviewCount": 0,
      "rating": null,
      "ratingTrend": []
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 6,
  "superhost": {
    "completedStays": 30,
    "reviewCount": 29,
    "averageRating": 4.896551724137931,
    "eligibleRequests": 12,
    "answeredRequests": 12,
    "responseRate": 1,
    "cancellationCount": 1,
    "confirmedReservations": 38,
    "cancellationRate": 0.02631578947368421,
    "superhost": false,
    "windowFrom": "2025-11-01T17:04:40.197Z",
    "lastComputedAt": "2026-11-01T17:04:40.197Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Invalid insight period). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/insights.csv

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `days`: one of the shared schema alternatives, default 30
- `listingId`: string

**Request:**

```http
GET /api/hosting/insights.csv
```

**Response:** 200.

```text
"title","bookedNights","blockedNights","bookableNights","occupancy","views","bookings","conversions","conversion","accommodation","averageNightlyRate","reviewCount","rating"
"Beach House","1","0","30","0.03333333333333333","781","1","1","0.0012804097311139564","18500","18500","0",""
"Desert Eco-Lodge","0","0","30","0","801","0","0","0","0","","0",""
"Garden City Reading Room","0","0","30","0","859","1","1","0.0011641443538998836","0","","0",""
"Maadi Jacaranda Garden","0","0","30","0","803","1","1","0.0012453300124533001","0","","0",""
"New Cairo Courtyard Villa","2","0","30","0.06666666666666667","747","1","1","0.0013386880856760374","54000","27000","0",""
"Nile View Apartment","5","0","30","0.16666666666666666","761","2","2","0.002628120893561104","23500","4700","1","4"

```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/listings

**Access:** Authenticated, email verified.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/hosting/listings
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770ad531f3918185f9bda",
      "hostId": "6ae770ab531f3918185f9bd4",
      "status": "draft",
      "quality": {
        "score": 15,
        "checklist": [
          {
            "step": "photos",
            "label": "Add at least 8 photos",
            "weight": 20,
            "complete": false
          }
        ]
      },
      "missingSteps": [
        {
          "path": "property",
          "step": "property",
          "message": "Complete property type"
        }
      ],
      "pricePerNight": 8500,
      "title": "Postman courtyard",
      "categories": [],
      "amenities": [],
      "pricing": {
        "cleaningFee": 0,
        "weeklyDiscountBps": 0,
        "monthlyDiscountBps": 0,
        "pricePerNight": 8500
      },
      "settings": {
        "instantBook": true,
        "minNights": 1,
        "maxNights": 90,
        "advanceNoticeDays": 0,
        "bookingWindowMonths": 12,
        "checkInFrom": "15:00",
        "checkInTo": "22:00",
        "checkOut": "11:00",
        "cancellationPolicy": "flexible"
      },
      "ratingSummary": {
        "avg": 0,
        "count": 0
      },
      "createdAt": "2026-11-01T17:02:37.562Z",
      "updatedAt": "2026-11-01T17:02:37.562Z",
      "photos": []
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/listings/:id

**Access:** Authenticated, email verified; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/hosting/listings/{{draftId}}
```

**Response:** 200.

```json
{
  "_id": "6ae770ad531f3918185f9bda",
  "hostId": "6ae770ab531f3918185f9bd4",
  "status": "draft",
  "quality": {
    "score": 15,
    "checklist": [
      {
        "step": "photos",
        "label": "Add at least 8 photos",
        "weight": 20,
        "complete": false
      }
    ]
  },
  "missingSteps": [
    {
      "path": "property",
      "step": "property",
      "message": "Complete property type"
    }
  ],
  "pricePerNight": 8500,
  "title": "Postman courtyard",
  "categories": [],
  "amenities": [],
  "pricing": {
    "cleaningFee": 0,
    "weeklyDiscountBps": 0,
    "monthlyDiscountBps": 0,
    "pricePerNight": 8500
  },
  "settings": {
    "instantBook": true,
    "minNights": 1,
    "maxNights": 90,
    "advanceNoticeDays": 0,
    "bookingWindowMonths": 12,
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "cancellationPolicy": "flexible"
  },
  "ratingSummary": {
    "avg": 0,
    "count": 0
  },
  "createdAt": "2026-11-01T17:02:37.562Z",
  "updatedAt": "2026-11-01T17:02:37.562Z",
  "photos": []
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Another owner read). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/listings/:id/calendar

**Access:** Authenticated, email verified, host or admin role; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `start`: string (required)
- `end`: string (required)

**Request:**

```http
GET /api/hosting/listings/{{hostingId}}/calendar?start={{hostStart}}&end={{hostEnd}}
```

**Response:** 200.

```json
{
  "listingId": "6ae770b4531f3918185f9c10",
  "isOwner": true,
  "title": "Postman garden retreat",
  "today": "2026-11-01",
  "nights": [
    {
      "date": "2026-12-31",
      "kind": "block",
      "readOnly": false,
      "customPrice": false,
      "price": 9000
    }
  ]
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/listings/:id/guidebook

**Access:** Authenticated, email verified.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/hosting/listings/0000000000000000000003e9/guidebook
```

**Response:** 200.

```json
{
  "listingId": "0000000000000000000003e9",
  "title": "Nile View Apartment",
  "guidebook": {
    "wifiName": "Welcome Home",
    "wifiPassword": "DemoStay602",
    "houseManual": "Please keep the stairwell quiet after 10 pm. Switch off the air conditioning when heading out. Fresh towels are in the bedroom cupboard.",
    "recommendations": "Walk to the neighbourhood bakery in the morning. Your host can recommend a quiet dinner spot in the reservation conversation."
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/payouts

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/hosting/payouts
```

**Response:** 200.

```json
{
  "method": "demo_wallet",
  "schedule": "weekly",
  "simulated": true
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/quick-replies

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/hosting/quick-replies
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "000000000000000000012cca",
      "name": "Arrival reminder",
      "body": "Hello {guestFirstName}, your stay at {listingTitle} starts on {checkIn}. I will meet you at the entrance from 3 pm. Safe travels!",
      "updatedAt": "2026-11-01T17:02:31.608Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 2
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Guest cannot manage quick replies). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/reviews

**Access:** Authenticated, email verified, host role.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `tab`: "received" / "pending" / "written", default "received"

**Request:**

```http
GET /api/hosting/reviews?tab=received
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "000000000000000000011d28",
      "listingId": "0000000000000000000003e9",
      "subjectUserId": "000000000000000000000002",
      "direction": "guest_to_listing",
      "ratings": {
        "overall": 4,
        "cleanliness": 5,
        "accuracy": 4,
        "checkIn": 5,
        "communication": 5,
        "location": 4,
        "value": 5
      },
      "comment": "The apartment was spotless and the arrival instructions were easy to follow. We enjoyed having cafés within walking distance.",
      "publishedAt": "2026-10-03T08:00:00.000Z",
      "createdAt": "2026-10-03T08:00:00.000Z",
      "hostResponse": {
        "text": "<omitted one-time or email content>",
        "at": "2026-10-03T09:00:00.000Z"
      },
      "author": {
        "_id": "000000000000000000000010",
        "firstName": "Simeon",
        "lastName": "Dare"
      }
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 28
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Admin without host role cannot use hosting reviews). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/scheduled-messages

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `tab`: "upcoming" / "history", default "upcoming"

**Request:**

```http
GET /api/hosting/scheduled-messages
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "0000000000000000000130b1",
      "bookingId": "000000000000000000011171",
      "conversationId": "6ae770a3530dd956f061f768",
      "name": "Arrival reminder",
      "body": "Hello Nour, your stay at Nile View Apartment starts on 6 Dec 2026. I will meet you at the entrance from 3 pm. Safe travels!",
      "daysBefore": 1,
      "scheduledFor": "2026-12-05T13:00:00.000Z",
      "status": "pending",
      "bookingCode": "EBD-DEMO01",
      "listingTitle": "Nile View Apartment"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 2
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Admin without host role cannot schedule). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/hosting/today

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/hosting/today
```

**Response:** 200.

```json
{
  "firstName": "Salma",
  "asOf": "2026-11-01T17:04:40.050Z",
  "superhost": {
    "completedStays": 30,
    "reviewCount": 29,
    "averageRating": 4.896551724137931,
    "eligibleRequests": 12,
    "answeredRequests": 12,
    "responseRate": 1,
    "cancellationCount": 1,
    "confirmedReservations": 38,
    "cancellationRate": 0.02631578947368421,
    "superhost": false,
    "windowFrom": "2025-11-01T17:04:39.945Z",
    "lastComputedAt": "2026-11-01T17:04:39.945Z"
  },
  "requests": {
    "data": [
      {
        "_id": "000000000000000000011175",
        "code": "EBD-DEMO05",
        "title": "Desert Eco-Lodge",
        "guestName": "Nour Adel",
        "checkIn": "2026-12-31",
        "checkOut": "2027-01-03",
        "timezone": "Africa/Cairo",
        "requestExpiresAt": "2026-11-02T16:02:27.632Z"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1
  },
  "checkInsToday": {
    "data": [
      {
        "_id": "0000000000000000000128e1",
        "code": "EBD-TODAY01",
        "title": "Garden City Reading Room",
        "guestName": "Simeon Dare",
        "checkIn": "2026-11-01",
        "checkOut": "2026-11-03",
        "timezone": "Africa/Cairo"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1
  },
  "checkInsTomorrow": {
    "data": [
      {
        "_id": "0000000000000000000128e2",
        "code": "EBD-TODAY02",
        "title": "Maadi Jacaranda Garden",
        "guestName": "Dina Bauch",
        "checkIn": "2026-11-02",
        "checkOut": "2026-11-05",
        "timezone": "Africa/Cairo"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1
  },
  "checkoutsToday": {
    "data": [
      {
        "_id": "0000000000000000000128e3",
        "code": "EBD-TODAY03",
        "title": "New Cairo Courtyard Villa",
        "guestName": "Leonie Kilback-Schmidt",
        "checkIn": "2026-10-30",
        "checkOut": "2026-11-01",
        "timezone": "Africa/Cairo"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1
  },
  "checkoutsTomorrow": {
    "data": [
      {
        "_id": "0000000000000000000128e4",
        "code": "EBD-TODAY04",
        "title": "Beach House",
        "guestName": "Raymond Huels",
        "checkIn": "2026-10-31",
        "checkOut": "2026-11-02",
        "timezone": "Africa/Cairo"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1
  },
  "current": {
    "data": [
      {
        "_id": "0000000000000000000128e5",
        "code": "EBD-TODAY05",
        "title": "Nile View Apartment",
        "guestName": "Kendall Bogisich",
        "checkIn": "2026-10-30",
        "checkOut": "2026-11-03",
        "timezone": "Africa/Cairo"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 3
  },
  "upcoming": {
    "data": [
      {
        "_id": "000000000000000000011171",
        "code": "EBD-DEMO01",
        "title": "Nile View Apartment",
        "guestName": "Nour Adel",
        "checkIn": "2026-12-06",
        "checkOut": "2026-12-09",
        "timezone": "Africa/Cairo"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1
  },
  "unanswered": {
    "data": [
      {
        "_id": "0000000000000000000128e1",
        "guestName": "Nour Adel",
        "at": "2026-11-01T17:03:50.028Z"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 9
  },
  "pendingReviews": {
    "data": [
      {
        "_id": "0000000000000000000128e3",
        "title": "New Cairo Courtyard Villa",
        "checkIn": "2026-10-30",
        "checkOut": "2026-11-01",
        "closesAt": "2026-11-15T09:00:00.000Z",
        "guest": {
          "_id": "000000000000000000000012",
          "firstName": "Leonie",
          "lastName": "Kilback-Schmidt"
        }
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1
  },
  "recentReviews": {
    "data": [
      {
        "_id": "6ae770ef531f3918185f9d18",
        "listingId": "0000000000000000000003e9",
        "subjectUserId": "000000000000000000000002",
        "direction": "guest_to_listing",
        "ratings": {
          "overall": 5,
          "cleanliness": 5,
          "accuracy": 5,
          "checkIn": 5,
          "communication": 5,
          "location": 5,
          "value": 5
        },
        "comment": "A comfortable apartment with clear directions and helpful local recommendations.",
        "publishedAt": "2026-11-01T17:03:44.733Z",
        "createdAt": "2026-11-01T17:03:43.178Z",
        "hostResponse": {
          "text": "<omitted one-time or email content>",
          "at": "2026-11-01T17:03:44.995Z"
        },
        "author": {
          "_id": "000000000000000000000001",
          "firstName": "Nour",
          "lastName": "Adel",
          "avatar": {
            "url": "/uploads/avatar-22ceef3e-9ad2-4015-bfcc-8d00175edaa4/400.webp"
          }
        }
      }
    ],
    "page": 1,
    "limit": 5,
    "total": 29
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/listings

**Access:** Public; no session required.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50
- `q`: string, maxLength 100
- `category`: "Beachfront" / "Nile views" / "Desert" / "City" / "Historic" / "Amazing pools" / "Countryside" / "Trending"
- `checkIn`: string
- `checkOut`: string
- `adults`: integer, default 1, minimum 1, maximum 16
- `children`: integer, default 0, minimum 0, maximum 15
- `infants`: integer, default 0, minimum 0, maximum 5
- `pets`: integer, default 0, minimum 0, maximum 5
- `minPrice`: integer, minimum 0, maximum 100000000
- `maxPrice`: integer, minimum 0, maximum 100000000
- `roomType`: "entire" / "private" / "shared"
- `propertyType`: "apartment" / "house" / "villa" / "guesthouse" / "cabin" / "eco_lodge"
- `bedrooms`: integer, default 0, minimum 0, maximum 50
- `beds`: integer, default 0, minimum 0, maximum 50
- `bathrooms`: number, default 0, minimum 0, maximum 50
- `amenities`: array, maxItems 30
- `instantBook`: validated value
- `superhost`: validated value
- `bbox`: validated value
- `histogram`: optional true or false. When true, the response adds a priceHistogram array with integer-cent bounds and stay counts.
- `sort`: "recommended" / "price_asc" / "price_desc" / "rating" / "newest", default "recommended"

**Request:**

```http
GET /api/listings
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "0000000000000000000003e9",
      "hostId": "000000000000000000000002",
      "title": "Nile View Apartment",
      "description": "A sunny sitting room opens onto a balcony above the Nile. Prepare breakfast in the equipped kitchen and enjoy your own living space between neighbourhood walks. Set in Zamalek, Cairo.",
      "propertyType": "apartment",
      "roomType": "entire",
      "categories": ["Nile views"],
      "capacity": {
        "guests": 3,
        "bedrooms": 1,
        "beds": 2,
        "bathrooms": 1
      },
      "amenities": ["wifi"],
      "address": {
        "city": "Cairo",
        "region": "Cairo",
        "country": "Egypt"
      },
      "neighbourhood": "Zamalek",
      "publicLocation": {
        "type": "Point",
        "coordinates": [31.225743043421858]
      },
      "timezone": "Africa/Cairo",
      "photos": [
        {
          "url": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp",
          "widths": {
            "400": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/400.webp",
            "800": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/800.webp",
            "1024": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp"
          },
          "caption": "Sunlit living room with a sofa and coffee table",
          "order": 0
        }
      ],
      "pricePerNight": 4500,
      "pricing": {
        "pricePerNight": 4500,
        "weekendPrice": 5000,
        "cleaningFee": 2000,
        "weeklyDiscountBps": 1500,
        "monthlyDiscountBps": 2500
      },
      "settings": {
        "instantBook": true,
        "minNights": 2,
        "maxNights": 90,
        "advanceNoticeDays": 0,
        "bookingWindowMonths": 12,
        "checkInFrom": "15:00",
        "checkInTo": "22:00",
        "checkOut": "11:00",
        "cancellationPolicy": "flexible"
      },
      "houseRules": {
        "pets": true,
        "smoking": false,
        "events": false,
        "quietHours": "22:00–08:00",
        "additional": "Please respect the neighbours."
      },
      "safety": {
        "smokeAlarm": true,
        "carbonMonoxideAlarm": false,
        "exteriorCamera": false,
        "cameraDetails": ""
      },
      "ratingSummary": {
        "avg": 4.833333333333333,
        "count": 12,
        "categories": {
          "cleanliness": 4.5,
          "accuracy": 4.333333333333333,
          "checkIn": 4.5,
          "communication": 4.416666666666667,
          "location": 4.416666666666667,
          "value": 4.5
        }
      },
      "publishedAt": "2026-08-18T12:00:00.000Z",
      "superhost": true
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 52
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 VALIDATION_ERROR (covered by Postman: Invalid limit); 400 (covered by Postman: Unknown query); 400 (covered by Postman: Invalid bounding box); 400 VALIDATION_ERROR (covered by Postman: Reject $gt filter /listings); 400 VALIDATION_ERROR (covered by Postman: Reject $ne filter /listings). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/listings/:id

**Access:** Public; no session required.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/listings/{{listingId}}
```

**Response:** 200.

```json
{
  "_id": "0000000000000000000003e9",
  "hostId": "000000000000000000000002",
  "title": "Nile View Apartment",
  "description": "A sunny sitting room opens onto a balcony above the Nile. Prepare breakfast in the equipped kitchen and enjoy your own living space between neighbourhood walks. Set in Zamalek, Cairo.",
  "propertyType": "apartment",
  "roomType": "entire",
  "categories": ["Nile views"],
  "capacity": {
    "guests": 3,
    "bedrooms": 1,
    "beds": 2,
    "bathrooms": 1
  },
  "amenities": ["wifi"],
  "address": {
    "city": "Cairo",
    "region": "Cairo",
    "country": "Egypt"
  },
  "neighbourhood": "Zamalek",
  "publicLocation": {
    "type": "Point",
    "coordinates": [31.225743043421858]
  },
  "timezone": "Africa/Cairo",
  "photos": [
    {
      "url": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp",
      "widths": {
        "400": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/400.webp",
        "800": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/800.webp",
        "1024": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp"
      },
      "caption": "Sunlit living room with a sofa and coffee table",
      "order": 0
    }
  ],
  "pricePerNight": 4500,
  "pricing": {
    "pricePerNight": 4500,
    "weekendPrice": 5000,
    "cleaningFee": 2000,
    "weeklyDiscountBps": 1500,
    "monthlyDiscountBps": 2500
  },
  "settings": {
    "instantBook": true,
    "minNights": 2,
    "maxNights": 90,
    "advanceNoticeDays": 0,
    "bookingWindowMonths": 12,
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "cancellationPolicy": "flexible"
  },
  "houseRules": {
    "pets": true,
    "smoking": false,
    "events": false,
    "quietHours": "22:00–08:00",
    "additional": "Please respect the neighbours."
  },
  "safety": {
    "smokeAlarm": true,
    "carbonMonoxideAlarm": false,
    "exteriorCamera": false,
    "cameraDetails": ""
  },
  "ratingSummary": {
    "avg": 4.833333333333333,
    "count": 12,
    "categories": {
      "cleanliness": 4.5,
      "accuracy": 4.333333333333333,
      "checkIn": 4.5,
      "communication": 4.416666666666667,
      "location": 4.416666666666667,
      "value": 4.5
    }
  },
  "publishedAt": "2026-08-18T12:00:00.000Z",
  "host": {
    "firstName": "Salma",
    "joinedAt": "2025-11-01T17:02:19.366Z",
    "hostingSince": "2026-01-12T13:00:00.000Z",
    "superhost": true,
    "responseRate": 1
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 400 INVALID_ID (covered by Postman: Invalid id); 404 LISTING_NOT_FOUND (covered by Postman: Missing listing); 400 (covered by Postman: Detail query rejected); 404 (covered by Postman: Private draft absent publicly); 404 (covered by Postman: Suspended detail is hidden). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/listings/:id/calendar

**Access:** Public; no session required.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `from`: string (required)
- `to`: string (required)

**Request:**

```http
GET /api/listings/0000000000000000000003e9/calendar?from={{searchIn}}&to={{searchOut}}
```

**Response:** 200.

```json
{
  "from": "2026-12-31",
  "to": "2027-01-03",
  "data": [
    {
      "date": "2026-12-31",
      "available": true,
      "price": 4500
    }
  ]
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 400 (covered by Postman: Invalid calendar range). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/listings/:id/calendar.ics

**Access:** Secret calendar token in query; no session. Token rotation revokes the previous URL.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `token`: string (required)

**Request:**

```http
GET /api/listings/{{hostingId}}/calendar.ics?{{calendarQuery}}
```

**Response:** 200.

```text
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//ebd bn'b//Availability//EN
CALSCALE:GREGORIAN
METHOD:PUBLISH
BEGIN:VEVENT
UID:6ae770b4531f3918185f9c10-2026-12-31@ebd-bnb
DTSTAMP:20261101T170246Z
DTSTART;VALUE=DATE:20261231
DTEND;VALUE=DATE:20270101
SUMMARY:Unavailable
TRANSP:OPAQUE
END:VEVENT
BEGIN:VEVENT
UID:6ae770b4531f3918185f9c10-2027-01-01@ebd-bnb
DTSTAMP:20261101T170246Z
DTSTART;VALUE=DATE:20270101
DTEND;VALUE=DATE:20270102
SUMMARY:Unavailable
TRANSP:OPAQUE
END:VEVENT
END:VCALENDAR

```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 404 (covered by Postman: Old calendar link revoked). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/listings/:id/quote

**Access:** Public; no session required.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `checkIn`: string (required)
- `checkOut`: string (required)
- `adults`: integer, default 1, minimum 1, maximum 16
- `children`: integer, default 0, minimum 0, maximum 15
- `infants`: integer, default 0, minimum 0, maximum 5
- `pets`: integer, default 0, minimum 0, maximum 5

**Request:**

```http
GET /api/listings/0000000000000000000003e9/quote?checkIn={{searchIn}}&checkOut={{searchOut}}&adults=1
```

**Response:** 200.

```json
{
  "nights": 3,
  "perNight": [
    {
      "date": "2026-12-31",
      "price": 4500
    }
  ],
  "accommodation": 14500,
  "lengthDiscount": 0,
  "discounted": 14500,
  "cleaningFee": 2000,
  "guestServiceFee": 1980,
  "taxes": 0,
  "total": 18480,
  "hostServiceFee": 495,
  "hostPayout": 16005
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 400 CAPACITY_EXCEEDED (covered by Postman: Capacity quote error); 404 (covered by Postman: Missing quote listing); 409 (covered by Postman: Block excludes guest quote). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/listings/:id/reviews

**Access:** Public; no session required.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/listings/0000000000000000000003e9/reviews?limit=2
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "000000000000000000011d28",
      "listingId": "0000000000000000000003e9",
      "subjectUserId": "000000000000000000000002",
      "direction": "guest_to_listing",
      "ratings": {
        "overall": 4,
        "cleanliness": 5,
        "accuracy": 4,
        "checkIn": 5,
        "communication": 5,
        "location": 4,
        "value": 5
      },
      "comment": "The apartment was spotless and the arrival instructions were easy to follow. We enjoyed having cafés within walking distance.",
      "publishedAt": "2026-10-03T08:00:00.000Z",
      "createdAt": "2026-10-03T08:00:00.000Z",
      "hostResponse": {
        "text": "<omitted one-time or email content>",
        "at": "2026-10-03T09:00:00.000Z"
      },
      "author": {
        "_id": "000000000000000000000010",
        "firstName": "Simeon",
        "lastName": "Dare"
      }
    }
  ],
  "page": 1,
  "limit": 2,
  "total": 12
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/listings/destinations

**Access:** Public; no session required.

**Parameters:** No path parameters. Query fields:

- `q`: string, default "", maxLength 100

**Request:**

```http
GET /api/listings/destinations?q=ber
```

**Response:** 200.

```json
{
  "data": ["Berlin"]
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 VALIDATION_ERROR (covered by Postman: Reject $gt filter /listings/destinations); 400 VALIDATION_ERROR (covered by Postman: Reject $ne filter /listings/destinations). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/notifications

**Access:** Authenticated.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/notifications?limit=10
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770bb531f3918185f9ce0",
      "type": "booking_cancelled",
      "title": "Booking cancelled",
      "body": "EBD-AB28C1FDCB: booking cancelled.",
      "link": "/trips/6ae770b9531f3918185f9cc2",
      "status": "cancelled_by_guest",
      "createdAt": "2026-11-01T17:02:51.288Z"
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 19
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/notifications/unread-count

**Access:** Authenticated.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/notifications/unread-count
```

**Response:** 200.

```json
{
  "count": 19,
  "messages": 13,
  "total": 32
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/payments

**Access:** Authenticated.

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/payments?limit=2
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770b9531f3918185f9cc2",
      "code": "EBD-AB28C1FDCB",
      "listingId": "0000000000000000000003e9",
      "guestId": "000000000000000000000001",
      "hostId": "000000000000000000000002",
      "type": "instant",
      "status": "cancelled_by_guest",
      "checkIn": "2027-02-09",
      "checkOut": "2027-02-12",
      "nights": 3,
      "guests": {
        "adults": 2,
        "children": 0,
        "infants": 0,
        "pets": 0
      },
      "priceSnapshot": {
        "nights": 3,
        "perNight": [
          {
            "date": "2027-02-09",
            "price": 4500
          }
        ],
        "accommodation": 13500,
        "lengthDiscount": 0,
        "discounted": 13500,
        "cleaningFee": 2000,
        "guestServiceFee": 1860,
        "taxes": 0,
        "total": 17360,
        "hostServiceFee": 465,
        "hostPayout": 15035,
        "currency": "USD",
        "fees": {
          "guestBps": 1200,
          "hostBps": 300,
          "taxBps": 0
        }
      },
      "policySnapshot": "flexible",
      "messageToHost": "Looking forward to a quiet weekend.",
      "holdExpiresAt": "2026-11-01T17:17:49.709Z",
      "statusHistory": [
        {
          "status": "pending_payment",
          "at": "2026-11-01T17:02:49.709Z",
          "by": "000000000000000000000001"
        }
      ],
      "createdAt": "2026-11-01T17:02:49.716Z",
      "cancellation": {
        "by": "000000000000000000000001",
        "at": "2026-11-01T17:02:51.278Z",
        "reason": "Our travel plans changed.",
        "refundAmount": 17360
      },
      "bookedTerms": {
        "title": "Nile View Apartment",
        "photos": ["/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp"],
        "timezone": "Africa/Cairo",
        "checkInFrom": "15:00",
        "checkInTo": "22:00",
        "checkOut": "11:00",
        "scheduledCheckInAt": "2027-02-09T13:00:00.000Z",
        "scheduledCheckOutAt": "2027-02-12T09:00:00.000Z",
        "address": {
          "city": "Cairo",
          "country": "Egypt"
        }
      },
      "payment": {
        "provider": "simulated",
        "status": "refunded",
        "paidAt": "2026-11-01T17:02:50.870Z",
        "method": "Simulated test card"
      },
      "refunds": [
        {
          "amount": 17360,
          "at": "2026-11-01T17:02:51.278Z",
          "reason": "Our travel plans changed.",
          "status": "succeeded"
        }
      ],
      "canCancel": false,
      "contactSupport": false
    }
  ],
  "total": 5,
  "page": 1,
  "limit": 2
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Payments require authentication). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/users/:id

**Access:** Public; no session required.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
GET /api/users/000000000000000000000002
```

**Response:** 200.

```json
{
  "_id": "000000000000000000000002",
  "firstName": "Salma",
  "lastName": "Hassan",
  "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
  "languages": ["English"],
  "emailVerified": true,
  "isHost": true,
  "superhost": false,
  "createdAt": "2025-11-01T17:02:19.366Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 400 (covered by Postman: Malformed profile id); 404 (covered by Postman: Missing profile). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/users/:id/listings

**Access:** Public; no session required.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/users/000000000000000000000002/listings?limit=2
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "0000000000000000000003e9",
      "hostId": "000000000000000000000002",
      "title": "Nile View Apartment",
      "description": "A sunny sitting room opens onto a balcony above the Nile. Prepare breakfast in the equipped kitchen and enjoy your own living space between neighbourhood walks. Set in Zamalek, Cairo.",
      "propertyType": "apartment",
      "roomType": "entire",
      "categories": ["Nile views"],
      "capacity": {
        "guests": 3,
        "bedrooms": 1,
        "beds": 2,
        "bathrooms": 1
      },
      "amenities": ["wifi"],
      "address": {
        "city": "Cairo",
        "region": "Cairo",
        "country": "Egypt"
      },
      "neighbourhood": "Zamalek",
      "publicLocation": {
        "type": "Point",
        "coordinates": [31.225743043421858]
      },
      "timezone": "Africa/Cairo",
      "photos": [
        {
          "url": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp",
          "widths": {
            "400": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/400.webp",
            "800": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/800.webp",
            "1024": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp"
          },
          "caption": "Sunlit living room with a sofa and coffee table",
          "order": 0
        }
      ],
      "pricePerNight": 4500,
      "pricing": {
        "pricePerNight": 4500,
        "weekendPrice": 5000,
        "cleaningFee": 2000,
        "weeklyDiscountBps": 1500,
        "monthlyDiscountBps": 2500
      },
      "settings": {
        "instantBook": true,
        "minNights": 2,
        "maxNights": 90,
        "advanceNoticeDays": 0,
        "bookingWindowMonths": 12,
        "checkInFrom": "15:00",
        "checkInTo": "22:00",
        "checkOut": "11:00",
        "cancellationPolicy": "flexible"
      },
      "houseRules": {
        "pets": true,
        "smoking": false,
        "events": false,
        "quietHours": "22:00–08:00",
        "additional": "Please respect the neighbours."
      },
      "safety": {
        "smokeAlarm": true,
        "carbonMonoxideAlarm": false,
        "exteriorCamera": false,
        "cameraDetails": ""
      },
      "ratingSummary": {
        "avg": 4.833333333333333,
        "count": 12,
        "categories": {
          "cleanliness": 4.5,
          "accuracy": 4.333333333333333,
          "checkIn": 4.5,
          "communication": 4.416666666666667,
          "location": 4.416666666666667,
          "value": 4.5
        }
      },
      "publishedAt": "2026-08-18T12:00:00.000Z"
    }
  ],
  "page": 1,
  "limit": 2,
  "total": 6
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/users/:id/reviews

**Access:** Public; no session required.

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/users/000000000000000000000002/reviews?limit=2
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "000000000000000000011d28",
      "listingId": "0000000000000000000003e9",
      "subjectUserId": "000000000000000000000002",
      "direction": "guest_to_listing",
      "ratings": {
        "overall": 4,
        "cleanliness": 5,
        "accuracy": 4,
        "checkIn": 5,
        "communication": 5,
        "location": 4,
        "value": 5
      },
      "comment": "The apartment was spotless and the arrival instructions were easy to follow. We enjoyed having cafés within walking distance.",
      "publishedAt": "2026-10-03T08:00:00.000Z",
      "createdAt": "2026-10-03T08:00:00.000Z",
      "hostResponse": {
        "text": "<omitted one-time or email content>",
        "at": "2026-10-03T09:00:00.000Z"
      },
      "author": {
        "_id": "000000000000000000000010",
        "firstName": "Simeon",
        "lastName": "Dare"
      }
    }
  ],
  "page": 1,
  "limit": 2,
  "total": 28
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/users/me/notification-preferences

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
GET /api/users/me/notification-preferences
```

**Response:** 200.

```json
{
  "booking": true,
  "messages": true,
  "reviews": true
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/wishlists

**Access:** Authenticated; caller owns the wishlist (no admin bypass).

**Parameters:** No path parameters. Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/wishlists?limit=1
```

**Response:** 200.

```json
{
  "data": [
    {
      "_id": "6ae770ee531f3918185f9d17",
      "name": "Postman escapes",
      "listingIds": [],
      "count": 0,
      "cover": null,
      "createdAt": "2026-11-01T17:03:42.395Z"
    }
  ],
  "page": 1,
  "limit": 1,
  "total": 2
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Visitor wishlist forbidden). Unexpected failures use 500 INTERNAL_ERROR without private details.

### GET /api/wishlists/:id

**Access:** Authenticated; caller owns the wishlist (no admin bypass).

**Parameters:** `id` path parameter (ObjectId). Query fields:

- `page`: integer, default 1, minimum 1, maximum 9007199254740991
- `limit`: integer, default 20, minimum 1, maximum 50

**Request:**

```http
GET /api/wishlists/{{phase6Wishlist}}
```

**Response:** 200.

```json
{
  "wishlist": {
    "_id": "6ae770ee531f3918185f9d17",
    "name": "Postman escapes",
    "listingIds": ["0000000000000000000003e9"],
    "count": 1,
    "cover": {
      "url": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp",
      "caption": "Sunlit living room with a sofa and coffee table"
    },
    "createdAt": "2026-11-01T17:03:42.395Z"
  },
  "data": [
    {
      "_id": "0000000000000000000003e9",
      "hostId": "000000000000000000000002",
      "title": "Nile View Apartment",
      "description": "A sunny sitting room opens onto a balcony above the Nile. Prepare breakfast in the equipped kitchen and enjoy your own living space between neighbourhood walks. Set in Zamalek, Cairo.",
      "propertyType": "apartment",
      "roomType": "entire",
      "categories": ["Nile views"],
      "capacity": {
        "guests": 3,
        "bedrooms": 1,
        "beds": 2,
        "bathrooms": 1
      },
      "amenities": ["wifi"],
      "address": {
        "city": "Cairo",
        "region": "Cairo",
        "country": "Egypt"
      },
      "neighbourhood": "Zamalek",
      "publicLocation": {
        "type": "Point",
        "coordinates": [31.225743043421858]
      },
      "timezone": "Africa/Cairo",
      "photos": [
        {
          "url": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp",
          "widths": {
            "400": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/400.webp",
            "800": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/800.webp",
            "1024": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp"
          },
          "caption": "Sunlit living room with a sofa and coffee table",
          "order": 0
        }
      ],
      "pricePerNight": 4500,
      "pricing": {
        "pricePerNight": 4500,
        "weekendPrice": 5000,
        "cleaningFee": 2000,
        "weeklyDiscountBps": 1500,
        "monthlyDiscountBps": 2500
      },
      "settings": {
        "instantBook": true,
        "minNights": 2,
        "maxNights": 90,
        "advanceNoticeDays": 0,
        "bookingWindowMonths": 12,
        "checkInFrom": "15:00",
        "checkInTo": "22:00",
        "checkOut": "11:00",
        "cancellationPolicy": "flexible"
      },
      "houseRules": {
        "pets": true,
        "smoking": false,
        "events": false,
        "quietHours": "22:00–08:00",
        "additional": "Please respect the neighbours."
      },
      "safety": {
        "smokeAlarm": true,
        "carbonMonoxideAlarm": false,
        "exteriorCamera": false,
        "cameraDetails": ""
      },
      "ratingSummary": {
        "avg": 4.833333333333333,
        "count": 12,
        "categories": {
          "cleanliness": 4.5,
          "accuracy": 4.333333333333333,
          "checkIn": 4.5,
          "communication": 4.416666666666667,
          "location": 4.416666666666667,
          "value": 4.5
        }
      },
      "publishedAt": "2026-08-18T12:00:00.000Z"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20,
  "unavailableListingIds": [],
  "unavailableCount": 0
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Admin cannot read private wishlist); 403 (covered by Postman: Host cannot read another wishlist); 404 (covered by Postman: Deleted wishlist not found). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/admin/listings/:id

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
PATCH /api/admin/listings/{{adminListingId}}
Origin: https://<your-app-origin>
Content-Type: application/json

{"reason": "Postman support review", "suspended": true}
```

Validated body fields:

- `reason`: string (required), minLength 3, maxLength 500
- `suspended`: boolean (required)

**Response:** 200.

```json
{
  "_id": "0000000000000000000003e9",
  "title": "Nile View Apartment",
  "status": "suspended"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/admin/reports/:id

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
PATCH /api/admin/reports/0000000000000000000130b2
Origin: https://<your-app-origin>
Content-Type: application/json

{"status": "resolved", "reason": "Review checked and restored after investigation"}
```

Validated body fields:

- `status`: "resolved" / "dismissed" (required)
- `reason`: string (required), minLength 3, maxLength 500

**Response:** 200.

```json
{
  "_id": "0000000000000000000130b2",
  "reporterId": "000000000000000000000002",
  "targetType": "review",
  "targetId": "000000000000000000011d28",
  "bookingId": "000000000000000000011558",
  "reason": "other",
  "details": "Please review this feedback for relevance to the completed stay.",
  "status": "resolved",
  "createdAt": "2026-11-01T17:02:33.247Z",
  "updatedAt": "2026-11-01T17:04:42.637Z",
  "moderation": {
    "active": false,
    "before": {
      "hidden": false
    },
    "after": {
      "hidden": false
    },
    "at": "2026-11-01T17:04:42.545Z",
    "by": "000000000000000000000003",
    "reason": "Support verified review context"
  },
  "handledAt": "2026-11-01T17:04:42.637Z",
  "handledBy": "000000000000000000000003",
  "resolutionNote": "Review checked and restored after investigation"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 409 (covered by Postman: Already handled report). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/admin/settings

**Access:** Authenticated, email-verified admin.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
PATCH /api/admin/settings
Origin: https://<your-app-origin>
Content-Type: application/json

{"reason": "Postman support review", "fees": {"guestBps": 1500, "hostBps": 500, "taxBps": 1000}, "announcement": {"enabled": true, "text": "Postman verified platform settings"}}
```

Validated body fields:

- `reason`: string (required), minLength 3, maxLength 500
- `fees`: object (required)
- `fees.guestBps`: integer (required), minimum 0, maximum 10000
- `fees.hostBps`: integer (required), minimum 0, maximum 10000
- `fees.taxBps`: integer (required), minimum 0, maximum 10000
- `announcement`: object (required)
- `announcement.enabled`: boolean (required)
- `announcement.text`: string (required), maxLength 500
- `approvalRequired`: boolean

**Response:** 200.

```json
{
  "fees": {
    "guestBps": 1500,
    "hostBps": 500,
    "taxBps": 1000
  },
  "announcement": {
    "enabled": true,
    "text": "<omitted one-time or email content>"
  },
  "approvalRequired": false
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Settings validation). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/admin/users/:id

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
PATCH /api/admin/users/{{adminTargetId}}
Origin: https://<your-app-origin>
Content-Type: application/json

{"reason": "Postman support review", "status": "suspended"}
```

Validated body fields:

- `reason`: string (required), minLength 3, maxLength 500
- `status`: "active" / "suspended" (required)

**Response:** 200.

```json
{
  "_id": "000000000000000000000001",
  "firstName": "Nour",
  "lastName": "Adel",
  "email": "guest@ebdbnb.test",
  "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
  "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
  "languages": ["English"],
  "roles": ["guest"],
  "status": "suspended",
  "preferredMode": "traveling",
  "notificationPrefs": {
    "booking": true,
    "messages": true,
    "reviews": true
  },
  "hostStats": {
    "averageRating": null,
    "cancellationRate": null,
    "superhost": false,
    "cancellationCount": 0
  },
  "createdAt": "2025-11-01T17:02:19.366Z",
  "updatedAt": "2026-11-01T17:02:42.573Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Cannot suspend admin). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/auth/password

**Access:** Authenticated; full authentication within ten minutes; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
PATCH /api/auth/password
Origin: https://<your-app-origin>
Content-Type: application/json

{"currentPassword": "Cobalt!Lock602", "password": "Harbour!Postman602"}
```

Validated body fields:

- `currentPassword`: string (required), minLength 1, maxLength 200
- `password`: string (required)

**Response:** 200.

```json
{
  "message": "Password changed. Other devices were signed out."
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 RECENT_AUTH_REQUIRED; 429 for rate limiting or account lockout. Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/hosting/payouts

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
PATCH /api/hosting/payouts
Origin: https://<your-app-origin>
Content-Type: application/json

{"method": "demo_transfer", "schedule": "monthly"}
```

Validated body fields:

- `method`: "demo_wallet" / "demo_transfer" (required)
- `schedule`: "daily" / "weekly" / "monthly" (required)

**Response:** 200.

```json
{
  "method": "demo_transfer",
  "schedule": "monthly",
  "simulated": true
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Reject bank data). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/hosting/quick-replies/:id

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
PATCH /api/hosting/quick-replies/{{phase7Reply}}
Origin: https://<your-app-origin>
Content-Type: application/json

{"name": "Postman arrival", "body": "Hello {guestFirstName}, your arrival at {listingTitle} is on {checkIn}."}
```

Validated body fields:

- `name`: string (required), minLength 1, maxLength 80
- `body`: string (required), minLength 1, maxLength 2000

**Response:** 200.

```json
{
  "_id": "6ae77126531f3918185f9d2e",
  "name": "Postman arrival",
  "body": "Hello {guestFirstName}, your arrival at {listingTitle} is on {checkIn}.",
  "updatedAt": "2026-11-01T17:04:38.427Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/listings/:id

**Access:** Authenticated, email verified; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
PATCH /api/listings/{{draftId}}
Origin: https://<your-app-origin>
Content-Type: application/json

{"title": "Postman courtyard updated", "pricing": {"cleaningFee": 1000, "earlyBirdDays": 30, "earlyBirdDiscountBps": 1500, "lastMinuteDays": 3, "lastMinuteDiscountBps": 1000}}
```

Validated body fields:

- `title`: string, maxLength 50
- `description`: string, maxLength 500
- `propertyType`: "apartment" / "house" / "villa" / "guesthouse" / "cabin" / "eco_lodge"
- `roomType`: "entire" / "private" / "shared"
- `categories`: array, maxItems 3
- `amenities`: array, maxItems 30
- `capacity`: object
- `capacity.guests`: integer, minimum 1, maximum 16
- `capacity.bedrooms`: integer, minimum 0, maximum 50
- `capacity.beds`: integer, minimum 1, maximum 50
- `capacity.bathrooms`: number, minimum 0, maximum 50
- `address`: object
- `address.line1`: string, maxLength 200
- `address.city`: string, maxLength 100
- `address.region`: string, maxLength 100
- `address.country`: string, maxLength 100
- `address.postalCode`: string, maxLength 20
- `neighbourhood`: string, maxLength 100
- `timezone`: string, maxLength 100
- `location`: object
- `location.type`: Point (required)
- `location.coordinates`: array (required), minItems 2, maxItems 2
- `pricePerNight`: integer, minimum 0, maximum 100000000
- `pricing`: object
- `pricing.pricePerNight`: integer, minimum 0, maximum 100000000
- `pricing.weekendPrice`: one of the shared schema alternatives
- `pricing.cleaningFee`: integer, minimum 0, maximum 100000000
- `pricing.weeklyDiscountBps`: integer, minimum 0, maximum 10000
- `pricing.monthlyDiscountBps`: integer, minimum 0, maximum 10000
- `settings`: object
- `settings.instantBook`: boolean
- `settings.minNights`: integer, minimum 1, maximum 366
- `settings.maxNights`: integer, minimum 1, maximum 366
- `settings.advanceNoticeDays`: integer, minimum 0, maximum 7
- `settings.bookingWindowMonths`: one of the shared schema alternatives
- `settings.checkInFrom`: string
- `settings.checkInTo`: string
- `settings.checkOut`: string
- `settings.cancellationPolicy`: "flexible" / "moderate" / "strict"
- `houseRules`: object
- `houseRules.pets`: boolean
- `houseRules.smoking`: boolean
- `houseRules.events`: boolean
- `houseRules.quietHours`: string, maxLength 100
- `houseRules.additional`: string, maxLength 500
- `safety`: object
- `safety.smokeAlarm`: boolean
- `safety.carbonMonoxideAlarm`: boolean
- `safety.exteriorCamera`: boolean
- `safety.cameraDetails`: string, maxLength 500
- `checkInInstructions`: string, maxLength 2000

**Response:** 200.

```json
{
  "_id": "6ae770ad531f3918185f9bda",
  "hostId": "6ae770ab531f3918185f9bd4",
  "status": "draft",
  "quality": {
    "score": 15,
    "checklist": [
      {
        "step": "photos",
        "label": "Add at least 8 photos",
        "weight": 20,
        "complete": false
      }
    ]
  },
  "missingSteps": [
    {
      "path": "property",
      "step": "property",
      "message": "Complete property type"
    }
  ],
  "pricePerNight": 8500,
  "title": "Postman courtyard updated",
  "categories": [],
  "amenities": [],
  "pricing": {
    "cleaningFee": 1000,
    "weeklyDiscountBps": 0,
    "monthlyDiscountBps": 0,
    "pricePerNight": 8500
  },
  "settings": {
    "instantBook": true,
    "minNights": 1,
    "maxNights": 90,
    "advanceNoticeDays": 0,
    "bookingWindowMonths": 12,
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "cancellationPolicy": "flexible"
  },
  "ratingSummary": {
    "avg": 0,
    "count": 0
  },
  "createdAt": "2026-11-01T17:02:37.562Z",
  "updatedAt": "2026-11-01T17:02:37.763Z",
  "photos": []
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Reject conflicting prices); 403 (covered by Postman: Another owner write); 400 (covered by Postman: Invalid write id); 404 (covered by Postman: Missing write id). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/listings/:id/photos

**Access:** Authenticated, email verified; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
PATCH /api/listings/{{hostingId}}/photos
Origin: https://<your-app-origin>
Content-Type: application/json

{"photos":{{hostingPhotos}}}
```

Validated body fields:

- `photos`: array (required), minItems 1, maxItems 30
- `photos[].id`: string (required)
- `photos[].caption`: string (required), maxLength 200

**Response:** 200.

```json
{
  "_id": "6ae770b4531f3918185f9c10",
  "hostId": "000000000000000000000002",
  "status": "draft",
  "quality": {
    "score": 40,
    "checklist": [
      {
        "step": "photos",
        "label": "Add at least 8 photos",
        "weight": 20,
        "complete": false
      }
    ]
  },
  "missingSteps": [],
  "pricePerNight": 9000,
  "title": "Postman garden retreat",
  "description": "A private peaceful apartment for local verification.",
  "propertyType": "apartment",
  "roomType": "entire",
  "categories": [],
  "capacity": {
    "bathrooms": 1,
    "bedrooms": 1,
    "beds": 1,
    "guests": 2
  },
  "amenities": [],
  "address": {
    "city": "Cairo",
    "country": "Egypt",
    "line1": "Private garden road"
  },
  "location": {
    "type": "Point",
    "coordinates": [31.24]
  },
  "publicLocation": {
    "type": "Point",
    "coordinates": [31.23821753840616]
  },
  "timezone": "Africa/Cairo",
  "pricing": {
    "cleaningFee": 0,
    "weeklyDiscountBps": 0,
    "monthlyDiscountBps": 0,
    "pricePerNight": 9000
  },
  "settings": {
    "instantBook": true,
    "minNights": 1,
    "maxNights": 90,
    "advanceNoticeDays": 0,
    "bookingWindowMonths": 12,
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "cancellationPolicy": "flexible"
  },
  "houseRules": {
    "events": false,
    "pets": false,
    "smoking": false
  },
  "safety": {
    "carbonMonoxideAlarm": false,
    "exteriorCamera": false,
    "smokeAlarm": true
  },
  "ratingSummary": {
    "avg": 0,
    "count": 0
  },
  "createdAt": "2026-11-01T17:02:44.329Z",
  "updatedAt": "2026-11-01T17:02:46.529Z",
  "photos": [
    {
      "_id": "6ae770b4531f3918185f9c11",
      "url": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/1024.webp",
      "widths": {
        "400": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/400.webp",
        "800": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/800.webp",
        "1024": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/1024.webp"
      },
      "caption": "Garden view",
      "order": 0
    }
  ]
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/users/me

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
PATCH /api/users/me
Origin: https://<your-app-origin>
Content-Type: application/json

{"bio": "I enjoy slow travel and exploring local neighbourhoods.", "languages": ["Arabic", "English"], "homeCity": "Cairo"}
```

Validated body fields:

- `firstName`: string, minLength 1, maxLength 100
- `lastName`: string, minLength 1, maxLength 100
- `bio`: string, maxLength 500
- `languages`: array, maxItems 20
- `homeCity`: string, maxLength 100

**Response:** 200.

```json
{
  "user": {
    "_id": "000000000000000000000001",
    "firstName": "Nour",
    "lastName": "Adel",
    "email": "guest@ebdbnb.test",
    "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
    "bio": "I enjoy slow travel and exploring local neighbourhoods.",
    "languages": ["Arabic"],
    "homeCity": "Cairo",
    "roles": ["guest"],
    "status": "active",
    "preferredMode": "traveling",
    "notificationPrefs": {
      "booking": true,
      "messages": true,
      "reviews": true
    },
    "hostStats": {
      "averageRating": null,
      "cancellationRate": null,
      "superhost": false,
      "cancellationCount": 0
    },
    "createdAt": "2025-11-01T17:02:19.366Z",
    "updatedAt": "2026-11-01T17:03:42.089Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Reject profile role injection). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/users/me/mode

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
PATCH /api/users/me/mode
Origin: https://<your-app-origin>
Content-Type: application/json

{"mode": "traveling"}
```

Validated body fields:

- `mode`: "traveling" / "hosting" (required)

**Response:** 200.

```json
{
  "user": {
    "_id": "000000000000000000000002",
    "firstName": "Salma",
    "lastName": "Hassan",
    "email": "host@ebdbnb.test",
    "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
    "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
    "languages": ["English"],
    "roles": ["guest"],
    "status": "active",
    "preferredMode": "traveling",
    "modeChosenAt": "2026-11-01T17:02:40.850Z",
    "notificationPrefs": {
      "booking": true,
      "messages": true,
      "reviews": true
    },
    "hostStats": {
      "completedStays": 30,
      "reviewCount": 28,
      "averageRating": 4.892857142857143,
      "eligibleRequests": 11,
      "answeredRequests": 11,
      "responseRate": 1,
      "cancellationCount": 0,
      "confirmedReservations": 36,
      "cancellationRate": 0,
      "superhost": true,
      "windowFrom": "2025-11-01T17:02:33.425Z",
      "lastComputedAt": "2026-11-01T17:02:33.425Z"
    },
    "createdAt": "2025-11-01T17:02:19.366Z",
    "updatedAt": "2026-11-01T17:02:40.850Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/users/me/notification-preferences

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
PATCH /api/users/me/notification-preferences
Origin: https://<your-app-origin>
Content-Type: application/json

{"booking": true, "messages": false, "reviews": true}
```

Validated body fields:

- `booking`: boolean (required)
- `messages`: boolean (required)
- `reviews`: boolean (required)

**Response:** 200.

```json
{
  "booking": true,
  "messages": false,
  "reviews": true
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Security preference cannot be disabled). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PATCH /api/wishlists/:id

**Access:** Authenticated; caller owns the wishlist (no admin bypass).

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
PATCH /api/wishlists/{{phase6Wishlist}}
Origin: https://<your-app-origin>
Content-Type: application/json

{"name": "A Nile weekend"}
```

Validated body fields:

- `name`: string (required), minLength 1, maxLength 60

**Response:** 200.

```json
{
  "_id": "6ae770ee531f3918185f9d17",
  "name": "A Nile weekend",
  "listingIds": ["0000000000000000000003e9"],
  "count": 1,
  "cover": {
    "url": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp",
    "caption": "Sunlit living room with a sofa and coffee table"
  },
  "createdAt": "2026-11-01T17:03:42.395Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/admin/bookings/:id/cancellation

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/admin/bookings/0000000000000000000128e2/cancellation
Origin: https://<your-app-origin>
Content-Type: application/json

{"version": "{{phase8CancelVersion}}", "reason": "Full support cancellation after goodwill"}
```

Validated body fields:

- `version`: string (required)
- `reason`: string (required), minLength 3, maxLength 1000

**Response:** 200.

```json
{
  "_id": "0000000000000000000128e2",
  "code": "EBD-TODAY02",
  "listingId": "0000000000000000000003ed",
  "guestId": "000000000000000000000011",
  "hostId": "000000000000000000000002",
  "type": "request",
  "status": "cancelled_by_admin",
  "checkIn": "2026-11-02",
  "checkOut": "2026-11-05",
  "nights": 3,
  "guests": {
    "adults": 2,
    "children": 0,
    "infants": 0,
    "pets": 0
  },
  "priceSnapshot": {
    "nights": 3,
    "perNight": [
      {
        "date": "2026-11-02",
        "price": 11800
      }
    ],
    "accommodation": 35400,
    "lengthDiscount": 0,
    "discounted": 35400,
    "cleaningFee": 3000,
    "guestServiceFee": 4608,
    "taxes": 0,
    "total": 43008,
    "hostServiceFee": 1152,
    "hostPayout": 37248,
    "currency": "USD",
    "fees": {
      "guestBps": 1200,
      "hostBps": 300,
      "taxBps": 0
    }
  },
  "policySnapshot": "moderate",
  "messageToHost": "We are looking forward to our visit. Could you recommend somewhere nearby for breakfast?",
  "statusHistory": [
    {
      "status": "requested",
      "at": "2026-10-23T13:00:00.000Z",
      "by": "000000000000000000000011"
    }
  ],
  "createdAt": "2026-10-23T13:00:00.000Z",
  "cancellation": {
    "by": "000000000000000000000003",
    "at": "2026-11-01T17:04:43.202Z",
    "reason": "Full support cancellation after goodwill",
    "refundAmount": 42008
  },
  "bookedTerms": {
    "title": "Maadi Jacaranda Garden",
    "photos": ["/uploads/seed-v1-3e103d477110ce4646d05e54/1024.webp"],
    "timezone": "Africa/Cairo",
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "scheduledCheckInAt": "2026-11-02T13:00:00.000Z",
    "scheduledCheckOutAt": "2026-11-05T09:00:00.000Z",
    "address": {
      "line1": "14 Demo Lane",
      "city": "Cairo",
      "region": "Cairo",
      "country": "Egypt",
      "postalCode": "11511"
    },
    "location": {
      "type": "Point",
      "coordinates": [31.256472410726367]
    }
  },
  "payment": {
    "provider": "simulated",
    "status": "refunded",
    "paidAt": "2026-10-23T14:00:00.000Z",
    "method": "Simulated test card"
  },
  "refunds": [
    {
      "amount": 1000,
      "at": "2026-11-01T17:04:42.911Z",
      "reason": "Goodwill for arrival inconvenience",
      "status": "succeeded"
    }
  ],
  "canCancel": false,
  "contactSupport": false
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/admin/bookings/:id/refunds

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/admin/bookings/0000000000000000000128e2/refunds
Origin: https://<your-app-origin>
Content-Type: application/json

{"amount": 1000, "expectedRevision": {{phase8Revision}}, "reason": "Goodwill for arrival inconvenience"}
```

Validated body fields:

- `amount`: integer (required), maximum 9007199254740991
- `expectedRevision`: integer (required), minimum 0, maximum 9007199254740991
- `reason`: string (required), minLength 3, maxLength 500

**Response:** 201.

```json
{
  "bookingId": "0000000000000000000128e2",
  "amount": 1000,
  "status": "succeeded",
  "refunded": 1000,
  "remainingPaid": 42008,
  "revision": 1
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 409 (covered by Postman: Retry cannot refund twice). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/admin/listing-reviews/:id/decision

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/admin/listing-reviews/{{hostingId}}/decision
Origin: https://<your-app-origin>
Content-Type: application/json

{"decision":"reject","reason":"Please clarify the title"}
```

Validated body fields:

- `decision`: "approve" / "reject" (required)
- `reason`: string (required), minLength 3, maxLength 500

**Response:** 200.

```json
{
  "_id": "6ae770b4531f3918185f9c10",
  "hostId": "000000000000000000000002",
  "status": "draft",
  "reviewFeedback": "Please clarify the title",
  "quality": {
    "score": 40,
    "checklist": [
      {
        "step": "photos",
        "label": "Add at least 8 photos",
        "weight": 20,
        "complete": false
      }
    ]
  },
  "missingSteps": [],
  "pricePerNight": 9000,
  "title": "Postman garden retreat",
  "description": "A private peaceful apartment for local verification.",
  "propertyType": "apartment",
  "roomType": "entire",
  "categories": [],
  "capacity": {
    "bathrooms": 1,
    "bedrooms": 1,
    "beds": 1,
    "guests": 2
  },
  "amenities": [],
  "address": {
    "city": "Cairo",
    "country": "Egypt",
    "line1": "Private garden road"
  },
  "location": {
    "type": "Point",
    "coordinates": [31.24]
  },
  "publicLocation": {
    "type": "Point",
    "coordinates": [31.23821753840616]
  },
  "timezone": "Africa/Cairo",
  "pricing": {
    "cleaningFee": 0,
    "weeklyDiscountBps": 0,
    "monthlyDiscountBps": 0,
    "pricePerNight": 9000
  },
  "settings": {
    "instantBook": true,
    "minNights": 1,
    "maxNights": 90,
    "advanceNoticeDays": 0,
    "bookingWindowMonths": 12,
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "cancellationPolicy": "flexible"
  },
  "houseRules": {
    "events": false,
    "pets": false,
    "smoking": false
  },
  "safety": {
    "carbonMonoxideAlarm": false,
    "exteriorCamera": false,
    "smokeAlarm": true
  },
  "ratingSummary": {
    "avg": 0,
    "count": 0
  },
  "publishedAt": "2026-11-01T17:02:46.741Z",
  "createdAt": "2026-11-01T17:02:44.329Z",
  "updatedAt": "2026-11-01T17:02:48.474Z",
  "photos": [
    {
      "_id": "6ae770b4531f3918185f9c11",
      "url": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/1024.webp",
      "widths": {
        "400": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/400.webp",
        "800": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/800.webp",
        "1024": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/1024.webp"
      },
      "caption": "Garden view",
      "order": 0
    }
  ]
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/admin/reports/:id/moderation

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/admin/reports/0000000000000000000130b2/moderation
Origin: https://<your-app-origin>
Content-Type: application/json

{"action": "apply", "reason": "Support verified review context"}
```

Validated body fields:

- `action`: "apply" / "restore" (required)
- `reason`: string (required), minLength 3, maxLength 500

**Response:** 200.

```json
{
  "_id": "0000000000000000000130b2",
  "reporterId": "000000000000000000000002",
  "targetType": "review",
  "targetId": "000000000000000000011d28",
  "bookingId": "000000000000000000011558",
  "reason": "other",
  "details": "Please review this feedback for relevance to the completed stay.",
  "status": "open",
  "createdAt": "2026-11-01T17:02:33.247Z",
  "updatedAt": "2026-11-01T17:04:42.448Z",
  "__v": 0,
  "moderation": {
    "active": true,
    "at": "2026-11-01T17:04:42.435Z",
    "by": "000000000000000000000003",
    "reason": "Support verified review context",
    "before": {
      "hidden": false
    },
    "after": {
      "hidden": true
    }
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/admin/users/:id/notes

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/admin/users/{{adminTargetId}}/notes
Origin: https://<your-app-origin>
Content-Type: application/json

{"text": "Account reviewed through the admin support flow."}
```

Validated body fields:

- `text`: string (required), minLength 1, maxLength 2000

**Response:** 201.

```json
{
  "_id": "6ae770b1531f3918185f9bea",
  "actorId": "000000000000000000000003",
  "text": "<omitted one-time or email content>",
  "createdAt": "2026-11-01T17:02:41.966Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/admin/users/:id/password-reset

**Access:** Authenticated, email-verified admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/admin/users/{{adminTargetId}}/password-reset
Origin: https://<your-app-origin>
Content-Type: application/json

{"reason": "Postman support review"}
```

Validated body fields:

- `reason`: string (required), minLength 3, maxLength 500

**Response:** 200.

```json
{
  "message": "Password reset email requested"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/2fa

**Access:** Authenticated, email verified; full authentication within ten minutes; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/2fa
Origin: https://<your-app-origin>
Content-Type: application/json

{"code": "{{p9Totp}}"}
```

Validated body fields:

- `code`: string (required)

**Response:** 201.

```json
{
  "backupCodes": "<omitted one-time or email content>"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 RECENT_AUTH_REQUIRED; 429 for rate limiting or account lockout. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/2fa/backup-codes

**Access:** Authenticated; full authentication within ten minutes; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/2fa/backup-codes
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 201.

```json
{
  "backupCodes": "<omitted one-time or email content>"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 RECENT_AUTH_REQUIRED; 429 for rate limiting or account lockout. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/2fa/setup

**Access:** Authenticated, email verified; full authentication within ten minutes; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/2fa/setup
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 201.

```json
{
  "secret": "<omitted one-time or email content>",
  "otpauthUri": "<omitted one-time or email content>",
  "qrCode": "<omitted one-time or email content>",
  "expiresAt": "2026-11-01T17:14:45.429Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 RECENT_AUTH_REQUIRED; 429 for rate limiting or account lockout. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/email-verification

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/email-verification
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 200.

```json
{ "message": "Check your inbox for a verification link", "retryAfter": 60 }
```

Authenticated unverified account only. Already verified is 409 EMAIL_ALREADY_VERIFIED; a resend within one minute is 429 VERIFICATION_COOLDOWN, more than three/hour is 429 VERIFICATION_RATE_LIMIT.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 429 (covered by Postman: Verification cooldown); 409 (covered by Postman: Already verified). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/email-verification/confirmation

**Access:** Public; no session required.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/email-verification/confirmation
Content-Type: application/json

{"token": "{{verifyToken}}"}
```

Validated body fields:

- `token`: string (required)

**Response:** 200.

```json
{
  "token": "<access JWT omitted>",
  "user": {
    "_id": "6ae770ab531f3918185f9bd4",
    "firstName": "Postman",
    "lastName": "Guest",
    "email": "postman-phase2@example.test",
    "emailVerifiedAt": "2026-11-01T17:02:37.359Z",
    "bio": "",
    "languages": [],
    "roles": ["guest"],
    "status": "active",
    "preferredMode": "traveling",
    "notificationPrefs": {
      "booking": true,
      "messages": true,
      "reviews": true
    },
    "hostStats": {
      "averageRating": null,
      "cancellationRate": null,
      "superhost": false,
      "cancellationCount": 0
    },
    "createdAt": "2026-11-01T17:02:35.845Z",
    "updatedAt": "2026-11-01T17:02:37.360Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 429 for rate limiting or account lockout; 400 (covered by Postman: Verification single use). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/google

**Access:** Public; no session required.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/google
Content-Type: application/json

{"credential":"<Google Identity Services ID token>"}
```

Validated body fields:

- `credential`: string (required), minLength 1, maxLength 8192

**Response:** 200.

```json
{
  "token": "<access JWT omitted>",
  "user": {
    "_id": "507f1f77bcf86cd799439011",
    "firstName": "Nour",
    "lastName": "Adel",
    "email": "nour@example.com",
    "emailVerifiedAt": "2026-11-01T12:00:00.000Z",
    "roles": ["guest"]
  }
}
```

Illustrative safe-user excerpt. Sets session cookies, or returns the same twoFactorRequired/challengeToken branch as password login; Google tokens are verified against GOOGLE_CLIENT_ID.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 429 for rate limiting or account lockout; 409 GOOGLE_DISABLED (covered by Postman: Google disabled without client id); 400 (covered by Postman: Invalid Google input). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/google-link

**Access:** Authenticated; full authentication within ten minutes; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/google-link
Origin: https://<your-app-origin>
Content-Type: application/json

{"credential":"<verified Google ID token for this account email>"}
```

Validated body fields:

- `credential`: string (required), minLength 1, maxLength 8192

**Response:** 200.

```json
{
  "user": {
    "_id": "507f1f77bcf86cd799439011",
    "firstName": "Nour",
    "lastName": "Adel",
    "email": "nour@example.com",
    "emailVerifiedAt": "2026-11-01T12:00:00.000Z",
    "roles": ["guest"]
  },
  "message": "Google linked"
}
```

Illustrative safe-user excerpt. Requires recent authentication, matching verified email and a provider subject not attached to another account; conflicts use 409. Existing password/factors remain intact.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 RECENT_AUTH_REQUIRED; 429 for rate limiting or account lockout; 409 (covered by Postman: Google linking disabled without provider). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/login

**Access:** Public; no session required.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/login
Content-Type: application/json

{"email": "postman-phase2@example.test", "password": "Compass!River602"}
```

Validated body fields:

- `email`: string (required), maxLength 254, email
- `password`: string (required), minLength 1, maxLength 200

**Response:** 200.

```json
{
  "token": "<access JWT omitted>",
  "user": {
    "_id": "6ae770ab531f3918185f9bd4",
    "firstName": "Postman",
    "lastName": "Guest",
    "email": "postman-phase2@example.test",
    "bio": "",
    "languages": [],
    "roles": ["guest"],
    "status": "active",
    "preferredMode": "traveling",
    "notificationPrefs": {
      "booking": true,
      "messages": true,
      "reviews": true
    },
    "hostStats": {
      "averageRating": null,
      "cancellationRate": null,
      "superhost": false,
      "cancellationCount": 0
    },
    "createdAt": "2026-11-01T17:02:35.845Z",
    "updatedAt": "2026-11-01T17:02:37.174Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 429 for rate limiting or account lockout; 401 (covered by Postman: Wrong credentials); 403 (covered by Postman: Suspended login refused); 400 (covered by Postman: Reject $gt login body); 400 (covered by Postman: Reject $ne login body). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/login/2fa

**Access:** Public; no session required.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/login/2fa
Content-Type: application/json

{"challengeToken": "{{p9Challenge}}", "code": "{{p9Totp}}"}
```

Validated body fields:

- `challengeToken`: string (required), minLength 1, maxLength 2048
- `code`: string (required)

**Response:** 200.

```json
{
  "token": "<access JWT omitted>",
  "user": {
    "_id": "00000000000000000000002e",
    "firstName": "Lina",
    "lastName": "Secure",
    "email": "secure@ebdbnb.test",
    "emailVerifiedAt": "2026-11-01T17:02:27.273Z",
    "bio": "",
    "languages": [],
    "roles": ["guest"],
    "status": "active",
    "preferredMode": "traveling",
    "notificationPrefs": {
      "booking": true,
      "messages": true,
      "reviews": true
    },
    "hostStats": {
      "averageRating": null,
      "cancellationRate": null,
      "superhost": false,
      "cancellationCount": 0
    },
    "createdAt": "2026-11-01T17:02:27.280Z",
    "updatedAt": "2026-11-01T17:04:44.200Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 429 for rate limiting or account lockout; 400 (covered by Postman: Invalid challenge input); 401 (covered by Postman: Wrong backup code); 401 (covered by Postman: Challenge replay rejected). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/logout

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/logout
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 204 — no body.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/password-reset

**Access:** Public; no session required.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/password-reset
Origin: https://<your-app-origin>
Content-Type: application/json

{"email": "postman-phase2@example.test"}
```

Validated body fields:

- `email`: string (required), maxLength 254, email

**Response:** 200.

```json
{
  "message": "If an account exists, check your inbox for a password reset link"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 429 for rate limiting or account lockout. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/password-reset/confirmation

**Access:** Public; no session required.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/password-reset/confirmation
Origin: https://<your-app-origin>
Content-Type: application/json

{"token": "{{resetToken}}", "password": "New!Sunrise602"}
```

Validated body fields:

- `token`: string (required)
- `password`: string (required)

**Response:** 200.

```json
{
  "message": "Password reset. Sign in with your new password."
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 429 for rate limiting or account lockout; 400 (covered by Postman: Reset single use). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/reauthentication

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/reauthentication
Origin: https://<your-app-origin>
Content-Type: application/json

{"password": "Cobalt!Lock602", "code": "{{p9Totp}}"}
```

Validated body fields:

- `password`: string, minLength 1, maxLength 200
- `credential`: string, minLength 1, maxLength 8192
- `code`: string

**Response:** 200.

```json
{
  "message": "Identity confirmed. You can continue your security change."
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 429 for rate limiting or account lockout. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/refresh

**Access:** Refresh cookie required; an expired/missing access cookie is allowed.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/auth/refresh
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 200.

```json
{
  "token": "<access JWT omitted>",
  "user": {
    "_id": "6ae770ab531f3918185f9bd4",
    "firstName": "Postman",
    "lastName": "Guest",
    "email": "postman-phase2@example.test",
    "emailVerifiedAt": "2026-11-01T17:02:37.359Z",
    "bio": "",
    "languages": [],
    "roles": ["guest"],
    "status": "active",
    "preferredMode": "traveling",
    "notificationPrefs": {
      "booking": true,
      "messages": true,
      "reviews": true
    },
    "hostStats": {
      "averageRating": null,
      "cancellationRate": null,
      "superhost": false,
      "cancellationCount": 0
    },
    "createdAt": "2026-11-01T17:02:35.845Z",
    "updatedAt": "2026-11-01T17:02:37.360Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 429 for rate limiting or account lockout; 401 (covered by Postman: Revoked refresh cannot return). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/auth/register

**Access:** Public. The request requires JSON credentials.

**Parameters:** No path or query parameters.

**Request:**

```http
POST /api/auth/register
Content-Type: application/json

{"name":"Mina Guest","email":"mina@example.test","password":"Compass!River602"}
```

**Response:** 201 with a signed access JWT and a safe user containing `_id`, `name`, `email`, roles and account preferences. The new session can immediately call `GET /api/auth/me` using the Bearer header. The account holder also receives an email verification link. Registration sets no cookies.

**Errors:** Existing email receives 202 with `{"message":"Check your inbox to finish signing up"}` and triggers an owner notice. Invalid input returns 400 VALIDATION_ERROR. The IP limit returns 429.

### POST /api/bookings

**Access:** Authenticated, email verified.

**Parameters:** No path parameters. No query parameters.

Required header: `Idempotency-Key` (stable for retries; changed input with the same key is 409).

**Request:**

```http
POST /api/bookings
Origin: https://<your-app-origin>
Idempotency-Key: postman-booking-001
Content-Type: application/json

{"listingId": "0000000000000000000003e9", "checkIn": "{{bookingStart}}", "checkOut": "{{bookingEnd}}", "adults": 2, "total": 1, "messageToHost": "Looking forward to a quiet weekend."}
```

Validated body fields:

- `checkIn`: string (required)
- `checkOut`: string (required)
- `adults`: integer, default 1, minimum 1, maximum 16
- `children`: integer, default 0, minimum 0, maximum 15
- `infants`: integer, default 0, minimum 0, maximum 5
- `pets`: integer, default 0, minimum 0, maximum 5
- `listingId`: string (required)
- `messageToHost`: string, default "", maxLength 2000

**Response:** 201.

```json
{
  "_id": "6ae770b9531f3918185f9cc2",
  "code": "EBD-AB28C1FDCB",
  "listingId": "0000000000000000000003e9",
  "guestId": "000000000000000000000001",
  "hostId": "000000000000000000000002",
  "type": "instant",
  "status": "pending_payment",
  "checkIn": "2027-02-09",
  "checkOut": "2027-02-12",
  "nights": 3,
  "guests": {
    "adults": 2,
    "children": 0,
    "infants": 0,
    "pets": 0
  },
  "priceSnapshot": {
    "nights": 3,
    "perNight": [
      {
        "date": "2027-02-09",
        "price": 4500
      }
    ],
    "accommodation": 13500,
    "lengthDiscount": 0,
    "discounted": 13500,
    "cleaningFee": 2000,
    "guestServiceFee": 1860,
    "taxes": 0,
    "total": 17360,
    "hostServiceFee": 465,
    "hostPayout": 15035,
    "currency": "USD",
    "fees": {
      "guestBps": 1200,
      "hostBps": 300,
      "taxBps": 0
    }
  },
  "policySnapshot": "flexible",
  "messageToHost": "Looking forward to a quiet weekend.",
  "holdExpiresAt": "2026-11-01T17:17:49.709Z",
  "statusHistory": [
    {
      "status": "pending_payment",
      "at": "2026-11-01T17:02:49.709Z",
      "by": "000000000000000000000001"
    }
  ],
  "createdAt": "2026-11-01T17:02:49.716Z",
  "bookedTerms": {
    "title": "Nile View Apartment",
    "photos": ["/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp"],
    "timezone": "Africa/Cairo",
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "scheduledCheckInAt": "2027-02-09T13:00:00.000Z",
    "scheduledCheckOutAt": "2027-02-12T09:00:00.000Z",
    "address": {
      "city": "Cairo",
      "country": "Egypt"
    }
  },
  "payment": {},
  "refunds": [],
  "canCancel": true,
  "contactSupport": false
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 409 (covered by Postman: Conflicting idempotency reuse). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/bookings/:id/cancellation

**Access:** Authenticated; booking guest or host (admin cancellation uses the admin resource).

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/bookings/{{bookingId}}/cancellation
Origin: https://<your-app-origin>
Content-Type: application/json

{"version": "{{refundVersion}}", "reason": "Our travel plans changed."}
```

Validated body fields:

- `version`: string (required)
- `reason`: string (required), minLength 3, maxLength 1000

**Response:** 200.

```json
{
  "_id": "6ae770b9531f3918185f9cc2",
  "code": "EBD-AB28C1FDCB",
  "listingId": "0000000000000000000003e9",
  "guestId": "000000000000000000000001",
  "hostId": "000000000000000000000002",
  "type": "instant",
  "status": "cancelled_by_guest",
  "checkIn": "2027-02-09",
  "checkOut": "2027-02-12",
  "nights": 3,
  "guests": {
    "adults": 2,
    "children": 0,
    "infants": 0,
    "pets": 0
  },
  "priceSnapshot": {
    "nights": 3,
    "perNight": [
      {
        "date": "2027-02-09",
        "price": 4500
      }
    ],
    "accommodation": 13500,
    "lengthDiscount": 0,
    "discounted": 13500,
    "cleaningFee": 2000,
    "guestServiceFee": 1860,
    "taxes": 0,
    "total": 17360,
    "hostServiceFee": 465,
    "hostPayout": 15035,
    "currency": "USD",
    "fees": {
      "guestBps": 1200,
      "hostBps": 300,
      "taxBps": 0
    }
  },
  "policySnapshot": "flexible",
  "messageToHost": "Looking forward to a quiet weekend.",
  "holdExpiresAt": "2026-11-01T17:17:49.709Z",
  "statusHistory": [
    {
      "status": "pending_payment",
      "at": "2026-11-01T17:02:49.709Z",
      "by": "000000000000000000000001"
    }
  ],
  "createdAt": "2026-11-01T17:02:49.716Z",
  "cancellation": {
    "by": "000000000000000000000001",
    "at": "2026-11-01T17:02:51.278Z",
    "reason": "Our travel plans changed.",
    "refundAmount": 17360
  },
  "bookedTerms": {
    "title": "Nile View Apartment",
    "photos": ["/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp"],
    "timezone": "Africa/Cairo",
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "scheduledCheckInAt": "2027-02-09T13:00:00.000Z",
    "scheduledCheckOutAt": "2027-02-12T09:00:00.000Z",
    "address": {
      "city": "Cairo",
      "country": "Egypt"
    }
  },
  "payment": {
    "provider": "simulated",
    "status": "refunded",
    "paidAt": "2026-11-01T17:02:50.870Z",
    "method": "Simulated test card"
  },
  "refunds": [
    {
      "amount": 17360,
      "at": "2026-11-01T17:02:51.278Z",
      "reason": "Our travel plans changed.",
      "status": "succeeded"
    }
  ],
  "canCancel": false,
  "contactSupport": false
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 409 (covered by Postman: Cancellation is guarded). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/bookings/:id/decision

**Access:** Authenticated, email verified, host role; only this booking’s host.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/bookings/{{requestId}}/decision
Origin: https://<your-app-origin>
Content-Type: application/json

{"decision": "accept", "message": "Happy to welcome you."}
```

Validated body fields:

- `decision`: "accept" / "decline" (required)
- `message`: string, default "", maxLength 2000

**Response:** 200.

```json
{
  "_id": "6ae770bc531f3918185f9ce5",
  "code": "EBD-4955B0560B",
  "listingId": "0000000000000000000003eb",
  "guestId": "000000000000000000000001",
  "hostId": "000000000000000000000002",
  "type": "request",
  "status": "pending_payment",
  "checkIn": "2027-02-19",
  "checkOut": "2027-02-22",
  "nights": 3,
  "guests": {
    "adults": 2,
    "children": 0,
    "infants": 0,
    "pets": 0
  },
  "priceSnapshot": {
    "nights": 3,
    "perNight": [
      {
        "date": "2027-02-19",
        "price": 6900
      }
    ],
    "accommodation": 20000,
    "lengthDiscount": 0,
    "discounted": 20000,
    "cleaningFee": 2000,
    "guestServiceFee": 2640,
    "taxes": 0,
    "total": 24640,
    "hostServiceFee": 660,
    "hostPayout": 21340,
    "currency": "USD",
    "fees": {
      "guestBps": 1200,
      "hostBps": 300,
      "taxBps": 0
    }
  },
  "policySnapshot": "strict",
  "messageToHost": "We hope to enjoy a quiet oasis weekend.",
  "holdExpiresAt": "2026-11-02T17:03:37.460Z",
  "requestExpiresAt": "2026-11-02T17:02:52.046Z",
  "statusHistory": [
    {
      "status": "requested",
      "at": "2026-11-01T17:02:52.046Z",
      "by": "000000000000000000000001"
    }
  ],
  "createdAt": "2026-11-01T17:02:52.049Z",
  "bookedTerms": {
    "title": "Desert Eco-Lodge",
    "photos": ["/uploads/seed-v1-c24bec53b7d17729af037c8a/1024.webp"],
    "timezone": "Africa/Cairo",
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "scheduledCheckInAt": "2027-02-19T13:00:00.000Z",
    "scheduledCheckOutAt": "2027-02-22T09:00:00.000Z",
    "address": {
      "line1": "12 Demo Lane",
      "city": "Siwa",
      "region": "Matrouh",
      "country": "Egypt",
      "postalCode": "11511"
    },
    "location": {
      "type": "Point",
      "coordinates": [25.5182476550598]
    }
  },
  "payment": {},
  "refunds": [],
  "canCancel": false,
  "contactSupport": false
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 409 (covered by Postman: Accept cannot be repeated). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/bookings/:id/payment

**Access:** Authenticated, email verified; only the booking guest may pay.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

Required header: `Idempotency-Key` (stable for retries; changed input with the same key is 409).

**Request:**

```http
POST /api/bookings/{{bookingId}}/payment
Origin: https://<your-app-origin>
Idempotency-Key: postman-payment-001
Content-Type: application/json

{}
```

**Response:** 201.

```json
{
  "bookingId": "6ae770b9531f3918185f9cc2",
  "provider": "simulated",
  "paymentId": "sim_6ae770b9531f3918185f9cc2",
  "status": "pending",
  "amount": 17360,
  "currency": "USD",
  "holdExpiresAt": "2026-11-01T17:17:49.709Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/bookings/:id/reviews

**Access:** Authenticated, email verified; actual guest/host participant, no admin authorship bypass.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/bookings/000000000000000000011173/reviews
Origin: https://<your-app-origin>
Content-Type: application/json

{"ratings": {"overall": 5, "cleanliness": 5, "accuracy": 5, "checkIn": 5, "communication": 5, "location": 5, "value": 5}, "comment": "A comfortable apartment with clear directions and helpful local recommendations."}
```

**Response:** 201.

```json
{
  "_id": "6ae770ef531f3918185f9d18",
  "listingId": "0000000000000000000003e9",
  "subjectUserId": "000000000000000000000002",
  "direction": "guest_to_listing",
  "ratings": {
    "overall": 5,
    "cleanliness": 5,
    "accuracy": 5,
    "checkIn": 5,
    "communication": 5,
    "location": 5,
    "value": 5
  },
  "comment": "A comfortable apartment with clear directions and helpful local recommendations.",
  "createdAt": "2026-11-01T17:03:43.178Z",
  "author": {
    "_id": "000000000000000000000001",
    "firstName": "Nour",
    "lastName": "Adel",
    "avatar": {
      "url": "/uploads/avatar-22ceef3e-9ad2-4015-bfcc-8d00175edaa4/400.webp"
    }
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Review before completion forbidden); 400 (covered by Postman: Reject incomplete guest ratings); 409 (covered by Postman: Duplicate guest review); 403 (covered by Postman: Admin cannot impersonate reviewer). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/bookings/:id/withdrawal

**Access:** Authenticated, email verified; only the requesting guest.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/bookings/{{withdrawId}}/withdrawal
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 200.

```json
{
  "_id": "6ae770ec531f3918185f9d09",
  "code": "EBD-4E1AD0CBD0",
  "listingId": "0000000000000000000003eb",
  "guestId": "000000000000000000000001",
  "hostId": "000000000000000000000002",
  "type": "request",
  "status": "withdrawn",
  "checkIn": "2027-02-19",
  "checkOut": "2027-02-22",
  "nights": 3,
  "guests": {
    "adults": 2,
    "children": 0,
    "infants": 0,
    "pets": 0
  },
  "priceSnapshot": {
    "nights": 3,
    "perNight": [
      {
        "date": "2027-02-19",
        "price": 6900
      }
    ],
    "accommodation": 20000,
    "lengthDiscount": 0,
    "discounted": 20000,
    "cleaningFee": 2000,
    "guestServiceFee": 2640,
    "taxes": 0,
    "total": 24640,
    "hostServiceFee": 660,
    "hostPayout": 21340,
    "currency": "USD",
    "fees": {
      "guestBps": 1200,
      "hostBps": 300,
      "taxBps": 0
    }
  },
  "policySnapshot": "strict",
  "messageToHost": "We hope to enjoy a quiet oasis weekend.",
  "requestExpiresAt": "2026-11-02T17:03:40.303Z",
  "statusHistory": [
    {
      "status": "requested",
      "at": "2026-11-01T17:03:40.303Z",
      "by": "000000000000000000000001"
    }
  ],
  "createdAt": "2026-11-01T17:03:40.306Z",
  "bookedTerms": {
    "title": "Desert Eco-Lodge",
    "photos": ["/uploads/seed-v1-c24bec53b7d17729af037c8a/1024.webp"],
    "timezone": "Africa/Cairo",
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "scheduledCheckInAt": "2027-02-19T13:00:00.000Z",
    "scheduledCheckOutAt": "2027-02-22T09:00:00.000Z",
    "address": {
      "city": "Siwa",
      "country": "Egypt"
    }
  },
  "payment": {},
  "refunds": [],
  "canCancel": false,
  "contactSupport": false
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/conversations

**Access:** Authenticated, email verified; caller is a conversation participant.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/conversations
Origin: https://<your-app-origin>
Content-Type: application/json

{"listingId": "0000000000000000000003ec", "message": "Hello! Contact private@example.test about arrival."}
```

Validated body fields:

- `listingId`: string (required)
- `message`: string (required), minLength 1, maxLength 2000

**Response:** 201.

```json
{
  "_id": "0000000000000000000128e1",
  "message": {
    "_id": "6ae770f5531f3918185f9d27",
    "conversationId": "0000000000000000000128e1",
    "senderId": "000000000000000000000001",
    "kind": "text",
    "body": "Hello! Contact [hidden until booking is confirmed] about arrival.",
    "createdAt": "2026-11-01T17:03:49.716Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 429 for rate limiting or account lockout. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/conversations/:id/messages

**Access:** Authenticated, email verified; caller is a conversation participant.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/conversations/{{conversationId}}/messages
Origin: https://<your-app-origin>
Content-Type: application/json

{"body": "Welcome! Contact me at host@example.com."}
```

Validated body fields:

- `body`: string (required), minLength 1, maxLength 2000

**Response:** 201.

```json
{
  "_id": "6ae770e9531f3918185f9ced",
  "conversationId": "6ae770a4530dd956f061f76e",
  "senderId": "000000000000000000000002",
  "kind": "text",
  "body": "Welcome! Contact me at [hidden until booking is confirmed].",
  "createdAt": "2026-11-01T17:03:37.214Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 429 for rate limiting or account lockout. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/conversations/:id/read

**Access:** Authenticated; caller is a conversation participant.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/conversations/{{phase7Conversation}}/read
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 200.

```json
{
  "conversationId": "0000000000000000000128e1",
  "readAt": "2026-11-01T17:03:50.109Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/hosting/quick-replies

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/hosting/quick-replies
Origin: https://<your-app-origin>
Content-Type: application/json

{"name": "Postman welcome", "body": "Hello {guestFirstName}, welcome to {listingTitle} on {checkIn}."}
```

Validated body fields:

- `name`: string (required), minLength 1, maxLength 80
- `body`: string (required), minLength 1, maxLength 2000

**Response:** 201.

```json
{
  "_id": "6ae77126531f3918185f9d2e",
  "name": "Postman welcome",
  "body": "Hello {guestFirstName}, welcome to {listingTitle} on {checkIn}.",
  "updatedAt": "2026-11-01T17:04:38.281Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Reject unsupported placeholder). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/hosting/quick-replies/:id/preview

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/hosting/quick-replies/{{phase7Reply}}/preview
Origin: https://<your-app-origin>
Content-Type: application/json

{"conversationId": "{{phase7BookedConversation}}"}
```

Validated body fields:

- `conversationId`: string (required)

**Response:** 200.

```json
{
  "body": "Hello Nour, your arrival at Nile View Apartment is on 6 Dec 2026.",
  "name": "Postman arrival"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/hosting/scheduled-messages

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/hosting/scheduled-messages
Origin: https://<your-app-origin>
Content-Type: application/json

{"bookingId": "000000000000000000011171", "quickReplyId": "{{phase7Reply}}", "daysBefore": 1, "previewVersion": "{{phase7Preview}}"}
```

Validated body fields:

- `bookingId`: string (required)
- `quickReplyId`: string (required)
- `daysBefore`: integer (required), minimum 0, maximum 30
- `previewVersion`: string (required)

**Response:** 201.

```json
{
  "_id": "6ae77126531f3918185f9d2f",
  "bookingId": "000000000000000000011171",
  "conversationId": "6ae770a3530dd956f061f768",
  "name": "Postman arrival",
  "body": "Hello Nour, your arrival at Nile View Apartment is on 6 Dec 2026.",
  "daysBefore": 1,
  "scheduledFor": "2026-12-05T13:00:00.000Z",
  "status": "pending",
  "bookingCode": "EBD-DEMO01",
  "listingTitle": "Nile View Apartment"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 409 (covered by Postman: Duplicate occurrence conflicts). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/hosting/scheduled-messages/preview

**Access:** Authenticated, email verified, host role; only caller-owned host data.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/hosting/scheduled-messages/preview
Origin: https://<your-app-origin>
Content-Type: application/json

{"bookingId": "000000000000000000011171", "quickReplyId": "{{phase7Reply}}", "daysBefore": 1}
```

Validated body fields:

- `bookingId`: string (required)
- `quickReplyId`: string (required)
- `daysBefore`: integer (required), minimum 0, maximum 30

**Response:** 200.

```json
{
  "body": "Hello Nour, your arrival at Nile View Apartment is on 6 Dec 2026.",
  "name": "Postman arrival",
  "scheduledFor": "2026-12-05T13:00:00.000Z",
  "previewVersion": "d298f9cfc11c3c3bc96f3edcebd27baef6dbeb3905430e68ed3fce5b0f1eb029",
  "bookingCode": "EBD-DEMO01",
  "listingTitle": "Nile View Apartment",
  "guestFirstName": "Nour",
  "conversationId": "6ae770a3530dd956f061f768"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/listings

**Access:** Authenticated, email verified.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/listings
Origin: https://<your-app-origin>
Content-Type: application/json

{"title": "Postman courtyard", "pricePerNight": 8500, "status": "listed", "hostId": "000000000000000000000002", "ratingSummary": {"avg": 5, "count": 99}}
```

Validated body fields:

- `title`: string, maxLength 50
- `description`: string, maxLength 500
- `propertyType`: "apartment" / "house" / "villa" / "guesthouse" / "cabin" / "eco_lodge"
- `roomType`: "entire" / "private" / "shared"
- `categories`: array, maxItems 3
- `amenities`: array, maxItems 30
- `capacity`: object
- `capacity.guests`: integer, minimum 1, maximum 16
- `capacity.bedrooms`: integer, minimum 0, maximum 50
- `capacity.beds`: integer, minimum 1, maximum 50
- `capacity.bathrooms`: number, minimum 0, maximum 50
- `address`: object
- `address.line1`: string, maxLength 200
- `address.city`: string, maxLength 100
- `address.region`: string, maxLength 100
- `address.country`: string, maxLength 100
- `address.postalCode`: string, maxLength 20
- `neighbourhood`: string, maxLength 100
- `timezone`: string, maxLength 100
- `location`: object
- `location.type`: Point (required)
- `location.coordinates`: array (required), minItems 2, maxItems 2
- `pricePerNight`: integer, minimum 0, maximum 100000000
- `pricing`: object
- `pricing.pricePerNight`: integer, minimum 0, maximum 100000000
- `pricing.weekendPrice`: one of the shared schema alternatives
- `pricing.cleaningFee`: integer, minimum 0, maximum 100000000
- `pricing.weeklyDiscountBps`: integer, minimum 0, maximum 10000
- `pricing.monthlyDiscountBps`: integer, minimum 0, maximum 10000
- `settings`: object
- `settings.instantBook`: boolean
- `settings.minNights`: integer, minimum 1, maximum 366
- `settings.maxNights`: integer, minimum 1, maximum 366
- `settings.advanceNoticeDays`: integer, minimum 0, maximum 7
- `settings.bookingWindowMonths`: one of the shared schema alternatives
- `settings.checkInFrom`: string
- `settings.checkInTo`: string
- `settings.checkOut`: string
- `settings.cancellationPolicy`: "flexible" / "moderate" / "strict"
- `houseRules`: object
- `houseRules.pets`: boolean
- `houseRules.smoking`: boolean
- `houseRules.events`: boolean
- `houseRules.quietHours`: string, maxLength 100
- `houseRules.additional`: string, maxLength 500
- `safety`: object
- `safety.smokeAlarm`: boolean
- `safety.carbonMonoxideAlarm`: boolean
- `safety.exteriorCamera`: boolean
- `safety.cameraDetails`: string, maxLength 500
- `checkInInstructions`: string, maxLength 2000

**Response:** 201.

```json
{
  "_id": "6ae770ad531f3918185f9bda",
  "hostId": "6ae770ab531f3918185f9bd4",
  "status": "draft",
  "quality": {
    "score": 15,
    "checklist": [
      {
        "step": "photos",
        "label": "Add at least 8 photos",
        "weight": 20,
        "complete": false
      }
    ]
  },
  "missingSteps": [
    {
      "path": "property",
      "step": "property",
      "message": "Complete property type"
    }
  ],
  "pricePerNight": 8500,
  "title": "Postman courtyard",
  "categories": [],
  "amenities": [],
  "pricing": {
    "cleaningFee": 0,
    "weeklyDiscountBps": 0,
    "monthlyDiscountBps": 0,
    "pricePerNight": 8500
  },
  "settings": {
    "instantBook": true,
    "minNights": 1,
    "maxNights": 90,
    "advanceNoticeDays": 0,
    "bookingWindowMonths": 12,
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "cancellationPolicy": "flexible"
  },
  "ratingSummary": {
    "avg": 0,
    "count": 0
  },
  "createdAt": "2026-11-01T17:02:37.562Z",
  "updatedAt": "2026-11-01T17:02:37.562Z",
  "photos": []
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Unauthenticated listing write); 403 EMAIL_NOT_VERIFIED (covered by Postman: Unverified listing write). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/listings/:id/calendar-token

**Access:** Authenticated, email verified; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/listings/{{hostingId}}/calendar-token
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 201.

```json
{
  "url": "http://127.0.0.1:3000/api/listings/6ae770b4531f3918185f9c10/calendar.ics?token=<redacted>"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/listings/:id/photos

**Access:** Authenticated, email verified; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:** multipart field `photo`; JPEG/PNG/WebP, maximum 8 MiB.

```http
POST /api/listings/{{hostingId}}/photos
Origin: https://<your-app-origin>
Content-Type: multipart/form-data; boundary=<generated by client>

photo: <JPEG/PNG/WebP bytes>
```

**Response:** 201.

```json
{
  "_id": "6ae770b4531f3918185f9c10",
  "hostId": "000000000000000000000002",
  "status": "draft",
  "quality": {
    "score": 40,
    "checklist": [
      {
        "step": "photos",
        "label": "Add at least 8 photos",
        "weight": 20,
        "complete": false
      }
    ]
  },
  "missingSteps": [
    {
      "path": "photos",
      "step": "photos",
      "message": "Complete photos"
    }
  ],
  "pricePerNight": 9000,
  "title": "Postman garden retreat",
  "description": "A private peaceful apartment for local verification.",
  "propertyType": "apartment",
  "roomType": "entire",
  "categories": [],
  "capacity": {
    "bathrooms": 1,
    "bedrooms": 1,
    "beds": 1,
    "guests": 2
  },
  "amenities": [],
  "address": {
    "city": "Cairo",
    "country": "Egypt",
    "line1": "Private garden road"
  },
  "location": {
    "type": "Point",
    "coordinates": [31.24]
  },
  "publicLocation": {
    "type": "Point",
    "coordinates": [31.23821753840616]
  },
  "timezone": "Africa/Cairo",
  "pricing": {
    "cleaningFee": 0,
    "weeklyDiscountBps": 0,
    "monthlyDiscountBps": 0,
    "pricePerNight": 9000
  },
  "settings": {
    "instantBook": true,
    "minNights": 1,
    "maxNights": 90,
    "advanceNoticeDays": 0,
    "bookingWindowMonths": 12,
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "cancellationPolicy": "flexible"
  },
  "houseRules": {
    "events": false,
    "pets": false,
    "smoking": false
  },
  "safety": {
    "carbonMonoxideAlarm": false,
    "exteriorCamera": false,
    "smokeAlarm": true
  },
  "ratingSummary": {
    "avg": 0,
    "count": 0
  },
  "createdAt": "2026-11-01T17:02:44.329Z",
  "updatedAt": "2026-11-01T17:02:44.869Z",
  "photos": [
    {
      "_id": "6ae770b4531f3918185f9c11",
      "url": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/1024.webp",
      "widths": {
        "400": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/400.webp",
        "800": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/800.webp",
        "1024": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/1024.webp"
      },
      "caption": "",
      "order": 0
    }
  ]
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/listings/:id/publication

**Access:** Authenticated, email verified; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/listings/{{hostingId}}/publication
Origin: https://<your-app-origin>
Content-Type: application/json

{}
```

**Response:** 201.

```json
{
  "listing": {
    "_id": "6ae770b4531f3918185f9c10",
    "hostId": "000000000000000000000002",
    "status": "listed",
    "quality": {
      "score": 40,
      "checklist": [
        {
          "step": "photos",
          "label": "Add at least 8 photos",
          "weight": 20,
          "complete": false
        }
      ]
    },
    "missingSteps": [],
    "pricePerNight": 9000,
    "title": "Postman garden retreat",
    "description": "A private peaceful apartment for local verification.",
    "propertyType": "apartment",
    "roomType": "entire",
    "categories": [],
    "capacity": {
      "bathrooms": 1,
      "bedrooms": 1,
      "beds": 1,
      "guests": 2
    },
    "amenities": [],
    "address": {
      "city": "Cairo",
      "country": "Egypt",
      "line1": "Private garden road"
    },
    "location": {
      "type": "Point",
      "coordinates": [31.24]
    },
    "publicLocation": {
      "type": "Point",
      "coordinates": [31.23821753840616]
    },
    "timezone": "Africa/Cairo",
    "pricing": {
      "cleaningFee": 0,
      "weeklyDiscountBps": 0,
      "monthlyDiscountBps": 0,
      "pricePerNight": 9000
    },
    "settings": {
      "instantBook": true,
      "minNights": 1,
      "maxNights": 90,
      "advanceNoticeDays": 0,
      "bookingWindowMonths": 12,
      "checkInFrom": "15:00",
      "checkInTo": "22:00",
      "checkOut": "11:00",
      "cancellationPolicy": "flexible"
    },
    "houseRules": {
      "events": false,
      "pets": false,
      "smoking": false
    },
    "safety": {
      "carbonMonoxideAlarm": false,
      "exteriorCamera": false,
      "smokeAlarm": true
    },
    "ratingSummary": {
      "avg": 0,
      "count": 0
    },
    "publishedAt": "2026-11-01T17:02:46.741Z",
    "createdAt": "2026-11-01T17:02:44.329Z",
    "updatedAt": "2026-11-01T17:02:46.744Z",
    "photos": [
      {
        "_id": "6ae770b4531f3918185f9c11",
        "url": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/1024.webp",
        "widths": {
          "400": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/400.webp",
          "800": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/800.webp",
          "1024": "/uploads/upload-a34cbcd2-9207-4d64-8893-f452b961c6e5/1024.webp"
        },
        "caption": "Garden view",
        "order": 0
      }
    ]
  },
  "user": {
    "_id": "000000000000000000000002",
    "firstName": "Salma",
    "lastName": "Hassan",
    "email": "host@ebdbnb.test",
    "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
    "bio": "I enjoy welcoming people and discovering new neighbourhoods.",
    "languages": ["English"],
    "roles": ["guest"],
    "status": "active",
    "preferredMode": "hosting",
    "modeChosenAt": "2026-11-01T17:02:46.736Z",
    "notificationPrefs": {
      "booking": true,
      "messages": true,
      "reviews": true
    },
    "hostStats": {
      "completedStays": 30,
      "reviewCount": 28,
      "averageRating": 4.892857142857143,
      "eligibleRequests": 11,
      "answeredRequests": 11,
      "responseRate": 1,
      "cancellationCount": 0,
      "confirmedReservations": 36,
      "cancellationRate": 0,
      "superhost": true,
      "windowFrom": "2025-11-01T17:02:33.425Z",
      "lastComputedAt": "2026-11-01T17:02:33.425Z"
    },
    "createdAt": "2025-11-01T17:02:19.366Z",
    "updatedAt": "2026-11-01T17:02:46.736Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Publication reports all missing steps). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/notifications/read

**Access:** Authenticated.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/notifications/read
Origin: https://<your-app-origin>
Content-Type: application/json

{"ids": ["{{notificationId}}"]}
```

Validated body fields:

- `all`: boolean
- `ids`: array, minItems 1, maxItems 50

**Response:** 200.

```json
{
  "updated": 1
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 404 (covered by Postman: Reject another user notification ID); 404 NOTIFICATION_NOT_FOUND (covered by Postman: Reject mixed notification ownership atomically). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/payments/simulated/:paymentId/confirmation

**Access:** Authenticated, email verified; only the booking guest may pay.

**Parameters:** `paymentId` path parameter (provider payment identifier). No query parameters.

**Request:**

```http
POST /api/payments/simulated/{{paymentId}}/confirmation
Origin: https://<your-app-origin>
Content-Type: application/json

{"cardNumber": "4242424242424242"}
```

Validated body fields:

- `cardNumber`: validated value (required)

**Response:** 200.

```json
{
  "_id": "6ae770b9531f3918185f9cc2",
  "code": "EBD-AB28C1FDCB",
  "listingId": "0000000000000000000003e9",
  "guestId": "000000000000000000000001",
  "hostId": "000000000000000000000002",
  "type": "instant",
  "status": "confirmed",
  "checkIn": "2027-02-09",
  "checkOut": "2027-02-12",
  "nights": 3,
  "guests": {
    "adults": 2,
    "children": 0,
    "infants": 0,
    "pets": 0
  },
  "priceSnapshot": {
    "nights": 3,
    "perNight": [
      {
        "date": "2027-02-09",
        "price": 4500
      }
    ],
    "accommodation": 13500,
    "lengthDiscount": 0,
    "discounted": 13500,
    "cleaningFee": 2000,
    "guestServiceFee": 1860,
    "taxes": 0,
    "total": 17360,
    "hostServiceFee": 465,
    "hostPayout": 15035,
    "currency": "USD",
    "fees": {
      "guestBps": 1200,
      "hostBps": 300,
      "taxBps": 0
    }
  },
  "policySnapshot": "flexible",
  "messageToHost": "Looking forward to a quiet weekend.",
  "holdExpiresAt": "2026-11-01T17:17:49.709Z",
  "statusHistory": [
    {
      "status": "pending_payment",
      "at": "2026-11-01T17:02:49.709Z",
      "by": "000000000000000000000001"
    }
  ],
  "createdAt": "2026-11-01T17:02:49.716Z",
  "bookedTerms": {
    "title": "Nile View Apartment",
    "photos": ["/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp"],
    "timezone": "Africa/Cairo",
    "checkInFrom": "15:00",
    "checkInTo": "22:00",
    "checkOut": "11:00",
    "scheduledCheckInAt": "2027-02-09T13:00:00.000Z",
    "scheduledCheckOutAt": "2027-02-12T09:00:00.000Z",
    "address": {
      "line1": "10 Demo Lane",
      "city": "Cairo",
      "region": "Cairo",
      "country": "Egypt",
      "postalCode": "11511"
    },
    "location": {
      "type": "Point",
      "coordinates": [31.222545759936878]
    }
  },
  "payment": {
    "provider": "simulated",
    "status": "succeeded",
    "paidAt": "2026-11-01T17:02:50.870Z",
    "method": "Simulated test card"
  },
  "refunds": [],
  "canCancel": true,
  "contactSupport": false
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Reject an undocumented card); 402 (covered by Postman: Documented decline); 402 (covered by Postman: Documented insufficient funds). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/payments/webhook

**Access:** Stripe signature on raw body; no browser session or Origin header. Test-mode events only.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/payments/webhook
Stripe-Signature: <signed Stripe header>
Content-Type: application/json

{"id":"evt_example","type":"payment_intent.succeeded","data":{"object":{"id":"pi_example","metadata":{"bookingId":"507f1f77bcf86cd799439011"},"amount_received":12000,"currency":"usd"}}}
```

**Response:** 200.

```json
{ "received": true }
```

Illustrative normalized Stripe envelope; submit actual signed test events. Bad signature is 400 INVALID_WEBHOOK_SIGNATURE; live events are 400 LIVE_PAYMENT_FORBIDDEN. Duplicate/unsupported verified events are acknowledged without repeating effects.

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 404 (covered by Postman: Webhook unavailable in simulated mode). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/reports

**Access:** Authenticated, email verified.

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/reports
Origin: https://<your-app-origin>
Content-Type: application/json

{"targetType": "listing", "targetId": "0000000000000000000003e9", "bookingId": "{{bookingId}}", "reason": "other", "details": "Please help review our travel arrangements."}
```

Validated body fields:

- `targetType`: "listing" / "user" / "message" / "review" (required)
- `targetId`: string (required)
- `bookingId`: string
- `reason`: "inaccurate_information" / "safety" / "harassment" / "spam" / "other" (required)
- `details`: string (required), minLength 10, maxLength 2000

**Response:** 201.

```json
{
  "_id": "6ae770bb531f3918185f9ce4",
  "status": "open",
  "createdAt": "2026-11-01T17:02:51.874Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 401 (covered by Postman: Support requires authentication). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/reviews/:id/response

**Access:** Authenticated, email verified, host role; host of the reviewed listing.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
POST /api/reviews/{{phase6Review}}/response
Origin: https://<your-app-origin>
Content-Type: application/json

{"text": "Thank you for staying with us. You are welcome back anytime."}
```

Validated body fields:

- `text`: string (required), minLength 1, maxLength 1000

**Response:** 201.

```json
{
  "_id": "6ae770ef531f3918185f9d18",
  "listingId": "0000000000000000000003e9",
  "subjectUserId": "000000000000000000000002",
  "direction": "guest_to_listing",
  "ratings": {
    "overall": 5,
    "cleanliness": 5,
    "accuracy": 5,
    "checkIn": 5,
    "communication": 5,
    "location": 5,
    "value": 5
  },
  "comment": "A comfortable apartment with clear directions and helpful local recommendations.",
  "publishedAt": "2026-11-01T17:03:44.733Z",
  "createdAt": "2026-11-01T17:03:43.178Z",
  "hostResponse": {
    "text": "<omitted one-time or email content>",
    "at": "2026-11-01T17:03:44.995Z"
  },
  "author": {
    "_id": "000000000000000000000001",
    "firstName": "Nour",
    "lastName": "Adel",
    "avatar": {
      "url": "/uploads/avatar-22ceef3e-9ad2-4015-bfcc-8d00175edaa4/400.webp"
    }
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 404 (covered by Postman: Unpublished response rejected); 409 (covered by Postman: Second host response conflicts). Unexpected failures use 500 INTERNAL_ERROR without private details.

### POST /api/wishlists

**Access:** Authenticated; caller owns the wishlist (no admin bypass).

**Parameters:** No path parameters. No query parameters.

**Request:**

```http
POST /api/wishlists
Origin: https://<your-app-origin>
Content-Type: application/json

{"name": "Postman escapes"}
```

Validated body fields:

- `name`: string (required), minLength 1, maxLength 60

**Response:** 201.

```json
{
  "_id": "6ae770ee531f3918185f9d17",
  "name": "Postman escapes",
  "listingIds": [],
  "count": 0,
  "cover": null,
  "createdAt": "2026-11-01T17:03:42.395Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Reject empty wishlist name). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PUT /api/listings/:id/calendar

**Access:** Authenticated, email verified, host or admin role; listing owner/admin.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
PUT /api/listings/{{hostingId}}/calendar
Origin: https://<your-app-origin>
Content-Type: application/json

{"start":"{{hostStart}}","end":"{{hostEnd}}","action":"block"}
```

Validated body fields:

- `start`: string (required)
- `end`: string (required)
- `action`: "block" / "unblock" / "price" / "reset_price" (required)
- `price`: integer, minimum 0, maximum 100000000

**Response:** 200.

```json
{
  "listingId": "6ae770b4531f3918185f9c10",
  "isOwner": true,
  "title": "Postman garden retreat",
  "today": "2026-11-01",
  "nights": [
    {
      "date": "2026-12-31",
      "kind": "block",
      "readOnly": false,
      "customPrice": false,
      "price": 9000
    }
  ]
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

### PUT /api/listings/:id/guidebook

**Access:** Authenticated, email verified.

**Parameters:** `id` path parameter (ObjectId). No query parameters.

**Request:**

```http
PUT /api/listings/0000000000000000000003e9/guidebook
Origin: https://<your-app-origin>
Content-Type: application/json

{"wifiName": "Nile Guests", "wifiPassword": "DemoOnly602", "houseManual": "Please keep the hallway quiet after ten.", "recommendations": "Visit the local bakery in the morning."}
```

Validated body fields:

- `wifiName`: string, default "", maxLength 100
- `wifiPassword`: string, default "", maxLength 100
- `houseManual`: string, default "", maxLength 5000
- `recommendations`: string, default "", maxLength 5000

**Response:** 200.

```json
{
  "listingId": "0000000000000000000003e9",
  "title": "Nile View Apartment",
  "guidebook": {
    "wifiName": "Nile Guests",
    "wifiPassword": "DemoOnly602",
    "houseManual": "Please keep the hallway quiet after ten.",
    "recommendations": "Visit the local bakery in the morning."
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 403 (covered by Postman: Guest cannot edit guidebook). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PUT /api/users/me/avatar

**Access:** Authenticated; caller account only.

**Parameters:** No path parameters. No query parameters.

**Request:** multipart field `photo`; JPEG/PNG/WebP, maximum 8 MiB.

```http
PUT /api/users/me/avatar
Origin: https://<your-app-origin>
Content-Type: multipart/form-data; boundary=<generated by client>

photo: <JPEG/PNG/WebP bytes>
```

**Response:** 200.

```json
{
  "user": {
    "_id": "000000000000000000000001",
    "firstName": "Nour",
    "lastName": "Adel",
    "email": "guest@ebdbnb.test",
    "emailVerifiedAt": "2026-11-01T17:02:19.366Z",
    "avatar": {
      "url": "/uploads/avatar-22ceef3e-9ad2-4015-bfcc-8d00175edaa4/400.webp"
    },
    "bio": "I enjoy slow travel and exploring local neighbourhoods.",
    "languages": ["Arabic"],
    "homeCity": "Cairo",
    "roles": ["guest"],
    "status": "active",
    "preferredMode": "traveling",
    "notificationPrefs": {
      "booking": true,
      "messages": true,
      "reviews": true
    },
    "hostStats": {
      "averageRating": null,
      "cancellationRate": null,
      "superhost": false,
      "cancellationCount": 0
    },
    "createdAt": "2025-11-01T17:02:19.366Z",
    "updatedAt": "2026-11-01T17:03:42.274Z"
  }
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership; 400 (covered by Postman: Invalid avatar missing photo). Unexpected failures use 500 INTERNAL_ERROR without private details.

### PUT /api/wishlists/:id/listings/:listingId

**Access:** Authenticated; caller owns the wishlist (no admin bypass).

**Parameters:** `id` path parameter (ObjectId); `listingId` path parameter (ObjectId). No query parameters.

**Request:**

```http
PUT /api/wishlists/{{phase6Wishlist}}/listings/0000000000000000000003e9
Origin: https://<your-app-origin>
```

**Response:** 200.

```json
{
  "_id": "6ae770ee531f3918185f9d17",
  "name": "Postman escapes",
  "listingIds": ["0000000000000000000003e9"],
  "count": 1,
  "cover": {
    "url": "/uploads/seed-v1-47382faf9f81f1860aee4ba3/1024.webp",
    "caption": "Sunlit living room with a sofa and coffee table"
  },
  "createdAt": "2026-11-01T17:03:42.395Z"
}
```

**Errors:** 400 VALIDATION_ERROR (invalid/unknown input); 400 INVALID_ID; 404 for an absent or inaccessible resource; 403 BAD_ORIGIN on cookie-authenticated writes; 401 for missing/expired/revoked session; 403 for insufficient role/verification/ownership. Unexpected failures use 500 INTERNAL_ERROR without private details.

## Privacy, shared wishlists and payment reconciliation

### GET /api/users/me/export

- Access: Signed-in account, cookie or Bearer.
- Parameters: None.
- Request: Empty body.
- Response: 200 JSON attachment with exportedAt, safe profile, owned listings, participant bookings and conversations, and authored reviews. Cache-Control is no-store.
- Errors: 401 expired or revoked session.

### DELETE /api/users/me

- Access: Signed-in account. Confirm the current password, or use a verified linked Google credential for a Google-only account. Include an authenticator or backup code when 2FA is enabled.
- Parameters: None.
- Request: A JSON credential object with password or credential and optional code.
- Response: 204. Sessions, sign-in factors and private lists are removed. Listings are unlisted. Authored reviews retain their text and display Former user. Incomplete reservation requests and holds are closed.
- Errors: 400 invalid input, 401 incorrect credential or factor, 409 ACTIVE_BOOKINGS for an ongoing or upcoming confirmed stay on either side, 429 repeated attempts.

### POST /api/wishlists/:id/share

- Access: Wishlist owner.
- Parameters: Wishlist ObjectId.
- Request: Empty JSON object.
- Response: 201 with path, a read-only application link. Generating a replacement invalidates the earlier link. Only the token hash is stored.
- Errors: 400 malformed ID, 401 no session, 403 foreign wishlist, 404 missing wishlist.

### DELETE /api/wishlists/:id/share

- Access: Wishlist owner.
- Parameters: Wishlist ObjectId.
- Request: Empty JSON object.
- Response: 204. Previously distributed links immediately stop working.
- Errors: 400 malformed ID, 401 no session, 403 foreign wishlist, 404 missing wishlist.

### GET /api/shared-wishlists

- Access: Anyone holding the current opaque link.
- Parameters: token (64 lowercase hexadecimal characters), page and limit.
- Request: Empty body.
- Response: 200 with name, data (publicly available listing cards), page, limit and total. The response excludes unavailable IDs and wishlist owner data.
- Errors: 400 malformed token or pagination, 404 unknown or revoked link.

### POST /api/admin/bookings/:id/payment-reconciliation

- Access: Verified administrator with recent authentication.
- Parameters: Booking ObjectId.
- Request: JSON object containing a non-empty reason.
- Response: 200 with message, provider outcomes checked and current payment status. The hourly job uses the same provider reconciliation. Simulated outcomes come from durable test-provider receipts. Stripe uses server-side retrieval of the payment intent and pending refunds. Ordinary reservation, ledger and refund views show the result.
- Errors: 400 mismatched provider details or invalid reason, 401 no session, 403 permissions or recent authentication, 404 missing booking, 409 original payment provider unavailable.

When a search includes histogram=true, GET /api/listings returns up to eight inclusive integer-cent bins in priceHistogram. Each contains min, max and count. The histogram includes stays matching the other filters before pagination and the selected price limits. With dates it uses the rounded average accommodation price after the winning discount.

A listing's pricing object accepts earlyBirdDays, earlyBirdDiscountBps, lastMinuteDays and lastMinuteDiscountBps. Zero basis points disables that promotion. Quotes and immutable booking price snapshots include promotion with kind, bps, amount, thresholdDays, leadDays and asOfDate when it wins. Eligibility uses the check-in date and current calendar day in the listing timezone. For 28 or more nights the configured monthly rate takes precedence over weekly. Compare the applicable length discount with the eligible timing offers. Apply the largest percentage once to accommodation. A tied length discount wins, followed by early-bird.

Socket.IO participants emit conversation:typing with conversationId and active after joining that conversation. Verified senders can broadcast only to their joined room. Receivers get the sender's userId, conversationId and active flag. The signal expires locally and writes no message. The optional X-Device-Id header on sign-in and registration distinguishes browser installations. Only a per-account digest is retained. New verified-account sign-ins produce a mandatory security notice and email after successful authentication, including 2FA when enabled. Review reminders use the review_reminder notification type and the recipient's review-email preference.
