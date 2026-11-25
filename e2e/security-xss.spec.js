import { test, expect } from '@playwright/test';
import { readFile, readdir } from 'node:fs/promises';
import { settleAuditPage } from './ui-routes.js';
const script = '<script>window.__xss=1</script>';
const image = '<img src=x onerror=window.__xss=1>';
const both = `${script} ${image}`;
const listing = '0000000000000000000003e9';
const secondListing = '0000000000000000000003ea';
const booking = '000000000000000000011173';

test('security regression: stored listing, message, review, bio, report and email payloads render as text', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(180000);
  const contexts = {},
    pages = {},
    errors = [];
  for (const [role, email, password] of [
    ['guest', 'guest@ebdbnb.test', 'Nile!Stay602'],
    ['host', 'host@ebdbnb.test', 'Cedar!Home602'],
    ['admin', 'admin@ebdbnb.test', 'Atlas!Desk602'],
  ]) {
    const context = (contexts[role] = await browser.newContext());
    await context.addInitScript(() => {
      window.__xss = 0;
    });
    const response = await context.request.post(`${baseURL}/api/auth/login`, {
      headers: { Origin: baseURL },
      data: { email, password },
    });
    expect(response.status()).toBe(200);
    const page = (pages[role] = await context.newPage());
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('dialog', async (dialog) => {
      errors.push('Unexpected script dialog');
      await dialog.dismiss();
    });
  }
  const send = async (role, method, path, body, status = 200) => {
    const response = await contexts[role].request[method](`${baseURL}/api${path}`, {
      headers: { Origin: baseURL },
      data: body,
    });
    expect(response.status(), `${method} ${path}: ${await response.text()}`).toBe(status);
    return response.json();
  };
  try {
    for (const [id, title] of [
      [listing, script],
      [secondListing, image],
    ])
      await send('host', 'patch', `/listings/${id}`, { title, description: both });
    await send('guest', 'patch', '/users/me', { bio: both });
    const trip = await send('guest', 'get', `/bookings/${booking}`);
    await send(
      'guest',
      'post',
      `/conversations/${trip.conversationId}/messages`,
      { body: both },
      201,
    );
    const guestReview = await send(
      'guest',
      'post',
      `/bookings/${booking}/reviews`,
      {
        ratings: Object.fromEntries(
          [
            'overall',
            'cleanliness',
            'accuracy',
            'checkIn',
            'communication',
            'location',
            'value',
          ].map((key) => [key, 5]),
        ),
        comment: both,
      },
      201,
    );
    await send(
      'host',
      'post',
      `/bookings/${booking}/reviews`,
      { ratings: { overall: 5 }, comment: both },
      201,
    );
    await send('host', 'post', `/reviews/${guestReview._id}/response`, { text: both }, 201);
    const report = await send(
      'guest',
      'post',
      '/reports',
      { targetType: 'listing', targetId: listing, reason: 'other', details: both },
      201,
    );
    const inspect = async (role, path, text = both) => {
      const page = pages[role];
      await page.goto(baseURL + path);
      await settleAuditPage(page);
      await expect(page.locator('body')).toContainText(text);
      expect(await page.evaluate(() => window.__xss)).toBe(0);
      expect(
        await page
          .locator('script:not([src])')
          .evaluateAll((nodes) => nodes.some((node) => node.textContent.includes('window.__xss'))),
      ).toBe(false);
      await expect(page.locator('[onerror], [onmouseover]')).toHaveCount(0);
    };
    for (const [id, title] of [
      [listing, script],
      [secondListing, image],
    ]) {
      await inspect('guest', `/rooms/${id}`);
      await expect(pages.guest.getByRole('heading', { level: 1 })).toHaveText(title);
      await pages.host.goto(`${baseURL}/hosting/listings/${id}/edit/basics`);
      await expect(pages.host.getByLabel('Title', { exact: true })).toHaveValue(title);
      await expect(pages.host.getByLabel('Description', { exact: true })).toHaveValue(both);
      expect(await pages.host.evaluate(() => window.__xss)).toBe(0);
    }
    await inspect('host', '/hosting/listings', image);
    await inspect('guest', `/inbox/${trip.conversationId}`);
    await inspect('host', `/hosting/inbox/${trip.conversationId}`);
    await inspect('host', '/users/000000000000000000000001');
    await inspect('guest', `/trips/${booking}/review`);
    await inspect('host', '/hosting/reviews');
    await inspect('admin', `/admin/reports/${report._id}`);
    await inspect('host', '/notifications');
    const mail = (
      await (await contexts.guest.request.get(`${baseURL}/api/dev/mail?limit=50`)).json()
    ).data.find((row) => row.text.includes(both));
    expect(mail, 'A real notification email carries the stored message').toBeTruthy();
    await pages.guest.goto(`${baseURL}/dev/mail`);
    await pages.guest.getByRole('button').filter({ hasText: mail.subject }).first().click();
    const iframe = pages.guest.locator('iframe[title="Email preview"]');
    await expect(iframe).toHaveAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
    await expect(pages.guest.frameLocator('iframe').locator('body')).toContainText(both);
    await expect(pages.guest.frameLocator('iframe').locator('script, [onerror]')).toHaveCount(0);
    expect(await pages.guest.evaluate(() => window.__xss)).toBe(0);
    expect(errors).toEqual([]);
  } finally {
    for (const context of Object.values(contexts)) await context.close();
  }
});

test('security regression: dev-mailbox sandbox blocks execution and parent access even for adversarial HTML', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__xss = 0;
  });
  await page.route('**/api/dev/mail?**', (route) =>
    route.fulfill({
      json: {
        data: [
          {
            _id: 'sandbox-fixture',
            to: 'sandbox@example.test',
            subject: both,
            text: both,
            createdAt: '2026-01-01T00:00:00Z',
            html: '<!doctype html><p>Sandbox fixture</p><script>window.__xss=1;parent.__xss=1</script><img src=x onerror="window.__xss=1;parent.__xss=1">',
          },
        ],
        page: 1,
        limit: 20,
        total: 1,
      },
    }),
  );
  await page.goto('/dev/mail');
  await page.getByRole('button').filter({ hasText: both }).click();
  const iframe = page.locator('iframe');
  const sandbox = await iframe.getAttribute('sandbox');
  expect(sandbox).not.toContain('allow-scripts');
  expect(sandbox).not.toContain('allow-same-origin');
  await expect(iframe).toHaveAttribute('referrerpolicy', 'no-referrer');
  await expect(page.frameLocator('iframe').locator('p')).toHaveText('Sandbox fixture');
  const frame = await iframe.contentFrame();
  expect(await frame.locator('body').evaluate(() => window.__xss)).toBe(0);
  expect(await page.evaluate(() => window.__xss)).toBe(0);
  expect(
    await frame.locator('body').evaluate(() => {
      try {
        return Boolean(parent.document);
      } catch {
        return false;
      }
    }),
  ).toBe(false);
});

test('security regression: source audit forbids unreviewed HTML sinks and fixes the mailbox sandbox policy', async () => {
  const root = new URL('../frontend/src/', import.meta.url);
  const files = await readdir(root, { recursive: true, withFileTypes: true });
  const sinks = [];
  for (const file of files.filter((file) => file.isFile() && /\.(jsx|js)$/.test(file.name))) {
    const source = await readFile(`${file.parentPath}/${file.name}`, 'utf8');
    if (/dangerouslySetInnerHTML|\.innerHTML\s*=|insertAdjacentHTML|document\.write\(/.test(source))
      sinks.push(file.name);
    if (/srcDoc=/.test(source)) expect(file.name).toBe('MailPage.jsx');
  }
  expect(sinks).toEqual([]);
});

test('a Bearer-authenticated biography containing markup is displayed as literal text', async ({
  page,
  request,
}) => {
  const login = await request.post('/api/auth/login', {
    data: { email: 'guest@ebdbnb.test', password: 'Nile!Stay602' },
  });
  expect(login.status()).toBe(200);
  const { token, user } = await login.json();
  const bio = 'I enjoy <b>quiet stays</b> & local food.';
  const written = await request.patch('/api/users/me', {
    headers: { Authorization: `Bearer ${token}`, Cookie: '' },
    data: { bio },
  });
  expect(written.status()).toBe(200);
  await page.goto(`/users/${user._id}`);
  const rendered = page.getByText(bio, { exact: true });
  await expect(rendered).toBeVisible();
  expect(await rendered.locator('b').count()).toBe(0);
});
