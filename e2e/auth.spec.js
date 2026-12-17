import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function accountMenu(page) {
  await page.getByRole('button', { name: /Account menu/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}
async function login(page, email, password) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(email === 'host@ebdbnb.test' ? '/hosting' : '/');
  if (email === 'host@ebdbnb.test')
    await page
      .getByRole('navigation', { name: 'Hosting navigation', exact: true })
      .getByRole('link', { name: 'Listings', exact: true })
      .click();
}
async function openMail(page, email, subject) {
  await page.goto('/dev/mail');
  await page
    .getByRole('button')
    .filter({ hasText: subject })
    .filter({ hasText: email })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: subject, exact: true })).toBeVisible();
}
const password = 'Cedar!River602';
test('J1 signup → dev mailbox → verify → signed in with verified badge', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await accountMenu(page);
  await page.getByRole('link', { name: 'Sign up', exact: true }).click();
  await page.getByLabel('Full name').fill('Lina Traveler');
  await page.getByLabel('Email', { exact: true }).fill('j1-traveler@example.test');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await expect(page.getByLabel('Password strength: Good')).toBeVisible();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await page.getByRole('link', { name: 'Open development mailbox' }).click();
  await page
    .getByRole('button')
    .filter({ hasText: 'Verify your email' })
    .filter({ hasText: 'j1-traveler@example.test' })
    .click();
  await expect(page.locator('iframe')).toHaveAttribute(
    'sandbox',
    'allow-popups allow-popups-to-escape-sandbox',
  );
  await page.getByRole('link', { name: 'Open verification link' }).click();
  await page.getByRole('button', { name: 'Verify email', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'You’re verified and signed in' })).toBeVisible();
  await accountMenu(page);
  await expect(page.getByText('Email verified', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
  expect(errors).toEqual([]);
});
test('J8 password reset through mailbox invalidates an existing browser session', async ({
  page,
  browser,
}) => {
  // This journey drives two browser contexts and a password-reset email round trip on CI.
  test.setTimeout(90000);
  await login(page, 'guest@ebdbnb.test', 'Nile!Stay602');
  const other = await browser.newContext();
  const resetPage = await other.newPage();
  try {
    await resetPage.goto('/login');
    await resetPage.getByRole('link', { name: 'Forgot password?' }).click();
    // The destination is a lazy route. Wait for its form before filling the shared Email label.
    await expect(resetPage.getByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
    await resetPage.getByLabel('Email', { exact: true }).fill('guest@ebdbnb.test');
    const resetResponse = resetPage.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/auth/password-reset' &&
        response.request().method() === 'POST',
    );
    await resetPage.getByRole('button', { name: 'Send reset link' }).click();
    const response = await resetResponse;
    expect(response.status()).toBe(200);
    await expect(
      resetPage.getByText('If an account exists, check your inbox for a password reset link'),
    ).toBeVisible({ timeout: 10000 });
    await openMail(resetPage, 'guest@ebdbnb.test', 'Reset your password');
    await resetPage.getByRole('link', { name: 'Open password reset link' }).click();
    await resetPage.getByLabel('New password').fill('New!Sunrise602');
    await resetPage.getByRole('button', { name: 'Reset password', exact: true }).click();
    await expect(
      resetPage.getByText('Password reset. Sign in with your new password.'),
    ).toBeVisible();
    await page.goto('/hosting/listings');
    await expect(page).toHaveURL(/\/login\?redirect=/);
    await page.getByLabel('Email', { exact: true }).fill('guest@ebdbnb.test');
    await page.getByLabel('Password', { exact: true }).fill('New!Sunrise602');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'My listings', exact: true })).toBeVisible();
  } finally {
    await other.close();
  }
});
test('verified guest draft CRUD works through navigation, including empty, errors and mobile layout', async ({
  page,
}) => {
  const email = 'draft-e2e@example.test';
  const registered = await page.request.post('/api/auth/register', {
    headers: { Origin: 'http://127.0.0.1:5273' },
    data: { name: 'Draft Guest', email, password },
  });
  expect(registered.status()).toBe(201);
  const mailbox = await (await page.request.get('/api/dev/mail')).json();
  const token = mailbox.data
    .find((mail) => mail.to === email && mail.subject === 'Verify your email')
    .text.match(/token=([a-f0-9]{64})/)[1];
  expect(
    (
      await page.request.post('/api/auth/email-verification/confirmation', {
        headers: { Origin: 'http://127.0.0.1:5273' },
        data: { token },
      })
    ).status(),
  ).toBe(200);
  await page.goto('/');
  await accountMenu(page);
  await page.getByRole('link', { name: 'My listings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your first space starts here' })).toBeVisible();
  await page.getByRole('link', { name: 'Create a listing' }).click();
  await page.getByLabel('Property type', { exact: true }).selectOption('apartment');
  await page.getByLabel('Type of place').selectOption('entire');
  await page.getByRole('button', { name: 'Save and continue', exact: true }).click();
  await page.getByRole('button', { name: '6. Title and description', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('Courtyard retreat');
  await page
    .getByLabel('Description', { exact: true })
    .fill('A quiet courtyard with room to unwind.');
  await page.getByRole('button', { name: 'Save and continue', exact: true }).click();
  await page.getByLabel('Nightly price (USD)').fill('85.50');
  await page.getByRole('button', { name: 'Save and exit', exact: true }).click();
  const card = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Courtyard retreat' }) });
  await expect(card.getByText('$85.50 / night', { exact: true })).toBeVisible();
  await card.getByRole('link', { name: 'Edit listing' }).click();
  await page.getByRole('button', { name: '6. Title and description', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('Courtyard retreat updated');
  await page.getByLabel('Description', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Save and exit' }).click();
  await expect(page.getByRole('heading', { name: 'Courtyard retreat updated' })).toBeVisible();
  await expect(page.getByText('Add a description to tell guests about your space.')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Keep listing' }).click();
  await expect(page.getByRole('heading', { name: 'Courtyard retreat updated' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete listing', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your first space starts here' })).toBeVisible();
  let fail = true;
  await page.route('**/api/hosting/listings?*', (route) =>
    fail
      ? route.fulfill({
          status: 500,
          json: { error: 'Listings unavailable', code: 'INTERNAL_ERROR' },
        })
      : route.continue(),
  );
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Listings unavailable');
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Your first space starts here' })).toBeVisible();
});
test('unverified login has banner, resend countdown, verification guard and logout', async ({
  page,
  request,
}) => {
  await request.post('/api/auth/register', {
    headers: { Origin: 'http://127.0.0.1:5273' },
    data: { name: 'Pending Guest', email: 'pending-e2e@example.test', password },
  });
  await login(page, 'pending-e2e@example.test', password);
  await expect(page.getByRole('complementary', { name: 'Email verification' })).toBeVisible();
  await page.getByRole('button', { name: 'Resend email', exact: true }).click();
  await expect(page.getByRole('button', { name: /Resend in \d+s/ })).toBeDisabled();
  await accountMenu(page);
  await expect(page.getByRole('link', { name: 'My listings' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.goto('/hosting/listings');
  await expect(page).toHaveURL('/verify-required');
  await expect(page.getByRole('heading', { name: 'Verify your email to continue' })).toBeVisible();
  await accountMenu(page);
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/');
  await accountMenu(page);
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
});
test('signup/login/draft editor accessibility and bad-link states', async ({ page }) => {
  for (const route of ['/signup', '/login', '/verify-email', '/reset-password']) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((item) => ['serious', 'critical'].includes(item.impact))).toEqual([]);
  }
  await login(page, 'host@ebdbnb.test', 'Cedar!Home602');
  await page.goto('/hosting/listings/new');
  await expect(page.getByRole('button', { name: 'Save and continue' })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((item) => ['serious', 'critical'].includes(item.impact))).toEqual([]);
  await page.screenshot({ path: 'docs/screenshots/draft-editor-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'docs/screenshots/draft-editor-mobile.png', fullPage: true });
  await page.goto('/signup');
  await expect(page.getByRole('heading', { name: 'Make yourself at home' })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/signup-mobile.png', fullPage: true });
});
