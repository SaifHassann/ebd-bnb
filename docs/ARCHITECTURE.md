# Architecture — Phase 0

The three workspaces separate HTTP/server startup, browser rendering and shared contracts. Only platform reads are implemented; there are no marketplace models or booking services yet.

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
  Controller --> Service[Platform service]
  Service --> Connection[Mongoose connection readiness]
```

`server/src/app.js` builds an app without listening. `server/src/server.js` loads/validates configuration, connects the database, creates the HTTP server and installs shutdown handlers. The HTTP server can accept Socket.IO in Phase 5; no unauthenticated placeholder socket service is mounted now.

`server/src/routes/platformRoutes.js` holds a small method/path/controller list used to mount platform routes and later compare documented routes. It is metadata, not a generic routing framework.

The browser uses a data router with lazy page imports. Config flows from the HTTP service through a TanStack Query hook into ConfigContext; components do not call fetch. Production serves one built client with the named Express 5 wildcard; `/api` misses are handled before the SPA fallback.

Secrets and environment-specific provider settings stay on the server. The DTO returned by `/api/config` is validated against a shared allowlist schema; only public identifiers reach the browser.

Database entity diagrams and booking/auth/payment sequence diagrams will be documented against their actual implementations in their owning phases; the specification remains the behavioral contract for those features.
