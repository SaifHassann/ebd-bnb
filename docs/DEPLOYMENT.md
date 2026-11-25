# Deploy ebd bn'b to Frankfurt

This checklist creates **one Render Free Node web service** and **one MongoDB Atlas Free (M0) cluster**, both in Frankfurt. Express serves the React build, `/api` and Socket.IO on the same HTTPS origin. There is no second frontend service or Render database. Local production checks are automated; the live deployment evidence belongs to the named service and deployed commit.

## 1. Prepare the accounts and values

- [ ] GitHub: access to the repository, a passing CI run for the commit you will deploy, and permission to connect that repository to Render.
- [ ] MongoDB Atlas: account/project, a Frankfurt Free cluster, a database user and its password, and the `mongodb+srv://…/ebd_bnb?…` connection string.
- [ ] Brevo: account with transactional email activated, a verified sender address you control, and a new **API key** (not an SMTP key).
- [ ] Cloudinary: account/product environment and its `CLOUDINARY_URL` for persistent host uploads and seed photos. Leaving this unset preserves bundled seed photos but disables new production uploads.
- [ ] Render: account connected to GitHub, service name and the resulting `https://<service>.onrender.com` origin.
- [ ] Password manager: three independently generated production application secrets and a private production admin password. Never copy development secrets or the public development admin password.
- [ ] Google (to enable sign-in): a Google Cloud project, OAuth Web application client ID, support/developer email, and demo Google accounts. Stripe is optional and uses test mode only.

Before creating the Render service, ensure the release candidate you intend to deploy is on GitHub’s `main` branch. If it is only local, run `git push origin main` from the repository root and wait for that branch’s CI checks to pass; the Render service below tracks `main`.

No secret value belongs in Git, a screenshot, a support log or this document. Persistent guest and host sample accounts receive randomly generated passwords. Register and verify accounts you control for live demonstrations. The seeded administrator uses the private `SEED_ADMIN_PASSWORD`. The public TOTP fixture exists only on disposable development data.

## 2. Create Atlas in Frankfurt

1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com/), create/select a project such as **ebd-bnb**, then choose **Build a Database / Create a deployment**.
2. Select **Free** (formerly **M0**), provider **AWS**, region **Frankfurt (`eu-central-1`)**. Confirm the displayed tier is Free before creating it. Name the cluster `ebd-bnb`.
3. Open **Security → Database Access → Add New Database User**. Choose **Password** authentication, username `ebd_app`, and generate/store a new password. This is a database login, separate from your Atlas website login.
4. Under specific database roles, grant **readWrite** and **dbAdmin** for database **ebd_bnb**. Scope the user to this course database. The seed replaces this application's sample records and ensures its indexes. Existing indexes and unrelated collections survive a repeat seed.
5. In **Security → Network Access → Add IP Address**, add your laptop’s public IP. In the Render service, open **Connect → Outbound**, copy the listed outbound ranges and add each range to Atlas. Verify both the laptop and deployed service can reach the database. [Render outbound addresses](https://render.com/docs/outbound-ip-addresses)
6. Wait for both cluster and access-list changes to become ready. Click **Connect → Drivers → Node.js** and copy the SRV connection string privately.
7. Replace the username/password placeholders and explicitly set the database path to `/ebd_bnb` before `?`. Preserve the provided query options, including `retryWrites=true&w=majority`. Percent-encode reserved characters in credentials; an unencoded `@`, `/` or `:` changes the URI.

Example structure only: `mongodb+srv://ebd_app:<URL_ENCODED_PASSWORD>@<ATLAS_HOST>/ebd_bnb?retryWrites=true&w=majority&appName=ebd-bnb`. Never omit the database name and accidentally seed `test`.

Atlas documents [Free cluster creation](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/), [AWS regions](https://www.mongodb.com/docs/atlas/reference/amazon-aws/), [database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/) and [IP access lists](https://www.mongodb.com/docs/atlas/security/ip-access-list/).

## 3. Prepare Brevo HTTP email

1. Sign in to [Brevo](https://app.brevo.com/), complete the account/contact details and open **Transactional → Email**. Complete any activation review shown there; an account with transactional sending disabled will fail the startup check.
2. Open **Settings → Senders, Domains & Dedicated IPs → Senders → Add a sender**. Enter display name **ebd bn'b** and an inbox you control. Complete the emailed verification code/link. If you own a domain, authenticate it using Brevo's displayed DNS records as well.
3. Save that exact email address as **`EMAIL_FROM`**. Do not include the display name or angle brackets; the app supplies its own display name.
4. Open **Settings → SMTP & API → API Keys → Generate a new API key**, name it `ebd-bnb-production`, and store it as **`BREVO_API_KEY`**. Do not use a key from the SMTP tab.
5. If API IP blocking is enabled, review Brevo's security notice/authorized IP settings for the Render egress address. Unknown-IP blocking can reject a cold-start request after an address change; resolve this in Brevo rather than disabling application verification.

The adapter uses Node's `fetch` and `POST https://api.brevo.com/v3/smtp/email`, with `api-key`, sender, recipient, subject, HTML and text content. Production startup reads `/v3/account` and `/v3/senders` to confirm authenticated access, transactional activation and an active matching sender. It does not send a startup message. Runtime delivery can still fail because of quotas, recipient rejection or an outage, so the live signup/reset checks below remain necessary. Provider responses and credentials are never logged.

Render Free blocks outbound SMTP ports **25/465/587**; use Brevo HTTPS here. SMTP with TLS remains supported on other hosts, and the development mailbox remains local/test-only. See [Render's free-service restrictions](https://render.com/docs/free), [Brevo sending API](https://developers.brevo.com/reference/send-transac-email), [account API](https://developers.brevo.com/reference/get-account), [sender API](https://developers.brevo.com/reference/get-senders) and [IP security](https://developers.brevo.com/docs/ip-security).

## 4. Prepare Cloudinary

1. Create/select a product environment in the [Cloudinary Console](https://console.cloudinary.com/).
2. Open **Settings → API Keys**, generate a new dedicated production key (never reuse development credentials), and privately copy the cloud name, API key and API secret.
3. Assemble **`CLOUDINARY_URL=cloudinary://<API_KEY>:<API_SECRET>@<CLOUD_NAME>`**. This is server-only. See [Cloudinary's credential guide](https://cloudinary.com/documentation/finding_your_credentials_tutorial).
4. Use the same production URL when seeding from the laptop. The seed uploads the reviewed WebP variants under deterministic `ebd/seed-v1-…/…` IDs before changing the database. Existing shared seed assets are never deleted after a partial retry failure.

Without Cloudinary the seed writes same-origin `/uploads/seed-v1-…/<width>.webp` URLs. Every application startup rebuilds missing derivatives from the committed masters, so they survive Render's ephemeral disk without reseeding Atlas. Host uploads stay disabled with an explicit UI message. Startup never uploads to Cloudinary or drops an explicitly configured database.

## 5. Generate fresh production secrets

On the laptop, run this **three separate times**, saving each clipboard result in your password manager under its own name:

```sh
node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64'))" | pbcopy
```

Assign the three independent values to `JWT_SECRET`, `TWO_FACTOR_ENCRYPTION_KEY` and `LOCATION_PRIVACY_SECRET`. Each output is 32 random bytes in canonical base64 (44 characters ending in `=`). The encryption and location keys require this exact encoding. Keep them stable across redeploys; losing the encryption key prevents existing authenticators from decrypting. On another operating system, use its clipboard utility or a password manager's secure random generator.

Create **`SEED_ADMIN_PASSWORD`** in your password manager: at least 10 characters, at most 72 UTF-8 bytes, not a common password and not containing `admin`. Use a long unique value. Paste it only into the private laptop production environment file; never print it. This value is needed for seeding, not normal Render startup.

## 6. Create the Render service

1. Sign in to [Render](https://dashboard.render.com/), connect GitHub and grant access to this repository.
2. Choose **New → Web Service → Build and deploy from a Git repository**, select the repository, and choose branch **main** (or the explicitly approved deployment branch).
3. Enter your service name. Choose **Region: Frankfurt**, **Language/runtime: Node**, **Instance Type: Free**. Leave **Root Directory** empty so workspaces install from the repository root.
4. Set **Build Command** exactly to `npm ci --include=dev && npm run build`. Render sets `NODE_ENV=production`; `--include=dev` ensures Vite, Tailwind and the workspace build tools are installed.
5. Set **Start Command** to `npm run start:prod -w backend`. Under **Advanced**, set **Health Check Path** to `/api/diagnostics` and **Auto-Deploy** to **After CI Checks Pass** if available.
6. Add the required values from the table below before deploying. Use the service's actual HTTPS origin for `APP_URL`, with no path or trailing slash. If Render finalizes a different hostname, update `APP_URL` to match and redeploy before testing authentication.
7. Leave **NODE_VERSION unset**, remove any manually supplied `.node-version`, and let the committed **`.nvmrc`** select Node 24. The engine floor is `>=24.15.0`; CI reads that same file. Watch the build log for the resolved Node version.
8. Click **Create Web Service**. Watch logs for successful installation/build, email verification, database connection and **ebd bn'b API ready**. The dashboard should report a successful `/api/health` check.

Alternatively use **New → Blueprint**, select this repository and [render.yaml](../render.yaml), and fill its `sync: false` values. It defines the same single Frankfurt Free service. Optional Google, Stripe and geocoder settings can be added in the service's Environment tab. Cloudinary may be left blank to use the documented restricted-upload fallback. No database, disk, worker, paid service or seed command is provisioned by the Blueprint.

[Render's Node version precedence](https://render.com/docs/node-version) explains why `NODE_VERSION` must be absent; [Blueprint fields](https://render.com/docs/blueprint-spec) document the region, free plan, commands and health check.

### Complete environment table

| Variable                              | Where it is set / exact value source                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                            | Render: `production`; private seed file: `production`.                                                                                |
| `PORT`                                | Use Render's supplied value; do not hardcode a browser port. Local default is 3000.                                                   |
| `APP_URL`                             | Actual Render HTTPS origin, e.g. `https://<your-service>.onrender.com`; no path. Same value in laptop seed file.                      |
| `MONGODB_URI`                         | Atlas Drivers connection string with private database credentials and explicit `/ebd_bnb`. Same database on Render and laptop.        |
| `JWT_SECRET`                          | First newly generated production secret from step 5.                                                                                  |
| `TWO_FACTOR_ENCRYPTION_KEY`           | Second independently generated production secret from step 5.                                                                         |
| `LOCATION_PRIVACY_SECRET`             | Third independently generated production secret from step 5. Use the same value during seed and Render startup.                       |
| `BREVO_API_KEY`                       | New Brevo API key from step 3. Selected before SMTP.                                                                                  |
| `EMAIL_FROM`                          | Exact active, verified Brevo sender address from step 3.                                                                              |
| `CLOUDINARY_URL`                      | Production Cloudinary URL from step 4; leave unset only if intentionally disabling new uploads. Use the same value on the laptop.     |
| `MONGOMS_DISABLE_POSTINSTALL`         | Render and CI: `1`. Prevents installation from downloading a disposable MongoDB binary; normal production never starts one.           |
| `CURRENCY`                            | `USD`. One platform currency; do not change it after creating money records.                                                          |
| `SERVICE_FEE_GUEST_BPS`               | `1200` (12%); environment default until Admin → Settings overrides it.                                                                |
| `SERVICE_FEE_HOST_BPS`                | `300` (3%); same settings precedence.                                                                                                 |
| `TAX_BPS`                             | `0`; same settings precedence.                                                                                                        |
| `LOG_LEVEL`                           | `info` on Render. Logs exclude bodies, credentials, full cookies and provider errors.                                                 |
| `GOOGLE_CLIENT_ID`                    | Optional Google Web application client ID from step 7. No client secret. Unset hides the button.                                      |
| `STRIPE_SECRET_KEY`                   | Optional Stripe **test** secret key `sk_test_…`; configure together with the other two Stripe values.                                 |
| `STRIPE_PUBLISHABLE_KEY`              | Matching **test** publishable key `pk_test_…`; safe runtime public identifier.                                                        |
| `STRIPE_WEBHOOK_SECRET`               | `whsec_…` signing secret of the **deployed** webhook endpoint from step 8. Never reuse the local Stripe CLI secret.                   |
| `GEOCODER_USER_AGENT`                 | Optional descriptive string with your contact email, e.g. `ebd-bnb-course (contact: <your-email>)`. Unset keeps manual map placement. |
| `GEOCODER_URL`                        | Optional override; default `https://nominatim.openstreetmap.org/search`.                                                              |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Leave unset on Render Free. Other hosts may use their SMTP provider's host/auth credentials.                                          |
| `SMTP_PORT`                           | Leave unset on Render Free; other hosts default to 587/STARTTLS, or use 465/TLS when supported.                                       |
| `SEED_ADMIN_PASSWORD`                 | Private laptop seed file only, from the password manager. Not needed in Render.                                                       |
| `NODE_VERSION`                        | Leave unset; `.nvmrc` owns Node selection.                                                                                            |
| `PIXABAY_API_KEY`                     | Leave unset; historical photo-curation tooling only.                                                                                  |
| `API_PROXY_TARGET`                    | Leave unset in production; Vite development/test proxy tooling only.                                                                  |

None of the private settings use a `VITE_` prefix. `/api/config` exposes only public availability flags and Google/Stripe public identifiers. Production exits before listening if email verification fails; it never silently falls back to the dev mailbox.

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

## 9. Seed Atlas from the laptop

1. Use the same committed code and Node 24 as Render. Run `MONGOMS_DISABLE_POSTINSTALL=1 npm ci --include=dev` locally; seed requires the development-only Faker package.
2. Create a private **`.env.production.local`** in the repository root using your editor. It is gitignored. Copy the **production values from your password manager**, not the development `backend/.env`: `NODE_ENV`, `APP_URL`, `MONGODB_URI`, the three independent application secrets, `BREVO_API_KEY`, `EMAIL_FROM`, `CLOUDINARY_URL` (if enabled), `CURRENCY`/fee defaults and `SEED_ADMIN_PASSWORD`. Use dotenv syntax and quote values containing spaces or `#`. The production seed does not load the development `backend/.env`. Do not paste values into chat, screenshots or shell history.
3. Check that `MONGODB_URI` names only the course database **ebd_bnb**. Seed before opening the service to other users. For a deliberate later reseed, stop user traffic first; it is a destructive database reset, not a migration.
4. Run the root `npm run seed` command with Node's private environment-file loading. The child process inherits the loaded values without printing or shell-evaluating them. Do not put `--env-file` in `NODE_OPTIONS`; Node does not allow it there:

```sh
node --env-file=.env.production.local --input-type=module <<'JS'
import { spawnSync } from 'node:child_process';
const result = spawnSync('npm', ['run', 'seed'], { stdio: 'inherit' });
process.exit(result.status ?? 1);
JS
```

5. Expect only a safety notice and user/listing counts. Production creates **45 users and 53 listings**, including sample guest/host records with random passwords and the private-password administrator. It excludes the public TOTP account. Cloudinary failures stop before the database reset. Normal Render startup never runs the seed.
6. If a non-seed user exists, the command refuses and preserves data. An email ending in `ebdbnb.test` is not sufficient: the ID/email pair must match a known seed identity. After a backup and an intentional decision to erase all records, the explicit override is:

```sh
node --env-file=.env.production.local --input-type=module <<'JS'
import { spawnSync } from 'node:child_process';
const result = spawnSync('npm', ['run', 'seed', '--', '--force'], { stdio: 'inherit' });
process.exit(result.status ?? 1);
JS
```

7. Keep the private file/password-manager entries for maintenance, with access restricted to you. Use the admin password from the manager to sign in; never add it to README or examiner handouts. Guest/host public passwords are sufficient for routine examiner journeys.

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
