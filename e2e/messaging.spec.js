import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { login } from './hosting-helpers.js';
test.use({ reducedMotion: 'reduce' });
const inquiry = '0000000000000000000128e1';
const origin = 'http://127.0.0.1:5273';
async function audit(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize().width,
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([]);
}
async function send(page, text) {
  await page.getByLabel('Your message', { exact: true }).fill(text);
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByLabel('Your message', { exact: true })).toHaveValue('');
}
async function countsMatch(page) {
  await expect
    .poll(async () => {
      const counts = await (await page.request.get('/api/notifications/unread-count')).json();
      const title = await page.title();
      const badge = await page.locator('[data-utility="inbox"] a').getAttribute('data-unread');
      const bell = await page
        .locator('[data-utility="notifications"] button')
        .first()
        .getAttribute('aria-label');
      return (
        (counts.total ? title.startsWith(`(${counts.total}) `) : !title.startsWith('(')) &&
        Number(badge || 0) === counts.messages &&
        (counts.count ? bell.includes(`${counts.count} unread`) : bell === 'Notifications')
      );
    })
    .toBe(true);
}
test('J6 contact host, real-time messages, persistent masking, seen receipts, cross-tab counts and reconnect recovery', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await login(page, 'guest@ebdbnb.test', 'Nile!Stay602', '/');
  await page.goto('/rooms/0000000000000000000003ec');
  await page.getByRole('button', { name: 'Contact host', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByLabel('Your message')
    .fill('Can we arrive after 4? Reach me at private@example.test.');
  await page.getByRole('button', { name: 'Send inquiry' }).click();
  await expect(page).toHaveURL('/inbox/' + inquiry);
  await expect(page.locator('.message-thread').getByText(/Can we arrive after 4/)).toContainText(
    '[hidden until booking is confirmed]',
  );
  await expect(page.locator('.message-thread')).not.toContainText('private@example.test');
  await expect(page.locator('.conversation-panel')).toContainText('Your stay');
  const hostContext = await browser.newContext(),
    host = await hostContext.newPage();
  try {
    await login(host, 'host@ebdbnb.test', 'Cedar!Home602', '/hosting/listings');
    await host
      .getByRole('navigation', { name: 'Hosting navigation', exact: true })
      .getByRole('link', { name: 'Inbox', exact: true })
      .click();
    await host
      .locator('.conversation-list')
      .getByRole('link')
      .filter({ hasText: 'Can we arrive after 4' })
      .click();
    await expect(host.locator('.conversation-panel')).toContainText('Your guest & reservation');
    await expect(
      page.locator('.reservation-messages li').filter({ hasText: 'Can we arrive after 4' }),
    ).toContainText('Seen');
    await host.getByLabel('Your message', { exact: true }).fill('A draft never leaves this device');
    await expect(page.getByText('The other participant is typing…')).toBeVisible();
    await expect(page.getByText('A draft never leaves this device')).toHaveCount(0);
    await host.getByLabel('Your message', { exact: true }).blur();
    await expect(page.getByText('The other participant is typing…')).toHaveCount(0);
    await send(host, 'Yes, 4 pm works beautifully. I will be here to welcome you.');
    await expect(page.locator('.message-thread')).toContainText('Yes, 4 pm works beautifully.');
    const guestTab = await page.context().newPage();
    await guestTab.goto(origin + '/inbox');
    // Keep the guest's authenticated socket connected while returning to the live inbox list.
    await page
      .getByRole('navigation', { name: 'Main navigation', exact: true })
      .getByRole('link', { name: /Inbox/ })
      .click();
    await expect(page).toHaveURL('/inbox');
    await expect(page.locator('.conversation-list')).toContainText('Yes, 4 pm works beautifully.');
    await send(host, 'A second note for your arrival, just sent in real time.');
    await expect(page.locator('.conversation-list')).toContainText(
      'A second note for your arrival',
    );
    await countsMatch(page);
    await countsMatch(guestTab);
    await page.locator('.conversation-list a').filter({ hasText: 'A second note' }).click();
    await expect(
      host.locator('.reservation-messages li').filter({ hasText: 'A second note' }),
    ).toContainText('Seen');
    await countsMatch(page);
    await countsMatch(guestTab);
    await page.context().setOffline(true);
    await send(host, 'This update arrived while you were disconnected.');
    await page.context().setOffline(false);
    await expect(page.locator('.message-thread')).toContainText(
      'This update arrived while you were disconnected.',
    );
    await countsMatch(page);
    await countsMatch(guestTab);
    await page.setViewportSize({ width: 375, height: 900 });
    await audit(page);
    await host.setViewportSize({ width: 375, height: 900 });
    await audit(host);
    await expect(host.getByRole('link', { name: 'View guest profile & reviews' })).toBeVisible();
    const conversations = (await (await page.request.get('/api/conversations?limit=50')).json())
      .data;
    const confirmed = conversations.find((c) => c.listing.title === 'Nile View Apartment');
    const guestName = confirmed?.participant?.firstName;
    expect(guestName).toBeTruthy();
    await page.goto('/inbox/' + confirmed._id);
    await send(page, 'Confirmed contact: nour@example.test');
    await expect(page.locator('.message-thread')).toContainText(
      'Confirmed contact: nour@example.test',
    );
    await page.goto('/inbox/' + inquiry);
    await expect(page.locator('.message-thread')).not.toContainText('private@example.test');
    await guestTab.close();
    expect(errors).toEqual([]);
  } finally {
    await hostContext.close();
  }
});
test('HST-8 hosts manage and preview quick replies, schedule a confirmed stay and cancel its upcoming message', async ({
  page,
}) => {
  test.setTimeout(90000);
  await login(page, 'host@ebdbnb.test', 'Cedar!Home602', '/hosting/listings');
  await page.goto('/hosting/inbox');
  await page.getByRole('link', { name: 'Quick replies', exact: true }).click();
  await page.getByRole('button', { name: 'Create quick reply', exact: true }).click();
  await page.getByLabel('Reply name').fill('Personal arrival');
  await page
    .getByLabel('Reply text')
    .fill(
      'Hello {guestFirstName}, welcome to {listingTitle} on {checkIn}. We look forward to your visit.',
    );
  await page.getByRole('button', { name: 'Save quick reply' }).click();
  const card = page.getByRole('article').filter({ hasText: 'Personal arrival' });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Edit Personal arrival' }).click();
  await page
    .getByLabel('Reply text')
    .fill('Hello {guestFirstName}, welcome to {listingTitle} on {checkIn}. Safe travels!');
  await page.getByRole('button', { name: 'Save quick reply' }).click();
  await page.setViewportSize({ width: 375, height: 900 });
  await audit(page);
  const conversations = (await (await page.request.get('/api/conversations?limit=50')).json()).data;
  const confirmed = conversations.find((c) => c.listing.title === 'Maadi Jacaranda Garden');
  const guestName = confirmed?.participant?.firstName;
  const listingTitle = confirmed?.listing.title;
  expect(guestName).toBeTruthy();
  expect(listingTitle).toBeTruthy();
  await page.goto('/hosting/inbox/' + confirmed._id);
  await page.getByRole('button', { name: 'Quick reply', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Personal arrival', exact: true })
    .click();
  await expect(page.getByRole('dialog').locator('.message-preview')).toContainText(
    `Hello ${guestName}, welcome to ${listingTitle}`,
  );
  await page.getByRole('button', { name: 'Use this reply' }).click();
  await expect(page.getByLabel('Your message')).not.toHaveValue(/\{/);
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByLabel('Your message')).toHaveValue('');
  await page.getByRole('button', { name: 'Schedule a message', exact: true }).click();
  await page.getByLabel('Quick reply', { exact: true }).selectOption({ label: 'Personal arrival' });
  await page.getByLabel('Days before arrival').fill('0');
  await page.getByRole('button', { name: 'Preview scheduled message' }).click();
  await expect(page.getByRole('dialog').locator('.message-preview')).toContainText(
    `Hello ${guestName}`,
  );
  await page.getByRole('button', { name: 'Confirm schedule' }).click();
  await expect(page.getByRole('dialog')).toContainText('Message scheduled');
  await page.getByRole('link', { name: 'View scheduled messages' }).click();
  const scheduled = page.getByRole('article').filter({ hasText: 'Personal arrival' });
  await scheduled.getByRole('button', { name: 'Cancel scheduled message' }).click();
  await page.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(scheduled).toHaveCount(0);
  await page.getByRole('button', { name: 'History', exact: true }).click();
  await expect(page).toHaveURL(/\/hosting\/scheduled-messages\?tab=history$/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'History', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(scheduled).toContainText('cancelled');
  await audit(page);
  await page.getByRole('link', { name: 'Quick replies', exact: true }).click();
  await page.getByRole('button', { name: 'Delete Personal arrival' }).click();
  await page.getByRole('button', { name: 'Delete quick reply', exact: true }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Personal arrival' })).toHaveCount(0);
});
test('NTF-1/2 bell, mark-all, preferences, empty and retry states are usable on mobile', async ({
  page,
  browser,
}) => {
  const hostContext = await browser.newContext();
  try {
    const signedIn = await hostContext.request.post(origin + '/api/auth/login', {
      headers: { Origin: origin },
      data: { email: 'host@ebdbnb.test', password: 'Cedar!Home602' },
    });
    expect(signedIn.status()).toBe(200);
    for (const body of [
      'Your arrival details are ready to review.',
      'A final welcome note for your upcoming stay.',
    ]) {
      const sent = await hostContext.request.post(
        origin + '/api/conversations/' + inquiry + '/messages',
        { headers: { Origin: origin }, data: { body } },
      );
      expect(sent.status()).toBe(201);
    }
  } finally {
    await hostContext.close();
  }

  await login(page, 'guest@ebdbnb.test', 'Nile!Stay602', '/');
  await page.setViewportSize({ width: 375, height: 900 });
  await page.getByRole('button', { name: /^Notifications/ }).click();
  const bell = page.getByRole('dialog', { name: 'Latest notifications' });
  await expect(bell.locator('.notification-list li')).toHaveCount(10);
  await audit(page);
  await bell.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
  await bell.getByRole('link', { name: 'Preferences' }).click();
  await page.getByRole('checkbox', { name: /^Messages/ }).uncheck();
  await page.getByRole('checkbox', { name: /^Reviews/ }).uncheck();
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.getByText('Notification preferences saved')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: /^Messages/ })).not.toBeChecked();
  await expect(page.getByRole('heading', { name: 'Security updates' })).toBeVisible();
  await audit(page);
  // Reconnect refetches must see the outage until the user actually clicks retry.
  await page.addInitScript(() => {
    window.inboxRecoveryRequested = false;
    document.addEventListener(
      'click',
      (event) => {
        if (event.target.closest('button')?.textContent.trim() === 'Try again')
          window.inboxRecoveryRequested = true;
      },
      true,
    );
  });
  const outage = async (route) => {
    if (await page.evaluate(() => window.inboxRecoveryRequested)) return route.continue();
    return route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Inbox temporarily unavailable', code: 'TEST_FAILURE' }),
    });
  };
  await page.route('**/api/conversations?*', outage);
  await page.goto('/inbox');
  await expect(page.getByRole('alert')).toContainText('Inbox temporarily unavailable');
  const recovered = page.waitForResponse(
    (response) => response.url().includes('/api/conversations?') && response.status() === 200,
  );
  await page.getByRole('button', { name: /Try again/ }).click();
  await recovered;
  await expect(page.locator('.conversation-list')).toBeVisible();
  await page.unroute('**/api/conversations?*', outage);
  await page.getByRole('button', { name: 'Hosting', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible();
  await audit(page);
});
