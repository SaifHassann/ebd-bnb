import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { auditRoles, auditRoutes } from '../e2e/ui-routes.js';
const folder = new URL('../docs/qa/', import.meta.url);
const rows = [];
for (const dataset of ['seeded', 'identity-only'])
  for (const role of auditRoles)
    rows.push(
      ...JSON.parse(await readFile(new URL(`routes/${dataset}-${role}.json`, folder), 'utf8')),
    );
assert.equal(rows.length, auditRoutes().length * 5 * 2 * 2);
const key = (r) => [r.name, r.role, r.dataset, r.width].join('|');
assert.equal(new Set(rows.map(key)).size, rows.length);
for (const row of rows) {
  for (const property of ['unexpectedResponses', 'consoleErrors', 'pageErrors', 'failedRequests'])
    assert.deepEqual(row[property], [], `${key(row)}: ${property}`);
  assert.deepEqual(row.controls.problems, [], key(row));
  assert.equal(row.metrics.containers, 1);
  assert.equal(row.metrics.h1.length, 1);
  assert(row.metrics.scrollWidth <= row.width);
  assert.deepEqual(row.metrics.smallTargets, []);
}
const columns = ['seeded', 'identity-only'].flatMap((dataset) =>
  [375, 1280].flatMap((width) => auditRoles.map((role) => ({ dataset, width, role }))),
);
const text =
  '# Route audit\n\nAll ' +
  auditRoutes().length +
  ' built route/view cases × visitor, unverified, guest, host and admin × seeded/identity-only databases × 375/1280 px. **' +
  rows.length.toLocaleString('en-US') +
  ' / ' +
  rows.length.toLocaleString('en-US') +
  ' passed.** Each cell checks settled heading/title/layout, 44 px targets, control wiring, console/runtime failures and network responses. Existing end-to-end journeys exercise destructive and stateful controls; this crawl additionally detects dead links and buttons without handlers or forms. Native map controls are covered by the search/calendar journeys. Disabled controls retain their intentional state.\n\nExpected visitor 401, foreign-record 403 and identity-only missing-record 404 responses are recorded by exact URL and status, separately from unexpected errors. Chromium resource diagnostics for those exact expected denials are classified with them; application console/runtime errors and unexpected network failures are zero. Raw per-route evidence is in `routes/*.json`. Identity-only setup retains users and authentication artifacts, with no listings/bookings/messages/reviews/reports; automatically created new-listing drafts are removed immediately after that route is audited.\n\n| Route/view | ' +
  columns.map((c) => `${c.dataset === 'seeded' ? 'S' : 'E'} ${c.width} ${c.role}`).join(' | ') +
  ' |\n|---|' +
  columns.map(() => '---').join('|') +
  '|\n' +
  auditRoutes()
    .map(
      ([name, path]) =>
        `| ${name} (${path.replaceAll('|', '%7C')}) | ${columns
          .map((c) => {
            assert(
              rows.some(
                (r) =>
                  r.name === name &&
                  r.role === c.role &&
                  r.dataset === c.dataset &&
                  r.width === c.width,
              ),
            );
            return '✅';
          })
          .join(' | ')} |`,
    )
    .join('\n') +
  '\n';
await writeFile(new URL('route-audit.md', folder), text);
console.log(`Route audit PASS: ${rows.length} unique cells.`);
