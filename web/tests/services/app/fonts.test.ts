// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { embedFonts, FONT_FAMILY, loadFonts } from '../../../src/services/app/fonts';

const SRC = resolve(__dirname, '../../../src');
const WEB = resolve(__dirname, '../../..');
const WEBSITE = resolve(WEB, '../website');
const PACKAGES = resolve(__dirname, '../../../node_modules/@fontsource-variable');

const spansOf = (css: string): [number, number][] =>
  [...css.matchAll(/unicode-range:([^;}]+)/g)].flatMap((m) =>
    m[1]!.split(',').map((part): [number, number] => {
      const [from, to = from] = part.trim().replace(/^U\+/i, '').split('-');
      return [Number.parseInt(from!, 16), Number.parseInt(to!, 16)];
    }),
  );
const read = (path: string) => readFileSync(path, 'utf8');

describe('the bundled fonts', () => {
  it('have every character the app writes, so none falls to a font of the machine', () => {
    const spans = [
      read(join(SRC, 'fonts.css')),
      read(join(PACKAGES, 'noto-sans/wght.css')),
      read(join(PACKAGES, 'noto-sans-jp/wght.css')),
    ].flatMap(spansOf);
    // U+FE0E draws nothing, and U+036F only ends a range of accents in a pattern. U+FE0F asks the browser for the
    // machine's own color emoji, so it counts as missing.
    const missing = new Set<string>();
    for (const file of readdirSync(SRC, { recursive: true, encoding: 'utf8' })) {
      if (!/\.(tsx?|json)$/.test(file)) continue;
      for (const ch of read(join(SRC, file)).replace(/[\u036f\ufe0e]/g, '')) {
        const c = ch.codePointAt(0)!;
        if (c >= 0x20 && !spans.some(([from, to]) => c >= from && c <= to)) missing.add(`${ch} U+${c.toString(16)}`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('have every character of the guide and the compatibility page, in files the app keeps offline', () => {
    const custom = read(join(WEBSITE, 'src/css/custom.css'));
    // The alphabets vite.config.ts leaves out of the guide's offline copy.
    const left = /noto-sans-\{([^}]+)\}/.exec(read(join(WEB, 'vite.config.ts')))![1]!.split(',');
    const kept = read(join(PACKAGES, 'noto-sans/wght.css'))
      .split('@font-face')
      .filter((face) => !left.some((name) => face.includes(`noto-sans-${name}-wght`)));
    const spans = [read(join(SRC, 'fonts.css')), custom, ...kept].flatMap(spansOf);
    const pages = ['docs', 'i18n', 'src'].flatMap((dir) =>
      readdirSync(join(WEBSITE, dir), { recursive: true, encoding: 'utf8' })
        .filter((file) => /\.(mdx?|json|tsx?)$/.test(file))
        .map((file) => join(WEBSITE, dir, file)),
    );
    expect(pages.length).toBeGreaterThan(40);
    const missing = new Set<string>();
    for (const file of [...pages, join(WEB, 'compatibility.html'), join(WEB, 'public/capability.js')]) {
      for (const ch of read(file)) {
        const c = ch.codePointAt(0)!;
        if (c >= 0x20 && !spans.some(([from, to]) => c >= from && c <= to)) missing.add(`${ch} U+${c.toString(16)}`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('are the ones the guide and the compatibility page name', () => {
    const custom = read(join(WEBSITE, 'src/css/custom.css'));
    const mono = /--font-mono: ([^;]+);/.exec(read(join(SRC, 'index.css')))![1]!;
    expect(custom).toContain(`--ifm-font-family-base: ${FONT_FAMILY};`);
    expect(custom).toContain(`--ifm-font-family-monospace: ${mono};`);
    expect(read(join(WEBSITE, 'docusaurus.config.ts'))).toContain('"../web/src/fonts.css"');
    const page = read(join(WEB, 'compatibility.html'));
    expect(page).toContain("@import './src/fonts.css';");
    expect(page).toContain("font-family: 'Noto Sans Variable', 'Noto Icons', sans-serif;");
  });

  it('are the ones index.css gives the page', () => {
    expect(read(join(SRC, 'index.css'))).toContain(`--font-sans: ${FONT_FAMILY};`);
  });
});

describe('a browser with no font loading', () => {
  it('waits for nothing, and leaves an SVG as it was', async () => {
    await expect(loadFonts('R')).resolves.toBeUndefined();
    await expect(embedFonts('<svg><text>R</text></svg>')).resolves.toBe('<svg><text>R</text></svg>');
  });
});
