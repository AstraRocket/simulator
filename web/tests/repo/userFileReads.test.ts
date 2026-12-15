import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// A file the user picks or drops is read only after its size is checked: `readFileText` checks it itself, and
// any other read of a `File` or `Blob` needs `assertImportSize(x.size)` or its own `x.size >` cap in the same module.

const web = fileURLToPath(new URL('../..', import.meta.url));
const walk = (dir: string, out: string[] = []): string[] => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'vendor') continue;
    const full = `${dir}/${entry}`;
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
};

const RAW_READ = (x: string) =>
  new RegExp(
    `\\b${x}\\.(arrayBuffer|text|stream|bytes)\\(|createImageBitmap\\(${x}\\b|readAs(ArrayBuffer|Text|DataURL|BinaryString)\\(${x}\\b|new Response\\(${x}\\b`,
  );
const SIZE_CHECK = (x: string) => new RegExp(`assertImportSize\\(${x}\\.size\\)|\\b${x}\\.size\\s*>`);

const TYPED_FILE = /\b(\w+)\s*:\s*(?:File|Blob)\b(?!\w)/g;

/** Blobs the app made itself, not the user: the reason is the entry. */
const OWN_BLOBS: Record<string, string> = {
  'components/canvas/photo/orkImages.ts: blob': 'a PNG the app rendered from its own canvas',
  'services/app/fonts.ts: blob': 'a font file the app ships',
};

const rel = (f: string) => f.slice(`${web}src/`.length).replace(/\\/g, '/');

const unchecked = (): string[] => {
  const out: string[] = [];
  for (const f of walk(`${web}src`)) {
    const text = readFileSync(f, 'utf8');
    const files = new Set([...text.matchAll(TYPED_FILE)].map((m) => m[1]!));
    for (const x of files) {
      const site = `${rel(f)}: ${x}`;
      if (RAW_READ(x).test(text) && !SIZE_CHECK(x).test(text) && !(site in OWN_BLOBS)) out.push(site);
    }
  }
  return out;
};

describe('reading a user file', () => {
  it('checks its size first everywhere', () => {
    expect(unchecked()).toEqual([]);
  });

  it('allows only blobs the app made itself, each still read as one', () => {
    for (const site of Object.keys(OWN_BLOBS)) {
      const [file, x] = site.split(': ') as [string, string];
      const text = readFileSync(`${web}src/${file}`, 'utf8');
      expect(RAW_READ(x).test(text), site).toBe(true);
      expect(SIZE_CHECK(x).test(text), site).toBe(false);
    }
  });

  it('finds the readers at all, so a broken pattern cannot pass', () => {
    const readers = walk(`${web}src`).filter((f) => {
      const text = readFileSync(f, 'utf8');
      return [...text.matchAll(TYPED_FILE)].some((m) => RAW_READ(m[1]!).test(text));
    });
    expect(readers.map(rel).sort()).toEqual(
      expect.arrayContaining([
        'components/design/DecalFields.tsx',
        'components/design/FreeformFinActions.tsx',
        'components/sim/CustomExpressionsDialog.tsx',
        'state/fileSlice.ts',
      ]),
    );
  });
});
