# Architecture — ebd bn'b

The BINF 503 marketplace uses React, Express and MongoDB. The course starts `backend/` and `frontend/` independently. Each package installs the shared validation and pricing module from `../shared`. The nine Phase 12 features are part of the implementation. The course PDF governs checker behaviour, and the [decision log](../PLANS.md) records each override.

## System context

```mermaid
flowchart LR
  Browser[React browser] -->|HTTPS / assets / JSON| App[Express 5 on Node 24]
  Browser <-->|Socket.IO session cookie and origin check| Socket[Socket.IO on same HTTP server]
  APIClient[Course API client] -->|JSON access JWT in Bearer header| App
  App --> DB[(MongoDB Atlas replica set)]
  Socket --> DB
  Jobs[Stay and review lifecycle jobs] --> DB
  Jobs --> Reminders[Review reminders and email]
  Reminders --> EmailHTTP
  Jobs --> Recon[Payment reconciliation]
  Recon --> DB
  Recon --> Stripe
  App -->|Resend HTTPS API| EmailHTTP[Resend]
  App -->|SMTP on other hosts| SMTP[SMTP provider]
  App -->|Processed image variants| Cloudinary[Cloudinary]
  App -->|Test payments and refunds| Stripe[Stripe]
  Stripe -->|Signed raw webhook| App
  App -->|Verify ID token| Google[Google identity]
  App -->|Explicit lookup| Geocoder[Nominatim]
  Shared[Shared zod contracts and pure rules] -.-> App
  Shared -.-> Browser
```

Render runs **one** Frankfurt Free web service serving assets, API and sockets on the same origin. Atlas M0 is in Frankfurt. [server.js](../backend/server.js) validates environment, verifies the production email credentials and sender, then binds the configured HTTP port. During database and image initialization the server returns 503 with a retry interval. It enables Express, sockets and jobs when initialization succeeds, and releases the port if initialization fails. Shutdown stops jobs, closes sockets/HTTP and disconnects MongoDB. Read-time lifecycle reconciliation compensates for a sleeping free instance; the jobs improve timeliness rather than confer correctness. [Deployment](DEPLOYMENT.md) separates local proof from the still-pending live verification.

In development Vite proxies `/api` and `/socket.io` to Express. No MongoDB URI creates a disposable replica set and deterministic seed. Adapters select simulated payments, local image storage, a database-backed development mailbox and manual map placement when keys are absent. Production requires persistent MongoDB and a verified Resend, Brevo or SMTP connection; the development mailbox is not mounted. Resend is preferred for Render Free because it uses HTTPS and Render Free blocks outbound SMTP ports.

## Server and browser layers

```mermaid
flowchart TD
  Page[Route screen and reusable components] --> Hook[TanStack Query hook]
  Hook --> HTTP[Client service / apiClient]
  HTTP --> Middleware[Logging / security / parsing / authentication / validation]
  Middleware --> Route[Resource router]
  Route --> Controller[HTTP controller]
  Controller --> Service[Business service]
  Service --> Model[Mongoose model]
  Model --> Mongo[(MongoDB)]
  Service --> Adapter[Payment / email / storage / Google / geocoding adapter]
  Shared[Shared schemas / dates / pricing] -.-> Hook
  Shared -.-> Middleware
  Shared -.-> Service
  Error[Error middleware: safe status / code / message] --> HTTP
  Service -.->|AppError or rejected promise| Error
```

[app.js](../backend/app.js) builds without listening. [routes/registry.js](../backend/routes/registry.js) is the actual mounting list and the API documentation test's source. Routes select middleware, controllers read validated input and choose response status, services own **all** model access. Express 5 forwards async rejections. Validation writes `req.validated`, never Express 5's read-only `req.query`.

The client [router](../frontend/src/router.jsx) lazy-loads screens inside Traveling, Hosting and Admin shells. Guards improve navigation; services independently enforce permissions. [apiClient](../frontend/src/services/apiClient.js) owns cookies, errors and single-flight refresh. Hooks own remote state and invalidation. Shared positive DTOs keep secrets/private addresses out of public responses. Runtime `/api/config` contains public provider flags/identifiers, effective fees and the announcement; private values never enter the Vite build.

## Entity relationships

```mermaid
erDiagram
  USER ||--o{ SESSION : authenticates
  USER ||--o{ AUTH_TOKEN : receives
  USER ||--o{ LISTING : hosts
  USER ||--o{ BOOKING : guest_or_host
  LISTING ||--o{ PRICE_OVERRIDE : prices
  LISTING ||--o{ RESERVED_NIGHT : inventory
  LISTING ||--o{ BOOKING : booked
  BOOKING o|--o{ RESERVED_NIGHT : holds_or_occupies
  BOOKING ||--o{ LEDGER_ENTRY : earns_or_refunds
  BOOKING ||--o{ REVIEW : receives_two_directions
  USER ||--o{ REVIEW : authors_or_receives
  USER ||--o{ WISHLIST : owns
  WISHLIST }o--o{ LISTING : saves_ids
  LISTING ||--o{ CONVERSATION : relates
  USER ||--o{ CONVERSATION : guest_or_host
  CONVERSATION ||--o{ MESSAGE : contains
  USER o|--o{ MESSAGE : sends
  USER ||--o{ NOTIFICATION : receives
  CONVERSATION o|--o{ NOTIFICATION : concerns
  USER ||--o{ QUICK_REPLY : owns
  QUICK_REPLY ||--o{ SCHEDULED_MESSAGE : snapshots
  BOOKING ||--o{ SCHEDULED_MESSAGE : schedules
  CONVERSATION ||--o{ SCHEDULED_MESSAGE : receives
  USER ||--o{ REPORT : reports_or_handles
  USER ||--o{ AUDIT_LOG : acts
  USER ||--o{ ADMIN_NOTE : subject_or_author
  LISTING ||--o{ LISTING_STATS_DAILY : counts
  LISTING ||--o{ LISTING_VIEW : deduplicates
  BOOKING ||--o{ PROCESSED_WEBHOOK_EVENT : effects
  USER {
    ObjectId _id PK
    string email UK
    string_array roles
    string status
    object twoFactor_private
  }
  LISTING {
    ObjectId _id PK
    ObjectId hostId FK
    object location_private
    object publicLocation
    object pricing_cents
    string status
  }
  BOOKING {
    ObjectId _id PK
    string code UK
    ObjectId listingId FK
    ObjectId guestId FK
    ObjectId hostId FK
    string checkIn
    string checkOut
    string status
    object immutableSnapshots
    object payment
    array refunds
  }
  RESERVED_NIGHT {
    ObjectId listingId FK
    string date
    ObjectId bookingId FK
    string type
    date expiresAt
  }
  PLATFORM_SETTINGS {
    string key UK
    object fees_bps
    object announcement
    boolean approvalRequired
  }
  DEV_EMAIL {
    string to
    string subject
    string html
    string text
  }
```

The model files are under [backend/models](../backend/models). This is a logical ER diagram: Mongo references are not SQL foreign keys. Services validate relations; unique indexes enforce races. `PROCESSED_WEBHOOK_EVENT` records provider/event identity rather than a physical booking foreign key; the diagram shows its transactional effect. Reports/audits use polymorphic target type/ID. Development emails reference an address, not a required user. Settings is an independent singleton.

Key constraints: unique listing/date inventory, guest/idempotency key booking creation, booking/direction review, listing/guest conversation and scheduled occurrence key. TTL cleanup is used for expiring session/token/view/notification records; **ReservedNight has no TTL index**, because past nights are reporting history and hold expiry requires business transitions. A booking embeds immutable price/policy/display/address/timezone snapshots. Money is integer cents, percentages basis points; dates are `[checkIn, checkOut)` UTC/string calculations, and clock-dependent services use the injectable [clock](../backend/utils/clock.js).

## Booking state machine

```mermaid
stateDiagram-v2
  [*] --> requested: Request to book
  [*] --> pending_payment: Instant booking / acquire hold
  requested --> pending_payment: Host accepts / acquire hold
  requested --> declined: Host declines
  requested --> withdrawn: Guest withdraws
  requested --> expired: Request deadline
  pending_payment --> confirmed: Verified payment / convert hold
  pending_payment --> expired: Hold deadline
  pending_payment --> cancelled_by_guest: Guest cancels unpaid hold
  expired --> confirmed: Verified late payment AND all nights reacquired
  confirmed --> completed: Checkout reached
  confirmed --> cancelled_by_guest: Guest cancellation
  confirmed --> cancelled_by_host: Host cancellation
  confirmed --> cancelled_by_admin: Admin cancellation
  declined --> [*]
  withdrawn --> [*]
  completed --> [*]
  cancelled_by_guest --> [*]
  cancelled_by_host --> [*]
  cancelled_by_admin --> [*]
```

[bookingStateMachine](../backend/services/bookingStateMachine.js) rejects every unlisted transition. A request does not reserve inventory. [reservationService](../backend/services/reservationService.js) serializes competing acquisitions with a listing write and unique-night rows inside a transaction. A verified late payment can revive an expired booking only after reacquisition; otherwise a stable-key refund preserves its terminal status. Cancellation recomputes/version-checks the preview and retains historical nights. Refund ledger adjustments and actual provider outcomes remain explicit.

## Creating a booking: every middleware and layer

```mermaid
sequenceDiagram
  participant B as Booking UI / hook / HTTP service
  participant A as Express app middleware
  participant R as Booking router middleware
  participant C as bookingController.create
  participant S as bookingService.createBooking
  participant V as Reservation / lifecycle / event services
  participant M as Mongoose models / replica set
  B->>A: POST /api/bookings + JSON + Origin + cookies + Idempotency-Key
  A->>A: pino request ID / X-Request-Id / Helmet / cookie parser
  A->>A: Same-origin check / 64 KB JSON parser
  A->>A: Safe query and body validation / no-store
  A->>R: Mounted booking router
  R->>R: auth JWT + indexed active family / requireVerified
  R->>R: Empty query / idempotency headers / shared booking schema
  R->>C: req.validated and current user
  C->>S: One service call with input, key, identity, adapters
  S->>V: Reconcile due state / derive trusted quote and eligibility
  S->>M: Transaction: existing idempotency key and request hash
  V->>M: Lock listing / acquire unique nights for instant booking
  S->>M: Persist booking and immutable snapshots
  V->>M: Persist conversation / system message / notifications
  M-->>S: Commit all effects
  S->>V: Best-effort post-commit socket/email delivery
  S-->>C: Authorized booking DTO
  C-->>B: 201 JSON (same booking for a matching replay)
  Note over R,M: Validation/auth/conflict throws; error middleware returns a safe JSON error
```

No client price or role is trusted. An idempotency key with a changed payload returns 409; an inventory conflict returns 409 without partially reserving nights. External delivery failures do not undo committed state. Details live in [bookingService](../backend/services/bookingService.js), [reservationService](../backend/services/reservationService.js) and [bookingEventService](../backend/services/bookingEventService.js).

The course client and the browser authenticate against the same revocable session family. The cookie path additionally verifies the origin of writes. PDF pp. 5–6 define the minimal liveness endpoint. The Render readiness probe uses the separate database diagnostics endpoint.

## Login and refresh rotation

```mermaid
sequenceDiagram
  participant B as Browser / apiClient
  participant A as Auth route / controller
  participant S as Auth and session services
  participant D as MongoDB replica set
  opt First registration
    B->>A: POST /auth/register with name, email, password
    S->>D: Store bcrypt hash and create revocable session
    A-->>B: 201 with safe user, JSON token and cookies
  end
  B->>A: POST /auth/login with JSON credentials
  A->>A: Rate limit / strict input validation
  A->>S: Validate account, lockout and bcrypt password
  alt Second factor enabled
    S-->>B: Short challenge JWT only, no session cookies
    B->>A: POST /auth/login/2fa with TOTP or backup code
    A->>S: Validate and consume one-use challenge / backup code
  end
  S->>D: Transaction: create session family / hash opaque refresh token
  A-->>B: JSON access JWT and safe user / HttpOnly session cookies
  B->>A: Protected request with access cookie or Bearer JWT
  A->>S: Verify JWT_SECRET signature and active session family
  S->>D: Check revocation and account state
  B->>A: Subsequent protected read after access JWT expiry
  A-->>B: 401 TOKEN_EXPIRED
  B->>B: Single-flight refresh / cross-tab Web Lock and session probe
  B->>A: POST /auth/refresh with opaque cookie
  S->>D: Transaction: consume old token / insert successor
  A-->>B: Rotated cookies, then retry original read
  opt Previously rotated token reused
    S->>D: Revoke entire family
    S-->>B: 401 and security notification
  end
```

[authService](../backend/services/authService.js), [sessionService](../backend/services/sessionService.js) and [authChallengeService](../backend/services/authChallengeService.js) separate password verification, durable sessions and pending challenges. Refresh preserves the original full-authentication timestamp. Sensitive account actions require recent authentication; AES-GCM binds encrypted TOTP secrets to their owner. Public users/device DTOs exclude hashes, ciphertext and full IPs.

## Stripe webhook

```mermaid
sequenceDiagram
  participant P as Stripe test environment
  participant A as Express app / payment controller
  participant V as Stripe adapter
  participant S as Payment / refund event service
  participant D as MongoDB replica set
  participant B as Browser
  P->>A: POST /api/payments/webhook, Stripe-Signature, raw JSON bytes
  A->>A: Logging / request ID / Helmet / cookies / raw 64 KB parser
  Note over A: Mounted before origin check and global JSON parser
  A->>V: Verify signature and normalize supported event
  V-->>A: Verified test event, or 400 invalid/live event
  A->>S: Apply normalized event
  S->>D: Transaction: duplicate check and booking revision guard
  S->>D: Validate provider ID / amount / currency / booking
  alt Eligible payment success
    S->>D: Convert or reacquire nights / confirm / earning / durable events
  else Late ineligible payment
    S->>V: Idempotent refund (outside Mongo atomicity)
    S->>D: Preserve terminal state / record refund outcome
  else Refund outcome
    S->>D: Settle or reverse adjustment exactly once
  end
  S->>D: Processed event marker in same committed transaction
  S-->>B: Post-commit user-room invalidation
  A-->>P: 200 acknowledged (including duplicates/ignored events)
  B->>A: Refetch booking; polling/focus recovery if socket missed
```

[Stripe adapter](../backend/providers/payments/stripe.js) accepts payment success/failure and refund updated/failed events. [paymentService](../backend/services/paymentService.js) and [refundEventService](../backend/services/refundEventService.js) validate normalized events and serialize effects. Provider calls cannot be rolled back by MongoDB; stable provider keys make retries safe. A failed transaction does not mark an event processed.

## Phase 12 data paths

```mermaid
flowchart LR
  Privacy[Account privacy] --> Account[Export or erase owned records]
  Saved[Wishlist owner] --> Digest[Revocable share-token digest]
  Digest --> Public[Read-only shared list]
  Search[Search candidates] --> Histogram[Eight nightly price bands]
  Offer[Host promotion] --> Price[Shared pricing calculation]
  Price --> Quote[Quote and immutable booking terms]
  Devices[Verified login on a new device] --> Mail[Security email]
  Thread[Verified conversation participant] --> Typing[Ephemeral Socket.IO typing event]
  Theme[System preference or saved choice] --> Tokens[Light and dark design tokens]
```

## Feature consistency and operational boundaries

- **Publishing and photos:** [listingWriteService](../backend/services/listingWriteService.js), [publicationService](../backend/services/publicationService.js) and [photoService](../backend/services/photoService.js) validate ownership, shared completeness and moderation state. One sharp pipeline strips metadata and writes responsive WebP variants. The production seed uploads those same variants to Cloudinary, or records bundled `/uploads/` URLs regenerated on every boot.
- **Reviews and saved places:** [reviewLifecycleService](../backend/services/reviewLifecycleService.js) serializes publication at dual submission/deadline, recomputes visible aggregates and persists notifications atomically. [wishlistService](../backend/services/wishlistService.js) enforces owner-only membership with no admin bypass; hidden listings expose no private details.
- **Messaging:** [messagingService](../backend/services/messagingService.js) persists masked/authorized content, counts and notifications in one transaction. [hostMessagingService](../backend/services/hostMessagingService.js) snapshots scheduled text and revalidates the relationship before sending. Socket user rooms carry small invalidation references; reconnect/focus refetch recovers missed messages. No outbox or event bus is introduced.
- **Admin and reports:** [adminUserService](../backend/services/adminUserService.js), [adminListingService](../backend/services/adminListingService.js), [adminBookingService](../backend/services/adminBookingService.js) and [reportModerationService](../backend/services/reportModerationService.js) commit mutation plus append-only audit. Reversal checks prevent overwriting later independent decisions. Financial/reporting reads derive from immutable snapshots, signed ledger entries and retained night history.
- **Deployment:** [env.js](../backend/config/env.js) rejects incomplete production configuration; [Resend](../backend/providers/email/resend.js) checks credentials and that the configured sender domain can send before listening. This is readiness, not a promise of inbox delivery; the live checklist tests delivery. [seedService](../backend/services/seedService.js) checks exact seed identities before destructive reset and requires a private production admin password. Linux CI exercises actual sharp processing and the same production startup with an owned loopback HTTP email fixture.
