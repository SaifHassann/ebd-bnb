import { addDays } from '../shared/src/dates.js';

export const auditRoles = ['visitor', 'unverified', 'guest', 'host', 'admin'];
export const auditWidths = [375, 768, 1280];
export const seedListing = '0000000000000000000003e9';
export const seedTrip = '000000000000000000011171';
export const seedRequest = '000000000000000000011175';

// Include redirects, forbidden destinations and each wizard step, not just happy paths.
export function auditRoutes(draftId = seedListing) {
  const today = new Date().toISOString().slice(0, 10);
  return [
    ['home', '/'],
    ['search', '/s?q=Berlin'],
    ['listing', `/rooms/${seedListing}`],
    [
      'checkout',
      `/book/${seedListing}?checkIn=${addDays(today, 90)}&checkOut=${addDays(today, 93)}&adults=2`,
    ],
    ['trips', '/trips'],
    ['trips-past', '/trips?tab=past'],
    ['trips-cancelled', '/trips?tab=cancelled'],
    ['trip', `/trips/${seedTrip}`],
    ['receipt', `/trips/${seedTrip}/receipt`],
    ['payments', '/account/payments'],
    ['account', '/account'],
    ['personal-info', '/account/personal-info'],
    ['login-security', '/account/login-security'],
    ['privacy', '/account/privacy'],
    ['public-profile', '/users/000000000000000000000002'],
    ['wishlists', '/wishlists'],
    ['shared-wishlist', '/shared-wishlist'],
    ['wishlist', '/wishlists/000000000000000000013881'],
    ['review-form', '/trips/000000000000000000011173/review'],
    ['hosting-reviews', '/hosting/reviews'],
    ['hosting-reviews-pending', '/hosting/reviews?tab=pending'],
    ['hosting-reviews-written', '/hosting/reviews?tab=written'],
    ['hosting-review-form', '/hosting/reviews/000000000000000000011173'],
    ['notifications', '/notifications'],
    ['inbox', '/inbox'],
    ['inbox-conversation', '/inbox/0000000000000000000128e1'],
    ['hosting-inbox', '/hosting/inbox'],
    ['hosting-conversation', '/hosting/inbox/0000000000000000000128e1'],
    ['notification-preferences', '/account/notifications'],
    ['quick-replies', '/hosting/quick-replies'],
    ['scheduled-messages', '/hosting/scheduled-messages'],
    ['scheduled-history', '/hosting/scheduled-messages?tab=history'],
    ...[
      'login',
      'login/2fa',
      'signup',
      'forgot-password',
      'reset-password',
      'verify-email',
      'verify-required',
      'access-denied',
    ].map((p) => [p, `/${p}`]),
    ['mail', '/dev/mail'],
    ['not-found', '/not-a-built-route'],
    ['credits', '/photo-credits'],
    ['hosting', '/hosting'],
    ['host-earnings', '/hosting/earnings'],
    ['host-insights', '/hosting/insights'],
    ['host-payouts', '/hosting/payouts'],
    ['host-listings', '/hosting/listings'],
    ['new-listing', '/hosting/listings/new'],
    ...[
      'property',
      'location',
      'capacity',
      'amenities',
      'photos',
      'basics',
      'pricing',
      'settings',
      'review',
    ].map((step) => [`wizard-${step}`, `/hosting/listings/${draftId}/edit/${step}`]),
    ['host-calendar', '/hosting/calendar'],
    ['listing-calendar', `/hosting/listings/${seedListing}/calendar`],
    ['guidebook', `/hosting/listings/${draftId}/guidebook`],
    ['reservations', '/hosting/reservations'],
    ['request', `/hosting/reservations?booking=${seedRequest}`],
    ['admin', '/admin'],
    ['admin-analytics', '/admin/analytics'],
    ['admin-bookings', '/admin/bookings'],
    ['admin-booking', `/admin/bookings/${seedTrip}`],
    ['admin-reports', '/admin/reports'],
    ['admin-report', '/admin/reports/0000000000000000000130b2'],
    ['admin-resolved-report', '/admin/reports/0000000000000000000130b1'],
    ['admin-users', '/admin/users'],
    ['admin-user', '/admin/users/000000000000000000000001'],
    ['admin-listings', '/admin/listings'],
    ['admin-reviews', '/admin/listing-reviews'],
    ['admin-audit', '/admin/audit'],
    ['admin-settings', '/admin/settings'],
  ];
}

export async function auditIdentity(context, role, origin, { createDraft = true } = {}) {
  const headers = { Origin: origin };
  const credentials = {
    unverified: ['ui-' + crypto.randomUUID() + '@example.test', 'Pending!Stay602'],
    guest: ['guest@ebdbnb.test', 'Nile!Stay602'],
    host: ['host@ebdbnb.test', 'Cedar!Home602'],
    admin: ['admin@ebdbnb.test', 'Atlas!Desk602'],
  };
  if (role === 'visitor') return seedListing;
  const [email, password] = credentials[role];
  if (role === 'unverified') {
    const response = await context.request.post(`${origin}/api/auth/register`, {
      headers,
      data: { email, password, name: 'Pending Guest' },
    });
    if (response.status() !== 201) throw new Error(`Audit registration: ${response.status()}`);
  }
  const response = await context.request.post(`${origin}/api/auth/login`, {
    headers,
    data: { email, password },
  });
  if (response.status() !== 200) throw new Error(`Audit login ${role}: ${response.status()}`);
  if (role !== 'guest' || !createDraft) return seedListing;
  const draft = await context.request.post(`${origin}/api/listings`, {
    headers,
    data: { title: 'My first space' },
  });
  if (draft.status() !== 201) throw new Error(`Audit draft: ${draft.status()}`);
  return (await draft.json())._id;
}

export async function navigateAuditRoute(page, path) {
  if (page.url() === 'about:blank') {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    return;
  }
  await page.evaluate(async (destination) => {
    const router = window.__ebdRouterForAudit;
    if (!router) throw new Error('The active app router is unavailable to the route audit.');
    await router.navigate(destination);
  }, path);
  await page.waitForFunction(
    () => window.__ebdRouterForAudit.state.location.pathname === window.location.pathname,
    undefined,
    { timeout: 20000 },
  );
}

export async function settleAuditPage(page) {
  await page.locator('h1, body > pre').first().waitFor({ timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  // Redirects and lazy routes can expose a heading before their query mounts.
  // Require a quiet DOM interval before checking the final loading state.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let timer;
        const observer = new MutationObserver(quiet);
        function done() {
          clearTimeout(timer);
          observer.disconnect();
          resolve();
        }
        function quiet() {
          clearTimeout(timer);
          timer = setTimeout(done, 250);
        }
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        quiet();
      }),
  );
  await page.waitForFunction(
    () =>
      ![...document.querySelectorAll('.skeleton, [aria-busy="true"]')].some(
        (node) => node.getClientRects().length,
      ),
    undefined,
    { timeout: 20000 },
  );
  await page.evaluate(async () => {
    for (const image of document.images) image.loading = 'eager';
    await Promise.all(
      [...document.images].map((img) =>
        img.complete
          ? undefined
          : new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            }),
      ),
    );
  });
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo(0, 0);
  });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

export async function inspectAuditPage(page) {
  return page.evaluate(() => {
    const visible = (el) =>
      Boolean(el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
    const targets = [
      ...document.querySelectorAll(
        'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[tabindex="0"]',
      ),
    ].filter(visible);
    return {
      title: document.title,
      h1: [...document.querySelectorAll('h1')].map((el) => el.textContent.trim()),
      containers: document.querySelectorAll('[data-page-container]').length,
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      smallTargets: targets.flatMap((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width < 43.9 || rect.height < 43.9
          ? [
              {
                label:
                  el.getAttribute('aria-label') ||
                  el.textContent.trim().slice(0, 70) ||
                  el.id ||
                  el.type,
                tag: el.tagName,
                width: Math.round(rect.width),
                height: Math.round(rect.height),
              },
            ]
          : [];
      }),
    };
  });
}
