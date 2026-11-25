import { chromium } from '@playwright/test';
import { createServer } from 'node:net';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { generate } from 'otplib';
import { format, resolveConfig } from 'prettier';
import { startLocalServer } from './local-server.js';
import { smoke } from './smoke.js';
import { settleAuditPage, inspectAuditPage } from '../e2e/ui-routes.js';
import { mockGoogleButton } from '../e2e/fixtures/google.js';
const directory = fileURLToPath(new URL('../docs/screenshots/phase9/', import.meta.url));
await mkdir(directory, { recursive: true });
const probe = createServer();
await new Promise((resolve, reject) => {
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', resolve);
});
const port = probe.address().port;
await new Promise((resolve, reject) => probe.close((error) => (error ? reject(error) : resolve())));
const server = await startLocalServer({ production: true, port });
let browser;
const captures = [],
  errors = [];
try {
  await smoke(server.url);
  browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: server.url,
    viewport: { width: 1280, height: 960 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await mockGoogleButton(page);
  async function capture(name, section) {
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 960 });
      await settleAuditPage(page);
      const measurements = await inspectAuditPage(page);
      if (
        measurements.scrollWidth > width ||
        measurements.h1.length !== 1 ||
        measurements.containers !== 1 ||
        measurements.smallTargets.length
      )
        throw new Error(`${name}: ${JSON.stringify(measurements)}`);
      const file = `${name}-${width}.png`;
      if (width === 375) {
        // Capture tall cards without the fixed mobile navigation covering their controls.
        await page.setViewportSize({
          width,
          height: await page.evaluate(() => document.documentElement.scrollHeight),
        });
        await settleAuditPage(page);
      }
      // Preserve the layout while keeping each one-use credential out of the published images.
      const mask = [
        page.getByAltText('Authenticator setup QR code'),
        page.getByTestId('totp-secret'),
        page.locator('.backup-codes code'),
      ];
      if (section)
        await page
          .getByRole('heading', { name: section, exact: true })
          .locator('xpath=ancestor::section[1]')
          .screenshot({ path: directory + file, mask, maskColor: '#475569' });
      else
        await page.screenshot({
          path: directory + file,
          fullPage: true,
          mask,
          maskColor: '#475569',
        });
      captures.push({
        name,
        path: new URL(page.url()).pathname,
        width,
        file,
        scope: section || 'full page',
        measurements,
      });
      console.log(`Captured ${file}`);
    }
  }
  async function login(target) {
    await target.goto('/login?redirect=%2Faccount%2Flogin-security');
    await target.getByLabel('Email', { exact: true }).fill('guest@ebdbnb.test');
    await target.getByLabel('Password', { exact: true }).fill('Nile!Stay602');
    await target.getByRole('button', { name: 'Log in', exact: true }).click();
  }
  await page.goto('/login');
  await page.getByRole('button', { name: 'Continue with Google', exact: true }).waitFor();
  await capture('login-google');
  await login(page);
  await page.getByRole('button', { name: 'Set up authenticator', exact: true }).click();
  await page.getByAltText('Authenticator setup QR code').waitFor();
  const secret = await page.getByTestId('totp-secret').textContent();
  await capture('two-factor-setup', 'Two-factor authentication');
  await page.getByLabel('Authenticator code', { exact: true }).fill(await generate({ secret }));
  await page.getByRole('button', { name: 'Enable two-factor authentication', exact: true }).click();
  await page.getByRole('heading', { name: 'Save your backup codes', exact: true }).waitFor();
  await capture('backup-codes', 'Two-factor authentication');
  await page.getByRole('button', { name: 'I’ve saved my codes', exact: true }).click();
  await page.getByRole('button', { name: 'Sign out of this device', exact: true }).click();
  await login(page);
  await page.waitForURL('**/login/2fa');
  await capture('two-factor-challenge');
  await page
    .getByLabel('Authenticator or backup code', { exact: true })
    .fill(await generate({ secret }));
  await page.getByRole('button', { name: 'Verify and log in', exact: true }).click();
  await page.waitForURL('**/account/login-security');
  const other = await browser.newContext({
    baseURL: server.url,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1',
  });
  const second = await other.newPage();
  await login(second);
  await second
    .getByLabel('Authenticator or backup code', { exact: true })
    .fill(await generate({ secret }));
  await second.getByRole('button', { name: 'Verify and log in', exact: true }).click();
  await second.waitForURL('**/account/login-security');
  await page.reload();
  await page.getByText('This device', { exact: true }).waitFor();
  await capture('sessions', 'Active sessions & devices');
  await other.close();
  await context.close();
  if (errors.length) throw new Error(errors.join('\n'));
  await writeFile(
    directory + 'manifest.json',
    await format(
      JSON.stringify({
        environment:
          'production-local, isolated disposable database; real security APIs; Google SDK/button and public config locally mocked, no Google requests; QR, setup secret and one-use backup codes are masked in the saved images',
        captures,
        pageErrors: errors,
      }),
      { ...(await resolveConfig('package.json')), parser: 'json' },
    ),
  );
} finally {
  await browser?.close();
  await server.stop();
}
