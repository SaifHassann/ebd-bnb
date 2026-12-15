import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const origin = 'http://127.0.0.1:5273';
async function login(page, email, password, path) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  const landing =
    path === '/admin/users'
      ? '/admin'
      : path === '/hosting/listings' && email === 'host@ebdbnb.test'
        ? '/hosting'
        : path;
  await expect(page).toHaveURL(landing);
  if (landing !== path)
    await page
      .getByRole('navigation', {
        name: landing === '/admin' ? 'Admin navigation' : 'Hosting navigation',
        exact: true,
      })
      .getByRole('link', { name: landing === '/admin' ? 'Users' : 'Listings', exact: true })
      .click();
  await expect(page).toHaveURL(path);
}
async function confirm(page, label, reason, scope = page) {
  await scope.getByRole('button', { name: label, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: label, exact: true });
  await dialog.getByLabel('Reason', { exact: true }).fill(reason);
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(dialog).not.toBeVisible();
}
test('admin User 360: notes, reset email, force sign-out, suspension/reactivation and audit through navigation', async ({
  page,
  browser,
}) => {
  test.setTimeout(60000);
  const context = await browser.newContext();
  const guest = await context.newPage();
  const email = 'admin-target@example.test',
    password = 'Target!Compass602';
  try {
    const registration = await guest.request.post('/api/auth/register', {
      data: { name: 'Support Target', email, password },
    });
    expect(registration.status()).toBe(201);
    const { token } = await registration.json();
    const registrationProfile = () =>
      guest.request.get('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    const mail = (await (await guest.request.get('/api/dev/mail')).json()).data.find(
      (m) => m.to === email,
    );
    expect(
      (
        await guest.request.post('/api/auth/email-verification/confirmation', {
          headers: {
            Origin: origin,
            'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0',
          },
          data: { token: mail.text.match(/token=([a-f\d]{64})/)[1] },
        })
      ).status(),
    ).toBe(200);
    await guest.goto('/');
    await login(page, 'admin@ebdbnb.test', 'Atlas!Desk602', '/admin/users');
    await page.getByLabel('Search users').fill(email);
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await page.getByRole('link', { name: 'Support Target' }).click();
    await expect(page.getByRole('heading', { name: 'Support Target' })).toBeVisible();
    await expect(page.getByText('This user has no listings.')).toBeVisible();
    await page.getByLabel('New internal note').fill('Identity checked during a support call.');
    await page.getByRole('button', { name: 'Add note', exact: true }).click();
    await expect(page.getByText('Note added', { exact: true })).toBeVisible();
    await confirm(page, 'Send password-reset email', 'User requested a reset link');
    expect(
      (await (await page.request.get('/api/dev/mail')).json()).data.some(
        (m) => m.to === email && m.subject === 'Reset your password',
      ),
    ).toBe(true);
    const devices = page.getByRole('table', { name: 'Signed-in devices' });
    await expect(devices.getByRole('button', { name: 'Force sign-out', exact: true })).toHaveCount(
      2,
    );
    const verifiedDevice = devices.getByRole('row', { name: /Firefox on Linux/ });
    await confirm(page, 'Force sign-out', 'User lost access to this device', verifiedDevice);
    expect((await guest.request.get('/api/auth/me')).status()).toBe(401);
    expect((await registrationProfile()).status()).toBe(200);
    await login(guest, email, password, '/');
    await confirm(page, 'Suspend user', 'Account review in progress');
    expect((await guest.request.get('/api/auth/me')).status()).toBe(401);
    expect((await registrationProfile()).status()).toBe(401);
    expect(
      (
        await guest.request.post('/api/auth/login', {
          headers: { Origin: origin },
          data: { email, password },
        })
      ).status(),
    ).toBe(403);
    await confirm(page, 'Reactivate user', 'Account review completed');
    expect((await guest.request.get('/api/auth/me')).status()).toBe(401);
    await page
      .getByRole('navigation', { name: 'Admin navigation' })
      .getByRole('link', { name: 'Audit log', exact: true })
      .click();
    for (const action of [
      'user.status',
      'user.sessions.revoke',
      'user.password-reset',
      'user.note',
    ])
      await expect(
        page.getByRole('cell', { name: new RegExp(action.replaceAll('.', '\\.')) }).first(),
      ).toBeVisible();
    await page.getByRole('button', { name: /Account menu/ }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
  } finally {
    await context.close();
  }
});
test('admin listing moderation hides public detail immediately and restores it', async ({
  page,
  request,
}) => {
  await login(page, 'admin@ebdbnb.test', 'Atlas!Desk602', '/admin/users');
  const listing = (await (await request.get('/api/listings?q=Nile%20View%20Apartment')).json())
    .data[0];
  await page
    .getByRole('navigation', { name: 'Admin navigation' })
    .getByRole('link', { name: 'Listings', exact: true })
    .click();
  await page.getByLabel('Search listings').fill(listing.title);
  await page.getByRole('button', { name: 'Apply filters' }).click();
  const filteredRows = page
    .getByRole('table', { name: 'Listings and moderation' })
    .locator('tbody tr');
  await expect(filteredRows).toHaveCount(1);
  await expect(filteredRows).toContainText(listing.title);
  await confirm(page, 'Suspend listing', 'Listing needs a standards review');
  expect((await request.get(`/api/listings/${listing._id}`)).status()).toBe(404);
  await confirm(page, 'Restore listing', 'Standards review completed');
  expect((await request.get(`/api/listings/${listing._id}`)).status()).toBe(200);
});
test('admin settings update config, announcement and an open host pricing preview; role screens are accessible', async ({
  page,
  browser,
}) => {
  test.setTimeout(60000);
  await login(page, 'admin@ebdbnb.test', 'Atlas!Desk602', '/admin/users');
  await page.screenshot({ path: 'docs/screenshots/admin-users-desktop.png', fullPage: true });
  const context = await browser.newContext();
  const host = await context.newPage();
  try {
    await login(host, 'host@ebdbnb.test', 'Cedar!Home602', '/hosting/listings');
    await host.screenshot({
      path: 'docs/screenshots/hosting-listings-desktop.png',
      fullPage: true,
    });
    await host.getByRole('link', { name: 'Create a listing' }).click();
    await host.getByRole('button', { name: 'Save and continue', exact: true }).click();
    await host.getByRole('button', { name: '7. Pricing', exact: true }).click();
    await host.getByLabel('Nightly price (USD)').fill('100');
    await host.getByLabel('Preview check-in').fill('2028-06-10');
    await host.getByLabel('Preview check-out').fill('2028-06-12');
    const preview = host.getByRole('region', { name: 'Pricing preview' });
    await expect(preview.getByText('$224.00', { exact: true })).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Admin navigation' })
      .getByRole('link', { name: 'Settings', exact: true })
      .click();
    await page.getByLabel('Guest fee (bps)').fill('1500');
    await page.getByLabel('Host fee (bps)').fill('500');
    await page.getByLabel('Tax (bps)').fill('1000');
    await page.getByLabel('Show site-wide announcement').check();
    await page.getByLabel('Announcement text').fill('A new season of thoughtful stays.');
    await page.getByLabel('Reason for change').fill('Seasonal fee policy review');
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.getByText('Settings saved', { exact: true })).toBeVisible();
    await expect(preview.getByText('$253.00', { exact: true })).toBeVisible({ timeout: 20000 });
    await expect(host.getByRole('complementary', { name: 'Site announcement' })).toHaveText(
      'A new season of thoughtful stays.',
    );
    const config = await (await page.request.get('/api/config')).json();
    expect(config.fees).toEqual({ guestBps: 1500, hostBps: 500, taxBps: 1000 });
    for (const target of [page, host]) {
      const { violations } = await new AxeBuilder({ page: target }).analyze();
      expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([]);
      await target.setViewportSize({ width: 390, height: 844 });
      expect(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
    await page.screenshot({ path: 'docs/screenshots/admin-settings-mobile.png', fullPage: true });
    await host.screenshot({ path: 'docs/screenshots/hosting-preview-mobile.png', fullPage: true });
    await page.getByLabel('Guest fee (bps)').fill('1200');
    await page.getByLabel('Host fee (bps)').fill('300');
    await page.getByLabel('Tax (bps)').fill('0');
    await page.getByLabel('Show site-wide announcement').uncheck();
    await page.getByLabel('Reason for change').fill('Restore demo policy after verification');
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.getByText('Settings saved', { exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
test('admin loading, empty results, failure/retry, mobile tables and navigation', async ({
  page,
}) => {
  await login(page, 'admin@ebdbnb.test', 'Atlas!Desk602', '/admin/users');
  await page.getByLabel('Search users').fill('no-such-person-xyz');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByText('No users match these filters.')).toBeVisible();
  await page.addInitScript(() => {
    let retryRequested = false;
    Object.defineProperty(window, '__adminUsersRetryRequested', {
      configurable: true,
      get: () => retryRequested,
    });
    document.addEventListener(
      'click',
      (event) => {
        const target = event.target;
        if (
          target instanceof Element &&
          target.closest('button')?.textContent?.trim() === 'Try again'
        )
          retryRequested = true;
      },
      true,
    );
  });
  await page.route('**/api/admin/users?*', async (route) => {
    const retryRequested = await page.evaluate(() => window.__adminUsersRetryRequested === true);
    if (!retryRequested)
      await route.fulfill({
        status: 500,
        json: { error: 'User list unavailable', code: 'INTERNAL_ERROR' },
      });
    else await route.continue();
  });
  await page.goto('/admin/users');
  await expect(page.getByRole('alert')).toContainText('User list unavailable');
  const retry = page.getByRole('button', { name: 'Try again' });
  await retry.click();
  await expect(page.getByRole('table', { name: 'User accounts' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'docs/screenshots/admin-users-mobile.png', fullPage: true });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([]);
});
