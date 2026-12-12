import { describe, it, expect } from 'vitest';
import { globSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { POPUP_SURFACES } from '../e2e/popupSurfaces';

const web = fileURLToPath(new URL('..', import.meta.url));
// A trigger's state, a fold, a menu with no trigger (opened by right-click or a key), and each use of a shared shell.
const POPUP = /aria-expanded=|<details[\s>]|role="menu"|<CheckMenu[\s>]/g;
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
// Shared shells, counted where they are used: CheckMenu by `<CheckMenu`, MenuPanel by its trigger's aria-expanded.
// Counted in their own file, one scan of any use would stand for every other use.
const SHELLS = ['CheckMenu', 'MenuPanel'];

const found: Record<string, number> = {};
for (const file of globSync('src/**/*.tsx', { cwd: web })) {
  const code = readFileSync(`${web}${file}`, 'utf8').replace(BLOCK_COMMENT, '');
  const count = code.match(POPUP)?.length ?? 0;
  if (count > 0) found[basename(file, '.tsx')] = count;
}
const rendered = Object.fromEntries(Object.entries(found).filter(([name]) => !SHELLS.includes(name)));

describe('popup surfaces', () => {
  it('finds the controls, so an empty scan cannot pass', () => {
    expect(Object.keys(rendered).length).toBeGreaterThanOrEqual(8);
  });

  it('finds each shell it leaves out, so the list cannot go stale', () => {
    for (const shell of SHELLS) expect(found[shell], shell).toBeGreaterThan(0);
  });

  it('lists every component that renders one, with its count', () => {
    expect(rendered).toEqual(POPUP_SURFACES);
  });
});
