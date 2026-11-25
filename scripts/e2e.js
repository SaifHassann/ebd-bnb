import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, basename, join } from 'node:path';

// Independent spec files must not share rate-limit windows or mutated demo accounts.
// Each Playwright invocation boots and tears down its own webServer replica set.
const args = process.argv.slice(2);
const selected = args.filter((arg) => arg.endsWith('.spec.js'));
const options = args.filter((arg) => !arg.endsWith('.spec.js'));
const specs = selected.length
  ? selected
  : (await readdir('e2e'))
      .filter((file) => file.endsWith('.spec.js'))
      .sort()
      .map((file) => `e2e/${file}`);
const reports = resolve('.cache', `e2e-${Date.now()}`);
await mkdir(reports, { recursive: true });
const cli = resolve('node_modules/@playwright/test/cli.js');
function run(parameters, env = {}) {
  return new Promise((resolveCode, reject) => {
    const child = spawn(process.execPath, [cli, ...parameters], {
      stdio: 'inherit',
      env: { ...process.env, ...env },
    });
    child.once('error', reject);
    child.once('close', (code) => resolveCode(code ?? 1));
  });
}
let failed = false;
for (const spec of specs) {
  const name = basename(spec, '.spec.js');
  const temporary = await mkdtemp(join(tmpdir(), 'ebd-e2e-'));
  try {
    const code = await run(
      ['test', spec, ...options, '--reporter=list,blob', `--output=test-results/${name}`],
      {
        TMPDIR: temporary,
        TMP: temporary,
        TEMP: temporary,
        PLAYWRIGHT_BLOB_OUTPUT_FILE: resolve(reports, `${name}.zip`),
        EBD_TEST_DATASET: name === 'route-audit-empty' ? 'identity-only' : 'seeded',
      },
    );
    failed ||= code !== 0;
  } finally {
    // MongoDB and Chromium can leave files behind when a web server fails during startup.
    await rm(temporary, { recursive: true, force: true, maxRetries: 3 });
  }
}
const merged = await run(['merge-reports', '--reporter=html', reports], {
  PLAYWRIGHT_HTML_OPEN: 'never',
});
process.exitCode = failed || merged !== 0 ? 1 : 0;
