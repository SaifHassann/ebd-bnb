import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { resolve, relative } from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
async function fingerprint() {
  const hash = createHash('sha256');
  const paths = [];
  for (const folder of [
    'backend/config',
    'backend/controllers',
    'backend/jobs',
    'backend/middleware',
    'backend/models',
    'backend/providers',
    'backend/routes',
    'backend/services',
    'backend/sockets',
    'backend/utils',
    'backend/test',
    'backend/seed',
    'frontend/src',
    'shared/src',
    'e2e',
    'scripts',
    'postman',
  ]) {
    for (const file of await readdir(folder, { recursive: true, withFileTypes: true }))
      if (file.isFile()) paths.push(relative(root, resolve(file.parentPath, file.name)));
  }
  paths.push(
    'package.json',
    'package-lock.json',
    'backend/app.js',
    'backend/db.js',
    'backend/server.js',
    'backend/package.json',
    'frontend/package.json',
    'frontend/index.html',
    '.github/workflows/ci.yml',
    '.nvmrc',
    'backend/.env.example',
    'render.yaml',
    'shared/package.json',
    'backend/vitest.config.js',
    'frontend/vite.config.js',
    'playwright.config.js',
  );
  for (const path of paths.sort()) hash.update(path + '\0').update(await readFile(path));
  return hash.digest('hex');
}
const source = await fingerprint();
const folder = resolve('.cache/phase10/stability');
await mkdir(folder, { recursive: true });
const report = {
  sourceSha256: source,
  requiredConsecutivePasses: 3,
  completedConsecutivePasses: 0,
  runs: [],
};
const save = () => writeFile('docs/qa/stability.json', JSON.stringify(report, null, 2) + '\n');
await mkdir('docs/qa', { recursive: true });
await save();
for (let run = 1; run <= 3; run++) {
  const record = { run, startedAt: new Date().toISOString(), commands: [], passed: false };
  report.runs.push(record);
  for (const script of ['test', 'test:postman', 'test:e2e', 'check:course']) {
    assert.equal(
      await fingerprint(),
      source,
      'Source changed during the stability run; restart the three-run streak',
    );
    const log = resolve(folder, `run-${run}-${script.replaceAll(':', '-')}.log`);
    const output = createWriteStream(log);
    const startedAt = new Date().toISOString();
    console.log(`Stability ${run}/3: npm run ${script}; log ${relative(root, log)}`);
    const child = spawn('npm', ['run', script], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });
    child.stdout.pipe(output, { end: false });
    child.stderr.pipe(output, { end: false });
    // Wait for stdio to drain as well as process exit before closing the evidence log.
    const [exitCode, signal] = await once(child, 'close');
    output.end();
    await once(output, 'finish');
    record.commands.push({
      script,
      startedAt,
      finishedAt: new Date().toISOString(),
      exitCode,
      signal,
      log: relative(root, log),
    });
    await save();
    assert.equal(
      exitCode,
      0,
      `Run ${run}, ${script} failed; no retry or partial streak is counted. Inspect ${log}`,
    );
  }
  assert.equal(await fingerprint(), source, 'Source changed during the stability run');
  record.passed = true;
  record.finishedAt = new Date().toISOString();
  report.completedConsecutivePasses = run;
  await save();
  console.log(`Stability run ${run}/3 PASS`);
}
console.log(
  'Three consecutive complete unit/integration/client, Newman, E2E and fresh-clone course runs PASS on identical source.',
);
