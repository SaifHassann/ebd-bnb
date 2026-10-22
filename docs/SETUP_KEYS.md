# Configuration and provider setup

Phases 0–1 validate planned settings, expose public configuration and provide a seeded read-only catalogue. Payment, storage, email and identity adapters are implemented in later phases; setting their keys now does not create those endpoints.

Development requires no keys or `.env`. Copy `.env.example` when changing settings; it is safe to commit the example but `.env` is ignored.

| Setting                                                            | Default / rule                                                                      |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| NODE_ENV                                                           | development; `npm start` explicitly selects production                              |
| PORT                                                               | 3000                                                                                |
| APP_URL                                                            | http://localhost:5173 in development; explicit public origin required in production |
| MONGODB_URI                                                        | disposable replica set when absent in dev/test; required in production              |
| JWT_ACCESS_SECRET                                                  | at least 32 bytes; ephemeral in dev/test, stable in production                      |
| TWO_FACTOR_ENCRYPTION_KEY                                          | 32-byte base64 value; same development/production rule                              |
| LOCATION_PRIVACY_SECRET                                            | independent 32-byte base64 value; stable in production                              |
| CURRENCY                                                           | uppercase three-letter currency code; USD                                           |
| SERVICE_FEE_GUEST_BPS / SERVICE_FEE_HOST_BPS / TAX_BPS             | 1200 / 300 / 0; integers 0–10000                                                    |
| LOG_LEVEL                                                          | info; pino level or silent                                                          |
| STRIPE_SECRET_KEY / STRIPE_PUBLISHABLE_KEY / STRIPE_WEBHOOK_SECRET | complete test-key trio or all absent; partial/live configuration rejected           |
| CLOUDINARY_URL                                                     | Cloudinary URL; absent disables production upload eligibility                       |
| SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / EMAIL_FROM         | host/auth/from complete when SMTP configured; port 587; required in production      |
| GOOGLE_CLIENT_ID                                                   | absent means Google button hidden once auth ships                                   |
| GEOCODER_USER_AGENT                                                | descriptive identity including contact email; absent means manual pin fallback      |

Generate each secret independently:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Never paste generated secrets into tracked documents. Phase 2 documents SMTP/dev mailbox, Phase 4 Cloudinary/geocoding, Phase 5 Stripe CLI/webhooks and Phase 9 Google/TOTP setup against their actual implementations.

`API_PROXY_TARGET` is an optional **development tooling** override for Vite's API/WebSocket proxy; the E2E runner uses port 3100. It is not a value embedded in the browser build.

The full zero-key path needs network access for package/binary downloads, demo photos and later maps; it is not an offline promise. `prod:local` uses dummy SMTP settings on loopback for configuration/routing and seeded catalogue checks, and does not send email.
