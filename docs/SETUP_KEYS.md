# Configuration and provider setup

The application selects payment, storage, email and geocoding adapters from server configuration. The browser reads public provider availability through `/api/config`; restarting the server applies configuration without rebuilding the client. Phase 9 adds Google identity and authenticator setup.

Development requires no keys or `.env`. Copy `.env.example` when changing settings; it is safe to commit the example but `.env` is ignored.

| Setting                                                            | Default / rule                                                                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| NODE_ENV                                                           | development; `npm start` explicitly selects production                                                              |
| PORT                                                               | 3000                                                                                                                |
| APP_URL                                                            | http://localhost:5173 in development; explicit public origin required in production                                 |
| MONGODB_URI                                                        | disposable replica set when absent in dev/test; required in production                                              |
| JWT_ACCESS_SECRET                                                  | at least 32 bytes; ephemeral in dev/test, stable in production                                                      |
| TWO_FACTOR_ENCRYPTION_KEY                                          | 32-byte base64 value; same development/production rule                                                              |
| LOCATION_PRIVACY_SECRET                                            | independent 32-byte base64 value; stable in production                                                              |
| CURRENCY                                                           | uppercase three-letter currency code; USD                                                                           |
| SERVICE_FEE_GUEST_BPS / SERVICE_FEE_HOST_BPS / TAX_BPS             | 1200 / 300 / 0; integers 0–10000                                                                                    |
| LOG_LEVEL                                                          | info; pino level or silent                                                                                          |
| STRIPE_SECRET_KEY / STRIPE_PUBLISHABLE_KEY / STRIPE_WEBHOOK_SECRET | complete test-key trio or all absent; partial/live configuration rejected                                           |
| CLOUDINARY_URL                                                     | Cloudinary URL; absent disables production upload eligibility                                                       |
| SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / EMAIL_FROM         | host/auth/from complete when SMTP configured; port 587; required in production                                      |
| GOOGLE_CLIENT_ID                                                   | absent means Google button hidden; web client ID: `digits-client.apps.googleusercontent.com`                        |
| GEOCODER_USER_AGENT                                                | descriptive identity including contact email; absent means manual pin fallback                                      |
| GEOCODER_URL                                                       | `https://nominatim.openstreetmap.org/search`; explicit Find on map requests only                                    |
| PIXABAY_API_KEY                                                    | one-time `photos:fetch` acquisition only; absent selects anonymous Openverse; never required by application startup |

Generate each secret independently:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Never paste generated secrets into tracked documents. SMTP/dev mailbox is documented below; Phase 4 documents Cloudinary/geocoding, Phase 5 Stripe CLI/webhooks and Phase 9 Google/TOTP setup against their actual implementations.

`TWO_FACTOR_ENCRYPTION_KEY` and `LOCATION_PRIVACY_SECRET` must each decode to exactly 32 bytes, represented as 44 base64 characters ending in `=`. A 64-character hexadecimal key is a different encoding: convert its existing bytes from hex to base64 locally, then replace only that variable in your private `.env`. Do not paste the value into chat or tracked files. `JWT_ACCESS_SECRET` instead accepts a string of at least 32 bytes. Keep all three independent and stable. Missing development secrets are generated ephemerally; **2FA secrets encrypted with a generated key will not decrypt after a restart**. Production requires all three stable keys.

Omitting optional provider variables is valid in development: no MongoDB URI uses the disposable seeded replica set, no Stripe trio uses TEST MODE payments, no Cloudinary uses local uploads, no SMTP uses the local mailbox, and no geocoder identity uses manual pin placement. `SMTP_PORT` defaults to 587 and `GEOCODER_URL` defaults to `https://nominatim.openstreetmap.org/search`. `PIXABAY_API_KEY` is recognized only by the separate curation script, not `config/env.js`.

### Correct an existing hexadecimal location key on macOS

If the name-only audit flags `LOCATION_PRIVACY_SECRET` because its current value is 64 hexadecimal characters, preserve those same 32 bytes. From the repository root, this optional command copies the base64 representation to your clipboard without printing it or changing `.env`:

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { parse } from 'dotenv';
const value = parse(readFileSync('.env')).LOCATION_PRIVACY_SECRET;
if (!/^[a-f0-9]{64}$/i.test(value ?? '')) {
  throw new Error('LOCATION_PRIVACY_SECRET is not a 64-character hexadecimal value');
}
execFileSync('pbcopy', { input: Buffer.from(value, 'hex').toString('base64') });
console.log('Converted LOCATION_PRIVACY_SECRET copied; .env was not changed.');
JS
```

Paste over only the value after `LOCATION_PRIVACY_SECRET=` in your editor and save. It should now be 44 base64 characters ending in `=`. Keep `TWO_FACTOR_ENCRYPTION_KEY` and the other existing keys unchanged. This is an encoding correction, not a key rotation.

## Google Auth Platform setup

1. Select your project in Google Cloud Console → **Google Auth Platform**. In **Branding**, set the app name to **ebd bn'b**, choose a support email and developer contact, and save. Supply your actual homepage/privacy links and authorized domains for a published deployment.
2. In **Audience**, choose the appropriate audience. For an external app in Testing, add the Google accounts you will use under **Test users**. Use only the basic sign-in profile/email scopes; this app does not request Google API access.
3. In **Clients**, create or open a **Web application** OAuth client. Add **both** `http://localhost` and `http://localhost:5173` under **Authorized JavaScript origins**. Origins have no path. Add your exact HTTPS production origin separately when deploying; `127.0.0.1` is a different origin.
4. Put the web client ID in `GOOGLE_CLIENT_ID` in the private root `.env`. No Google client secret is used. Keep `APP_URL` aligned with the browser origin and restart `npm run dev`.
5. Open the app at `http://localhost:5173`, choose the Google button and sign in as an allowed test user. Test linking/unlinking from Account → Login & security. Google-only accounts set a first password through the password-reset email flow before unlinking Google.

The JavaScript callback sends the Google ID token to the server for signature, audience and verified-email checks. Automated tests inject a mock verifier and intercept Google browser resources; they never call Google, even when the developer's `.env` has a client ID. Actual Google account sign-in remains a manual check. Without `GOOGLE_CLIENT_ID`, the button is hidden.

References: [Google Identity Services setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid), [server ID-token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).

`API_PROXY_TARGET` is an optional **development tooling** override for Vite's API/WebSocket proxy; the E2E runner uses port 3100. It is not a value embedded in the browser build.

The full zero-key path needs network access for package/binary downloads and map tiles; it is not an offline promise. `prod:local` uses dummy SMTP settings on loopback for configuration/routing and seeded catalogue checks, and cannot deliver real email. Use development mode for mailbox signup/reset; production delivery is exercised through an injected SMTP transport in integration tests.

## SMTP and the development mailbox

Without SMTP variables, run `npm run dev` and use Account → Development mailbox. Sign up or request a reset, select your email, and use its explicit verification/reset link. All local accounts are visible; never run this development server as a public service. Production always returns 404 for `/api/dev/mail` and requires SMTP.

For delivery, set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM using your provider's SMTP credentials and a permitted sender. Port 465 uses TLS immediately; other ports require STARTTLS. Set APP_URL to the browser's public origin so generated links and the Origin/Referer check agree, then restart the server. Send a signup/reset from the UI and check the provider's delivery log/inbox; delivery failures record only EMAIL_DELIVERY_FAILED, without secrets or recipient/token values.

SMTP adapter tests inject a transport and verify sender, escaped HTML, plain text and disabled file/URL access. They do not claim a real SMTP delivery without account credentials. Production sessions use Secure cookies; deploy with HTTPS and a stable JWT_ACCESS_SECRET or restarts will sign out access tokens.

## Property photo curation

Bundled masters and their exact attribution live in `server/seed/assets/photos/` and root `CREDITS.md`. Normal seeding and browsing use these local assets without calling photo providers. Startup also regenerates missing bundled derivatives after an ephemeral-disk restart; it does not reseed a configured persistent database. Acquisition is a separate maintainer workflow. See PLANS for the review evidence and current verification status.

Run `npm run photos:fetch` only when refreshing the curated image collection. The script loads the ignored local `.env`; `PIXABAY_API_KEY` selects Pixabay, otherwise it calls Openverse anonymously. It caches search metadata and candidate WebPs in ignored `.cache/photos/` and resumes those cached searches. `npm run photos:fetch -- --query "Nubian guesthouse"` limits discovery to one search. Errors stop acquisition without automatic retries; honor provider Retry-After limits before resuming. Keys and authenticated request URLs are never written to metadata or logs.

The [Openverse API](https://api.openverse.org/v1/) query uses `license=cc0,pdm,by`, `license_type=commercial,modification`, `aspect_ratio=wide` and `category=photograph` and anonymous `page_size=20`. A second allowlist check rejects other licenses even if returned by the provider. The [Pixabay API](https://pixabay.com/api/docs/) uses `image_type=photo`, `orientation=horizontal`, `safesearch=true` and `min_width=1200`; those images use the Pixabay Content License, not a Creative Commons license.

Review **every downloaded candidate**, opening full-size images whenever people, watermarks or quality are uncertain. Check the original source's license, then create a local review JSON with `accepted` and `rejected` arrays. Every candidate ID must appear exactly once. An accepted entry has `id`, a descriptive `caption`, matching property `types` (for example `apartment`, `villa`, `guesthouse`, `eco_lodge`), `cover: true` for cover candidates, `licenseCheckedAtSource: true` and `visualReview: "property; no identifiable people; no watermark; good quality"`. A rejected entry has `id` and a concrete `reason`. Never set those review fields without actually checking the image/source.

`npm run photos:fetch -- --accept /absolute/path/to/review.json` accepts 75–90 reviewed photographs, copies one ≤1600 px quality-75 WebP master per photo into `server/seed/assets/photos/`, writes `manifest.json`, and generates root `CREDITS.md` with provider, author, source URL, exact license and conversion changes. `server/seed/photos.js` generates responsive derivatives through the shared `providers/storage/images.js` sharp module, caches them in ignored `server/uploads/`, and assigns 6–10 matching photographs per listing with a reviewed cover. An image smaller than 1600 px retains its actual width instead of being enlarged. The same module owns decoding, orientation, quality and metadata stripping for host uploads. Keep only reviewed masters in Git and record their actual byte total in PLANS before the required seed commit.

Phase 4 photo uploads use `CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME` in production. Keep it in server environment secrets only. With no key, development/test use the same processed WebP variants on local disk; production clearly disables new uploads. Use a contact-bearing `GEOCODER_USER_AGENT` to enable the explicit Find on map action. `GEOCODER_URL` defaults to the configured Nominatim search endpoint and can be replaced without rebuilding. Follow the [provider policy](https://operations.osmfoundation.org/policies/nominatim/): explicit queries only, no autocomplete, caching, attribution, and at most one request per second. Without configuration, coordinates and the draggable pin work directly.

## Phase 5 Stripe verification

Zero-key mode uses the simulated adapter; all gates run without Stripe keys. Supply the complete test trio (`STRIPE_SECRET_KEY=sk_test_…`, `STRIPE_PUBLISHABLE_KEY=pk_test_…`, `STRIPE_WEBHOOK_SECRET=whsec_…`) to select Stripe; partial/live-key configuration is rejected. Forward Stripe test webhooks to `/api/payments/webhook` and use its signing secret. The frontend obtains the publishable key from `/api/config` and renders the Payment Element; server-side confirmation waits for `payment_intent.succeeded`.

This phase's `.env` contained no Stripe keys. Verification uses a mocked Stripe SDK for PaymentIntent/refund calls and locally generated signed payloads for the actual Stripe signature parser. Tests cover bad signatures, live-mode rejection, identity/amount/currency mismatches, duplicate events, late-refund stable keys and interrupted transaction retries. No real Stripe network flow is claimed and no gate requires credentials. References: [Stripe webhooks](https://docs.stripe.com/webhooks), [PaymentIntents](https://docs.stripe.com/api/payment_intents/create), [refunds](https://docs.stripe.com/api/refunds/create), [idempotency](https://docs.stripe.com/api/idempotent_requests).

## Authenticator and lost-device demonstration

Keep `TWO_FACTOR_ENCRYPTION_KEY` stable in the root `.env` when using a persistent development database. The development auto-generated fallback prints a loud warning that stored 2FA secrets **won’t decrypt after a restart**. Do not rotate this key casually: existing secrets need the original key. If it is lost, users can still consume unused backup codes; an authenticated administrator can perform the audited recovery below. Back up application configuration securely outside the repository.

On Login & security, choose **Set up authenticator**, scan the QR code or enter the manual setup key, then confirm a current six-digit code within ten minutes. Save the ten one-time codes using **Copy backup codes** or **Download codes (.txt)**. They are shown once; regeneration invalidates every previous code. Password or Google login then requires the authenticator/backup challenge. Only verified accounts can enable 2FA. Password accounts disable with their password; Google-only accounts disable with an authenticator code.

For a lost device with no usable backup code, an admin opens **Users → User 360 → Reset 2FA**, supplies a factual support reason and confirms recent authentication. Verify the account owner through the support process first. Recovery revokes every target session, clears pending/enabled secrets and backup hashes, records the reason in the audit history and emails the user. Administrators see status and devices only. The user signs in again and enrolls a new authenticator.

The fourth development/test demo account and its intentionally public authenticator secret are documented in README and printed only by the development/test seed banner. Never reuse that secret for a real account. Normal production seeding excludes the fourth identity. Automated tests use isolated databases, dummy encryption keys, locally generated TOTP and mocked Google verification; they never read root provider keys or call Google.
