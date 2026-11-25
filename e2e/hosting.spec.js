import { auditIdentity } from './ui-routes.js';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { addDays } from '@ebd/shared';
import { login, fillWizard, origin } from './hosting-helpers.js';
test('J3 verified guest completes nine steps, publishes, gains host mode, manages availability and exports iCal', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await login(page, 'guest@ebdbnb.test', 'Nile!Stay602', '/');
  expect((await (await page.request.get('/api/auth/me')).json()).user.roles).toEqual(['guest']);
  await page.getByRole('button', { name: /Account menu/ }).click();
  await page.getByRole('link', { name: 'My listings', exact: true }).click();
  expect((await (await page.request.get('/api/auth/me')).json()).user.preferredMode).toBe(
    'traveling',
  );
  const id = await fillWizard(page, 'Cairo Garden Retreat');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([]);
  await page.locator('main').focus();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'docs/screenshots/wizard-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'docs/screenshots/wizard-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Publish listing', exact: true }).click();
  await expect(page).toHaveURL('/hosting/listings');
  const account = (await (await page.request.get('/api/auth/me')).json()).user;
  expect(account.roles).toEqual(['guest', 'host']);
  expect(account.preferredMode).toBe('hosting');
  await expect(
    page.getByRole('navigation', { name: 'Hosting navigation' }).getByRole('link'),
  ).toHaveText([
    'Today',
    'Listings',
    'Reservations',
    'Calendar',
    'Inbox',
    'Reviews',
    'Earnings',
    'Insights',
  ]);
  const card = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Cairo Garden Retreat', exact: true }) });
  await expect(card.getByText('80/100', { exact: true })).toBeVisible();
  await expect(card.getByText('listed', { exact: true })).toBeVisible();
  await page.screenshot({
    path: 'docs/screenshots/my-listings-quality-desktop.png',
    fullPage: true,
  });
  expect(
    (await (await page.request.get('/api/listings?q=Cairo%20Garden%20Retreat')).json()).data.map(
      (l) => l._id,
    ),
  ).toContain(id);
  await card.getByRole('link', { name: 'Calendar & iCal', exact: true }).click();
  const monthCalendar = page.getByRole('region', { name: 'Listing month calendar' });
  await expect(monthCalendar.getByRole('button').first()).toBeVisible();
  await expect(monthCalendar.getByRole('button', { pressed: true })).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: 900 });
  expect(await monthCalendar.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const start = addDays(new Date().toISOString().slice(0, 10), 60),
    end = addDays(start, 2);
  await page.getByLabel('First night', { exact: true }).fill(start);
  await page.getByLabel('Checkout / range end', { exact: true }).fill(end);
  await page.getByRole('button', { name: 'Apply to range', exact: true }).click();
  await expect(page.getByText('Calendar updated', { exact: true })).toBeVisible();
  expect(
    (await page.request.get(`/api/listings/${id}/quote?checkIn=${start}&checkOut=${end}`)).status(),
  ).toBe(409);
  for (
    let index = 0;
    index <
    (Number(start.slice(0, 4)) - new Date().getUTCFullYear()) * 12 +
      Number(start.slice(5, 7)) -
      1 -
      new Date().getUTCMonth();
    index++
  )
    await page.getByRole('button', { name: 'Next month', exact: true }).click();
  await expect(
    page.getByRole('button', {
      name: new RegExp(`^${start} block ${Number(start.slice(-2))} block .+`),
    }),
  ).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/listing-calendar-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Generate new iCal link', exact: true }).click();
  const old = await page.getByLabel('Secret iCal URL', { exact: true }).inputValue();
  const feed = await (await page.request.get(old)).text();
  expect(feed).toContain(`DTSTART;VALUE=DATE:${start.replaceAll('-', '')}`);
  expect(feed).not.toContain('2468');
  expect(feed).not.toContain('Nour');
  await page.getByRole('button', { name: 'Generate new iCal link', exact: true }).click();
  await expect(page.getByLabel('Secret iCal URL', { exact: true })).not.toHaveValue(old);
  expect((await page.request.get(old)).status()).toBe(404);
  await page
    .getByRole('navigation', { name: 'Hosting navigation' })
    .getByRole('link', { name: 'Calendar', exact: true })
    .click();
  await expect(page.getByRole('link', { name: 'Cairo Garden Retreat', exact: true })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/host-calendar-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'docs/screenshots/host-calendar-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});
test('approval on: new guest sees rejection feedback, corrects and resubmits; approval grants host and public visibility', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  await login(page, 'admin@ebdbnb.test', 'Atlas!Desk602', '/admin/users');
  await page
    .getByRole('navigation', { name: 'Admin navigation' })
    .getByRole('link', { name: 'Settings', exact: true })
    .click();
  await page.getByLabel('Require admin approval before publication', { exact: true }).check();
  await page.getByLabel('Reason for change', { exact: true }).fill('Review new host submissions');
  await page.getByRole('button', { name: 'Save settings', exact: true }).click();
  await expect(page.getByText('Settings saved', { exact: true })).toBeVisible();
  const context = await browser.newContext(),
    guest = await context.newPage();
  try {
    const email = 'approval-host@example.test',
      password = 'Garden!Stay602';
    expect(
      (
        await context.request.post(`${origin}/api/auth/register`, {
          headers: { Origin: origin },
          data: { name: 'Maya Guest', email, password },
        })
      ).status(),
    ).toBe(201);
    const mail = (await (await context.request.get(`${origin}/api/dev/mail`)).json()).data.find(
      (m) => m.to === email && m.subject === 'Verify your email',
    );
    const token = mail.text.match(/token=([a-f\d]{64})/)[1];
    expect(
      (
        await context.request.post(`${origin}/api/auth/email-verification/confirmation`, {
          headers: { Origin: origin },
          data: { token },
        })
      ).status(),
    ).toBe(200);
    await guest.goto('/hosting/listings');
    const id = await fillWizard(guest, 'Cairo Review Retreat');
    await guest.getByRole('button', { name: 'Submit for review', exact: true }).click();
    await expect(guest).toHaveURL('/hosting/listings');
    expect((await (await guest.request.get('/api/auth/me')).json()).user.roles).toEqual(['guest']);
    expect((await guest.request.get(`/api/listings/${id}`)).status()).toBe(404);
    await page
      .getByRole('navigation', { name: 'Admin navigation' })
      .getByRole('link', { name: 'Review queue', exact: true })
      .click();
    const row = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'Cairo Review Retreat', exact: true }) });
    await expect(row).toBeVisible();
    await page.screenshot({
      path: 'docs/screenshots/admin-review-queue-desktop.png',
      fullPage: true,
    });
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([]);
    await row.getByRole('button', { name: 'Reject', exact: true }).click();
    await page
      .getByLabel('Reason / host feedback', { exact: true })
      .fill('Please clarify the apartment title');
    await page.getByRole('button', { name: 'Confirm decision', exact: true }).click();
    await expect(
      page.getByText('Listing returned to draft with your feedback', { exact: true }),
    ).toBeVisible();
    await guest.reload();
    await expect(
      guest.getByText('Please clarify the apartment title', { exact: false }),
    ).toBeVisible();
    await guest.getByRole('link', { name: 'Edit listing', exact: true }).click();
    await guest.getByLabel('Title', { exact: true }).fill('Cairo Reviewed Apartment');
    await guest.getByRole('button', { name: '9. Review and publish', exact: true }).click();
    await guest.getByRole('button', { name: 'Submit for review', exact: true }).click();
    await expect(guest).toHaveURL('/hosting/listings');
    await page.reload();
    const correctedRow = page.getByRole('article').filter({
      has: page.getByRole('heading', { name: 'Cairo Reviewed Apartment', exact: true }),
    });
    await expect(correctedRow).toBeVisible();
    await correctedRow.getByRole('button', { name: 'Approve', exact: true }).click();
    await page
      .getByLabel('Reason / host feedback', { exact: true })
      .fill('Title clarified and complete');
    await page.getByRole('button', { name: 'Confirm decision', exact: true }).click();
    await expect(
      page.getByText('Listing approved and host access granted', { exact: true }),
    ).toBeVisible();
    await guest.reload();
    await expect(
      guest.getByRole('navigation', { name: 'Hosting navigation' }).getByRole('link'),
    ).toHaveText([
      'Today',
      'Listings',
      'Reservations',
      'Calendar',
      'Inbox',
      'Reviews',
      'Earnings',
      'Insights',
    ]);
    const account = (await (await guest.request.get('/api/auth/me')).json()).user;
    expect(account.roles).toContain('host');
    expect(account.preferredMode).toBe('hosting');
    expect((await guest.request.get(`/api/listings/${id}`)).status()).toBe(200);
  } finally {
    await context.close();
  }
});

test('Save and continue accepts one click while the previous draft autosave is pending', async ({
  page,
  context,
  baseURL,
}) => {
  await auditIdentity(context, 'host', baseURL, { createDraft: false });
  const draft = await context.request.post('/api/listings', {
    headers: { Origin: baseURL },
    data: { title: 'Autosave navigation check' },
  });
  expect(draft.status()).toBe(201);
  const { _id: id } = await draft.json();
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  let first = true;
  await page.route(`**/api/listings/${id}`, async (route) => {
    if (first && route.request().method() === 'PATCH') {
      first = false;
      started.resolve();
      await release.promise;
    }
    await route.continue();
  });
  try {
    await page.goto(`/hosting/listings/${id}/edit/property`);
    await page.getByLabel('Property type', { exact: true }).selectOption('villa');
    await page.getByLabel('Type of place', { exact: true }).selectOption('entire');
    await started.promise;
    const next = page.getByRole('button', { name: 'Save and continue', exact: true });
    await expect(next).toBeEnabled();
    await next.click();
    release.resolve();
    await expect(page).toHaveURL(`/hosting/listings/${id}/edit/location`);
    await expect(page.getByLabel('Street address', { exact: true })).toBeVisible();
    const stored = await context.request.get(`/api/hosting/listings/${id}`);
    expect(stored.status()).toBe(200);
    expect(await stored.json()).toMatchObject({ propertyType: 'villa', roomType: 'entire' });
  } finally {
    release.resolve();
  }
});
