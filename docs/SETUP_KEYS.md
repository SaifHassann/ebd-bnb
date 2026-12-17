# Configuration and provider setup

The application selects payment, storage, email and geocoding adapters from server configuration. The browser reads public provider availability through `/api/config`; restarting the server applies configuration without rebuilding the client. Google identity and authenticator setup share the same runtime configuration. Follow [DEPLOYMENT.md](DEPLOYMENT.md) for the complete Render/Atlas production checklist.

For the course, copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` and `JWT_SECRET`. Running with both unset starts a disposable development demo. Optional providers have local fallbacks.

| Setting                                                            | Default / rule                                                                                                                             |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| NODE_ENV                                                           | development; `npm run start:prod` explicitly selects production                                                                            |
| PORT                                                               | 3000                                                                                                                                       |
| APP_URL                                                            | http://localhost:5173 in development; set the public origin in production except on Render, which supplies it                              |
| MONGODB_URI                                                        | disposable replica set when absent in dev/test; required in production                                                                     |
| JWT_SECRET                                                         | supplied course signing secret, at least 32 bytes in strict production                                                                     |
| TWO_FACTOR_ENCRYPTION_KEY                                          | 32-byte base64 value, derived from the course JWT secret when omitted in development                                                       |
| LOCATION_PRIVACY_SECRET                                            | independent 32-byte base64 value in production, derived for course development                                                             |
| CURRENCY                                                           | uppercase three-letter currency code; USD                                                                                                  |
| SERVICE_FEE_GUEST_BPS / SERVICE_FEE_HOST_BPS / TAX_BPS             | 1200 / 300 / 0; integers 0–10000                                                                                                           |
| LOG_LEVEL                                                          | info; pino level or silent                                                                                                                 |
| STRIPE_SECRET_KEY / STRIPE_PUBLISHABLE_KEY / STRIPE_WEBHOOK_SECRET | complete test-key trio or all absent; partial/live configuration rejected                                                                  |
| CLOUDINARY_URL                                                     | Cloudinary URL; absent disables production upload eligibility                                                                              |
| RESEND_API_KEY / EMAIL_FROM / RESEND_TEST_RECIPIENT                | Resend API key and verified sender for regular delivery; no-domain sandbox requires its test sender plus a single locked account recipient |
| BREVO_API_KEY / EMAIL_FROM                                         | Optional Brevo transactional API key and active verified sender; cannot be combined with Resend                                            |
| SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS                      | complete SMTP credentials on other hosts; port 587; production needs one complete provider                                                 |
| SEED_ADMIN_PASSWORD                                                | private strong administrator password; required only for production seeding, never printed                                                 |
| MONGOMS_DISABLE_POSTINSTALL                                        | set 1 on Render/CI to prevent Mongo binary download during npm install                                                                     |
| GOOGLE_CLIENT_ID                                                   | absent means Google button hidden; web client ID: `digits-client.apps.googleusercontent.com`                                               |
| GEOCODER_USER_AGENT                                                | descriptive identity including contact email; absent means manual pin fallback                                                             |
| GEOCODER_URL                                                       | `https://nominatim.openstreetmap.org/search`; explicit Find on map requests only                                                           |
| PIXABAY_API_KEY                                                    | one-time `photos:fetch` acquisition only; absent selects anonymous Openverse; never required by application startup                        |

Generate each secret independently:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Never paste generated secrets into tracked documents. Generate fresh production values; never copy development secrets. Resend/Brevo/SMTP/mailbox, Cloudinary/geocoding, Stripe and Google/TOTP setup are documented below.

`TWO_FACTOR_ENCRYPTION_KEY` and `LOCATION_PRIVACY_SECRET` must each decode to exactly 32 bytes, represented as 44 base64 characters ending in `=`. A 64-character hexadecimal key is a different encoding: convert its existing bytes from hex to base64 locally, then replace only that variable in your private `.env`. Do not paste the value into chat or tracked files. `JWT_SECRET` instead accepts a string of at least 32 bytes. Keep all three independent and stable. Missing development secrets are generated ephemerally; **2FA secrets encrypted with a generated key will not decrypt after a restart**. Production requires all three stable keys.

Omitting optional provider variables is valid in development: no MongoDB URI uses the disposable seeded replica set, no Stripe trio uses TEST MODE payments, no Cloudinary uses local uploads, no Resend, Brevo or SMTP uses the local mailbox, and no geocoder identity uses manual pin placement. `SMTP_PORT` defaults to 587 and `GEOCODER_URL` defaults to `https://nominatim.openstreetmap.org/search`. `PIXABAY_API_KEY` is recognized only by the separate curation script, not `config/env.js`.

#On a fresh clone, copy `backend/.env.example` to `backend/.env`. The examiner supplies only `MONGODB_URI` and `JWT_SECRET`. Before seeding a persistent Atlas database, set a unique `SEED_ADMIN_PASSWORD` in the private environment. Published local guest, host and authenticator credentials work only with disposable fixtures. For the live demonstration, create accounts that can receive actual mail. [Deployment](DEPLOYMENT.md)

## Correct an existing hexadecimal location key on macOS

If the name-only audit flags `LOCATION_PRIVACY_SECRET` because its current value is 64 hexadecimal characters, preserve those same 32 bytes. From the repository root, this optional command copies the base64 representation to your clipboard without printing it or changing `.env`:

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { parse } from 'dotenv';
const value = parse(readFileSync('backend/.env')).LOCATION_PRIVACY_SECRET;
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
2. In **Audience**, choose the appropriate audience. For an external app in Testing, add demonstration accounts under **Test users** where Google requires them. Basic `openid`, email and profile sign-in has an exception to the usual test-user/expiry restrictions; this app requests no other Google API scopes. Publishing changes audience availability and may require branding/domain verification; it is separate from adding an authorized origin. See [Google audience rules](https://support.google.com/cloud/answer/15549945).
3. In **Clients**, create or open a **Web application** OAuth client. Add **both** `http://localhost` and `http://localhost:5173` under **Authorized JavaScript origins**. Origins have no path. Add your exact HTTPS production origin separately when deploying; `127.0.0.1` is a different origin.
4. Put the web client ID in `GOOGLE_CLIENT_ID` in the private `backend/.env`. No Google client secret is used. Keep `APP_URL` aligned with the browser origin and restart `npm run dev`.
5. Open the app at `http://localhost:5173`, choose the Google button and sign in as an allowed test user. Test linking/unlinking from Account → Login & security. Google-only accounts set a first password through the password-reset email flow before unlinking Google.

The JavaScript callback sends the Google ID token to the server for signature, audience and verified-email checks. Automated tests inject a mock verifier and intercept Google browser resources; they never call Google, even when the developer's `.env` has a client ID. Actual Google account sign-in remains a manual check. Without `GOOGLE_CLIENT_ID`, the button is hidden.

If publishing requires branding verification, supply public homepage/privacy-policy URLs on a verified domain. The app’s `/account/privacy` screen is authenticated and is not a public policy URL. Testing/basic sign-in and branded production verification are separate choices.

References: [Google Identity Services setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid), [server ID-token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).

`API_PROXY_TARGET` is an optional **development tooling** override for Vite's API/WebSocket proxy; the E2E runner uses port 3100. It is not a value embedded in the browser build.

The full zero-key path needs network access for package/binary downloads and map tiles; it is not an offline promise. `prod:local` and `verify:production` own an isolated loopback HTTP email fixture and mock credentials. They exercise the real production email adapter/readiness path without sending mail. In production, `APP_URL` takes precedence; when it is absent on Render, startup uses Render's `RENDER_EXTERNAL_URL`.

## Resend HTTP email, Brevo, SMTP and the development mailbox

1. For regular delivery, verify a domain/subdomain whose DNS your team controls. Add Resend's displayed DNS records and wait until sending is enabled. Create a Resend API key and set `RESEND_API_KEY`; set `EMAIL_FROM` to an address at that verified domain. Keep `APP_URL` equal to the browser origin so links and cookie checks agree.
2. Without a domain, set `EMAIL_FROM=onboarding@resend.dev` and `RESEND_TEST_RECIPIENT` to the Resend account email. The app allows sends only to that address. This supports a single-recipient demo, not general user verification/reset email. No-domain mode does not list domains during startup; the first send validates the key. See Resend's [403 test-sender restriction](https://resend.com/docs/api-reference/errors).
3. With a verified domain, startup calls `GET https://api.resend.com/domains?limit=100` and checks sending capability. Messages use `POST https://api.resend.com/emails` with sender, recipient, subject, HTML and text. Responses and credentials are never logged; HTTP or network failures use a sanitized error.
4. Test signup verification and password reset with the configured recipient; startup readiness does not prove delivery to an inbox. See [Resend verified domains](https://resend.com/docs/dashboard/domains/introduction), [domain status](https://resend.com/docs/dashboard/domains/manage-domains), [list domains API](https://resend.com/docs/api-reference/domains/list-domains) and [send email API](https://resend.com/docs/api-reference/emails/send-email).

`RESEND_API_KEY` takes precedence over SMTP and cannot be set with `BREVO_API_KEY`. For another host, leave both HTTP keys absent and configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM`. Port 465 uses immediate TLS; other ports require STARTTLS. Production verifies connectivity/authentication before listening. Render Free blocks ports 25/465/587, so use an HTTP provider there. See [Render Free limitations](https://render.com/docs/free). Brevo remains available as a compatible HTTP alternative by setting only `BREVO_API_KEY` and its matching `EMAIL_FROM`.

With no external provider, `npm run dev` exposes **Account → Development mailbox**. Signup/reset messages and explicit safe action links complete the local flow; all local accounts' messages are visible. The mailbox is unavailable in production, which refuses missing/unready delivery configuration. SMTP and both HTTP adapters have tests using local fakes; they never send real email. Post-commit delivery failures log only sanitized codes and cannot reveal account existence.

## Cloudinary uploads and geocoding

1. Create a Cloudinary account/product environment. Open **Settings → API Keys**, locate your cloud name and generate a new production API key/secret pair, then copy the environment URL into private `CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME`.
2. Restart the app. As a verified user, open **Hosting → Listings → Create a listing → Photos**, upload a JPEG/PNG/WebP and inspect its responsive variants. With no Cloudinary key, development uses local disk; production disables new uploads with an explicit message.
3. For the production seed, pass the same `CLOUDINARY_URL` on the laptop. It uploads the committed reviewed photos and records HTTPS URLs; without it the application serves its bundled seed derivatives from `/uploads/` and recreates them after ephemeral-disk restarts. This does not enable arbitrary production local uploads. See [Cloudinary credentials](https://cloudinary.com/documentation/finding_your_credentials_tutorial).
4. Geocoding needs no API key. Set a descriptive `GEOCODER_USER_AGENT` with a real contact email to enable **Find on map**, and retain the default `GEOCODER_URL` unless deliberately changing providers. Manual coordinates/pin placement works without configuration. Requests are explicit, cached and serialized to at most one per second; never use the public Nominatim service for autocomplete. See [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/).

## Property photo curation

Bundled masters and their exact attribution live in `backend/seed/assets/photos/` and root `CREDITS.md`. Normal development seeding uses these local assets without calling acquisition providers; configured production seeding uploads derivatives to Cloudinary. Startup also regenerates missing bundled derivatives after an ephemeral-disk restart; it does not reseed a configured persistent database. Acquisition is a separate maintainer workflow. See PLANS for the review evidence and current verification status.

Run `npm run photos:fetch` only when refreshing the curated image collection. The script loads the ignored local `.env`; `PIXABAY_API_KEY` selects Pixabay, otherwise it calls Openverse anonymously. It caches search metadata and candidate WebPs in ignored `.cache/photos/` and resumes those cached searches. `npm run photos:fetch -- --query "Nubian guesthouse"` limits discovery to one search. Errors stop acquisition without automatic retries; honor provider Retry-After limits before resuming. Keys and authenticated request URLs are never written to metadata or logs.

The [Openverse API](https://api.openverse.org/v1/) query uses `license=cc0,pdm,by`, `license_type=commercial,modification`, `aspect_ratio=wide` and `category=photograph` and anonymous `page_size=20`. A second allowlist check rejects other licenses even if returned by the provider. The [Pixabay API](https://pixabay.com/api/docs/) uses `image_type=photo`, `orientation=horizontal`, `safesearch=true` and `min_width=1200`; those images use the Pixabay Content License, not a Creative Commons license.

Review **every downloaded candidate**, opening full-size images whenever people, watermarks or quality are uncertain. Check the original source's license, then create a local review JSON with `accepted` and `rejected` arrays. Every candidate ID must appear exactly once. An accepted entry has `id`, a descriptive `caption`, matching property `types` (for example `apartment`, `villa`, `guesthouse`, `eco_lodge`), `cover: true` for cover candidates, `licenseCheckedAtSource: true` and `visualReview: "property; no identifiable people; no watermark; good quality"`. A rejected entry has `id` and a concrete `reason`. Never set those review fields without actually checking the image/source.

`npm run photos:fetch -- --accept /absolute/path/to/review.json` accepts 75–90 reviewed photographs, copies one ≤1600 px quality-75 WebP master per photo into `backend/seed/assets/photos/`, writes `manifest.json`, and generates root `CREDITS.md` with provider, author, source URL, exact license and conversion changes. `backend/seed/photos.js` generates responsive derivatives through the shared `providers/storage/images.js` sharp module, caches them in ignored `backend/uploads/`, and assigns 6–10 matching photographs per listing with a reviewed cover. An image smaller than 1600 px retains its actual width instead of being enlarged. The same module owns decoding, orientation, quality and metadata stripping for host uploads. Keep only reviewed masters in Git and record their actual byte total in PLANS before the required seed commit.

Phase 4 photo uploads use `CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME` in production. Keep it in server environment secrets only. With no key, development/test use the same processed WebP variants on local disk; production clearly disables new uploads. Use a contact-bearing `GEOCODER_USER_AGENT` to enable the explicit Find on map action. `GEOCODER_URL` defaults to the configured Nominatim search endpoint and can be replaced without rebuilding. Follow the [provider policy](https://operations.osmfoundation.org/policies/nominatim/): explicit queries only, no autocomplete, caching, attribution, and at most one request per second. Without configuration, coordinates and the draggable pin work directly.

## Optional Stripe test payments

Zero-key mode uses the clearly labelled simulated adapter. To use Stripe:

1. Create/sign in to a Stripe account and select its **test environment**. Copy the test secret and publishable keys into `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY`.
2. Install/sign in to the official Stripe CLI and run `stripe listen --forward-to localhost:3000/api/payments/webhook`. Put the displayed local `whsec_…` in `STRIPE_WEBHOOK_SECRET` and restart the app. Treat CLI output as private; do not paste signing secrets into source or chat.
3. Complete a real application booking with the test Payment Element; wait for the signed success webhook and confirmed trip. A generic `stripe trigger` fixture without this application's booking metadata is not a valid booking payment.
4. On production create a separate HTTPS webhook endpoint `https://<service>.onrender.com/api/payments/webhook` with `payment_intent.succeeded`, `payment_intent.payment_failed`, `refund.updated`, `refund.failed`. Use that endpoint's signing secret, not the CLI secret. Exercise cancellation and duplicate webhook delivery in the Stripe test dashboard.

The complete test-key trio selects Stripe; partial/live keys fail validation. The browser reads only the publishable key from runtime config. Automated tests mock PaymentIntent/refund HTTP and generate signed payloads for the actual signature parser; they cover identity/amount/currency mismatches, live-mode rejection, duplicates, late refunds and interrupted retries. References: [Stripe CLI webhook testing](https://docs.stripe.com/webhooks/test), [webhooks](https://docs.stripe.com/webhooks), [PaymentIntents](https://docs.stripe.com/api/payment_intents/create), [refunds](https://docs.stripe.com/api/refunds/create), [idempotency](https://docs.stripe.com/api/idempotent_requests).

## Authenticator and lost-device demonstration

Keep `TWO_FACTOR_ENCRYPTION_KEY` stable in the private `backend/.env` when using a persistent development database. The development auto-generated fallback prints a loud warning that stored 2FA secrets **won’t decrypt after a restart**. Do not rotate this key casually: existing secrets need the original key. If it is lost, users can still consume unused backup codes; an authenticated administrator can perform the audited recovery below. Back up application configuration securely outside the repository.

On Login & security, choose **Set up authenticator**, scan the QR code or enter the manual setup key, then confirm a current six-digit code within ten minutes. Save the ten one-time codes using **Copy backup codes** or **Download codes (.txt)**. They are shown once; regeneration invalidates every previous code. Password or Google login then requires the authenticator/backup challenge. Only verified accounts can enable 2FA. Password accounts disable with their password; Google-only accounts disable with an authenticator code.

For a lost device with no usable backup code, an admin opens **Users → User 360 → Reset 2FA**, supplies a factual support reason and confirms recent authentication. Verify the account owner through the support process first. Recovery revokes every target session, clears pending/enabled secrets and backup hashes, records the reason in the audit history and emails the user. Administrators see status and devices only. The user signs in again and enrolls a new authenticator.

The fourth development/test demo account and its intentionally public authenticator secret are documented in README and printed only by the development/test seed banner. Never reuse that secret for a real account. Normal production seeding excludes the fourth identity. Automated tests use isolated databases, dummy encryption keys, locally generated TOTP and mocked Google verification; they never read root provider keys or call Google.
