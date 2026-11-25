import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { generate } from 'otplib';
import { secureDemoAccount } from '../backend/seed/fixtures.js';
import { inspectAuditPage, settleAuditPage } from './ui-routes.js';
import { mockGoogleButton } from './fixtures/google.js';
const password = 'Nile!Stay602';
async function login(
  page,
  email = 'guest@ebdbnb.test',
  secret = password,
  redirect = '/account/login-security',
) {
  await page.goto(`/login?redirect=${encodeURIComponent(redirect)}`);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(secret);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}
async function audit(page) {
  await settleAuditPage(page);
  const state = await inspectAuditPage(page);
  expect(state.h1).toHaveLength(1);
  expect(state.containers).toBe(1);
  expect(state.scrollWidth).toBeLessThanOrEqual(state.width);
  expect(state.smallTargets).toEqual([]);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((issue) => ['serious', 'critical'].includes(issue.impact))).toEqual(
    [],
  );
}
test('J10: authenticator setup, private backup codes, TOTP challenge, recovery, recent auth, devices and password changes work from account navigation', async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  test.setTimeout(150000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 375, height: 900 });
  await login(page, 'guest@ebdbnb.test', password, '/account');
  await page.getByRole('link', { name: 'Login & security', exact: true }).click();
  await page.getByRole('button', { name: 'Set up authenticator', exact: true }).click();
  await expect(page.getByAltText('Authenticator setup QR code')).toBeVisible();
  const secret = await page.getByTestId('totp-secret').textContent();
  expect(secret).toMatch(/^[A-Z2-7]+$/);
  await audit(page);
  await page.getByLabel('Authenticator code', { exact: true }).fill(await generate({ secret }));
  await page.getByRole('button', { name: 'Enable two-factor authentication', exact: true }).click();
  const codes = page.getByRole('list', { name: 'One-time backup codes' });
  await expect(codes.getByRole('listitem')).toHaveCount(10);
  const backupCodes = await codes.locator('code').allTextContents();
  await page.getByRole('button', { name: 'Copy backup codes', exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(backupCodes[0]);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download codes (.txt)', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('ebd-bnb-backup-codes.txt');
  let downloaded = '';
  for await (const chunk of await download.createReadStream()) downloaded += chunk.toString();
  expect(downloaded).toContain(backupCodes[9]);
  await audit(page);
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })),
  ).not.toContain(secret);
  await page.getByRole('button', { name: 'I’ve saved my codes', exact: true }).click();
  await expect(codes).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign out of this device', exact: true }).click();
  await login(page);
  await expect(page).toHaveURL('/login/2fa');
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
  expect((await context.cookies()).filter((cookie) => cookie.name.startsWith('ebd_'))).toHaveLength(
    0,
  );
  await audit(page);
  await page.getByLabel('Authenticator or backup code', { exact: true }).fill('000000');
  await page.getByRole('button', { name: 'Verify and log in' }).click();
  await expect(page.getByRole('alert')).toContainText('not valid');
  await page
    .getByLabel('Authenticator or backup code', { exact: true })
    .fill(await generate({ secret }));
  await page.getByRole('button', { name: 'Verify and log in' }).click();
  await expect(page.getByRole('heading', { name: 'Login & security', exact: true })).toBeVisible();
  const other = await browser.newContext({ baseURL });
  try {
    const second = await other.newPage();
    await login(second);
    await second.getByLabel('Authenticator or backup code', { exact: true }).fill(backupCodes[0]);
    await second.getByRole('button', { name: 'Verify and log in' }).click();
    await expect(
      second.getByRole('heading', { name: 'Login & security', exact: true }),
    ).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Sign out all other devices', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm sign-out', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'All other devices signed out.' }),
    ).toBeVisible();
    expect((await second.request.get('/api/auth/me')).status()).toBe(401);
    expect(
      (
        await second.request.post('/api/auth/refresh', { headers: { Origin: baseURL }, data: {} })
      ).status(),
    ).toBe(401);
  } finally {
    await other.close();
  }
  // The integration suite advances the server clock; here exercise the real prompt after its API signal.
  await page.route(
    '**/api/auth/2fa/backup-codes',
    (route) =>
      route.fulfill({
        status: 403,
        json: { error: 'Confirm your identity to continue', code: 'RECENT_AUTH_REQUIRED' },
      }),
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Regenerate backup codes', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Replace backup codes' })
    .getByRole('button', { name: 'Confirm', exact: true })
    .click();
  const prompt = page.getByRole('dialog', { name: 'Confirm your identity' });
  await expect(prompt).toBeVisible();
  await audit(page);
  await prompt.getByLabel('Password', { exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(prompt).not.toBeVisible();
  const replacementDialog = page.getByRole('dialog', { name: 'Replace backup codes' });
  await expect(replacementDialog).toBeVisible();
  await replacementDialog
    .getByRole('button', { name: 'Confirm your identity', exact: true })
    .click();
  await expect(prompt).toBeVisible();
  await prompt.getByLabel('Password', { exact: true }).fill(password);
  await prompt
    .getByLabel('Authenticator or backup code', { exact: true })
    .fill(await generate({ secret }));
  await prompt.getByRole('button', { name: 'Confirm identity', exact: true }).click();
  await expect(prompt).not.toBeVisible();
  await page
    .getByRole('dialog', { name: 'Replace backup codes' })
    .getByRole('button', { name: 'Confirm', exact: true })
    .click();
  await expect(codes.getByRole('listitem')).toHaveCount(10);
  expect(await codes.locator('code').allTextContents()).not.toEqual(backupCodes);
  await page.getByRole('button', { name: 'I’ve saved my codes', exact: true }).click();
  await page
    .getByRole('button', { name: 'Disable two-factor authentication', exact: true })
    .click();
  const disable = page.getByRole('dialog', { name: 'Disable two-factor authentication' });
  await disable.getByLabel('Current password', { exact: true }).fill(password);
  await disable.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Set up authenticator', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Current password', { exact: true }).fill(password);
  await page.getByLabel('New password', { exact: true }).fill('Harbour!Blue602');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Password changed.' })).toBeVisible();
  await audit(page);
  await page.getByRole('button', { name: 'Revoke this session', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm sign-out', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await login(page, 'guest@ebdbnb.test', 'Harbour!Blue602');
  await expect(page.getByRole('heading', { name: 'Login & security', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
test('admin recovers a lost authenticator with a reason, revokes the user and exposes only safe security status', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90000);
  const secureContext = await browser.newContext({ baseURL }),
    securePage = await secureContext.newPage();
  try {
    await login(securePage, secureDemoAccount.email, secureDemoAccount.password);
    await securePage
      .getByLabel('Authenticator or backup code', { exact: true })
      .fill(await generate({ secret: secureDemoAccount.secret }));
    await securePage.getByRole('button', { name: 'Verify and log in' }).click();
    await expect(
      securePage.getByRole('heading', { name: 'Login & security', exact: true }),
    ).toBeVisible();
    await login(page, 'admin@ebdbnb.test', 'Atlas!Desk602', '/admin/users');
    await page.getByLabel('Search users', { exact: true }).fill('secure@ebdbnb.test');
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await page.getByRole('link', { name: /Lina Secure/ }).click();
    await expect(page.getByRole('heading', { name: 'Lina Secure', exact: true })).toBeVisible();
    const profile = await (
      await page.request.get('/api/admin/users/00000000000000000000002e')
    ).json();
    expect(profile.security).toEqual({ twoFactorEnabled: true, googleLinked: false });
    expect(JSON.stringify(profile)).not.toMatch(/secretEnc|backupCodeHashes|pendingSecret/);
    await page.route(
      '**/api/admin/users/00000000000000000000002e/2fa',
      (route) =>
        route.fulfill({
          status: 403,
          json: { error: 'Confirm your identity to continue', code: 'RECENT_AUTH_REQUIRED' },
        }),
      { times: 1 },
    );
    await page.getByRole('button', { name: 'Reset 2FA', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Reset 2FA' });
    await dialog
      .getByLabel('Reason', { exact: true })
      .fill('Lost phone; account owner identity checked through support.');
    await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
    const prompt = page.getByRole('dialog', { name: 'Confirm your identity' });
    await prompt.getByLabel('Password', { exact: true }).fill('Atlas!Desk602');
    await prompt.getByRole('button', { name: 'Confirm identity', exact: true }).click();
    await expect(prompt).not.toBeVisible();
    await expect(dialog.getByLabel('Reason', { exact: true })).toHaveValue(
      'Lost phone; account owner identity checked through support.',
    );
    await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Reset 2FA completed' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reset 2FA', exact: true })).toHaveCount(0);
    expect((await securePage.request.get('/api/auth/me')).status()).toBe(401);
    expect(JSON.stringify(await (await page.request.get('/api/dev/mail')).json())).toContain(
      'Two-factor authentication reset by support',
    );
    await page.goto('/admin/audit');
    await expect(
      page.getByRole('cell', {
        name: 'user.two-factor.reset user: 00000000000000000000002e',
        exact: true,
      }),
    ).toBeVisible();
    await page.setViewportSize({ width: 375, height: 900 });
    await audit(page);
  } finally {
    await secureContext.close();
  }
});
test('configured Google button uses a local SDK mock; challenge recovery and security loading/error states remain usable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await mockGoogleButton(page);
  await page.goto('/login');
  await expect(
    page.getByRole('button', { name: 'Continue with Google', exact: true }),
  ).toBeVisible();
  await audit(page);
  await page.goto('/login/2fa');
  await expect(page.getByRole('link', { name: 'Back to log in', exact: true })).toBeVisible();
  await audit(page);
  await login(page, 'host@ebdbnb.test', 'Cedar!Home602');
  await expect(page.getByRole('heading', { name: 'Login & security', exact: true })).toBeVisible();
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  const outage = async (route) => {
    await hold;
    await route.fulfill({
      status: 500,
      json: { error: 'Security settings temporarily unavailable', code: 'TEST_FAILURE' },
    });
  };
  await page.route('**/api/auth/security', outage);
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'Loading…' }).first()).toBeVisible();
  release();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Security settings temporarily unavailable' }),
  ).toBeVisible();
  await page.unroute('**/api/auth/security', outage);
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Set up authenticator', exact: true }),
  ).toBeVisible();
  await audit(page);
});
