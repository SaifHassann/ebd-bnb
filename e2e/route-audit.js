import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import {
  expectedAuditDenial as expectedDenial,
  expectedConsoleDiagnostic,
} from './audit-events.js';
import {
  auditRoles,
  auditRoutes,
  auditIdentity,
  settleAuditPage,
  inspectAuditPage,
} from './ui-routes.js';

async function controlsOnPage(page) {
  return page.evaluate(() => {
    const visible = (el) =>
      el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    const controls = [
      ...document.querySelectorAll(
        'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button]',
      ),
    ].filter(visible);
    const problems = [];
    const links = [];
    for (const el of controls) {
      const label =
        el.getAttribute('aria-label') || el.textContent.trim().slice(0, 90) || el.id || el.type;
      if (el.tagName === 'A') {
        const href = el.getAttribute('href');
        const mapControl = Boolean(el.closest('.leaflet-control'));
        if ((!href || href === '#' || /^javascript:/i.test(href)) && !mapControl)
          problems.push({ label, problem: 'Dead link' });
        else {
          if (href.startsWith('#') && href.length > 1 && !document.getElementById(href.slice(1)))
            problems.push({ label, problem: 'Missing anchor target' });
          links.push(href);
        }
      }
      if (el.tagName === 'BUTTON' && !el.disabled) {
        const props = el[Object.keys(el).find((key) => key.startsWith('__reactProps$'))] ?? {};
        const handler = Object.entries(props).some(
          ([key, value]) => /^on[A-Z]/.test(key) && typeof value === 'function',
        );
        if (!handler && !(el.type === 'submit' && el.form) && !el.closest('.leaflet-control'))
          problems.push({ label, problem: 'Button has no handler or form' });
      }
    }
    return {
      count: controls.length,
      disabled: controls.filter((el) => el.disabled).length,
      links,
      problems,
    };
  });
}

export function routeAuditSuite(dataset) {
  for (const role of auditRoles)
    test(`Route audit: ${dataset}, ${role}, every view at 375 and 1280 px`, async ({
      context,
      page,
      baseURL,
    }) => {
      test.setTimeout(450000);
      expect(process.env.EBD_TEST_DATASET ?? 'seeded').toBe(dataset);
      const draft = await auditIdentity(context, role, baseURL, {
        createDraft: dataset === 'seeded',
      });
      if (dataset === 'identity-only') {
        expect((await (await context.request.get(`${baseURL}/api/listings`)).json()).total).toBe(0);
        if (role !== 'visitor') {
          for (const path of ['/bookings', '/conversations', '/wishlists', '/notifications'])
            expect(
              (await (await context.request.get(`${baseURL}/api${path}`)).json()).total,
              `Empty ${path}`,
            ).toBe(0);
        }
      }
      const records = [];
      const observedDenials = new Map();
      const routeShape = (path) => new URL(path, baseURL).pathname.replace(/[a-f\d]{24}/g, ':id');
      const destinations = new Set(auditRoutes(draft).map(([, path]) => routeShape(path)));
      let consoleErrors = [],
        pageErrors = [],
        badResponses = [],
        failedRequests = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error')
          consoleErrors.push({ text: message.text(), url: message.location().url });
      });
      page.on('response', (response) => {
        if (response.status() >= 400) {
          const row = { url: response.url(), status: response.status() };
          badResponses.push(row);
          const reason = expectedDenial(row, dataset, role);
          if (reason) observedDenials.set(`${row.url}|${row.status}`, { ...row, reason });
        }
      });
      page.on('requestfailed', (req) => {
        if (!req.failure()?.errorText.includes('ERR_ABORTED'))
          failedRequests.push({ url: req.url(), error: req.failure()?.errorText });
      });
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        for (const [name, path] of auditRoutes(draft))
          await test.step(`${width}: ${name}`, async () => {
            consoleErrors = [];
            pageErrors = [];
            badResponses = [];
            failedRequests = [];
            if (page.url() === 'about:blank') await page.goto(baseURL + path);
            else
              await page.evaluate(async (destination) => {
                // The data router's promise waits for lazy route modules and redirects.
                // In-app navigation preserves auth instead of reloading/refreshing 150 times.
                const { router } = await import('/src/router.jsx');
                await router.navigate(destination);
              }, path);
            await settleAuditPage(page);
            const metrics = await inspectAuditPage(page);
            const controls = await controlsOnPage(page);
            for (const href of controls.links) {
              const url = new URL(href, page.url());
              if (
                url.origin === baseURL &&
                !href.startsWith('#') &&
                !url.pathname.startsWith('/api/')
              )
                if (!destinations.has(routeShape(url.href)))
                  controls.problems.push({ label: href, problem: 'Unknown internal destination' });
            }
            const expectedResponses = badResponses.flatMap((r) => {
              const reason = expectedDenial(r, dataset, role);
              return reason ? [{ ...r, reason }] : [];
            });
            const unexpectedResponses = badResponses.filter(
              (r) => !expectedDenial(r, dataset, role),
            );
            // Console diagnostics can arrive after the next navigation. Match the exact
            // observed URL/status across this identity, never just a status or message substring.
            const expectedConsole = consoleErrors.flatMap((error) => {
              const denial = expectedConsoleDiagnostic(error, observedDenials);
              return denial ? [{ ...error, denial }] : [];
            });
            const unexpectedConsole = consoleErrors.filter(
              (error) => !expectedConsoleDiagnostic(error, observedDenials),
            );
            const row = {
              dataset,
              role,
              width,
              name,
              requested: path,
              resolved: new URL(page.url()).pathname,
              metrics,
              controls,
              expectedResponses,
              expectedConsole,
              unexpectedResponses,
              consoleErrors: unexpectedConsole,
              pageErrors: [...pageErrors],
              failedRequests: [...failedRequests],
            };
            records.push(row);
            expect.soft(metrics.containers, `${name}: PageContainer`).toBe(1);
            expect.soft(metrics.h1, `${name}: one heading`).toHaveLength(1);
            expect.soft(metrics.title, `${name}: title`).toMatch(/.+ \| ebd bn'b$/);
            expect.soft(metrics.scrollWidth, `${name}: overflow`).toBeLessThanOrEqual(width);
            expect.soft(metrics.smallTargets, `${name}: targets`).toEqual([]);
            expect.soft(controls.problems, `${name}: controls`).toEqual([]);
            expect.soft(unexpectedResponses, `${name}: unexpected HTTP errors`).toEqual([]);
            expect.soft(unexpectedConsole, `${name}: console errors`).toEqual([]);
            expect.soft(pageErrors, `${name}: JavaScript errors`).toEqual([]);
            expect.soft(failedRequests, `${name}: failed network requests`).toEqual([]);
            if (
              dataset === 'identity-only' &&
              name === 'new-listing' &&
              ['guest', 'host', 'admin'].includes(role)
            ) {
              const created = new URL(page.url()).pathname.match(
                /\/listings\/([a-f\d]{24})\/edit\//,
              )?.[1];
              expect(created).toBeTruthy();
              expect(
                (
                  await context.request.delete(`${baseURL}/api/listings/${created}`, {
                    headers: { Origin: baseURL },
                    data: {},
                  })
                ).status(),
              ).toBe(204);
            }
          });
      }
      expect(records).toHaveLength(auditRoutes(draft).length * 2);
      const folder = new URL('../docs/qa/routes/', import.meta.url);
      await mkdir(folder, { recursive: true });
      await writeFile(
        new URL(`${dataset}-${role}.json`, folder),
        JSON.stringify(records, null, 2) + '\n',
      );
    });
}
