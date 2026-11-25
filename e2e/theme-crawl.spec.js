import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { format, resolveConfig } from 'prettier';
import { auditIdentity, auditRoles, auditRoutes, settleAuditPage } from './ui-routes.js';

function viewingRole(path) {
  if (path.startsWith('/admin')) return 'admin';
  if (path.startsWith('/hosting')) return 'host';
  if (path === '/verify-required') return 'unverified';
  if (/^\/(?:account|trips|wishlists|book|notifications|inbox)(?:\/|$)/.test(path)) return 'guest';
  return 'visitor';
}

for (const role of auditRoles) {
  test('accessible light and dark routes as ' + role, async ({ page, context, baseURL }) => {
    test.setTimeout(600000);
    await auditIdentity(context, role, baseURL, { createDraft: false });
    const routes = auditRoutes().filter(([, path]) => viewingRole(path.split('?')[0]) === role);
    const results = [];
    await mkdir('docs/qa/themes', { recursive: true });
    for (const [name, path] of routes) {
      await page.goto(path);
      await settleAuditPage(page);
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        for (const theme of ['light', 'dark']) {
          await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
          await page.evaluate(
            () =>
              new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
          );
          const { violations } = await new AxeBuilder({ page }).analyze();
          results.push({
            name,
            path,
            role,
            width,
            theme,
            violations: violations.map(({ id, nodes }) => ({
              id,
              targets: nodes.map(({ target, failureSummary }) => ({
                target,
                detail: failureSummary,
              })),
            })),
          });
        }
      }
    }
    const file = 'docs/qa/themes/' + role + '.json';
    await writeFile(
      file,
      await format(JSON.stringify(results), { ...(await resolveConfig(file)), filepath: file }),
    );
    const failures = results.filter((result) => result.violations.length);
    expect(
      failures.map(({ name, width, theme, violations }) => ({
        name,
        width,
        theme,
        rules: violations.map((v) => v.id),
      })),
    ).toEqual([]);
  });
}
