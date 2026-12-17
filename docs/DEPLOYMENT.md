# Deploy ebd bn'b to Frankfurt

This checklist creates **one Render Free Node web service** in Frankfurt and connects it to the team's already-seeded MongoDB Atlas database `ebdnb`. Express serves the React build, `/api` and Socket.IO on the same HTTPS origin. There is no second frontend service or new Render database. Local production checks are automated; the live deployment evidence belongs to the named service and deployed commit.

## 1. Prepare the accounts and values

- [ ] GitHub: access to the repository, a passing CI run for the commit you will deploy, and permission to connect that repository to Render.
- [ ] MongoDB Atlas: access to the already-seeded project/database **`ebdnb`**, its connection URI and a network access rule for Render. Do not reseed it.
- [ ] Resend: account and a new API key. A verified domain is needed for mail to arbitrary users; without one, the restricted test sender can deliver only to the Resend account email.
- [ ] Cloudinary: account/product environment and its `CLOUDINARY_URL` for persistent host uploads and seed photos. Leaving this unset preserves bundled seed photos but disables new production uploads.
- [ ] Render: account connected to GitHub, service name and the resulting `https://<service>.onrender.com` origin.
- [ ] Render Blueprint: it generates three independent production application secrets. Do not reuse the app secrets previously pasted in chat. A private admin password is unnecessary unless an approved production reseed is planned.
- [ ] Google (to enable sign-in): a Google Cloud project, OAuth Web application client ID, support/developer email, and demo Google accounts. Stripe is optional and uses test mode only.

Before creating the Render service, ensure the release candidate you intend to deploy is on GitHub’s `main` branch. If it is only local, run `git push origin main` from the repository root and wait for that branch’s CI checks to pass; the Render service below tracks `main`.

No secret value belongs in Git, a screenshot, a support log or this document. Persistent guest and host sample accounts receive randomly generated passwords. Register and verify accounts you control for live demonstrations. The seeded administrator uses the private `SEED_ADMIN_PASSWORD`. The public TOTP fixture exists only on disposable development data.

## 2. Connect the existing Atlas database

1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com/) and open the project/cluster that already contains the seeded **`ebdnb`** data.
2. In **Security → Network Access**, add the laptop's current IP only if you still need local database checks. After the Render service exists, open its **Connect → Outbound** panel, copy the listed outbound IP ranges and add them to the Atlas access list. [Render outbound addresses](https://render.com/docs/outbound-ip-addresses)
3. Click **Connect → Drivers → Node.js** and copy the existing application's connection string privately. Confirm its database path is `/ebdnb`; preserve its current user, password and query options. Do not create a new database user or replace the seeded database unless the current Atlas access is broken.
4. From the project root, `npm run --silent db:check` verifies the locally configured URI and reports only the host and database name. It should report `ebdnb`. Never paste the URI into chat or logs.

Do not run `npm run seed` against this already-populated database. The seed is a destructive reset of this application's records; deployment only needs the existing seeded dataset.

Atlas documents [Free cluster creation](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/), [AWS regions](https://www.mongodb.com/docs/atlas/reference/amazon-aws/), [database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/) and [IP access lists](https://www.mongodb.com/docs/atlas/security/ip-access-list/).

## 3. Prepare Resend HTTP email

1. Sign in to [Resend](https://resend.com/). For regular delivery, add a domain/subdomain whose DNS you control, publish the displayed records and wait until sending is enabled. The service's `onrender.com` hostname is not a domain you own.
2. Create a Resend API key and store it privately as **`RESEND_API_KEY`**. With a verified domain, set **`EMAIL_FROM`** to an address at that domain (no display name).
3. If you have no domain, use Resend's test sender: set **`EMAIL_FROM=onboarding@resend.dev`** and **`RESEND_TEST_RECIPIENT`** to the email address on the Resend account. The application allows delivery only to that one address; signup verification, password reset and other emails to different addresses will not be delivered. This is a demo/testing configuration, not general transactional email. Resend documents this 403 restriction in its [API error reference](https://resend.com/docs/api-reference/errors).

The adapter uses Node's `fetch` and `POST https://api.resend.com/emails` with a Bearer token and the same HTML/text email content as other providers. With a verified domain, startup checks that domain's sending capability. In sandbox mode startup checks the configuration locally; the first real delivery validates the key. It does not send a startup message. Runtime delivery can still fail because of quota, recipient rejection or an outage. Provider responses and credentials are never logged.

Resend requires a verified sending domain and API key; see [verified domains](https://resend.com/docs/dashboard/domains/introduction), [domain status](https://resend.com/docs/dashboard/domains/manage-domains), [list domains API](https://resend.com/docs/api-reference/domains/list-domains) and [send email API](https://resend.com/docs/api-reference/emails/send-email). Render Free blocks outbound SMTP ports **25/465/587**, so use Resend HTTPS here. SMTP remains supported on other hosts. Brevo remains a supported HTTP alternative. [Render Free limitations](https://render.com/docs/free)

## 4. Prepare Cloudinary

1. Create/select a product environment in the [Cloudinary Console](https://console.cloudinary.com/).
2. Open **Settings → API Keys**, generate a new dedicated production key (never reuse development credentials), and privately copy the cloud name, API key and API secret.
3. Assemble **`CLOUDINARY_URL=cloudinary://<API_KEY>:<API_SECRET>@<CLOUD_NAME>`**. This is server-only. See [Cloudinary's credential guide](https://cloudinary.com/documentation/finding_your_credentials_tutorial).
4. Use the same production URL when seeding from the laptop. The seed uploads the reviewed WebP variants under deterministic `ebd/seed-v1-…/…` IDs before changing the database. Existing shared seed assets are never deleted after a partial retry failure.

Without Cloudinary the seed writes same-origin `/uploads/seed-v1-…/<width>.webp` URLs. Every application startup rebuilds missing derivatives from the committed masters, so they survive Render's ephemeral disk without reseeding Atlas. Host uploads stay disabled with an explicit UI message. Startup never uploads to Cloudinary or drops an explicitly configured database.

## 5. Generate fresh production secrets

Use the repository's Render Blueprint. Its `generateValue: true` entries create fresh values for `JWT_SECRET`, `TWO_FACTOR_ENCRYPTION_KEY` and `LOCATION_PRIVACY_SECRET`. Keep these values private and stable across redeploys; losing the encryption key prevents existing authenticators from decrypting. If creating a service manually instead, use Render's **Generate Value** control for each setting. Never reuse the values previously pasted in chat.

Create **`SEED_ADMIN_PASSWORD`** only for a separately approved deliberate production seed reset. The database is already seeded, so do not run the seed just to deploy it.

## 6. Create the Render service

1. Sign in to [Render](https://dashboard.render.com/) and confirm GitHub is connected to `SaifHassann/ebd-bnb`.
2. Choose **New → Blueprint**, select the `main` branch of this repository, and review [render.yaml](../render.yaml).
3. Keep the root directory empty. The Blueprint selects Frankfurt, Free Node, a production-mode install/build (`NODE_ENV=production npm ci --include=dev && NODE_ENV=production npm run build`), `npm run start:prod -w backend`, health path `/api/diagnostics`, and deploys after CI checks pass. The explicit build mode prevents a dashboard `NODE_ENV=development` value from shipping React's development runtime or failing the bundle budget.
4. Enter the existing Atlas URI ending in `/ebdnb` as `MONGODB_URI`; enter the Resend API key and sender as `RESEND_API_KEY` and `EMAIL_FROM`. For no-domain sandbox mode, also set `RESEND_TEST_RECIPIENT` to the Resend account email. Leave `CLOUDINARY_URL` blank until the exposed Cloudinary credentials have been rotated; the app then uses its documented restricted-upload fallback.
5. Confirm Render generates the three application secrets and supplies its public origin. Do not add `APP_URL`; startup uses Render's `RENDER_EXTERNAL_URL`. Leave `NODE_VERSION` unset so `.nvmrc` selects Node 24.
6. Create the Blueprint and watch for successful installation/build, Resend sender-domain verification, Atlas connection and **ebd bn'b API ready**. The dashboard should report a successful `/api/diagnostics` health check.

Optional Google, Stripe and geocoder settings can be added in the service's Environment tab. No database, disk, worker, paid service or seed command is provisioned by the Blueprint. [Render's Node version precedence](https://render.com/docs/node-version) explains why `NODE_VERSION` must be absent; [Blueprint fields](https://render.com/docs/blueprint-spec) document the generated values, commands and health check.

### Complete environment table

| Variable                              | Where it is set / exact value source                                                                                                         |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                            | Render: `production`.                                                                                                                        |
| `PORT`                                | Use Render's supplied value; do not hardcode a browser port. Local default is 3000.                                                          |
| `APP_URL`                             | Leave unset; in production startup uses Render's `RENDER_EXTERNAL_URL` as the exact HTTPS origin.                                            |
| `MONGODB_URI`                         | Existing Atlas connection string with private credentials and explicit `/ebdnb`. This is the already-seeded database.                        |
| `JWT_SECRET`                          | Fresh Render-generated secret.                                                                                                               |
| `TWO_FACTOR_ENCRYPTION_KEY`           | Fresh Render-generated base64 32-byte secret.                                                                                                |
| `LOCATION_PRIVACY_SECRET`             | Fresh Render-generated base64 32-byte secret.                                                                                                |
| `RESEND_API_KEY`                      | New Resend sending API key from step 3. Required for production email on Render.                                                             |
| `EMAIL_FROM`                          | Verified Resend sender, or `onboarding@resend.dev` for sandbox mode.                                                                         |
| `RESEND_TEST_RECIPIENT`               | Sandbox only: the Resend account email; application code blocks delivery to every other recipient. Leave unset for a verified sender domain. |
| `CLOUDINARY_URL`                      | Optional; leave blank until Cloudinary credentials have been rotated and a complete URL is assembled.                                        |
| `MONGOMS_DISABLE_POSTINSTALL`         | Render and CI: `1`. Prevents installation from downloading a disposable MongoDB binary; normal production never starts one.                  |
| `CURRENCY`                            | `USD`. One platform currency; do not change it after creating money records.                                                                 |
| `SERVICE_FEE_GUEST_BPS`               | `1200` (12%); environment default until Admin → Settings overrides it.                                                                       |
| `SERVICE_FEE_HOST_BPS`                | `300` (3%); same settings precedence.                                                                                                        |
| `TAX_BPS`                             | `0`; same settings precedence.                                                                                                               |
| `LOG_LEVEL`                           | `info` on Render. Logs exclude bodies, credentials, full cookies and provider errors.                                                        |
| `GOOGLE_CLIENT_ID`                    | Optional Google Web application client ID from step 7. No client secret. Unset hides the button.                                             |
| `STRIPE_SECRET_KEY`                   | Optional Stripe **test** secret key `sk_test_…`; configure together with the other two Stripe values.                                        |
| `STRIPE_PUBLISHABLE_KEY`              | Matching **test** publishable key `pk_test_…`; safe runtime public identifier.                                                               |
| `STRIPE_WEBHOOK_SECRET`               | `whsec_…` signing secret of the **deployed** webhook endpoint from step 8. Never reuse the local Stripe CLI secret.                          |
| `GEOCODER_USER_AGENT`                 | Optional descriptive string with your contact email, e.g. `ebd-bnb-course (contact: <your-email>)`. Unset keeps manual map placement.        |
| `GEOCODER_URL`                        | Optional override; default `https://nominatim.openstreetmap.org/search`.                                                                     |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Leave unset on Render Free. Other hosts may use their SMTP provider's host/auth credentials.                                                 |
| `SMTP_PORT`                           | Leave unset on Render Free; other hosts default to 587/STARTTLS, or use 465/TLS when supported.                                              |
| `SEED_ADMIN_PASSWORD`                 | Not needed for normal deployment. Set only for a separately approved deliberate seed reset.                                                  |
| `NODE_VERSION`                        | Leave unset; `.nvmrc` owns Node selection.                                                                                                   |
| `PIXABAY_API_KEY`                     | Leave unset; historical photo-curation tooling only.                                                                                         |
| `API_PROXY_TARGET`                    | Leave unset in production; Vite development/test proxy tooling only.                                                                         |

For an already-created Render Blueprint, add new `sync: false` variables manually under **Environment**; Render only prompts for them on initial Blueprint creation. None of the private settings use a `VITE_` prefix. `/api/config` exposes only public availability flags and Google/Stripe public identifiers. Production exits before listening if required email configuration is missing; it never silently falls back to the dev mailbox.

## 7. Enable Google sign-in

1. In Google Cloud Console select the production project, then **Google Auth Platform → Branding**. Set app name, support/developer email and the actual homepage/privacy links for your app.
2. Open **Clients → your Web application client → Authorized JavaScript origins → Add URI**. Add the exact Render HTTPS origin. Keep any deliberately supported localhost origins separate; do not add a path or use the API URL.
3. Copy the web client ID into Render's `GOOGLE_CLIENT_ID`, save and redeploy. No Google client secret or OAuth redirect callback is used by this ID-token flow.
4. In **Audience**, use Testing with named examiner/demo accounts while validating the setup, or choose **Publish App / In production** for general use and complete any branding verification Google requests. Testing normally limits OAuth authorization to test users, but Google documents an exception for basic `openid`, `email`, `profile` scopes; this app uses basic identity only. Do not treat a Testing label as an application access-control mechanism.
5. Open the live URL, sign in with a real Google account, then test Account → Login & security linking. Automated tests mock Google and cannot prove real origins/consent configuration.

For branding verification, Google can require a publicly accessible homepage/privacy policy on a domain you can verify. The current `/account/privacy` page requires login; do not submit it as a public policy URL. Provide the requested public pages before applying for branding verification, or retain the permitted Testing/basic-sign-in setup for the examiner demo.

See [GIS client setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) and [Google's audience rules and basic-scope exception](https://support.google.com/cloud/answer/15549945).

## 8. Optional Stripe test mode

1. Keep all three Stripe variables unset to use the clearly labelled simulated TEST MODE form.
2. To enable Stripe, use the Dashboard account picker → **Sandboxes → Create sandbox** to create a dedicated test sandbox for the deployed demo with new matching test secret/publishable keys; do not reuse development secrets. Open that sandbox, then open **Workbench / Developers → Webhooks → Add destination**.
3. Set the endpoint to `https://<your-service>.onrender.com/api/payments/webhook`. Subscribe to **`payment_intent.succeeded`**, **`payment_intent.payment_failed`**, **`refund.updated`** and **`refund.failed`**.
4. Reveal the endpoint signing secret and set the complete test-key trio on Render together. Redeploy; incomplete or live keys are rejected.
5. Complete a test reservation through the live UI. Check the endpoint's delivery log for HTTP 200, then confirm the trip and receipt update. Retrying the same signed event must not duplicate effects. Only test cards are used; no real payouts exist.

For local setup use `stripe listen --forward-to localhost:3000/api/payments/webhook` and its separate local signing secret. See [Stripe sandboxes](https://docs.stripe.com/sandboxes), [API keys](https://docs.stripe.com/keys), [webhooks](https://docs.stripe.com/webhooks) and [SETUP_KEYS](SETUP_KEYS.md).

## 9. Populate the marketplace in the shared Atlas database

The shared Atlas database also stores the AI dataset in `ml_booking_records`. The EBD seeder does not read, clear or rewrite that collection. When the EBD-owned collections are empty, the production seed creates 53 marketplace listings and five demo bookings with supporting records. It replaces records in EBD-owned collections, so inspect counts and back up first if they contain real app data. With Cloudinary unset, seeded listing photos use the reviewed assets bundled with the app; persistent user uploads still require Cloudinary.

1. Run `npm run --silent db:check` and confirm the configured database is `ebdnb`.
2. Set a private `SEED_ADMIN_PASSWORD` in the ignored local `backend/.env`, then run `npm run seed` once. The seed does not print that password. Never use `--force` unless intentionally replacing non-seed app users.
3. Do not rerun the seed after users create live app data. Run `npm run smoke -- --url <origin>` to verify Atlas, public listings and their photos.
4. Add Render's outbound IP ranges to the existing Atlas network access list if Render cannot connect. The seed does not alter `ml_booking_records`.

## 10. Verify the live deployment

1. Open the deployed URL and let the instance wake, then run:

```sh
npm run smoke -- --url https://<your-service>.onrender.com
```

2. The read-only smoke verifies database health, runtime email configuration, seeded listings and an actual image, the built SPA/deep link/JavaScript, JSON API misses and disabled production mailbox. Record the URL, deployed commit and output. Use [the read-only Postman collection](../postman/production-smoke.postman_collection.json) with [the production environment](../postman/production.postman_environment.json) as an alternative; set both URL values to the exact origin. The large cumulative collection mutates disposable data and is for local tests.
3. In the browser, sign up with a **real inbox you own**, receive the verification email and follow its link. Request/reset a password and receive the confirmation. This proves delivery beyond the startup API check; reserved `.test` demo addresses cannot receive mail.
4. Register two real test accounts, verify both by email, and publish a listing to make one a host. From those accounts, complete a simulated reservation, exchange a message in two browser windows, cancel with the refund preview and open the receipt. If Cloudinary is configured, upload a host photo and confirm it still loads after a redeploy. Check Google and optional Stripe using steps 7–8.
5. Share the deployed URL and successful smoke output for live verification. Attach these results to the team deployment record.

## Local production proof and demo preparation

```sh
npm run build
npm run prod:local
```

In another terminal run `npm run smoke -- --url http://localhost:3000`. Stop the preview with Ctrl+C. It owns a throwaway replica set, generated dummy secrets and a loopback HTTP email fixture; the normal production startup still performs its email readiness checks. Nothing is sent to real recipients. `npm run verify:production` automates the same disposable proof in CI.

Render Free sleeps after roughly **15 minutes of inactivity** and takes about **one minute** to wake. **Open the URL a minute before every demo.** Jobs do not run while it sleeps; the application reconciles expired holds/requests and other due state on reads, so correctness does not depend on cron. Atlas Free can also pause after prolonged inactivity; check the Atlas dashboard before an exam. Keep the seeded guest and host credentials at hand, and use a real email account for signup/recovery. See [Render's documented sleep behavior](https://render.com/docs/free).
