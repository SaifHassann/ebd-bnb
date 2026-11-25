# Changelog

## 1.0.0 release candidate — 25 November 2026

- Brought the marketplace into the BINF 503 directory, startup, homepage and authentication contracts. Backend and frontend install independently. Registration returns a safe user and a JWT, and bearer and cookie authentication share session revocation.
- Added account export and erasure, new-device email, review reminders, revocable wishlist sharing, live typing, price histograms, light and dark appearance, host promotions and payment reconciliation.
- Secured persistent seeding with a private administrator password, protected unrelated collections and removed published demo credentials from persistent sample sign-ins. Render uses strict production startup and the Brevo HTTP adapter.
- Fixed mobile listing-calendar overflow and initial date selection. Captured 1,140 release screenshots and 1,125 baseline screenshots. The audited URLs cover all 61 frontend leaf routes.
- Repaired the failed `verify` dependency gate by updating Mongoose and node-forge. The production dependency audit reports zero vulnerabilities. The full audit retains three documented development-only advisories.

Release status and the remaining verification are recorded in [PLANS](PLANS.md). Account, course and deployment actions are in the [team handoff](docs/FINALIZE.md).
