import { readFile, readdir, stat } from 'node:fs/promises';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
function headings(text) {
  const counts = new Map();
  return new Set(
    [...text.replace(/```[\s\S]*?```/g, '').matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, heading]) => {
      const slug = heading
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .replace(/ /g, '-');
      const count = counts.get(slug) ?? 0;
      counts.set(slug, count + 1);
      return count ? `${slug}-${count}` : slug;
    }),
  );
}

export async function checkDocs(projectRoot = root) {
  const entries = await readdir(resolve(projectRoot, 'docs'), {
    recursive: true,
    withFileTypes: true,
  });
  const files = [
    resolve(projectRoot, 'README.md'),
    ...entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
      .map((entry) => resolve(entry.parentPath, entry.name)),
  ];
  const errors = [];
  let links = 0;
  for (const file of files) {
    const markdown = (await readFile(file, 'utf8')).replace(/```[\s\S]*?```/g, '');
    for (const match of markdown.matchAll(
      /!?\[[^\]]*\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\)/g,
    )) {
      const target = match[1] ?? match[2];
      if (/^(?:https?:|mailto:|data:)/i.test(target)) continue;
      links++;
      const [path, anchor] = target.split('#');
      const destination = path ? resolve(dirname(file), decodeURIComponent(path)) : file;
      try {
        await stat(destination);
        if (
          anchor &&
          destination.endsWith('.md') &&
          !headings(await readFile(destination, 'utf8')).has(decodeURIComponent(anchor))
        )
          errors.push(`${relative(projectRoot, file)}: missing anchor ${target}`);
      } catch {
        errors.push(`${relative(projectRoot, file)}: missing path ${target}`);
      }
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return { files: files.length, links };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await checkDocs();
  console.log(`Documentation links PASS: ${result.links} relative links in ${result.files} files`);
}
