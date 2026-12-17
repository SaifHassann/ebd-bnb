# PLANS.md — ebd bn'b execution plan (living document)

> **How to use this file.** It is the memory of the build. A fresh thread must be able to resume from it alone.
> Work through the phases **in order**. A phase is done only when **every gate passes**, the docs are updated, this file is updated and the phase commit is made.
> Never start a phase while an earlier gate is red.
> At the end of each phase, update: *Phase status*, *Progress log*, *Decision log*, *Verification matrix*. Add *Open questions* and *Blockers* whenever they come up.

**Universal gates.** Every phase must also pass these, in addition to its own gates:
- `npm run lint`
- `npm test`
- E2E specs touched so far, including `e2e/roles.spec.js` (ROLE-2): exact nav for all five identities, every built restricted route, server authorization table, and current role experience matrix
- `npm run test:postman` (cumulative from Phase 0)
- `npm run build`
- Multi-phase rows stay partial until complete; no existing test/gate is weakened.
- the "Definition of done" in `AGENTS.md`

## Release candidate handoff — 25 November 2026

The owner set a ten-minute wrap-up deadline during Stage 3. The release candidate retains the required three-run gate and the `v1.0.0` tag is pending. The November 1 stability run in the historical Phase 10 section used different source. See [team actions](docs/FINALIZE.md) and [release changes](CHANGELOG.md).

The current candidate passed 953 backend tests, 38 frontend tests, 519 focused security tests and 401 Newman requests with 547 assertions. Ubuntu measured 95.89% backend line coverage and 96.15% for services. All 13 query-plan checks used indexes. The checker cloned the candidate and ran the PDF commands with only its two settings. The strict production start and the database check passed separately using a disposable database and a loopback Brevo HTTP provider. All six README journeys passed in real browsers. The role-aware visual audit covered all 61 registered React Router leaf routes through 76 named views and produced 1,140 current captures, with zero page errors, horizontal document overflows or undersized phone controls. A prior full run against the Phase 12 checkpoint exposed five failures with the same mobile calendar overflow. The candidate fixes that regression. Its complete three-run streak remains outstanding. The first repetition completed both unit suites and all 401 Newman requests. At the time limit, 45 of 78 browser cases had passed on this revision. The independent course checker passed. The full fresh route and two-theme axe sweeps for this revision remain part of the interrupted streak. All 31 main screenshots, all four phase capture sets, all 21 email previews, 16 supplemental states, and the before/after audit have been regenerated.

## Phase status

| # | Phase | Priority | Status | Commit |
|---|---|---|---|---|
| 0 | Foundation | P0 | ✅ | `chore(phase-0): monorepo foundation, platform plumbing and app shell` |
| 1 | Data layer, read-only listings API, seed, pricing | P0 | ✅ | `feat(phase-1): mongoose models, listings read API, deterministic seed, pricing engine` |
| 2 | Auth core + listing writes | P0 | ✅ | `feat(phase-2): authentication, email verification, password reset, protected listing CRUD` |
| 2b | Role shells and admin foundation | P0/P1 | ✅ | `feat(phase-2b): role shells and admin foundation` |
| — | Requested seed photography/catalogue review before Phase 3 | P0 | ✅ | `feat(seed): real property photography and realistic catalogue` |
| 3 | Guest browsing and search | P0/P1 | ✅ | `feat(phase-3): search, filters, map, listing detail and quotes` |
| 4 | Hosting: wizard, photos, calendar | P0/P1 | ✅ | `feat(phase-4): hosting wizard, photo pipeline, availability calendar` |
| 5 | Bookings, payments, cancellations | P0/P1 | ✅ | `feat(phase-5): bookings, holds, payments (simulated + Stripe), cancellations, receipts` |
| — | Requested UI design system and consistency pass | P0 | ✅ | `style(ui): design system and consistency pass` |
| 6 | Reviews, wishlists, profiles, account | P0/P1 | ✅ | `feat(phase-6): double-blind reviews, wishlists, profiles and account hub` |
| 7 | Messaging and notifications | P1 | ✅ | `feat(phase-7): real-time messaging, notification center, email notifications` |
| 8 | Host dashboard and admin console | P0/P1 | ✅ | `feat(phase-8): host today/earnings/insights, superhost, admin console with audit log` |
| 9 | Advanced auth | P1 | ✅ | `feat(phase-9): google sign-in, TOTP two-factor, session management` |
| 10 | Hardening and QA | P0 | ✅ | `test(phase-10): hardening, full E2E suite, accessibility and route audit` |
| 11 | Deployment and documentation | P0 | ✅ | `docs(phase-11): deployment config, architecture, walkthrough, API reference` |
| 12 | Privacy, security, reviews, sharing, messaging, pricing, appearance and reconciliation | P2 | ✅ | `feat(phase-12): complete marketplace privacy, sharing and pricing` |

---

## Role experience matrix

### Audit baseline — 2026-10-23, Phase 2 commit `b599326` (before code changes)

Logged in through the browser as visitor, a newly registered unverified guest, verified demo guest Nour, demo host Salma and demo admin Omar. Visited every currently mounted route, including an owned audit draft for the verified guest and a seeded listing for the host. The audit used a disposable zero-key development database; raw observations and screenshots were captured under `/tmp/ebd-role-audit-before.json` and `/tmp/ebd-role-before-*.png`. No application code was changed during this audit.

| Role | Exact primary/mobile navigation now | Avatar menu now | Role-specific view/action now |
|---|---|---|---|
| Visitor | Explore · Our story (dialog) | Log in · Sign up · Development mailbox | Catalogue and details; protected listing routes redirect to login |
| Unverified guest | Explore · Our story | Email · My listings · Log out · Development mailbox | Verification banner/resend countdown; listing routes show verification guard, API 403 |
| Verified guest | Explore · Our story | Email · Email verified · My listings · Log out · Development mailbox | Own draft list, create/edit/delete; no host role needed (OQ-40) |
| Host | Explore · Our story | Same as verified guest | Same draft UI, with six seeded listings; no hosting shell or mode switch |
| Admin | Explore · Our story | Same as verified guest/host; no Admin entry or badge | Empty own-listings view; can edit another owner's listing by known URL/API; `/admin` and `/admin/users` are marketplace 404s |

**Current route/view/action inventory (complete at audit time).** Public pages share the header, footer, Our story dialog, currency and mobile bar. Every role can use those views. Pagination is content navigation, not a role tab.

| Route(s) / view | Visitor | Unverified guest | Verified guest | Host | Admin | Existing actions |
|---|---|---|---|---|---|---|
| `/` | built | built | built | built | built | Text/category filtering, listing cards, pagination, error retry, empty state |
| `/rooms/:id` | built | built | built | built | built | Read-only photos/details/amenities/rules/public location/price; back to explore; not-found/retry |
| `/login`, `/signup` | built | built | built | built | built | Login, registration, live password strength, redirect-back, lockout countdown; no automatic redirect for signed-in visitors |
| `/forgot-password`, `/reset-password` | built | built | built | built | built | Request reset; consume single-use email token; invalid-link state; all-session revocation |
| `/verify-email` | built (token) | built (token) | built (token) | built (token) | built (token) | Explicit token confirmation/sign-in; invalid-link state; continue/My listings |
| `/dev/mail` | built, dev/test | built, dev/test | built, dev/test | built, dev/test | built, dev/test | Paginated mailbox, sandboxed HTML, explicit verification/reset links; API forbidden by 404 in production |
| `/hosting/listings` | forbidden, login redirect | forbidden, verification guard | built, own | built, own | built, own | Cards/status/price; create, edit, public preview of listed places, delete confirmation; pagination/empty/retry |
| `/hosting/listings/new` | forbidden | forbidden | built | built | built | Basics form: title, description, property/room type, nightly price; save private draft/cancel |
| `/hosting/listings/:id/edit/basics` | forbidden | forbidden | built, owner only | built, owner only | built, any owner | Partial update/save/cancel; ownership 403; deletion 409 for active bookings |
| `*` (all other routes) | built 404 | built 404 | built 404 | built 404 | built 404 | Return to Explore; all planned routes below are still unmounted |
| Header/avatar/banner dialogs | built, guest menu | built, resend | built, badge/logout | same as verified guest | same as verified guest | Modal close/Escape; About; email identity; logout; dev mailbox |
| `/api/health`, `/api/config`, public listing reads | built | built | built | built | built | Safe config/health/public DTOs; public results exclude inactive hosts |
| Auth API (AUTH-1–7) | built entrypoints; `/me` 401 | built self; writes requiring verification 403 | built self | built self | built self | Sessions/rotation/logout/verification/reset; role + ownership middleware |
| Admin API | planned, 404 now | planned, 404 now | planned, 404 now | planned, 404 now | planned, 404 now | No `/api/admin/*` router yet |

### Capability matrix (living; update every phase)

Legend: **built** = implemented and reachable; **planned (phase)** = approved but not built; **forbidden** = not permitted for that identity. "Own"/"participant" always requires service ownership checks. Admins can travel with their guest identity; administrator access is separate from host ownership. An unverified host/admin must also satisfy verification where the operation requires it. Development mailbox is a local tooling exception, not a privileged production console. Planned unverified history/inbox read permissions follow the auth-only routes in SPEC §5; booking creation, request withdrawal and message sending remain verified-only.

| Capability / complete planned route or action set | Visitor | Unverified guest | Verified guest | Host | Admin |
|---|---|---|---|---|---|
| Basic catalogue/detail (`/`, `/rooms/:id`, LST-1 reads); realistic names/prices/types, labelled amenities, singular counts and bundled reviewed property photographs | built | built | built | built | built |
| Phase 3 browsing (`/s`, SRCH-1–7, LST-7/9, CAL-2/3): dates/guests, filters, sorts, map, gallery, calendar, server quote, copy link, view counts; save/reviews/booking/contact are tracked in their separate rows | built | built | built | built | built |
| Photo attribution (`/photo-credits`, linked from the marketplace footer) | built | built | built | built | built |
| Signup/login/verify/reset (AUTH-1/2/5/6) | built | built | built | built | built |
| Self session/me/logout (AUTH-3/4/7/13 HTTP + sockets) | forbidden | built (2/5), immediate session-family revocation | built, same | built, same | built, same |
| Google, TOTP, devices/revoke, password/link changes, recent reauthentication (AUTH-8–11/14; `/account/login-security`, `/login/2fa`) | built (9), sign-in/challenge only | built (9), self; TOTP setup/enable forbidden until verified | built (9), self | built (9), self | built (9), self |
| New-device security email (AUTH-12) | forbidden | records initial device before verification | verified sign-in on a new device | same | same |
| Own draft CRUD (`/hosting/listings`, `/hosting/listings/new`, `/hosting/listings/:id/edit/basics`, LST-1/OQ-40) | forbidden | forbidden | built | built | built; owner override |
| Full wizard/edit steps, photos/reorder/cover/captions/delete, location/geocode, pricing/settings, completeness, publish/unlist/relist (LST-2–6/8; `/hosting/listings/:id/edit/:step`) | forbidden | forbidden | built (4), own onboarding; host/mode on direct publication or approval | built (4), own | built (4), audited override |
| Exact location/instructions (LST-7) | forbidden | forbidden | built (5), confirmed guest only; own drafts | built, own or confirmed guest | built, authorized override |
| Per-listing and multi-listing calendar, blocks/overrides (CAL-1/4/5; `/hosting/calendar`, `/hosting/listings/:id/calendar`) | forbidden | forbidden | forbidden until host | built (4–5), own; booked nights link to reservations | built, own multi-calendar and per-listing override; booking link opens authorized trip |
| Checkout, instant/request booking, holds/payment, withdraw (`/book/:listingId`, BKG-1–4, PAY-1–4/6) | forbidden | forbidden | built (5), as guest; self-booking forbidden | built (5), as guest; self-booking forbidden | built (5), as guest; self-booking forbidden |
| Trips/status/history/detail/receipt/guest cancellation/refund preview (`/trips`, `/trips/:id`, `/trips/:id/receipt`, BKG-5/7–11, CNL-1/2/4) | forbidden | built (5), participant reads/cancellation; private guidebook forbidden | built (5), participant; reviews built (6) | built (5), participant; reviews built (6) | built (5), participant or admin read; admin cancellation (8) |
| Payment history/refunds (`/account/payments`, PAY-5) | forbidden | built (5), self | built (5), self | built (5), self | built (5), self |
| Host reservations: request accept/decline, upcoming/current/completed/cancelled, host cancellation (`/hosting/reservations`, BKG-3/6, CNL-3) | forbidden | forbidden | forbidden until host | built (5), owner | forbidden without host role; admin booking tools (8) |
| Public profiles/reviews (`/users/:id`, listing review sections; ACC-2, REV-2/3) | built (6) | built (6) | built (6) | built (6) | built (6) |
| Submit guest/host reviews, host public response (`REV-1/4`, `/hosting/reviews`, HST-5) | forbidden | forbidden | built (6), eligible guest | built (6), eligible host/guest | built (6), eligible participant |
| Wishlist save/create/list/rename/remove/delete/map (`/wishlists`, `/wishlists/:id`, WSH-1/2) | forbidden | built (6), own | built (6), own | built (6), own | built (6), own |
| Wishlist read-only share/revoke (WSH-3) | built (12), read shared link | built (12), own | built (12), own | built (12), own | built (12), own |
| Account hub/personal info/avatar/security baseline/privacy (`/account`, `/account/personal-info`, `/account/privacy`, `/account/login-security`, ACC-1/3) | forbidden | built (6), self | built (6), self | built (6), self | built (6), self |
| Data export/account deletion (ACC-4) | forbidden | built (12), own data and credential-confirmed deletion | built (12), same | built (12), same | built (12), same |
| Contact host/conversations/inbox/read receipts (`/inbox`, `/inbox/:conversationId`, MSG-1–4) | forbidden | built (7), participant reads/seen; sending forbidden | built (7), verified inquiries/sends, stay panel | built (7), same thread, actual host guest-profile/reservation panel; both shells | built (7), participant only; no conversation override; moderation (8) |
| Notifications/bell/read/email/preferences (`/notifications`, `/account/notifications`, NTF-1/2) | forbidden | built (7/10), own bell/list/read/preferences; foreign IDs rejected atomically | built (7/10), own-only durable updates, offline message throttle, category preferences and mandatory security email | built (7/10), same plus listing workflow notifications | built (7/10), same self boundaries; no ownership override |
| Report/support submission (PLT-5, CNL-4, REV-4, MSG-4) | forbidden | forbidden | built (5–6), listing/profile/published-review and participant message/booking targets | built (5), authorized targets | built (5), authorized targets; handling (8) |
| Host Today (`/hosting`, HST-1), actionable check-ins/out, requests/countdowns, replies, review tasks, upcoming/current stays | forbidden | forbidden | forbidden until host | built (8) | forbidden without host role |
| Host earnings/chart/ledger (`/hosting/earnings`, HST-2) | forbidden | forbidden | forbidden until host | built (8), own | forbidden without host role |
| Host insights/occupancy/conversion/rating (`/hosting/insights`, HST-3), Superhost progress (HST-4) | forbidden | forbidden | forbidden until host | built (8), own | forbidden without host role; public badges visible |
| Admin KPIs (`/admin`, ADM-1) | forbidden | forbidden | forbidden | forbidden | built (8) |
| Admin user search/filter/detail/status/session revocation (`/admin/users`, `/admin/users/:id`, ADM-2) | forbidden | forbidden | forbidden | forbidden | built (2b) |
| Admin listing search/filter/suspend/restore (`/admin/listings`, ADM-3) | forbidden | forbidden | forbidden | forbidden | built (2b/5/7), suspension/restore/email, durable in-app notifications and preserved booking flags |
| Admin booking search/detail/full cancellation (`/admin/bookings`, ADM-4) | forbidden | forbidden | forbidden | forbidden | built (8) |
| Admin report queue/detail/resolve/dismiss (`/admin/reports`, ADM-5) | forbidden | forbidden | forbidden | forbidden | built (8) |
| Admin audit viewer/filter (`/admin/audit`, ADM-6) | forbidden | forbidden | forbidden | forbidden | built (2b) |
| Dev mailbox (`/dev/mail`, PLT-2); health/config (PLT-1) | built, local only for mail | built, same | built, same | built, same | built, same |
| Price histogram and appearance (SRCH-8/UI-1) | public filters and device preference | same | same | same | same |
| Review reminders (REV-5) | forbidden | no eligible stay | eligible participant | eligible guest or host | own stays only |
| Typing (MSG-5) | forbidden | read-only conversation | verified participant | verified participant | participant only |
| Payment reconciliation (PAY-7) | forbidden | forbidden | views own updated booking | views own updated booking | manual provider check with recent authentication and reason |
| Distinct shells / remembered mode (ROLE-1) | built (2b), traveling | built (2b), traveling | built (2b), traveling + draft hosting | built (2b), hosting/traveling | built (2b), admin console + traveling/drafts |
| Exact role navigation + route/API boundaries (ROLE-2) | built (2b), universal gate | built (2b), same | built (2b), same | built (2b), same | built (2b), same |
| Quality score/checklist (HST-6), owner iCal export/token rotation (HST-10) | forbidden | forbidden | built (4), own onboarding | built (4), own | built (4), authorized override |
| Secret iCal feed read (HST-10; no guest identity/private location) | built (4), valid token only | built (4), valid token only | built (4), valid token only | built (4), valid token only | built (4), valid token only |
| Request review/message before decision (HST-7) | forbidden | forbidden | forbidden until host | built (5), guest profile, published host reviews/empty state, scoped masked conversation | forbidden without host ownership; admin context (8) |
| Guidebook Wi-Fi/manual/recommendations (HST-9; `/hosting/listings/:id/guidebook`) | forbidden | forbidden | built (5), confirmed guest/own listing only | built (5), own or confirmed guest | built (5), authorized override |
| Quick replies and scheduled messages (HST-8) | forbidden | forbidden | forbidden until host | built (7), own templates, actual preview, eligible confirmed schedules, upcoming cancellation/history | forbidden without host role |
| Earnings CSV/filter and simulated payout preferences (`/hosting/payouts`, HST-11) | forbidden | forbidden | forbidden until host | built (8), own | forbidden without host role |
| Early-bird/last-minute promotions (HST-12) | built (12), prices visible | built (12), prices visible | built (12), guest quote/own draft | built (12), owner rules | built (12), authorized override |
| Platform fees/banner (`/admin/settings`, ADM-7); announcement on built shells | built effective config/banner (2b) | same | same | same | built (2b/4), edit and approval toggle |
| Listing approval queue/decision (ADM-8) | forbidden | forbidden | built (4), submit own draft | built (4), submit own | built (4/7), approve/reject with durable host notification and email |
| User 360/profile/roles/sessions/force sign-out/notes/reset (`/admin/users/:id`, ADM-9) | forbidden | forbidden | forbidden | forbidden | built (2b/5/8/9), guest/host bookings, payments/refunds, reports filed/against, notes, safe devices/Google/2FA status; recent-auth reasoned 2FA reset revokes all sessions and emails/audits |
| Goodwill partial refund/ledger/audit (ADM-10) | forbidden | forbidden | forbidden | forbidden | built (8) |
| Analytics/CSV bookings/GMV/cities/cancellations/conversion (ADM-11) | forbidden | forbidden | forbidden | forbidden | built (8) |
| Report moderation hide review/message/suspend listing/user and undo (ADM-12) | forbidden | forbidden | forbidden | forbidden | built (8) |

**Phase 10 validation of the current matrix:** each of the five identities passes all 75 route/view cases in both datasets and both widths (300 cells per identity), repeated in all three complete consecutive suite runs. Private notification ID batches now fail atomically with 404 for any absent/foreign ID, without an admin ownership bypass. The table-driven security suite additionally verifies owner/participant boundaries and unchanged records; deliberately public listing/profile/published-review reads retain their documented scope. The [full route evidence](docs/qa/route-audit.md) distinguishes correct guards and absent-record states from unexpected failures. The following gap list records the historical Phase 2 baseline; Phases 2b–9 resolved those gaps, while P2 capabilities remain explicitly planned above.

**Role gaps flagged by the audit.** G1: verified guest/host/admin have identical shell/nav; SPEC §6/HST-1 intends traveling/hosting switching. G2: admin has neither an Admin menu item nor badge/sidebar/admin routes despite ADM-1–6. G3: draft list/editor inherit guest footer/mobile tabs rather than a focused host workspace; operational host destinations must appear only as their phases ship. G4: unverified users see the same My listings entry as verified users although their API/UI access is forbidden. G5: admin ownership override exists only through known private URLs; no moderation discovery or audit trail exists yet. G6: signed-in role differentiation is presently just identity/verification plus different own-listing data; future Trips/Wishlists/Inbox/Profile, host operations and admin controls are all absent. Shared public browsing, auth entrypoints and local mailbox are intentional similarities, not gaps. No placeholder links should be added to disguise unbuilt features.


### Recorded experience — Phase 2b

| Identity / mode | Exact role navigation | Reachable utilities and controls |
|---|---|---|
| Visitor, traveling | Explore · Profile (account menu) | Log in, Sign up, About; development mailbox only in local fallback mode |
| Unverified guest, traveling | Explore · Profile | Identity, verification banner/resend, logout; no hosting or admin link; direct hosting redirects to `/verify-required` |
| Verified guest, traveling | Explore · Profile | Verified identity, My listings, Switch to hosting, logout; owns drafts without host role |
| Verified guest or host, hosting | Listings | My listings list/create/edit/delete; pricing preview; Switch to traveling; own account menu |
| Host, traveling | Explore · Profile | Same guest tools plus remembered hosting switch; host operations join nav in their approved phases |
| Admin, console | Users · Listings · Audit log · Settings | Admin badge; profile/role inspection; sessions, notes, reset email; user/listing moderation; settings; avatar menu and Switch to traveling |
| Admin, traveling/hosting | Exact traveling/hosting nav above | Admin console entry in the avatar menu; ownership override remains audited |

New current routes are `/hosting` → listings, `/admin` → users, `/admin/users`, `/admin/users/:id`, `/admin/listings`, `/admin/audit`, `/admin/settings`, `/verify-required` and `/access-denied`. Existing public/auth/mail/draft routes from the baseline remain built; the draft list/editor now live inside HostLayout. User 360 includes only currently implemented profile/roles, sessions, listings and notes. Settings has fees/tax/banner; approval controls are not present. The draft editor has date inputs and an effective-fee preview (guest total, host net, line items) with empty/invalid-date states. Admin lists have pagination, filters, loading, empty and retry states; mutations have confirmation/reason, pending/error/success feedback.

G1–G5 are resolved for the approved Phase 2b scope: independent shells, admin entry/badge/routes, focused hosting workspace, verified-only hosting entry and discoverable audited moderation. G6 now has real role distinctions; future traveling/hosting operations remain explicitly planned in the matrix, not placeholder navigation. ROLE-1/2 remain ongoing universal obligations as later phases add destinations.

**2026-10-24 continuation:** all five roles retain these routes, menus and permissions; the full seven-role E2E suite passed with bundled seed photography. Public catalogue cards/detail use responsive local photos and a footer attribution link for every identity. Phase 3 now adds `/s`, URL filters, maps, full galleries, public calendars and quotes for all five identities; role navigation remains unchanged and no future destinations are linked. The role suite checks Berlin search and destinations for every identity.

**2026-10-25 Phase 4 experience:** verified guests enter a private draft with all nine working steps and autosave from the first step. Quality recommendations link to those steps and preserve edits before navigation. The review step provides preview, a complete publication checklist and owner iCal generation. Direct publication adopts the returned self-user immediately; first approved publication persists host and hosting mode. My listings includes photos, status, completeness, quality/actions, price and review feedback. Hosts and admins see **Listings / Calendar** in Hosting navigation; verified guests without host retain **Listings** only. `/hosting/calendar` and per-listing calendar management require host/admin plus ownership; admins may override a known listing. Admin navigation is **Users / Listings / Review queue / Audit log / Settings**. Queue decisions require a reason; Settings exposes the approval toggle. Calendar pages show date prices/blocks/booked first names and preserve past history. Reservation links and notifications remain in their owning later phases.

### Current experience — Phase 5

| Identity / mode | Exact primary/mobile navigation | Actions and boundaries |
|---|---|---|
| Visitor, traveling | Explore · Profile | Public catalogue and quotes; Reserve/Request redirects through sign-in and returns to checkout |
| Unverified guest, traveling | Explore · Trips · Profile | Own trips/payment history/notifications; checkout and hosting redirect to verification; private guidebook and message sending forbidden |
| Verified guest, traveling | Explore · Trips · Profile | Instant/request checkout, TEST MODE payment, trip/receipt, withdrawal, cancellation preview, support and scoped conversation; My listings opens onboarding |
| Verified guest, draft hosting | Listings | Own wizard, photos, guidebook and publication; operational host routes forbidden until host role |
| Host, hosting | Listings · Reservations · Calendar | Pending request review/profile/host reviews/message/accept/decline; guest-count/date details, deadlines, cancellation warning, guidebook and calendar reservation links |
| Host, traveling | Explore · Trips · Profile | Guest booking and history with remembered hosting switch; self-booking rejected |
| Admin, console | Users · Listings · Review queue · Audit log · Settings | Existing moderation plus User 360 guest/host bookings, authorized trip/receipt links and immediate socket revocation |
| Admin, hosting | Listings · Calendar | Own multi-calendar and authorized private editor/calendar/guidebook overrides; host reservations forbidden without host role and ownership |

The account menu contains **Payments & receipts · Notifications**, then **My listings** for verified users and **Admin console** for verified admins; logout and local Development mailbox remain. Visitor entries remain Log in · Sign up · Development mailbox. All signed-in shells show the notification bell. Guest/host messaging remains scoped to a real booking relationship; the full inbox and review-writing journeys retain Phase 7/6 ownership. Every new protected page/API joins `roles.spec.js` and the metadata authorization table.

Direct or approved first publication still grants the host role and persists hosting mode. No unbuilt destination is exposed as a navigation placeholder.

**2026-10-26 UI contract:** the exact destinations above now use the same top-bar slots (brand, primary, utilities) and the same bottom tabs below 1024 px in all three modes. Utilities retain mode switch → notifications → inbox → avatar order; the unbuilt inbox slot remains hidden. The role boundaries and saved-mode behavior are unchanged.

---

### Current experience — Phase 6

| Identity / mode | Exact primary/mobile navigation | Actions and boundaries |
|---|---|---|
| Visitor, traveling | Explore · Profile (account menu) | Public profiles/listing reviews; hearts open login prompt; wishlist/account/review-writing routes require login |
| Unverified guest, traveling | Explore · Wishlists · Trips · Profile (account hub) | Own wishlists, personal info/avatar/security/privacy, payments and notifications; review writing/reporting and hosting require verification |
| Verified guest, traveling | Explore · Wishlists · Trips · Profile | Same account tools; completed participant stays can be reviewed within the window; published reviews/profile reporting |
| Verified guest, draft hosting | Listings | Existing verified-owner onboarding; operational review workspace requires host role |
| Host, hosting | Listings · Reservations · Calendar · Reviews | Received reviews/responses, To write and Your reviews; only own stays and submissions |
| Host/admin, traveling | Explore · Wishlists · Trips · Profile | Own account/wishlists and eligible guest reviews; no private wishlist or author override |
| Admin, console | Users · Listings · Review queue · Audit log · Settings | Existing audited administration; hosting reviews and host responses require host role and ownership |
| Admin without host role, hosting | Listings · Calendar | Existing draft onboarding/calendar override; reservations/reviews forbidden |

The signed-in avatar menu begins with **Account**, **Public profile**, **Payments & receipts**, **Notifications**, followed by existing verified-only My listings, admin-only Admin console, and local Development mailbox. Profile tabs open `/account`; the visitor Profile tab retains the account menu. New routes join `e2e/ui-routes.js`: account/personal/security/privacy, public profile, wishlist grid/detail, guest review form and hosting received/pending/written/form. The 57-route crawl covers five identities (285 mobile cases); role tests add explicit private-wishlist and review-participant boundaries, including admin rejection. The metadata-driven API table automatically includes both new host-only routes.

### Current experience — Phase 7 (complete)

| Identity / mode | Exact primary/mobile navigation | Messaging and notification boundaries |
|---|---|---|
| Visitor, traveling | Explore · Profile | Contact host redirects to login; all inbox/notification reads require authentication |
| Unverified guest, traveling | Explore · Wishlists · Trips · Inbox · Profile | Own inbox/read receipts and notification preferences; sending and hosting forbidden until verification |
| Verified guest, traveling | Explore · Wishlists · Trips · Inbox · Profile | Contact host, participant-only messages, related stay panel, seen receipts, reporting and email preferences |
| Verified guest, draft hosting | Listings · Inbox | Shared participant inbox; host templates/schedules remain forbidden without host role |
| Host, hosting | Listings · Reservations · Calendar · Inbox · Reviews | Guest profile/reservation actions for owned relationships; quick replies, substituted previews, scheduled-message cancellation/history |
| Host, traveling | Explore · Wishlists · Trips · Inbox · Profile | Same conversations; side panel follows the actual conversation role, not shell mode |
| Admin, console | Users · Listings · Review queue · Audit log · Settings | Utility Inbox for personal conversations only; no private-conversation override |
| Admin without host role, hosting | Listings · Calendar · Inbox | Shared personal inbox; host tools remain forbidden |

All signed-in shells expose utilities in mode switch → bell → inbox → avatar order (mode switch requires verification). The bell displays notification count, Inbox displays message count, and PageHeader prefixes the combined total. Counts refetch across authenticated user-room events, reconnect/focus and BroadcastChannel changes. The same InboxPage and MessageThread serve both shells and existing booking dialogs. Eight route/tab entries extend the crawl to 65 × five identities (325 cases); role/API tests include own preferences, conversation boundaries and all nine host messaging routes.

### Current experience — Phase 8

| Identity / mode | Exact primary/mobile navigation | Actions and boundaries |
|---|---|---|
| Visitor, traveling | Explore · Profile | Public Superhost badges and listing/profile/review context; reporting requires a verified account |
| Unverified guest, traveling | Explore · Wishlists · Trips · Inbox · Profile | Own existing account/history/inbox; all host operations and admin destinations forbidden |
| Verified guest, traveling | Explore · Wishlists · Trips · Inbox · Profile | Existing guest journeys and four report menus; report decisions arrive in own notifications |
| Verified guest, draft hosting | Listings · Inbox | Owner onboarding remains reachable; Today, reporting, payouts and other host operations require the host role |
| Host, hosting | Today · Listings · Reservations · Calendar · Inbox · Reviews · Earnings · Insights | Today is the default landing with request countdowns and direct arrival/departure/reply/review actions; earnings CSV/listing filters, simulated payout preferences, insights and calculated Superhost progress are owner-only |
| Host/admin, traveling | Explore · Wishlists · Trips · Inbox · Profile | Existing participant privacy and self-booking rules; published badges use computed host metrics |
| Admin, console | Dashboard · Users · Listings · Review queue · Bookings · Reports · Analytics · Audit log · Settings | Dashboard is the default landing; User 360 includes bookings, payment/refund history and reports; full cancellation, capped goodwill refunds, reversible moderation and decisions require reasons and audit entries |
| Admin without host role, hosting | Listings · Calendar · Inbox | Existing onboarding/calendar override; no access to host financial reports, payouts, Today or Insights |

The existing utilities and account menu remain in place. Seven role journeys verify the exact navigation and restricted routes. Nine new destinations extend the route crawl to 74 routes × five identities (370 mobile cases). The discovered-route API authorization table covers every added admin endpoint and all host reporting endpoints. Payout preferences store only documented simulated choices, never bank details.

## Phase 0 — Foundation
**Goal:** a monorepo where `npm run dev`, `npm test`, `npm run build` and `npm start` all work, with an app shell and the platform plumbing in place.
**SPEC:** PLT-1, PLT-4 (boot part), §6 shell + tokens, §7 env validation.

**Steps**
- **Repo and tooling**
  - Initialize Git and commit approved docs before application implementation.
  - Postman health/config collection, environments and fresh-memory-server runner.
  - Working smoke/screenshots for current routes; CI also runs Postman.
  - Root `package.json` with workspaces `server`, `client`, `shared` and working Phase 0 commands; seed/make-admin arrive in Phase 1, without stubs.
  - `.gitignore`, `.env.example` (all §7 vars, commented), ESLint flat config, Prettier.
  - Vitest configs for `server` and `client`, `playwright.config.js` with a `webServer` that boots dev mode on a fresh memory DB.
  - GitHub Actions `ci.yml`.
- **`shared/`:** package skeleton exporting enums (statuses, policies, property and room types, amenities grouped, categories) and the zod schema helpers.
- **Server**
  - `app.js` / `server.js` split.
  - `config/env.js` (zod; dev auto-generates missing secrets with a warning; production fails fast).
  - `utils/clock.js`.
  - `AppError` + `errorHandler` + `notFound`.
  - `validate()`, `originCheck`, helmet with the CSP from §9, pino-http with request id.
  - Graceful shutdown.
  - Memory replica set when `MONGODB_URI` is unset (dev/test only), with a loud warning. Auto-seeding/demo-account banner completes in Phase 1; do not claim seed data in Phase 0.
  - `GET /api/health`, `GET /api/config`.
  - Production static serving of `frontend/dist` + SPA fallback (`/{*splat}`).
- **Client**
  - Vite with `/api` and `/socket.io` proxy.
  - Tailwind 4 `@theme` tokens (§6) and Plus Jakarta Sans.
  - Router structure with route-level lazy loading. Hosting/admin routes get registered in the phase that builds them, never as placeholders.
  - `ConfigContext` (loads `/api/config`).
  - `services/apiClient.js` (JSON, error normalisation; refresh logic comes in Phase 2).
  - Layout: top nav, mobile tab bar, footer.
  - UI primitives: Button, IconButton, Input, Dialog, Skeleton, EmptyState, ErrorState, Toast.
  - 404 page.
- **Docs:** `README.md` skeleton; `docs/*.md` created with headings; `WALKTHROUGH.md` sections L1.7, L1.8, L2.6, L2.7, L2.8, L3.2, L3.5 drafted against the real files.

**Gates (done when)**
- `npm install` from clean succeeds. `npm run dev` → `GET http://localhost:5173/api/health` returns 200 with `db: "up"` (through the proxy).
- `npm test` green: health, config, env-validation and clock tests; a Button/Dialog test (focus trap and Esc).
- `npm run build` then `npm run prod:local` (production mode against a throwaway memory DB with dummy secrets) serves the shell and `/api/health` from a single port.
- A Playwright smoke spec loads `/`, sees the wordmark, and gets the 404 page on `/nope`; check mobile layout, keyboard dialog focus, config loading/error/retry.
- Postman health/config passes; production-local smoke passes.
- Integration rejects missing/bad mutation origins, preserves JSON API 404s, verifies redacted logs and production config failures without secret leakage.
- **Commit:** `chore(phase-0): monorepo foundation, platform plumbing and app shell`

### Phase 0 verification — 2026-10-22

| Gate | Result | Evidence |
|---|---|---|
| Install / clean lockfile install | PASS | `npm install --no-fund` (DNS retry succeeded); `npm ci --no-fund` from a clean dependency tree |
| Lint / format | PASS, 0 errors | `npm run lint`; `npm run format:check` |
| Unit/integration/component tests | PASS, 51/51 | `npm test`: 43 server + 8 client, 8 test files |
| Chromium E2E | PASS, 4/4 | `npm run test:e2e`; native dialog focus/Escape, 404, mobile, config recovery, axe |
| Accessibility | PASS, 0 serious/critical | Home and dialog axe checks; decorative-caption contrast fixed without changing assertions |
| Postman | PASS, 10/10 assertions | `npm run test:postman`, 4 requests, 0 failures |
| Build | PASS | `npm run build`, lazy route chunks in `frontend/dist` |
| Zero-key development | PASS | `npm run dev`; `http://localhost:5173/api/health` returned 200 with db up through Vite |
| Production-local | PASS | `npm run prod:local`; `npm run smoke -- --url http://localhost:3000`, health/config 2/2; `/nope` serves SPA shell |
| Coverage | PASS | `npm run test:coverage`: server lines 88.17%, services 100%; startup included, 43 tests |
| Screenshots | PASS, 3/3 | `npm run screenshots`; desktop/mobile/404 images in `docs/screenshots`, visually inspected |
| Supply chain | PASS for production | `npm audit --omit=dev`: 0 vulnerabilities; development-tree advisories recorded below for Phase 10 review |
| Documentation | PASS for current phase | README/docs relative links resolve; all 61 decisions preserved; API/Postman match mounted platform routes |

No active blocker. Startup lifecycle and malformed-database-credential logging have regression tests. No application features from Phase 1 were started; PLT-4 remains partial until seed/credentials are implemented. The phase commit is identified by its unique subject above because a commit cannot embed its own hash; the handoff reports its actual hash.

## Phase 1 — Data layer, read-only listings API, seed, pricing
**Goal:** realistic data in MongoDB and the Lab 3/4 read contract on Mongoose.
**SPEC:** LST-1 (reads), §3.1, §3.2 (indexes only), §4 (users, listings, priceOverrides, reservedNights), §8 (users + listings + photos), PLT-4 (auto-seed).

**Steps**
- **Models:** User (minimal + `toJSON` transform), Listing, PriceOverride, ReservedNight, with every index from §4.
- **Shared code:** `shared/src/pricing.js` (§3.1) and `utils/dates.js` (night ranges, Fri/Sat detection, timezone-aware helpers), both with table-driven unit tests.
- **Listing reads:** listing service + controller + routes for `GET /api/listings` (basic `q`, `category`, pagination) and `GET /api/listings/:id` (`400 INVALID_ID` vs `404`).
- **Seed:** 45 Egyptian + 8 Berlin listings including lab titles, compliant demo credentials, clock-relative dates; seed/auto-seed and make-admin share the promotion service.
- **Postman:** extend the Phase 0 collection with Listings tests; retain health/config.
- **Walkthrough:** L1.1, L2.1, L2.2, L2.4, L2.5, L3.6, L3.7, Lab 3/4, and "Lab → project evolution".

**Gates**
- Pricing tests cover: weekend nights, overrides, the 7- and 28-night thresholds, zero fees and rounding to integer cents.
- Integration: list (pagination shape `{data,page,limit,total}`), one (200), malformed id (400), missing (404); private fields (`location`, `checkInInstructions`) are absent from public responses.
- Seed test asserts ≥ 45 listings, 3 demo accounts, and that the lab listings exist by title.
- newman Listings folder is green.
- **Commit:** `feat(phase-1): mongoose models, listings read API, deterministic seed, pricing engine`

### Phase 1 verification — 2026-10-22

| Gate | Result | Evidence |
|---|---|---|
| Previous phase baseline | PASS | Before implementation: lint/build, 51 unit/integration/client tests, 4 E2E, 10 Postman assertions |
| Lint / formatting | PASS | `npm run lint`; `npm run format:check`; `git diff --check` |
| Unit/integration/component tests | PASS, 114/114 | `npm test`: 106 server + 8 client; client rerun after final UI refinement |
| Pricing / dates | PASS | `pricing.test.js`: Fri/Sat, overrides, 7/28 nights, zero fees and rounding; `dates.test.js`: leap dates, night boundaries, Berlin/Cairo DST |
| Data / listing API | PASS | `listings.test.js`: 53 listings (45 Egypt/8 Berlin), 45 users, demo host six/lab titles, bcrypt credentials, deterministic fixtures, privacy, indexes, filtered/paginated reads, 400/404, CLI and empty DB |
| Chromium E2E | PASS, 8/8 | `npm run test:e2e`: foundation + catalogue/filter/page/detail, loading/error/retry/empty/mobile and explicit photo-failure fallback |
| Accessibility | PASS | Home/dialog/detail axe: no serious or critical violations |
| Postman | PASS, 30/30 assertions | 13 requests across cumulative Platform and Listings folders |
| Build | PASS | `npm run build`; lazy home/detail/404 chunks |
| Coverage | PASS | `npm run test:coverage`: 91.60% server lines; 100% service lines |
| Zero-key startup | PASS | Test/E2E/Postman servers auto-seed disposable replicas before readiness; demo account banner printed |
| Production-local | PASS | `npm run prod:local`; `npm run smoke -- --url http://localhost:3000`: health/config/listings 3/3; production screenshots exercise SPA/detail/404 |
| Screenshots | PASS, 4/4 | `npm run screenshots`; home desktop/mobile, listing desktop and 404, photos awaited and visually checked |
| Production dependencies | PASS | `npm audit --omit=dev`: 0 vulnerabilities; pre-existing development advisories remain assigned to Phase 10 |
| Documentation | PASS | API/Postman/walkthrough/README/current architecture and provider/deployment notes updated; relative documentation links resolve |

No active blocker or new open question. LST-1 and cross-phase criteria remain partial where writes, full browsing, authenticated location access or later audits are pending. Phase 2 is next; it was not started. The local phase commit is identified by its unique subject, with its actual hash in the handoff report.

## Phase 2 — Auth core + listing writes
**Goal:** secure accounts end to end, and the full Lab 4 CRUD behind auth.
**SPEC:** AUTH-1…7, LST-1 (writes), PLT-2, email adapter (§7).

**Steps**
- **Server auth**
  - Sessions + authTokens models.
  - Auth service: register, login, lockout, refresh rotation + reuse detection, logout, me, verification, reset.
  - Middleware: `auth`, `requireVerified`, `requireRole`.
  - Rate limiters.
  - Email adapter: SMTP + dev mailbox, plus a base HTML email template.
  - `/api/dev/mail`.
- **Listing writes:** CRUD with ownership/allowlists, full booking schema and fixture-backed active-booking deletion guards.
- **Draft UI:** usable own-draft list/create/edit/delete for verified guests, expanded in Phase 4.
- **Client**
  - `AuthContext`, single-flight refresh plus Web Locks cross-tab coordination; one indexed session lookup per request, no cache.
  - Pages: signup (strength meter), login, verify-email, forgot/reset.
  - Unverified banner with resend + cooldown.
  - Guards (`RequireAuth`, `RequireVerified`, `RequireRole`) with redirect-back.
  - Avatar menu, `/dev/mail` page.
- **Postman** Auth folder (cookie jar). **Walkthrough:** L3.4 (headers and cookies) + primers on JWT, cookies and bcrypt.

**Gates**
- Integration covers every AUTH-1…7 criterion, including: identical status/body/`Set-Cookie` for a new vs an existing email at registration; lockout after 5 failures; reuse of a rotated refresh token revokes the family; verification and reset tokens are single-use and expire (clock time travel); reset revokes all sessions.
- Listing writes: 201/400/401/403/404/409 cases, and mass-assignment attempts (`hostId`, `status`, `ratingSummary`) are ignored.
- Client tests: refresh single-flight (3 concurrent 401s → 1 refresh call).
- Revoked access tokens fail immediately; cross-tab refresh avoids false reuse; lean responses leak no private fields.
- **E2E J1, J8** and draft CRUD green.
- **Commit:** `feat(phase-2): authentication, email verification, password reset, protected listing CRUD`

### Phase 2 verification — 2026-10-22

| Gate | Result | Evidence |
|---|---|---|
| Previous phase baseline | PASS | Lint/build, 114 tests, 8 E2E and 30 Postman assertions before any change |
| Node housekeeping | COMMITTED | `cdd6c31 chore: align Node engine floor`; only AGENTS runtime line changed |
| Lint / formatting / build | PASS | `npm run lint`, `npm run format:check`, `npm run build`, `git diff --check` |
| Auth integration | PASS, 23/23 | `backend/test/integration/auth.test.js` |
| Listing writes / booking guards | PASS, 17/17 | Original and expanded nested snapshot assertions pass; listing coordinates remain editable |
| Cumulative server tests | PASS, 146/146 | Final isolated `npm test` run after the authorized nested snapshot repair |
| Client tests | PASS, 15/15 | `npm run test -w frontend`; single-flight/Web Locks and guards |
| Cumulative Chromium E2E | PASS, 13/13 | Foundation, listing reads, J1, J8, independent draft CRUD, unverified flows and axe |
| Postman | PASS, 77/77 assertions | 47 cumulative requests, real cookie jar |
| Production-local | PASS | Health/config/listings smoke 3/3; production login Secure/HttpOnly cookies; mailbox 404; SPA auth/draft routes 200 |
| Production dependencies | PASS | `npm audit --omit=dev`: zero vulnerabilities |
| Docs / visuals | PASS | Relative links and all 19 mounted API routes checked; desktop/mobile draft and mobile signup screenshots inspected |
| Coverage | PASS | Final isolated `npm run test:coverage`: 95.10% server lines / 98.73% service lines; 146/146 server tests |

No active blocker or new open question. AUTH-1–7, LST-1 and PLT-2 are verified; AUTH-13 and other multi-phase criteria remain partial until their later dependencies ship. Phase 3 is next and was not started. The local phase commit is identified by its unique subject above; its actual hash is in the handoff report.

## Phase 2b — Role shells and admin foundation
**Goal:** traveling, hosting and administration have distinct working experiences that grow every phase.
**SPEC:** ROLE-1/2, ADM-2, ADM-3 foundation, ADM-6, ADM-7 fees/banner, ADM-9 current data; OQ-40 onboarding.

**Steps**
- Audit all five roles before code; preserve the baseline above and maintain the living role matrix.
- Traveling shell: existing Explore and profile/account-menu action; retain working About access. HostLayout wraps existing draft list/editor, with Listings and Switch to traveling. Save mode per user. Verified guests can onboard/manage drafts; operational host pages remain host-only.
- AdminLayout: admin-only avatar entry, badge, sidebar and dense tables; Users, Listings, Audit log, Settings; `/admin` redirects to Users until Phase 8 KPIs exist. No marketplace chrome.
- Users: search/filter/pagination, suspend/reactivate with reason, self/other-admin suspension protection, immediate all-session revocation on suspension. User 360: safe profile/roles, active sessions and force sign-out, owned listings, private notes, send reset email; postpone bookings/reports sections until Phases 5/8.
- Listings: search/filter/pagination and reasoned suspend/restore. Preserve prior status, independent host suspension and existing snapshots; public reads hide changes immediately. Send host email now; booking flags/in-app notifications expand later.
- Audit log: append audited before/after metadata in the same transaction as every admin mutation, excluding credentials. Search/filter/paginated viewer.
- Platform settings: MongoDB singleton with env defaults, validated guest/host/tax bps and announcement. Effective config drives the draft pricing preview via shared pricing; no approval toggle until Phase 4.
- Add strict shared schemas, endpoint metadata, server role table, `e2e/roles.spec.js`, Postman, API/walkthrough/architecture/README and screenshots.

**Gates**
- Universal gates, run database-heavy commands sequentially; ≥80% backend/≥90% services line coverage.
- Exact traveling/hosting/admin nav for visitor, unverified guest, verified guest (including drafts), host, admin; all built restricted routes reject wrong identities through client redirects and server 401/403; mode persists per user without affecting others.
- Metadata-driven table covers every admin and host-only API; draft onboarding remains allowed to verified guests, with ownership enforced. No role grants or private note/token leaks.
- Every successful admin mutation has one actor/reason/target/before-after audit record; failed/rolled-back mutations have none. Audit viewer works through normal navigation.
- Suspended user cannot log in; old access/refresh sessions fail immediately; reactivation never revives old sessions. Admin self/other-admin suspension is forbidden.
- Listing suspension and suspended-host visibility disappear from public list/detail immediately; restore preserves earlier status, including separate listing suspension; bookings/snapshots remain unchanged.
- Changed fees and banner appear in `/api/config` and live pricing preview; existing snapshots stay unchanged. Strict bps/input validation; env-default path and database persistence covered.
- Admin/host pages have loading/empty/error/retry, mobile layout and zero serious/critical axe issues. No unbuilt links or controls.
- **Commit:** `feat(phase-2b): role shells and admin foundation`.


### Phase 2b verification — 2026-10-23

| Gate | Result | Evidence |
|---|---|---|
| Role audit/spec/plan | PASS | Five browser identities before code; baseline + living role matrix; all 15 approved IDs and owning phases/gates recorded |
| Lint/format/build | PASS | `npm run lint`, `npm run format:check`, `npm run build`; no dependencies or AGENTS.md edits |
| Unit/integration | PASS | `npm test`: 159 server + 17 client; shared preview recalculation, full booking snapshot equality, authorization, transactional rollback and existing auth/listing regressions |
| Coverage | PASS | Final `npm run test:coverage`: 159 tests; 96.07% server lines / 99.14% services lines |
| Universal E2E | PASS | Final frozen-source `npm run test:e2e`: 24/24; auth, catalogue, draft CRUD, admin workflows and seven role tests; zero serious/critical axe violations on checked screens |
| ROLE-2 | PASS | `roles.spec.js`: exact five-identity nav/menu, every built restricted page + API, owner boundary, per-user mode, admin saved choice and mobile Profile logout; no browser page errors. `backend/test/integration/admin.test.js`: all 14 admin routes discovered from route metadata plus verified-owner listing exceptions; operational host-only endpoints arrive later |
| Admin mutations | PASS | Every admin mutation has actor/reason/target/before-after audit; failed audit rolls back mutation; session DELETE = 204; private notes/tokens stay off public/self DTOs |
| Suspension/visibility | PASS | Login blocked; old access/refresh denied immediately; reactivation does not revive sessions; public listing reads compose listing and owner state; restore retains prior status |
| Settings/snapshots | PASS | Persisted fee/banner config, open host preview refresh ≤15 seconds, strict input bounds, env fallback, unchanged entire existing booking fixture |
| Postman/API | PASS | `npm run test:postman`: 79 requests / 118 assertions, including every admin endpoint and role mode; mounted admin routes checked against API docs/collection |
| Production/screenshots | PASS | `npm run screenshots` boots a disposable production replica set, smoke passes health/config/listings 3/3, host/admin logins and navigation work; public/hosting/admin desktop/mobile captures visually inspected |

Phase 3 remains unstarted. ADM-3 booking flags/in-app notifications, ADM-7 approval toggle, ADM-9 bookings/reports and later ROLE-1 destinations remain explicitly partial/planned. The local commit is identified by its exact subject above; no push or remote deployment is part of this phase.

### Requested seed review verification — 2026-10-23 (historical partial state; superseded below)

| Gate | Result | Evidence |
|---|---|---|
| Baseline repair | COMMITTED | `218400c test: isolate E2E specs from shared rate-limit windows`; assertions and real limits unchanged |
| Current lint / format / build | PASS | `npm run lint`, `npm run format:check`, `npm run build`, `git diff --check` |
| Current unit / integration / client | PASS, 179/179 | 162 server + 17 client; three photo curation checks use fixtures, not live provider claims |
| Current cumulative E2E / role matrix | PASS, 24/24 | Seven `roles.spec.js` tests; every existing browser spec gets its own seeded server and results merge into one report |
| Current Postman | PASS | 79 requests / 118 assertions; no endpoints added or changed |
| Catalogue data | PASS | 53 unique names, no numbered titles, all shared draft schemas validate, six property types, $36–$294 prices; lab titles/geography/first price preserved |
| Production / dependencies / screenshots | PASS for current UI | Smoke 3/3, production audit 0 vulnerabilities, `npm run screenshots`; home/detail visually inspected, still legacy Picsum |
| Real photos / offline storage / credits / footer | BLOCKED | Openverse timed out twice; user chose to wait. 0 accepted masters / 0 photo asset bytes. No fabricated visual review or attribution |
| Required seed commit / Phase 3 | PENDING | Keep prepared review changes uncommitted until photography is complete. No `/s`, Phase 3 commit or map screenshot exists yet |

### Completed seed review verification — 2026-10-24

| Gate | Result | Evidence |
|---|---|---|
| lint / format / build | PASS | Root commands; final production build includes responsive image URLs and footer attribution |
| Unit / integration / client | PASS | 167 server + 17 client in full `npm test`; subsequent startup suite 4/4 adds the production regeneration/persistent-data regression (168 server total) |
| Cumulative Chromium E2E / roles | PASS | 24/24 including all seven `roles.spec.js` checks; listing suite rechecked 4/4 after final overview mosaic adjustment; checked axe screens have no serious/critical violations |
| Postman | PASS | 82 requests / 123 assertions; adds local WebP, attribution and missing-image 404 checks |
| Reviewed assets | PASS | 305 candidate decisions; 76 masters, 6,659,482 bytes; 54 CC BY 2.0 / 18 PDM 1.0 / 4 CC0 1.0, original sources verified; all six types have ≥6 photos and a cover |
| Offline pipeline | PASS | Cold seed derivatives, actual responsive widths, stripped EXIF/GPS, deterministic repeat assignments; startup regenerates missing files without dropping/reseeding persistent data |
| Production / screenshots | PASS | Production smoke 3/3; `npm run screenshots`; desktop/mobile home, listing and role workspace captures, home/detail visually inspected |
| Documentation / role matrix | PASS | API, Postman, walkthrough, setup, README, credits, current role inventory, decision/progress/verification logs updated |

Phase 3 and Phase 4 remain unstarted at this seed commit. The user authorized completing them in order after this prerequisite.

## Phase 3 — Guest browsing and search
**Goal:** a visitor can find a place for their dates and see an exact, trustworthy price.
**SPEC:** SRCH-1…7, CAL-2, CAL-3, LST-7, LST-9.

**Steps**
- **Search service:** full filter set, date-availability exclusion (via `reservedNights` + advance notice + booking window + min/max nights), capacity, `bbox` on `publicLocation`, sorts.
- **Listing endpoints:** destinations/calendar/quote; 3-day visitorHash dedup records; privacy-secret-derived public offset.
- **Client pages:**
  - Home: categories + infinite grid.
  - Search pill: where/when/who.
  - `/s`: URL-synced filters modal with live count, map split view with price pins and "search as I move", mobile map toggle.
  - `/rooms/:id`: full detail page with gallery, 2-month calendar and sticky booking widget fed by the quote endpoint.
- **Walkthrough:** L1.5 (frontend/server, DOM), L2.3 (components/services/router), L3.3 (async with TanStack Query).

**Gates**
- Integration:
  - Overlapping reserved nights exclude a listing; back-to-back dates do not.
  - Capacity and pets filters work.
  - `bbox` returns only in-box listings.
  - Each quote error code is reachable.
  - Public responses never contain the exact `location`.
- Client: filters ↔ URL round trip; booking widget renders the server breakdown.
- Perf: 50 sequential seeded searches with dates, p95 ≤ 300 ms (logged).
- E2E: first half of J2 (search → filter → detail → quote visible). axe on home, `/s` and `/rooms/:id`: no serious/critical issues.
- **Commit:** `feat(phase-3): search, filters, map, listing detail and quotes`

### Phase 3 verification — 2026-10-24 (complete)

| Gate | Result | Evidence |
|---|---|---|
| Lint / format / build | PASS | Root commands; final calendar accessibility label change rebuilt |
| Cumulative unit / integration / client | PASS | `npm test`: 177 server + 19 client = 196 tests |
| Availability / quote / privacy | PASS | Nine `search.test.js` integration cases: overlap/back-to-back/expired holds; all seven typed errors; capacity/pets; indexed public bbox; integer prices; suggestions; concurrent anonymous dedup |
| Search performance | PASS | 50 sequential seeded dated searches; p95 **34.20 ms** in the normal run, **46.34 ms** with coverage instrumentation (≤300 ms); latest result `/tmp/ebd-phase3-search-perf.json` |
| Client URL / quote | PASS | `search.test.jsx`: URL round trip and exact server breakdown rendering |
| J2 browser flow | PASS | User authorized the confirmed label repair; explicit label/select associations pass the unchanged J2 test, including filters, map, gallery, exact quote and axe |
| Existing listing browser flow | PASS | Four listing journeys; exact base-price assertion scoped to detail; calendar labels include the visible number, axe assertions unchanged |
| Cumulative role / other E2E | PASS | 26/26 cumulative E2E, including both new search journeys and all seven role tests; public Berlin search/destinations verified for all five identities. |
| Postman | PASS | 90 requests / 136 assertions across all cumulative endpoints |
| Coverage | PASS | 177 server tests; **96.62% overall lines / 99.11% service lines** |
| Production captures / smoke | PASS | `npm run screenshots`; health/config/listings 3/3; home desktop/mobile, search map and detail gallery/calendar/quote/map visually checked; existing role captures preserved |

Phase 3 is complete with all gates green. Phase 4 follows under the user’s ordered-continuation authorization.

## Phase 4 — Hosting: wizard, photos, calendar
**Goal:** any verified user can become a host and publish a high-quality listing.
**SPEC:** LST-2…6, LST-8, CAL-1, CAL-4, HST-6/10, ADM-8, ADM-7 approval toggle, storage adapter, geocoding proxy.

**Steps**
- **Storage and geocoding:** storage adapter (local + Cloudinary, production guard); upload pipeline (MIME sniffing, size and count limits, sharp re-encode to 3 widths, EXIF/GPS stripped); geocode proxy (cache + 1 req/s + User-Agent).
- **Server endpoints:** publication endpoints with completeness `details`; host role on first publish; calendar `PUT` (blocks + overrides).
- **Client hosting UI:**
  - 9-step wizard with autosave and resume.
  - Draggable map pin.
  - Photo manager (drag reorder, captions, delete).
  - Pricing step with a live "Guest pays / You earn" preview using shared `pricing.js`.
  - My listings.
  - Per-listing calendar (range select → block or price).
  - Multi-listing calendar.
  - IANA timezone, neighbourhood and safety fields; past calendar dates read-only, retained reservedNights history; no snapshots. Reservation links arrive Phase 5.
- **Role additions:** HST-6 quality score/checklist; HST-10 revocable secret iCal export; ADM-7/8 approval settings and review queue with pending_review/reasoned decisions. Extend HostLayout with Calendar and admin navigation with the built review queue.
- **Walkthrough:** L3.8 (multipart is not JSON: why multer exists) + storage-adapter design.

**Gates**
- Integration: oversize file → 400, wrong type with a spoofed extension → 400, processed image has **no GPS EXIF**; incomplete publish → 400 with every missing step; complete publish → listing appears in search; a calendar block makes those dates unavailable in calendar, quote and search.
- **E2E J3** green with approval off (uses fixture images in `e2e/fixtures`); new approval-on E2E proves rejection/correction/approval/host-role grant. Quality score/checklist consistency and token rotation/privacy/checkout-exclusive iCal intervals tested. Host notification remains partial until notifications exist. axe on the wizard; update ROLE-2.
- **Commit:** `feat(phase-4): hosting wizard, photo pipeline, availability calendar`

### Phase 4 verification — 2026-10-25

| Gate | Result | Evidence |
|---|---|---|
| Phase 3 baseline | PASS | Commit `5dad90c`; 196 tests, 26 E2E, 136 Postman assertions, lint/build/coverage and production captures |
| Root unit/integration gate | PASS | Final frozen-source `npm test`: 190 server + 20 client = 210 tests. Existing strict config assertions include the new approvalRequired field; no assertions weakened |
| Lint / format / build / client | PASS | Final lint, format check, production build and all 20 client tests |
| Server / coverage | PASS | Final 190 server tests (including nine hosting scenarios, quality/geocoder and Cloudinary adapter checks); 97.07% server and 98.87% service line coverage, exceeding 80%/90% gates |
| Browser / roles / screenshots | PASS | Final 28/28 cumulative E2E, including all seven role tests, J3 with approval off and separate approval-on rejection/correction/approval. Wizard/review queue axe has no serious/critical violations; mobile overflow checks pass. Requested screenshots refreshed and visually inspected |
| Postman | PASS | 124 requests and 182 assertions, including multipart uploads, publication, calendar blocks, private iCal/rotation and admin review/toggle |
| Production | PASS | Built client served by production Express; smoke health/config/listings 3/3; public/hosting/admin desktop/mobile login/navigation and screenshots pass. Zero-key production uploads remain explicitly disabled; no remote deployment performed |

Resolved during verification: the first focused hosting run exposed stalled protected requests: the requireRole factory was inadvertently passed directly to Express. A bounded isolated HTTP probe confirmed it; the router now calls it only for host-only calendar routes. No tests were weakened. Responsive-width Map serialization was corrected; actual 400/800/1600 WebP metadata has no EXIF/GPS. A production upload-guard fixture now supplies required SMTP settings. The mobile wizard grid now constrains its scrollable step navigation. Optional blank weekend pricing clears the override instead of failing Mongoose validation. The admin moderation test now waits for the filtered row before using its existing action assertion. A coverage run crossed the final 204 DELETE contract edit; it was rerun against unchanged source, and both coverage and the exact root test command passed. No active blockers remain.

Requested visual evidence: [wizard](docs/screenshots/wizard-desktop.png), [mobile wizard](docs/screenshots/wizard-mobile.png), [My listings with quality](docs/screenshots/my-listings-quality-desktop.png), [listing calendar](docs/screenshots/listing-calendar-desktop.png), [multi-listing calendar](docs/screenshots/host-calendar-desktop.png), [mobile calendar](docs/screenshots/host-calendar-mobile.png), and [admin review queue](docs/screenshots/admin-review-queue-desktop.png). All were captured from working UI flows and visually inspected.

Phase 4 is complete. ADM-8 notification delivery and CAL-1 reservation links remain partial in their owning later phases; Phase 5 has not started.

## Phase 5 — Bookings, payments, cancellations  *(use the highest reasoning effort)*
**Goal:** money and inventory are always correct, even under concurrency and late webhooks.
**SPEC:** BKG-1…9, PAY-1…5, CNL-1…4, §3.2, §3.3, §3.4, §3.6 (earning creation/transitions), PLT-3, PLT-5 support submission, BKG-10/11, PAY-6, REL-1; notification/socket prerequisites from Phase 7.

**Steps**
- **Inventory and lifecycle**
  - Reservation service (§3.2, replica-set transactions; standalone inventory safety separately tested).
  - `bookingStateMachine.js` (§3.3).
  - Booking service for instant and request flows, holds, decisions, withdrawals.
  - Jobs: expire holds/requests, complete stays and transition ledger entries.
  - Derived-on-read expiry.
- Notifications/system messages commit within booking transactions; basic notification/support UI and authenticated socket user rooms ship here. Email/socket delivery is best-effort after commit. No outbox.
- Only booking creation/payment initiation take Idempotency-Key; other mutations use atomic status guards.
- **Payments:** `PaymentProvider` interface; Simulated provider + TEST MODE form; Stripe provider (Payment Element, raw-body webhook mounted before `express.json()`, `processedWebhookEvents` idempotency); late-payment re-reserve-or-refund (PAY-4).
- **Cancellations and money records:** refund calculator (§3.4) with preview + execute; ledger earning + adjustment entries; booking codes.
- **Host distinctions:** HST-7 request review card, published host-review summary read/empty state and working pre-decision Message guest with masking; HST-9 editable private guidebook available only on confirmed guest trips. Expand User 360 with booking sections once implemented and HostLayout with Reservations.
- **Client:** checkout page with hold countdown, trips list + detail, host reservations with request countdowns, accept/decline, cancellation dialog showing the preview, printable receipt, payments & receipts page.
- **Walkthrough:** state machines, race conditions and why the unique index prevents double booking, webhooks, idempotency.

**Gates**
- Unit: every allowed transition plus a set of illegal ones (`409`); refund calculator at **every** tier boundary for all 3 policies (±1 minute around each threshold, in a non-UTC listing timezone).
- Integration:
  - **10 concurrent overlapping bookings → exactly 1 succeeds, 9 get `409`** (run 5× in a loop, never flaky).
  - Hold expiry via clock travel, both derived on read and via the job.
  - Request expiry after 24 h.
  - Accept on now-taken dates → `409`.
  - Webhook with a bad signature → 400; a duplicate event is processed once.
  - Late payment → automatic refund + `LATE_PAYMENT_REFUNDED`.
  - Valid cancellation preview equals execution; changed tier returns REFUND_PREVIEW_CHANGED and requires reconfirmation.
  - Client-supplied totals are ignored.
  - Test no-cron expired holds, attempt-scoped rollback, accept/block/pay/cancel races and repeated creation/payment.
  - Verify payment identity/amount/currency, atomic processed-event effects and interrupted retry; no reconciliation job/store in P0/P1.
  - Test successful late recovery as well as refund, DST boundaries, stale previews, check-in cutoff and post-payout adjustments.
- **E2E J2 (full), J4, J5** green; request review/message-before-decision and guidebook confirmed-only privacy tests; ROLE-2 nav/matrix current.
- **Commit:** `feat(phase-5): bookings, holds, payments (simulated + Stripe), cancellations, receipts`

### Phase 5 implementation and ordered verification — 2026-10-25

| Ordered part | Evidence before moving on |
|---|---|
| (a) Reservation service and state machine | 20 focused tests passed, including every legal transition, guarded late recovery, five ten-contender standalone races and attempt-owned rollback |
| (b) Instant/request lifecycle, holds, jobs and derived expiry | Eight lifecycle tests plus search regression, socket and masking tests passed; final coverage adds an accept/block race. Transactions persist notifications/messages, after-commit delivery is best effort |
| (c) Payments | Simulated provider's six tests passed before Stripe implementation; then all ten payment/Stripe tests passed. No Stripe keys exist in `.env`: mocked SDK only, with raw signatures, provider identity, duplicate/interrupted events and stable refund keys |
| (d) Cancellations, refunds and ledger | 65 focused tests passed: 49 refund boundary cases plus cancellation/payment integrations; every tier ±1 minute, Berlin/Cairo DST, stale preview, cutoff, pay/cancel races and post-payout adjustment |
| (e) Screens and coherent seed | 24 client tests; request/guidebook and authorized repaired instant/cancellation browser journeys pass. Five demo bookings, nine retained booked nights, earning/refund records, published review pair, conversations/notifications and two reports use the injected clock |

| Approved resolution | Implemented evidence |
|---|---|
| OQ-19 | `bookingLifecycleService` reconciles before acquisition and on reads; conditional expired-hold removal; `bookings.test.js` proves no-cron expiry |
| OQ-20 | `reservationService` owns cleanup by attemptId; standalone races/partial rollback plus replica-set transaction tests |
| OQ-21 | State machine permits guarded expired-hold recovery only; both payment windows expire; `payments.test.js` recovery and terminal refund |
| OQ-22 | Five HTTP runs of ten instant contenders produce one winner; concurrent requested bookings coexist and competing acceptances serialize |
| OQ-23 | Self-booking rejected; request/payment deadlines capped at immutable scheduled check-in; acceptance/payment cutoff tests |
| OQ-24 | Creation and payment keys/hash live on Booking; conflicting reuse is 409; all other transitions use status/revision predicates |
| OQ-25 | `stripe.test.js` verifies metadata/amount/currency/signature, create/refund keys, atomic marker and interrupted retry; no operation store or reconciliation job |
| OQ-26 | Eligible late payment reacquires; conflicting/suspended/check-in-passed/cancelled payment refunds without resurrecting terminal state |
| OQ-27 | Booking notifications/system messages share the transaction; socket/email failures are redacted after commit; client reconnect/focus invalidates queries |
| OQ-28 | Immutable price/policy/currency/fees/title/photos/address/timezone and scheduled terms; guidebook/instructions remain current and private |
| OQ-29 | Refunds use discounted accommodation, proportional taxes, retained-revenue host fee and negative host-payout delta |
| OQ-30 | Hashed preview recomputed on execution; `409 REFUND_PREVIEW_CHANGED` includes a fresh preview and client requires explicit reconfirmation |
| OQ-31 | Shared local-to-UTC conversion; elapsed-hour policy boundaries, scheduled checkout completion and +14 elapsed-day review close; Berlin/Cairo tests |
| OQ-32 | Earning availability +24 hours and paid-out +72 hours after check-in; clock/job/read tests independent of completion |
| OQ-33 | Guest cutoff enforced backend/UI; unpaid cancellation releases without refund; request withdrawal remains separate |
| OQ-34 | Active requests/holds/confirmed stays block deletion; history soft-delete retained; suspension blocks new acquisition and preserves existing confirmed stays |

### Phase 5 final gates — 2026-10-25

| Gate | Result | Evidence |
|---|---|---|
| Phase 4 baseline | PASS | Reconfirmed before ordered implementation: 190 backend/20 client, prior 28 browser journeys including roles, 124 Postman requests/182 assertions, lint/format/build; date input regression repaired without weakening assertions |
| Lint / format / build | PASS | `npm run lint`, `npm run format:check`, `npm run build`; `git diff --check`; all local README/docs links resolve |
| Universal tests | PASS | `npm test`: 305 server tests (29 files), 24 client tests (8 files); final historical-support change rechecked in all five booking experience integration tests |
| Coverage | PASS | Phase 5 coverage run: 95.65% server lines, 96.68% service lines, above 80%/90% gates; later masking/support assertions also pass |
| Cumulative browser journeys | PASS | `npm run test:e2e`: 31/31 across all eight specs, including all seven roles, J2/J4/J5, calendar reservation links, User 360 → trip/receipt, private guidebook, masked pre-decision message and support; checked pages have zero serious/critical axe violations |
| Cumulative Postman | PASS | `npm run test:postman`: 181 requests, 246 assertions, zero failures; login pacing preserves the existing rate limit |
| Production-local smoke/captures | PASS | `npm run screenshots`: health/config/listings 3/3; inspected desktop/mobile checkout TEST MODE, confirmed trip, pending host request, cancellation preview and refunded receipt, plus existing shell captures |
| Stripe without keys | PASS (mocked SDK only) | No Stripe keys in `.env`; four Stripe integration tests use mocked payment/refund calls and real local SDK signature verification; no Stripe network/browser payment performed and no gate requires keys |
| Documentation and scope | PASS | Role matrix, verification rows, OQ-19–34 evidence, decision/progress logs, API/Postman, walkthrough, architecture, provider setup and README updated; SPEC.md/AGENTS.md unchanged |

No active blockers or new open questions. Phase 5 is complete; Phase 6 remains unstarted. Multi-phase review, inbox, notification, admin and reporting rows explicitly retain their later-phase work. The local phase commit uses the exact subject in the status table; its actual hash is reported in the handoff. No push or remote deployment is part of this phase.

## Phase 6 — Reviews, wishlists, profiles, account
**SPEC:** REV-1…4, WSH-1, WSH-2, ACC-1…3, HST-5, PLT-3 (review publishing job).

**Steps**
- **Reviews:** service with eligibility, 14-day window, double-blind publishing, rating-summary recompute, host responses; listing and profile review sections + "Show all" modal; `/hosting/reviews`.
- **Wishlists:** service + save modal with optimistic heart state shared app-wide; `/wishlists` pages with a map.
- **Account and profiles:** account hub, personal info/avatar/public profile, functional login/security baseline and substantive privacy information. Only link working destinations.

**Gates**
- Integration: reviewing before completion → 403; duplicate → 409; after the window closes → 403; a review stays hidden until both sides submit or the window closes (clock travel); averages are correct after publishing.
- **E2E J7** green + `wishlists.spec.js` (heart → save → appears in list → remove).
- **Commit:** `feat(phase-6): double-blind reviews, wishlists, profiles and account hub`


### Phase 6 implementation and verification

The pre-phase baseline was green: lint including lint:ui, formatting, build, 305 server +31 client tests, 39 cumulative browser tests (roles and 225-case route crawl), and 181 Postman requests/246 assertions. No baseline application repair was needed.

Implemented in the planned order: review eligibility/double-blind publication/ratings/responses and host workspace; private wishlists with shared optimistic hearts and map; public profiles/avatar and functional account hub. Hourly and read-time review publication serialize on the booking revision and commit ratings/notifications atomically. OQ-56 now supplies 150 published reviews (133 guest, 17 host) backed by 133 completed stays; the 132 added historical bookings include legitimate reserved nights, price snapshots, paid-out ledger and conversation histories. All 53 listing summaries are computed from visible published reviews.

Focused verification: 17 server integration tests passed across reviews, community, historical seed and existing booking experience. J7 and wishlist browser journeys passed (4 tests); the account flow passed in the cumulative run after making the auth guard the sole owner of logout redirection. The original booking-experience unpublished fixture was changed to a moderated hidden review: clearing a past-deadline publication now correctly republishes on read. Its public-exclusion assertion is preserved, while the new clock tests verify pre-deadline privacy independently. No test was weakened or skipped. The cumulative run also caught intermittent J2 date entry on the outgoing home page: the trace shows the check-in fill at `/`, before navigation to `/rooms/:id`; a broad heading check matched the home card h3. The test now additionally waits for the listing URL and h1, preserving all original date/booking assertions. During diagnosis, pending URL acknowledgement consumption was moved out of render into `useTripSelection` after commit, with two regressions for rapid edits, unrelated renders, new listing and back navigation; this alone did not resolve the navigation timing failure. Two hosting tests now expect the newly built Reviews tab in their exact navigation arrays.

| Gate | Status | Evidence |
|---|---|---|
| Lint / lint:ui / formatting / build | PASS | `npm run lint`, `npm run format:check`, `npm run build`; UI spacing contract green, no new dependencies |
| Server + client tests | PASS | `npm test`: 317 server tests (32 files) and 33 client tests (12 files); focused 17 community/booking tests and 22 repaired admin/search tests also pass |
| Server/service line coverage | PASS | `npm run test:coverage`: 317 tests, 95.86% server lines / 96.69% services; ≥80% / ≥90% thresholds retained |
| Cumulative E2E, J7, wishlists/account, roles, route crawl | PASS | 44 unique tests: first run 41/44, then both hosting journeys and all three booking journeys green after the documented repairs. Final review/wishlist recheck: 4/4. All seven roles and six UI-contract tests passed; 57 routes × five identities =285 mobile cases. No assertions removed. |
| Cumulative Postman | PASS | 230 requests / 308 assertions, zero failures; 49 Phase 6 requests cover every new endpoint and status boundaries |
| Production smoke and 375/1280 captures | PASS | Smoke 3/3; all ten screenshots inspected, exact requested widths, zero overflow/page errors/undersized targets, one container/h1 per route; `docs/screenshots/phase6/manifest.json` |

Final cumulative server verification found two test-contract issues: Vite's cached dynamic import map omitted the newly created route files from the admin authorization sweep, and the search privacy assertion mistook the public numeric `ratingSummary.categories.location` score for private GeoJSON. Route discovery now imports filesystem URLs at runtime; the privacy check validates that one category's 0–5 range before applying the unchanged private-field exclusions to the remaining response. All 22 focused tests and the full 350-test backend/client run passed after those repairs. No authorization or privacy boundary is relaxed.

Phase 6 is complete with no active blockers or new open questions. The final wishlist pagination refinement passed the client suite and both wishlist browser journeys; the final category-label adjustment passed the review journeys and production visual inspection. The role matrix, UI audit, API/Postman and course documentation reflect the completed phase. Phase 7 remains unstarted; the local phase commit uses the exact subject above.

## Phase 7 — Messaging and notifications
**SPEC:** MSG-1…4, NTF-1, NTF-2, HST-8.

### Continuation baseline — 2026-10-26 (passed)

Starting checkout: `34b69da` (completed Phase 6), initially clean. Read AGENTS, SPEC, this plan and UI guidelines. Baseline lint (including lint:ui), formatting, build and README/docs relative links pass. The first sandboxed test run could not open local listeners (EPERM); it was stopped and rerun with local execution permission, without code or test changes. The rerun passes all 317 server and 33 client tests. All 44 cumulative E2E tests now pass (42 initially plus both repaired wishlist journeys), including seven roles and the 285-case mobile route crawl. Postman passes 230 requests / 308 assertions. Lint, all 33 client tests, build and formatting were rechecked after the shared toast fix. Phase 7 implementation now begins from this green baseline.

Planned implementation details within the approved scope: reuse BookingCommunication models and cookie/session sockets; one shared inbox in both shells with context determined by the actual conversation participant role. Query related bookings for active/latest context and preserve previously masked text. Unread message and notification totals remain server-authoritative, with the combined count in PageHeader's tab title and refetch on socket reconnect, focus and cross-tab changes. Saved templates allow only the three specified placeholders; scheduled occurrences retain the previewed body, use listing-local arrival time N calendar days before check-in, and serialize eligibility/send/cancel through transactions. Security email remains mandatory. Final evidence will include the requested ten 375/1280 UI captures and responsive HTML/plain-text previews of every email type.

The initial cumulative browser run passed 42/44, including all seven role checks and all 285 mobile route cases. The first wishlist test caught Sonner's default success text at 4.25:1 contrast; the second then encountered the first test's saved wishlist because the failed journey never reached its cleanup. Shared toast success/info/warning/error text now uses darker AA colors. Existing browser assertions remain unchanged; the isolated wishlist recheck passes both journeys, including axe and optimistic rollback/retry.

**Steps**
- **Real-time layer:** extend the Phase 5 Socket.IO cookie auth at the handshake, `user:` and `conversation:` rooms with participant checks.
- **Messaging:** extend Phase 5 transaction-created conversations/system messages with conversation and message services, contact masking (MSG-3), system messages wired to booking events, rate limit; inbox UI (two-pane / stacked), read receipts, unread badges.
- **Host tools:** saved quick replies with safe supported placeholders and preview; scheduled booking messages with durable occurrence idempotency, cancellation suppression and private-content authorization.
- **Notifications:** service called from every booking/review/admin event; bell dropdown + page; preferences page; email templates for each notification type with throttling.

**Gates**
- Unit: masking (emails, phone formats including Egyptian `+20`/`01x` and German `+49`, URLs) with false-positive checks (e.g. prices, dates).
- Integration with `socket.io-client`: unauthenticated connect is rejected; user C cannot join A–B's conversation room; `message:new` arrives in real time; an email is sent only when the recipient is offline, at most 1 per conversation per 15 min.
- **E2E J6** green; quick-reply substitution/ownership and scheduled-job duplicate/cancelled/private-instruction tests. Extend both shells with Inbox and update ROLE-2.
- **Commit:** `feat(phase-7): real-time messaging, notification center, email notifications`

### Phase 7 implementation evidence

The Phase 5 socket/model/notification foundation is retained. Focused messaging/booking/socket/masking tests pass 26; host quick-reply/scheduling tests pass 4 after correcting a test fixture's trusted MongoDB operator. The updated seed plus messaging/host-tools/auth/admin/hosting suite passes 54. Build, lint/lint:ui and all 33 client tests pass. The first new browser pass passed host tools but found Inbox badge text altering its accessible name; the nav now has a stable explicit label. The bell test now creates its required ten-plus records instead of depending on the earlier journey. Seven expanded role browser tests and all 325 mobile route cases plus shell geometry pass. The messaging recheck uncovered an existing transport mismatch: same-origin polling GETs omit Origin and the strict socket handshake rejected them. The client now explicitly uses WebSocket handshakes, which carry Origin; cookie/session/origin checks stay intact. The new browser spec requests reduced motion so axe evaluates fully rendered toast text, rather than a transient fade frame. Both findings passed their first targeted repair: J6 (20.4s), HST-8 (10.0s) and NTF (8.4s). No assertions were removed or weakened.

All 21 email catalog types have responsive HTML, plain text and 42 captures at 375/640 px, with both contact sheets visually inspected. New email templates cover the existing booking/review/listing/security events; report moderation and optional review-reminder producers remain owned by Phases 8/12. Postman adds 38 requests covering all new endpoints and status/privacy boundaries. SPEC.md remains unchanged. The final cumulative browser run passed 46/47, including J6/HST-8/NTF, all seven roles and the 325-case crawl. The remaining legacy UI-state test expected a title without the newly required unread prefix; its assertion now reads the authoritative API count and checks the exact prefixed title, retaining and strengthening the original page-title check. Both UI-state journeys pass on the first recheck (43.2 seconds), without application changes. All 47 unique cumulative journeys are green; the combined report retains the latest passing result for each spec, while the original failed-run log remains available.

### Phase 7 verification (complete)

| Gate | Result | Evidence |
|---|---|---|
| Universal tests | PASS | `npm test`: 329 server tests in 35 files and 33 client tests in 12 files; client suite rechecked after the History URL fix |
| Coverage | PASS | Fresh `npm run test:coverage`: 329/329; 96.11% server lines and 96.67% service lines, exceeding 80%/90% gates |
| Lint, spacing, formatting, build | PASS | ESLint plus `lint:ui`, Prettier and production Vite build; lint/build rerun after final History navigation change |
| Cumulative E2E | PASS | All 47 unique journeys in 14 specs: 46/47 initially, then both UI-state tests pass after asserting the exact API unread prefix; all seven roles, J6/HST-8/NTF and 325 mobile route cases pass |
| Cumulative Postman | PASS | 268 requests / 353 assertions, including 38 Phase 7 requests; zero failures |
| Production smoke and visual QA | PASS | Final production-local smoke 3/3; all 12 refreshed 375/1280 captures measured and visually inspected, including both inbox roles, dropdown, preferences, quick replies and schedules; zero page errors |
| Email previews | PASS | 21 responsive HTML/text pairs, 42 screenshots at 375/640 px, two inspected contact sheets |
| Documentation | PASS | API/Postman, walkthrough, architecture, UI guidelines, README, role experience matrix, UI audit and verification matrix updated; relative links and diff whitespace verified |

Phase 7 is complete with no active blockers or new open questions. MSG-1–4, HST-8, notification infrastructure/preferences/email and OQ-46/47 are verified. Report-decision and optional reminder producers retain their explicit Phase 8/12 ownership; their notification types and email templates are ready. The phase extends the original Phase 5 models, sockets and delivery adapters. Local commit subject: `feat(phase-7): real-time messaging, notification center, email notifications`. Phase 8 remains unstarted.

## Phase 8 — Host dashboard and admin console
**SPEC:** HST-1…4/11, ADM-1/4/5/10/11/12, ADM-3/9 remaining sections, PLT-5, §3.5, §3.6 (ledger reporting; transitions already Phase 5); admin CLI already Phase 1.

### Continuation baseline — 2026-10-26 (passed)

Starting checkout: `39725b0`, clean. Read AGENTS.md, SPEC.md, this plan and docs/UI_GUIDELINES.md in full. Baseline lint (including lint:ui), formatting and production build pass. Universal gates passed on the unchanged Phase 7 app: 329 server + 33 client tests, 47 cumulative browser journeys including all seven roles and the 325-case mobile route crawl, and 268 Postman requests / 353 assertions. Database-heavy runners remain sequential.

The requested Phase 8 scope retains the existing admin, ledger, booking, review and messaging services. Today is an actionable queue, including unanswered messages and reviews to write. Reporting uses explicit date/cohort definitions, signed ledger adjustments, shared chart/table/CSV data and raw-record reconciliation tests. New host/admin routes join the role matrix, authorization registry and UI crawl. Final evidence includes seven requested screens at 375 and 1280 px. Implementation, universal gates and visual QA are complete. The user approved the confirmed J7 selector correction, and both review journeys pass with every original review assertion preserved.

**Steps**
- **Host side:** Today page, earnings (existing ledger lifecycle + recharts), insights computations, Superhost job + badge.
- **Host additions:** HST-11 earnings CSV/per-listing filtering and simulated payout method/schedule page; add built Today/Earnings/Insights tabs.
- **Admin side:** extend the Phase 2b console with ADM-1 KPIs, ADM-4 bookings/full cancellation, ADM-5 reports, ADM-10 goodwill partial refunds/ledger/audit, ADM-11 analytics/CSV and ADM-12 reversible report moderation. Expand User 360 with reports filed/against and remaining booking context. Existing users/listing suspension/settings/audit foundation stays in Phase 2b.

**Gates**
- Unit: Superhost criteria edge cases; occupancy calculation.
- Integration: a table-driven test proves **every** `/api/admin/*` route returns 403 for guest and host and 401 when logged out; suspending a user revokes sessions and blocks login; a suspended listing vanishes from search and its host gets a notification; every admin mutation writes an audit entry.
- **E2E J9** fully green including notifications. Test goodwill refund cap/concurrency/ledger/audit, analytics/export totals/zero denominators, reversible moderation and simulated payout privacy. Update ROLE-2.
- **Commit:** `feat(phase-8): host today/earnings/insights, superhost, admin console with audit log`

### Implementation and verification record — 2026-10-26

Host navigation now includes Today, Listings, Reservations, Calendar, Inbox, Reviews, Earnings and Insights. Admin navigation includes Dashboard, Users, Listings, Review queue, Bookings, Reports, Analytics, Audit log and Settings. Verified guests retain draft hosting; operational reporting remains host-only, including for admins without host role. The seven expanded role browser journeys pass. The route crawl now contains 74 destinations × five identities (370 mobile cases).

Recharts 3.10.1 is the approved Phase 8 chart dependency. Reporting uses explicitly documented cohorts, integer cents, signed adjustments and null zero-denominator rates. Transactions reuse the original booking/ledger/admin services. Report-owned moderation markers prevent restoration over a later independent action. Pending provider refunds reserve the payment cap and signed final events settle or reverse their adjustments idempotently. Seed completion retains 53 total properties, 52 discoverable and one pending review, with a calculated Superhost, operational stays, daily views, all report targets, resolved history and an audited private note.

| Gate | Current evidence |
| --- | --- |
| Baseline universal gates | PASS: 329 server + 33 client; 47 browser journeys; 268 Postman requests / 353 assertions; lint/lint:ui/format/build |
| Focused reporting/metrics | PASS: 9 tests independently reconcile ledger, nights, views, reviews and booking cohorts |
| Admin/refund regressions | PASS: all new admin operations and discovered-route authorization checks; 49 refund unit tests after the negative-zero repair |
| Root tests | PASS: 348 server tests in 38 files and 33 client tests in 12 files, including expanded exact nav |
| Coverage | PASS: fresh 348-test run; 96.28% overall lines and 96.71% service lines, above the 80%/90% gates |
| Postman | PASS: 311 requests / 404 assertions; all cumulative routes and Phase 8 transitions, CSV, validation and privacy checks |
| Lint / format / build | PASS: root lint including lint:ui, formatting check and production build; 92 local documentation links resolve |
| Roles / UI contract | PASS: all seven expanded role journeys, all 370 mobile route cases and shell positions at 375/1280 px |
| Browser journeys | PASS: all 50 unique cumulative journeys verified. The initial cumulative run passed 48/50; both hosting journeys then passed after the exact-title selector repair, and the final approved review recheck passed 2/2 (53.9 seconds). The merged latest-results report covers all 15 specs: 50 expected, zero unexpected, flaky or skipped. All original assertions remain, including J7, all three new operations journeys and full J9/report notification |
| Production / visual QA | PASS: root screenshots and Phase 8 capture script; health/config/listings 3/3; all 14 requested 375/1280 captures measured and visually inspected, zero browser page errors |
| Phase commit | `feat(phase-8): host today/earnings/insights, superhost, admin console with audit log`; application source is unchanged since the passing unit/integration, coverage, Postman and production-build gates |

Phase 8 is complete with no active blockers or new open questions. HST-1–4/11, ADM-1/4/5/10/11/12, remaining ADM-3/9 context, PLT-5, Superhost, ledger reporting and OQ-07/48/49/50 are verified. Phase 9 remains unstarted.

## Phase 9 — Advanced auth
**SPEC:** AUTH-8…11, AUTH-14, OQ-42/43.

### Continuation baseline and environment audit — 2026-10-26

Starting checkout `0fbc4d1`, clean. Read AGENTS, SPEC, this plan and UI guidelines. Baseline universal gates PASS: lint/lint:ui, build, 348 server + 33 client tests, 311 Postman requests / 404 assertions, all 50 cumulative browser journeys including seven roles and all 370 mobile route cases. The initial sandboxed test launch could not open listeners (EPERM); it was stopped and restarted with local execution permission. No application repair was needed. Phase 9 application implementation begins after this green baseline. Logs: `/tmp/ebd-phase9-baseline-{lint,build,test,postman,e2e}.log`.

Read-only root `.env` audit: no unknown variable names. `LOCATION_PRIVACY_SECRET` is the only invalid field: it contains 32 bytes in hexadecimal and must be converted to canonical base64 (44 characters ending in `=`), preserving those bytes. `JWT_SECRET`, `TWO_FACTOR_ENCRYPTION_KEY` and the expected Google web-client-ID format pass. No values were printed or copied into tracked files; `.env` was not edited. Missing optional development entries: `MONGODB_URI`, `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `CLOUDINARY_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `GEOCODER_USER_AGENT`, `GEOCODER_URL`. They may remain omitted for the local fallback/default behavior. `PIXABAY_API_KEY` belongs to the documented curation script, not runtime env validation. The example/setup guide now explain formats and Google branding, test users and both localhost origins.

User-authorized Phase 9 additions: User 360 exposes only 2FA/Google status and safe device information; an admin 2FA reset requires the same recent-authentication middleware plus a reason, clears all target 2FA data, revokes all target sessions, sends mandatory security email and records a transactional audit. A fourth development-only demo identity `secure@ebdbnb.test` has enabled TOTP, with deliberately public demo credentials/setup secret in the development banner and README. Ordinary user secrets/backup codes and root environment values are never logged or exposed to admins. Login/security, challenge, QR, one-time backup-code copy/download, sessions and recent-auth UI join the browser/UI audit; final screenshots cover all five requested states.

### Implementation and focused checks

Implemented injectable Google verification/linking with takeover cleanup, AES-GCM pending/active TOTP, single-use five-attempt login challenges, atomically consumed hashed backup codes, one recent-auth middleware, password/security emails, safe device lists/revocation and audited admin recovery. The development-only fourth seed account preserves existing fixture IDs. AUTH-13 remains one indexed session lookup and now also updates last activity; its assertion was changed to spy on the atomic update, preserving the exact-one lookup/index expectations.

Focused evidence: all 16 security integration tests and 30 security/environment unit tests pass. Full `npm test` passed 371 server tests in 40 files and 36 client tests in 13 files; the final client suite passes 37 tests after adding the nested-dialog regression. The complete server coverage rerun passes all 371 tests, including the strengthened admin-reset assertion for an unexpired challenge. J10 passes its entire mobile/axe flow after repairing a nested form and stopping reauthentication submit/cancel events from reaching the original action. Admin recovery success feedback lives on User 360 so it survives removal of the reset action.

### Final verification — 2026-10-26

| Gate | Result | Evidence |
| --- | --- | --- |
| Universal unit/integration/client | PASS | 371 server tests / 40 files; 37 client tests / 13 files; security integration includes all linking cases, takeover cleanup, TOTP expiry/replay/backup concurrency, session revocation and password-change gates |
| Coverage | PASS | 96.55% overall server lines / 96.93% service lines, above 80% / 90%; all 371 server tests pass in the coverage run |
| Browser journeys and roles | PASS | 53 unique journeys across 16 specs, all seven role tests, 75 routes × five identities = 375 mobile crawl cases; zero serious/critical axe violations on checked screens |
| Browser repair provenance | PASS | Initial cumulative run 51/53; repaired security and shared-dialog foundation checks 7/7. Consolidated native report `.cache/e2e-phase9-final-20261026` / `playwright-report/index.html` uses the latest result per spec; earlier reports retained |
| Postman | PASS | 350 requests, 456 assertions, 356 prerequest scripts, zero failures; user-authorized unchanged caffeinated run completed in 2m 14.2s |
| Static/build/supply chain | PASS | lint including lint:ui, format:check and production build; `npm audit --omit=dev` reports zero production vulnerabilities |
| Production smoke | PASS | Isolated production-local health/config/listings 3/3; SMTP delivery is separately tested with the injected transport (the local capture server uses a deliberately closed SMTP port) |
| Screenshots | PASS | All ten captures visually inspected: Google login, QR setup, backup codes, challenge and sessions at 375/1280 px; one container/h1, no horizontal overflow or undersized targets, zero page errors; `docs/screenshots/phase9/manifest.json` |
| Environment and documentation | PASS | Root `.env` remains untouched; names-only audit and exact LOCATION_PRIVACY_SECRET conversion guidance; example/setup/API/walkthrough/architecture/role matrix/UI audit updated; no live Google consent claim |

Logs are `/tmp/ebd-phase9-{test,client,coverage,postman,e2e,e2e-repair,lint,format-check,build,screenshots}.log`. Automated Google verification and rendering remain mocked and never contact Google. Real branding/test-user/origin setup and consent are manual steps documented in SETUP_KEYS.

Phase 9 is complete with no active implementation blockers. The user's private environment still needs the documented LOCATION_PRIVACY_SECRET encoding correction before normal development startup; the application gates use isolated environments. The final in-memory audit checked 86 changed files and found no root secret/provider values. `.env` remains ignored and unmodified. Phase 10 remains unstarted. The local phase commit uses the exact subject below; no push or remote deployment is included.

**Steps**
- **Google:** sign-in with the linking rules (verifier injectable for tests); link/unlink in Login & security.
- **2FA:** TOTP setup (QR), enable/disable, backup codes, challenge-token login (password and Google).
- **Account security:** sessions/devices, password/security emails, one ten-minute recent-auth middleware/reauthentication endpoint; Google-only first password through reset email; takeover clears sessions/tokens/2FA.

**Gates**
- Integration: all 3 Google linking cases, including "unverified password account → password removed"; TOTP happy path, wrong code, expired challenge token, backup code single-use; revoking a session invalidates its refresh token; a password change revokes the other sessions.
- **E2E J10** green. The Google button is hidden when `GOOGLE_CLIENT_ID` is unset (client test).
- **Commit:** `feat(phase-9): google sign-in, TOTP two-factor, session management`

## Phase 10 — Hardening and QA
**Goal:** prove it works for a real user and survives a grader poking at it.

### Continuation baseline — 2026-10-31 (passed)

Started from clean Phase 9 commit `a30dee0`; read AGENTS.md, SPEC.md, this plan and UI guidelines. Lint (including lint:ui) and build passed. The first cumulative server run exposed two existing startup lifecycle tests exceeding their unchanged 30-second limits; stopped the runner before Postman/E2E to diagnose without concurrent database work. An isolated profiled startup took 25.0 seconds: automatic Mongoose index creation duplicated the disposable seed's explicit index builds, and historical listing summaries made serial independent database round trips. The repair disables automatic pre-drop index/collection creation only for disposable databases and computes independent seeded listing summaries concurrently. The unchanged startup and seed-integrity tests pass (5/5), followed by the full root suite (371 server + 37 client), Newman (350 requests / 456 assertions), lint/lint:ui and formatting. The cumulative browser baseline passes all 53 tests, including seven role tests and 375 mobile route cases. Logs: `/tmp/ebd-phase10-baseline-{lint-recheck,build,format,test-recheck,postman,e2e}.log`. Phase 10 starts after this green baseline; no three-run claim is made.

Requested Phase 10 expansion: table-driven IDOR/injection/mass-assignment and stored-XSS regressions, production headers/cookies/bundle-secret checks, full dependency advisory dispositions, 75 built route/view cases × five identities × seeded/identity-only data × 375/1280 widths, index explain evidence, ≤250 KB initial gzipped JavaScript with route chunk reporting, and three consecutive full unit/integration/E2E/Newman passes. Keep existing gates and test assertions; record every finding, update role/UI/route matrices, then make the phase commit and ten-line handoff.

**Steps**
- **Security pass** against SPEC §9; log each item as ✅ in the decision log.
- **Route audit:** visit **every route** in §6 as visitor, guest, host and admin, in both an identity-only business-empty DB and the seeded DB. Each must show correct loading, empty and error states, no console errors and no dead buttons. Record a route-audit table below.
- **Performance:** `explain()` on search and booking queries to confirm index use.
- **Accessibility:** run J11 axe across key pages.
- **Coverage:** apply the thresholds.
- **Supply chain:** `npm audit --omit=dev`; fix high/critical or justify in the decision log.
- **Screenshots:** `npm run screenshots`.

**Gates**
- All unit/integration/E2E/newman suites green **three runs in a row** (flake check).
- Coverage thresholds met.
- Zero serious/critical axe violations.
- Route-audit table all ✅.
- **Commit:** `test(phase-10): hardening, full E2E suite, accessibility and route audit`

### Phase 10 verification — 2026-11-01

| Gate | Result | Evidence |
|---|---|---|
| Phase 9 continuation baseline | PASS | 371 server +37 client, 53 E2E including roles/mobile crawl, 350 Newman requests/456 assertions, lint/lint:ui/format/build |
| New security regressions | PASS | 497/497 server cases pass after the approved path-only fixture correction. All three browser XSS/sandbox cases pass. [Full scope and findings](docs/qa/security-audit.md) |
| Current independent unit/client checks | PASS | 349 security unit +4 audit-collector tests; 37 client tests; focused notification normalization and two production-security tests pass |
| Cumulative E2E | PASS ×3 | 66/66 in each complete round, including seven role checks, 1,500 route cells, the original 375 mobile route cases, three XSS checks, UI states and feature journeys; [stability record](docs/qa/stability.json) |
| Complete route matrix | PASS | 1,500/1,500 unique cells; both widths/datasets and all five identities; [75 × 20 table](docs/qa/route-audit.md) |
| Accessibility | PASS | Zero serious/critical axe violations on required home/search/detail/checkout/wizard pages and additional role/account flows |
| Postman | PASS ×3 | 370 requests /496 assertions in each complete round with patched dependencies; [stability record](docs/qa/stability.json) |
| Actual query plans | PASS | Ten nonempty real service queries use indexes without hints or COLLSCAN; [plans](docs/qa/query-plans.md) |
| Build budget / secret scan | PASS | Initial JavaScript 211,906/250,000 gzip bytes; 49 route modules; 111 files scanned with zero findings; [per-route sizes](docs/qa/build-audit.md) |
| Dependency policy | PASS with documented dev exceptions | Fresh audit: zero production/critical; five high and seven moderate development packages map to three reviewed root causes; [dispositions](docs/qa/supply-chain.md) |
| Production-local / screenshots | PASS | Real headers/cookies/errors 2/2; smoke 3/3; screenshot command passes. Screenshots regenerated after the third full pass; six final representative captures inspected: mobile home/users/settings/receipt, desktop host listings/checkout. Image-loading and export framing artifacts fixed |
| Lint / lint:ui / format / diff whitespace | PASS | Final frozen-source lint/lint:ui/format after the inbox retry-fixture repair; `/tmp/ebd-phase10-retry-fix-{lint,format}.log`; final documentation formatting and diff review before commit |
| Final complete server coverage | PASS | 882/882 tests in 46 files; 96.66% overall /97.08% service lines, above unchanged 80%/90% thresholds; `/tmp/ebd-phase10-coverage.log` |
| Three complete consecutive suites | PASS: 3/3 | Each round: 882 server +37 client, 370 Newman requests/496 assertions and 66 E2E. All nine commands exit 0 on source SHA256 `a2ccb43517c44c4dc24c097bd45fa02aaddd3f8c68624b441a96a7e59d1f0237`; completed 2026-11-01 06:22 UTC. [Machine-readable record](docs/qa/stability.json) |
| Phase commit | PASS | Local phase commit: `test(phase-10): hardening, full E2E suite, accessibility and route audit`; all gates and final visual review precede this commit. Phase 11 remains unstarted |

## Phase 11 — Deployment and documentation
**Steps**
- **Deployment:** render config, extend smoke, deployment/provider docs. Local proof is mandatory; live deployment is separately tracked and requires account access.
- **Architecture:** `ARCHITECTURE.md` with all the Mermaid diagrams from §12.
- **Walkthrough:** finish `WALKTHROUGH.md`, including the 30 examiner questions with model answers, each citing the file paths.
- **References:** `API.md` complete; README with screenshots and quickstart; Postman final with the production environment.

**Gates**
- `npm run prod:local` + `npm run smoke -- --url http://localhost:3000` green.
- A script checks that every relative link in `docs/` and the README resolves.
- `API.md` lists every route mounted in Express (a test compares them against the route metadata registry).
- Full final gate: `npm run lint && npm test && npm run test:e2e && npm run test:postman && npm run build`.
- **Commit:** `docs(phase-11): deployment config, architecture, walkthrough, API reference`

### Phase 11 verification — complete, 2026-11-01

| Gate | Result | Evidence |
|---|---|---|
| Phase 10 universal baseline | PASS | Lint; 882 server +37 client; 66 E2E including 1,500 route cells; 370 requests/496 assertions; build 211,906 gzip bytes; existing Ubuntu CI [41321345176](https://github.com/SaifHassann/ebd-bnb/actions/runs/41321345176) |
| Focused email/seed/startup regression | PASS | 53 tests across email providers, storage adapters, production seed, startup and authentication; mocked Brevo signup/verification and safe HTTP errors; no real provider calls |
| Runtime config client regression | PASS | Both ConfigContext loading/recovery cases |
| API and documentation | PASS | Exact 140 mounted method/path contracts; 2 registry tests; 207 relative links across 13 Markdown files; seven architecture diagrams, 30 source-linked examiner answers, all 26 config fields documented and 125 valid JSON examples |
| Postman examples | PASS | 370 requests/497 assertions; 240 saved successful responses with one-use credentials/email content removed; six additional source-checked illustrative contracts in API.md |
| Final production build | PASS | 211,942/250,000 initial gzip JavaScript bytes; 49 route modules; 111 files scanned, no secrets |
| Production proof | PASS | Exact `npm run prod:local` + `npm run smoke -- --url http://localhost:3000`: 9/9 checks; verify:production also passes 7 production Postman requests/12 assertions. Repeated exact port-3000 proof after the seed repair; 9/9 checks in `/tmp/ebd-phase11-final-prod-smoke.log`. Normal production readiness uses an isolated HTTP email fixture and disposable DB; preview stopped after verification |
| Full final gates | PASS | Sequential lint → `npm test` (908 backend/49 files +37 frontend/13 files) → all 66 E2E → Postman (370 requests/497 assertions) → build, followed by formatting, docs links and route audit. Includes seven role tests, all 1,500 route cells, the 375-case mobile UI crawl and axe checks. Logs: `/tmp/ebd-phase11-final-*.log`. The initial seed timeout is resolved without changing assertions/timeouts; failed attempt retained separately |
| Phase 11 Ubuntu CI | PASS | User-approved candidate `cc09c34cfb8e63b85d25f183334bb2ee28e178d2` on `codex/phase-11-ci`; [run 41329668843](https://github.com/SaifHassann/ebd-bnb/actions/runs/41329668843), completed 17:45:01 UTC. Clean production-mode install, native linux/x64 sharp 0.35.5/libvips 8.18.7, lint/docs/dependency audit, 908 server +37 client, 370 Newman requests/497 assertions, build, production smoke, all 66 E2E and all 1,500 route cells PASS. Line coverage 96.66% overall /97.05% services. Final phase commit remains local |
| Live deployment / DEP-1 | ◐ | User creates accounts/deploys using DEPLOYMENT.md; deployed URL, actual delivery and live smoke remain unverified |

## Phase 12 — required final marketplace features
In this order, each item with its own tests:
1. ACC-4 privacy export/delete
2. AUTH-12 new-device email
3. REV-5 review reminders
4. WSH-3 wishlist sharing
5. MSG-5 typing indicator
6. SRCH-8 price histogram
7. UI-1 dark mode
8. PAY-7 payment reconciliation job
9. HST-12 early-bird/last-minute promotions in shared pricing (resolve combination policy first; boundary/rounding/snapshot tests)

The final-run request requires all nine features and one checkpoint after the stage gates pass.

---

## Progress log

- 2026-12-17 — Hosted CI run [49940572581](https://github.com/SaifHassann/ebd-bnb/actions/runs/49940572581) on `b651884` passed the clean Linux install, native checks, lint/docs/dependency audit, backend coverage, client tests, course check, Newman, build and production verification, then found three browser-test issues. The catalogue test now waits for the URL-driven form remount before typing; J6 returns to Inbox through the SPA navigation so its authenticated socket stays connected for the realtime assertion; HST-8 uses the dynamically upcoming Maadi reservation instead of a time-sensitive in-progress stay. No assertions were removed or weakened. Local listing E2E passed 4/4, messaging E2E 3/3, and `adminOperations.test.js` 9/9 after restoring the original seed dates. Lint, Prettier and `git diff --check` pass. A local full-coverage attempt was interrupted after a temporary seed-date experiment caused the historical-night admin case to fail; that seed edit was reverted and its focused suite now passes. A fresh hosted CI run is required to verify the complete workflow after the E2E fixes.

- 2026-12-16 — Post-push GitHub run 49921864513 found a newly published critical Vite advisory before tests ran. Updated the exact-pinned frontend Vite package to 8.3.7, which pulls fixed Rolldown 1.2.19, then reproduced CI's production-mode clean `npm ci --include=dev`. Native check, lint, docs, dependency audit, 40 frontend tests, production build (214,057/250,000 initial gzip bytes), production verification (10 direct checks + 8 Newman requests/15 assertions), and the affected auth/catalogue E2E specs (9/9) pass on the clean install. The audit reports zero production findings and only the existing documented development exceptions. The security-fix checkpoint was subsequently pushed as `dd6963a`; see the 17 December entry for the hosted E2E outcome.

- 2026-12-17 — GitHub run 49923745480 on `dd6963a` passed all CI steps before the complete E2E suite and failed only J8. The retained trace showed no password-reset POST: after clicking the forgot-password link, the test filled the still-mounted login form because both routes share the Email label, then the lazy destination replaced that form and cleared the value. Waiting for the destination heading fixed the race; the full auth spec now passes 5/5 on two local runs. Added a heading wait before the signup-mobile capture as well; regenerated screenshot now shows the loaded form instead of the transient route loader. Local lint, documentation links (196 links/16 files), and Prettier pass. A fresh hosted full CI result remains pending.

- 2026-12-17 — Hosted GitHub run [49951729333](https://github.com/SaifHassann/ebd-bnb/actions/runs/49951729333) passed the full workflow on `9f6975f`, including the Linux install, unit/integration, E2E and route-audit steps. Render's successful build then failed at startup because its Environment tab lacked `MONGODB_URI`, the three app secrets, and Resend configuration; without `RESEND_API_KEY`, production correctly fell through to requiring SMTP. Added an explicitly restricted no-domain Resend test-sender mode: it requires `RESEND_TEST_RECIPIENT` and rejects all other recipients locally. Targeted backend tests pass 52/52 and lint passes after this edit. Render dashboard access is not available in this session, so its private environment values still need to be entered there.

- 2026-12-17 — The later Render log at 15:22 fails during the build audit, before startup: the bundle included the React development runtime and measured 284,727 gzip bytes. Reproduced locally (development mode 285,434; production mode 214,057). Commit `49bd929` forces production mode in Render's build command and is pushed to `main`; the deployment log shared by the user predates that commit. Local `backend/.env` passes production config validation, and read-only `npm run db:check` reports the existing Atlas host and database `ebdnb`. Cleaned only generated `frontend/dist`, Playwright report and test-result outputs. Fixed a stale deployment smoke predicate that had failed to recognize Resend; the smoke flow now passes against a mocked Resend config (all health, diagnostics, SPA, image and JSON 404 checks). Production build, lint, docs links and formatting pass.

- 2026-12-17 — Follow-up checks: docs links pass (196 relative links/16 files), production build passes (214,057/250,000 initial gzip bytes, 50 route modules, no secret findings), Prettier passes for all changed parseable files, backend email/environment tests pass 52/52, and lint passes. Full `npm test` was attempted: the sandbox's first run could not bind MongoDB loopback listeners (`EPERM`); an authorized retry produced no test summary after 60 seconds and was stopped. This local full-suite run is incomplete, not a pass; the prior hosted full CI is green for pre-change commit `9f6975f`.

- 2026-12-17 — Render's next build failed its bundle audit at 284,727 gzip bytes and included `jsx-dev-runtime`. Reproduced the exact cause locally: `NODE_ENV=development npm run build` produces 285,434 bytes and fails; `NODE_ENV=production npm run build` produces 214,057 bytes and passes. The Render build command now explicitly sets production mode for both `npm ci --include=dev` and `npm run build`, without changing the 250,000-byte budget. The user's ignored local env files contain `NODE_ENV=development`; these files are not included in Git. Restored the tracked `backend/.env.example` that had been removed locally, preserving `backend/.env` untouched.

- 2026-12-16 — Deployment continuation: added the requested Resend HTTP email provider with startup domain/sending verification, updated runtime config and deployment/setup/finalize docs, and switched Render's Blueprint to Resend plus newly generated application secrets. Production now uses Render's supplied external URL when `APP_URL` is unset. Preserved the existing seeded `ebdnb` Atlas data; read-only `db:check` reported the expected database. Corrected the catalogue search state race; listing and auth E2E specs pass 9/9. Changed backend unit/integration tests pass 63/63; frontend passes 40/40; lint, changed-file Prettier, docs links, build (213,951/250,000 initial gzip bytes), production verification (10 direct checks + 8 Newman requests/15 assertions), and the cumulative Newman collection (401 requests/547 assertions) pass. The full root `npm test` run was stopped after about eight minutes without a completion summary; it is incomplete, not a pass. Full GitHub CI and live Render deployment remain pending. The Render Blueprint cannot be completed until the user supplies the existing database URI, Resend API key and verified sender address in Render; no secret was copied from chat into the repository.

- 2026-12-16 — CI run 19 stopped at the dependency audit on the newly published semver ReDoS advisory. Override the affected transitive ranges to patched semver 6.3.2 and 7.8.6, then update the lockfile. A clean `npm ci`, `npm ls semver --all`, `npm run audit:dependencies` (production 0; six development findings remain within the existing exceptions), `npm run lint`, and `npm run build` pass. The local full test suite could not complete: after allowing its MongoDB loopback listener it produced no test output for more than five minutes and was interrupted; the hosted workflow is needed for the full rerun.

- 2026-12-15 — CI security and browser remediation. The blocked dependency audit traced to `cross-spawn@7.0.6`; pinning `7.1.1` cleared that critical finding. The fresh audit also exposed later Engine.IO, `ws`, MongoDB-driver and React Router advisories, so compatible patched releases are locked in `package.json`/`package-lock.json`. The production audit is zero; six development findings remain within the three existing documented exceptions. The homepage shell's accessible link name now matches visible `ebdnb` text, and the admin retry mock stays failed until the real retry click. Backend coverage passes 953 tests (95.89% lines; 96.15% services), frontend 39, Newman 401 requests/547 assertions, lint/docs/build/production verification and database ping pass. Focused post-fix E2E passes foundation, admin, auth, bookings and hosting (20 tests). Local full CI and the hosted Linux workflow remain outstanding; the current macOS run is not Linux evidence.

- 25 November 2026 — Stage 2 checkpoint. All 116 P0/P1/P2 product rows have passing implementation evidence. The frozen checkout passed 945 backend and 38 frontend tests, the fresh-clone course check and production smoke. The final build uses 212,991 initial gzip bytes and scans 112 files without a credential match. The 401-request Newman run passed 547 assertions after its pacing correction. All 77 discovered browser cases have passing results across the cumulative runs and the corrected reruns. These per-case results are separate from the Stage 3 three-run streak. No live provider or deployed URL is claimed.

- 25 November 2026 — All 304 axe analyses on 76 routed views passed at 375 and 1280 pixels in both themes. The fixes addressed contrast, page heading order, repeated landmark labels, map-pin names and calendar names. See the [per-role results and reproduction](docs/qa/appearance.md). The separate booking and hosting browser journeys also passed.

- 25 November 2026 — Phase 12 API verification passed 401 full Newman requests and 547 assertions, including the review reminder, actual discounted quote and restored host pricing. The collection contains 267 sanitized successful-response examples. The fresh-clone course checker passed again with only the two PDF variables. All 20 README model sections still match their source modules verbatim.

- 2026-11-25 — Stage 2. The first browser privacy journey exposed a race between hard session revocation and protected-route navigation after erasure. Ending the authenticated document on success keeps credentials and caches out of the next page. The unchanged home and 401 checks passed on the rerun. All five Phase 12 journeys, the two-browser messaging journey and all 38 frontend tests passed. An initial run with concurrent browser and startup tests exceeded the startup test's original 30-second limit; its isolated rerun passed all six assertions groups without increasing any timeouts.

- 2026-11-25 — [Stage 1 hosted verification](https://github.com/SaifHassann/ebd-bnb/actions/runs/45538531094) completed at 03:55 UTC. All PDF examiner checks and all universal gates passed on the corrected course contract. The matrix records counts and the protected source revision.

- 2026-11-25 — The two preceding hosted candidates both passed 65/66 browser journeys. The remaining User 360 journey expected a single device after registration and verification. The updated journey on `c4e7883` requires both sessions and checks individual and account-wide revocation. All four admin journeys passed on macOS and Ubuntu. The course checker passed again in the clean Ubuntu clone and on GitHub.

- 2026-11-25 — Stage 1. A disposable candidate passed a fresh course run with both prescribed folder installs, no root install, a new empty replica set and only the two PDF settings. The check verified exact health, signed registration/login JWTs, raw bcrypt storage, wrong-password denial, Bearer revocation, host/database-only diagnostics and the visible project name. The initial focused auth/platform/environment suite passed 77 tests. Full gate results follow in the final-run matrix.

- 2026-11-25 — Final run, Stage 0 passed at 02:09:50 UTC. The corrected Ubuntu run passed lint, 909 backend and 37 frontend tests, all 370 Newman requests and 497 assertions, the production build, nine production smoke checks, 66 browser journeys in 19 spec files and all 1,500 route checks. All ten role/dataset reports were regenerated. See the [credential review and restore-commit comparison](docs/qa/history-scan.md). The preflight row below records the preceding clean Linux workflow and its coverage.

- 2026-11-24 — Final run, Stage 0. Tagged the original commit `pre-final`. A clean Ubuntu 26.04 x64 VM in UTC using Node 24.22.3 and npm 11.19.1 reproduced GitHub's exact Mongoose assertion after install, native dependencies, Chromium, lint and docs passed. A second clean install with the repaired lockfile passed that same audit. [All-history credential review](docs/qa/history-scan.md) covers every commit and blob, including the CI branch. The 25 November entry records the completed baseline.

- 2026-11-24 — Read all seven pages of the newly supplied `Project requirements.pdf`, including rendered code fragments missing from text extraction, and all governing project documents. Audited the course checklist against local source, main-branch history and authenticated GitHub metadata. The course contract is not met: private/one-collaborator repository; missing course folder/launch/env conventions, README template/team/use-case ownership/schema sections, homepage selector, and incompatible registration/login/password-field contracts. Recorded OQ-69 and the complete course checklist below. Lint, formatting, build and documentation links pass; fresh `npm test` passes 908 server +37 client tests. Course-shaped HTTP probes independently reproduce 403 without Origin and 400 for the required registration JSON with a permitted Origin. Authenticated GitHub reads confirm successful existing CI on the exact main commit. Application code, SPEC, AGENTS, credentials and repository settings are unchanged; this audit does not declare a new implementation phase complete.

- 2026-11-01 — Phase 11 complete after reconfirming all Phase 10 universal gates. Added dependency-free Brevo HTTP delivery/readiness (SMTP and local mailbox retained), guarded private-password production seeding with Cloudinary or bundled photos, exact Render Free Frankfurt build/Node/Mongo-install settings, disposable production smoke and a read-only production Postman collection. Final docs include all seven Mermaid diagrams, 30 source-linked examiner answers, 140 exact route contracts, 240 sanitized saved responses, README screenshots/quickstart/all 26 environment fields, and current provider/deployment checklists. Final sequential local gates pass: lint; 908 server +37 client tests; all 66 E2E including seven role checks, all 1,500 route cells and the 375-case mobile UI crawl; 370 Newman requests/497 assertions; build 211,942 gzip bytes; formatting; 207 relative links; route report. Exact production-local smoke passes 9/9 after the seed repair; automated production Postman passes 7 requests/12 assertions. [Ubuntu CI 41329668843](https://github.com/SaifHassann/ebd-bnb/actions/runs/41329668843) is green on the source-identical user-approved candidate, including clean production-mode installation and native sharp; coverage is 96.66% overall /97.05% services. Reviewed README captures are retained; final query/build/route evidence is refreshed. No active blocker. DEP-1 remains ◐ pending user deployment and live verification; Phase 12 is unstarted. Final phase commit remains local on main with subject `docs(phase-11): deployment config, architecture, walkthrough, API reference`.


- 2026-11-01 — Phase 11 baseline confirmed before applying changes: lint, 882 server +37 client tests, 66 E2E (all 1,500 route cells and mobile/role gates), 370 Newman requests/496 assertions, build/secret budget PASS. Logs: `/tmp/ebd-phase11-baseline-{lint,test,e2e,postman,build}.log`. Existing Phase 10 Ubuntu CI [41321345176](https://github.com/SaifHassann/ebd-bnb/actions/runs/41321345176) is green. Phase 11 work now adds Brevo production readiness, guarded production seed/photos, Render/Ubuntu install configuration, production smoke and final documentation. Final Phase 11 checks are pending; DEP-1 stays ◐ until user deployment/live verification.

- 2026-11-01 — Phase 10 complete after reconfirming the Phase 9 universal gates. The user-approved upload path correction passes all 497 security cases (234 injection, 73 write-contract, 42 email-template, 72 IDOR/atomicity, 74 HTTP write/upload and 2 production checks); all three browser XSS/sandbox regressions pass. Three complete consecutive rounds pass on identical source: 882 server +37 client, 370 Newman requests/496 assertions and 66 browser cases per round, including seven role tests, all 1,500 route cells, the original 375-case mobile crawl and axe gates. Coverage is 96.66% overall /97.08% services; ten actual query plans use indexes; initial JS is 211,906 gzip bytes with a clear 111-file secret scan. Nine transitive dependency families are patched; fresh production/critical audits are zero and every retained development finding is justified. Fixed startup index/seed work, operator rejection, atomic/case-normalized notification ownership, engine floors, audit navigation/diagnostic attribution, fixtures, screenshot image loading/framing and the inbox retry race; the full finding log is in docs/qa/security-audit.md. The clamshell-interrupted and retry-race attempts are excluded from the successful streak. Final production smoke 3/3, refreshed screenshots and six representative visual inspections pass. Role/UI/route matrices, API, walkthrough, supply-chain dispositions and verification history are current; no active blocker. Phase 11 remains unstarted. Local commit subject: `test(phase-10): hardening, full E2E suite, accessibility and route audit`.

- 2026-11-01 — Phase 10 independent verification finished: all 66 cumulative E2E tests pass, including seven roles, the combined 1,500-cell route matrix, the original 375-case mobile crawl, three XSS checks and axe gates. Newman passes 370 requests/496 assertions; final lint/lint:ui/format/build, 37 client tests, ten query plans, fresh dependency policy, production security/smoke and regenerated screenshots pass. Six final representative screenshots were visually inspected; fixed lazy image loading and full-page mobile export framing without changing application layout. The final gate table and role/UI/route matrices are current. One multipart test remains paused on the prepared `fileURLToPath` fix under AGENTS/OQ-09; final server coverage, three consecutive full suites and the phase commit remain blocked. No tests were weakened or removed and no phase advancement or commit occurred.

- 2026-11-01 — Phase 10 in progress after a fully green Phase 9 continuation baseline. Implemented raw operator rejection, atomic private notification ownership/case normalization, disposable identity-only audit setup, 497 server security cases and three browser XSS/sandbox checks, real query-plan evidence, bundle/secret budgets, dependency audit policy and a source-fingerprinted three-run runner. Focused security evidence is 496 passed with one multipart fixture blocked by the two-attempt rule; the prepared standard path-conversion patch awaits explicit retry authorization. Independent gates pass lint/lint:ui/format, 37 client tests, all 1,500 route cells, ten indexed real query plans, production headers/cookies/errors, Newman 370 requests/496 assertions, and a 211,906-byte initial gzip build with a clear 111-file secret scan. Nine dependency families are patched; production audit is zero, with three documented development root-cause exceptions. Role/UI/route matrices and API/walkthrough/QA evidence are updated. Final cumulative browser run/screenshots are running; full coverage and three consecutive complete suites remain pending, so no phase commit or Phase 11 work is authorized by these results.

- 2026-10-26 — Phase 9 complete after the green Phase 8 baseline. Implemented AUTH-8–11/14 and OQ-42/43, Login & security, Google linking, encrypted TOTP/QR/backup codes, challenge login, recent authentication, safe device controls, audited admin lost-device recovery and the fourth development-only secure demo account. Final evidence: 371 server +37 client tests, 96.55% overall /96.93% service line coverage, 350 Postman requests/456 assertions, 53 unique browser journeys including seven role tests and 375 mobile route cases, lint/lint:ui/format/build, zero production dependency vulnerabilities, production smoke 3/3 and ten inspected 375/1280 captures. Cumulative browser repairs and explicitly approved retry exceptions are documented without weakened assertions. Root `.env` was not changed; the names-only audit and exact encoding correction are documented. Updated setup/example/API/walkthrough/architecture/README, role matrix, UI audit and verification matrix. Phase 10 unstarted. Local commit subject: `feat(phase-9): google sign-in, TOTP two-factor, session management`.

- 2026-10-26 — Phase 8 complete, extending the Phase 2b admin console and existing ledger, bookings, reviews and messaging. Added actionable Today, ledger earnings/CSV/simulated preferences, insights/Superhost, admin dashboard/analytics, booking refunds/cancellation, reversible reports, User 360 sections and OQ-07 seed. Verified 348 server +33 client tests, 96.28% overall /96.71% service line coverage, 311 Postman requests/404 assertions, lint/lint:ui/format/build, all 50 unique browser journeys including seven roles and 370 mobile route cases, production smoke 3/3 and 14 inspected 375/1280 captures. The cumulative browser run initially passed 48/50; both hosting journeys and both review journeys passed after the documented seed-selector repairs, with explicit user approval for the final J7 correction. Role matrix, UI audit, API, walkthrough, architecture and README updated. No active blockers or new open questions; Phase 9 unstarted. Local commit subject: `feat(phase-8): host today/earnings/insights, superhost, admin console with audit log`.

- 2026-10-26 — Phase 7 complete after reconfirming the Phase 6 universal baseline and fixing shared toast contrast. Added one participant-scoped live inbox in both shells, stay/guest panels, permanent pre-booking masks, seen receipts and synchronized unread nav/bell/title, reconnect recovery, quick replies, durable scheduled-message preview/send/cancel/history, preferences and 21 HTML/text email types. Extended the Phase 5 foundation and realistic seed. Final evidence: 329 server + 33 client tests; 96.11% server / 96.67% service line coverage; all 47 unique browser journeys (46/47 initially, then both UI-state tests green after the required unread-title assertion update), including seven roles and 325 mobile route cases; 268 Postman requests / 353 assertions; lint/lint:ui/format/build; production smoke 3/3; 12 inspected 375/1280 UI captures and 42 email renders. Updated role matrix, UI audit, API, walkthrough, architecture and README. No active blockers or new open questions; Phase 8 unstarted. Local commit subject: `feat(phase-7): real-time messaging, notification center, email notifications`.

- 2026-10-26 — Phase 6 complete. Reconfirmed the green baseline, then implemented double-blind reviews/HST-5/hourly-read publication, private wishlists, profiles/avatar and account hub. OQ-56 supplies 150 legitimate published reviews across 133 completed stays. Final gates: 317 server +33 client tests; 95.86% backend/96.69% service line coverage; 44 unique cumulative browser tests, including seven roles and 285 mobile route cases, with repaired hosting/booking and final review/wishlist rechecks; 230 Postman requests/308 assertions; lint/lint:ui/format/build; production smoke 3/3 and ten inspected 375/1280 screenshots. Updated role matrix, UI audit, API, walkthrough, architecture and README. No active blockers or new open questions. Phase 7 remains unstarted. Local commit subject: `feat(phase-6): double-blind reviews, wishlists, profiles and account hub`.

- 2026-10-26 — Completed the requested UI consistency pass; Phase 6 remains unstarted. Read the complete governing files and began sequential universal baseline gates. The first sandboxed test run could not open local listeners (EPERM); stopped it and reran with local execution permission. Added a reproducible five-identity × three-width route/screenshot inventory. Baseline gates passed after the two booking timing repairs recorded in UI audit. Shared contract implementation and the complete 1,350-image before/final-after review are complete; 32 findings are fixed. All universal gates passed (305 backend/31 client, 39 cumulative E2E including roles, 181 Postman requests/246 assertions, lint/build/format, production smoke 3/3). One low-priority dense-map label overlap remains explicitly deferred; no high/medium findings or active blockers remain. Commit: `style(ui): design system and consistency pass`.

- 2026-10-25 — Phase 5 complete in the requested (a)–(e) order, each focused gate green before the next part: unique-night reservation/state machine; instant/request/holds/jobs/derived expiry; simulated then mocked-SDK Stripe payments; cancellation/refund/ledger; client journeys and clock-relative seed. Final gates: 305 server + 24 client tests, 31 cumulative E2E including seven roles, 181 Postman requests/246 assertions, lint/format/build, production smoke 3/3 and inspected desktop/mobile screenshots. Coverage gate passed 95.65% backend/96.68% services. User authorized the trace-confirmed J2 navigation repair after the two-attempt pause; all original assertions are preserved. Postman respects the real login window; historical booking support remains available after soft deletion and its integration regression passes. Role matrix, OQ-19–34 evidence, API/walkthrough/provider/architecture docs and README are current. No Stripe keys were configured: mocked SDK only. No active blockers; Phase 6 unstarted. Local phase commit subject: `feat(phase-5): bookings, holds, payments (simulated + Stripe), cancellations, receipts`.

- 2026-10-25 — Phase 4 complete: nine-step autosave/resume wizard; one shared seed/upload sharp processor with local/Cloudinary storage; manual/geocoded draggable pin; quality score/checklist; transactional direct/reviewed publication and first-host/mode grants; per-listing/multi-listing calendars; revocable private iCal; reasoned admin review queue and approval toggle. Final gates: lint/format/build, 190 server + 20 client tests, 97.07% backend/98.87% service line coverage, 28 cumulative E2E including all seven roles and both publication paths, 124 Postman requests/182 assertions, production smoke 3/3 and inspected desktop/mobile captures. Role matrix, feature verification, API/Postman, architecture, provider setup, walkthrough and README updated. No active blockers. Local commit subject: `feat(phase-4): hosting wizard, photo pipeline, availability calendar`. Notifications/reservation links retain their later-phase ownership; Phase 5 is unstarted.

- 2026-10-24 — Phase 3 completed after the user-authorized explicit filter-label repair. All 26 E2E tests, including J2 and seven role tests, pass; prior server, Postman, coverage and production evidence remains green. Final lint/build/client tests rerun. Matrix, documentation and screenshot evidence are current. Local phase commit: `feat(phase-3): search, filters, map, listing detail and quotes`. Phase 4 begins next.

- 2026-10-24 — Phase 3 implemented but blocked before commit: full server search/quotes/calendar, daily anonymous views, URL filters/maps/infinite cards, gallery, two-month availability and server-priced widget. Passed lint/format/build, 177 server + 19 client tests, 96.62% backend/99.11% service line coverage, 90 Postman requests/136 assertions, all 24 existing E2E including seven role checks, plus the new mobile search journey. Search p95 is 34.20 ms (46.34 ms instrumented). J2 twice failed at an exact wrapping-label lookup; minimal Chromium diagnosis confirms it. A patch adding explicit label/select associations is prepared in `.cache/phase3-filter-label-fix.patch`; the unchanged J2 test awaits user authorization for a third repair/verification under AGENTS/OQ-09. Separate calendar accessibility and gallery-spacing issues were repaired without weakening tests. Final production smoke/captures passed and were visually checked. The two affected unblocked browser journeys passed again after gallery/layout and selected-month calendar fixes. Role matrix and API/Postman/walkthrough/architecture/README are current. Phase 3 remains uncommitted and Phase 4 unstarted.

- 2026-10-24 — Seed review completed: 76 reviewed/licensed local masters replace Picsum across 53 deterministic listings; one sharp processor is shared with the planned Phase 4 upload path. Universal gates passed (184 tests plus the new startup regression, 24 E2E including roles, 123 Postman assertions, lint/format/build), production smoke and refreshed screenshots passed. The final listing recheck passed 4/4; source-license discrepancies and rejected images are recorded. Local commit subject: `feat(seed): real property photography and realistic catalogue`. Phase 3 is next, then Phase 4 under the user’s explicit authorization.

- 2026-10-24 — Phase 4 continuation baseline: the current checkout is `218400c`, and the prior photography chat explicitly ended with Phase 3 pending. Confirmed no Phase 3 branch/worktree, `/s`, calendar/quote endpoints or seed storage integration. Re-ran all existing universal gates: lint/format/build, 162 server + 17 client tests, 24 E2E including all seven role checks, and 118 Postman assertions/79 requests passed. Initial sandbox listener EPERM was resolved by authorized local execution without changing tests. The user explicitly authorized rechecking Openverse and completing seed photography, Phase 3 and Phase 4 in order. Openverse access succeeded; fixed the prepared downloader's anonymous page size from 30 (HTTP 401) to the documented maximum 20, with a regression assertion. Candidate visual/source-license review is in progress. Added a shared sharp processor and local storage adapter for the seed and later host uploads; six focused processor/curation tests pass, including EXIF/GPS removal, MIME decoding, byte bounds and actual responsive widths. Phase 3/4 remain unstarted; no phase commit or finished-photo claim yet.

- 2026-10-23 — Seed review prepared, blocked on photographs: added the two-provider `photos:fetch`/manual-review tool and sharp 0.35.5, realistic 53-listing catalogue and requested copy/layout/amenity fixes. The user chose to wait for Openverse access (OQ-67); no alternate provider was used, no photo was accepted, and assets/credits/derivatives/storage/6–10-photo assignments/footer remain outstanding. Final current-tree verification: lint/format/build pass; 162 server + 17 client tests; 24 E2E (all seven role tests); 118 Postman assertions/79 requests; production smoke 3/3; production audit zero vulnerabilities. `npm run screenshots` succeeded; refreshed home desktop/mobile, detail desktop and hosting catalogue screenshots, with home/detail visually checked. Screenshots still show legacy Picsum illustrations. Baseline runner repair is committed as `218400c`; all seed-review changes are intentionally uncommitted for the required combined seed commit after acquisition. Role matrix remains current; `/s` and Phase 3 have not started. Resume by completing photo acquisition/review/storage and the separate seed commit, then follow Phase 3 steps/gates and final three-screen report.

- 2026-10-23 — Continuation baseline: lint and all 159 backend/17 client tests passed. The first cumulative browser run passed 23/24 (including all seven role tests); the final auth accessibility journey hit the genuine 10-login/minute IP limit because earlier spec files shared the same server. Repaired the runner to boot a fresh backend/database per spec and merge native Playwright reports, preserving every assertion and production limit. Re-verification passed all 24 browser journeys (including seven role tests), all 118 Postman assertions/79 requests and the production build. The requested seed photography review precedes Phase 3; no Phase 3 changes have started.

- 2026-10-23 — Phase 2b complete: audited all five identities before code and preserved the full baseline/current role matrix; added the 15 approved ROLE/HST/ADM requirements and later-phase steps/gates. Built separate traveling/hosting/admin shells, per-user saved mode (including admin choices), draft pricing preview, users/User 360, immediate session revocation, listing moderation/email, transactional audit history and effective fees/banner. Final gates: 159 server + 17 client tests; 24 cumulative E2E; 118 Postman assertions / 79 requests; lint/format/build; 96.07% server and 99.14% services line coverage; production smoke 3/3, production role login/navigation and inspected desktop/mobile screenshots. No new dependencies or AGENTS.md changes. Multi-phase rows remain partial, OQ-63–66 contain unbuilt role-feature recommendations with cost estimates, and there are no active blockers. Next: Phase 3 on user continuation; not started here. Local phase commit uses the exact subject in the status table; its hash is in the handoff report.

<!-- Append one entry per working session: date, phase, what changed, gate results, next step. -->

- 2026-10-21 — Planning baseline: resolved all 61 questions with user modifications; updated SPEC contracts, phase dependencies/gates and verification IDs. Project relocated to `UNI/EBD-NB Project`. No application code yet. Next: planning commit, then Phase 0 only.

- 2026-10-22 — Phase 0 complete: npm workspaces, shared contracts, Express/Mongoose memory boot, validated env, safe middleware/logs, health/config routes, production serving and cleanup; React data-router/Query config, accessible primitives, responsive branded shell/404, test/CI/Postman/smoke/screenshot tooling and current docs. Final gates: lint/format pass; 51 unit/integration/client tests; 4 E2E; 10 Postman assertions; build and production smoke pass. Coverage 88.17% overall/100% services. Screenshots and docs links checked. Next: await user direction for Phase 1; do not start it in this turn.

- 2026-10-22 — Phase 1 complete: User/Listing/PriceOverride/ReservedNight schemas and indexes, public read API, shared integer-cent pricing/date helpers, deterministic 53-listing/45-user seed, auto-seed banner and root seed/admin commands. Basic catalogue/detail UI makes reads reachable; private coordinates/addresses/instructions stay off public responses. All cumulative gates pass: lint/format/build, 114 tests, 8 E2E, 30 Postman assertions, 91.60% overall/100% services coverage, production smoke 3/3 and four inspected screenshots. Docs/matrix updated. Next: Phase 2 auth core and listing writes, on user continuation.


- 2026-10-22 — Phase 2 complete: Phase 1 universal baseline reconfirmed; Node floor housekeeping committed separately as `cdd6c31`. Auth core, email adapters/mailbox, draft writes/UI, booking schema/deletion guards, client refresh/guards and cumulative Postman/docs are implemented. Both snapshot regressions were resolved after explicit user-authorized exceptions, preserving original assertions and adding nested-mutation/location-editing checks. Final isolated `npm test` passes 146 server and 15 client tests; cumulative E2E passes 13 journeys and Postman passes 77 assertions. Lint/format/build, production-local smoke 3/3, screenshots/docs and production dependency audit pass. Final coverage is 95.10% server lines / 98.73% service lines. No active blockers or new open questions. Next: Phase 3 guest browsing/search on user continuation; not started here.

## Decision log

- 2026-12-16 — Fix critical [Vite GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) without weakening the audit: update Vite from 8.3.5 to its patched 8.3.7 release, which resolves to Rolldown 1.2.19. Keep the existing clean-install, security-audit, unit, build and E2E gates.

- 2026-12-16 — The user chose Resend and asked to keep email enabled. Use its built-in-fetch HTTP adapter on Render, verify the sender's domain and sending capability before production listens, and retain SMTP/Brevo only as existing alternatives. Render should generate fresh app secrets and supply its public URL; never reuse the chat-exposed values. Keep the existing seeded Atlas database `ebdnb` intact and do not run the seed.
- 2026-12-17 — User has no sending domain. Support Resend's shared onboarding sender only as an explicit demo sandbox: require the sender `onboarding@resend.dev`, a configured `RESEND_TEST_RECIPIENT`, and reject any delivery to a different address before making a provider request. Keep normal verified-domain validation for unrestricted delivery; do not silently disable email or claim sandbox mode supports other users.
- 2026-12-17 — Render build configuration must set `NODE_ENV=production` explicitly on install and build commands. A manually imported `NODE_ENV=development` can cause React's development runtime to ship and exceed the initial JavaScript budget; keep the budget unchanged and enforce production build mode in `render.yaml`.
- 2026-12-16 — SearchPill must reinitialize only when serialized URL search parameters change; use functional local-state updates while typing. The prior controlled-input implementation could overwrite a freshly typed destination during a rerender. Preserve every existing search and accessibility assertion; the targeted Berlin-to-Nile browser journey now passes.

- 2026-12-16 — Patch semver GHSA-rfgr-cjwv-66j6 without weakening `audit:dependencies`: keep semver 6 consumers on 6.3.2 and override the vulnerable semver 7 consumers to 7.8.6 using parent-scoped dependency-range overrides. This preserves the MongoDB test dependency that requires semver 6 and ensures CI resolves only patched semver releases.

- 2026-12-15 — Dependency security remediation. Keep the audit gate and its existing advisory exceptions. Pin `cross-spawn` to 7.1.1 and override vulnerable transitive versions to patched `mongodb@7.9.1`, `engine.io@6.6.13`, `engine.io-client@6.6.9`, `socket.io-adapter@2.5.9` and `ws@8.23.2`; update React Router to 8.5.4. This addresses [cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [Engine.IO](https://github.com/advisories/GHSA-c8pq-854x-25q2), [ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr), [MongoDB driver](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c), and [React Router](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f) advisories without removing tests or loosening the audit.
- 2026-12-15 — Accessible project-name link. Keep the visible wordmark `ebdnb` and separate brand assets; remove the obsolete brand phrase only from the shell link's hidden accessible label so the accessible name includes the exact visible text. Update the matching E2E link-name assertion. The `label-content-name-mismatch` axe failures in admin/auth/booking/hosting views then pass.
- 2026-12-15 — Admin retry E2E. Keep the retry assertion and error behavior. The simulated API remains failed until the user activates the visible Retry control, preventing a focus/background refetch from racing the test's recovery toggle.
- 2026-12-15 — Route audit navigation. The route crawl previously imported a second router instance, which could change the URL while leaving the mounted page content stale. Expose the mounted router only in Vite development mode; the crawl now navigates through that instance and waits for redirects to settle. The seeded visitor sweep now records the real search/listing/login pages; the remaining role and empty-database sweeps must be rerun before replacing the checked-in evidence.
- 2026-12-15 — Fresh-clone course check ports. Allocate loopback ports from the OS for the temporary API and Vite processes, and pass their proxy target explicitly. This keeps the grader check independent of a developer's existing app on ports 3000 or 5173.

- 25 November 2026 — The release packages report version 1.0.0 on diagnostics. The corresponding platform assertion and saved example now expect this release version. The PDF p. 6 health endpoint keeps its exact single status field. For non-loopback or production seeding the operator chooses the administrator password. Other sample sign-ins receive random unavailable passwords and the public TOTP identity is excluded. Only the test launcher can select reusable credentials, after it allocates its own temporary replica set. Resetting seed data preserves unrelated collections.

- 25 November 2026 — UI-1 audit. The host calendar buttons now announce their full date, booking/block state, visible day, guest or availability label and price. The host-calendar assertions in e2e/hosting.spec.js and e2e/bookings.spec.js require both the original date/status/guest and the visible day/price. This follows the final-run axe requirement and UI_GUIDELINES. PDF pp. 5–6 do not prescribe calendar labels. Accessible review headings and named listing-quality panels preserve the same product content.

- 25 November 2026 — ACC-4 removes identifying text, owned media, street/postal address and coordinates from former properties, and removes property-identifying fields from historic stay records after all active confirmed stays have ended. Historic receipt amounts, policies, dates and the anonymous author link remain. Opaque wishlist links are stored only as hashes and replaced atomically. The course PDF sets no additional contract for these operations.
- 25 November 2026 — REV-5 runs at startup and hourly. If a service wakes after both milestones it sends the latest applicable reminder once. Expired windows and written reviews produce no reminders. AUTH-12 uses a bounded list of per-account device hashes, and delivers a new-device alert after successful authentication to a verified email address. HST-12 and PAY-7 use the existing pricing and payment state transitions. These features lie outside PDF pp. 5–6 and follow SPEC.

- 25 November 2026 — OQ-62 resolved for HST-12. Preserve SPEC §3.3: for 28 or more nights a configured monthly percentage takes precedence over weekly, including legacy listings. Compare that applicable stay-length percentage with the eligible early-bird and last-minute percentages. Apply the largest once to accommodation. Ties prefer the existing length discount, then early-bird, then last-minute. Thresholds are inclusive calendar days in the listing timezone. Overrides and weekend rates apply first. Round the winning discount once to integer cents. Persist the accepted rule, threshold, lead time and amount with the booking. The course PDF does not prescribe promotions.

- 30 November 2026 — Submission 1 roster and ownership. The user supplied `ebdnb` as the project title and a six-person roster image. README sections 1, 3.2 and 4 now contain the six names, student IDs, lab groups and one distinct use case per member. Saifeldin owns the broadest use case (booking, payment and cancellation) and coordinates cross-use-case integration. The image did not include GitHub usernames; the user supplied them in a follow-up and they are now filled as plain text. This follows PDF p. 4's team and ownership requirements and does not invent identities.

### 25 November 2026 — BINF 503 course contract (OQ-69)

The course PDF takes precedence over SPEC and AGENTS. The original audit at the end of this file is a dated observation of the restore checkpoint. These decisions describe the current implementation.

| PDF evidence | Prior contract and adopted behavior |
|---|---|
| pp. 1, 3–6 | Course-facing material uses **BINF 503 Electronic Business Development**. The registered project title is **ebdnb**. The static homepage fallback and React `#project-name` element display exactly `ebdnb`; the visible wordmark and brand label remain **ebd bn'b**. The home link's accessible name includes both strings so its visible text remains part of its accessible name. JavaScript-disabled E2E and course-check browser assertions verify one visible element before any API data. |
| pp. 3, 5–6 | Replace the former server/client workspace paths with `backend/` and `frontend/`. Put the Lab 5 entry points, including `backend/server.js`, `backend/db.js`, controllers, routes, middleware and models, directly under backend. Both packages depend on `file:../shared`. The two independent folder installs and starts are the examiner path. Root commands remain available for development. |
| pp. 3, 6 | The examiner copies `backend/.env.example` to `backend/.env` and provides only `MONGODB_URI` and `JWT_SECRET`. Optional fields are commented and blank. Use the supplied JWT secret directly. Development derives two purpose-specific keys when a stable JWT secret is present, warns about provider fallbacks, and uses random ephemeral keys when all secrets are absent. Render selects the strict production startup explicitly. |
| pp. 3, 6 | Accept the single `name` field, including mononyms. Existing profiles retain given/family names. Store the bcrypt hash at `User.password`, default-exclude it from queries and use a positive serializer. Migrate old `passwordHash` records in place without rehashing. Keep the existing 10-character/72-byte, common-password and email-name checks. The PDF specifies bcrypt and does not give password-length or validation-error statuses. Invalid input remains 400 under the product contract. |
| p. 6 | New registration supersedes SPEC AUTH-1’s universal 202. It returns 201 with a safe user and a usable JWT. Hash the password, create the account, verification token and session transactionally. The PDF gives no duplicate status. Keep SPEC’s generic 202 owner notice for existing email with no JWT, cookies or new session. The required status difference makes new and existing email distinguishable. Registration continues to set no cookies. |
| pp. 3, 6 | Successful login returns 200 and the access JWT in JSON. A wrong password returns 401, subject to the existing repeated-attempt lockout. Console/API clients send Authorization Bearer. Browser login also sets HttpOnly cookies. Both transports call the same expiry, session-family revocation and current account checks. An invalid explicit header cannot fall back to a valid cookie. Only cookie-authenticated writes check Origin/Referer, including refresh even if another Authorization header is present. This updates SPEC OQ-41. |
| pp. 5–6 | The checker reads health/home, registers and logs in before any email action. All these operations, Bearer self-profile and logout work for a newly registered account. Verification mail is sent separately. Wishlist and personal-profile edits, notification preferences, inbox reads and own session management keep their ordinary authenticated access. Existing verified-only gates still apply to listing management/publication and hosting mode, booking creation/payment, guest inquiries and sending messages, reviews, 2FA enrollment, host tools and admin operations. Existing ownership, role and recent-authentication checks continue per route. |
| pp. 5–6 | `GET /api/health` returns exactly 200 `{"status":"ok"}` after startup. Move uptime, version, database state and degraded 503 to `/api/diagnostics`. Render and the production smoke verify readiness there. |
| pp. 4–6 | Use the PDF’s numbered headings as directed by the user. Six rows cover the supplied six-person roster. Each member owns one use case, with registration/login first; this preserves the PDF's one-use-case-per-member rule. At the user's request, Saifeldin owns the broad booking/payment/cancellation journey and cross-use-case integration coordination. The user supplied all six GitHub usernames on 2026-11-30; README sections 1 and 4 use plain text with no placeholders. Each schema is reproduced from its actual model source. |

### Submission 1 status — 2026-11-30

The README plan uses the PDF headings, as the user directed when the original CMS `README-template.md` was unavailable. On 2026-11-30 the user supplied `ebdnb` as the project title, a six-person roster, and all six GitHub usernames. The roster table uses names, IDs, lab groups and usernames; email and major are not required README fields. The use cases are assigned one per member, with Saifeldin receiving the broadest case and integration coordination. This is not a claim that the form was submitted or the TA approved the plan.

| PDF requirement | Current status | Remaining action |
|---|---|---|
| Registered project name as the README title | README title is `ebdnb`, supplied by the user | Check it against the project registration form when submitting. |
| Section 1: team of five or six with name, student ID, tutorial group and GitHub username | Six names, IDs, lab groups and usernames from the supplied roster/follow-up are filled | None for this section. |
| Section 2: one-paragraph idea | Present | Confirm it still matches the TA-approved idea. |
| Section 3.1: complete product vision | Present and expanded on 2026-11-30 to cover guest, host, admin, privacy, security, promotions, reminders and themes | Confirm it matches the approved scope. |
| Section 3.2: five or six data-changing end-to-end use cases, with registration/login first and action, visible result and database change | Six cases are present with all required fields; registration/login is first | Compare scope with TA-approved plan. |
| Section 4: one owner per use case | One member is assigned to each case with plain-text GitHub username; Saifeldin owns booking/payment/cancellation and coordinates integration | None for this section. |
| Section 5: every Mongoose schema as code | Present: all 24 model exports across 20 expandable source-matched schema sections; the latest recorded course gate reports all sections match their source modules verbatim | Team should confirm the model set is the one in its approved plan. |
| Section 6: preserve the template section until Submission 2 | Left unchanged except for the homepage project-name sentence, updated to `ebdnb` as required for Milestone 1 | No other Section 6 edit made. |
| Submit the team registration form once with project and member details | No receipt or form response is stored in the repo | Confirm whether submitted; if so, retain/share the receipt. Otherwise, submit it with the completed roster as the TA directs. |
| Public repository and accepted team collaborators | Not verified this turn. The 2026-11-24 authenticated audit recorded the repo as private with only `SaifHassann` accepted; today's GitHub connector lookup returned 404, so that earlier state cannot be treated as a current check. | Repository owner must verify visibility while signed out and confirm every member accepted the collaborator invitation. |
| TA approval and approved scope | No written response is in the repo | Provide the TA's written approval/feedback. The TA must approve the plan; do not describe the plan as approved until that response exists. |
| Submission deadline | Conflicting PDF dates | Cover says 12 November; pp. 2 and 4 say 30 November 2026 at 23:59 Cairo. Ask the TA which controls and record the answer as `<<confirm with TA>>` until confirmed. |

Before the first Submission 1 documentation update, local `main` and its `origin/main` tracking ref both pointed to `f3484ab`. The subsequent preparation and roster commits were pushed. The current update fills all README username fields and aligns the homepage `#project-name`, startup fallback, course-check script, E2E assertion and README section 6 with `ebdnb`. Registration-form confirmation, TA approval, and current repository visibility/collaborator verification remain outside the README edit. The historical checklist below describes the 2026-11-24 restore checkpoint and must not be read as a current implementation audit.

#### Changes to pre-existing assertions

| Test(s) or collection request | Changed expectation and authority |
|---|---|
| `backend/test/integration/auth.test.js`, AUTH-1 and Brevo sign-up | New registration changes 202 → 201. Replace equality with the duplicate response by assertions for the fresh JWT signature, safe user, working pre-verification Bearer session and one persisted session. Duplicate 202, empty cookie headers on both, two distinct emails, bcrypt cost, single-use token and expiry remain. Validation uses an empty `name`. The Brevo integration submits that same new field and expects 201. PDF p. 6. |
| Auth origin table and `platform.test.js` origin/referer cases | Public credential routes with missing or foreign Origin validate the supplied input (400 for the empty body). Refresh/logout/resend using cookies still reject both (403). Origin precedence is tested on the actual cookie refresh endpoint, with a matching Origin or Referer reaching 401 for an expired token. PDF pp. 3, 6 and the explicit cookie-only requirement. |
| `auth.test.js`, `security.test.js`, `listings.test.js` and `productionSeed.test.js` | Compare bcrypt, rounds, seed/admin passwords, Google linking/cleanup and password reset/change against the default-hidden `password` field instead of the previous field. The migration regression verifies the original bytes survive repeated startup. Private-field assertions in admin, admin operations, community and messaging cover the new storage key. The review DTO test retains its historical-field assertion. Test fixtures now put hashes in the field the real model reads. PDF pp. 3, 6. |
| `platform.test.js`, `startup.test.js` and `e2e/foundation.spec.js` | Deep-equal the exact health body, keep the original uptime/database/version and disconnected-503 guarantees at diagnostics, and check the visible project-name text. The health request ID, headers, accessibility and navigation assertions remain. PDF pp. 5–6. |
| `e2e/auth.spec.js`, `admin.spec.js`, `hosting.spec.js`, `roles.spec.js`, `ui-routes.js` | Fill the single full-name field or send the new JSON shape. Fresh signup fixtures require 201 instead of 202. The route-audit unverified actor uses a fresh unique email for each setup. Keep login, verification, navigation and permission assertions. PDF pp. 3, 5–6. |
| `e2e/admin.spec.js` single-device revocation | Registration and email verification now establish two independent sessions (PDF p. 6). The User 360 journey selects the verification device by its visible browser and OS, requires both device actions, and proves that the cookie stops working while the registration Bearer remains usable. Suspension must then revoke both. The prior per-device 401, audit and reactivation checks remain. |
| Platform, Auth and production-smoke Postman folders | Deep-equal minimal health and move the existing readiness-field assertions to diagnostics. Fresh Register expects 201 with JWT/safe user. Duplicate Register expects its exact 202 owner notice and zero cookies. Login still checks both HttpOnly cookies and now also requires a JSON JWT. Public auth requests omit Origin. New Bearer read/logout/revoked-read requests exercise session-family checks. PDF pp. 3, 5–6. |
| Unit env fixtures, shared write-contract fixtures, route discovery, coverage configuration and all moved test imports | Read `JWT_SECRET`, validate the new registration field and resolve moved files. The root/`services` coverage floors remain 80%/90%. The documentation registry comparison includes the new diagnostics endpoint. PDF pp. 3, 5–6. |

- 2026-11-25 — Reserve the actual HTTP port after production email verification and before opening or seeding MongoDB. The startup diagram in AGENTS previously put binding last. PDF pp. 5–6 require a ready API on port 3000 and leave the internal order open. A 503 with a retry interval covers initialization. A port conflict exits before any database work.

- 2026-11-24 — The user selected the numbered README headings and tables printed on PDF pp. 4–6. The separate CMS template was unavailable in the project, course files, Downloads and the connected personal Drive. Team identity and ownership remain for the actual team to supply.

- 2026-11-24 — Final-run preflight. `f42265a` adds the seven-page course PDF and 109 lines of audit findings to PLANS. Its parent is `f33c8ad`; no tracked code or content was removed. GitHub push run [45333264632](https://github.com/SaifHassann/ebd-bnb/actions/runs/45333264632) failed at `audit:dependencies` for Mongoose 9.11.2. Pin the patched stable Mongoose 9.13.0 and refresh the existing node-forge override to 1.4.4. Retain the audit gate, tests and existing advisory policy. [Dependency findings](docs/qa/supply-chain.md).

- 2026-11-01 — User explicitly authorized pushing a temporary `codex/phase-11-ci` branch for the required Ubuntu checks. A disposable CI candidate commit preserves the final one-phase commit on local main; final application/test source will be compared with the passing candidate. Do not push the final main commit or deploy.
- 2026-11-01 — Candidate identity check covers all 557 repository files outside README, PLANS and docs: working source exactly matches Ubuntu candidate `cc09c34cfb8e63b85d25f183334bb2ee28e178d2`, with SHA-256 path/blob fingerprint `a84715fdacbf32225baa4999e8c20a53ac81a1c620647a272e2b511cb61b018f`. Final documentation/evidence updates do not change application, tests, workflows, dependencies, deployment config or tools. The three README screenshot embeds were visually inspected: fully loaded home catalogue, readable TEST MODE checkout and host calendar.

- 2026-11-01 — Deployment command review caught that Node 24 forbids `--env-file` inside `NODE_OPTIONS`. The final laptop checklist loads the private file using Node’s direct flag and spawns `npm run seed` with inherited environment; a harmless special-character probe passes without printing its value. This is a documentation-only correction after the CI candidate, with no application/test source change.

- 2026-11-01 — The Postman response capture rerun passes 370 requests/497 assertions and saves 240 sanitized examples, including actual CSV/calendar/plain-text responses and explicit byte-count omissions for binary images. All 125 API JSON examples parse without duplicate keys. The repaired production preview again passes 9 smoke checks plus 7 read-only Postman requests/12 assertions. The final local suite and user-approved Ubuntu CI candidate now run on identical application/test/tool source.

- 2026-11-01 — The first full Phase 11 run exposed a new Cloudinary seed test timeout (30.013 s); the same focused test had passed. A provider-mocked diagnostic measured 16.290 s spent re-encoding all 76 masters before database seeding. Reuse the existing content-addressed sharp derivatives for Cloudinary and process cold assets in bounded batches of four, settling the whole batch before reporting any failure. No test timeout/assertion changes; the interrupted run is not a pass.

- 2026-11-01 — User-authorized Phase 11 deployment refinement: one Render Free web service and Atlas M0 in Frankfurt. Brevo transactional HTTPS via built-in fetch takes precedence when BREVO_API_KEY is set; SMTP remains for other hosts and development mailbox for zero-key local work. Production validates provider readiness before listening. This refines OQ-52’s SMTP wording for Render’s blocked outbound SMTP ports; SPEC.md remains unchanged. Checked current official Brevo account/sender/send API, Render free/Node/Blueprint docs, Atlas, Cloudinary and Google setup documentation. No dependency added.
- 2026-11-01 — Production build includes devDependencies with the exact command `npm ci --include=dev && npm run build`; Render and Ubuntu CI set MONGOMS_DISABLE_POSTINSTALL=1 and select Node through .nvmrc. Explicit production seed takes SEED_ADMIN_PASSWORD, suppresses the public TOTP identity, checks exact seed user identities twice before reset, and requires --force to erase non-seed users. Cloudinary-configured seed uploads shared deterministic variants before reset; runtime boot regenerates committed local derivatives for deployments without Cloudinary. Production seed configuration never loads the development .env.
- 2026-11-01 — Keep production startup honest in zero-key proof: only the disposable local launcher owns a loopback HTTP Brevo fixture and injects fetch into the same adapter/readiness path. Normal production has no endpoint override. The real mounting registry drives the API documentation comparison. Postman production smoke is a separate read-only collection; the destructive cumulative suite remains disposable/local.

- 2026-11-01 — The user explicitly approved applying the prepared `fileURLToPath` correction and rerunning the upload regression. Applied exactly that two-line path/import correction with all original assertions unchanged; resume the complete security suite, coverage and then the three-run gate. The exception applies to the documented fixture-path blocker and does not waive any phase gate.

- 2026-11-01 — Final production screenshot review found capture artifacts: offscreen host photos remained lazy/unloaded, and fixed mobile navigation painted across the middle of full-page PNGs. All screenshot paths now use the shared image/font-ready helper. The initial canvas expansion fixed host captures but triggered home infinite loading; the final helper keeps the viewport unchanged and uses Playwright's temporary screenshot style to place mobile navigation after content in full-page exports only. Dialog captures and the separate real 375/1280 route measurements retain normal fixed navigation and unchanged assertions. Regeneration passes; six final representative captures are visually verified and the screenshot gate is complete.

- 2026-11-01 — Final verification accepts only the three complete passes ending at 04:42:54, 05:32:52 and 06:22:05 UTC, on SHA256 `a2ccb43517c44c4dc24c097bd45fa02aaddd3f8c68624b441a96a7e59d1f0237`. All nine suite commands exit 0; an independent post-run recomputation matches the current source. The failed clamshell and inbox-fixture attempts are preserved and excluded. The retry fixture retains its outage through the actual user click, preserving every original assertion and timeout. Final route-table generation, fresh dependency audit, bundle/secret scan and production screenshots pass.

Phase 10 SPEC §9 security evidence (all individual checks and the complete three-run gate pass):

| SPEC requirement | Evidence / disposition | Status |
|---|---|---|
| Helmet and restrictive CSP | Real production-local responses; no unsafe script directive, no x-powered-by | ✅ |
| Rate limits | Existing auth/security baseline remains green; route crawl retains real refresh/login limits and rejects unexpected 429s | ✅ |
| Production trust proxy 1 | Explicit production-only application configuration retained and reviewed with real production response tests | ✅ |
| Every-write field allowlists | All registered JSON write contracts, HTTP cases and both binary-upload assertions pass after the approved fixture correction | ✅ |
| Service ownership checks | Table-driven foreign read/write/delete/state transitions return 403/404 and unchanged snapshots; notification batches are atomic and case-normalized | ✅ |
| No production stacks | Real malformed JSON/404 and deliberately triggered final error middleware return safe bodies | ✅ |
| Secure production cookies | Both access and refresh cookies assert HttpOnly, Secure and SameSite=Lax | ✅ |
| Upload MIME sniffing | Existing sharp/hosting/profile tests decode bytes, reject disguised/SVG/oversize input and strip metadata | ✅ |
| No credential/card/cookie logging | Existing platform/startup log regressions and serializer review; request bodies/query/cookies and error stacks excluded | ✅ |

- 2026-11-01 — Notification ownership checking canonicalizes accepted ObjectIds before deduplication, so uppercase/lowercase spellings of one owned record remain an idempotent read. The existing mixed-batch regression now includes both spellings; this is independent of the paused multipart fixture. Postman after dependency updates passes 370 requests / 496 assertions; the ten actual query-plan checks pass with nonzero seeded results and no COLLSCAN. Initial production JavaScript is 211,906 gzip bytes and the 111-file private-value scan is clear. The full phase/stability gates remain pending.

- 2026-10-31 — Route evidence collection now matches delayed Chromium resource diagnostics to an actually observed exact URL/status across the identity run. It never suppresses 429s, unexpected URLs, JavaScript errors or owner-access denials. Four collector regressions cover those distinctions. The first complete matrix passed 9/10 identity/data cases (1,350 cells); the remaining visitor failure was three delayed, expected 401 diagnostics. The corrected, stricter collector passes all ten cases and all 1,500 cells in one cumulative run; the generated table is complete.

- 2026-10-31 — CI now enforces backend/service coverage thresholds, the client suite, the complete route report and fresh dependency audits. The audit policy permits only the three specifically documented development advisory URLs; new advisories and any production vulnerability fail. The overall job budget grows from 40 to 90 minutes for the expanded audit, without changing any existing individual test timeout or assertion. The local stability runner fingerprints application/test/tooling sources before every command and stops at the first failure; only three complete consecutive passes count.

- 2026-10-31 — The visitor navigation recheck was invalidated by a concurrent shared-schema lint edit: Vite hot reload recreated a React context during page inspection (`useConfig requires ConfigProvider`, followed by execution-context destruction). This is separate from the diagnosed refresh-limit collision. Discard that probe; freeze application source for browser runs. No browser assertion, rate limit or timeout is relaxed.

- 2026-10-31 — Dependency hardening uses exact overrides for existing transitives: handlebars 4.7.10, node-forge 1.4.2, flatted 3.4.4, follow-redirects 1.16.2, lodash 4.18.1, underscore 1.13.8, jose 4.15.9, qs 6.16.1 and uuid 11.1.1. Root-cause/derived advisory dispositions and the three narrowly scoped development exceptions are in `docs/qa/supply-chain.md`; install/audit/full-suite validation is required before completion. Workspace engine declarations now match the mandated root Node >=24.15.0 floor.
- 2026-11-01 — Post-update audit: zero production vulnerabilities and zero critical findings. Retain five **development-only high** findings individually: `@faker-js/faker` 5.5.3, `newman`, `postman-collection`, `postman-runtime`, `postman-sandbox`. The latter four inherit legacy Faker; current Postman requires its old locale API, while our runner accepts only the checked-in collection, fixed dynamic generators and its own disposable local API, with no attacker-controlled `helpers.fake` template. Seed Faker is separately patched at 10.6.0. Retain seven **development-only moderate** findings: `csv-parse` (no CSV iteration input; fixed major breaks Newman's callable API), `minimatch` and its five dependents `@eslint-community/eslint-utils`, `@eslint/config-array`, `@eslint/eslintrc`, `eslint`, `eslint-plugin-react` (trusted checked-in patterns; fixed major breaks current callable consumers). These are the only three allowed root-cause advisory URLs in the fresh audit gate; every new advisory or production finding fails it. Detailed upstream links, compatibility review and revisit conditions are in [supply-chain evidence](docs/qa/supply-chain.md). Newman now passes all 370 requests/496 assertions with the patched tree, as do lint and all 37 client tests; final full-suite stability is still required.
- 2026-10-31 — The first identity-only visitor crawl exceeded the real 60/minute refresh limit because it hard-reloaded 150 pages; all captured visitor layout/control assertions and the full unverified crawl passed. Stop that diagnostic run before repeating the known collision. The audit now awaits the actual data router navigation promise between pages, retaining normal authentication state without weakening limits or ignoring 429 responses.

- 2026-10-31 — Phase 10 security regressions: serialized Mongo operator objects previously remained harmless search text, but the requested contract requires 400. Shared `safeInputSchema` checks raw query/JSON input before allowlists; it preserves ordinary monetary/HTML text and keeps the Stripe raw-body signature route separate. Notification marking now rejects absent/foreign IDs with a generic 404 and validates the whole batch before updating; the prior success/no-op expectation is strengthened to 404 plus unchanged data. No SPEC changes.
- 2026-10-31 — Phase 10 security evidence: registered-route injection cases; every JSON write contract has a valid baseline plus protected-field attacks, HTTP write checks and a table-driven IDOR matrix; 42 template XSS cases and real browser stored-XSS/sandbox/source-sink checks. Intentional admin status/refund commands remain role-gated, while ordinary writes cannot assign those model fields. Public listings/profiles/published reviews retain documented public access.
- 2026-10-31 — Phase 10 test tooling: the identity-only dataset is created only by the disposable local launcher, with no application test endpoint or production bypass. Normal seed/deployment behavior is preserved. The build emits a Vite manifest and enforces 250,000 initial gzip JavaScript bytes while reporting every route chunk and scanning all output for private environment values without printing them.

- 2026-10-26 — Phase 9 uses an injectable Google verifier and locally intercepted browser SDK/config so automation never calls Google. Production uses Google Identity Services ID tokens with audience and verified-email checks. The unverified-account takeover removes the password and all existing sessions, tokens and 2FA; first-password setup reuses the reset-email flow (OQ-42).
- 2026-10-26 — Encrypt pending/active TOTP secrets with AES-256-GCM and owner-bound authenticated data. Store only backup-code hashes, consume them transactionally, and keep plaintext setup/backup material in short-lived component state. Reuse one ten-minute recent-authentication middleware; refresh does not renew that age. AUTH-13 preserves one indexed session lookup while recording last activity. The missing development encryption-key warning explicitly states that stored 2FA secrets will not decrypt after restart.
- 2026-10-26 — The user's Phase 9 additions authorize reasoned, recently authenticated admin 2FA reset with all-session/challenge revocation, mandatory email and a transactional audit. User 360 exposes only safe status/device fields. The fourth secure demo account and its deliberately public TOTP setup secret are development/test-only; production-local seeding omits that identity. SPEC.md remains unchanged; the authorized extension is recorded here and in API documentation.
- 2026-10-26 — Root `.env` is audited in memory without printing or copying values. Preserve the existing LOCATION_PRIVACY_SECRET bytes while converting hexadecimal to canonical base64; document a clipboard-only local conversion for the user. Missing optional provider/database entries can remain omitted during development. All verification uses isolated environments and databases.

- 2026-10-26 — Phase 8 keeps the Phase 2b admin foundation and Phase 5 ledger/lifecycle. Earnings group by check-in year/month; analytics use the booking-created cohort; insights use complete UTC reporting dates and retained local-date night history. Successful and pending refunds reserve the cap, signed final outcomes settle/reverse ledger adjustments, and every admin mutation remains transactional with audit. No new accounting storage or availability snapshots were introduced.
- 2026-10-26 — OQ-48 requires preserving past nights even after cancellation during an ongoing stay. Release only today/future nights in the booked timezone; retain the existing expiry-conditional helper interface. Exact-date host/admin regressions verify inventory and historical occupancy while refunds close the ledger.
- 2026-10-26 — Phase 8 seed retains 53 properties (45 Egypt / 8 Berlin), with 52 discoverable and one awaiting review. Five operational stays, real historical ledger/review records, 90 days of view aggregates, calculated Superhost progress, all four report targets, a resolved case and audited support note populate the new screens. Approved Recharts 3.10.1 uses token colours, distinct patterns, labelled axes and table/CSV alternatives; Insights initially selects 90 days.

- **Phase 7 continuity:** extend BookingCommunication and authenticated user/session rooms; query active/latest relationship context and preserve previously masked bodies (OQ-46). Keep both shells on one inbox component.
- **Phase 7 reliability:** server-authoritative message/notification/combined counts; user-room invalidation plus reconnect/focus/BroadcastChannel recovery. Message-email timestamps are durable per recipient/conversation (OQ-47); delivery failure never rolls back committed content.
- **Phase 7 scheduling:** snapshot the confirmed preview; use listing-local arrival time N calendar days earlier and a unique booking/template/UTC-occurrence key. Retain cancelled/suppressed history and serialize against booking revision and occurrence state.
- **Phase 7 event vocabulary:** retain all specified notification types and add listing_approved/listing_rejected/listing_restored for already-approved listing review/restoration workflows (ADM-8/ADM-3). Security alerts cover existing password reset, refresh reuse and admin account/session changes. Internal admin notes remain private; future report/reminder producers remain in Phases 8/12.

- **Phase 6 CI capacity:** increase the overall job budget from 20 to 40 minutes for the expanded cumulative browser/seed suites (the mobile route crawl alone takes about five minutes). Keep every individual test timeout, assertion and gate unchanged; local database-heavy runs remain sequential.

- **Phase 6 publication:** serialize submission/job/read publication by updating the booking revision in a transaction; publish, recompute ratings and persist notifications together, then deliver sockets/email. Deadline reconciliation also runs on saved-listing reads so stale jobs cannot leave ratings stale.
- **Phase 6 privacy:** author-only pending review DTOs, owner-only wishlists with no admin override, and explicit public-profile fields. Save unavailable listing IDs only for owner removal; never expose hidden listing details. Account notification card links to the working notification center; preferences remain Phase 7 under OQ-06.
- **OQ-56 historical seed:** add 132 completed stays and 148 reviews to the existing completed review pair, yielding 150 published reviews. Deterministic users/listings/date intervals preserve legitimate participants, booking inventory, money and conversations, while Nour retains the five original demo trips. No dependencies or SPEC changes.

### 2026-10-26 — Requested UI consistency contract

- Centralize spacing, layout, shared components and formatting in the documented UI contract. Keep all 32 high/medium audit findings in one disposition table; commit the complete 675-before/675-after route evidence, supplemental state captures and six shell comparisons.
- Render the existing photo-credit route inside the Traveling shell for HTML clients. Preserve the original plain-text attribution response for tools; document and test Accept negotiation. This exposes no new marketplace capability.
- Supplement the unchanged business gates with navigation/layout/formatter unit tests, spacing lint, five-role route crawls and explicit mobile loading/empty/error/confirmation/dialog checks. Adapt the existing role/screenshot navigation assertions to the user-requested shared mobile tabs.
- The user explicitly requests the same logo/navigation/utility positions and mobile tab-bar behavior for Traveling, Hosting and Admin. This supersedes the earlier admin-sidebar/no-mobile-tabs presentation in ROLE-1 and SPEC §6 for this pass; SPEC.md remains unchanged. Preserve role eligibility, persisted mode, distinct shell treatment and every existing destination. Inbox remains unbuilt (Phase 7), so its ordered utility slot has no dead control.
- Audit all built route patterns, their wizard steps and important query views for visitor, unverified guest, verified guest, host and admin at 375/768/1280 px. Denied destinations are recorded as their actual guarded redirects; they do not become new permissions. Before/after manifests preserve route, role, viewport, resolved destination, headings, overflow and measured target sizes.

### 2026-10-25 — Phase 5 booking and payment delivery

- Keep the approved OQ-19–34 architecture: small reservation/state/payment/refund/ledger services, MongoDB status/revision writes and unique-night ownership, no generic idempotency middleware, outbox, operation-state store or reconciliation job.
- Simulated payments shipped and passed before Stripe. Stripe 23 and the approved Stripe React/JS adapters use runtime public configuration; no configured keys were found, so all Stripe verification uses mocked SDK calls. No gate depends on credentials or real money.
- Private guidebooks are owner-editable and exposed to verified confirmed guests only. The Phase 5 request card reads the published host-review summary and sends participant-checked masked messages; full review writing/inbox remain in Phases 6/7.
- Extend seed data with five internally consistent demo bookings, retained historical inventory, four earning rows and one full reversal, one published review pair, conversations/notifications, two support reports and operational guidebooks. All timestamps/dates derive from the injected clock.
- Keep production rate limits intact: the cumulative Postman collection paces login switches within 10 requests/minute, including when imported into Postman; the runner allows that script window. All 181 requests/246 assertions pass.
- Browser trace diagnosed the J2 navigation race; after explicit user authorization, add the destination heading assertion before editing dates. Preserve all existing journey assertions; final cumulative evidence follows below.

### 2026-10-24 — Phase 4 hosting

- Reuse the seed sharp processor for all host uploads; storage adapters persist the resulting variants. Approved multer and Cloudinary dependencies added. Production local uploads stay disabled.
- Shared quality weights are 20/10/25/15/15/15 for eight photos/cover/300-character description/ten distinct amenities/rules/pricing; five photos remains the publication minimum. Empty amenities/categories are valid, not invented publication blockers.
- Calendar management requires host/admin and service ownership; draft owners can still generate an iCal export in the review step. Operational calendar navigation appears only for host/admin.
- Editing a pending submission returns it to draft; explicit resubmission and approval revalidation prevent approval of stale content. Direct publish and approved publication grant host and save hosting mode transactionally. Existing published edits must retain completeness.
- iCal tokens use 32 random bytes with SHA-256-only persistence; token queries are log-redacted. Stable per-night listing/date events use checkout-exclusive all-day intervals and no personal payload.
- Geocoding is explicit user-triggered, normalized/cached and serialized at ≤1 request/sec; manual pin/coordinates remain available. GEOCODER_URL allows provider replacement without rebuilding.
- Existing config privacy tests now assert the explicitly added approvalRequired field; invalid-toggle validation remains strict. Draft browser tests follow the nine-step navigation while retaining CRUD, empty-description, accessibility and role assertions.
- Create one private blank draft when entering the wizard, then debounce valid step edits and flush before step/quality-link navigation or leaving. This enables first-step autosave without duplicate drafts under Strict Mode. Successful photo deletion and unlisting return 204 with no body, following AGENTS.md.

### 2026-10-24 — Phase 3 discovery

- Search uses OQ-18 exactly: dated price filtering/sorting uses discounted accommodation/night and cards show all-in totals. Guest capacity counts adults+children; infants/pets have independent limits. Calendar and quote share one availability service; booking windows use clamped calendar months in the listing timezone, including the boundary night and checkout-exclusive stays.
- Approved Leaflet 1.9.4/react-leaflet 5.0.0 are lazy-loaded; price pins query only the existing 2dsphere public-offset index. Native date inputs keep search ranges unrestricted. The two-month detail calendar shows listing availability, with checkout permitted on an occupied night. Provider tile errors retain a usable list and clear fallback.
- View deduplication uses an anonymous HttpOnly cookie, keyed hash, three-day TTL and transactionally persisted daily aggregate. Daily statistics have no TTL. No raw cookie identifier or private host/location fields appear in API responses.
- Save/wishlist, reviews/profile, reserve and contact-host controls remain assigned to Phases 5–7 per OQ-02. SRCH-3/6 and LST-7 remain partial even when this phase's scope passes. No fake ratings or dead controls were added.

### 2026-10-24 — Ordered continuation and photography recovery

- User authorized retrying Openverse after the earlier wait and completing the missing seed review and Phase 3 before Phase 4. Existing role capabilities remain exactly Phase 2b; a green cumulative baseline must not be labelled Phase 3 verification when those features are absent.
- Openverse anonymous access permits at most 20 results per page; the prior prepared `page_size=30` returns 401. Corrected it using the [official pagination explanation](https://make.wordpress.org/openverse/2022/06/17/mitigating-out-of-terms-api-usage/). Search licenses remain CC0/PDM/CC BY with commercial/modification filters. A transient kitchen-query timeout succeeded on its single retry. Original-source license checks and explicit per-image visual decisions are required before publication; no new provider or generated photography is used.
- `backend/providers/storage/images.js` owns sharp decoding, auto-orientation, 400/800/1600 maximum widths, quality-75 WebP encoding and metadata removal. Both curation masters and seed derivatives use it; host uploads will reuse it in Phase 4. Small inputs are never enlarged and their actual pixel widths drive `srcset`. The local adapter uses validated storage keys and keeps generated files in ignored `backend/uploads/`.

### 2026-10-24 — Completed photo review and offline seed integration

- Reviewed all **305** downloaded candidates: **76 accepted**, **229 rejected**, with decisions preserved in `backend/seed/assets/photos/review.json`. All accepted sources are Flickr photographs discovered via Openverse. Source pages confirmed **54 CC BY 2.0, 18 Public Domain Mark 1.0 and 4 CC0 1.0** licenses; root `CREDITS.md` records author, original page, exact license and conversion changes. No identifiable people or watermarks were accepted. Rejected a batch whose current Flickr pages say All rights reserved despite stale Openverse Public Domain metadata; four allowed-license discrepancies were reconciled to the original source declarations.
- Committed-asset target is **6,659,482 bytes (6.35 MiB)** for the 76 quality-75 WebP masters; generated derivatives stay ignored. The manifest includes per-image source verification times and visual/type/cover decisions. Seeding regenerates 400/800/1600 maximum-width variants locally using the same sharp module planned for host uploads, with actual widths and no enlargement. Each of 53 deterministic listings gets 6–10 unique type-matched photos and a reviewed cover. Normal seed/photo delivery needs no image-provider network access; package and Mongo binary downloads/map tiles remain separate network needs.
- Public cards/details use `srcset`; `/uploads` and `/photo-credits` work through both Vite and Express production serving. Footer attribution is available to every role. Existing navigation and authorization are unchanged. Replaced the E2E external-provider mock with real bundled photos, retaining the explicit failed-image fallback test. Added offline delivery, attribution, derivative metadata, unique-master, license-review and repeat-seed photo assertions. Exclude ignored scratch curation scripts and generated uploads from formatting/lint scans.
- Focused seed/image gate: 27/27 tests pass. Universal gates passed: lint/format/build; 167 server + 17 client tests; 24 Chromium E2E including all seven roles; 123 Postman assertions across 82 requests; production smoke 3/3 and screenshots. Visual inspection caught an extra-row gap after increasing listing photo counts; the overview remains a complete five-image mosaic, with the full gallery still owned by Phase 3. Added startup regeneration of missing bundled derivatives for ephemeral deployments, verified by four startup tests including an explicit production database-preservation regression. Touched listing journey rechecked 4/4; final capture refreshed before the seed commit.

### 2026-10-23 — Continuation baseline and seed review

- Isolate E2E spec files using separate Playwright webServer lifecycles. This prevents unrelated specs sharing IP-rate windows and mutable seeded users; server integration tests still enforce the real 10-login/minute limit. No application security limit, assertion or timeout was weakened.
- User-requested photography replaces SPEC §8's explicitly replaceable Picsum source. Keep SPEC unchanged; the authorized review is recorded here. Verified current [Openverse API parameters](https://api.openverse.org/v1/): `license=cc0,pdm,by`, `license_type=commercial,modification`, `aspect_ratio=wide`, `category=photograph`; validate each returned license again before import. [Pixabay](https://pixabay.com/api/docs/) is selected only when the local key exists. No key is configured now; no photo has yet been accepted or licensed for this repository.
- Prepared `photos:fetch` with cached two-provider discovery, bounded downloads, quality-75 WebP conversion and an explicit accept/reject record for every downloaded candidate before asset/credit publication. Three unit tests cover provider parameters, license rejection, key-free metadata and required visual/source review. This is tooling verification, not evidence of live acquisition or accepted photographs. Approved dependency: sharp 0.35.5; production audit reports zero vulnerabilities. Photo repository impact: **0 bytes / 0 accepted masters** so far; actual licenses, asset bytes, offline seed derivatives/storage, assignments and provider footer remain incomplete until acquisition resumes.
- Prepared 53 unique unnumbered listing names, six property types, explicit area/type/size-sensitive prices ($36–$294), varied capacity/amenities and type-specific descriptions. Preserved lab titles, first-listing $45 contract, deterministic IDs and Egypt/Berlin distribution. Removed description disclaimers, retained one detail demo caption, fixed singular counts, rendered amenity labels/icons, filled the five-photo gallery mosaic and removed the unused home flourish. Existing Picsum photos remain visibly illustrative until the required asset replacement is complete. Keep these changes uncommitted for the requested combined `feat(seed): real property photography and realistic catalogue` commit.

### 2026-10-23 — Approved role experience upgrade

- Completed browser role audit before application changes; the baseline matrix preserves observed routes, menus, actions and gaps G1–G6. User explicitly approved SPEC changes ROLE-1/2, HST-6–12, ADM-7–12 and new Phase 2b.
- Only built destinations appear. Profile opens the existing account menu until Phase 6; hosting begins with Listings and `/hosting` redirects there until Today ships. Admin begins with Users/Listings/Audit log/Settings; `/admin` redirects to Users until Phase 8 KPIs. About remains a working utility outside role tab navigation.
- Persist traveling/hosting preference on User via a strict own-mode endpoint; hosts in deterministic seed initially prefer hosting. Explicit login redirects win; admin login without a return destination or explicit saved mode opens the console. `modeChosenAt` distinguishes a saved choice from the default, so admins also retain a chosen traveling/hosting mode. Verified guests can enter hosting even before their first draft to support OQ-40 onboarding.
- All admin mutations require reasoned transactional audits. Existing admin edits/deletes of another owner’s listing also audit their fixed correction/deletion purpose; edit metadata includes public title/description/pricing before/after and changed field names, excluding private addresses/instructions. Listing moderation uses `{suspended,reason}`; user status uses `{status,reason}`. Device/all-session DELETE endpoints follow the repository’s 204/no-body convention. Browser audit history keeps the specified `/admin/audit` path; API remains `/api/admin/audit-logs`. Internal notes are append-only admin data; reset-token issuance and its audit commit together, and email is sent after commit. User suspension relies on public active-host filtering without rewriting listing statuses; separate listing suspension retains prior status.
- Admin authorization tests discover exported route metadata in every `*Routes.js` module, so future admin/host-only routes join the table. Phase 2b has no operational host-only endpoints yet; verified-owner draft routes have separate visitor/unverified/ownership tests.
- New User 360 sections follow their owning data workflows: identity/sessions/listings/notes now, bookings in Phase 5, reports in Phase 8. HST-7's Phase 5 card includes a real read-only host-review summary/empty state; reviews become populated through Phase 6. No future-section placeholders.
- Existing navigation assertions were updated only for the explicitly approved shell/redirect behavior, preserving and expanding journey, accessibility, guard and error assertions. Database-heavy gates remain sequential. AGENTS.md stays unchanged.



### 2026-10-21 — OQ-01–OQ-61 resolved by the user

User amendments to OQ-24/25/27/37/38/42/48 supersede earlier proposals. Each mechanism must be explainable in two sentences. These accepted decisions take precedence over conflicting earlier conventions; AGENTS.md is unchanged.

| ID | Status | Resolution |
|---|---|---|
| OQ-01 | Resolved | Commands ship with working capability: Postman health/config, smoke and screenshots in Phase 0; seed and make-admin in Phase 1. Extend coverage as routes arrive; no script placeholders. |
| OQ-02 | Resolved | Phase 2 includes usable draft CRUD UI, expanded by Phase 4. Expose later-dependent controls only with working destinations; multi-phase criteria remain partial until complete. |
| OQ-03 | Resolved | Introduce the full booking schema and fixture-backed deletion guards in Phase 2; calendar reservation navigation arrives in Phase 5, without earlier dead links. |
| OQ-04 | Resolved | Phase 5 includes authenticated user rooms, booking:updated, durable notifications and basic notification UI. Phase 7 completes messaging and notifications. |
| OQ-05 | Resolved | Move verified report submission/support UI into Phase 5; listing/user targets may include an authorized bookingId. Admin handling stays Phase 8. |
| OQ-06 | Resolved | Phase 6 provides functional login/security using existing capabilities and a substantive privacy information page. Expand security in Phase 9 and export/delete in Phase 12; no dead hub links. |
| OQ-07 | Resolved | Extend coherent seed fixtures in each owning phase; complete marketplace data by Phase 8 and advanced-auth fixtures in Phase 9. |
| OQ-08 | Resolved | Separate P2 typing/histogram/dark-mode rows and add cross-cutting verification IDs. Mark a row verified only when all its required behavior passes. |
| OQ-09 | Resolved | After two failures, record the diagnosis and continue independent work only within the current phase. Never advance with a red gate. |
| OQ-10 | Resolved | Preserve top-level pricePerNight in public requests/responses as integer cents, mapped internally to pricing.pricePerNight. Reject conflicting duplicate representations; document the cents migration. |
| OQ-11 | Resolved | Discard protected server-owned fields and client totals where the contract explicitly requires ignoring them, then strictly validate allowed fields. Reject unrelated unknown fields; never pass raw input to models. |
| OQ-12 | Resolved | Permit retryAfter plus Retry-After for lockout/throttling. Quote DATES_UNAVAILABLE is 409; other quote validation failures are 400. details remains validation-only. |
| OQ-13 | Resolved | Messages use bounded cursor pagination {data,nextCursor,limit}; calendars use bounded date-range responses. Other lists use {data,page,limit,total}, default 20/max 50. |
| OQ-14 | Resolved | Add POST /bookings/:id/withdrawal and POST /auth/google-link. Keep prescribed authentication paths as explicit exceptions to noun-only paths. |
| OQ-15 | Resolved | Use shared partial draft schemas and separate complete publication validation. Define canonical enums/field limits before each owning feature, including property types, amenities, report reasons and guest counts. |
| OQ-16 | Resolved | Add neighbourhood and structured safety fields. Location editing includes an IANA timezone selector and manual pin placement without geocoding. |
| OQ-17 | Resolved | capacity.guests is the sole overnight limit: adults plus children count, at least one adult required. Bound infants/pets separately and enforce the pets rule. |
| OQ-18 | Resolved | With dates, filter/sort price by discounted accommodation per night and display all-in totals. Without dates use base price. Recommended score = avg * log1p(count), then recency and _id. Trending is curated. |
| OQ-19 | Resolved | Reconcile expired holds before acquisition with expiry-conditional deletion and guarded booking transitions, so reads and booking agree without cron. |
| OQ-20 | Resolved | Each acquisition attempt owns its inserted nights; cleanup uses attemptId, not just bookingId. Serialize booking transitions and use replica-set transactions; separately test standalone unique-index safety/partial rollback. |
| OQ-21 | Resolved | Both pending_payment flows can expire. expired -> confirmed is allowed only for verified late payment with eligible dates successfully reacquired; no other terminal state is resurrected. |
| OQ-22 | Resolved | One-winner concurrency applies to instant holds and competing host acceptances; multiple unheld requested bookings may coexist. |
| OQ-23 | Resolved | Reject self-booking, cap request/payment deadlines at scheduled check-in, and reject acceptance/confirmation at or after check-in. |
| OQ-24 | Resolved | Only POST /bookings and POST /bookings/:id/payment take Idempotency-Key, stored with request identity on the booking/payment record. Same input returns the original result; conflicting reuse is 409. Other mutations use conditional findOneAndUpdate on current status. No generic idempotency middleware. |
| OQ-25 | Resolved | Verify bookingId, amount and currency on every payment event. Use Stripe idempotency keys for PaymentIntent creation/refunds. Commit the processed-event marker in the same transaction as its effects, after effects succeed. No separate operation-state store or reconciliation job in P0/P1; reconciliation is P2 in Phase 12. |
| OQ-26 | Resolved | Only expired payment holds can recover while listing/dates remain eligible. Refund late successes for cancelled/declined or otherwise ineligible stays, preserving terminal status and recording the reason. Test recovery and refund paths. |
| OQ-27 | Resolved | No outbox/event bus. Persist notifications and system messages inside the booking-transition transaction. Socket emits/emails are best-effort after commit with redacted failure logs; clients refetch on reconnect and window focus. |
| OQ-28 | Resolved | Snapshot price/policy, currency/fees, listing identity, booked address, timezone and scheduled check-in/out terms. Current operational instructions may change without silently changing booked terms. |
| OQ-29 | Resolved | Accommodation means discounted accommodation. Refund taxes proportionally to refunded taxable line items, recompute host fees on retained host revenue, and adjust the ledger by the reduction in host payout. Full refund reverses all host payout. |
| OQ-30 | Resolved | Version cancellation previews and recompute on execution. A changed amount returns 409 REFUND_PREVIEW_CHANGED with a fresh preview field (not validation details) and requires reconfirmation. |
| OQ-31 | Resolved | Convert listing-local check-in/out times to UTC instants. Cancellation tiers use elapsed hours (24/120/168/336); complete at scheduled checkout and close reviews 14 elapsed days later. Test Berlin/Cairo DST. |
| OQ-32 | Resolved | Follow 3.6: earnings available 24 hours after check-in and paid_out after 3 days; completion opens reviews only. Upcoming is a reporting category. Ledger transitions ship Phase 5, charts Phase 8. |
| OQ-33 | Resolved | Enforce guest cancellation cutoff on server as well as UI. Withdraw requests via withdrawal; cancel unpaid holds before check-in and release nights without refund, with explicit legal transitions. |
| OQ-34 | Resolved | Block listing deletion during requests, live holds and ongoing/upcoming confirmed stays; soft-delete listings with history. Preserve confirmed stays when unlisting/suspending, forbid new acquisition while suspended, and prevent host edits clearing suspension. |
| OQ-35 | Resolved | Use compliant demo passwords Nile!Stay602 (guest), Cedar!Home602 (host), Atlas!Desk602 (admin). Seed invokes the same internal promotion operation as the CLI; no API grants admin. |
| OQ-36 | Resolved | Vendor an attributed/licensed/versioned top-1000 password list. Compare local-part/list case-insensitively; require >=10 characters and <=72 UTF-8 bytes for bcrypt. |
| OQ-37 | Resolved | JWTs identify the stable session family. Use one indexed session lookup per authenticated request, with no caching, and enforce user status. Group rotated records by device family; disconnect revoked sockets and reauthorize actions. |
| OQ-38 | Resolved | Coordinate refresh using navigator.locks; fall back to per-tab single-flight where unavailable. Keep strict server reuse detection; check whether another tab already refreshed before rotating again. |
| OQ-39 | Resolved | Use allowlist DTOs/projections even for lean reads, with toJSON defense in depth. Separate public/self profiles and test API/socket outputs for secrets and private location. |
| OQ-40 | Resolved | Verified guests may onboard and manage their own drafts before first publish grants host. Operational dashboards require host; ownership remains a separate service check. |
| OQ-41 | Resolved | Reject missing/mismatched Origin/Referer on cookie-authenticated mutations and auth entrypoints. Tests/CLI send APP_URL as Origin. Signed Stripe webhook is exempt; validate socket origins too. |
| OQ-42 | Resolved | Google takeover of an unverified account revokes all sessions/tokens, removes its password and clears all 2FA setup. Google-only users set a first password via normal password-reset email. One recent-auth middleware protects 2FA changes, backup regeneration, Google link/unlink and deletion: signed in within 10 minutes, otherwise password/Google reauthentication. Refresh does not reset this time; established 2FA is enforced. |
| OQ-43 | Resolved | Only verified users enable TOTP; pending secrets require confirmation. Challenges are single-use/rate-limited; backup codes are atomically consumed. Apply the common recent-auth rule to sensitive security changes. |
| OQ-44 | Resolved | Derive the deterministic 150–400 m public offset from listing ID plus stable LOCATION_PRIVACY_SECRET. Exact location is for host/admin/currently confirmed guests only, not completed/cancelled guests. |
| OQ-45 | Resolved | Keep the mailbox development/test-only, visibly labelled and sandbox its HTML while allowing explicit links. No production override. |
| OQ-46 | Resolved | A conversation is the listing/guest relationship; query related bookings and show active/latest context. New messages may be unmasked with a confirmed/completed booking. Persist pre-confirmation text already masked; never expose originals in previews/email/sockets. |
| OQ-47 | Resolved | Add booking_updated with status metadata and report_updated to notification types. Persist per-conversation email-throttle timestamps across restarts. |
| OQ-48 | Resolved | Unique (listingId,date,visitorHash) view records hash an anonymous first-party cookie ID and expire after 3 days; aggregate into listingStatsDaily. No availability snapshots. Past calendar dates are read-only and past reservedNights remain history. Occupancy = booked nights / (nights in range - host-blocked nights). |
| OQ-49 | Resolved | Response rate = requests answered within 24 hours / eligible requests; host cancellation rate = host-cancelled / confirmed reservations in trailing 365 days; ratings use published guest reviews. Use OQ-48 occupancy and show No data for zero denominators; test date boundaries. |
| OQ-50 | Resolved | Hide suspended users listings from discovery, preserve existing bookings and prior listing status, and restore only prior eligibility. Audit successful admin mutations with actor, reason and before/after metadata. |
| OQ-51 | Resolved | Reports require verified email, consistent with the role definition. |
| OQ-52 | Resolved | Full zero-key operation means local development/test. Production needs persistent MongoDB and SMTP for signup/recovery. Cloudinary enables uploads; without it production uploads are explicitly disabled. |
| OQ-53 | Resolved | Stripe requires the complete test-key trio; reject partial configuration. Add geocoding to runtime features; absent GEOCODER_USER_AGENT means manual pin fallback. |
| OQ-54 | Resolved | prod:local is a separate launcher that starts a disposable replica set and supplies its URI/dummy secrets to a normal production server. Production never silently falls back to memory. |
| OQ-55 | Resolved | Use resource-specific CSP for actual provider origins, necessary data:/blob: images, maps and previews. Zero keys does not mean offline; provider failures get usable states and manual location entry. |
| OQ-56 | Resolved | Seed 45 Egyptian plus 8 Berlin listings, deterministic IDs/content and clock-relative dates, with legitimate supporting bookings/inventory for roughly 150 reviews and consistent ledger/conversation records. |
| OQ-57 | Resolved | Approve matching-version @vitest/coverage-v8 for required coverage. Apply the direct-dependency allowlist and review the lockfile/transitive tree rather than requiring every transitive dependency to be listed. |
| OQ-58 | Resolved | Include Postman in CI. A small route metadata registry drives mounting/API coverage checks, avoiding Express private internals. Isolate mutable test fixtures and control provider responses in automated tests; live smoke is separate. |
| OQ-59 | Resolved | Empty-data audits use identity-only fixtures for roles. Test all applicable endpoint statuses including 202/204/402/429 and webhook failures; do not invent impossible status branches. |
| OQ-60 | Resolved | Phase 11 requires deployment configuration/docs and local production proof. Track live deployment separately; verify only with supplied account access and a passing deployed smoke test. |
| OQ-61 | Resolved | Phase 12 adds revocable opaque wishlist sharing and a read-only endpoint. Deletion uses common recent authentication plus configured 2FA; Google-only users reauthenticate with Google. Block deletion for active and upcoming stays. |


### 2026-10-22 — Phase 0 implementation decisions

- Use Node 24.22.0 / npm 11.19.1 and pin exact approved dependencies. React Router 8/jsdom 30 have newer minor-version engine requirements than the original root floor; `.nvmrc`/CI/README select Node 24. ESLint 9.39.5 matches the approved React plugin peer range; no new unapproved direct dependency was added.
- Phase 0 mounts only health/config, home and 404. Socket.IO attaches with authenticated behavior in Phase 5; no placeholder socket endpoint or future-route links are mounted.
- Production-local supplies explicit memory URI/generated secrets and dummy SMTP config; Phase 0 checks routing/configuration, not email delivery. Real production still requires SMTP.
- First npm install failed with registry DNS ENOTFOUND; the single retry succeeded. Production audit reports 0 vulnerabilities. Full install reported 19 development-tree advisories; review/fix or justify them in the Phase 10 supply-chain gate (Newman has legacy transitive dependencies); no force update applied.
- Original planning write was rejected by automatic approval review for touching AGENTS.md and lacking backup. Resolved safely: backed up SPEC/PLANS, checked each replacement, wrote only those two, verified AGENTS hash unchanged, then committed baseline 49199e2.

### 2026-10-22 — Phase 1 implementation decisions

- Universal Phase 0 gates were rerun before implementation: lint/build, 51 unit/integration/client tests, 4 E2E and 10 Postman assertions passed. The initial sandbox run denied local listeners (EPERM); approved local execution resolved the environment restriction without changing tests.
- Basic home catalogue/filter/pagination and read-only `/rooms/:id` ship to satisfy UI reachability. Phase 3 still owns date search, full detail/gallery/maps/quotes and infinite scrolling; no booking or auth controls are exposed prematurely. The original foundation empty-state assertion remains, now backed by an explicitly empty API fixture.
- Introduce secret-derived public coordinates alongside the first public reads, rather than publishing exact seed coordinates before Phase 3. Public list/detail use projections and DTOs; exact address, instructions and provider IDs remain private.
- Dates are checkout-exclusive UTC strings, limited to 366 nights; timezone conversion rejects nonexistent DST wall times and selects the earlier instant during overlaps. Cairo/Berlin transition tests document this choice.
- Seed produces 45 users (three demo accounts, 12 additional hosts, 30 additional guests), 53 listings, one future override and one future host block. No unsupported ratings/bookings are fabricated; their fixtures arrive in owning phases. Demo passwords use bcrypt cost 12 and seed/CLI share the internal admin promotion service.
- Explicit-URI startup never seeds or drops data. `seed` and `make-admin` require MONGODB_URI; only memory startup and the production-local launcher seed their owned throwaway databases. Picsum photos are clearly identified as generic illustrative demo images.
- Browser hydration now has an explicit route skeleton, and unavailable external photos show a labelled fallback. Screenshots wait for lazy images before capturing; seeded photos loaded successfully in final captures.
- Approved dependencies added: bcryptjs 3.0.3 and seed-only @faker-js/faker 10.6.0. Unversioned install initially selected legacy Faker 5.5.3, causing one failed suite run; pinning verified 10.6.0 resolved its ESM API mismatch. Mongoose 9 sanitization rejects `$text` unless the server-constructed value is explicitly trusted; strict shared input validation remains enabled.

### 2026-10-22 — Node floor housekeeping

- Reconfirmed Phase 1 before changes: lint/build, 114 unit/integration/client tests, 8 E2E and 30 Postman assertions passed. Sandbox listener EPERM was resolved by approved local execution; no code or tests changed.
- Align the root engine and lockfile metadata with the Node 24 line in `.nvmrc`: `>=24.15.0` is the actual minimum from pinned jsdom 30.1.3 and its dependencies (`^24.15.0`). Update only the runtime line in AGENTS.md and correct the obsolete README explanation. Workspace packages retain their narrower package-level declarations; root installation enforces the project floor.
- Separate commit: `chore: align Node engine floor`.

### 2026-10-22 — Phase 2 implementation decisions

- Implement cookie auth with stable session families, one indexed lookup per authorized request, immediate HTTP revocation and transactional rotation/token consumption. Socket revocation remains a Phase 5 dependency; AUTH-13 stays partial until then.
- IP rate windows use the injected clock through an express-rate-limit store; persistent account lockout/resend windows remain on User. SMTP failures log a redacted code after commit while preserving registration/reset anti-enumeration responses. Production mailbox is never mounted.
- Add `GET /api/hosting/listings/:id` as the private owner/admin editor read supporting the approved draft UI; public listing GET remains a public DTO. Private reads and mutations require verified email; partial nested updates preserve siblings, and server-owned fields are discarded before strict validation.
- Vendor SecLists/xato top-1000 at immutable revision `c205c36a445bff37f8e58a9ec829105cd4975c58` with MIT license, original bytes and hash. Add `password123` as a documented supplemental rejection without modifying upstream data. The first download used a deleted historical path; inspecting upstream contents resolved the correct revision/path.
- Approved direct dependencies: jsonwebtoken 9.0.3, express-rate-limit 8.7.1, nodemailer 10.2.1, react-hook-form 7.90.0, @hookform/resolvers 5.9.2 and zod 4.6.7. Resolver 6.0.0 failed on conflicting optional effect peers; the compatible 5.x release installed without force/legacy-peer overrides. Production audit: zero vulnerabilities.
- Browser verification uses an explicit confirmation button to avoid consuming email tokens during link previews or StrictMode remounts. Auth forms remount on path changes to remove stale strict-schema fields; logout navigates before clearing protected-page identity to avoid redirect races. Tests keep the original assertions; independent draft E2E setup no longer depends on J1.
- The shared Booking model carries full fields/indexes and price/policy/booked-address/time snapshots. Active request/hold/stay guards and historical soft deletion pass. After the user authorized a third targeted repair, child snapshot paths now set both `options.immutable` (query casting) and `.immutable(true)` (document setters); all 17 listing-write regressions pass without changing assertions.
- Expanded snapshot review found array-element updates need recursive schema handling. Use public `getEmbeddedSchemaType()` for elements and isolate booked location from the editable Listing point schema. After the user's second targeted exception, build a fresh location schema from the shared point definition instead of cloning Mongoose's separately cached positional paths. All 17 listing-write tests now pass, including unchanged original assertions, nested snapshot mutations and continued editing of listing coordinates.
- Final verification initially ran unit/integration, coverage, E2E and Postman concurrently. Startup lifecycle tests exceeded their existing 30-second limits under that load; the two redundant heavy runners were stopped. Final server test and coverage gates passed sequentially, without changing timeouts or assertions. E2E and Postman passed all 13 journeys and 77 assertions. Keep database-heavy gate commands sequential on this development machine.

## Open questions

- OQ-69 — Resolved under the final-run authorization. See the 25 November course-contract decisions above for the PDF pages, product trade-offs and revised assertion inventory.

- 2026-11-01 — OQ-52 refinement approved directly by this task: “working email provider” is Brevo HTTPS on Render or SMTP on a host permitting it; no production dev-mailbox fallback. Required boot readiness and live inbox verification are distinct. No SPEC edit made.

- OQ-68 resolved by the explicit 2026-10-26 user request — **Shared shell presentation:** apply one brand/primary/utilities layout and common mobile tab-bar behavior to Traveling, Hosting and Admin, superseding the earlier admin-sidebar/no-mobile-tabs presentation in SPEC §6. This is an authorized UI-only exception; SPEC.md is unchanged, permissions and routes remain intact, and no Phase 6/7 features are introduced.
OQ-01–OQ-61 and the 2026-10-23 role upgrade are approved. Further recommendations are recorded here after Phase 2b and remain unbuilt.

- OQ-62 resolved on 25 November 2026 in the decision log.

- OQ-63 — **Guest trip-readiness checklist**: arrival time, saved directions and essentials on the trip page, with useful progress rather than extra notifications. Recommend considering after Phase 5. Estimated 1–2 developer days including responsive UI and tests; no external service cost. Unapproved/unbuilt.
- OQ-64 — **Host turnover workspace**: per-stay cleaning/preparation tasks and a printable checklist, using the host's own account (no co-host roles). Recommend after Phase 8. Estimated 2–3 developer days; no external service cost. Unapproved/unbuilt.
- OQ-65 — **Admin saved views**: personal saved user/listing/report filters with named views, so recurring support queues are one click away. Recommend after Phase 8. Estimated 1–2 developer days; no external service cost. Unapproved/unbuilt.
- OQ-66 — **Admin change comparison**: a readable field-by-field audit diff and a reason template picker for routine moderation, without bulk actions or impersonation. Estimated 1–2 developer days; no external service cost. Unapproved/unbuilt.

- OQ-67 resolved 2026-10-23 — **Photo-source access:** the user chose “Wait until Openverse access is restored.” Keep the requested Pixabay/Openverse provider order; no Wikimedia fallback, additional provider attempt or automatic monitor is authorized by this choice. Resume acquisition after restored access is confirmed. Phase 3 remains unstarted until the required seed review is complete.

Estimates assume one developer, existing components and automated tests; they are planning ranges, not delivery commitments. None of OQ-63–66 is included in Phase 2b or implemented.

## Blockers

- 2026-12-17 — The deployment correction is pushed on `main` as `49bd929`; GitHub run [50089322481](https://github.com/SaifHassann/ebd-bnb/actions/runs/50089322481) is still running its E2E step with no failures reported. Render is configured for deployment after checks pass, so watch for the new build after CI completes. User reports Render's Environment values are set; local production config validation and read-only Atlas check pass. Render dashboard access is unavailable in this session, so live service state cannot be confirmed directly. Do not reseed `ebdnb`.

- 25 November 2026 — A repeat release crawl and the browser suite both measured the listing calendar at 657–658 px in a 375 px viewport for the host and administrator. Its screen-reader labels were positioned against the page. The buttons now contain those labels, the calendar retains its own horizontal scroll, and dates start unselected. A real Chromium measurement confirmed a 375 px document around a 343 px scroll panel with 672 px of calendar content. The hosting journey now checks the loaded grid, initial selection and both widths.

- 25 November 2026 — The production coverage run surfaced a 30-second seed CLI deadline and an absent overall rating in seeded reviews. The seed now preserves installed collection indexes across repeat loads and selects fixture ratings using the length of the score sequence. Production coverage checks all 150 ratings. Separately, a browser runner's POSIX group signal reached MongoDB before its owner finished cleanup. Isolating the daemon's process group removed the diagnostic in a paired exercise. The regression fixture prepares its real database in a setup hook, then times shutdown under the usual test limit.

- 25 November 2026 — In the cumulative Ubuntu run, the wizard stayed on Property after the autosave returned 200, a role sweep reached its original 90-second limit, and a subsequent Playwright worker reused a fixture email. The admin browser also received a 200 and began loading its dashboard after the URL assertion expired. The wizard now accepts Continue during autosave and serializes the explicit save. A browser regression holds the real PATCH open while the user clicks. Role fixtures are unique per worker and exercise repeated destinations through the existing data router, with direct-address entry points retained. Browser login checks additionally require the actual HTTP 200. All original assertions, timeouts and ten route-audit role runs remain. The affected journeys passed first in the fresh full browser pass. All three hosting tests, seven role tests and three booking tests passed.

- 25 November 2026 — A second clean Stage 2 Newman run reached the actual ten-login limit during a role switch. The remaining nine failures followed from the missed administrator login. The collection previously timed the window from a client pre-request callback. Its login listener now reads the server’s remaining-attempt and reset fields, waiting through the actual window before issuing the next login. All response assertions and the application limiter are unchanged. The complete rerun passed all 401 requests and 547 assertions, including the previously throttled administrator sign-in and all ten dependent checks.

- 25 November 2026 — The initial Phase 12 full backend run overlapped a Chromium crawl and source changes. A repeated startup deadline prompted a timed startup trace. Automatic temporary-database startup now avoids a second photo pass, empty-database drop and per-index replication waits. The seed uses the same rating aggregation as normal review publication. Calendar, payment, pricing and startup limits retain their existing assertions. Full candidate verification runs against a separate, fixed checkout.

- 2026-11-25 — Stage 1 local diagnostics. A root suite running during socket-auth changes recorded four 30-second connection waits. The committed candidate passed the complete hosted backend coverage suite. The unchanged five-test messaging scenario passed in isolation on this Mac, and both unmodified HTTP/socket transports passed a direct loopback check. Successful socket connection waits now surface transport/authentication errors immediately; the original assertions and timeout remain in place. Backend Vitest ignores the newly adjacent operator environment file through the [Vite envDir setting](https://vite.dev/config/shared-options#envdir). The nine socket tests subsequently passed together through the normal macOS workspace command. The complete macOS root suite on commit `36c18b4` passed all 914 backend tests and 37 frontend tests, including the nine socket tests. The local diagnostic is resolved.

- 2026-11-25 — After the complete clean Linux workflow passed, the independent root test measured a 998.99 ms interval between two mocked geocoder calls (1,000 ms minimum). The adapter had recorded its start time before URL and request construction and assumed one timer wakeup was sufficient. It now waits on a monotonic deadline set after the preceding attempt finishes, including failed calls. The untouched geocoding test passed five consecutive fresh Ubuntu invocations. Lint passed. The complete Ubuntu universal gates passed on this correction at 02:09:50 UTC.

- 2026-11-25 — The first clean rerun after browser cleanup passed the unchanged dated-search threshold (p95 211.63 ms), then the occupied-port startup test timed out after 40.9 seconds because it built and seeded a database before binding the port. Startup now reserves the port before database work and returns 503 during initialization. An added regression verifies startup requests stay unavailable and the port is released if database setup fails. All six startup tests passed together in 20.7 seconds on Ubuntu with the original limits. The focused browser cleanup check also passed eight journeys and left zero temporary database directories.

- 2026-11-24 — The isolated Ubuntu browser run passed the first 26 journeys across eight spec files. Subsequent servers could not start. A standalone MongoDB startup reproduced WiredTiger error 122, “Disk quota exceeded,” in the same temporary filesystem. Playwright's default process-group kill left the previous servers' database directories behind. The runner now requests graceful API shutdown, gives each spec a private temporary directory, and cleans that directory after Playwright exits, including failed starts. All original browser assertions and timeouts remain.
- 2026-11-24 — Final Linux baseline, first repaired coverage pass. The existing 50-request dated-search benchmark recorded p95 799.85 ms against its 300 ms limit. The simultaneous fresh macOS root suite recorded 145.98 ms for the same benchmark. The Linux result coincided with host dependency replacement and host tests. Isolate and profile the request on Ubuntu, retain the threshold, and rerun the cumulative gates before the Stage 0 checkpoint.
- Resolved search timing — With the host suite finished, a 30-request Ubuntu profile returned 218,540-byte responses at p95 93 ms. The official unchanged 50-request test in a second clean, isolated Ubuntu coverage run passed at p95 169.85 ms. The root macOS suite passed 908 server and 37 client tests.

**Historical course audit, 24 November.** The restored version had incompatible folder names and authentication contracts. The final-run matrix and OQ-69 above record the remediation and current evidence. The team and TA own the outstanding identity, approval and submission items.

Current Phase 11 state: **no active blocker**. The new seed timeout has a focused passing repair (13/13 affected tests); the complete 908-test server suite, all 66 E2E, Postman, build, production smoke, documentation checks and Ubuntu CI now pass. The Postman example exporter now handles CSV/calendar/plain-text and explicitly omits binary image bytes. Historical Phase 10 state: **no active blocker**. The approved upload fixture correction passes all 497 security tests; coverage passes at 96.66% overall /97.08% services. Three complete consecutive full-suite runs pass on the corrected source. The following entries preserve resolved failure and approval history; neither invalid stability attempt counts toward the three-pass streak.

- Resolved 2026-11-01 — The awake-machine stability attempt exposed a first failure in the existing mobile notification/inbox recovery test. The trace records the injected inbox 500 at 03:51:56.663 UTC, followed by a real 200 only 101 ms later: removing the interceptor before Playwright clicked Try again let the intentional socket-connect invalidation recover automatically and detach the button. Preserve the outage through all background requests until a captured real retry-button click, then assert the real 200 and visible conversation list. All original assertions and the 30-second timeout remain; focused verification passes all three messaging journeys (the repaired case takes 7.2 seconds). The failed round is excluded and archived at `.cache/phase10/stability-interrupted-retry-fixture/`, with its exact trace at `.cache/phase10/messaging-retry-failure/`. The restarted streak passes all three complete rounds; this exact retry journey passes in 7.4, 8.2 and 9.1 seconds. No partial round counts.

- Resolved 2026-11-01 — First frozen-source stability attempt was interrupted by macOS **Clamshell Sleep** at 03:18:56 +0100 (1,906 seconds), followed by repeated maintenance sleeps. Unit/integration/client passed 882 +37 and Newman passed 370 requests/496 assertions, but the browser webServer exceeded its unchanged 120-second startup deadline. The invalid round counts as zero consecutive passes; its logs, source fingerprint and power evidence are preserved in `.cache/phase10/stability-interrupted-clamshell/`. No source/test change is justified by this environmental interruption. Restart the entire three-round sequence only with an awake machine and a process-scoped system-sleep assertion; do not reuse partial results. The fresh sequence began at 03:32 UTC with `caffeinate -is`; `pmset -g assertions` confirms both PreventSystemSleep and PreventUserIdleSystemSleep are active. That historical attempt used fingerprint `46ebadc73f08f7953f8c845f9bd5108bd4696687bdf994a6d19487493614cb0b`; the later retry-fixture repair produces the final fingerprint recorded in the successful three-run report.

- Resolved after explicit approval, 2026-11-01 — Phase 10 new multipart regression fixture failed twice before reaching the upload middleware: first no PNG/JPEG fixture existed (fixtures are WebP), then URL `.pathname` retained `%20` for workspace spaces. A read-only existence probe proves encoded path absent and `fileURLToPath` path present. Prepared `.cache/phase10/upload-fixture-path.patch` imports the standard Node helper and changes only the attachment path; all rejection and persistence assertions remain. The AGENTS two-attempt guard paused this test until the explicit approval below; the approved correction and all 497 security cases now pass.
- Historical handoff before approval, 2026-11-01 — All independent Phase 10 checks were complete. The remaining sequence was: apply the prepared upload path patch, run the complete security suite and server coverage, freeze source/dependencies and run `npm run test:stability` for three complete consecutive passes, update counts/evidence, then make the required local phase commit. The paused test has not been retried or silently omitted from a claimed full suite.
- 2026-11-01 — Retry exception received: the user answered “Approve correction and rerun.” The exact prepared path patch is applied and verification has resumed; leave the historical failed attempts above intact. The approved security run, complete coverage and all three full stability rounds subsequently pass; the final phase commit follows those actual results.

- Resolved 2026-10-26 — Phase 9 security error-state verification reached the two-attempt guardrail. The first retry-policy edit missed the single-line `useSecurity` query; the user approved explicitly setting `retry: false`. That alone did not resolve the failure: the trace proved a cancelled StrictMode request consumed the one-use 500 interceptor before the remount received a real 200. The user then approved retaining the outage through the error assertion and removing that exact handler before Try again. Every assertion remains, and real API recovery now passes. Separately, the added Escape check exposed native cancel propagation between portaled dialogs; stopping propagation preserves the pending action. The client regression, full J10 mobile/axe journey and four foundation checks pass.

- Resolved 2026-10-26 — Phase 9 Postman login-pacing scripts timed out on two runs despite all 350 requests/456 assertions passing. Power logs confirmed maintenance sleep and lid-open wake, matching missed cron executions and a 55.2-second request stall. Work paused under the guardrail; the user explicitly approved the unchanged collection under `caffeinate -i` and keeping the Mac awake. The final run passes 350 requests, 456 assertions and 356 prerequest scripts with zero failures in 2m 14.2s; assertions and the 65-second timeout are unchanged. The earlier CryptoJS sandbox-name collision was separately resolved with a scoped helper.

- Resolved 2026-10-26 — Phase 9 lint twice reported `no-unexpected-multiline` because Prettier separated `request(app)` from `[method]`. Work paused under the guardrail, then the user explicitly approved assigning `request(app)` to a local `client` variable before the dynamic method call. The fix preserves all assertions; lint/lint:ui and the complete security integration suite pass.

- Resolved 2026-10-26 — Phase 8 J7 selection reached the two-attempt limit. The richer seed adds a second eligible guest, so the original global Review guest locator was ambiguous. The first repair incorrectly scoped by `article`; screenshot/source confirmed pending reviews use `Card`’s default `div.ui-card`, with Nour Adel and Nile View Apartment visible. The user explicitly approved scoping `.reviews-grid > .ui-card` by the exact Nour Adel heading while retaining the listing-name and every double-blind/publication/response/report assertion. Both review journeys now pass (53.9 seconds; J7 13.2 seconds). Both hosting journeys also pass after their separate exact-title selector correction. No assertion was weakened, skipped or removed.

- Resolved 2026-10-25 — Phase 5 J2 timed out twice waiting for Reserve. The trace established that date entry started on the home search before the lazy listing route finished. The user explicitly authorized the confirmed repair: assert the exact destination listing heading before date entry. The unchanged payment, privacy, cancellation and receipt assertions now pass (J2 + J5, 12.8 seconds); no assertion was weakened or removed. Controlled trip fields also retain edits while URL navigation is pending.

- Resolved 2026-10-24 — Phase 3 J2 exact filter-label lookup: after two failures, the user explicitly authorized applying the confirmed repair and continuing in order. Separate label/select associations fixed the unchanged test. The cumulative 26-test E2E suite, including all seven role tests, is green. No test assertions were weakened.
<!-- Failure, diagnosis, what was tried (max 2 attempts), what is needed to unblock. -->

- Resolved by independent queries 2026-10-24 — The specific Openverse `country cottage` query timed out twice with zero response bytes after 30 seconds, including a curl retry. Do not retry this query. Other property searches and Flickr source-license reads succeeded; continue independent lodging/property queries and keep all cached candidates/review decisions. The completed 76-photo set meets the count and type-coverage gates without this optional query; no further retry is needed.

- Resolved 2026-10-22 — Original Phase 2 booking snapshot immutability regression: dotted updates bypassed immutable parents, and marking child paths with `.immutable(true)` alone failed a second run. Work paused under the two-attempt guardrail; read-only diagnosis found that Mongoose query casting reads `options.immutable`, while `.immutable(true)` sets the document setter flag. The user explicitly authorized the third targeted repair and verification. Setting both flags passed all 17 original listing-write tests, including unchanged mutation assertions, plus the cumulative suite.
- Resolved 2026-10-22 — Expanded nested snapshot regression: coordinate-array updates (`bookedTerms.location.coordinates.0`) still mutated booked location after two recursive repair attempts. Work paused under the guardrail; read-only diagnosis found that `pointSchema.clone()` copies its positional-path cache independently of its array element. The user explicitly authorized the targeted third nested repair and final verification. Replacing the clone with `new Schema(pointSchema.obj, { _id: false })` preserves shared validation while building consistent, isolated paths. All 17 listing-write tests pass, including nested immutability and editable listing coordinates. No assertions were weakened or removed.

- Resolved 2026-10-24 — Anonymous Openverse acquisition: the original two HTTPS attempts timed out on 2026-10-23 and the user chose to wait. On 2026-10-24 the user explicitly authorized rechecking access and finishing in order; the API returned results and downloads succeeded. The prepared downloader's separate 401 was diagnosed as its unsupported anonymous page size and fixed to 20. Photography review/assets/credits/storage integration is complete and verified in the seed review table above; Phase 3/4 still require their own implementation and gates.

## UI audit

Verification note: the first cumulative UI-era browser run found the old filter assertion looking for “Show 1 places”. The shared formatter correctly renders “Show 1 place”; the test now asserts that exact singular fixture label, preserving the filter, URL, pricing, accessibility and gallery checks. No business assertion was removed. The new state test initially selected a hidden notification-dialog loading indicator; it now scopes the loading assertion to the page main region. The first cumulative run passed 37/39 tests, and focused rechecks passed both corrected cases and their companion tests. After the final map/support-spacing refinements, all nine search/state/booking/hosting tests passed again; the mobile map test additionally verifies that all eight price markers lie inside the visible map.

Requested 2026-10-26; complete. Capture inventory: `e2e/ui-routes.js`; runner: `scripts/ui-audit.js`; evidence destination: `docs/screenshots/ui-audit/{before,after}/`. All 675 before and all 675 final after captures have been visually inspected, including each role/viewport cell on all 45 contact sheets. All six before/after shell comparisons and 16 supplemental state captures have also been inspected. All 32 high/medium findings below are fixed. One low-priority map-label finding is deferred with a scope reason.

Baseline PASS: lint, 305 server / 24 client tests, 31 cumulative browser journeys including all seven role tests, 181 Postman requests / 246 assertions and production build. The initial browser run exposed two existing timing failures in `bookings.spec.js`: check-in was lost when checkout was entered before a URL navigation settled; the sent-message text assertion also matched the still-clearing composer. The first repair changes trip controls to field patches, preserves pending URL edits, and adds explicit retained-date and empty-composer assertions before the unchanged journey/masking assertions. All three booking journeys passed on recheck (J2/J5 12.9s, J4 17.5s, guidebook/support 11.5s); the earlier 29 passing journeys and focused frontend/lint recheck remain valid. Before captures were taken from this repaired baseline, before UI style changes.

| Route / role | Viewport | Issue | Severity | Fix | Disposition |
|---|---|---|---|---|---|
| `/`, all roles | 375 / 768 / 1280 | Catalogue heading touches the search card; header logo and content gutters do not align; hero and catalogue use unrelated spacing | Medium | PageContainer / Section / shared gutters and heading gap | Fixed |
| `/`, `/s`, all roles | 375 / 768 / 1280 | Search guest summary says “1 guests” | Medium | shared count/plural formatter | Fixed |
| `/rooms/:id`, all roles | 375 / 768 / 1280 | “Show all photos” button touches the gallery edge; page/section headings use a different weight and scale from catalogue/workspaces | Medium | Stack / shared heading scale and action gap | Fixed |
| All Traveling routes, signed-in roles | 375 | Avatar wraps onto a second header row; mode switch and bell are undersized. Header and body use different gutters. | High | One shared shell grid, compact labelled utility controls and common gutters. | Fixed |
| `/s`, `/rooms/:id` | 768 | Listing detail exceeds the viewport by 12 px; split search/detail columns are too narrow for their controls. | High | Collapse to one column until there is room for usable forms and maps. | Fixed |
| `/book/:listingId` | 375 | Native date fields overlap each other and extend beyond their card. | High | FormRow stacks below tablet width; controls get min-width: 0. | Fixed |
| `/trips` (all tabs), `/account/payments`, `/notifications`, `/hosting/listings` | All | Empty-state descriptions are absent because callers supply `message` while EmptyState reads only children. | Medium | Render both supported inputs through the shared illustrated empty state. | Fixed |
| `/trips/:id/receipt` | All | Print toolbar touches the receipt card; card padding and heading scale differ from other booking screens. | Medium | PageContainer/Inline/Card and shared header spacing. | Fixed |
| `/trips`, `/trips/:id`, receipt, payments, notifications | All | ISO stay dates, locale-dependent timestamps and inconsistent plurals appear together; notification action touches timestamp. | Medium | Central date/count formatters and wrapping action spacing. | Fixed |
| `/login`, `/signup`, `/forgot-password`, `/reset-password` | All (especially 768) | Intro title/subtitle touch; form heading has an oversized gap; tablet two-column forms leave narrow name fields. | Medium | PageHeader, 16 px form gaps, Card; keep auth columns stacked until desktop. | Fixed |
| `/verify-email`, `/verify-required`, `/access-denied`, 404 | All | Sparse state pages lack a visual cue and use unrelated title sizes/gutters. | Medium | Shared PageHeader and meaningful mail/shield/map icons; preserve recovery links. | Fixed |
| `/dev/mail` | All | Warning box touches refresh button; empty description absent; timestamp style differs from booking/admin. | Medium | Page/Stack spacing, shared EmptyState and formatter. | Fixed |
| `/photo-credits` | All | Raw Markdown has no shell, h1, browser title or back link; attribution links are not interactive. | High | Present the existing attribution in the Traveling shell; retain plain-text delivery for non-HTML clients. | Fixed |
| `/hosting` and every `/hosting/*` screen | 375, 768 | Logo/navigation/utilities occupy different rows and positions from Traveling; no shared mobile tab bar; badges and focus/active treatment differ. | High | Shared shell and nav-config; same positions and mobile behavior, preserving Hosting identity and permissions. | Fixed |
| `/admin` and every `/admin/*` screen | All | Admin sidebar/topbar split moves utilities; mobile navigation wraps above an extra bar. Heading weight, buttons, fields, cards and empty states differ from other shells. | High | Shared shell, nav-config and component styles; responsive bottom tabs with all five destinations. | Fixed |
| `/hosting/listings`, new/edit wizard (all nine steps), guidebook | All | Form labels touch previous controls; card padding varies; mobile page actions sit beside titles; title/section/card hierarchy is inconsistent. | Medium | PageHeader actions wrap; Card + FormRow + Stack; fixed 16 px field and 24 px heading gaps. | Fixed |
| Wizard amenities/settings, admin settings, search filters | 375 | Native checkboxes are tiny (roughly 13–18 px) and labels wrap into tight columns. | High | 44 px real input targets, single-column mobile checks and consistent focus styling. | Fixed |
| Wizard photos and review | All | Empty photo area lacks an illustration; review data runs together, missing draft values show punctuation and “— guests”. | Medium | Shared EmptyState, grouped review summary with explicit unset labels and count formatting. | Fixed |
| `/hosting/listings/:id/calendar` | 375 | Night labels and prices truncate; day buttons are narrower than 44 px. | High | Readable minimum-width calendar in a labelled keyboard-scrollable region; full labels and scroll hint. | Fixed |
| Host calendar, admin users/listings/user tables | 375 | Table controls/links are undersized; local horizontal scrolling has little visual guidance. | Medium | Shared target sizing, labelled scroll regions and a concise scroll hint. | Fixed |
| `/rooms/:id`, `/s`, wizard location, trip map | 375 | Calendar dates, map zoom/attribution/markers and carousel controls are below 44 px. | High | One month per row, shared IconButton geometry and accessible Leaflet control sizing. | Fixed |
| All routes and loading/error branches | All | Browser tab title stays generic; loading detail screens can lack h1, nested ErrorState adds a second h1. Guard errors render flush to the window edge. | High | PageHeader owns title; PageContainer and one h1 in every data state; ErrorState uses h2. | Fixed |
| All routes | All | Independent CSS margins/padding include off-scale values and conflicting page widths; no automated UI contract exists. | Medium | Document tokens, refactor onto primitives, lint spacing and crawl every route on mobile. | Fixed |
| Traveling footer, all routes | 375 | About link/arrow wraps awkwardly, credits and tagline have uneven spacing and small targets. | Medium | Shared container/Inline spacing and 44 px links; move desktop story action here to keep utility order fixed. | Fixed |
| Wizard photos, guest/host/admin | 375 / 768 | Upload/card contents push the page to 474/790 px; existing caption controls are only 26 px high. | High | Shrinkable fields/cards, shared Input for captions, one-column mobile photos. | Fixed |
| Catalogue categories | 375 | Enlarged targets still shrink category text into clipped pills. | Medium | Prevent chip flex shrink; keep full labels in the existing horizontal scroll row. | Fixed |
| Wizard steps | 375 / 768 | Active later steps are outside the visible horizontal step strip. | Medium | Scroll the step strip to the active step without moving the page. | Fixed |
| Host calendars | 375 | A stacked generic toolbar separates previous/next controls from the month; multi-listing table lacks a scroll hint. | Medium | Inline month navigation, shared short date labels and explicit local-scroll guidance. | Fixed |
| Hosting loading state | All | A bare skeleton collapses to zero width in a flex page because of automatic margins. | Medium | Shared full-width boot skeleton; settled-capture helper waits for redirect/query rendering. | Fixed |
| Auth/credits card titles; listing/reservation/User 360 headers | All | Nested card titles retain section sizing; standalone eyebrows have a different title gap. | Medium | Shared card heading scale and PageHeader eyebrow prop; Stack for confirmation feedback. | Fixed |
| `/s` map toggle | 375 | A map initialized while hidden retains zero-size geometry; markers bunch at the top-left and tiles leave a gray area. | High | ResizeObserver invalidates Leaflet size and fits initial bounds on first visible size; E2E checks all eight markers fit inside the map. | Fixed |
| `/trips/:id`, support panel | 375 | Cancel and contact-support buttons touch after wrapping onto separate lines. | Medium | Shared Inline wraps the action group with an 8 px gap. | Fixed |
| `/s`, dense city map | 375 | Price labels for nearby properties overlap at the initial fit-to-city zoom. | Low | Existing zoom/pan and the List toggle expose the full prices and destinations. Automated label collision handling or marker clustering changes map interaction and is outside this no-new-features pass. | Deferred — retain current map behavior; consider with future search work. |

Audit method: 45 route/view cases × 5 identities × 3 widths = 675 viewport captures, plus three session-error references. All 45 contact sheets were visually inspected, including role redirects and wizard steps. Original repeated anonymous reloads triggered the normal 60/minute refresh limiter; the 72 affected visitor captures were retaken with one load per route and viewport resizing. Rate limits remain unchanged. The resulting guard-error screenshots are retained as state evidence. Full-document DOM measurements accompany each image; visual state and below-fold checks supplement the route crawl during verification.

Final gates: lint (including `lint:ui`) PASS; formatting PASS; 305 server tests across 29 files and 31 client tests across 11 files PASS; Postman 181 requests / 246 assertions PASS; production build PASS. All 39 cumulative browser tests pass, including all seven role tests and six UI-contract tests. Final supplemental-state rerun: 2/2 PASS (including photo captions, calendar range fields and Admin save controls). Production screenshot command PASS and health/config/listings smoke 3/3 PASS. The zero-key production run logs expected unavailable email-provider deliveries; browser journeys and smoke remain successful.

Final measurement comparison: horizontal overflow fell from 11/675 captures to 0/675; missing/extra h1 from 15/675 to 0/675; undersized-target mobile cases from 220/225 to 0/225. All final captures have exactly one PageContainer, one h1 and a meaningful tab title; zero browser page errors. The route inventory includes guards, alias redirects, all nine wizard steps and the three trip tabs. State evidence explicitly exercises loading → empty → error → retry, account-session error, password-reset confirmation, modal controls and below-fold map/calendar/quote/footer content.

### Phase 6 UI extension — complete

All new pages use the established layout primitives. The route inventory adds 12 destinations/tab states, bringing the mobile crawl to 57 × five identities. The original 1,350-image UI pass remains historical evidence; Phase 6 adds the five explicitly requested surfaces at 375 and 1280 px in `docs/screenshots/phase6/`, with a production-local DOM measurement manifest.

| Route / role | Viewport | Check / issue | Severity | Fix or evidence | Disposition |
|---|---|---|---|---|---|
| `/rooms/:id#reviews`, public/signed in | 375 / 1280 | Overall/category scores, cards, Show all, author links, report dialog | — | ReviewSection, Card, Stack, shared modal; J7/retry/axe tests | Automated checks and both production captures passed |
| `/trips/:id/review`, eligible guest; `/hosting/reviews/:id`, eligible host | 375 / 1280 | Directional fields, private receipt, publication feedback and window state | — | PageContainer/PageHeader/FormRow; actual two-identity J7 | Automated checks and both production captures passed |
| `/wishlists/:id`, owner | 375 / 1280 | Cards/map, heart state, rollback, rename/remove/delete | — | Shared cards and map, optimistic query snapshots; wishlist journey/axe | Automated checks and both production captures passed |
| `/users/:id`, all roles | 375 / 1280 | Public-only fields, initials/photo, badges, received reviews and host listings | — | Shared Avatar/ReviewSection; account/profile browser checks | Automated checks and both production captures passed |
| `/account`, all signed-in roles | 375 / 1280 | Five working destination cards, accessible mobile Profile tab | — | Shared page/card/grid/inline primitives; account journey/axe | Automated checks and both production captures passed |
| `/account/login-security`, signed in | All | Logout navigation competed with the auth guard | Medium | Guard alone owns the login return redirect; account E2E checks logout and API 401 | Fixed, browser check passed |
| Home → `/rooms/:id`, signed in | All | Broad test heading matched the outgoing home card; check-in was entered before listing navigation completed | Medium | Wait for listing URL and h1 before input; preserve every date/payment assertion. Separately consume pending URL edits after commit, with two regression tests. | Fixed; 33 client tests and all three booking journeys passed |
| `/rooms/:id#reviews`, public/signed in | 375 / 1280 | Communication label touched its rating meter | Low | Widen the label column from 112 to 136 px; re-inspect both production captures | Fixed; both refreshed production captures inspected |
| `/wishlists/:id?page=…`, owner | All | Removing the last stay on a later page hid pagination while earlier saved stays remained | Low | Keep pagination for nonempty totals and provide a return-to-first-page link on an empty page | Fixed; final wishlist journeys, 33 client tests and UI lint passed |

Full-page mobile evidence uses a viewport tall enough for the document so the fixed tab bar appears at the bottom of the capture instead of covering a field midway through the image. DOM contract checks still run at the standard 960 px height first; no product CSS is altered for screenshots.

### Phase 7 UI extension — complete

| Route / role | Viewport | Check / issue | Severity | Fix or evidence | Disposition |
|---|---|---|---|---|---|
| `/inbox`, `/inbox/:conversationId`, participant | 375 / 1280 | List/thread/stay context, masked previews, seen receipts and unread sync | — | Shared InboxPage/MessageThread, layout primitives; J6 | Crawl passed; production captures measured and inspected |
| `/hosting/inbox/:conversationId`, actual host | 375 / 1280 | Guest profile, reservation actions, quick-reply and schedule previews | — | Server viewerRole controls panel; original reservation review retained | Crawl passed; production captures measured and inspected |
| Bell dropdown, all signed-in roles | 375 / 1280 | Latest10, mark-one/all, bounded scroll, preferences link | — | Existing notification foundation extended | Crawl passed; production captures measured and inspected |
| `/account/notifications`, self | 375 / 1280 | Three persisted email choices, security always on, feedback/error | — | Shared page/card/form controls | Crawl passed; production captures measured and inspected |
| `/hosting/quick-replies`, verified host | 375 / 1280 | CRUD, supported placeholders, actual conversation preview | — | Host-tool browser journey passed | Crawl passed; production captures measured and inspected |
| `/hosting/scheduled-messages`, owner | 375 / 1280 | Upcoming/history, cancellation and explicit suppressed state | — | Host-tool browser journey passed | Crawl passed; production captures measured and inspected |
| `/hosting/scheduled-messages?tab=history` | All | History query initially ignored on direct navigation | Medium | URL-backed tab plus browser reload assertion; final crawl includes the actual History view | Fixed; HST-8 reload and final crawl pass |
| Shared browser title | All | Legacy UI-state expectation omitted required unread prefix | Low | Assert exact API-reported count plus original page title | Fixed; both UI-state tests pass |
| Shared Inbox navigation | All | CSS count became part of the accessible link name | Medium | Stable explicit aria-label; utility still announces unread count | Fixed; J6 and seven role tests pass |
| Shared toast | All | Default success text contrast 4.25:1 | Medium | AA success/info/warning/error text colors | Both original wishlist journeys passed |

Final production-local smoke passes health/config/listings and all 12 refreshed captures meet one-container/one-h1, no-overflow and 44 px-target measurements, with zero browser page errors. All ten requested captures and the additional scheduled-message pair were visually inspected. Inspection found an unnecessarily tall host conversation list; the desktop list is now a bounded, keyboard-focusable scrolling pane while mobile keeps its stacked thread and context. The final captures verify the repair. Email layouts pass width/link-target measurements for 42 captures; both contact sheets were inspected. No high or medium Phase 7 UI findings remain open.

### Phase 10 UI audit — complete

| Surface / condition | Evidence | Status |
|---|---|---|
| Stored user HTML in listing/editor, inbox, profile, review/response, reports, notifications and email | `e2e/security-xss.spec.js`: real persisted script/image payloads remain literal text | Passed |
| Mailbox HTML boundary | All 42 template/payload cases plus real mailbox and adversarial iframe; no script/same-origin permission, no unreviewed HTML sinks | Passed |
| Complete route/role/data/width matrix | `route-audit-empty.spec.js`, `route-audit-seeded.spec.js`; [full 75 × 20 table](docs/qa/route-audit.md) and raw per-cell records | 1,500/1,500 passed; zero application console/runtime errors, unexpected network failures or dead controls |
| Accessibility and data states | Existing J11 home/search/detail/checkout/wizard axe, UI-state and full feature journeys retained | Three consecutive cumulative browser suites pass 66/66 each; zero serious/critical axe violations |
| Production screenshots | `npm run screenshots`; final six representative home/host/checkout/receipt/admin captures visually inspected | Passed after image-loading and full-page mobile export corrections; normal route geometry remains separately verified |

### Phase 9 UI audit — complete

| Route/state | Viewports / identities | Verification and disposition |
| --- | --- | --- |
| `/login`, `/signup`, Google configured/unconfigured | 375/1280, visitor | Native GIS component reads runtime config; hidden-provider client test passes; mocked SDK loading/error/retry tests pass; real consent uses manual SETUP_KEYS instructions |
| `/login/2fa`, challenge and missing/expired challenge | 375/1280, visitor | Separate page and one h1/container; J10 checks no authenticated cookies before TOTP, wrong code and valid TOTP; route added to five-role crawl; both production captures inspected |
| `/account/login-security`, QR and backup codes | 375/1280, verified guest | J10 passes actual QR enrollment, copy, .txt contents, code dismissal, regeneration and disabling; one-time material stays in component memory; recent prompt passes mobile geometry/axe and Escape preserves the underlying action; both card captures inspected |
| `/account/login-security`, devices/password/recent auth | 375/1280, guest | J10 passes second-device revocation, access/refresh rejection, current-device revoke and password change; recent prompt is portaled outside forms and stops submit propagation; sessions captures show desktop and mobile devices |
| `/account/login-security`, loading/error/retry | 375, host | Loading/error/retry now pass with a persistent simulated outage, then real API recovery; cancelled StrictMode requests cannot consume the outage |
| `/admin/users/:id`, safe status/recovery | 1280, admin | Actual reset after recent-auth prompt, retained reason, persistent success, all-session revoke, mandatory email and exact action/target audit-cell assertion pass |
| Five requested screenshot states | 375/1280 | All ten production-local captures measured and visually inspected; Google SDK/config locally mocked, all factor/session operations use the real API. Tall mobile card framing was corrected so fixed navigation and offscreen skip links do not overlap the captured content. Manifest records disposable credentials and zero page errors |

Evidence: [Phase 9 screenshot manifest](docs/screenshots/phase9/manifest.json), [all mobile/desktop image links](README.md#advanced-login-and-security-phase-9). Measurements run at the normal 960 px viewport height before expanding the capture canvas. No high or medium Phase 9 UI findings remain open.

### Phase 8 UI audit — complete

| Route / identity | Widths | Verified behavior | Capture evidence / status |
| --- | --- | --- | --- |
| `/hosting`, host | 375 / 1280 | Direct request/arrival/departure/message/review actions, countdown and computed progress | [375 px](docs/screenshots/phase8/host-today-375.png) · [1280 px](docs/screenshots/phase8/host-today-1280.png); measured and inspected |
| `/hosting/earnings`, host | 375 / 1280 | Patterned monthly bars, labelled axes, table/CSV, exact ledger totals and simulated-payout label | [375 px](docs/screenshots/phase8/earnings-375.png) · [1280 px](docs/screenshots/phase8/earnings-1280.png); measured and inspected |
| `/hosting/insights`, host | 375 / 1280 | 30/90-day and listing controls, retained-night metrics, fixed 0–5 rating scale and table alternatives | [375 px](docs/screenshots/phase8/insights-375.png) · [1280 px](docs/screenshots/phase8/insights-1280.png); measured and inspected |
| `/admin`, admin | 375 / 1280 | Defined KPIs, patterned charts/tables and working workspace navigation | [375 px](docs/screenshots/phase8/admin-dashboard-375.png) · [1280 px](docs/screenshots/phase8/admin-dashboard-1280.png); measured and inspected |
| `/admin/analytics`, admin | 375 / 1280 | Inclusive date filters, chart/table/CSV reconciliation and tested no-data state | [375 px](docs/screenshots/phase8/analytics-375.png) · [1280 px](docs/screenshots/phase8/analytics-1280.png); measured and inspected |
| `/admin/users/:id`, admin | 375 / 1280 | Existing foundation plus booking actions, payments/refunds, filed/against reports and audited support note | [375 px](docs/screenshots/phase8/user-360-375.png) · [1280 px](docs/screenshots/phase8/user-360-1280.png); measured and inspected |
| `/admin/reports`, admin | 375 / 1280 | Open/resolved seed cases, filters and table; J9 verifies target context, reversible actions and notification | [375 px](docs/screenshots/phase8/reports-queue-375.png) · [1280 px](docs/screenshots/phase8/reports-queue-1280.png); measured and inspected |

All 14 final production captures have exactly one PageContainer and h1, no horizontal page overflow, no undersized actionable targets and zero browser page errors. The mobile tables have keyboard-focusable horizontal scrolling; each chart offers a labelled data table, and report pages expose CSV exports. The 370-route crawl and 375/1280 shell-position checks pass. Visual review fixed shared table padding, distinct bar patterns, a fixed 0–5 rating scale with visible points, desktop host-tab wrapping, small conversion-rate precision and adjacent User 360 link spacing. No Phase 8 visual findings remain open. J7’s approved test-selector repair also passes; its diagnosis and resolution remain in the repair history.

## Route audit (Phase 10)

The executable matrix is 75 built route/view cases × visitor/unverified/guest/host/admin × seeded/identity-only data × 375/1280 px (1,500 cells). All ten role/dataset tests pass in the same cumulative run; `npm run audit:routes` validates all unique cells and generates the [full 75 × 20 table](docs/qa/route-audit.md). Per-cell evidence in `docs/qa/routes/` records headings, layout, controls and network results. Application console/runtime errors, unexpected network responses and dead-control findings are zero. Expected anonymous/foreign/absent-record denials and their exact matching Chromium resource diagnostics are listed separately. All three complete consecutive suite runs pass on identical source, including this entire matrix in each run. The final table is regenerated from the third run and validates 1,500 unique cells.

| Dataset | Visitor | Unverified | Guest | Host | Admin | Widths |
|---|---|---|---|---|---|---|
| Identity-only | 150/150 passed | 150/150 passed | 150/150 passed | 150/150 passed | 150/150 passed | 375 and 1280 |
| Seeded | 150/150 passed | 150/150 passed | 150/150 passed | 150/150 passed | 150/150 passed | 375 and 1280 |

## Verification matrix
<!-- Fill the Tests/E2E columns with file paths (and test names) as each criterion is implemented. Status: ☐ todo · ◐ partial · ✅ verified. -->

### Final completion run

| Stage | Verification | Status |
|---|---|---|
| CI preflight | Original Linux/UTC install, native module, browser installation, lint and docs passed. Both GitHub and the local Ubuntu VM stopped at the same advisory. The complete 25 November clean Ubuntu workflow passed. All 909 server and 37 client tests passed (96.73% overall and 97.00% service line coverage), as did 370 Newman requests / 497 assertions, the 211,942-byte gzip build, nine production smoke checks, all 66 browser journeys and 1,500 unique route/role/dataset/width cells. The 19 spec runs left no temporary spec directories. | ✅ |
| 0 — Safety | Local `pre-final` tag resolves to `f42265a`. [Every-commit credential scan and rotation findings](docs/qa/history-scan.md). After the opt-in geocoder correction the exact root `npm test` passed 909 backend and 37 frontend tests. Lint, Newman, build, production smoke, formatting and 212 documentation links pass. All 66 browser journeys and 1,500 route cells passed on the corrected source. The Ubuntu and working-tree patches for the eight functional files have SHA-256 `f7185b542ef0de1aa75b6e529ed1da1a2fbf93bc3f90f4e3dc0c47786b370862`. | ✅ |
| 1 — Course compliance | [GitHub verify on `c4e7883`](https://github.com/SaifHassann/ebd-bnb/actions/runs/45538531094) passed every gate. The fresh-clone examiner commands worked on macOS, Ubuntu and GitHub. The macOS root suite and hosted run passed 914 backend and 37 frontend tests. Hosted line coverage was 96.65% overall and 97.01% for services. Newman passed 374 requests / 506 assertions. The initial bundle used 212,015 of 250,000 gzip bytes. Production passed 10 direct checks and 8 requests / 15 assertions. All 66 browser journeys and 1,500 route cells passed. The Ubuntu route data contains zero console errors, page errors, unexpected responses or failed requests. All 20 model modules match the README schema blocks verbatim. Lint, formatting, documentation and the unchanged dependency audit passed. | ✅ |
| 2 — Phase 12 | All nine features implemented. Browser journeys cover privacy export/erasure, review and new-device email, revocable wishlist sharing, two-party typing, search filters, host discounts, reconciliation and appearance. All [304 theme and viewport results](docs/qa/appearance.md) passed. Newman passed 401 requests and 547 assertions with 267 sanitized saved examples. The [Ubuntu route audit](docs/qa/route-audit.md) passed all 1,520 cells, with zero application console errors, page errors, unexpected responses or failed requests. Chromium recorded 154 expected access-denial or missing-record resource diagnostics. The clean source checkout passed 945 backend and 38 frontend tests, the 212,991/250,000-byte gzip budget, the 112-file bundle scan, ten production smoke checks and the fresh-clone course checker. The first cumulative Ubuntu browser run exposed wizard autosave timing and role-fixture isolation. All 13 corrected hosting, role and booking tests passed with the original limits. Matching Playwright’s full discovery inventory against the cumulative runs and corrected reruns confirms 77 distinct passing tests, with every case accounted for. Stage 3 repeats them together on one fixed revision. | ✅ |
| 3 — Re-hardening | Current candidate passed the unit, integration, security, indexed-query, fresh-clone course, Newman, build, production and 1,140-cell visual checks above. Three consecutive complete browser-inclusive runs remain outstanding at the owner’s stop time. | ◐ |
| 4 — Documentation and sealing | README journeys, PDF launch, mounted API coverage, architecture, walkthrough, deployment and team handoff reviewed. The release tag and phase-completion checkpoints remain gated on Stage 3. | ◐ |

**2026-12-15 remediation checkpoint:** clean production-mode `npm ci --include=dev`, native check, lint, docs, dependency audit, backend coverage (953), frontend tests (39), Postman (401/547), production build (213,935/250,000 initial gzip bytes), production local verification (10 direct checks plus 8 Newman requests/15 assertions), read-only `db:check`, and focused browser checks pass on macOS/UTC. The `audit:routes` report validates 1,520 checked-in route cells; it did not perform a fresh crawl. A long local E2E run caught the shell-label issue and a flaky admin retry fixture; the retry signal now uses a document-level capture listener and all four admin browser tests pass on a clean install. Its remaining journeys passed through the theme/security suites, but the run was stopped during the UI-contract crawl. Route-role results from that run were discarded after inspection found stale content caused by the detached router; the corrected seeded-visitor sweep passes, but the full role/dataset recrawl remains outstanding. The full post-fix E2E, fresh-clone `check:course`, and Linux GitHub workflow remain outstanding.

### Product requirements

| ID | P | Phase | Tests | E2E | Status |
|---|---|---|---|---|---|
| UI-C1 | P0 | UI pass | `Layout.test.jsx`, `nav-config.test.js`, `format.test.js`; `npm run lint:ui` | `ui-contract.spec.js`: 375 mobile route/role cases plus shell geometry; original width audit and Phase 6/7/8/9 production manifests | ✅ |
| UI-C2 | P0 | UI pass | Shared state components and route headings | `ui-states.spec.js`: loading, empty, retry, session error, confirmation and mobile overlays; 32 audit findings with before/after images | ✅ |
| ROLE-1 | P0 | 2b–12 | `backend/test/integration/admin.test.js`: persisted mode; current role matrix | `e2e/roles.spec.js`: all five identities, exact nav, separate shells, mode and mobile Profile; current role, mode and mobile navigation | ✅ |
| ROLE-2 | P0 | 2b–12 | `backend/test/integration/admin.test.js`: discovered admin/host route table and verified-owner exceptions; living role matrix | `e2e/roles.spec.js`: every built restricted page + API, menu/navigation; gate expands each phase | ✅ |
| HST-6 | P1 | 4 | `shared/src/hosting.js`; `backend/test/unit/hosting.test.js`; `QualityChecklist.test.jsx`: shared weights, thresholds and links | `e2e/hosting.spec.js`: identical wizard/My listings score, actionable links preserve edits | ✅ |
| HST-7 | P1 | 5/6 | `bookingExperience.test.js`: published reviews/empty state, guest profile, ownership and masked pre-decision message | `bookings.spec.js`: J4 review/message/accept; `reviews.spec.js`: review writing and public guest profile (Phase 6) | ✅ |
| HST-8 | P1 | 7 | `hostMessaging.test.js`: owner-only CRUD, substituted/masked previews, local dates, stale previews, durable duplicate/restart safety, cancellation and ineligible/private-send suppression | `messaging.spec.js`: quick-reply create/preview/send, schedule preview/confirm/cancel/history/delete; 375/1280 captures | ✅ |
| HST-9 | P1 | 5 | `bookingExperience.test.js`: owner/admin edit; confirmed-only private access and DTO exclusions | `bookings.spec.js`: saved Wi-Fi/manual reaches confirmed guest; completed/cancelled privacy | ✅ |
| HST-10 | P1 | 4 | `backend/test/integration/hosting.test.js`: token hashing/rotation, stable UIDs, exclusive intervals, privacy, ownership | `e2e/hosting.spec.js`: generate/read/rotate; previous URL revoked | ✅ |
| HST-11 | P1 | 8 | `reporting.test.js`: own-listing ledger/CSV reconciliation and strict private simulated preferences | `operations.spec.js`: earnings → CSV → payout preferences; `roles.spec.js` host-only boundaries | ✅ |
| HST-12 | P2 | 12 | pricing.test.js boundaries, tie rules, rounding and overrides; payments.test.js immutable accepted rule | phase12.spec.js host Pricing and public Postman offer on a real quote | ✅ |
| ADM-7 | P1 | 2b/4 | `admin.test.js`: defaults, persisted fees/banner, strict validation, unchanged snapshots, audit rollback; `hosting.test.js`: approval toggle; `PricingPreview.test.jsx` | `e2e/admin.spec.js`: open-preview refresh/banner; `hosting.spec.js`: toggle via Settings | ✅ |
| ADM-8 | P1 | 4/5–7 | `hosting.test.js`: queue, decisions, feedback, grants, stale edits, inactive owner, audit rollback and durable approval/rejection notifications | `hosting.spec.js`: approval on, rejection/correction/resubmission/approval, visibility and host-mode grant | ✅ |
| ADM-9 | P1 | 2b/5/8/9 | `admin.test.js`, `bookingExperience.test.js`, `adminOperations.test.js`, `security.test.js`: identity, safe sessions/provider/factor flags, notes, bookings/payments/reports; recent-auth reasoned recovery revokes all sessions and unexpired challenges, emails and audits without secrets | `admin.spec.js`, `bookings.spec.js`, `operations.spec.js`, `security.spec.js`: User 360 context/actions; lost-device reset retains reason through reauthentication and verifies email/audit/revocation | ✅ |
| ADM-10 | P1 | 8 | `adminOperations.test.js`: cap, concurrent/stale retries, pending/failure settlement and exact ledger/audit; `stripe.test.js`: signed final refund events | `operations.spec.js`: goodwill refund → full cancellation → audit; provider outcomes remain visible | ✅ |
| ADM-11 | P1 | 8 | `reporting.test.js`: raw-booking/payment/ledger/view/user reconciliation for every KPI, daily/city series, CSV and zero denominators | `operations.spec.js`: analytics dates, no-data and axe; chart tables and CSV reachable | ✅ |
| ADM-12 | P1 | 8 | `adminOperations.test.js`: all four target types, audit rollback, original eligibility, preserved bookings/masks and later-decision restoration guard | `operations.spec.js` J9: report → suspend → restore → resolve → reporter notification | ✅ |
| AUTH-1 | P0 | 2 | `backend/test/integration/auth.test.js`; `apiClient.test.js`, `Guards.test.jsx` where applicable | `e2e/auth.spec.js`: J1/J8, resend/guards/logout | ✅ |
| AUTH-2 | P0 | 2 | `backend/test/integration/auth.test.js`; `apiClient.test.js`, `Guards.test.jsx` where applicable | `e2e/auth.spec.js`: J1/J8, resend/guards/logout | ✅ |
| AUTH-3 | P0 | 2 | `backend/test/integration/auth.test.js`; `apiClient.test.js`, `Guards.test.jsx` where applicable | `e2e/auth.spec.js`: J1/J8, resend/guards/logout | ✅ |
| AUTH-4 | P0 | 2 | `backend/test/integration/auth.test.js`; `apiClient.test.js`, `Guards.test.jsx` where applicable | `e2e/auth.spec.js`: J1/J8, resend/guards/logout | ✅ |
| AUTH-5 | P0 | 2 | `backend/test/integration/auth.test.js`; `apiClient.test.js`, `Guards.test.jsx` where applicable | `e2e/auth.spec.js`: J1/J8, resend/guards/logout | ✅ |
| AUTH-6 | P0 | 2 | `backend/test/integration/auth.test.js`; `apiClient.test.js`, `Guards.test.jsx` where applicable | `e2e/auth.spec.js`: J1/J8, resend/guards/logout | ✅ |
| AUTH-7 | P0 | 2 | `backend/test/integration/auth.test.js`; `apiClient.test.js`, `Guards.test.jsx` where applicable | `e2e/auth.spec.js`: J1/J8, resend/guards/logout | ✅ |
| AUTH-8 | P1 | 9 | `security.test.js`: injected Google verifier, audience/email checks, new/verified/unverified linking, takeover cleanup; `GoogleButton.test.jsx`: hidden without config, callback and SDK retry | `security.spec.js`: locally mocked Google button; production captures; manual Google Auth Platform instructions in SETUP_KEYS | ✅ |
| AUTH-9 | P1 | 9 | `security.test.js`: encrypted pending/active secrets, verified-only enrollment, wrong/expired/replayed/five-attempt challenges, password/Google factors, atomic backup consumption/regeneration and disable | `security.spec.js` J10: QR → enable → copy/download codes → challenge → backup use → regenerate/disable; 375/1280 captures | ✅ |
| AUTH-10 | P1 | 9 | `security.test.js`: safe parsed devices, family creation/last-used/current metadata, owned revoke/all-others, immediate access/refresh invalidation | `security.spec.js` J10: second-device revoke and current-device logout; sessions captures | ✅ |
| AUTH-11 | P1 | 9 | `security.test.js`: current-password change/revoke-others, Google link/unlink password guard and mandatory security emails; existing refresh-reuse email regression | `security.spec.js` J10: password change and new-password login; Google component mocked; manual linking instructions | ✅ |
| AUTH-12 | P2 | 12 | privacySharing.test.js concurrent new-device detection, remembered browser and failed login | phase12.spec.js new browser, notification, mandatory mailbox delivery and device-security destination | ✅ |
| ACC-1 | P0 | 6 | `community.test.js`: strict self fields, public exclusions, decoded/cropped 400 px avatar and production guard | `account.spec.js`: edit/save/upload/public profile; initials in production captures | ✅ |
| ACC-2 | P1 | 6 | `community.test.js`, `reviews.test.js`: public allowlist, active listings, visible received reviews | `reviews.spec.js`, `account.spec.js`: public links, privacy, reviews/empty/axe | ✅ |
| ACC-3 | P1 | 6 | Existing auth/payment/notification services; shared profile schemas | `account.spec.js`: all five hub destinations, reset email and logout/API 401 | ✅ |
| ACC-4 | P2 | 12 | privacySharing.test.js export scope, credential and 2FA checks, confirmed guest/host blocking, erasure and both transports revoked | phase12.spec.js real JSON download, password confirmation, home redirect and failed subsequent access | ✅ |
| LST-1 | P0 | 1–2 | `backend/test/integration/listings.test.js`: reads, privacy, filters, IDs; `listingWrites.test.js`: CRUD/ownership/active guards and immutable snapshots | `e2e/listings.spec.js`; `e2e/auth.spec.js`: verified guest draft CRUD | ✅ |
| LST-2 | P0 | 4 | `hosting.test.js`, shared partial draft schemas and geocoder unit tests | `e2e/hosting.spec.js`: J3 all nine steps, quality-step navigation and resume; `auth.spec.js`: draft CRUD | ✅ |
| LST-3 | P0 | 4 | `hosting.test.js`: real multipart, byte/type/count limits, all widths without EXIF/GPS, reorder/caption/delete; `storageAdapters.test.js` | `e2e/hosting.spec.js`: J3 five actual fixture uploads and caption | ✅ |
| LST-4 | P0 | 1/4 | `pricing.test.js`, `PricingPreview.test.jsx`; `hosting.test.js`: optional weekend price removal | `e2e/hosting.spec.js`: pricing fields; `admin.spec.js`: live guest/host preview and settings refresh | ✅ |
| LST-5 | P0 | 4 | Shared draft schemas, `listingWrites.test.js` and `hosting.test.js`: validated/persisted settings, rules, safety, private instructions | `e2e/hosting.spec.js`: J3 settings and publication | ✅ |
| LST-6 | P0 | 4 | `hosting.test.js`: every missing step, direct/reviewed publish, unlist/relist, visibility, transactional role/mode grant | `e2e/hosting.spec.js`: J3 and approval-on flow | ✅ |
| LST-7 | P0 | 1/3–5 | `publicLocation.test.js`, `listings.test.js`, `bookingExperience.test.js`: exact booked address/map only for authorized confirmed guest/owner/admin | `bookings.spec.js`: confirmed guidebook/map; former guest privacy | ✅ |
| LST-8 | P0 | 4 | `listingWrites.test.js`: CRUD/ownership/immutable booked snapshots; owner DTO completeness/quality | `e2e/auth.spec.js`: CRUD/errors/mobile; `hosting.spec.js`: status, score, edit/preview and calendar | ✅ |
| LST-9 | P1 | 3 | `search.test.js` integration; client `search.test.jsx` | `e2e/search.spec.js`, `e2e/listings.spec.js`, `roles.spec.js` | ✅ |
| CAL-1 | P0 | 4–5 | `hosting.test.js`: range blocks/prices/booked names; `bookings.test.js`: accept/block contention | `hosting.spec.js`: month/range; `bookings.spec.js`: booked night → host reservation | ✅ |
| CAL-2 | P0 | 3 | `search.test.js` integration; client `search.test.jsx` | `e2e/search.spec.js`, `e2e/listings.spec.js`, `roles.spec.js` | ✅ |
| CAL-3 | P0 | 3 | `search.test.js` integration; client `search.test.jsx` | `e2e/search.spec.js`, `e2e/listings.spec.js`, `roles.spec.js` | ✅ |
| CAL-4 | P1 | 4 | `hosting.test.js`: own paginated multi-calendar, booked/held/blocked/priced nights | `e2e/hosting.spec.js`: desktop/mobile multi-calendar; `roles.spec.js`: access boundaries | ✅ |
| SRCH-1 | P0 | 3 | `search.test.js` integration; client `search.test.jsx` | `e2e/search.spec.js`, `e2e/listings.spec.js`, `roles.spec.js` | ✅ |
| SRCH-2 | P0 | 3 | `search.test.js` integration; client `search.test.jsx` | `e2e/search.spec.js`, `e2e/listings.spec.js`, `roles.spec.js` | ✅ |
| SRCH-3 | P0 | 3–6 | `search.test.js`, `reviews.test.js`, `community.test.js`: real availability/sort/pricing, published ratings and saved membership | `search.spec.js`, `reviews.spec.js`, `wishlists.spec.js`: results, filters, scores and save | ✅ |
| SRCH-4 | P0 | 3 | `search.test.js` integration; client `search.test.jsx` | `e2e/search.spec.js`, `e2e/listings.spec.js`, `roles.spec.js` | ✅ |
| SRCH-5 | P1 | 3 | `search.test.js` integration; client `search.test.jsx` | `e2e/search.spec.js`, `e2e/listings.spec.js`, `roles.spec.js` | ✅ |
| SRCH-6 | P0 | 3–8 | Search/detail/quote/booking, saved/review/contact context; `reporting.test.js` and `hostMetrics.test.js`: derived public Superhost/response metrics | `search.spec.js`, `reviews.spec.js`, `wishlists.spec.js`, `messaging.spec.js` J6; role crawl | ✅ |
| SRCH-7 | P0 | 3 | `search.test.js` integration; client `search.test.jsx` | `e2e/search.spec.js`, `e2e/listings.spec.js`, `roles.spec.js` | ✅ |
| BKG-1 | P0 | 5 | `bookings.test.js`: server quote, ownership, ignored client totals; shared schema | `bookings.spec.js`: J2/J4 editable checkout, TEST MODE and required introduction | ✅ |
| BKG-2 | P0 | 5 | `bookings.test.js`, `payments.test.js`: 15-minute hold, confirm, derived/job expiry | `bookings.spec.js`: J2 countdown, decline/retry and confirmation | ✅ |
| BKG-3 | P0 | 5 | `bookings.test.js`: request/accept/decline/withdraw/24-hour expiry, competing accepts | `bookings.spec.js`: J4 host review, payment, decline and withdrawal | ✅ |
| BKG-4 | P0 | 5 | `bookings.test.js`, `reservations.test.js`: five runs each of ten overlapping HTTP/standalone attempts, exactly one winner | `bookings.spec.js`: real request and instant acquisition | ✅ |
| BKG-5 | P0 | 5/6 | `bookings.test.js`, `bookingExperience.test.js`: tabs, participant DTO, private terms and timeline | `bookings.spec.js`: trip/details/map/messages/receipt/cancel; `reviews.spec.js`: completed trip → eligible review form | ✅ |
| BKG-6 | P0 | 5 | `bookings.test.js`, `cancellations.test.js`: host tabs, decision guards, warning/reason/full refund | `bookings.spec.js`: pending request/detail/countdown/decision; `roles.spec.js`: owner boundaries | ✅ |
| BKG-7 | P0 | 5 | `cancellations.test.js`: receipt ownership, immutable currency/terms, refunds and ledger | `bookings.spec.js`: J5 printable receipt, net refund and print CSS | ✅ |
| BKG-8 | P0 | 5 | `bookings.test.js`, `bookingSockets.test.js`: history, atomic messages/notifications, rollback and delivery failures | `bookings.spec.js`: guest/host refresh after request acceptance/payment | ✅ |
| BKG-9 | P0 | 5 | `bookings.test.js`: scheduled checkout completion and +14 elapsed-day review window, clock/job/read | `bookings.spec.js`: seeded completed trip privacy; review writing verified in J7 (Phase 6) | ✅ |
| PAY-1 | P0 | 5 | `env.test.js`, `payments.test.js`, `stripe.test.js`: runtime adapter selection and partial-key rejection | `bookings.spec.js`: zero-key TEST MODE | ✅ |
| PAY-2 | P0 | 5 | `payments.test.js`: three documented cards, unknown-card 400, both 402 codes; client `booking.test.jsx` validation/clear | `bookings.spec.js`: TEST MODE, decline and retry | ✅ |
| PAY-3 | P1 | 5 | `stripe.test.js`: mocked SDK, automatic methods, raw signature, metadata and idempotency, refunds; no configured keys | Payment Element uses runtime config; real Stripe browser/network verification not run (no keys required) | ✅ |
| PAY-4 | P0 | 5 | `payments.test.js`, `stripe.test.js`: eligible late recovery, conflicting/suspended/cutoff/terminal refund | Receipt/status handling shares tested trip components | ✅ |
| PAY-5 | P1 | 5 | `payments.test.js`, `cancellations.test.js`: own paginated history/receipts, net/refund records | `bookings.spec.js`: account menu → Payments & receipts | ✅ |
| CNL-1 | P0 | 5 | `cancellations.test.js`, client `booking.test.jsx`: preview equality, changed tier, explicit reconfirmation | `bookings.spec.js`: J5 preview → cancellation → receipt | ✅ |
| CNL-2 | P0 | 5 | `refunds.test.js`: every policy threshold ±1 minute, both Berlin/Cairo DST changes, discounted base/tax/host delta | `bookings.spec.js`: refund breakdown and final net | ✅ |
| CNL-3 | P0 | 5/8 | `cancellations.test.js`, `refunds.test.js`, `adminOperations.test.js`: host/admin full refunds, previous refunds deducted and exact ledger closure | `operations.spec.js`: full admin cancellation and audit; existing host cancellation preview and Postman | ✅ |
| CNL-4 | P0 | 5 | `cancellations.test.js`: server cutoff; `bookingExperience.test.js`: verified authorized support | `bookings.spec.js`: trip support submission; client hides cancellation after cutoff | ✅ |
| REV-1 | P0 | 6 | `reviews.test.js`: completion, exact window, scores, participants, duplicate/concurrent submission | `reviews.spec.js` J7: guest and host form through normal navigation | ✅ |
| REV-2 | P0 | 6 | `reviews.test.js`: hidden own/other DTOs, second submission, deadline read/job, transaction rollback/idempotency | `reviews.spec.js` J7: hidden first review then public pair | ✅ |
| REV-3 | P0 | 6 | `reviews.test.js`, `reviewSeed.test.js`: actual overall and six category averages across 53 listings | `reviews.spec.js`, production review-section captures; New below three reviews | ✅ |
| REV-4 | P1 | 6 | `reviews.test.js`: original-host-only response, concurrent one-response limit, published review report | `reviews.spec.js` J7: respond and report from real review cards | ✅ |
| REV-5 | P2 | 12 | reviews.test.js +1/+10 day windows, deduplication and email preferences | phase12.spec.js recorded guest reminder opens the review form and its email | ✅ |
| WSH-1 | P0 | 6 | `community.test.js`: atomic unique membership and owner-only access | `wishlists.spec.js`: shared heart, create/save, held failed request and rollback/retry | ✅ |
| WSH-2 | P0 | 6 | `community.test.js`: pagination, rename/delete/remove, unavailable listing privacy and admin rejection | `wishlists.spec.js`: grid/map, rename/remove/delete, mobile/axe | ✅ |
| WSH-3 | P2 | 12 | privacySharing.test.js ownership, public field projection, filter unavailable homes, rotation and revocation | phase12.spec.js private owner creates a link, signed-out visitor opens it and revocation takes effect | ✅ |
| MSG-1 | P1 | 5–7 | `messaging.test.js`, `bookingExperience.test.js`: unique inquiry/booking relationship, verified sends, participants, cursor history and active/latest booking (OQ-46) | `messaging.spec.js` J6 contact-host; `bookings.spec.js` request-created conversation | ✅ |
| MSG-2 | P1 | 7 | `messaging.test.js`, `bookingSockets.test.js`: authorized rooms, live messages/read receipts and authoritative counts | `messaging.spec.js` J6: both shells/panels, two-tab nav/bell/title, seen and reconnect refetch; role/crawl and mobile axe | ✅ |
| MSG-3 | P1 | 5–7 | `masking.test.js`: Egyptian/German phones, emails/URLs and false positives; `messaging.test.js`: stored/sent/email masks, completed contact access, permanent earlier masks (OQ-46) | `messaging.spec.js` J6: masked inquiry, later confirmed unmasked send, original mask retained | ✅ |
| MSG-4 | P1 | 5–7 | `bookings.test.js`, `bookingExperience.test.js`: transactional system messages, 30/min limit and authorized reports; `messaging.test.js` safe DTOs | Shared thread supports system messages/report menu in booking dialogs and both inboxes; report handling verified by ADM-5/12 in Phase 8 | ✅ |
| NTF-1 | P1 | 5–8/12 | `messaging.test.js`, booking/review/admin/hosting tests: durable types, own list/read/counts and live delivery; report decision producer verified in `adminOperations.test.js`; Phase 12 review-reminder notification and email producer verified in reviews.test.js | `messaging.spec.js`: latest ten, mark-one/all, cross-tab/live counts, empty/error/retry; 375/1280 dropdown evidence; `operations.spec.js` reporter notification | ✅ |
| NTF-2 | P1 | 5–7 | `messaging.test.js`: offline-only durable recipient throttle across concurrent sends/restart (OQ-47), preferences and failure isolation; unit catalog/escaping tests | `messaging.spec.js`: persisted preferences and mandatory security; 21 HTML/text pairs and 42 inspected responsive email renders | ✅ |
| HST-1 | P0 | 8 | `reporting.test.js`: local-date action queues, pending requests, unanswered messages, review tasks and seeded operational records | `operations.spec.js`: Today → request/reply/review actions; countdown and upcoming/current sections | ✅ |
| HST-2 | P1 | 8 | `reporting.test.js`: every month/category/YTD/per-booking total reconciles with signed raw ledger records | `operations.spec.js`: monthly chart/table, filters, CSV and empty year; explicit simulated payouts | ✅ |
| HST-3 | P1 | 8 | `hostMetrics.test.js`, `reporting.test.js`: 30/90-day retained nights/blocks, views, conversion, nightly prices and published rating cohorts | `operations.spec.js`: Insights, chart tables, responsive axe and no-data; 90-day initial view | ✅ |
| HST-4 | P1 | 8 | `hostMetrics.test.js`: five criteria, exact trailing-year/24h boundaries, hidden reviews and zero denominators; `reporting.test.js`: raw-record progress and public badge filter | `operations.spec.js`: calculated progress; public listing/profile badges reuse existing presentation | ✅ |
| HST-5 | P1 | 6 | `reviews.test.js`: received/pending/written privacy and eligibility; discovered host-route authorization | `reviews.spec.js` J7; `roles.spec.js`: host-only routes and exact Reviews navigation | ✅ |
| ADM-1 | P1 | 8 | `reporting.test.js`: dashboard metrics share independently reconciled analytics data | `operations.spec.js`: admin landing, dashboard chart/table, normal analytics navigation and axe | ✅ |
| ADM-2 | P1 | 2b | `backend/test/integration/admin.test.js`: users/filter/status, immediate access/refresh revocation, suspended login, reactivation, admin protection, transaction rollback | `e2e/admin.spec.js`: User 360 and suspension/reactivation; `roles.spec.js` | ✅ |
| ADM-3 | P1 | 2b/5–7 | `admin.test.js`: reasoned suspension/prior-state restore, public visibility, independent owner status, durable notifications/email and audit; booking flags retained | `admin.spec.js`: listing moderation; `bookings.spec.js`: existing reservation context | ✅ |
| ADM-4 | P1 | 8 | `adminOperations.test.js`: booking search/detail, full admin cancellation after goodwill and matching ledger/audit; discovered-route 401/403 table | `operations.spec.js`: search code → booking detail → full refund → timeline/audit | ✅ |
| ADM-5 | P1 | 8 | `adminOperations.test.js`: safe target context, status/type pagination, single audited decision and reporter notification | `operations.spec.js` J9: filter/open report, target, reasoned decision and reporter session | ✅ |
| ADM-6 | P1 | 2b | `backend/test/integration/admin.test.js`: every admin mutation audited, filtered history, rollback, credential exclusion; `listingWrites.test.js`: admin overrides | `e2e/admin.spec.js`: audit viewer via navigation | ✅ |
| PLT-1 | P0 | 0 | [platform.test.js](backend/test/integration/platform.test.js): readiness, safe config; [env.test.js](backend/test/unit/env.test.js) | [foundation.spec.js](e2e/foundation.spec.js): proxy health/config recovery | ✅ |
| PLT-2 | P0 | 2 | `auth.test.js`: SMTP adapter, fallback, production 404 | `e2e/auth.spec.js`: sandboxed mailbox J1/J8 | ✅ |
| PLT-3 | P0 | 5–8 | Booking/review/ledger lifecycle suites plus `hostMetrics.test.js` and `reporting.test.js`: daily Superhost recomputation and stale/read refresh | Jobs installed at startup; derived expiry/read refresh, badge and progress verified | ✅ |
| PLT-4 | P0 | 0–1 | `startup.test.js`, `listings.test.js`: memory boot/auto-seed/credentials/cleanup; Postman startup banner | `e2e/foundation.spec.js`, `e2e/listings.spec.js` | ✅ |
| PLT-5 | P1 | 5–8 | `bookingExperience.test.js`, `reviews.test.js`, `adminOperations.test.js`: authorized listing/user/review/message reports and complete handling | Existing public/participant report menus plus `operations.spec.js` J9; four open target types and resolved seed history | ✅ |
| AUTH-13 | P0 | 2/5 | `auth.test.js`, `bookingSockets.test.js`: shared family auth, logout/forced revocation, expiry and origin checks; `apiClient.test.js` refresh serialization | `auth.spec.js`, `roles.spec.js`, `bookings.spec.js`: current auth boundaries/reconnect | ✅ |
| AUTH-14 | P1 | 9 | `security.test.js`: common ten-minute guard, refresh preserves authentication age, password/Google plus established factor, takeover token cleanup and Google-only first-password reset | `security.spec.js`: J10 and admin reset reauthenticate, retain pending action/reason, handle Escape; `primitives.test.jsx` nested-dialog regression | ✅ |
| BKG-10 | P0 | 5 | `bookings.test.js`, `payments.test.js`: create/pay repeated keys and changed reuse; transition CAS guards | `bookings.spec.js`: retry after decline preserves reservation | ✅ |
| BKG-11 | P0 | 5 | `bookings.test.js`, `reservations.test.js`: no-cron expiry, attempt cleanup, accepted-request expiry, self-booking and capped deadlines | `bookings.spec.js`: both countdowns and withdrawal | ✅ |
| PAY-6 | P1 | 5 | `payments.test.js`, `stripe.test.js`: event identity/amount/currency, raw signatures, atomic processed marker, retry and provider keys | SDK mocked; zero-key gates remain independent of Stripe credentials | ✅ |
| PAY-7 | P2 | 12 | payments.test.js and stripe.test.js replay stored provider outcomes after interruptions without duplicate history or ledger effects | phase12.spec.js recent-auth administrator reconciles from booking detail; Newman checks the provider result | ✅ |
| CAL-5 | P0 | 4/8 | `hosting.test.js`: past edits rejected and reserved-night history retained on deletion; `cancellations.test.js` and `adminOperations.test.js`: exact past nights retained after ongoing host/admin cancellation and historical occupancy unchanged | `e2e/hosting.spec.js`: calendar rendering; read-only enforcement verified in integration | ✅ |
| MSG-5 | P2 | 12 | messaging.test.js only verified, joined participants exchange ephemeral typing state | messaging.spec.js guest and host see the indicator then the ordinary persisted message | ✅ |
| SRCH-8 | P2 | 12 | privacySharing.test.js counts before price limits and pagination, with only visible homes | phase12.spec.js the accessible Filters dialog displays labelled price bins | ✅ |
| UI-1 | P2 | 12 | ThemeToggle.test.jsx system preference, persistent override and resetting to device settings | phase12.spec.js keyboard and filter-dialog axe checks in both themes; theme-crawl.spec.js measures all routed surfaces | ✅ |
| SEC-1 | P0 | 0–10 | Existing platform/auth/hosting/privacy coverage plus `securityInput.test.js`, `securityContracts.test.js`, `securityRegression.test.js`, `productionSecurity.test.js`: 497/497 new security cases pass after the approved fixture-path correction; [security evidence and findings](docs/qa/security-audit.md), [dependency dispositions](docs/qa/supply-chain.md) | `security-xss.spec.js`: three persisted-XSS/mailbox regressions pass; foundation/auth/roles retain original checks | ✅ |
| REL-1 | P0 | 5–8 | Booking/socket/messaging/hostMessaging/adminOperations tests: transactional durable effects, restart-safe schedules, report decisions and after-commit notifications | `bookings.spec.js`, `messaging.spec.js`, `operations.spec.js`: refresh/reconnect and reporter notification | ✅ |
| QA-1 | P0 | 0–11 | Phase 11 final gate table: lint; 908 server +37 client; 370 Newman requests/497 assertions; coverage 96.66% overall /97.05% services; initial build 211,942/250,000 gzip bytes and clear 111-file secret scan; indexed query plans; [Ubuntu CI](https://github.com/SaifHassann/ebd-bnb/actions/runs/41329668843) including Linux sharp. Historical Phase 10 three-run stability evidence retained | All 66 cumulative E2E, seven role tests, 1,500 route cells, 375-case mobile crawl and axe gates pass | ✅ |
| DOC-1 | P0 | 0–11 | [API](docs/API.md): exact 140-route registry test and examples; [walkthrough](docs/WALKTHROUGH.md): 30 source-linked answers/course mappings; [architecture](docs/ARCHITECTURE.md): seven Mermaid diagrams; README quickstart/screenshots/all env fields; [Postman](postman/ebd-bnb.postman_collection.json): 240 sanitized examples and separate production environment/read-only smoke; 207 relative links pass; provider and deployment checklists current | Three README images visually inspected; no new screens in this phase | ✅ |
| DEP-1 | P0 | 0–12 | [Render configuration](render.yaml), [deployment instructions](docs/DEPLOYMENT.md) and [production smoke](scripts/smoke.js). The clean Phase 12 production launch passed 10 direct smoke checks and the read-only Newman collection passed 8 requests and 15 assertions. SPEC defines this row as local production proof and deployment configuration. | The separate live deployment item requires the team’s Render URL and provider accounts. | ✅ |

### Phase 8 verification repair history — 2026-10-26

The first focused server pass passed nine reporting/metric tests and all admin operations/authorization/cancellation integration checks. An existing unpaid-refund assertion caught negative zero; the arithmetic correction passes all 49 refund unit cases. All 33 client tests pass. The first browser startup caught a guarded index route incorrectly containing children; it is now a pathless guard with an index child. Its first restart was prevented by orphan test listeners, which were identified and stopped; no tests ran in that infrastructure attempt. Subsequent rendering works. New journey assertions were corrected to check the existing inline request action card (not a dialog) and wait for the report-filter result count before selecting a row. No existing test assertions were removed or weakened. Final gate results and the resolved J7 selector repair are recorded in the Phase 8 table above.

Phase 8 seed decision: preserve SPEC's exact 53 properties (45 Egypt / 8 Berlin), while placing one existing Egyptian property in `pending_review` after earlier completed stays. Discovery therefore has 52 listed properties; the existing exact discovery-count assertions are updated to 52 (51 after hiding another property), and the seed test now additionally asserts exactly one pending review. This supplies the admin review queue without inventing a 54th property or changing the eight Berlin results. The queue remains actionable when approval is currently off, as existing pending submissions retain their state. Added a real private support note with its audit entry to User 360. No SPEC change is needed.

Phase 8 regression repair record: the larger seed changes the exact discoverable count after suspending the six-listing demo host from 47 to 46, and its User 360 host booking count from 32 to 37. Both assertions retain exact counts; the total seed remains 53. A startup timeout while browser/capture work overlapped cascaded into a second connection error. Independent seed collection indexes now build concurrently; database-heavy runners are sequential. All 30 affected catalogue/startup/booking-experience tests pass, with startup and occupied-port cleanup each around 24 seconds under the unchanged 30-second limit. The three new operations journeys, including J9 and reporter notification, pass after waiting for the report detail URL before reading its ID. No test was skipped or weakened.

Phase 8 visual review: all 14 first production captures were inspected. Fixed shared report-table spacing, distinct bar patterns, a fixed 0–5 rating scale with visible points, and adjacent User 360 action-link spacing. Insights initially opens the complete 90-day history (30 days remains selectable). Compact desktop host-tab padding avoids an orphan wrapped tab; small conversion rates retain two decimal places. All 14 final production captures were refreshed after these presentation repairs and visually inspected; the capture manifest has no measurement issues or browser page errors.

OQ-48 review repair: the inherited cancellation path released every reserved night, including past nights of an ongoing stay. Cancellation now releases only nights from the listing-local current date onward; expired holds still release all expired hold rows. The existing post-payout host test now asserts the three retained historical dates, and a new admin test verifies exact retained dates, released future inventory, unchanged historical occupancy and zero final ledger balance. The in-progress coverage runner was interrupted before applying this code change; the fresh full test/coverage runs subsequently passed all 348 server tests.

The first full history-fix run passed 347/348 server tests and caught a legacy helper-call regression in `reservations.test.js`: expiry was supplied as a Date. The established first three arguments are now unchanged, with the cancellation-only date filter in an optional fourth argument. No existing reservation test was edited. All 19 reservation/cancellation/admin-operation tests pass together, including retained history, expiry-conditional cleanup and complete refund closure. The fresh cumulative root test and coverage runs passed, as recorded below.

The final root tests pass all 348 server tests and 33 client tests. The fresh coverage run also passes all 348 server tests, with 96.28% overall line coverage and 96.71% service line coverage. Postman exposed two Phase 2b exact-count assertions affected by OQ-07's new support history: the guest now has one seeded note and its audit record before the collection adds its own. Assertions now require both exact note texts, two note audit entries and seven total user mutations, retaining the original persistence and audit guarantees.

The cumulative browser run exposed one more seed assumption in the approval-on journey: after resubmission, the unscoped Approve locator matched both the new listing and the seeded pending-review property. It now targets the article with the exact corrected listing title and asserts that row is visible before approving. All existing publication, role-grant and public-visibility assertions remain. Both hosting journeys subsequently passed together (55.7 seconds). The cumulative run also passed all seven roles and 370 mobile route cases.

All three new operations journeys pass, including J9, reporter notification, goodwill/full cancellation and reporting loading/error/empty states. The existing J7 review journey assumed only one eligible guest; the operational seed adds a completed checkout. An initial article scope was incorrect because pending review cards render as div.ui-card, so work paused under the two-attempt rule. The user explicitly approved the confirmed `.reviews-grid > .ui-card` correction. The final test selects the card headed Nour Adel, verifies Nile View Apartment and uses its Review guest action. Both review journeys pass (53.9 seconds), preserving every double-blind publication, response, report, loading/empty/retry and public-profile assertion. All 50 unique cumulative browser journeys are now verified.

## Course requirements compliance audit — 2026-11-24

This is the dated baseline. File names, account settings and verdicts in this appendix describe the [audited tree](https://github.com/SaifHassann/ebd-bnb/tree/f33c8ad72df7761a2300ea59e84ac39a1414543d). For current code and evidence, see the Final completion run matrix and the 25 November course-contract decisions above.

**Verdict: not compliant with the supplied course checker or submission format.** The existing product is substantially broader than the course scope, but its own passing tests enforce a different contract. No application requirement was silently rewritten and no remediation was performed during this audit.

Source: all seven pages of `Project requirements.pdf`, SHA-256 `bb34df4022ae72301b50124f4ca1d9686914674aba67c527fe870605d5184a62`. Rendered every page and inspected the rendered inline code, since several code fragments are absent from PDF text extraction. Also read AGENTS.md, SPEC.md including all approved resolutions, PLANS.md and UI_GUIDELINES.md. Audited application commit `f33c8ad72df7761a2300ea59e84ac39a1414543d`. Authenticated GitHub reads confirm that remote `main` has this same commit, the repository is private and its only accepted collaborator is `SaifHassann` (admin). Local `main` has 18 commits by that one author; all local refs have 19 commits by that author. Do not fabricate member attribution or rewrite history to satisfy this requirement.

Statuses: **Met** = implementation/evidence supports the clause; **Gap** = a concrete mismatch now; **Unverified** = evidence or human action is missing; **Risk** = the grader's unstated comparison behavior matters; **Future** = a deadline/presentation obligation that cannot yet be certified. Prior phase browser evidence is explicitly historical; this audit is not a new full browser/coverage/stability run.

### Course checklist: project, team and repository (PDF pp. 2–3, 7)

| Requirement | Status | Evidence / action needed |
|---|---|---|
| React + Express on Node + MongoDB | Met | `client/package.json`, `server/package.json`, `server/src/config/database.js`; plain JavaScript workspaces. |
| Team of 5 or 6 students | Unverified | No team roster, student IDs or tutorial groups are documented. A one-collaborator repository does not prove how many students are actually on the team. |
| One public GitHub repository per team | Gap | `SaifHassann/ebd-bnb` is **private**, verified through authenticated `gh repo view`. Public visibility is explicitly required. |
| Every member is an accepted collaborator | Gap | GitHub collaborator list contains only `SaifHassann`; no other accepted collaborator. |
| One data-changing end-to-end use case per member, 5 or 6 total | Gap in submission plan | Many eligible workflows exist, but no selected course list or member mapping is provided. Read-only search/dashboard screens alone do not count. |
| Registration/login included as first use case | Partial | Functional in the app, but absent as the required first numbered README use case and incompatible with the milestone API contract below. |
| Each use case: React page → API → MongoDB change → visible result | Met for implemented workflows; approved scope unverified | Listings, wishlists, bookings/cancellations, reviews and messaging have UI/service/model implementations and journey tests. Without the submitted/approved course list, completeness against that list cannot be certified. |
| Every member commits their own front- and back-end work from the README GitHub identity | Gap in current history | `git shortlog -sne main`: one author, 18 commits. No roster/account mapping. Future genuine contributions must remain attributable to their actual authors. |
| Team registration form submitted once with project/repo and member details | Unverified | Form submission/receipt is not available in the repository or audit evidence. No form was submitted by this audit. |
| Submit by pushing to `main` | Current branch verified; deadlines unverified/future | Remote `main` matches local application HEAD. This does not prove team registration, TA approval, or future deadline compliance. |
| Each member can explain their code end to end and line by line, including AI-assisted code | Future / human verification | WALKTHROUGH has source-linked explanations and 30 examiner questions, but member understanding requires rehearsal and presentation. AI use is allowed by the PDF. |
| Live demo of every approved use case, with screenshots or a recording as backup | Partial / future | Extensive screenshots exist in `docs/screenshots/`; select a complete set for the actual 5/6 approved use cases and rehearse each member's demonstration. |

### Course checklist: structure and exact automatic checks (PDF pp. 3, 5–6)

| Requirement | Status | Observed implementation / impact |
|---|---|---|
| Root `backend/`, `frontend/`, `README.md` | Gap | README exists, but directories are `server/` and `client/`. Both prescribed directories are absent. The PDF explicitly warns of a large deduction for missing them. |
| Lab 5 back-end layout: `server.js`, `db.js`, `models/`, `controllers/`, `routes/`, `middleware/` | Partial / structural gap | MVC responsibilities exist under `server/src/`, with DB setup in `config/database.js`; the specified `backend/` layout and `db.js` do not exist. |
| In `backend/`: `npm install`, then `npm start`, API on port 3000 | Gap | No `backend/package.json`; `server/package.json` has only `dev`, `test`, `test:coverage`, no `start`. Root `npm start` is a different production launcher. Port defaults to 3000 when using the actual supported development entry point. |
| In `frontend/`: `npm install`, then `npm run dev` | Gap | No `frontend/`. Actual Vite script is in `client/` and the README assumes root workspace installation. |
| Grader creates `backend/.env` from `backend/.env.example` | Gap | Only root `.env.example` is tracked; startup loads root `.env`, not `backend/.env`. |
| `.env.example` contains variable names with no values | Gap in format, not a secret leak | Root example contains benign default values (`NODE_ENV`, `PORT`, `APP_URL`, fees, etc.). The course requires a value-free example inside `backend/`. |
| Use grader-supplied `MONGODB_URI` to an empty MongoDB Atlas database | Partial / Atlas unverified | Explicit MongoDB URI is supported and does not auto-seed/drop persistent data. Current local `.env` has no MongoDB URI; no live Atlas connection was verified. Disposable replica-set tests are not Atlas evidence. |
| Use grader-supplied `JWT_SECRET` | Gap | Config recognizes `JWT_ACCESS_SECRET`, not `JWT_SECRET`. A names-only executable probe confirms the supplied `JWT_SECRET` is ignored and development generates another key. |
| Start with course environment values on a clean machine | Gap | Beyond absent prescribed entry points, root `npm start` forces production, requires a built client, and rejects course-only settings for missing `JWT_ACCESS_SECRET`, `TWO_FACTOR_ENCRYPTION_KEY`, `LOCATION_PRIVACY_SECRET`, email-provider fields and `APP_URL`. Development startup has fallbacks, but is a different command. |
| `GET /api/health` → 200 with `{ "status": "ok" }` | Risk: exact shape differs | Healthy API includes `status: "ok"` plus `db`, `uptime`, `version`; unhealthy DB returns 503. An assertion of the status property passes; deep equality with the specified minimal body does not. Actual grader comparison is not supplied. |
| Homepage element `id="project-name"` displays project name | Gap | No `project-name` identifier in client source/HTML. Wordmark displays the brand, but has no required ID. |
| `POST /api/auth/register` accepts `{name,email,password}` | Gap | Real HTTP probe with allowed Origin returns 400 `VALIDATION_ERROR`: missing `firstName`, missing `lastName`, unrecognized `name`. |
| Successful registration → 201 with `token` in response body | Gap | Existing controller returns 202 and `{message: "Check your inbox to finish signing up"}`; no session cookies or token. Existing AUTH-1 tests deliberately enforce this product contract. |
| Login `{email,password}` → 200 with `token`; wrong password → 401 | Partial / response-contract gap | Credentials/schema and normal wrong-password 401 exist. Successful login returns `{user}` and HttpOnly session cookies, not a JSON `token`; 2FA accounts have a challenge step. |
| Simple grader POST requests are accepted | Risk with reproduced failure | With no Origin/Referer, both course-shaped registration and login return 403 `BAD_ORIGIN` before credentials/input checks. PDF does not prescribe either header. A permitted Origin still leaves the registration-schema failure above. Preserve CSRF protection when designing a compatible contract. |
| Mongoose model named `User`, bcrypt hash in field `password` | Partial / schema-contract gap | Model is correctly named `User`; bcryptjs cost-12 hashing is present. Stored field is `passwordHash`, while `password` is absent. No plaintext-storage issue was found. |
| Every model has a Mongoose schema | Met | Models under `server/src/models/`, including User, Listing, Wishlist, Booking and supporting records. |
| Full create/read/update/delete on at least two models | Met | Listing routes/services support CRUD; Wishlist routes/services support create, list/detail, rename and delete. Integration and browser tests cover both. |
| React/Vite, several React Router pages, own components | Met | React data router, lazy page modules, reusable UI/layout components, Vite configuration. |
| Final business data comes from own API, not hard-coded UI records | Met in reviewed application architecture | Components/pages use resource services and TanStack Query; business fixtures are server seed data. Static UI copy and canonical shared enums are not fabricated database records. |
| JWT check on protected API routes; login redirects for protected pages | Met | Auth middleware, service ownership checks and client RequireAuth/RequireVerified/RequireRole guards. This does not satisfy the separate JSON-token contract. |
| Never commit `.env`; never persist plaintext account passwords | Met in inspected history/source | No tracked `.env` or `.env` history found across available refs; gitignore excludes it. User passwords are bcrypt hashes; deliberately documented demo credentials are fixture inputs, not plaintext database storage. |
| Readable, consistent laptop/phone UI | Supported by historical evidence | Shared layout primitives, responsive routes, screenshots and the prior 1,500-cell route/role/viewport audit; no new full visual audit claimed here. |
| Every member has a commit by Milestone 1 and new commits in both folders by Milestone 2 | Outstanding / future | Only one author is present now, and the named folders do not exist. Do not rewrite old commits or attribute work to people who did not do it. |
| Clean clone using only tracked files and the grader's settings | Gap / not certifiable | Existing CI checks the custom root-workspace procedure, not the PDF's prescribed folder/command/auth contract. Its success cannot be used as evidence that the course script passes. |

### Course checklist: README and approval (PDF pp. 4–6)

| Required content/process | Status | Evidence / action needed |
|---|---|---|
| Use the CMS `README-template.md`, preserving all numbered headings/order | Gap | Actual README is a product guide with unnumbered sections. CMS template file is not present in the repository, so exact template preservation cannot be checked. |
| Title matches registered project name | Partial / registration unverified | README title is `ebd bn'b`; registered name is not evidenced. |
| `1. Team`: names, student IDs, tutorial groups, GitHub usernames | Gap | Missing. |
| `2. The idea`: one paragraph, audience and problem | Partial | Product description exists, but not under the required numbered section. |
| `3.1 The full product`: complete vision including unbuilt features | Gap in required location | Detailed SPEC exists; README does not follow this required section. |
| `3.2 Use cases`: 5/6 cases, registration/login first; action, visible result, persisted data | Gap | No course use-case table. Existing feature lists are not this submission artifact. |
| `4. Who owns what`: one member per use case | Gap | Missing. |
| `5. Data model`: every planned Mongoose schema as code, retaining/adapting User example | Gap | Actual schema files exist, but README does not include the required code section. Architecture/links are not a replacement for the prescribed README format. |
| `6. Run it locally`: initially retain template; final version commands/env explanations | Gap in course format | README has substantial root-workspace setup and an environment table, but not section 6 or course-compatible backend/frontend instructions. |
| Remove template brackets/instructions, trim sixth table row for a five-person team | Unverified | Template/team size unavailable; replacing the template with another format is already a separate gap. |
| Idea/plan approved by TA; preserve approved scope; get written approval before changes | Unverified | Internal user-approved SPEC decisions are not evidence of TA approval. No approved course README or TA response supplied. |
| Submission 2 sections 1–5 match approved plan | Future / unverified | Requires the approved course plan and completed team metadata. |
| Correct course identification | Discrepancy | PDF repeatedly says **BINF 503**; README and AGENTS identify **BINF 602**. Confirm and align the course-facing documentation. |

### Conflicting dates in the source PDF

Do not silently choose a date or claim that the registration was missed. All PDF deadlines are labelled **23:59 Cairo time**; resolve the authoritative schedule with the TA/CMS.

| Item | PDF conflict |
|---|---|
| Team registration | Cover: 8 November; pp. 2–3: 23 November. Page 3 calls 23 November 2026 Sunday, whereas page 2 calls it Monday. |
| Submission 1 | Cover: 12 November; pp. 2 and 4: 30 November. |
| Plan approval/revision | Page 2: reply 4 December, update 15 November; page 5 has a blank reply date and says update 6 November. |
| Milestone 1 | Page 2 says 13 November; dedicated milestone on p. 5 says 13 December. |
| Milestone 2 | Body consistently says 18 December. |
| Final submission | Cover: 10 December; pp. 2 and 6: 21 December. |
| Presentations | Cover: 12–17 December; pp. 2 and 7: 22 December. |

### Verification for this audit

- Lint and UI spacing: PASS (`/tmp/ebd-requirements-lint.log`).
- Prettier: PASS (`/tmp/ebd-requirements-format.log`).
- Documentation links: PASS, 207 links across 13 files before this PLANS-only audit update (`/tmp/ebd-requirements-docs.log`).
- Production build: PASS; 211,942/250,000 initial gzipped JS bytes, 49 route modules, 111 files scanned without secret findings (`/tmp/ebd-requirements-build.log`).
- Existing CI independently verified: authenticated GitHub read confirms [main run 41348484887](https://github.com/SaifHassann/ebd-bnb/actions/runs/41348484887) completed successfully on 2026-11-01 for the exact audited application commit `f33c8ad72df7761a2300ea59e84ac39a1414543d`. This is the repository's own workflow, not the course grading script.
- Exact course input/field/env probes: registration schema rejects `{name,email,password}`; User has `passwordHash` and no `password`; provided `JWT_SECRET` is not used; course directories/example/package entry point absent; production course-only config fails with field names only. Private local environment values were never printed.
- Real DB-independent HTTP probes: no-Origin registration → 403; permitted-Origin course registration body → 400; no-Origin login → 403. No data was written.
- Root `npm test`: PASS, 908 server tests in 49 files and 37 client tests in 13 files (`/tmp/ebd-requirements-test-local.log`), exit 0. First sandbox attempt was stopped because MongoDB listeners were denied (`EPERM`), then restarted with authorized local listeners. The stopped infrastructure attempt is not a product regression or a passing test run.
- No new full E2E, Newman, coverage, clean-clone/Atlas, live-provider or three-run stability claim. Existing Phase 11 evidence remains historical.

### Additional unfinished internal specification items

At the time of this historical audit, Phase 12 had not started. The 25 November checkpoint above delivered the following items: ACC-4 data export/account deletion, AUTH-12 new-device email, REV-5 review reminders, WSH-3 sharing, MSG-5 typing, SRCH-8 histogram, UI-1 dark mode, PAY-7 reconciliation and HST-12 promotions. NTF-1 remains partial for the reminder producer. ROLE-1/2 are continuing phase gates; their partial marks are not proof of a currently missing role shell. Live deployment/provider delivery remains unverified. P2 scope is conditional under SPEC and should not be confused with mandatory course-checker failures.
