import { chromium } from '@playwright/test';
import { createServer } from 'node:net';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { startLocalServer } from './local-server.js';
import { smoke } from './smoke.js';
import { settleAuditPage, inspectAuditPage } from '../e2e/ui-routes.js';
const directory = fileURLToPath(new URL('../docs/screenshots/phase7/', import.meta.url));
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
const manifest = [],
  errors = [];
try {
  await smoke(server.url);
  browser = await chromium.launch();
  for (const role of ['guest', 'host']) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 960 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(server.url + '/login');
    await page
      .getByLabel('Email', { exact: true })
      .fill(role === 'guest' ? 'guest@ebdbnb.test' : 'host@ebdbnb.test');
    await page
      .getByLabel('Password', { exact: true })
      .fill(role === 'guest' ? 'Nile!Stay602' : 'Cedar!Home602');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.waitForURL(server.url + (role === 'guest' ? '/' : '/hosting/listings'));
    const conversations = (
      await (await page.request.get(server.url + '/api/conversations?limit=50')).json()
    ).data;
    const selected = conversations.find((c) => c.listing.title === 'Nile View Apartment');
    const routes =
      role === 'guest'
        ? [
            ['inbox-guest', '/inbox/' + selected._id],
            ['notification-dropdown', '/notifications'],
            ['notification-preferences', '/account/notifications'],
          ]
        : [
            ['inbox-host', '/hosting/inbox/' + selected._id],
            ['quick-replies', '/hosting/quick-replies'],
            ['scheduled-messages', '/hosting/scheduled-messages'],
          ];
    for (const [name, path] of routes) {
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 960 });
        await page.goto(server.url + path);
        await settleAuditPage(page);
        if (name === 'notification-dropdown') {
          await page.getByRole('button', { name: /^Notifications/ }).click();
          await page.locator('.notification-list li').first().waitFor();
        }
        const measurements = await inspectAuditPage(page);
        if (
          measurements.scrollWidth > width ||
          measurements.h1.length !== 1 ||
          measurements.containers !== 1 ||
          measurements.smallTargets.length
        )
          throw new Error(`${name} ${width}: ${JSON.stringify(measurements)}`);
        if (width === 375 && name !== 'notification-dropdown') {
          const height = await page.evaluate(() => document.documentElement.scrollHeight);
          await page.setViewportSize({ width, height });
          await settleAuditPage(page);
        }
        const file = `${name}-${width}.png`;
        await page.screenshot({
          path: directory + file,
          fullPage: name !== 'notification-dropdown',
        });
        manifest.push({
          name,
          role,
          path,
          width,
          captureHeight: page.viewportSize().height,
          file,
          measurements,
        });
        console.log(`Captured ${file}`);
        if (name === 'notification-dropdown')
          await page.getByRole('dialog').getByRole('button', { name: 'Close dialog' }).click();
      }
    }
    await context.close();
  }
  if (errors.length) throw new Error(errors.join('\n'));
  await writeFile(
    directory + 'manifest.json',
    await format(
      JSON.stringify({
        environment: 'production-local, zero third-party keys',
        captures: manifest,
        pageErrors: errors,
      }),
      { ...(await resolveConfig('package.json')), parser: 'json' },
    ),
  );
} finally {
  await browser?.close();
  await server.stop();
}
