import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The sim worker turns no text into words: it sends keys and values, and the page writes them out. A module the worker
// reaches that imports `i18n/index` or a locale bundle puts i18next and the English strings (190 KB) back in it.

const web = fileURLToPath(new URL('../..', import.meta.url));
const ENTRY = resolve(web, 'src/engine/simWorker.ts');

// Value imports and re-exports only: a type import is erased and loads nothing.
const IMPORT = /^\s*(?:import|export)\s+(?!type\b)[^;]*?from\s+'([^']+)'|^\s*import\s+'([^']+)'/gm;

function fileFor(from: string, spec: string): string | null {
  const base = resolve(dirname(from), spec);
  for (const c of [base, `${base}.ts`, `${base}.tsx`, resolve(base, 'index.ts')]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

/** Each module the worker loads, with the module that first loads it, and the packages it pulls in. */
function workerGraph(): { parents: Map<string, string | null>; packages: Map<string, string> } {
  const parents = new Map<string, string | null>([[ENTRY, null]]);
  const packages = new Map<string, string>();
  const queue = [ENTRY];
  while (queue.length) {
    const file = queue.shift()!;
    if (!/\.tsx?$/.test(file)) continue;
    for (const m of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const spec = (m[1] ?? m[2])!;
      if (!spec.startsWith('.')) {
        if (!packages.has(spec)) packages.set(spec, file);
        continue;
      }
      const next = fileFor(file, spec);
      if (!next || parents.has(next)) continue;
      parents.set(next, file);
      queue.push(next);
    }
  }
  return { parents, packages };
}

const chain = (parents: Map<string, string | null>, file: string): string => {
  const out: string[] = [];
  for (let at: string | null | undefined = file; at; at = parents.get(at)) out.unshift(relative(web, at));
  return out.join(' -> ');
};

describe('the sim worker', () => {
  const { parents, packages } = workerGraph();

  it('is walked at all, so a broken walk cannot pass as a clean one', () => {
    expect(parents.size).toBeGreaterThan(20);
    expect([...parents.keys()].some((f) => f.endsWith('buildRocket.ts'))).toBe(true);
  });

  it('loads no i18n setup and no locale bundle', () => {
    const leaks = [...parents.keys()].filter((f) => /i18n[\\/]index\.ts$|locales[\\/][^\\/]+\.json$/.test(f));
    expect(leaks.map((f) => chain(parents, f))).toEqual([]);
  });

  it('loads no i18next package', () => {
    const leaks = [...packages].filter(([spec]) => /^(?:react-)?i18next/.test(spec));
    expect(leaks.map(([spec, by]) => `${spec} <- ${chain(parents, by)}`)).toEqual([]);
  });
});
