import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { addDays, dateInTimezone } from '../shared/src/dates.js';
import { auditIdentity, seedListing, seedTrip } from './ui-routes.js';

async function accessible(page) {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
}
test('system appearance, explicit toggle, persistence and nightly distribution are accessible in both themes', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/s');
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
  for (const theme of ['dark', 'light']) {
    if (theme === 'light') await page.getByRole('button', { name: 'Switch to light mode' }).click();
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const modal = page.getByRole('dialog', { name: 'Filters' });
    await expect(modal.getByText('Nightly price distribution')).toBeVisible();
    await expect(modal.getByRole('meter').first()).toBeVisible();
    await accessible(page);
    await page.keyboard.press('Escape');
  }
  await page.reload();
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible();
  await page.getByRole('button', { name: 'Use device setting' }).click();
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
});
test('an owner shares an existing wishlist, a visitor opens available homes, and revocation takes effect', async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  await auditIdentity(context, 'guest', baseURL);
  await page.goto('/wishlists');
  await page.locator('main h2 a').first().click();
  await page.getByRole('button', { name: 'Create share link' }).click();
  const url = await page.getByLabel('Read-only share link').inputValue();
  const visitor = await browser.newContext();
  try {
    const view = await visitor.newPage();
    await view.goto(url);
    await expect(view.locator('main article').first()).toBeVisible();
    await expect(view.getByRole('button', { name: 'Delete wishlist' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Stop sharing' }).click();
    await expect(page.getByText(/Sharing is off/)).toBeVisible();
    await view.reload();
    await expect(view.getByRole('alert')).toContainText('no longer available');
  } finally {
    await visitor.close();
  }
});
test('a guest downloads their data and deletes a fresh account through Privacy', async ({
  page,
}) => {
  const email = 'privacy-' + randomUUID() + '@example.test',
    password = randomUUID();
  expect(
    (
      await page.request.post('/api/auth/register', {
        data: { name: 'Privacy Examiner', email, password },
      })
    ).status(),
  ).toBe(201);
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/account');
  await page.getByRole('link', { name: 'Privacy', exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my data' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('ebd-bnb-account.json');
  expect(JSON.parse(await readFile(await download.path(), 'utf8')).profile.email).toBe(email);
  await page.getByRole('button', { name: 'Delete account', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Permanently delete account' });
  await dialog.getByLabel('Current password').fill(password);
  await dialog.getByRole('button', { name: 'Permanently delete my account' }).click();
  await expect(page).toHaveURL('/');
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
});
test('a guest opens a review reminder and verifies the security email for a new device', async ({
  page,
  browser,
  baseURL,
}) => {
  const baseline = await browser.newContext();
  try {
    await auditIdentity(baseline, 'guest', baseURL, { createDraft: false });
  } finally {
    await baseline.close();
  }
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('guest@ebdbnb.test');
  await page.getByLabel('Password', { exact: true }).fill('Nile!Stay602');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/notifications');
  await page
    .getByRole('link', { name: /How was your stay/ })
    .first()
    .click();
  await expect(page).toHaveURL(/trips\/.*\/review$/);
  await expect(page.getByRole('form').or(page.locator('main form'))).toBeVisible();
  await page.goto('/notifications');
  await page
    .getByRole('link', { name: /New sign-in from a new device/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Login & security' })).toBeVisible();
  await page.goto('/dev/mail');
  for (const subject of ['How was your stay?', 'New sign-in from a new device']) {
    await page
      .getByRole('button')
      .filter({ hasText: subject })
      .filter({ hasText: 'guest@ebdbnb.test' })
      .first()
      .click();
    await expect(page.getByRole('heading', { name: subject, exact: true })).toBeVisible();
  }
});
test('the host previews a last-minute offer and an administrator checks a reservation payment', async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  await auditIdentity(context, 'host', baseURL);
  await page.goto('/hosting/listings/' + seedListing + '/edit/pricing');
  await page.getByLabel('Last-minute maximum days ahead').fill('7');
  await page.getByLabel('Last-minute discount (%)').fill('25');
  await expect(
    page
      .getByRole('region', { name: 'Pricing preview' })
      .getByText('Last-minute discount', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Last-minute discount (%)')).toHaveValue('25');
  const today = dateInTimezone(new Date(), 'Africa/Cairo');
  const parameters = new URLSearchParams({
    checkIn: addDays(today, 5),
    checkOut: addDays(today, 7),
    adults: '2',
  });
  await page.goto('/rooms/' + seedListing + '?' + parameters);
  await expect(page.getByText('Last-minute discount', { exact: true })).toBeVisible();
  const admin = await browser.newContext();
  try {
    await auditIdentity(admin, 'admin', baseURL);
    const desk = await admin.newPage();
    await desk.goto(baseURL + '/admin/bookings/' + seedTrip);
    await desk.getByRole('button', { name: 'Reconcile payment' }).click();
    const dialog = desk.getByRole('dialog', { name: 'Reconcile payment' });
    await dialog
      .getByLabel('Reason', { exact: true })
      .fill('Check the reservation provider result');
    await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(desk.getByText('Reconcile payment completed')).toBeVisible();
  } finally {
    await admin.close();
  }
});
