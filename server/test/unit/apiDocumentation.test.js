import { readFile, readdir } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { apiRouteRegistry, apiRouters } from '../../src/routes/registry.js';

it('API.md documents exactly every mounted method/path, including the raw webhook and development mailbox', async () => {
  const doc = await readFile(new URL('../../../docs/API.md', import.meta.url), 'utf8');
  const documented = [...doc.matchAll(/^### (GET|POST|PUT|PATCH|DELETE) (\/api\/\S+)$/gm)]
    .map(([, method, path]) => `${method} ${path}`)
    .sort();
  const mounted = apiRouteRegistry
    .map(({ method, path }) => `${method.toUpperCase()} /api${path}`)
    .sort();
  expect(new Set(mounted).size).toBe(mounted.length);
  expect(documented).toEqual(mounted);
  const sections = doc.split(/^### (?:GET|POST|PUT|PATCH|DELETE) \/api\/\S+$/m).slice(1);
  for (const section of sections) {
    expect(section).toContain('Access:');
    expect(section).toContain('Parameters:');
    expect(section).toContain('Request:');
    expect(section).toContain('Response:');
    expect(section).toContain('Errors:');
  }
});

it('the mounting registry includes every resource route declaration', async () => {
  const discovered = [];
  for (const name of await readdir(new URL('../../src/routes/', import.meta.url))) {
    if (!name.endsWith('Routes.js')) continue;
    const module = await import(
      /* @vite-ignore */ new URL(`../../src/routes/${name}`, import.meta.url).href
    );
    for (const [name, routes] of Object.entries(module))
      if (name.endsWith('Routes') && Array.isArray(routes)) discovered.push(...routes);
  }
  expect(new Set(apiRouters.flatMap(({ routes }) => routes))).toEqual(new Set(discovered));
});
