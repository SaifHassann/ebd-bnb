import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { uiSpacingViolations } from './ui-spacing.js';
async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const groups = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory() ? files(join(directory, entry.name)) : [join(directory, entry.name)],
    ),
  );
  return groups.flat();
}
let count = 0;
for (const file of (await files('frontend/src')).filter(
  (file) => /\.(css|jsx|js)$/.test(file) && !file.includes('.test.'),
)) {
  for (const issue of uiSpacingViolations(await readFile(file, 'utf8'))) {
    console.error(`${file}: ${issue}`);
    count++;
  }
}
if (count) process.exitCode = 1;
else console.log('UI spacing contract passed.');
