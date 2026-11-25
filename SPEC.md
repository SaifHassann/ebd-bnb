# SPEC.md — ebd bn'b product specification

> Course behavior follows Project requirements.pdf. This specification governs product behavior within that contract. The user-approved resolutions in §14 supersede conflicting original clauses and conventions; §15 provides added acceptance IDs. IDs (e.g. `BKG-4`) are referenced by tests, `PLANS.md` and the verification matrix. Priorities: **P0** = core, must ship and must be rock solid · **P1** = full-replica feature, ships · **P2** = polish, ships if all P0/P1 gates are green.

## 0. Assumptions (the student may change these; everything else follows from them)

| Assumption | Value |
|---|---|
| Brand | **ebd bn'b** (the course project name). Original wordmark and palette; no Airbnb assets. |
| Currency | One platform currency from `CURRENCY` (default `USD`). No conversion. |
| Fees | Guest service fee `SERVICE_FEE_GUEST_BPS=1200` (12%), host fee `SERVICE_FEE_HOST_BPS=300` (3%), tax `TAX_BPS=0` |
| UI language | English (LTR) |
| Seed geography | Egypt (main) plus Berlin |
| Course continuity | The Lab 3/4 listings API (`/api/listings`, `pricePerNight`, MVC layering, 201/204/400/404) is preserved and extended, not replaced |

## 1. Product summary and roles

A two-sided marketplace. **Guests** discover, book and pay for stays. **Hosts** list properties, manage calendars and reservations, and earn. **Admins** moderate. One account can be both guest and host (the `host` role is added on first publish). `admin` is granted only by a CLI script (`npm run make-admin -- <email>`), never through the API.

| Role | Can |
|---|---|
| Visitor (logged out) | Browse, search, view listings, profiles and reviews |
| Guest (unverified email) | All of the above + wishlists, account settings. **Cannot** book, message or publish (`403 EMAIL_NOT_VERIFIED` + UI banner with "Resend email") |
| Guest (verified) | Book, pay, cancel, message, review, report |
| Host | Everything a guest can + listings, calendar, reservations, earnings, insights |
| Admin | Admin console: users, listings, bookings, reports, audit log, stats |

---

## 2. Features and acceptance criteria

### 2.0 Role experience (ROLE)

| ID | P | Acceptance criteria |
|---|---|---|
| ROLE-1 | P0 | Three distinct shells, introduced in Phase 2b and expanded every phase. **Traveling**: Explore · Wishlists · Trips · Inbox · Profile. **HostLayout**: Today · Calendar · Listings · Reservations · Inbox · Earnings · Insights, a distinct visual treatment and “Switch to traveling”. Verified guests may enter hosting to create/manage drafts before first publication grants host (OQ-40); operational dashboards still require host. Remember traveling/hosting preference per user across sign-ins. **AdminLayout**: admin-only avatar entry, sidebar, dense data tables and an Admin badge, with no marketplace header/footer/mobile tabs. Link only built destinations: Phase 2b hosting has Listings; traveling has Explore and its existing profile/account-menu action; admin has Users, Listings, Audit log and Settings. Future tabs appear with their owning phase, never as disabled or placeholder links. |
| ROLE-2 | P0 | Keep the role experience matrix in PLANS.md current every phase: visitor, unverified guest, verified guest, host, admin × route/view/action = built / planned (phase) / forbidden. Universal gate `e2e/roles.spec.js` logs in as each identity, asserts exact current navigation, checks every built out-of-role route redirects on the client and returns 401/403 at the API, and exercises owned-vs-other-user boundaries. A metadata-driven server authorization table covers every `/api/admin/*` and host-only route; verified-guest draft onboarding is explicitly classified separately. New routes must join the table and matrix. |

### 2.1 Authentication (AUTH)

**Session model.** Access token = JWT signed with `JWT_SECRET` (HS256, 15 min). Registration and login return it in JSON. Protected routes accept an explicit Authorization Bearer header or the same JWT in httpOnly cookie `ebd_at` (`SameSite=Lax`, `Secure` in production, `path=/`). Refresh token = opaque 256-bit random value in httpOnly cookie `ebd_rt` (`path=/api/auth`, 30 days, sliding). Only its SHA-256 hash is stored, in `sessions`. Every refresh rotates the token. Presenting an already-rotated refresh token is **reuse**: revoke the whole token family and send a security email. The client `apiClient` handles `401 TOKEN_EXPIRED` by calling `/api/auth/refresh` once (single-flight, shared by concurrent requests) and retrying.

**CSRF.** State-changing operations authenticated through a browser cookie verify Origin or Referer against `APP_URL`. Bearer requests and public credential submissions supply their own credentials. The refresh endpoint checks the origin whenever it consumes its cookie. Stripe verifies the webhook signature.

| ID | P | Acceptance criteria |
|---|---|---|
| AUTH-1 | P0 | Register with `{name,email,password}`. Store a bcrypt cost-12 hash in the private `User.password` field. Enforce 10 characters, the 72-byte bcrypt boundary, email-local-part exclusion and the bundled common-password list. Show the live strength meter. New registration returns 201 with the access token and safe user, with no cookies. A duplicate returns 202 with the generic inbox message and sends the owner a notice. Invalid input returns 400. See PDF p. 6 and the PLANS decision on duplicate status. |
| AUTH-2 | P0 | Successful login returns the access token and safe user, and sets both cookies. Wrong credentials → `401 INVALID_CREDENTIALS` with "Email or password is incorrect". 5 consecutive failures lock the account for 15 min (`429 ACCOUNT_LOCKED` with `retryAfter` seconds; the UI shows a countdown). IP rate limit: 10 login attempts/min. |
| AUTH-3 | P0 | `GET /api/auth/me` returns the safe user (never `password`, token data or 2FA secrets; enforced with a `toJSON` transform). Logout revokes the current session and clears the cookies. |
| AUTH-4 | P0 | Refresh rotation and reuse detection as described above, covered by integration tests. |
| AUTH-5 | P0 | **Email verification.** Signup sends a link `${APP_URL}/verify-email?token=…` (32-byte token, hashed, 24 h, single-use). Confirming it verifies the email **and signs the user in** (sets cookies). Users may also log in with their password before verifying, and then see the unverified banner. Resend: 3/hour, 60 s cooldown shown in the UI. Verified users get a badge. |
| AUTH-6 | P0 | **Password reset.** The request always answers 200 with the same message (5 requests/hour/IP). The link's token lives 30 min and is single-use. A successful reset revokes **all** sessions and sends a confirmation email. |
| AUTH-7 | P0 | Route guards. Client: `RequireAuth`, `RequireVerified`, `RequireRole('host'/'admin')`, all redirecting back after login. Server: `auth`, `requireVerified` and `requireRole` middleware plus ownership checks in services. |
| AUTH-8 | P1 | **Google sign-in** (Google Identity Services button → ID token → `POST /api/auth/google`). The server verifies `aud = GOOGLE_CLIENT_ID` and `email_verified`. Match by `googleId`, then by email. Linking to an existing **verified** account: set `googleId`. Linking to an existing **unverified** password account: mark it verified and **remove its password** (prevents pre-registration takeover); the user can set a new one later. Otherwise create a new verified user. The button is hidden when no client id is configured (`/api/config`). |
| AUTH-9 | P1 | **TOTP 2FA.** Setup returns an otpauth URI and a QR code (data URL). The secret is encrypted with AES-256-GCM (`TWO_FACTOR_ENCRYPTION_KEY`). Enabling requires a valid code and shows 10 one-time backup codes once (stored hashed). With 2FA on, password or Google login returns `200 { twoFactorRequired: true, challengeToken }` (5-min JWT) and then `POST /api/auth/login/2fa` with a code or backup code. Disabling requires the password (or a TOTP code for Google-only accounts). Backup codes can be regenerated. |
| AUTH-10 | P1 | **Sessions and devices.** Login & security lists sessions (device and browser from the UA, approximate IP, created, last active, "this device"). Revoke one, or all others. |
| AUTH-11 | P1 | Change password (requires the current one; revokes other sessions). Link/unlink Google (unlinking only if a password is set). Security emails for password changed, 2FA enabled/disabled and refresh-token reuse. |
| AUTH-12 | P2 | "New sign-in from a new device" security email. |

### 2.2 Account and profiles (ACC)

| ID | P | Acceptance criteria |
|---|---|---|
| ACC-1 | P0 | Personal info: name, bio (≤500), languages, home city. Avatar upload goes through the storage adapter (cropped square, 400 px). Without an avatar, initials on a colour derived from the user id. |
| ACC-2 | P1 | Public profile `/users/:id`: avatar, name, joined year, verified-email badge, Superhost badge, bio, languages, reviews received (from guests and from hosts), active listings if a host. |
| ACC-3 | P1 | Account hub `/account` with cards: Personal info, Login & security, Notifications, Payments & receipts, Privacy. |
| ACC-4 | P2 | Privacy: "Download my data" (JSON of profile, listings, bookings, reviews and messages). "Delete account" requires the password (and 2FA if on) and is blocked while upcoming confirmed bookings exist (as guest or host). Deletion anonymises reviews ("Former user"), deletes PII, unlists listings and revokes sessions. |

### 2.3 Listings and hosting (LST)

| ID | P | Acceptance criteria |
|---|---|---|
| LST-1 | P0 | Listings CRUD keeps the Lab 4 contract under `/api/listings`: `GET` all/one (200/404), `POST` (201/400), `PATCH` (200/400/404), `DELETE` (204/404, or `409 LISTING_HAS_BOOKINGS` if upcoming bookings exist). Only the owner (or an admin) may write (`403`). |
| LST-2 | P0 | **Create-listing wizard** `/hosting/listings/new` with 9 steps, each autosaving the draft (`PATCH`): ① property type + room type (entire / private / shared) ② location: address form, a "Find on map" button (server geocoding) and a draggable pin ③ basics: guests, bedrooms, beds, bathrooms ④ amenities (grouped checklist from `shared`) + up to 3 categories ⑤ photos ⑥ title (≤50) and description (≤500) ⑦ pricing ⑧ booking settings ⑨ review & publish. A progress bar and resume-later from "My listings". |
| LST-3 | P0 | **Photos:** JPEG/PNG/WebP, ≤8 MB each, ≤30 per listing, **≥5 to publish**. Re-encoded with sharp (strips EXIF, **including GPS**) into 400/800/1600 px widths, served with `srcset`. Drag to reorder (first = cover), captions, delete. |
| LST-4 | P0 | **Pricing:** `pricePerNight`, optional `weekendPrice` (Fri and Sat nights), `cleaningFee`, `weeklyDiscountBps` (≥7 nights), `monthlyDiscountBps` (≥28 nights). A live preview shows "Guest pays" and "You earn" using the same pricing function as the server (imported from `shared`). |
| LST-5 | P0 | **Booking settings:** instant book vs request to book, min/max nights, advance notice (0–7 days), booking window (3/6/12 months), check-in window and checkout time, house rules (pets, smoking, events, quiet hours, max guests, free text), cancellation policy (flexible / moderate / strict), private check-in instructions. |
| LST-6 | P0 | **Publish** (`POST /api/listings/:id/publication`) validates completeness. Missing items → `400 LISTING_INCOMPLETE` with `details` listing each missing step, which the UI shows as a checklist linking to the steps. Unlist = `DELETE …/publication`. Statuses: `draft`, `pending_review` (Phase 4 with approval on), `listed`, `unlisted`, `suspended` (admin only). With approval off, the `host` role is added on first publish; with approval on, on first approved publication (ADM-8). |
| LST-7 | P0 | **Location privacy.** The exact address and coordinates are visible only to the host, admins and guests with a confirmed booking. Everyone else sees `publicLocation`: a point offset deterministically 150–400 m from the real one (derived from the listing ID plus LOCATION_PRIVACY_SECRET), drawn as a circle, with the neighbourhood/city name only. |
| LST-8 | P0 | **My listings** `/hosting/listings`: table/cards with status, completeness, price, rating and actions (edit any step, preview, unlist/relist, delete). Edits never change existing bookings (they store a price/policy snapshot). |
| LST-9 | P1 | Listing views are counted per day (`listingStatsDaily`) for insights. A view is counted at most once per anonymous first-party visitor cookie per listing per day (OQ-48). |

### 2.4 Calendar and availability (CAL)

| ID | P | Acceptance criteria |
|---|---|---|
| CAL-1 | P0 | Host calendar per listing (month view, swipe/arrow between months): select a date range → block/unblock, or set a custom nightly price. Booked nights show the guest's name and link to the reservation. |
| CAL-2 | P0 | Public availability `GET /api/listings/:id/calendar?from&to` returns each date with `available` and `price`. A night is unavailable if it is reserved (booked, held or blocked), earlier than today + advance notice, or beyond the booking window. |
| CAL-3 | P0 | Back-to-back stays are allowed: a checkout day can be another stay's check-in day (nights are `[checkIn, checkOut)`). |
| CAL-4 | P1 | Multi-listing calendar `/hosting/calendar`: rows = listings, columns = dates, showing bookings, blocks and prices. |

### 2.5 Search and browsing (SRCH)

| ID | P | Acceptance criteria |
|---|---|---|
| SRCH-1 | P0 | **Home** `/`: category chips (Beachfront, Nile views, Desert, City, Historic, Amazing pools, Countryside, Trending), a listing grid (infinite scroll) and the search pill. |
| SRCH-2 | P0 | **Search pill:** *Where* (suggestions from distinct `city/region/country` values of listed listings, served by `/api/listings/destinations`; no external autocomplete), *When* (range picker that disables nothing, since availability is per listing), *Who* (adults, children, infants, pets with limits). Submitting goes to `/s?…`. All state lives in the URL and is shareable. |
| SRCH-3 | P0 | **Results** `/s`: card grid (photo carousel, heart, "Apartment in Zamalek", rating or "New" if <3 reviews, price per night, and the **total for the dates** when dates are set). Listings unavailable for the requested dates, below capacity, or with min/max-night violations are excluded on the server. Sort: recommended (rating × log review count, then recency), price ↑/↓, rating, newest. |
| SRCH-4 | P0 | **Filters modal:** price range (slider, P2: histogram), type of place, property type, bedrooms/beds/bathrooms, amenities, instant book, Superhost. The live count reads "Show 132 places". "Clear all" resets. |
| SRCH-5 | P1 | **Map:** desktop split view (list + Leaflet map with price pins); mobile toggles via a floating "Map" button. Hovering a card highlights its pin. A "Search as I move the map" toggle switches to a `bbox` query on `publicLocation` (2dsphere). Clicking a pin opens a mini card. |
| SRCH-6 | P0 | **Listing detail** `/rooms/:id`: photo grid + full-screen gallery, title, share (copy link), save, summary line, host card (Superhost, years hosting, response rate), description, amenities (top 10 + "Show all" modal), 2-month availability calendar, reviews (overall + category bars + list + "Show all" modal), map with approximate circle, house rules / cancellation policy / safety, and a **sticky booking widget** (dates, guests, live breakdown from the quote endpoint, "Reserve" or "Request to book", "You won't be charged yet"). "Contact host" opens a conversation. |
| SRCH-7 | P0 | **Quote** `GET /api/listings/:id/quote?checkIn&checkOut&adults&children&infants&pets` returns the full breakdown (§3.1) or a typed error: `DATES_UNAVAILABLE`, `MIN_NIGHTS`, `MAX_NIGHTS`, `CAPACITY_EXCEEDED`, `PETS_NOT_ALLOWED`, `ADVANCE_NOTICE`, `OUTSIDE_BOOKING_WINDOW`. |

### 2.6 Bookings (BKG)

| ID | P | Acceptance criteria |
|---|---|---|
| BKG-1 | P0 | **Checkout** `/book/:listingId?…`: editable trip details, price breakdown (re-quoted on the server), cancellation-policy summary, message to host (**required** for request-to-book), payment section, and a "Confirm and pay" or "Request to book" button. Requires login and a verified email (redirects back afterwards). The server recomputes the price; client totals are ignored. |
| BKG-2 | P0 | **Instant book:** create → `pending_payment` with nights **held** for 15 min (countdown on screen) → payment succeeds → `confirmed`. When the hold expires → `expired` and the nights are released. |
| BKG-3 | P0 | **Request to book:** create → `requested` (no hold; the host has 24 h, countdown shown to both) → host **accepts** (nights reserved atomically, `409 DATES_UNAVAILABLE` if taken) → `pending_payment` (hold 24 h) → paid → `confirmed`. Host **declines** → `declined`. Nobody acts → `expired`. The guest may withdraw while `requested` → `withdrawn`. |
| BKG-4 | P0 | **No double booking, ever.** Reservation uses the unique-night algorithm (§3.2). Integration test: 10 concurrent booking attempts for overlapping dates → exactly 1 succeeds and 9 get `409`. |
| BKG-5 | P0 | **Trips** `/trips`: Upcoming / Past / Cancelled tabs. **Trip detail**: status timeline, dates, guests, exact address + map, check-in instructions (only when confirmed), message host, receipt, cancel, review (when eligible). |
| BKG-6 | P0 | **Host reservations** `/hosting/reservations`: tabs Pending requests (with countdown), Upcoming, Currently hosting, Completed, Cancelled. Accept or decline (optional message). Host cancellation needs a reason and a warning. |
| BKG-7 | P0 | **Receipt** `/trips/:id/receipt`: printable (print stylesheet), with booking code (e.g. `EBD-7K2Q9X`), breakdown, payment method label, payments and refunds. |
| BKG-8 | P0 | Every status change is appended to `statusHistory` (`status`, `at`, `by`) and emits a notification (§2.11) plus a `booking:updated` socket event to both parties. |
| BKG-9 | P0 | **Completion:** a confirmed booking whose checkout date has passed becomes `completed`. This opens the review window; earnings follow check-in-based timing in §3.6 independently. |

### 2.7 Payments (PAY)

| ID | P | Acceptance criteria |
|---|---|---|
| PAY-1 | P0 | `PaymentProvider` adapter interface: `createPayment(booking)`, `confirm(…)`, `refund(booking, amount)`, `handleWebhook(req)`. The provider is chosen at runtime: **Stripe** with the complete test-key trio, otherwise **Simulated**; reject partial configuration. |
| PAY-2 | P0 | **Simulated provider:** a form clearly labelled **TEST MODE**. Accepts `4242 4242 4242 4242` → success, `4000 0000 0000 0002` → `402 PAYMENT_DECLINED`, `4000 0000 0000 9995` → `402 INSUFFICIENT_FUNDS`; any other number → `400` "Use a test card". Card data is never stored or logged. Refunds settle instantly. |
| PAY-3 | P1 | **Stripe (test mode):** PaymentIntent with automatic payment methods, rendered with the Payment Element. `bookingId` goes in metadata. Confirmation is driven by the `payment_intent.succeeded` webhook (signature verified, **idempotent** via `processedWebhookEvents` with a unique event id). The client waits for the `booking:updated` socket event (polling fallback). Refunds go through `stripe.refunds.create`. |
| PAY-4 | P0 | **Late payment:** if a payment succeeds after the hold expired, try to re-reserve the nights. If that conflicts, refund automatically, mark the booking `expired` with reason `LATE_PAYMENT_REFUNDED`, and notify the guest. |
| PAY-5 | P1 | **Payments & receipts** page for guests: all payments and refunds with links to receipts. |

### 2.8 Cancellations (CNL)

| ID | P | Acceptance criteria |
|---|---|---|
| CNL-1 | P0 | `GET /api/bookings/:id/cancellation` returns a **refund preview**. `POST` executes it. The UI always shows the preview before confirming. |
| CNL-2 | P0 | Refund rules per policy (§3.4), computed in the listing's timezone, unit-tested at every tier boundary. |
| CNL-3 | P0 | Host cancellation of a confirmed booking always refunds 100% and increments the host's cancellation count (feeds Superhost). Admin cancellation also refunds 100%. |
| CNL-4 | P0 | At/after scheduled check-in, guests cannot cancel in the UI or API. They see "Contact support" (a report). |

### 2.9 Reviews (REV)

| ID | P | Acceptance criteria |
|---|---|---|
| REV-1 | P0 | After a `completed` stay, each side may review within **14 days** of checkout. Guest → listing: overall + 6 categories (cleanliness, accuracy, check-in, communication, location, value) on a 1–5 scale, plus a comment of 20–1,000 chars. Host → guest: overall + comment. One review per direction per booking (`409` on duplicates). |
| REV-2 | P0 | **Double-blind:** a review is published when both sides have submitted or the window closes, whichever is first. Before that, authors see "Your review will be visible after…". |
| REV-3 | P0 | Listing rating summary (`avg`, `count`, per-category averages) is recomputed when a review is published. "New" shows when count < 3. |
| REV-4 | P1 | The host can post one public response per review. Reviews can be reported. |
| REV-5 | P2 | Review reminders (notification + email) 1 day and 10 days after checkout if not yet reviewed. |

### 2.10 Wishlists (WSH)

| ID | P | Acceptance criteria |
|---|---|---|
| WSH-1 | P0 | The heart on any card or detail page opens "Save to wishlist" (pick an existing list or create one). The heart state is optimistic and stays in sync across the app. |
| WSH-2 | P0 | `/wishlists` grid of lists (cover = first listing's photo). `/wishlists/:id` shows a grid + map, with remove, rename and delete. |
| WSH-3 | P2 | Read-only share link for a wishlist. |

### 2.11 Messaging and notifications (MSG, NTF)

| ID | P | Acceptance criteria |
|---|---|---|
| MSG-1 | P1 | One conversation per (listing, guest), started by "Contact host" (verified users only) or created automatically with a booking. |
| MSG-2 | P1 | **Inbox** `/inbox`: two-pane on desktop, stacked on mobile. Conversation list (avatar, name, listing, last message preview, time, unread dot) + thread + side panel with the related booking. Real-time via Socket.IO, with "Seen" read receipts and unread badges in the nav. P2: typing indicator. |
| MSG-3 | P1 | **Contact masking:** before a booking is confirmed, emails, phone numbers and URLs in messages are replaced with `[hidden until booking is confirmed]`, on the server, with unit tests. |
| MSG-4 | P1 | System messages are posted into the thread on booking events (requested, accepted, confirmed, cancelled…). Rate limit: 30 messages/min/user. Messages can be reported. |
| NTF-1 | P1 | In-app notifications (bell dropdown with the 10 latest + `/notifications` page, mark one or all as read) pushed in real time. Types: `booking_requested`, `booking_confirmed`, `booking_declined`, `booking_expired`, `booking_cancelled`, `payment_failed`, `new_message`, `review_received`, `review_published`, `review_reminder`, `listing_suspended`, `security_alert`, `booking_updated`, `report_updated`. |
| NTF-2 | P1 | Email notifications via the email adapter, following the user's preferences at `/account/notifications`: Booking updates (default on), Messages (default on; sent only if the recipient had no open socket at send time, max 1 email per conversation per 15 min), Reviews (default on). Security emails cannot be turned off. Emails use one responsive HTML layout with plain-text alternatives. |

### 2.12 Host dashboard (HST)

| ID | P | Acceptance criteria |
|---|---|---|
| HST-1 | P0 | **Today** `/hosting`: check-ins today/tomorrow, checkouts, currently hosting, pending requests with countdown, upcoming, recent reviews. "Switch to traveling" goes back to the guest UI. |
| HST-2 | P1 | **Earnings** `/hosting/earnings`: a recharts bar chart by month (paid out / available / pending / upcoming), a per-booking table and YTD totals, clearly labelled "Payouts are simulated". |
| HST-3 | P1 | **Insights** `/hosting/insights`: per listing over 30/90 days: occupancy (booked nights ÷ bookable nights), views, view→booking conversion, average nightly rate, rating trend. |
| HST-4 | P1 | **Superhost** status card with progress against criteria (§3.5). A badge appears on listings and the profile. |
| HST-5 | P1 | `/hosting/reviews`: reviews received, respond, and pending reviews to write about guests. |
| HST-6 | P1 | **Phase 4 — Listing quality.** A deterministic 0–100 score and actionable checklist appear on My listings and in the wizard: ≥8 photos, cover chosen, description ≥300 characters, ≥10 amenities, house rules and pricing. Checklist links open the relevant built wizard steps; shared scoring and documented weights keep both views consistent. Quality recommendations do not silently change the ≥5-photo publication minimum. |
| HST-7 | P1 | **Phase 5 — Request review card.** Before accepting/declining, show the guest profile, email verification, published reviews from previous hosts (or an explicit empty state), dates/guest counts/listing, expiry and message. “Message guest” works before deciding, with the same contact masking and participant checks as messaging. Phase 5 introduces the required read-only host-review summary and scoped request conversation; Phase 6 supplies the review-writing lifecycle and Phase 7 expands the inbox. |
| HST-8 | P1 | **Phase 7 — Quick replies and scheduled messages.** Hosts manage saved templates containing only supported placeholders `{guestFirstName}`, `{checkIn}`, `{listingTitle}` and preview substituted text before sending. Schedule messages such as check-in instructions N days before arrival. A durable idempotency key per booking/template/scheduled occurrence prevents duplicate job sends; cancellation/ineligible bookings suppress sends, and private instructions are delivered only to authorized confirmed guests. |
| HST-9 | P1 | **Phase 5 — Guidebook.** Hosts edit Wi-Fi details, house manual and local recommendations for their listing. A confirmed guest sees the guidebook on the trip page; visitors, unverified users, unrelated guests and former/cancelled guests cannot read it. Owner/admin access is separate; exact/private content never enters public listing DTOs. |
| HST-10 | P1 | **Phase 4 — iCal export.** Each listing has a secret-token `.ics` feed of booked and host-blocked nights, using checkout-exclusive all-day intervals and stable event identifiers. Owners can generate/regenerate the token; regeneration immediately invalidates the previous feed. Public feed access requires the unguessable token and reveals no guest identity, private address or access instructions. No iCal import is implied. |
| HST-11 | P1 | **Phase 8 — Earnings operations.** Earnings supports per-listing filters and CSV export consistent with the displayed period/totals. A payout method/schedule page stores simulated preferences, clearly says “Payouts are simulated”, and never requests or stores real bank/card credentials. |
| HST-12 | P2 | **Phase 12 — Promotions.** Hosts configure early-bird and last-minute discount rules; eligibility and discounts are computed in shared `pricing.js`, used by preview and server quotes, and captured in immutable booking snapshots. Boundaries/rounding and the approved combination rule are tested. No algorithmic pricing. |

### 2.13 Admin console (ADM)

| ID | P | Acceptance criteria |
|---|---|---|
| ADM-1 | P1 | `/admin` KPIs over the last 30 days with a chart: users, active listings, bookings, GMV, cancellations. |
| ADM-2 | P1 | Users: search and filter (role, status), view detail, suspend/reactivate with a reason. Suspension revokes all sessions and blocks login with `403 ACCOUNT_SUSPENDED`. Admins cannot suspend themselves or other admins. |
| ADM-3 | P1 | Listings: search and filter, suspend/unsuspend with a reason. Suspended listings vanish from search and their host is notified. Existing bookings are kept and flagged. |
| ADM-4 | P1 | Bookings: search by code, guest or host. View detail. Admin cancellation with a full refund. |
| ADM-5 | P1 | Reports queue (`listing`, `user`, `review`, `message`): view the target, resolve or dismiss with a note, and the reporter is notified. |
| ADM-6 | P1 | **Audit log** of every admin action (actor, action, target, metadata, time), filterable. |
| ADM-7 | P1 | **Platform settings (Phase 2b/4).** Persist guest/host fee bps, tax bps and a plain-text site-wide announcement in MongoDB, with environment values as defaults when no override exists. Every settings mutation requires an audit entry with actor, reason and before/after values; strict validation bounds bps to 0–10000. `/api/config` and live pricing previews use effective settings, while existing booking snapshots never change. Phase 4 adds the listing-approval toggle with ADM-8; it is not exposed earlier. |
| ADM-8 | P1 | **Phase 4 — Listing review queue.** With approval on, valid publication creates `pending_review`; admins approve or reject with a reason. Approval lists the property and grants host on first approved publication; rejection returns the draft with feedback. Host feedback is visible in listing management; notification completion stays partial until the notification infrastructure exists. J3 runs with approval off; a separate E2E covers approval on, rejection/correction/approval and role/visibility changes. |
| ADM-9 | P1 | **User 360 (Phase 2b, expanded 5–8).** An admin can inspect a user's profile and roles, paginated active device sessions, listings, bookings as guest/host, reports filed/against and private internal admin notes. Force sign-out revokes one device family or all active sessions immediately; sending a password-reset email uses the existing single-use reset flow and never returns the token to the admin. Every mutation is audited. Render only implemented data sections: Phase 2b profile/roles/sessions/listings/notes/reset, bookings in Phase 5 and reports in Phase 8. Internal notes and session details never enter public/self-user DTOs. |
| ADM-10 | P1 | **Phase 8 — Goodwill partial refund.** Admins may refund an integer amount ≤ remaining paid through the payment adapter, with a required reason, ledger adjustment and audit entry. Concurrent/retried refunds cannot over-refund; success/failure/pending states reflect the provider outcome. |
| ADM-11 | P1 | **Phase 8 — Analytics.** Date-filtered bookings and GMV over time, top cities, cancellation rate and views→bookings conversion, plus CSV export. Charts, tables and exports share metric definitions; zero denominators show No data. |
| ADM-12 | P1 | **Phase 8 — Report moderation.** From an authorized report, admins can hide a review, hide a message, suspend a listing or suspend a user, with a reason. Each action is audited and reversible, preserving prior eligibility/status, existing bookings and contact-masking/privacy rules. |

### 2.14 Platform (PLT)

| ID | P | Acceptance criteria |
|---|---|---|
| PLT-1 | P0 | `GET /api/health` → exactly `{"status":"ok"}`. `GET /api/diagnostics` → `{status,db,uptime,version}`. `GET /api/config` → `{ currency, fees, features: { stripe, cloudinary, smtp, google, uploads, geocoding }, stripePublishableKey, googleClientId }`. |
| PLT-2 | P0 | **Dev mailbox:** when SMTP is not configured, emails are stored in `devEmails` and shown at `/dev/mail` (list + rendered HTML + clickable links). Available only when `NODE_ENV !== 'production'`; otherwise `404`. |
| PLT-3 | P0 | **Jobs** (node-cron): every minute expire holds and requests; hourly complete stays, publish reviews whose window closed, release ledger entries; daily recompute Superhost and clean up expired tokens. **Every job is idempotent, and every expiry is also derived on read** (e.g. a `pending_payment` booking past `holdExpiresAt` is treated and returned as expired). Correctness must not depend on jobs running, because free hosting sleeps. |
| PLT-4 | P0 | `npm run dev` with no `MONGODB_URI` → in-memory replica set + automatic seed + a console banner with the demo accounts. |
| PLT-5 | P1 | Reports (`POST /api/reports`) from listing, profile, review and message menus, with a reason enum and details. |

---

## 3. Business rules

### 3.1 Pricing (one pure function in `shared/src/pricing.js`, used by server and client preview)

```
nights           = dates in [checkIn, checkOut)
nightlyRate(d)   = priceOverride(d) ?? (isFriOrSat(d) && weekendPrice ? weekendPrice : pricePerNight)
accommodation    = Σ nightlyRate(d)
lengthDiscount   = nights ≥ 28 && monthlyDiscountBps ? round(accommodation × monthlyDiscountBps / 10000)
                 : nights ≥ 7  && weeklyDiscountBps  ? round(accommodation × weeklyDiscountBps  / 10000) : 0
discounted       = accommodation − lengthDiscount
guestServiceFee  = round((discounted + cleaningFee) × SERVICE_FEE_GUEST_BPS / 10000)
taxes            = round((discounted + cleaningFee + guestServiceFee) × TAX_BPS / 10000)
total            = discounted + cleaningFee + guestServiceFee + taxes
hostServiceFee   = round((discounted + cleaningFee) × SERVICE_FEE_HOST_BPS / 10000)
hostPayout       = discounted + cleaningFee − hostServiceFee
```
Fee rates come from effective MongoDB platform settings, falling back to the environment defaults; shared pricing receives those rates explicitly. The quote returns every line plus a per-night list. The booking stores an immutable `priceSnapshot`. Table-driven unit tests cover weekend nights, overrides, both discount thresholds, zero fees and rounding.

### 3.2 Reservation algorithm (race-safe, needs no transactions)

- Collection `reservedNights { listingId, date: 'YYYY-MM-DD', kind: 'booking' | 'hold' | 'block', bookingId?, expiresAt? }` with a **unique index on `(listingId, date)`**.
- To reserve: `insertMany(nightDocs, { ordered: true })`. On a duplicate-key error, delete only the docs this attempt inserted (by `attemptId`) and throw `409 DATES_UNAVAILABLE`.
- Hold → booking: `updateMany({ bookingId }, { kind: 'booking', $unset: { expiresAt } })`. Release: `deleteMany({ bookingId })`.
- Reconcile expired holds on reads and before acquisition with expiry-conditional deletion and guarded booking transitions, without depending on cron. Retain past booking/block rows; past calendar dates are read-only.
- Supported deployments use replica-set transactions for status, nights, notifications and system messages. The unique index alone guarantees inventory safety; test standalone acquisition/cleanup separately.

### 3.3 Booking state machine (`services/bookingStateMachine.js`; illegal transitions → `409 ILLEGAL_TRANSITION`)

```
instant:  [create] → pending_payment ─paid→ confirmed ─checkout passed→ completed
                         └─hold expired→ expired
request:  [create] → requested ─host accepts→ pending_payment ─paid→ confirmed
                        ├─host declines→ declined
                        ├─guest withdraws→ withdrawn
                        └─deadline→ expired
pending_payment ─hold deadline→ expired | ─unpaid cancellation→ cancelled_by_guest
expired ─verified late payment + eligible dates reacquired→ confirmed
confirmed ─guest cancels→ cancelled_by_guest | ─host cancels→ cancelled_by_host | ─admin→ cancelled_by_admin
```
Unit tests cover every allowed transition and reject a representative set of illegal ones.

### 3.4 Cancellation refunds (times in the listing's timezone; check-in at the listing's check-in start time)

| Policy | Full refund (accommodation + cleaning + guest service fee + taxes) | Partial | Otherwise |
|---|---|---|---|
| Flexible | ≥ 24 h before check-in | < 24 h: 50% of accommodation + 100% cleaning; service fee kept | — |
| Moderate | ≥ 5 days before | < 5 days: 50% of accommodation + 100% cleaning; service fee kept | — |
| Strict | ≥ 14 days before | 7–13 days: 50% of accommodation + 100% cleaning | < 7 days: cleaning fee only |

Host and admin cancellations: 100%. The ledger records a matching negative adjustment for the host.

### 3.5 Superhost (recomputed daily over the trailing 365 days)

≥ 10 completed stays, average rating ≥ 4.8 (with ≥ 5 reviews), host cancellation rate < 1%, response rate ≥ 90% (requests answered within 24 h).

### 3.6 Host ledger (simulated payouts)

When a booking is confirmed, create a `pending` earning (`hostPayout`). It becomes `available` 24 h after check-in, and is marked `paid_out` by the job 3 days after check-in. Refunds create negative `adjustment` entries.

---

## 4. Data model (Mongoose; `timestamps: true` everywhere; indexes listed)

| Collection | Key fields | Indexes |
|---|---|---|
| `users` | `firstName, lastName, email` (lowercase), `emailVerifiedAt, password?` (null for Google-only), `googleId?, avatar{url,publicId}, bio, languages[], homeCity, roles[]` (`guest` default, `host`, `admin`), `status` (`active`/`suspended`/`deleted`), `failedLogins, lockUntil, twoFactor{enabled, secretEnc, backupCodeHashes[]}, notificationPrefs{booking,messages,reviews}, hostStats{superhost, responseRate, cancellationCount, lastComputedAt}` | `email` unique, `googleId` unique sparse |
| `sessions` | `userId, tokenHash, familyId, userAgent, ip, lastUsedAt, expiresAt, revokedAt?, replacedByHash?` | `tokenHash` unique, `userId`, TTL on `expiresAt` |
| `authTokens` | `userId, type` (`verify_email`/`reset_password`), `tokenHash, expiresAt, usedAt?` | `tokenHash` unique, TTL on `expiresAt` |
| `listings` | `hostId, status, title, description, propertyType, roomType, categories[], capacity{guests,bedrooms,beds,bathrooms}, amenities[], address{line1,city,region,country,postalCode}, location` (GeoJSON Point, private), `publicLocation` (Point), `timezone, photos[{url,publicId,widths,caption,order}], pricing{pricePerNight,weekendPrice,cleaningFee,weeklyDiscountBps,monthlyDiscountBps}, settings{instantBook,minNights,maxNights,advanceNoticeDays,bookingWindowMonths,checkInFrom,checkInTo,checkOut,cancellationPolicy}, houseRules{pets,smoking,events,quietHours,additional}, checkInInstructions` (private), `ratingSummary{avg,count,categories}, publishedAt, suspendedReason?` | `hostId`, `status`, `publicLocation` 2dsphere, text(`title, address.city, address.region, address.country`), `pricing.pricePerNight`, `ratingSummary.avg` |
| `priceOverrides` | `listingId, date, price` | unique (`listingId, date`) |
| `reservedNights` | see §3.2 | unique (`listingId, date`), `bookingId`, `expiresAt` |
| `bookings` | `code, listingId, guestId, hostId, type, status, checkIn, checkOut, nights, guests{adults,children,infants,pets}, priceSnapshot, policySnapshot, messageToHost, holdExpiresAt?, requestExpiresAt?, payment{provider, externalId, status, paidAt, method}, refunds[{amount, at, externalId, reason}], cancellation{by, at, reason, refundAmount}, statusHistory[{status, at, by}], reviewWindowClosesAt?` | `code` unique, (`guestId, checkIn`), (`hostId, checkIn`), (`listingId, status`), `status` |
| `ledgerEntries` | `hostId, bookingId, type` (`earning`/`adjustment`), `amount, status` (`pending`/`available`/`paid_out`), `availableAt, paidOutAt?` | (`hostId, status`), `bookingId` |
| `processedWebhookEvents` | `eventId, provider` | `eventId` unique |
| `reviews` | `bookingId, listingId, authorId, subjectUserId, direction` (`guest_to_listing`/`host_to_guest`), `ratings{overall,cleanliness,accuracy,checkIn,communication,location,value}, comment, hostResponse{text,at}?, publishedAt?` | unique (`bookingId, direction`), (`listingId, publishedAt`), (`subjectUserId, publishedAt`) |
| `wishlists` | `userId, name, listingIds[]` | `userId` |
| `conversations` | `listingId, guestId, hostId, bookingId?, lastMessageAt, lastMessagePreview, unread{guest,host}` | unique (`listingId, guestId`), (`guestId, lastMessageAt`), (`hostId, lastMessageAt`) |
| `messages` | `conversationId, senderId?` (null = system), `kind` (`text`/`system`), `body, readAt?` | (`conversationId, createdAt`) |
| `notifications` | `userId, type, title, body, link, readAt?` | (`userId, createdAt`), TTL 180 days |
| `reports` | `reporterId, targetType, targetId, reason, details, status` (`open`/`resolved`/`dismissed`), `resolutionNote, handledBy?` | `status` |
| `auditLogs` | `actorId, action, targetType, targetId, meta` | (`targetType, targetId`), `createdAt` |
| `listingStatsDaily` | `listingId, date, views` | unique (`listingId, date`) |
| `devEmails` | `to, subject, html, text` | `createdAt` |

---

### Approved data-model additions

- `users`: `preferredMode` (`traveling`/`hosting`), `modeChosenAt` (explicit choice timestamp) and private suspension reason; no API role grants.
- `platformSettings`: singleton key, fee bps, announcement `{enabled,text}`; Phase 4 adds approval toggle. `adminNotes`: userId, actorId, text; indexed by userId/createdAt. Audit metadata contains allowlisted before/after values, never credentials/tokens.
- `sessions`: stable family identifier indexed, authenticatedAt for recent authentication; rotation does not reset it. One indexed lookup per authenticated request, no cache.
- `listings`: neighbourhood, explicit IANA timezone, structured safety information, deletedAt and prior status for suspension restoration. Public pricePerNight maps to nested pricing.
- `reservedNights`: attemptId for cleanup ownership; retain historical booking/block rows. `listingViews {listingId,date,visitorHash,createdAt}` has unique (listingId,date,visitorHash) and a three-day TTL.
- `bookings`: creation idempotencyKey/requestHash (unique per guest/key); payment idempotencyKey/requestHash on its payment record; immutable booked display/address/timezone/check-in/out terms. No separate operation-state collection.
- `conversations`: relationship-level record, related bookings queried rather than a single authoritative bookingId; persist last message-email timestamp. Reports allow optional authorized bookingId context.
- Notifications and system messages are persisted in booking transactions. processedWebhookEvents is written in the same transaction only after effects succeed. No outbox.

## 5. API surface (all under `/api`; 🔒 = auth, ✅ = verified email, 🏠 = owner/host, 🛡 = admin)

**Auth** `POST /auth/register` · `POST /auth/login` · `POST /auth/login/2fa` · `POST /auth/google` · `POST /auth/refresh` · `POST /auth/logout` 🔒 · `GET /auth/me` 🔒 · `POST /auth/email-verification` 🔒 (resend) · `POST /auth/email-verification/confirmation` · `POST /auth/password-reset` · `POST /auth/password-reset/confirmation` · `PATCH /auth/password` 🔒 · `GET /auth/sessions` 🔒 · `DELETE /auth/sessions/:id` 🔒 · `DELETE /auth/sessions` 🔒 (all others) · `POST /auth/2fa/setup` 🔒 · `POST /auth/2fa` 🔒 (enable) · `DELETE /auth/2fa` 🔒 · `POST /auth/2fa/backup-codes` 🔒 · `POST /auth/google-link` 🔒 · `DELETE /auth/google-link` 🔒 · `POST /auth/reauthentication` 🔒 (password/Google; AUTH-14)

**Users** `PATCH /users/me/mode` 🔒 (traveling/hosting; hosting requires verification) · `GET /users/:id` · `GET /users/:id/reviews` · `PATCH /users/me` 🔒 · `PUT /users/me/avatar` 🔒 · `GET/PATCH /users/me/notification-preferences` 🔒 · `GET /users/me/export` 🔒 · `DELETE /users/me` 🔒

**Listings** `GET /listings` (`q, category, bbox, checkIn, checkOut, adults, children, infants, pets, minPrice, maxPrice, propertyType, roomType, bedrooms, beds, bathrooms, amenities, instantBook, superhost, sort, page, limit`) · `GET /listings/destinations?q=` · `GET /listings/:id` · `GET /listings/:id/quote` · `GET /listings/:id/calendar` · `GET /listings/:id/reviews` · `POST /listings` 🔒✅ · `PATCH /listings/:id` 🏠 · `DELETE /listings/:id` 🏠 · `POST /listings/:id/photos` 🏠 (multipart) · `PATCH /listings/:id/photos` 🏠 (order/captions) · `DELETE /listings/:id/photos/:photoId` 🏠 · `POST/DELETE /listings/:id/publication` 🏠 · `PUT /listings/:id/calendar` 🏠 (blocks/overrides) · `GET /geocode?q=` 🔒 (Nominatim proxy: server-side, cached, ≤1 req/s, proper User-Agent; never used for autocomplete)

**Hosting** `GET /hosting/listings` 🏠 · `GET /hosting/today` 🏠 · `GET /hosting/calendar?from&to` 🏠 · `GET /hosting/earnings?year=` 🏠 · `GET /hosting/insights?days=` 🏠 · `GET /hosting/reviews` 🏠

**Bookings** `POST /bookings` 🔒✅ · `GET /bookings?role=guest|host&tab=` 🔒 · `GET /bookings/:id` 🔒 (participants/admin) · `POST /bookings/:id/withdrawal` 🔒✅ · `POST /bookings/:id/decision` 🏠 (`accept`/`decline`) · `GET /bookings/:id/cancellation` 🔒 (preview) · `POST /bookings/:id/cancellation` 🔒 · `GET /bookings/:id/receipt` 🔒 · `POST /bookings/:id/payment` 🔒 · `POST /bookings/:id/reviews` 🔒

**Payments** `POST /payments/simulated/:paymentId/confirmation` 🔒 · `POST /payments/webhook` (raw body, Stripe signature) · `GET /payments` 🔒 (guest history)

**Reviews** `POST /reviews/:id/response` 🏠

**Wishlists** P2 sharing: `POST/DELETE /wishlists/:id/sharing` 🔒 and `GET /shared-wishlists/:token`; `GET /wishlists` 🔒 · `POST /wishlists` 🔒 · `GET/PATCH/DELETE /wishlists/:id` 🔒 · `PUT/DELETE /wishlists/:id/listings/:listingId` 🔒

**Messaging** `GET /conversations` 🔒 · `POST /conversations` 🔒✅ (`listingId, message`) · `GET /conversations/:id/messages?before=` 🔒 · `POST /conversations/:id/messages` 🔒✅ · `POST /conversations/:id/read` 🔒

**Notifications** `GET /notifications` 🔒 · `POST /notifications/read` 🔒 (ids or all) · `GET /notifications/unread-count` 🔒

**Reports** `POST /reports` 🔒✅

**Admin** 🛡 `GET /admin/stats` · `GET /admin/users` · `GET/PATCH /admin/users/:id` · `GET /admin/listings` · `PATCH /admin/listings/:id` · `GET /admin/bookings` · `POST /admin/bookings/:id/cancellation` · `GET /admin/reports` · `PATCH /admin/reports/:id` · `GET /admin/audit-logs`

**Admin foundation (Phase 2b)** 🛡 `GET/PATCH /admin/settings` · `GET /admin/users/:id/sessions` · `DELETE /admin/users/:id/sessions` · `DELETE /admin/users/:id/sessions/:sessionId` · `GET/POST /admin/users/:id/notes` · `POST /admin/users/:id/password-reset`. Existing user PATCH accepts status + reason; listing PATCH accepts suspended boolean + reason; roles are never grantable through the API.

**Planned role APIs** Phase 4: listing review queue/decision and owner calendar-feed token management plus token-only `.ics` reads. Phase 5: private guidebook and scoped request-review conversation. Phase 7: owned quick-reply/scheduled-message resources. Phase 8: earnings/analytics CSV, simulated payout preferences, goodwill refund and reversible report moderation. Exact contracts join API.md and the role registry when built.

**Platform** `GET /health` · `GET /diagnostics` · `GET /config` · `GET /dev/mail` (non-production only)

**Socket.IO events** (server → client unless noted): `message:new`, `conversation:read`, `typing` (both ways, P2), `notification:new`, `booking:updated`, `unread:counts`. Rooms: `user:<id>`, `conversation:<id>` (join only after a participant check).

---

## 6. UI

**Direction.** Photo-first, calm, generous whitespace, rounded cards (12–16 px), pill-shaped search, subtle shadows, smooth but restrained motion (respect `prefers-reduced-motion`). Define these tokens in Tailwind `@theme`:

| Token | Value |
|---|---|
| `--color-brand` / hover | `#0E7C7B` "Nile" teal / `#0B6564` |
| `--color-sand` (surfaces) | `#FAF7F2` |
| `--color-ink` / `--color-muted` | `#1F2328` / `#6B7280` |
| `--color-line` | `#E7E2DA` |
| semantic | success `#15803D`, warning `#B45309`, danger `#B91C1C` |
| font | Plus Jakarta Sans Variable (self-hosted via Fontsource) |

The wordmark is lowercase bold "ebd bn'b" with the apostrophe in the brand colour. P2: dark mode.

**Shells.** ROLE-1 governs distinct traveling, hosting and admin layouts. Traveling retains the branded marketplace header/footer and responsive tabs; hosting uses a focused workspace treatment and mode switch; admin uses a sidebar, dense tables and Admin badge without marketplace chrome. Only built destinations appear. Search, badges and future tabs are introduced in their owning phases. Traveling/hosting mode is persisted per user; an explicit login return destination takes precedence over the remembered mode. Admin sign-in without a return destination opens the built console. Profile currently opens the account menu; the full account hub arrives in Phase 6.

**UI primitives** (`components/ui`): Button, IconButton, Input, Textarea, Select, Checkbox, Switch, RadioCards, Dialog (focus trap, Esc, restores focus), Drawer/BottomSheet, Tabs, Badge, Avatar, Skeleton, EmptyState, ErrorState, Toast (sonner), DateRangePicker (react-day-picker), GuestPicker, Stepper, Pagination, MapView, PhotoCarousel, Gallery, RatingStars, PriceBreakdown, Countdown, ConfirmDialog.

**Routes.** `/` · `/s` · `/rooms/:id` · `/book/:listingId` · `/trips` · `/trips/:id` · `/trips/:id/receipt` · `/wishlists` · `/wishlists/:id` · `/inbox` · `/inbox/:conversationId` · `/notifications` · `/users/:id` · `/account` · `/account/personal-info` · `/account/login-security` · `/account/notifications` · `/account/payments` · `/account/privacy` · `/login` · `/signup` · `/verify-email` · `/forgot-password` · `/reset-password` · `/hosting` · `/hosting/listings` · `/hosting/listings/new` · `/hosting/listings/:id/edit/:step` · `/hosting/calendar` · `/hosting/reservations` · `/hosting/earnings` · `/hosting/insights` · `/hosting/reviews` · `/admin` · `/admin/users` · `/admin/listings` · `/admin/bookings` · `/admin/reports` · `/admin/audit` · `/dev/mail` · `/admin/users/:id` · `/admin/settings` · `/access-denied` · `/verify-required` · `/hosting/listings/:id/guidebook` (5) · `/hosting/payouts` (8) · `*` (404). Hosting and admin are lazy-loaded route chunks.

---

## 7. Providers and environment

Each provider sits behind an adapter with a fallback and reports itself in `/api/config.features`.

| Provider | Real (when env set) | Fallback (zero keys) |
|---|---|---|
| Database | `MONGODB_URI` (Atlas in production) | In-memory replica set + auto-seed (dev/test only) |
| Payments | Stripe test mode (`STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`) | Simulated provider (PAY-2) |
| Storage | Cloudinary (`CLOUDINARY_URL`) | Local disk `backend/uploads/` served at `/uploads` (dev). **In production without Cloudinary, uploads are disabled with a clear UI message.** |
| Email | SMTP via nodemailer (`SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM`) | Dev mailbox (PLT-2) |
| Google sign-in | `GOOGLE_CLIENT_ID` | Button hidden |
| Geocoding | Nominatim (`GEOCODER_USER_AGENT` with a contact email) | Manual pin placement only |
| Map tiles | OpenStreetMap tiles with attribution | — |

Other env: `NODE_ENV, PORT=3000, APP_URL` (public origin used in emails and the origin check), `JWT_SECRET` (course signing secret, minimum 32 bytes for production), `TWO_FACTOR_ENCRYPTION_KEY, LOCATION_PRIVACY_SECRET` (independent 32-byte base64 keys in production), `CURRENCY, SERVICE_FEE_GUEST_BPS, SERVICE_FEE_HOST_BPS, TAX_BPS, LOG_LEVEL`. `config/env.js` validates everything with zod. In production a missing required value stops the boot with a readable error.

---

## 8. Seed data (deterministic: `faker.seed(602)`)

- **Demo accounts** (all verified; printed in the dev banner and README):
  - `guest@ebdbnb.test` / `Nile!Stay602`
  - `host@ebdbnb.test` / `Cedar!Home602`
  - `admin@ebdbnb.test` / `Atlas!Desk602`
- 12 more hosts and 30 more guests.
- **45 Egyptian listings** across Cairo (Zamalek, Garden City, Maadi, New Cairo), Giza (pyramid views), Alexandria, North Coast, El Gouna, Hurghada, Dahab, Sharm El Sheikh, Siwa, Fayoum, Luxor and Aswan (Nubian guesthouses), plus 8 in Berlin (53 total) (Kreuzberg, Mitte, Prenzlauer Berg, Friedrichshain). Coordinates are realistic and timezones correct.
- The demo host owns 6 listings, including the lab's **"Nile View Apartment"**, **"Beach House"** and **"Desert Eco-Lodge"**.
- Photos: `https://picsum.photos/seed/<listing-slug>-<n>/1200/800` (generic photos, not property-specific; documented as replaceable).
- The demo guest has: 1 upcoming confirmed trip, 2 completed stays (one reviewed both ways, one still inside the review window), 1 cancelled booking, and 1 pending request on the demo host's listing.
- Seed also creates conversations with history, notifications, published reviews (~150) with realistic category spreads, ledger entries, 2 open reports and audit entries. **Every implemented screen has realistic data on first run; owning phases extend seed data coherently.**

---

## 9. Non-functional requirements

**Security.**
- helmet with a CSP that allows only self, OSM tiles, Stripe JS, Google Identity Services, picsum and Cloudinary.
- Rate limits as specified.
- `app.set('trust proxy', 1)` in production.
- Field allowlists on every update (no mass assignment of `roles`, `status`, `hostId`, ratings…).
- Ownership checks live in services.
- No stack traces in production responses.
- Secure cookies in production.
- Upload MIME sniffing (not just the extension).
- Never log tokens, passwords, card data or full cookies.

**Performance.**
- Indexes as listed, `.lean()` reads, projection on list endpoints.
- Search ≤ 300 ms p95 on seed data locally.
- Responsive images (`srcset`, lazy loading), route-level code splitting, TanStack Query caching with sensible `staleTime`.

**Accessibility.** Semantic landmarks, labelled controls, keyboard-operable pickers and dialogs, visible focus, alt text from captions, AA contrast. Playwright runs `@axe-core/playwright` on key pages with zero serious or critical violations.

**Reliability.**
- Graceful shutdown (close the HTTP server, Socket.IO and DB).
- Idempotent jobs and webhooks.
- Expiry derived on read (PLT-3).
- Structured logs (pino) with a request id.

---

## 10. Testing (the checkpoints)

- **Unit:**
  - pricing (§3.1)
  - night-range/date utils
  - refund calculator at every tier boundary (§3.4)
  - booking state machine (§3.3)
  - contact masking
  - public-location offset determinism
  - Superhost computation
- **Integration (Supertest + `MongoMemoryReplSet`):**
  - every endpoint's happy path plus all applicable status cases (including 202/204/402/429 and webhook failures)
  - **BKG-4 concurrency test**
  - refresh rotation + reuse detection
  - lockout, verification and reset single-use tokens
  - 2FA login (TOTP + backup code)
  - Google linking rules (mock the verifier)
  - webhook signature + idempotency (Stripe SDK mocked)
  - late-payment refund (PAY-4)
  - derived-on-read expiry
- **Role universal gate:** ROLE-2 matrix and exact-nav browser audit plus metadata-driven admin/host API authorization table run every phase.
- **Client:** search filters ↔ URL sync, booking widget breakdown, wizard step validation, apiClient refresh single-flight.
- **E2E (Playwright, fresh memory DB + seed, Chromium):**
  - **J1** sign up → open the dev mailbox → verify → logged in
  - **J2** search with dates/guests → filter → open listing → instant book → simulated payment → trip appears in Upcoming
  - **J3** host creates a listing through the whole wizard with 5 uploaded photos → publishes → it appears in search
  - **J4** guest requests to book → host accepts in Reservations → guest pays → both see confirmed
  - **J5** guest cancels with the refund preview → the receipt shows the refund
  - **J6** guest and host message in real time (two browser contexts); contact info is masked before confirmation
  - **J7** reviews on a seeded completed stay: both submit → both published
  - **J8** password reset through the dev mailbox
  - **J9** admin suspends a listing → it disappears from search → the host is notified
  - **J10** enable 2FA → log out → login requires a TOTP code (generated in the test with otplib)
  - **J11** axe accessibility checks on home, search, listing detail, checkout and the hosting wizard
- **Postman:** the collection includes status-code tests and runs green with newman against a booted test server.
- **Coverage:** `backend/services` ≥ 90% lines; server overall ≥ 80%.
- **CI** (GitHub Actions): install → lint → unit/integration → Postman → build → E2E (Playwright browsers cached).

## 11. Deployment

- **One Render Web Service** (`render.yaml`): build `npm ci && npm run build`, start `npm run start:prod -w backend`, health check `/api/diagnostics`.
- Express serves `frontend/dist` with an SPA fallback, so the API, Socket.IO, cookies and the Stripe webhook share one origin. No CORS, no third-party-cookie problems.
- **MongoDB Atlas M0.**
- `docs/DEPLOYMENT.md` walks through: Atlas cluster + network access + connection string → Render service + env vars → Stripe webhook endpoint → Google OAuth authorised origins → Cloudinary → SMTP → seeding production demo data (`npm run seed` against Atlas) → `npm run smoke -- --url https://<app>.onrender.com`.
- It notes that the free Render tier sleeps after inactivity (open the URL about a minute before a demo) and why expiry is derived on read.

## 12. Documentation deliverables

- **`README.md`:** what it is, screenshots (from `npm run screenshots`), a 3-command quickstart, demo accounts, scripts, an env table and links to the docs.
- **`docs/ARCHITECTURE.md`** (Mermaid):
  - system context (browser ↔ Express/Socket.IO ↔ MongoDB, plus providers)
  - server layering (routes → controllers → services → models)
  - ER diagram of §4
  - booking `stateDiagram`
  - sequence diagram of `POST /api/bookings` through every middleware and layer
  - sequence diagram of login + refresh rotation
  - sequence diagram of the Stripe webhook
- **`docs/WALKTHROUGH.md`**, written for the student so they can explain and defend the code. For each layer and feature: where it lives (paths), how a request flows through it, why it is designed that way, and **which course concept it applies**:
  - L1.1 CRUD/stack · L1.5 frontend/server & DOM · L1.7 npm · L1.8 MERN
  - L2.1 SPA/JSON · L2.2 MVC · L2.3 components/services/router · L2.4 REST & methods · L2.5 router/controller · L2.6 http module (Socket.IO's `http.createServer(app)`) · L2.7 local vs global installs · L2.8 package.json/lock
  - L3.2 app.js · L3.3 callbacks/async · L3.4 HTTP anatomy (headers, cookies) · L3.5 dev deps & scripts · L3.6 routing & params · L3.7 Postman & status codes · L3.8 body parsing (and why the webhook needs the raw body)
  - Labs 1–4
  - A **"Lab → project evolution"** section: in-memory array → Mongoose model; `Number(req.params.id)` → ObjectId validation, so `abc` now returns `400` rather than the lab's `404`, as Lab 3 anticipated.
  - Beginner primers for topics past Lecture 3: Mongoose, JWT/cookies, bcrypt, WebSockets, webhooks, TOTP.
  - Ends with **30 examiner-style questions with model answers** about this codebase.
- **`docs/API.md`:** every endpoint with auth, params, example request/response and errors.
- **`docs/SETUP_KEYS.md`:** step by step for each provider, what the app does without it, and how to test locally (e.g. `stripe listen --forward-to localhost:3000/api/payments/webhook`).
- **`postman/`:** collection (folders per resource, saved examples, tests) + `local` and `production` environments.

## 13. Out of scope

Real payouts or Stripe Connect, native mobile apps, SMS or phone verification, government-ID verification, currency conversion, experiences/services, co-hosts, impersonating users, moderator sub-roles, i18n/RTL, algorithmic pricing.


## 14. Approved planning resolutions — 2026-10-21

These are normative, user-approved changes, not open questions. They supersede conflicting earlier wording and refine AGENTS.md conventions without changing that file. Each mechanism must be explainable in two sentences in the walkthrough. Keep implementations direct: no outbox, event bus, generic idempotency layer, session cache, availability-history snapshots or P0/P1 reconciliation job.

- **OQ-01:** Commands ship with working capability: Postman health/config, smoke and screenshots in Phase 0; seed and make-admin in Phase 1. Extend coverage as routes arrive; no script placeholders.
- **OQ-02:** Phase 2 includes usable draft CRUD UI, expanded by Phase 4. Expose later-dependent controls only with working destinations; multi-phase criteria remain partial until complete.
- **OQ-03:** Introduce the full booking schema and fixture-backed deletion guards in Phase 2; calendar reservation navigation arrives in Phase 5, without earlier dead links.
- **OQ-04:** Phase 5 includes authenticated user rooms, booking:updated, durable notifications and basic notification UI. Phase 7 completes messaging and notifications.
- **OQ-05:** Move verified report submission/support UI into Phase 5; listing/user targets may include an authorized bookingId. Admin handling stays Phase 8.
- **OQ-06:** Phase 6 provides functional login/security using existing capabilities and a substantive privacy information page. Expand security in Phase 9 and export/delete in Phase 12; no dead hub links.
- **OQ-07:** Extend coherent seed fixtures in each owning phase; complete marketplace data by Phase 8 and advanced-auth fixtures in Phase 9.
- **OQ-08:** Separate P2 typing/histogram/dark-mode rows and add cross-cutting verification IDs. Mark a row verified only when all its required behavior passes.
- **OQ-09:** After two failures, record the diagnosis and continue independent work only within the current phase. Never advance with a red gate.
- **OQ-10:** Preserve top-level pricePerNight in public requests/responses as integer cents, mapped internally to pricing.pricePerNight. Reject conflicting duplicate representations; document the cents migration.
- **OQ-11:** Discard protected server-owned fields and client totals where the contract explicitly requires ignoring them, then strictly validate allowed fields. Reject unrelated unknown fields; never pass raw input to models.
- **OQ-12:** Permit retryAfter plus Retry-After for lockout/throttling. Quote DATES_UNAVAILABLE is 409; other quote validation failures are 400. details remains validation-only.
- **OQ-13:** Messages use bounded cursor pagination {data,nextCursor,limit}; calendars use bounded date-range responses. Other lists use {data,page,limit,total}, default 20/max 50.
- **OQ-14:** Add POST /bookings/:id/withdrawal and POST /auth/google-link. Keep prescribed authentication paths as explicit exceptions to noun-only paths.
- **OQ-15:** Use shared partial draft schemas and separate complete publication validation. Define canonical enums/field limits before each owning feature, including property types, amenities, report reasons and guest counts.
- **OQ-16:** Add neighbourhood and structured safety fields. Location editing includes an IANA timezone selector and manual pin placement without geocoding.
- **OQ-17:** capacity.guests is the sole overnight limit: adults plus children count, at least one adult required. Bound infants/pets separately and enforce the pets rule.
- **OQ-18:** With dates, filter/sort price by discounted accommodation per night and display all-in totals. Without dates use base price. Recommended score = avg * log1p(count), then recency and _id. Trending is curated.
- **OQ-19:** Reconcile expired holds before acquisition with expiry-conditional deletion and guarded booking transitions, so reads and booking agree without cron.
- **OQ-20:** Each acquisition attempt owns its inserted nights; cleanup uses attemptId, not just bookingId. Serialize booking transitions and use replica-set transactions; separately test standalone unique-index safety/partial rollback.
- **OQ-21:** Both pending_payment flows can expire. expired -> confirmed is allowed only for verified late payment with eligible dates successfully reacquired; no other terminal state is resurrected.
- **OQ-22:** One-winner concurrency applies to instant holds and competing host acceptances; multiple unheld requested bookings may coexist.
- **OQ-23:** Reject self-booking, cap request/payment deadlines at scheduled check-in, and reject acceptance/confirmation at or after check-in.
- **OQ-24:** Only POST /bookings and POST /bookings/:id/payment take Idempotency-Key, stored with request identity on the booking/payment record. Same input returns the original result; conflicting reuse is 409. Other mutations use conditional findOneAndUpdate on current status. No generic idempotency middleware.
- **OQ-25:** Verify bookingId, amount and currency on every payment event. Use Stripe idempotency keys for PaymentIntent creation/refunds. Commit the processed-event marker in the same transaction as its effects, after effects succeed. No separate operation-state store or reconciliation job in P0/P1; reconciliation is P2 in Phase 12.
- **OQ-26:** Only expired payment holds can recover while listing/dates remain eligible. Refund late successes for cancelled/declined or otherwise ineligible stays, preserving terminal status and recording the reason. Test recovery and refund paths.
- **OQ-27:** No outbox/event bus. Persist notifications and system messages inside the booking-transition transaction. Socket emits/emails are best-effort after commit with redacted failure logs; clients refetch on reconnect and window focus.
- **OQ-28:** Snapshot price/policy, currency/fees, listing identity, booked address, timezone and scheduled check-in/out terms. Current operational instructions may change without silently changing booked terms.
- **OQ-29:** Accommodation means discounted accommodation. Refund taxes proportionally to refunded taxable line items, recompute host fees on retained host revenue, and adjust the ledger by the reduction in host payout. Full refund reverses all host payout.
- **OQ-30:** Version cancellation previews and recompute on execution. A changed amount returns 409 REFUND_PREVIEW_CHANGED with a fresh preview field (not validation details) and requires reconfirmation.
- **OQ-31:** Convert listing-local check-in/out times to UTC instants. Cancellation tiers use elapsed hours (24/120/168/336); complete at scheduled checkout and close reviews 14 elapsed days later. Test Berlin/Cairo DST.
- **OQ-32:** Follow 3.6: earnings available 24 hours after check-in and paid_out after 3 days; completion opens reviews only. Upcoming is a reporting category. Ledger transitions ship Phase 5, charts Phase 8.
- **OQ-33:** Enforce guest cancellation cutoff on server as well as UI. Withdraw requests via withdrawal; cancel unpaid holds before check-in and release nights without refund, with explicit legal transitions.
- **OQ-34:** Block listing deletion during requests, live holds and ongoing/upcoming confirmed stays; soft-delete listings with history. Preserve confirmed stays when unlisting/suspending, forbid new acquisition while suspended, and prevent host edits clearing suspension.
- **OQ-35:** Use compliant demo passwords Nile!Stay602 (guest), Cedar!Home602 (host), Atlas!Desk602 (admin). Seed invokes the same internal promotion operation as the CLI; no API grants admin.
- **OQ-36:** Vendor an attributed/licensed/versioned top-1000 password list. Compare local-part/list case-insensitively; require >=10 characters and <=72 UTF-8 bytes for bcrypt.
- **OQ-37:** JWTs identify the stable session family. Use one indexed session lookup per authenticated request, with no caching, and enforce user status. Group rotated records by device family; disconnect revoked sockets and reauthorize actions.
- **OQ-38:** Coordinate refresh using navigator.locks; fall back to per-tab single-flight where unavailable. Keep strict server reuse detection; check whether another tab already refreshed before rotating again.
- **OQ-39:** Use allowlist DTOs/projections even for lean reads, with toJSON defense in depth. Separate public/self profiles and test API/socket outputs for secrets and private location.
- **OQ-40:** Verified guests may onboard and manage their own drafts before first publish grants host. Operational dashboards require host; ownership remains a separate service check.
- **OQ-41, updated under PDF pp. 3, 6:** Check Origin/Referer on writes using ambient session cookies, including refresh. Public credential-entry requests and explicit Bearer authentication work without an Origin header. Browser socket cookie handshakes validate the origin. Signed webhooks verify the raw body.
- **OQ-42:** Google takeover of an unverified account revokes all sessions/tokens, removes its password and clears all 2FA setup. Google-only users set a first password via normal password-reset email. One recent-auth middleware protects 2FA changes, backup regeneration, Google link/unlink and deletion: signed in within 10 minutes, otherwise password/Google reauthentication. Refresh does not reset this time; established 2FA is enforced.
- **OQ-43:** Only verified users enable TOTP; pending secrets require confirmation. Challenges are single-use/rate-limited; backup codes are atomically consumed. Apply the common recent-auth rule to sensitive security changes.
- **OQ-44:** Derive the deterministic 150–400 m public offset from listing ID plus stable LOCATION_PRIVACY_SECRET. Exact location is for host/admin/currently confirmed guests only, not completed/cancelled guests.
- **OQ-45:** Keep the mailbox development/test-only, visibly labelled and sandbox its HTML while allowing explicit links. No production override.
- **OQ-46:** A conversation is the listing/guest relationship; query related bookings and show active/latest context. New messages may be unmasked with a confirmed/completed booking. Persist pre-confirmation text already masked; never expose originals in previews/email/sockets.
- **OQ-47:** Add booking_updated with status metadata and report_updated to notification types. Persist per-conversation email-throttle timestamps across restarts.
- **OQ-48:** Unique (listingId,date,visitorHash) view records hash an anonymous first-party cookie ID and expire after 3 days; aggregate into listingStatsDaily. No availability snapshots. Past calendar dates are read-only and past reservedNights remain history. Occupancy = booked nights / (nights in range - host-blocked nights).
- **OQ-49:** Response rate = requests answered within 24 hours / eligible requests; host cancellation rate = host-cancelled / confirmed reservations in trailing 365 days; ratings use published guest reviews. Use OQ-48 occupancy and show No data for zero denominators; test date boundaries.
- **OQ-50:** Hide suspended users listings from discovery, preserve existing bookings and prior listing status, and restore only prior eligibility. Audit successful admin mutations with actor, reason and before/after metadata.
- **OQ-51:** Reports require verified email, consistent with the role definition.
- **OQ-52:** Full zero-key operation means local development/test. Production needs persistent MongoDB and SMTP for signup/recovery. Cloudinary enables uploads; without it production uploads are explicitly disabled.
- **OQ-53:** Stripe requires the complete test-key trio; reject partial configuration. Add geocoding to runtime features; absent GEOCODER_USER_AGENT means manual pin fallback.
- **OQ-54:** prod:local is a separate launcher that starts a disposable replica set and supplies its URI/dummy secrets to a normal production server. Production never silently falls back to memory.
- **OQ-55:** Use resource-specific CSP for actual provider origins, necessary data:/blob: images, maps and previews. Zero keys does not mean offline; provider failures get usable states and manual location entry.
- **OQ-56:** Seed 45 Egyptian plus 8 Berlin listings, deterministic IDs/content and clock-relative dates, with legitimate supporting bookings/inventory for roughly 150 reviews and consistent ledger/conversation records.
- **OQ-57:** Approve matching-version @vitest/coverage-v8 for required coverage. Apply the direct-dependency allowlist and review the lockfile/transitive tree rather than requiring every transitive dependency to be listed.
- **OQ-58:** Include Postman in CI. A small route metadata registry drives mounting/API coverage checks, avoiding Express private internals. Isolate mutable test fixtures and control provider responses in automated tests; live smoke is separate.
- **OQ-59:** Empty-data audits use identity-only fixtures for roles. Test all applicable endpoint statuses including 202/204/402/429 and webhook failures; do not invent impossible status branches.
- **OQ-60:** Phase 11 requires deployment configuration/docs and local production proof. Track live deployment separately; verify only with supplied account access and a passing deployed smoke test.
- **OQ-61:** Phase 12 adds revocable opaque wishlist sharing and a read-only endpoint. Deletion uses common recent authentication plus configured 2FA; Google-only users reauthenticate with Google. Block deletion for active and upcoming stays.

## 15. Additional acceptance criteria

| ID | P | Acceptance criteria |
|---|---|---|
| AUTH-13 | P0 | One indexed session lookup/no cache; immediate access and socket revocation; Web Locks refresh with single-flight fallback. |
| AUTH-14 | P1 | One ten-minute recent-auth middleware for sensitive actions; reauthentication endpoint; Google takeover clears sessions/tokens/2FA and first password uses reset email. |
| BKG-10 | P0 | Idempotency-Key only for booking creation/payment initiation, stored on those records; other mutations use atomic current-status guards. |
| BKG-11 | P0 | Expired-hold cleanup without cron, attempt-scoped rollback, accepted-request expiry, self-booking rejection and check-in-capped deadlines. |
| PAY-6 | P1 | Event bookingId/amount/currency verification, Stripe create/refund idempotency keys, and atomic effects/processed-event commit. |
| PAY-7 | P2 | Payment reconciliation job with interruption/retry tests; excluded from P0/P1. |
| CAL-5 | P0 | Past dates are read-only and reservedNights history is retained; no availability-history snapshots. |
| MSG-5 | P2 | Typing indicator, distinct from required MSG-2 inbox. |
| SRCH-8 | P2 | Price histogram, distinct from required SRCH-4 filters. |
| UI-1 | P2 | Accessible dark mode with persisted preference. |
| SEC-1 | P0 | Shared validation, safe errors/logs, origin checks, allowlist responses and privacy regression tests in each owning phase. |
| REL-1 | P0 | Booking notifications/system messages commit atomically; best-effort socket/email delivery logs failures; reconnect/focus refetch. |
| QA-1 | P0 | Cumulative lint/test/E2E/Postman/build, coverage thresholds and seeded/identity-only route/axe audits. |
| DOC-1 | P0 | Current API/Postman/walkthrough each phase; final diagrams, resolved links and 30 examiner questions. |
| DEP-1 | P0 | Local production proof and deployment instructions/config; actual live deployment separately evidenced. |

## 16. Approved role experience upgrade — 2026-10-23

The user approved ROLE-1/2, HST-6–12, ADM-7–12 and Phase 2b between Phases 2 and 3. Phase 2b delivers role shells, the role matrix/gates, ADM-2 users, current ADM-9 sections, ADM-3 listing suspension/restoration, ADM-6 audit viewer, and ADM-7 fees/banner. Phase 8 retains booking-dependent ADM-1/4/5/10/11/12. Later phases extend role navigation and User 360 only when destinations/data are implemented. Recommendations recorded under PLANS Open questions are not authorized features.
