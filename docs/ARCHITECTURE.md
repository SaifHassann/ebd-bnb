# Architecture — Phase 2b

The three workspaces separate HTTP/server startup, browser rendering and shared contracts. Platform and listing reads are implemented, backed by User, Listing, PriceOverride and ReservedNight models. Authentication, Sessions, AuthTokens, DevEmails and private listing writes now ship. The full Booking schema supports deletion guards; booking transitions arrive in Phase 5.

```mermaid
flowchart LR
  Browser[React browser] -->|same-origin /api| Vite[Vite development proxy]
  Vite --> Express[Express HTTP server]
  Browser -->|production assets and /api| Express
  Express --> Mongo[(MongoDB replica set)]
  Shared[Shared zod contracts] -.-> Browser
  Shared -.-> Express
```

```mermaid
flowchart LR
  Route[Route + validate middleware] --> Controller[HTTP controller]
  Controller --> Service[Platform or listing service]
  Service --> Connection[Mongoose models / connection readiness]
```

`server/src/app.js` builds an app without listening. `server/src/server.js` loads/validates configuration, connects the database, creates the HTTP server and installs shutdown handlers. The HTTP server can accept Socket.IO in Phase 5; no unauthenticated placeholder socket service is mounted now.

`server/src/routes/platformRoutes.js` holds a small method/path/controller list used to mount platform routes and later compare documented routes. It is metadata, not a generic routing framework.

The browser uses a data router with lazy page imports. Config flows from the HTTP service through a TanStack Query hook into ConfigContext; components do not call fetch. Production serves one built client with the named Express 5 wildcard; `/api` misses are handled before the SPA fallback.

Secrets and environment-specific provider settings stay on the server. The DTO returned by `/api/config` is validated against a shared allowlist schema; only public identifiers reach the browser.

Booking/payment sequence diagrams will be documented against their actual implementations in their owning phases; the specification remains the behavioral contract for those features.

Phase 1 listing reads flow from `ListingBrowser` / `ListingPage` → Query hooks → HTTP service → listing router → controller → listing service → Mongoose. `shared/src/pricing.js` and `shared/src/dates.js` are pure shared modules used by server quotes and host previews.

Listing belongs to User through hostId. PriceOverride and ReservedNight each belong to Listing and enforce a unique listing/date index. ReservedNight has optional bookingId, expiresAt and attemptId fields for later inventory transitions; no booking behavior is claimed yet.

## Authentication flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Express auth controller
  participant S as Auth/session services
  participant D as MongoDB replica set
  B->>A: POST login + Origin + credentials
  A->>S: Validated login
  S->>D: Transaction: account check + session family
  D-->>S: Commit
  S-->>A: Safe user + credentials
  A-->>B: HttpOnly access/refresh cookies + safe user
  B->>A: GET protected resource
  A->>S: JWT validation + active-family lookup
  S->>D: Indexed session + current user
  B->>B: Expired: acquire Web Lock, probe me
  B->>A: POST refresh
  A->>S: Rotate opaque token
  S->>D: Transaction: revoke old + insert next
  A-->>B: Replacement cookies
```

Email is an adapter: SMTP via Nodemailer when configured, otherwise a development-only persistence service. Only services access models; HTML is escaped and the browser mailbox uses a sandboxed iframe. One-time token consumption, account changes and session revocation are transactional, while email sends happen after commit with redacted failure logs.

Private draft reads use their own owner/admin allowlist; public catalogue reads remain anonymous and omit exact location and instructions. The Booking model's immutable snapshots and active-deadline queries prevent deletion of listings with pending requests, live holds or ongoing/future stays.

## Role shells and admin transactions

The browser has separate traveling, hosting and administration layout roots. Auth/verification/role guards run before protected layouts render; forbidden navigation redirects to login, verification guidance or access denied. Ownership still runs in the service, and an editor receiving 403 redirects to access denied. User.preferredMode remembers traveling/hosting; it confers no permission. Admin pages use independent query keys and paginated service calls, with query caches cleared on identity changes.

The admin router applies authentication, exact admin role and verification to the entire namespace before per-route shared validation. Services provide positive DTO allowlists. User suspension and session revocation, listing state restoration, internal-note creation, reset-token issuance and platform-setting writes all commit with an append-only audit entry. Failure of the audit write rolls back the mutation. Auth secrets and reset tokens never enter audit metadata. Post-commit email uses the existing SMTP/development adapter.

PlatformSettings is a MongoDB singleton, resolved per request with environment defaults. `/api/config` supplies effective fees and an announcement to every shell; client polling/focus refresh updates already-open pricing previews. The pricing function remains pure with explicit fees, and Booking snapshots remain immutable. Suspension is composed at public-read time: listing status plus owner status, preserving independent moderation and the previous publication state.

## Phase 3 discovery reads

Strict shared query schemas feed listing controllers and listing/availability services. Public search first limits active listed properties by active host and scalar filters (including the indexed public-coordinate bbox), then batches inventory and overrides to filter and price the stay before sorting/pagination. Calendar and quote use the same eligibility rules and pricing engine. Public detail joins only the safe host summary. Anonymous daily view deduplication and aggregate increment share a MongoDB transaction; three-day hash TTL records are separate from permanent daily counts.

The browser encodes discovery state in URL parameters. TanStack Query handles cancellation, stale reads, retries and incremental pages. Leaflet is a lazy public-location-only enhancement with visible provider-failure feedback; all navigation and pricing remain usable independently of tiles.

### Hosting pipeline and publication

`shared/src/hosting.js` owns wizard step identifiers, publication completeness, deterministic quality weights and all photo/calendar/review input schemas. Routes select middleware → controllers call one service → services enforce ownership/state and access models. `photoService` sends actual bytes through the same `storage/images.js` sharp processor as seed generation. Local and Cloudinary adapters persist processed variants; there is no second image processor. Cloudinary uses the [official upload stream interface](https://cloudinary.com/documentation/node_image_and_video_upload), with rollback cleanup on partial uploads.

Publication and review transactions persist listing state, host role/preferred mode and audits atomically. Pending edits withdraw review. Calendar transactions reject occupied/past nights and preserve historical records; booked snapshots remain untouched. Secret iCal links store only hashes, use no-store responses and query-redacted logs, and emit stable listing/date identifiers without private payloads. The single-process geocoding queue is deployment-wide in the supported one-process server; horizontal scaling would require a shared upstream rate limiter.
