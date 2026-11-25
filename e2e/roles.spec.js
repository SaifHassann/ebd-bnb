import { test, expect } from '@playwright/test';
import { navigateAuditRoute } from './ui-routes.js';
let browserErrors;
test.beforeEach(({ page }) => {
  browserErrors = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
});
test.afterEach(() => expect(browserErrors).toEqual([]));
const origin = 'http://127.0.0.1:5273';
const password = 'Role!Compass602';
const runId = crypto.randomUUID();
const verifiedEmail = `roles-verified-${runId}@example.test`;
const pendingEmail = `roles-pending-${runId}@example.test`;
let foreignListing, verifiedId;
const adminPages = [
  '/admin',
  '/admin/users',
  '/admin/users/000000000000000000000001',
  '/admin/listings',
  '/admin/listing-reviews',
  '/admin/bookings',
  '/admin/bookings/000000000000000000011171',
  '/admin/reports',
  '/admin/reports/0000000000000000000130b2',
  '/admin/analytics',
  '/admin/audit',
  '/admin/settings',
];
const hostingPages = ['/hosting/listings', '/hosting/listings/new', '/hosting/inbox'];
test.beforeAll(async ({ request }) => {
  for (const [email, firstName] of [
    [pendingEmail, 'Pending'],
    [verifiedEmail, 'Verified'],
  ]) {
    expect(
      (
        await request.post('/api/auth/register', {
          headers: { Origin: origin },
          data: { email, password, name: firstName + ' Role audit' },
        })
      ).status(),
    ).toBe(201);
  }
  const mail = (await (await request.get('/api/dev/mail')).json()).data.find(
    (mail) => mail.to === verifiedEmail && mail.subject === 'Verify your email',
  );
  const token = mail.text.match(/token=([a-f\d]{64})/)[1];
  const verified = await request.post('/api/auth/email-verification/confirmation', {
    headers: { Origin: origin },
    data: { token },
  });
  expect(verified.status()).toBe(200);
  verifiedId = (await verified.json()).user._id;
  const draft = await request.post('/api/listings', {
    headers: { Origin: origin },
    data: { title: 'Verified role draft' },
  });
  expect(draft.status()).toBe(201);
  foreignListing = (await (await request.get('/api/listings')).json()).data[0]._id;
});
for (const identity of ['visitor', 'unverified', 'verified', 'host', 'admin']) {
  test(`ROLE-1/2 ${identity}: exact navigation, menu and every restricted page`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const credentials = {
      unverified: [pendingEmail, password],
      verified: [verifiedEmail, password],
      host: ['host@ebdbnb.test', 'Cedar!Home602'],
      admin: ['admin@ebdbnb.test', 'Atlas!Desk602'],
    };
    if (identity !== 'visitor') {
      await page.goto('/login');
      await page.getByLabel('Email', { exact: true }).fill(credentials[identity][0]);
      await page.getByLabel('Password', { exact: true }).fill(credentials[identity][1]);
      await page.getByRole('button', { name: 'Log in', exact: true }).click();
      await expect(page).toHaveURL(
        identity === 'admin' ? '/admin' : identity === 'host' ? '/hosting' : '/',
      );
    } else await page.goto('/');
    const label =
      identity === 'admin'
        ? 'Admin navigation'
        : identity === 'host'
          ? 'Hosting navigation'
          : 'Main navigation';
    const expected =
      identity === 'admin'
        ? [
            'Dashboard',
            'Users',
            'Listings',
            'Review queue',
            'Bookings',
            'Reports',
            'Analytics',
            'Audit log',
            'Settings',
          ]
        : identity === 'host'
          ? [
              'Today',
              'Listings',
              'Reservations',
              'Calendar',
              'Inbox',
              'Reviews',
              'Earnings',
              'Insights',
            ]
          : identity === 'visitor'
            ? ['Explore', 'Profile']
            : ['Explore', 'Wishlists', 'Trips', 'Inbox', 'Profile'];
    await expect(
      page.getByRole('navigation', { name: label, exact: true }).locator('a,button'),
    ).toHaveText(expected);
    if (['host', 'admin'].includes(identity)) {
      await expect(page.locator('.site-header,.site-footer')).toHaveCount(0);
      await expect(page.locator('.shell-mobile-nav')).toHaveCount(1);
      if (identity === 'admin')
        await expect(page.getByText('Admin', { exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: /Account menu/ }).click();
    const dialog = page.getByRole('dialog');
    const links =
      identity === 'visitor'
        ? ['Log in', 'Sign up', 'Development mailbox']
        : identity === 'unverified'
          ? [
              'Account',
              'Public profile',
              'Payments & receipts',
              'Notifications',
              'Development mailbox',
            ]
          : identity === 'admin'
            ? [
                'Account',
                'Public profile',
                'Payments & receipts',
                'Notifications',
                'My listings',
                'Admin console',
                'Development mailbox',
              ]
            : [
                'Account',
                'Public profile',
                'Payments & receipts',
                'Notifications',
                'My listings',
                'Development mailbox',
              ];
    await expect(dialog.getByRole('link')).toHaveText(links);
    await page.keyboard.press('Escape');
    for (const route of adminPages) {
      await navigateAuditRoute(page, route);
      if (identity === 'admin')
        await expect(page.getByRole('navigation', { name: 'Admin navigation' })).toBeVisible();
      else
        await expect(page).toHaveURL(
          identity === 'visitor' ? /\/login\?redirect=/ : /\/access-denied$/,
        );
      const apiPath =
        route === '/admin'
          ? '/api/admin/stats'
          : route === '/admin/audit'
            ? '/api/admin/audit-logs'
            : `/api${route}`;
      expect((await page.request.get(apiPath)).status()).toBe(
        identity === 'admin' ? 200 : identity === 'visitor' ? 401 : 403,
      );
    }
    const adminApi = await page.request.get('/api/admin/users');
    expect(adminApi.status()).toBe(identity === 'admin' ? 200 : identity === 'visitor' ? 401 : 403);
    for (const route of [...hostingPages, `/hosting/listings/${foreignListing}/edit/basics`]) {
      await navigateAuditRoute(page, route);
      if (identity === 'visitor') await expect(page).toHaveURL(/\/login\?redirect=/);
      else if (identity === 'unverified') await expect(page).toHaveURL('/verify-required');
      else if (identity === 'verified' && route.includes('/edit/'))
        await expect(page).toHaveURL('/access-denied');
      else await expect(page.getByRole('navigation', { name: 'Hosting navigation' })).toBeVisible();
    }
    for (const path of [
      '/hosting/today',
      '/hosting/earnings',
      '/hosting/earnings.csv',
      '/hosting/insights',
      '/hosting/insights.csv',
      '/hosting/payouts',
    ])
      expect((await page.request.get('/api' + path)).status()).toBe(
        identity === 'host' ? 200 : identity === 'visitor' ? 401 : 403,
      );
    await page.goto('/hosting/calendar');
    if (['host', 'admin'].includes(identity))
      await expect(page.getByRole('heading', { name: 'Host calendar', exact: true })).toBeVisible();
    else
      await expect(page).toHaveURL(
        identity === 'visitor'
          ? /\/login\?redirect=/
          : identity === 'unverified'
            ? '/verify-required'
            : '/access-denied',
      );
    expect(
      (await page.request.get('/api/hosting/calendar?start=2028-06-01&end=2028-07-01')).status(),
    ).toBe(['host', 'admin'].includes(identity) ? 200 : identity === 'visitor' ? 401 : 403);
    await page.goto(`/hosting/listings/${foreignListing}/calendar`);
    if (['host', 'admin'].includes(identity))
      await expect(
        page.getByRole('heading', { name: 'Listing calendar', exact: true }),
      ).toBeVisible();
    else
      await expect(page).toHaveURL(
        identity === 'visitor'
          ? /\/login\?redirect=/
          : identity === 'unverified'
            ? '/verify-required'
            : '/access-denied',
      );
    if (['visitor', 'unverified'].includes(identity)) {
      for (const [method, path] of [
        ['get', '/api/hosting/listings'],
        ['get', `/api/hosting/listings/${foreignListing}`],
        ['post', '/api/listings'],
      ])
        expect(
          (
            await page.request[method](path, {
              headers: { Origin: origin },
              ...(method === 'post' ? { data: {} } : {}),
            })
          ).status(),
        ).toBe(identity === 'visitor' ? 401 : 403);
    }
    await page.goto('/s?q=Berlin');
    for (const route of [
      '/trips',
      '/account',
      '/account/personal-info',
      '/account/login-security',
      '/account/privacy',
      '/wishlists',
      '/account/payments',
      '/notifications',
      '/account/notifications',
      '/inbox',
    ]) {
      await navigateAuditRoute(page, route);
      if (identity === 'visitor') await expect(page).toHaveURL(/\/login\?redirect=/);
      else await expect(page).toHaveURL(route);
    }
    for (const route of [
      '/hosting',
      '/hosting/earnings',
      '/hosting/insights',
      '/hosting/payouts',
      '/hosting/reservations',
      '/hosting/reviews',
      `/hosting/listings/${foreignListing}/guidebook`,
    ]) {
      await navigateAuditRoute(page, route);
      const allowed = identity === 'host' || (identity === 'admin' && route.includes('guidebook'));
      if (allowed)
        await expect(
          page.getByRole('heading', {
            name:
              route === '/hosting'
                ? 'Today'
                : route === '/hosting/earnings'
                  ? 'Earnings'
                  : route === '/hosting/insights'
                    ? 'Insights'
                    : route === '/hosting/payouts'
                      ? 'Payout preferences'
                      : route.includes('guidebook')
                        ? 'Guest guidebook'
                        : route === '/hosting/reviews'
                          ? 'Hosting reviews'
                          : 'Reservations',
            exact: true,
          }),
        ).toBeVisible();
      else
        await expect(page).toHaveURL(
          identity === 'visitor'
            ? /\/login\?redirect=/
            : identity === 'unverified'
              ? '/verify-required'
              : '/access-denied',
        );
    }
    for (const route of [
      '/trips/000000000000000000011171',
      '/trips/000000000000000000011171/receipt',
    ]) {
      await navigateAuditRoute(page, route);
      if (['host', 'admin'].includes(identity)) await expect(page.locator('main h1')).toBeVisible();
      else
        await expect(page).toHaveURL(
          identity === 'visitor' ? /\/login\?redirect=/ : '/access-denied',
        );
    }
    for (const route of [
      '/wishlists/000000000000000000013881',
      '/trips/000000000000000000011173/review',
      '/hosting/reviews/000000000000000000011173',
    ]) {
      await navigateAuditRoute(page, route);
      if (identity === 'visitor') await expect(page).toHaveURL(/\/login\?redirect=/);
      else if (identity === 'unverified' && route.includes('review'))
        await expect(page).toHaveURL('/verify-required');
      else if (identity === 'host' && route.includes('review'))
        await expect(
          page.getByRole('heading', { name: 'Review your guest', exact: true }),
        ).toBeVisible();
      else await expect(page).toHaveURL('/access-denied');
    }
    expect((await page.request.get('/api/wishlists/000000000000000000013881')).status()).toBe(
      identity === 'visitor' ? 401 : 403,
    );
    expect(
      (await page.request.get('/api/bookings/000000000000000000011173/reviews')).status(),
    ).toBe(identity === 'host' ? 200 : identity === 'visitor' ? 401 : 403);
    expect((await page.request.get('/api/hosting/reviews')).status()).toBe(
      identity === 'host' ? 200 : identity === 'visitor' ? 401 : 403,
    );
    for (const route of ['/hosting/quick-replies', '/hosting/scheduled-messages']) {
      await navigateAuditRoute(page, route);
      if (identity === 'host') await expect(page).toHaveURL(route);
      else
        await expect(page).toHaveURL(
          identity === 'visitor'
            ? /\/login\?redirect=/
            : identity === 'unverified'
              ? '/verify-required'
              : '/access-denied',
        );
      expect((await page.request.get('/api' + route)).status()).toBe(
        identity === 'host' ? 200 : identity === 'visitor' ? 401 : 403,
      );
    }
    for (const path of [
      '/api/conversations',
      '/api/users/me/notification-preferences',
      '/api/notifications/unread-count',
    ])
      expect((await page.request.get(path)).status()).toBe(identity === 'visitor' ? 401 : 200);
    expect((await page.request.get('/api/conversations/0000000000000000000128e1')).status()).toBe(
      identity === 'host' ? 200 : identity === 'visitor' ? 401 : 403,
    );
    expect((await page.request.get('/api/wishlists')).status()).toBe(
      identity === 'visitor' ? 401 : 200,
    );
    for (const path of [
      '/api/users/000000000000000000000002',
      '/api/users/000000000000000000000002/reviews',
      '/api/users/000000000000000000000002/listings',
    ])
      expect((await page.request.get(path)).status()).toBe(200);
    await page.goto(`/book/${foreignListing}`);
    if (['visitor', 'unverified'].includes(identity))
      await expect(page).toHaveURL(
        identity === 'visitor' ? /\/login\?redirect=/ : '/verify-required',
      );
    else
      await expect(
        page.getByRole('heading', { name: 'Review your trip', exact: true }),
      ).toBeVisible();
    expect((await page.request.get('/api/bookings?role=host')).status()).toBe(
      identity === 'host' ? 200 : identity === 'visitor' ? 401 : 403,
    );
    expect((await page.request.get('/api/bookings/000000000000000000011171')).status()).toBe(
      ['host', 'admin'].includes(identity) ? 200 : identity === 'visitor' ? 401 : 403,
    );
    expect(
      (await page.request.get(`/api/hosting/listings/${foreignListing}/guidebook`)).status(),
    ).toBe(['host', 'admin'].includes(identity) ? 200 : identity === 'visitor' ? 401 : 403);
    await page.goto('/s?q=Berlin');
    await expect(page.getByRole('status').filter({ hasText: '8 places' })).toBeVisible();
    expect((await page.request.get('/api/listings/destinations?q=ber')).status()).toBe(200);
    if (identity === 'verified')
      expect((await page.request.get(`/api/hosting/listings/${foreignListing}`)).status()).toBe(
        403,
      );
  });
}
test('ROLE-1 mode persists per user and verified guests with drafts have a hosting workspace', async ({
  page,
  browser,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(verifiedEmail);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.getByRole('button', { name: 'Switch to hosting', exact: true }).click();
  await expect(page).toHaveURL('/hosting/listings');
  await expect(page.getByRole('heading', { name: 'Verified role draft' })).toBeVisible();
  expect((await (await page.request.get('/api/auth/me')).json()).user).toMatchObject({
    _id: verifiedId,
    preferredMode: 'hosting',
    roles: ['guest'],
  });
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Hosting navigation' })).toBeVisible();
  const context = await browser.newContext();
  try {
    const other = await context.newPage();
    await other.goto('/login');
    await other.getByLabel('Email', { exact: true }).fill(verifiedEmail);
    await other.getByLabel('Password', { exact: true }).fill(password);
    await other.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(other).toHaveURL('/hosting/listings');
    await other.getByRole('button', { name: 'Switch to traveling' }).click();
    await expect(other).toHaveURL('/');
    expect((await (await other.request.get('/api/auth/me')).json()).user.preferredMode).toBe(
      'traveling',
    );
  } finally {
    await context.close();
  }
  await page.goto('/');
  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(mobile.locator('a,button')).toHaveText([
    'Explore',
    'Wishlists',
    'Trips',
    'Inbox',
    'Profile',
  ]);
  await mobile.getByRole('link', { name: 'Profile' }).click();
  await expect(page.getByRole('heading', { name: 'Account', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Account menu/ }).click();
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('ROLE-1 admin defaults to the console but honors an explicit saved traveling or hosting choice', async ({
  page,
}) => {
  const login = async (destination) => {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('admin@ebdbnb.test');
    await page.getByLabel('Password', { exact: true }).fill('Atlas!Desk602');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page).toHaveURL(destination);
  };
  const logout = async () => {
    await page.getByRole('button', { name: /Account menu/ }).click();
    await page.getByRole('button', { name: 'Log out', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  };
  await login('/admin');
  await page.getByRole('button', { name: 'Switch to traveling' }).click();
  await expect(page).toHaveURL('/');
  await logout();
  await login('/');
  await page.getByRole('button', { name: 'Switch to hosting' }).click();
  await expect(page).toHaveURL('/hosting/listings');
  await logout();
  await login('/hosting/listings');
  await page.getByRole('button', { name: /Account menu/ }).click();
  await page.getByRole('link', { name: 'Admin console' }).click();
  await expect(page).toHaveURL('/admin');
});
