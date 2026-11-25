# AGENTS.md — ebd bn'b

You are building **ebd bn'b**, a full-featured short-term-rental marketplace (Airbnb-style), as a university final project for GIU BINF 503 "Electronic Business Development". The quality bar is a real product: every feature must work end to end from the UI.

Read the course PDF and the three project documents before making changes. The PDF takes precedence over SPEC, then AGENTS. Record each override with its PDF page in the PLANS decision log.

| File | Owns | Rule |
|---|---|---|
| `SPEC.md` | **What** to build (features, rules, data model, API) | Source of truth for behaviour. Never change it silently; propose changes under *Open questions* in `PLANS.md`. |
| `AGENTS.md` (this file) | **How** to build it (stack, conventions, done criteria) | Wins on conventions. |
| `PLANS.md` | **Where we are** (phases, progress, decisions, verification) | Update it at the end of every phase. |

## Stack (fixed: do not substitute)

- **Language:** plain JavaScript (ES2023), ES modules everywhere (`"type": "module"`, `import`/`export`). **No TypeScript**: the course requires plain JS. JSDoc types are welcome on service functions.
- **Runtime:** Node.js 24 LTS (`"engines": { "node": ">=24.15.0" }`; `.nvmrc` selects Node 24).
- **Server:** Express **5**, Mongoose (latest stable), MongoDB, Socket.IO 4.
- **Client:** React (latest stable) + Vite, React Router (latest stable, data-router API), TanStack Query 5, Tailwind CSS **4** via `@tailwindcss/vite`, react-hook-form + zod.
- **Shared:** a `shared/` workspace (`@ebd/shared`) holds zod schemas, enums and constants (amenities, statuses, policies) imported by both server and client. Validation rules are written once.
- **Tests:** Vitest + Supertest + mongodb-memory-server (`MongoMemoryReplSet`) on the server; Vitest + React Testing Library + jsdom on the client; Playwright for E2E; newman runs the Postman collection.
- **Tooling:** npm workspaces (`backend`, `frontend`, `shared`), ESLint flat config + Prettier, concurrently, GitHub Actions CI.

## Repository layout

```
/                    package.json (workspaces + root scripts), AGENTS.md, SPEC.md, PLANS.md, README.md, render.yaml
backend/
  .env.example       blank course settings followed by commented optional settings
  db.js              MongoDB connection and legacy-password migration
  app.js             builds the Express app (no listen) – imported by tests
  server.js          startup: validate env/providers → bind HTTP port → DB/photos → attach Express, Socket.IO and jobs → ready
  config/            env.js (zod-validated env), constants
  middleware/        auth, requireRole, validate, originCheck, rateLimits, upload, errorHandler, notFound
  routes/            one router per resource, mounted under /api
  controllers/       parse + validate input → call service → choose status + response
  services/          business rules; the ONLY layer that touches Mongoose models
  models/            Mongoose schemas + indexes; no HTTP knowledge
  providers/         adapters: payments/, storage/, email/, geocoding/ (real + fallback each)
  sockets/           Socket.IO auth + event handlers
  jobs/              scheduled jobs (holds, request expiry, stay completion, review windows, superhost)
  utils/             dates (night ranges), money, ids, masking, crypto
backend/test/         unit/ and integration/ (Supertest against app.js)
backend/seed/         deterministic seed script + fixtures
frontend/src/
  main.jsx, router.jsx, App.jsx
  pages/             one folder per route screen
  components/        reusable UI (ui/ primitives, layout/, listings/, booking/, …)
  services/          ALL HTTP calls (apiClient.js + one module per resource); components never call fetch directly
  hooks/             TanStack Query hooks wrapping services
  context/           AuthContext, SocketContext, ConfigContext
  lib/               formatting, dates, constants
shared/src/          zod schemas, enums, constants
e2e/                 Playwright specs + fixtures
postman/             ebd-bnb.postman_collection.json, local + production environments
docs/                WALKTHROUGH.md, ARCHITECTURE.md, API.md, SETUP_KEYS.md, DEPLOYMENT.md, screenshots/
```

## Commands (must always work from the repo root)

| Command | Does |
|---|---|
| `npm install` | Installs every workspace for development. The course examiner installs independently in backend and frontend. |
| `npm run check:course` | Exercises the PDF commands against the current commit in a fresh checkout and empty database. |
| `npm run db:check` | Pings the configured database and reports its host and name. |
| `npm run start:prod` | Starts the strict production backend serving the built SPA. |
| `npm run dev` | API on :3000 (`node --watch`), client on :5173. Vite proxies `/api` and `/socket.io` to :3000, so the browser sees one origin and cookies just work. **If `MONGODB_URI` is unset, the server starts an in-memory MongoDB replica set and auto-seeds it** (dev only, with a loud console warning). |
| `npm test` | All server + client unit/integration tests |
| `npm run test:e2e` | Playwright against a fresh in-memory DB + seed |
| `npm run test:postman` | newman runs the Postman collection against a booted test server |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run seed` | Drops and re-seeds the DB at `MONGODB_URI` |
| `npm run build` | Builds the client into `frontend/dist` |
| `npm start` | Production: one Express process serves `/api`, `/socket.io` and `frontend/dist` (SPA fallback) |
| `npm run prod:local` | Production mode locally against a throwaway in-memory DB with dummy secrets (for testing the production build) |
| `npm run make-admin -- <email>` | Grants the admin role (the only way to create an admin) |
| `npm run smoke -- --url <base>` | Hits health/config/listings on a deployed URL |
| `npm run screenshots` | Playwright captures key screens into `docs/screenshots/` |

## Conventions

**API**
- REST, plural nouns, mounted under `/api`. No verbs in paths. State transitions are noun sub-resources: `POST /api/bookings/:id/cancellation`, `POST /api/bookings/:id/decision`.
- Status codes: `200` read/update · `201` create (registration returns JSON access token and safe user) · `202` accepted (duplicate registration sends an inbox notice) · `204` delete (no body) · `400` validation error or malformed id · `401` not authenticated · `402` payment declined · `403` not allowed · `404` not found · `409` conflict (dates taken, duplicate, illegal state transition) · `429` rate limited or account locked · `500` unexpected.
- Error body (extends the Lab 3 shape): `{ "error": "Listing not found", "code": "LISTING_NOT_FOUND", "details": [...] }`. `details` only for validation.
- IDs are ObjectIds. A malformed id → `400 INVALID_ID`; a valid id that doesn't exist → `404`.
- Lists: `?page=&limit=` (default 20, max 50) → `{ data, page, limit, total }`.
- Validate every input with the shared zod schemas in a `validate()` middleware. Never trust client-computed prices, totals, roles or ownership.

**Data and time**
- Money is **integer minor units** (cents) everywhere; format only in the UI. Percentages are basis points (`1200` = 12%). Round with `Math.round` once per line item.
- Stay dates are date-only strings `YYYY-MM-DD`. A stay occupies the nights `[checkIn, checkOut)`. Do night arithmetic with string/UTC helpers in `utils/dates.js`, never with local-time `Date` objects.
- Timestamps are UTC ISO strings in API responses.
- Every "now" goes through `backend/utils/clock.js` (`now()`, overridable in tests), so expiry, review windows and refunds are testable with time travel. Never call `Date.now()` directly in services or jobs.

**Server layering (course MVC: routes → controllers → services → models)**
- Routes: method + path → middleware → controller. Nothing else.
- Controllers: read `req`, call one service function, pick the status, send the response. No Mongoose calls.
- Services: all business rules and all model access. Throw `AppError(status, code, message)`; the error middleware formats it.
- Express 5 forwards rejected promises from async handlers to the error middleware. Do not add try/catch wrappers or `express-async-handler` just to call `next(err)`.

**Client**
- Follow docs/UI_GUIDELINES.md; new screens must use the layout primitives.
- `pages/` are route screens, `components/` are reusable pieces, `services/` make the HTTP calls, `hooks/` wrap services in TanStack Query. Components never call `fetch` directly.
- Every screen has loading (skeletons), empty and error states. Mobile-first and responsive. Keyboard accessible, labelled inputs, visible focus, WCAG AA contrast.
- The UI reads runtime config (`GET /api/config`: enabled providers, public keys, feature flags). Do not bake environment-specific values into the build.
- Brand: **ebd bn'b** with its own wordmark and palette (see SPEC §UI). UX patterns may resemble Airbnb, but never use Airbnb's name, logo, icons or brand assets.

**Code style**
- Small modules, named exports, descriptive names. Comments explain *why*, not *what*.
- At genuinely course-relevant points, add a short pointer comment such as `// L3.8 body parsing: the webhook needs the raw body`. Use them sparingly. `docs/WALKTHROUGH.md` carries the full mapping.

## Express 5 and library gotchas (read before writing server code)

- `req.query` is a read-only getter in Express 5. Never mutate it; parse it into a new validated object. **Do not use `express-mongo-sanitize`** (it breaks on Express 5). Defend against operator injection with zod parsing, strict schemas and Mongoose `sanitizeFilter`.
- Wildcard paths need names in Express 5: the SPA fallback is `app.get('/{*splat}', …)`.
- The Stripe webhook needs the **raw** body. Mount `express.raw({ type: 'application/json' })` on `/api/payments/webhook` **before** the global `express.json()`.
- Socket.IO attaches to `http.createServer(app)`. Authenticate sockets with the same session checks as HTTP. Cookie handshakes also verify the expected origin.
- Render's disk is ephemeral. In production, local-disk uploads are disabled unless Cloudinary is configured. The UI shows a clear message instead of failing.

## Definition of done (applies to every phase and every task)

1. `npm run lint` and `npm test` pass. E2E specs for touched journeys pass.
2. The feature is reachable through normal UI navigation, works with **zero third-party keys** (fallback adapters), and has loading, empty and error states.
3. No TODOs, stubs, "coming soon" buttons, dead links or hard-coded fake data outside the seed.
4. New or changed endpoints are reflected in `postman/` (with status-code tests) and `docs/API.md`.
5. The relevant section of `docs/WALKTHROUGH.md` is updated.
6. `PLANS.md` is updated: progress log, decisions, verification matrix.
7. One Conventional Commit per phase (`feat(phase-3): guest browsing and search`), made after the gates pass.

## Guardrails

- **Secrets:** never commit them. `backend/.env` is gitignored. `backend/.env.example` documents the two course variables and optional settings. In development, missing secrets are generated ephemerally with a warning. In production, missing required env makes the server fail fast with a clear message.
- **Dependencies:** install only from the approved list below. If you need anything else, first write a one-line justification in the `PLANS.md` decision log and prefer a zero-dependency solution. Never install unfamiliar or typo-looking package names, never pipe a remote script into a shell, and never add packages that run postinstall scripts unless they appear below.
- **Git:** commit locally at phase ends. Never force-push, rewrite history or `reset --hard`. Do not push unless asked.
- **Tests:** never weaken, skip or delete a test to make it pass. Fix the code, or record the failure as a blocker.
- **When stuck:** after 2 failed attempts at the same failure, stop. Write the diagnosis in `PLANS.md` → *Blockers* and move to the next unblocked item.
- **Safety in test mode:** the simulated payment form is clearly labelled TEST MODE, accepts only documented test card numbers, and never stores or logs card data.

## Approved dependencies

- **server:** express, mongoose, zod, bcryptjs, jsonwebtoken, cookie-parser, helmet, express-rate-limit, multer, sharp, cloudinary, stripe, nodemailer, google-auth-library, otplib, qrcode, socket.io, pino, pino-http, node-cron, dotenv, ua-parser-js
- **server dev:** vitest, supertest, mongodb-memory-server, @faker-js/faker (seed only), newman
- **client:** react, react-dom, react-router, @tanstack/react-query, tailwindcss, @tailwindcss/vite, react-hook-form, @hookform/resolvers, zod, react-day-picker, date-fns, leaflet, react-leaflet, recharts, lucide-react, sonner, socket.io-client, @stripe/stripe-js, @stripe/react-stripe-js, @react-oauth/google, clsx, @fontsource-variable/plus-jakarta-sans
- **client dev:** vite, @vitejs/plugin-react, vitest, jsdom, @testing-library/react, @testing-library/user-event, @testing-library/jest-dom
- **root dev:** concurrently, eslint, @eslint/js, globals, eslint-plugin-react, eslint-plugin-react-hooks, prettier, @playwright/test, @axe-core/playwright, otplib (E2E 2FA codes)
