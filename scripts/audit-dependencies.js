import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const exec = promisify(execFile);
const exceptions = new Set([
  'https://github.com/advisories/GHSA-qxc2-j82w-r537',
  'https://github.com/advisories/GHSA-8cw4-87c7-c6xx',
  'https://github.com/advisories/GHSA-g3hv-75wg-m249',
]);
async function audit(production) {
  let output;
  // npm 11 exports run-script's command-scoped allowance to children, but audit
  // rejects that option. This read-only subprocess explicitly disables scripts.
  const env = { ...process.env, npm_config_ignore_scripts: 'true' };
  delete env.npm_config_allow_scripts;
  try {
    output = (
      await exec('npm', ['audit', ...(production ? ['--omit=dev'] : []), '--json'], {
        maxBuffer: 4 * 1024 * 1024,
        env,
      })
    ).stdout;
  } catch (error) {
    if (error.code !== 1 || !error.stdout) throw error;
    output = error.stdout;
  }
  const result = JSON.parse(output);
  assert(result.vulnerabilities && result.metadata, 'Audit did not return a vulnerability report');
  await mkdir('docs/qa', { recursive: true });
  await writeFile(
    `docs/qa/npm-audit-${production ? 'production' : 'after'}.json`,
    JSON.stringify(result, null, 2) + '\n',
  );
  if (production)
    assert.equal(result.metadata.vulnerabilities.total, 0, 'Production advisories require review');
  else
    for (const [name, finding] of Object.entries(result.vulnerabilities)) {
      assert.notEqual(finding.severity, 'critical', `${name}: critical advisory`);
      for (const advisory of finding.via)
        if (typeof advisory !== 'string')
          assert(exceptions.has(advisory.url), `${name}: unreviewed advisory ${advisory.url}`);
    }
  return result.metadata.vulnerabilities;
}
const full = await audit(false);
const production = await audit(true);
console.log(
  `Dependency audit PASS: production ${production.total}; development ${full.total} affected packages map only to the three documented advisory exceptions. New advisory URLs fail this gate.`,
);
