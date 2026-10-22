# ebd bn'b

A short-term-rental marketplace for GIU BINF 602, written in plain JavaScript. The implementation is delivered in gated phases; **Phase 1 adds a seeded read-only catalogue, listing details and the shared pricing engine**. Browse 53 fictional stays, filter by text/category and open their details; authentication, listing writes and booking arrive in later phases.

## Run locally

Use Node 24 LTS (`.nvmrc`; verified with 24.22.0) and npm 11. The root engine floor retains the course's `>=22.12` declaration, but the pinned latest React Router/jsdom require newer Node minors: use Node 24.22.0 or later in that LTS line rather than the minimum declaration.

```sh
npm install
npm run build
npm run dev
```

Open [localhost:5173](http://localhost:5173). The API runs on port 3000; Vite proxies `/api` and `/socket.io`. No `.env` or third-party keys are needed: missing secrets are generated with warnings and a disposable MongoDB replica set starts automatically. The first run needs internet to download npm packages and MongoDB; data disappears when this database stops.

The disposable database auto-seeds 45 Egyptian and 8 Berlin listings and prints these verified demo accounts. Their passwords are bcrypt-hashed at cost 12; the login UI/API arrives in Phase 2.

| Account | Email             | Password      |
| ------- | ----------------- | ------------- |
| Guest   | guest@ebdbnb.test | Nile!Stay602  |
| Host    | host@ebdbnb.test  | Cedar!Home602 |
| Admin   | admin@ebdbnb.test | Atlas!Desk602 |

The demo host owns six listings, including **Nile View Apartment**, **Beach House** and **Desert Eco-Lodge**. Photos use seeded Picsum URLs and are generic, replaceable illustrations, not property photographs. Ratings remain empty until legitimate booking/review fixtures arrive in their owning phases.

## Commands available now

| Command                                        | Purpose                                                                     |
| ---------------------------------------------- | --------------------------------------------------------------------------- |
| `npm run dev`                                  | API watch process + Vite client                                             |
| `npm test`                                     | Server unit/integration and client tests                                    |
| `npm run lint`                                 | ESLint flat-config checks                                                   |
| `npm run format` / `npm run format:check`      | Prettier; preserves the three authored planning files                       |
| `npm run build`                                | Build `client/dist`                                                         |
| `npm start`                                    | Production server; requires valid production environment and a built client |
| `npm run prod:local`                           | Production server with isolated disposable DB/dummy secrets                 |
| `npm run test:e2e`                             | Chromium checks with fresh DB and isolated ports 3100/5273                  |
| `npm run test:postman`                         | Newman with fresh DB and an ephemeral API port                              |
| `npm run test:coverage`                        | Server V8 coverage report and configured thresholds                         |
| `npm run smoke -- --url http://localhost:3000` | Health/config/listings contract checks                                      |
| `npm run screenshots`                          | Built production-local screenshots into `docs/screenshots`                  |

Before browser tests or screenshots, run `npx playwright install chromium`. Build before screenshots or production-local preview. `npm run seed` drops and reseeds the database named by `MONGODB_URI`; `npm run make-admin -- <email>` adds the admin role to an existing active account. Both require an explicit URI and load root `.env`; neither silently creates a throwaway database. Seed and CLI use the same internal promotion service, with no public admin-grant endpoint. Normal startup with an explicit URI never drops or seeds it.

## Current screens

![Desktop home](docs/screenshots/home-desktop.png)

The mobile layout has bottom navigation, and the About dialog supports keyboard focus trapping, Escape and focus restoration. Config loads from the server and has a skeleton, failure state and retry.

## Configuration and documentation

Copy `.env.example` to `.env` only to override defaults. It documents every planned provider variable; [provider setup](docs/SETUP_KEYS.md) explains which are used now and which accompany later phases. Development/test is the zero-key path; production needs a persistent MongoDB URI, stable secrets and SMTP configuration, with Cloudinary required to enable uploads.

- [Execution plan and verification matrix](PLANS.md)
- [Product specification](SPEC.md)
- [Exam walkthrough](docs/WALKTHROUGH.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Production/local deployment](docs/DEPLOYMENT.md)
- [Postman collection](postman/ebd-bnb.postman_collection.json)

No remote deployment has been performed. Phases 2–11 remain unimplemented.
