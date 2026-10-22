# Configuration and provider setup

Phases 0–2 provide the seeded catalogue, authentication, draft CRUD and SMTP/development mailbox email adapters. Payment, storage and Google identity adapters arrive in their owning later phases; setting their keys does not create those endpoints.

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
| GOOGLE_CLIENT_ID                                                   | absent means Google button hidden; Google sign-in ships in Phase 9                  |
| GEOCODER_USER_AGENT                                                | descriptive identity including contact email; absent means manual pin fallback      |

Generate each secret independently:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Never paste generated secrets into tracked documents. SMTP/dev mailbox is documented below; Phase 4 documents Cloudinary/geocoding, Phase 5 Stripe CLI/webhooks and Phase 9 Google/TOTP setup against their actual implementations.

`API_PROXY_TARGET` is an optional **development tooling** override for Vite's API/WebSocket proxy; the E2E runner uses port 3100. It is not a value embedded in the browser build.

The full zero-key path needs network access for package/binary downloads, demo photos and later maps; it is not an offline promise. `prod:local` uses dummy SMTP settings on loopback for configuration/routing and seeded catalogue checks, and cannot deliver real email. Use development mode for mailbox signup/reset; production delivery is exercised through an injected SMTP transport in integration tests.

## SMTP and the development mailbox

Without SMTP variables, run `npm run dev` and use Account → Development mailbox. Sign up or request a reset, select your email, and use its explicit verification/reset link. All local accounts are visible; never run this development server as a public service. Production always returns 404 for `/api/dev/mail` and requires SMTP.

For delivery, set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM using your provider's SMTP credentials and a permitted sender. Port 465 uses TLS immediately; other ports require STARTTLS. Set APP_URL to the browser's public origin so generated links and the Origin/Referer check agree, then restart the server. Send a signup/reset from the UI and check the provider's delivery log/inbox; delivery failures record only EMAIL_DELIVERY_FAILED, without secrets or recipient/token values.

SMTP adapter tests inject a transport and verify sender, escaped HTML, plain text and disabled file/URL access. They do not claim a real SMTP delivery without account credentials. Production sessions use Secure cookies; deploy with HTTPS and a stable JWT_ACCESS_SECRET or restarts will sign out access tokens.
