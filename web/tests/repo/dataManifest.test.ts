import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// @ts-expect-error - a plain .mjs build script helper, no types
import { catalogHash } from '../../scripts/lib/dataManifest.mjs';

// A browser caches each catalog under the manifest's hash, so a stale hash keeps old content under a new name.
const data = fileURLToPath(new URL('../../public/data/', import.meta.url));
const manifest = JSON.parse(readFileSync(`${data}manifest.json`, 'utf8')) as Record<string, unknown>;
const named = Object.keys(manifest).filter((key) => key !== 'catalogs');
const files = readdirSync(data)
  .filter((f) => f.endsWith('.generated.json'))
  .map((f) => f.slice(0, -'.generated.json'.length));

const hashOf = (key: string): string =>
  catalogHash(JSON.parse(readFileSync(`${data}${key}.generated.json`, 'utf8'))) as string;

describe('the committed data manifest', () => {
  it('names every catalog in public/data, and no other', () => {
    expect(files.length).toBeGreaterThanOrEqual(4);
    expect([...named].sort()).toEqual([...files].sort());
  });

  it.each(files)('names the hash of %s that its file has', (key) => {
    expect(manifest[key]).toBe(hashOf(key));
  });
});
