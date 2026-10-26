import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
test('account hub edits the public profile, uploads an avatar, opens every working destination and sends a reset email', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('guest@ebdbnb.test');
  await page.getByLabel('Password', { exact: true }).fill('Nile!Stay602');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.setViewportSize({ width: 375, height: 900 });
  await page
    .getByRole('navigation', { name: 'Mobile navigation', exact: true })
    .getByRole('link', { name: 'Profile', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Account', exact: true })).toBeVisible();
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((item) => ['serious', 'critical'].includes(item.impact))).toEqual(
    [],
  );
  await page.getByRole('link', { name: 'Personal info', exact: true }).click();
  await page
    .getByLabel('Bio', { exact: true })
    .fill('I enjoy slow travel, local food and discovering quiet neighbourhoods.');
  await page.getByLabel('Languages', { exact: true }).fill('Arabic, English, German');
  await page.getByLabel('Home city', { exact: true }).fill('Berlin');
  await page.getByRole('button', { name: 'Save personal info', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Your personal info was saved.' }),
  ).toBeVisible();
  const buffer = await sharp({
    create: { width: 640, height: 480, channels: 3, background: '#235b55' },
  })
    .jpeg()
    .toBuffer();
  await page
    .getByLabel('Choose profile photo', { exact: true })
    .setInputFiles({ name: 'profile.jpg', mimeType: 'image/jpeg', buffer });
  await page.getByRole('button', { name: 'Upload photo', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Your profile photo was updated.' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'View your public profile', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nour Adel', exact: true })).toBeVisible();
  await expect(
    page.getByText('I enjoy slow travel, local food and discovering quiet neighbourhoods.', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText(/Arabic, English, German/)).toBeVisible();
  await expect(page.locator('main').getByText('guest@ebdbnb.test', { exact: true })).toHaveCount(0);
  await expect(page.locator('main img.user-avatar')).toBeVisible();
  await page.goto('/account');
  for (const [link, heading] of [
    ['Notifications', 'Notifications'],
    ['Payments & receipts', 'Payments & receipts'],
    ['Privacy', 'Privacy'],
  ]) {
    await page.getByRole('link', { name: link, exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await page.goto('/account');
  }
  await page.getByRole('link', { name: 'Login & security', exact: true }).click();
  await page.getByRole('button', { name: 'Send password reset email', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Check your inbox for the password-reset link.' }),
  ).toBeVisible();
  const mail = await page.request.get('/api/dev/mail');
  expect(JSON.stringify(await mail.json())).toContain('Reset your password');
  await page.getByRole('button', { name: 'Sign out of this device', exact: true }).click();
  await expect(page).toHaveURL('/login?redirect=%2Faccount%2Flogin-security');
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
});
