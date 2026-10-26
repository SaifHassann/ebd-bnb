# API reference

Phases 0–5 expose platform/listing reads, authentication, hosting, the admin foundation and the reservation/payment experience below. Resource API paths begin with `/api`; later phase routes are described in SPEC.md but are **not mounted yet**. The mounted route metadata is in `server/src/routes/platformRoutes.js`, `listingRoutes.js`, `authRoutes.js`, `mailRoutes.js` and `adminRoutes.js`.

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
  "announcement": { "enabled": false, "text": "" },
  "approvalRequired": false,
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

Feature flags describe provider configuration, not the completion of future feature endpoints. Uploads reflect environment eligibility (development local storage or production Cloudinary); the upload UI/API is available in Phase 4. Only public Stripe/Google identifiers may be returned; secret keys, database URIs and SMTP credentials never appear.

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

Mutations require the configured `APP_URL` origin, or a matching Referer when Origin is absent; bad/missing origins return **403 BAD_ORIGIN** before route handling. Auth and listing-write endpoints apply the same origin check. The signed Stripe webhook will be mounted ahead of this middleware and JSON parsing in Phase 5.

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

All mutation requests require `Origin: <APP_URL>` (or matching Referer). Bodies are strict shared schemas; no query parameters are accepted. The cookie jar is the credential: neither JWT nor refresh token appears in JSON. Successful login/verification/refresh returns `{ "user": { "_id": "…", "firstName": "Mina", "lastName": "Guest", "email": "mina@example.test", "emailVerifiedAt": "…", "roles": ["guest"], "status": "active" } }` plus other allowlisted profile/preferences fields.

| Method and path                                | Auth           | Body / result                                                                                      | Status and errors                                                                         |
| ---------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| POST /api/auth/register                        | Public         | `{firstName,lastName,email,password}` → `{message:"Check your inbox to finish signing up"}`        | 202, identical for new/existing email and no Set-Cookie; 400 validation; 429 IP limit     |
| POST /api/auth/login                           | Public         | `{email,password}` → safe user and cookies                                                         | 200; 401 INVALID_CREDENTIALS; 403 ACCOUNT_SUSPENDED; 429 ACCOUNT_LOCKED or RATE_LIMITED   |
| POST /api/auth/refresh                         | Refresh cookie | Empty body → safe user and rotated cookies                                                         | 200; 401 INVALID_REFRESH / REFRESH_REUSE; 403 suspended; 429 IP limit                     |
| POST /api/auth/logout                          | Access cookie  | Empty body; revokes current family and clears both cookies                                         | 204; 401                                                                                  |
| GET /api/auth/me                               | Access cookie  | Safe current user, one indexed session-family lookup                                               | 200; 401 UNAUTHENTICATED / TOKEN_EXPIRED / SESSION_REVOKED; 403 suspended                 |
| POST /api/auth/email-verification              | Access cookie  | Empty body → `{message,retryAfter:60}`                                                             | 200; 401; 409 EMAIL_ALREADY_VERIFIED; 429 VERIFICATION_COOLDOWN / VERIFICATION_RATE_LIMIT |
| POST /api/auth/email-verification/confirmation | Public         | `{token}` → verified user and session cookies                                                      | 200; 400 INVALID_TOKEN / validation; 403 suspended; 429 IP limit                          |
| POST /api/auth/password-reset                  | Public         | `{email}` → `{message:"If an account exists, check your inbox for a password reset link"}`         | 200 regardless of existence; 400 validation; 429 IP limit                                 |
| POST /api/auth/password-reset/confirmation     | Public         | `{token,password}` → `{message:"Password reset. Sign in with your new password."}`; clears cookies | 200; 400 INVALID_TOKEN / validation; 403 suspended; 429 IP limit                          |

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

Deletion is blocked by unexpired requests, live payment holds, or confirmed stays whose scheduled checkout is still future, including currently hosting stays. Expired deadlines are derived from the clock without a job. Any booking history requires soft deletion and keeps booked snapshots; with no history, deletion removes the listing and its blocks/price overrides. Edits cannot clear a suspension or alter booking snapshots. Booking fixtures exercise these guards; booking-creation routes arrive in Phase 5.

## GET /api/dev/mail

Development/test only; production returns 404 and never falls back to this storage. Query `page,limit` uses standard bounds. **200** `{data:[{_id,to,subject,html,text,createdAt}],page,limit,total}`; malformed pagination → **400**. This intentionally public local mailbox is visibly labelled in the UI, renders HTML in a sandboxed iframe without script or same-origin permission, and exposes explicit verification/reset links. SMTP configuration chooses Nodemailer instead; successful delivery is tested with an injected transport, while delivery failures log a redacted code and preserve registration/reset anti-enumeration responses.

## Role mode and admin foundation (Phase 2b)

`PATCH /api/users/me/mode` accepts `{ "mode": "traveling" | "hosting" }` and returns `{user}` including `preferredMode` and its explicit choice timestamp `modeChosenAt`. Authentication is required (401); hosting also requires verified email (403). It never grants a role. The saved mode is per user; an explicit safe return URL takes precedence at login. Admins without an explicit saved choice land on `/admin/users`; their saved traveling/hosting choice otherwise wins.

Every `/api/admin/*` request, including an unknown sub-route, requires an active authenticated admin (401 logged out/revoked; 403 wrong role) and verified email. All mutations require the normal Origin check. IDs and all body/query fields are strictly validated: malformed IDs → 400 INVALID_ID, missing resources → 404, conflicting states → 409. There is no arbitrary role-assignment API: direct or approved publication grants host, while only the CLI grants admin. Admins cannot suspend/reactivate themselves or another admin (403 ADMIN_PROTECTED); deleted accounts cannot change status (409 INVALID_USER_STATE).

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

User suspension revokes sessions in the same transaction as the status and audit entry. Old access and refresh credentials fail immediately; reactivation allows new logins without reviving sessions. Public listing reads require both a listed, undeleted listing and an active host. Listing suspension remembers/restores the previous state independently of host suspension; it sends a host email after commit. Booking records/snapshots are unchanged. Booking flags and in-app notification completion remain later-phase work.

`/api/config` now includes `announcement` and reads current fees/banner from the MongoDB singleton, falling back to environment fee defaults plus a disabled empty announcement when no override exists. The UI refreshes config on focus and every 15 seconds. A host's draft pricing preview uses the shared integer-cent calculator and effective fees. Existing booked prices/terms remain immutable.

Each successful admin mutation appends one audit record in the same transaction (actor, action, target, reason, before/after, UTC time); rollback leaves neither mutation nor audit. Notes log their created note ID rather than duplicating private text. Reset audits never contain tokens. Existing admin overrides of another owner's draft edit/delete also append audit entries with their fixed correction/deletion purpose. Regular own-listing actions remain ordinary hosting actions. All email delivery happens after commit via the existing adapter.

### Phase 3 — discovery, availability and quotes

All four endpoints below are public for every identity. Active listed properties with active hosts only; drafts, deleted/suspended listings and inactive hosts return 404. Responses never include exact location, street/postcode, instructions, host email or storage IDs.

- `GET /api/listings`: retains `q`, `category`, `page=1`, `limit=20` (max 50). Adds paired `checkIn/checkOut`, `adults=1` (1–16), `children=0` (0–15), `infants=0` and `pets=0` (0–5), `minPrice/maxPrice` (integer cents), `roomType`, `propertyType`, minimum `bedrooms/beds/bathrooms`, comma-separated `amenities`, `instantBook=true|false`, `superhost=true|false`, `bbox=west,south,east,north`, and `sort=recommended|price_asc|price_desc|rating|newest`. Returns `{data,page,limit,total}`. With dates every row includes `quote`; unavailable/min-max-night/capacity/pet/advance/window mismatches are removed before pagination. Price filters/sorts use discounted accommodation divided by nights with dates, base nightly price without. Recommended uses rating × log1p(review count), then publication recency and ID. `bbox` queries the indexed, offset `publicLocation`, never exact coordinates.
- `GET /api/listings/destinations?q=ber` → `200 {"data":["Berlin"]}`. Case-insensitive substring suggestions from distinct listed city, region and country values. No third-party request.
- `GET /api/listings/:id/calendar?from=2026-12-01&to=2026-12-04` → `200 {"from":"2026-12-01","to":"2026-12-04","data":[{"date":"2026-12-01","available":true,"price":4500},...]}`. `[from,to)` contains 1–366 nights. Each price includes the nightly override or weekend price; stay discounts/fees belong to the quote. Live holds, bookings, blocks, listing-local advance notice and booking window make nights unavailable. Expired holds are ignored on read; history is retained.
- `GET /api/listings/:id/quote?checkIn=2026-12-01&checkOut=2026-12-04&adults=2&children=0&infants=0&pets=0` → `200 {nights,perNight:[{date,price}],accommodation,lengthDiscount,discounted,cleaningFee,guestServiceFee,taxes,total,hostServiceFee,hostPayout}`. Integer cents; effective platform fees and the shared pricing engine are authoritative. Only adults + children count against overnight capacity. This read does not hold inventory.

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

The mounted metadata now also includes `bookingRoutes.js` and `bookingExperienceRoutes.js`. All routes below require a current cookie session unless noted. Every input uses shared zod schemas; ObjectId errors are 400 `INVALID_ID`, missing resources 404, unrelated participants 403. Lists use `{ data, page, limit, total }` (default 20/max 50), except cursor-based messages. Monetary fields are integer minor units.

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
| `GET /api/notifications/unread-count`                  | Self                                                                                                                                                     | 200 `{ count }`                                                                                                                                                                                                                                             |
| `POST /api/notifications/read`                         | Self; `{ ids:[...] }` max50 or `{ all:true }`, mutually exclusive                                                                                        | 200 `{ updated }`; IDs from other users are never modified                                                                                                                                                                                                  |
| `POST /api/reports`                                    | Verified; `targetType=listing\|user\|message\|review`, targetId, optional authorized bookingId, reason enum, details 10–2000 chars                       | 201 `{ _id,status,createdAt }`; inconsistent booking/target 400, unrelated booking or conversation 403. Authorized historical booking context permits soft-deleted listing targets. Published review targets are supported; report handling remains Phase 8 |
| `GET /api/admin/users/:id/bookings`                    | Verified admin; `role=guest\|host`, pagination                                                                                                           | 200 all booking states for User 360; absent user404, nonadmin403                                                                                                                                                                                            |

Only booking creation and payment initiation use Idempotency-Key. Other writes use guarded current status/revision. Status/history, inventory, durable notifications/system messages and ledger effects commit together. Socket/email delivery occurs after commit and does not determine success. Stripe provider operations have stable idempotency keys; a failed database commit can safely retry the provider operation. No generic operation store or reconciliation worker is introduced.

Instant holds last 15 minutes; requests expire after 24 hours without holding nights; accepted requests hold for 24 hours. Every deadline is capped at the immutable scheduled check-in instant. Scheduled local times become UTC instants using the listing timezone, including DST; guest cancellation closes at check-in. Only a verified late payment on an expired hold can recover eligible nights. Otherwise the payment is refunded, the terminal state stays terminal, and history records LATE_PAYMENT_REFUNDED.

Refunds use discounted accommodation and proportional tax, recompute the fee on retained host revenue, and record the exact reduction in host payout as a negative adjustment. Pending provider refunds are explicitly marked pending in refunds/receipts. Earnings transition at check-in +24h/+72h, independently of checkout; reads and hourly jobs reconcile them. Every-minute expiry and hourly completion jobs are idempotent.

Socket.IO authenticates the same access cookie/session family at handshake, joins only the user's `user:<id>` and `session:<familyId>` rooms, rechecks incoming packets and disconnects at token expiry/revocation. Events: `booking:updated { bookingId,status }`, `notification:new` safe notification. No public room join action exists. The browser refetches on events, reconnect and focus, with polling for pending reservations.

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

`POST /api/reports` now accepts `targetType: "review"` for published, non-hidden reviews. Existing verified-user rules, reason enum and 10–2,000 character details apply. Profile reporting uses the existing `user` target. Moderation remains Phase 8.

The cumulative collection includes 49 Phase 6 requests covering every new endpoint, private/public reads, strict input, multipart avatar, double-blind submission/publication, duplicate responses, role/owner boundaries and wishlist CRUD/idempotency. Clock-boundary and transaction races are exercised in integration tests.
