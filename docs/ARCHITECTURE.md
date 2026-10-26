# Architecture — Phase 6

The three workspaces separate HTTP/server startup, browser rendering and shared contracts. Platform and listing reads are implemented, backed by User, Listing, PriceOverride and ReservedNight models. Authentication, Sessions, AuthTokens, DevEmails and private listing writes now ship. Booking transitions, payments/refunds, ledger entries, notifications and scoped conversations use transactional services.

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

`server/src/app.js` builds an app without listening. `server/src/server.js` loads/validates configuration, connects the database, creates the HTTP server and installs shutdown handlers. Socket.IO attaches to the HTTP server with cookie/session authentication; every-minute expiry and hourly completion/ledger jobs start after the database connection.

`server/src/routes/platformRoutes.js` holds a small method/path/controller list used to mount platform routes and later compare documented routes. It is metadata, not a generic routing framework.

The browser uses a data router with lazy page imports. Config flows from the HTTP service through a TanStack Query hook into ConfigContext; components do not call fetch. Production serves one built client with the named Express 5 wildcard; `/api` misses are handled before the SPA fallback.

Secrets and environment-specific provider settings stay on the server. The DTO returned by `/api/config` is validated against a shared allowlist schema; only public identifiers reach the browser.

The reservation/payment sequence below reflects the implementation; SPEC.md remains the behavioral contract.

Phase 1 listing reads flow from `ListingBrowser` / `ListingPage` → Query hooks → HTTP service → listing router → controller → listing service → Mongoose. `shared/src/pricing.js` and `shared/src/dates.js` are pure shared modules used by server quotes and host previews.

Listing belongs to User through hostId. PriceOverride and ReservedNight each belong to Listing and enforce a unique listing/date index. ReservedNight records bookingId, expiresAt and attemptId for booking acquisition, hold conversion, derived expiry and attempt-scoped rollback.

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

## Reservation consistency

```mermaid
sequenceDiagram
  participant G as Guest browser
  participant S as Booking/payment services
  participant D as Mongo replica set
  participant P as Payment provider
  G->>S: Create booking + idempotency key
  S->>D: Reconcile due holds; lock listing
  S->>D: Transaction: booking + unique nights + messages + notifications
  D-->>S: Commit
  S-->>G: Pending payment, immutable price, deadline
  G->>S: Initiate payment + idempotency key
  S->>P: Create payment with stable provider key
  S->>D: Store provider identity on booking
  P->>S: Verified success event
  S->>D: Transaction: guard state, convert/reacquire nights, earning, events, processed marker
  D-->>S: Commit
  S-->>G: User-room notification; browser refetch
```

An ineligible late payment uses a stable-key provider refund and preserves the terminal status. Cancellation locks the booking revision, recomputes/version-checks the snapshot-based preview, calls the adapter, then commits status, released inventory, refund record, negative host adjustment and durable notifications/messages. Provider operations are idempotent, but external provider calls cannot be rolled back with Mongo; retry keys make interrupted commits safe without introducing a generic operation store. Refund records expose the actual provider status.

Private arrival data is projected only for owners/admins or currently confirmed verified guests. Booking snapshots retain identity, price, fees, currency, policy, address and scheduled UTC instants; the current guidebook is separately editable operational data. User-room sockets carry small booking references, not private booking snapshots. Read-time reconciliation, focus/reconnect refetch and pending-state polling keep correctness independent of cron and socket availability.

## Reviews, wishlists and profiles (Phase 6)

Review submission and publication share a transaction-serialized booking revision. Eligibility comes from completed status and the checkout-based review deadline; the unique booking/direction index is the final duplicate barrier. Publishing recomputes the listing's aggregate from visible guest reviews and inserts durable notifications before commit. The hourly lifecycle runner and listing/profile/wishlist/booking reads share deadline reconciliation. Post-commit socket/email failures cannot roll back public reviews or duplicate durable notifications.

Wishlist ownership is enforced in the service for every operation, without an admin override. Membership uses atomic set-add/pull, while public listing projection and active-host filtering prevent hidden details leaking through saved collections. Client mutations update shared membership caches optimistically and restore snapshots on failure. Public profiles have a separate allowlisted DTO from self/admin users; avatar writes reuse the storage adapter and image processor with square cropping. Account pages compose working existing auth/payment/notification capabilities and keep later-phase tools out of navigation.

## Messaging and notification extension (Phase 7)

The Phase 5 conversation is still unique per listing/guest. A safe conversation service derives active/latest booking context instead of tying a thread to one booking. Transactional sends persist only masked/authorized text, increment the recipient counter, insert its notification and atomically claim the offline email window. Read transactions clear the caller's counter, incoming seen timestamps and related new-message notifications; user-room events synchronize every authenticated tab. Browser refetch on reconnect/focus and BroadcastChannel changes recovers missed events without trusting count deltas.

Quick replies are host-owned templates with three allowlisted placeholders. ScheduledMessage stores the previewed text, UTC occurrence, unique booking/template/occurrence key and pending/sent/cancelled/suppressed status. Each worker transaction serializes against booking revisions and message cancellation, revalidates the confirmed relationship and eligible participants, then writes message/notification/status together. Template changes never silently alter scheduled private instructions. The existing notification/email adapter now handles booking, review, listing moderation and security events with durable state first and redacted best-effort delivery after commit.

## Operations and reporting (Phase 8)

`hostTodayService` assembles direct action queues; `hostReportingService` and `adminAnalyticsService` project immutable bookings, signed ledger entries and retained nightly/daily history. Shared reporting schemas bound filters and payloads. `superhostService` shares one pure criteria calculator between daily refresh and stale reads. Booking transitions and review publication invalidate host progress. Recharts is lazy-loaded with reporting pages; a shared chart/table component uses token colours, patterned series and shared formatting.

`adminBookingService` locks booking revision before a stable-key payment refund. `refundEventService` settles signed final provider outcomes and reverses failed pending adjustments exactly once. `reportModerationService` extends the existing transactional user/listing admin services; report-owned markers make reversal safe against later independent decisions. Every admin mutation retains audit metadata and durable notifications. The original Phase 2b console, ledger lifecycle and booking state machine remain authoritative.

## Advanced identity and device security (Phase 9)

`securityRoutes` shares the existing cookie authentication and strict validation middleware. Google ID-token verification is an injected provider; production uses `google-auth-library`, while every automated test injects a verifier or a local browser SDK mock. Google account resolution and unverified-account takeover run transactionally with session/token cleanup. The client uses runtime public config to decide whether to load GIS; no provider identifier is built into the bundle.

TOTP setup stores an encrypted pending secret with a ten-minute expiry. AES-256-GCM authenticates both the ciphertext and owner ID; only valid confirmation promotes it to the active secret. Backup codes have separate hashes. A five-minute JWT with its own audience plus an `AuthToken` nonce record represents a pending login, not an authenticated session. Challenge attempts, single-use consumption, backup consumption and final session creation are transactional. Account writes serialize competing credential operations.

Each refresh family retains its initial device timestamp and most recent full-authentication timestamp across rotation. The indexed access-session check records last activity. A common ten-minute recent-auth middleware gates password/factor/provider changes and admin factor recovery; the reauthentication endpoint enforces the existing second factor. Owner-device DTOs mask IPs and parse user agents. User 360 reads only status flags and safe devices. Admin recovery clears factor data, all sessions and auth tokens with its reasoned audit in one transaction, then uses the mandatory notification/email path.

The React security page composes password, provider, factor and device sections over query hooks and HTTP services. Secrets and one-time codes exist only in local component state, and mutation caches expire immediately after unmount/reset. Reauthentication uses a portaled dialog with isolated form submission so confirming identity cannot accidentally submit a pending sensitive operation.
