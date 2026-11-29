import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  contentSecurityPolicy as policyOf,
  withContentSecurityPolicy as withPolicy,
  scriptHash as hashOf,
  TILE_HOSTS as tileHosts,
  // @ts-expect-error - a plain .mjs build script helper, no types
} from '../../scripts/lib/contentSecurityPolicy.mjs';
import { FRAME_SCRIPT } from '../../src/services/weather/anonymousFrameScript';

type Options = { extraScripts?: string[]; dataOrigin?: string };
const contentSecurityPolicy = policyOf as (html: string, o?: Options) => string;
const withContentSecurityPolicy = withPolicy as (html: string, o?: Options) => string;
const scriptHash = hashOf as (text: string) => string;
const TILE_HOSTS = tileHosts as string[];

const web = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');

const directives = (policy: string): Map<string, string[]> =>
  new Map(
    policy.split(';').map((d) => {
      const [name = '', ...values] = d.trim().split(/\s+/);
      return [name, values];
    }),
  );

const allows = (sources: string[], origin: string): boolean =>
  sources.some((s) => s === origin || (s.startsWith('https://*.') && origin.endsWith(s.slice('https://*'.length))));

const PAGE = '<!doctype html><head><meta charset="UTF-8" /><script>one()</script><script src="/a.js"></script></head>';

describe('the page policy', () => {
  const policy = directives(
    contentSecurityPolicy(PAGE, { extraScripts: [FRAME_SCRIPT], dataOrigin: 'https://cdn.example' }),
  );

  it('allows inline scripts by hash only, the page own and the frame script', () => {
    const scripts = policy.get('script-src')!;
    expect(scripts).toContain(scriptHash('one()'));
    expect(scripts).toContain(scriptHash(FRAME_SCRIPT));
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain('*');
    expect(scripts.filter((s) => !s.startsWith("'"))).toEqual([]);
  });

  it('shuts plugins, base rewrites and foreign form posts', () => {
    expect(policy.get('object-src')).toEqual(["'none'"]);
    expect(policy.get('base-uri')).toEqual(["'self'"]);
    expect(policy.get('form-action')).toEqual(["'self'"]);
    expect(policy.get('default-src')).toEqual(["'self'"]);
  });

  it('connects only to self, Open-Meteo, the tile hosts and the catalog host', () => {
    expect(policy.get('connect-src')).toEqual([
      "'self'",
      'data:',
      'blob:',
      'https://*.open-meteo.com',
      ...TILE_HOSTS,
      'https://cdn.example',
    ]);
    expect(TILE_HOSTS).toEqual(['https://server.arcgisonline.com', 'https://s3.amazonaws.com']);
  });

  it('leaves the catalog host out when the build has none', () => {
    expect(directives(contentSecurityPolicy(PAGE)).get('connect-src')).not.toContain('https://cdn.example');
  });
});

describe('writing the policy into a page', () => {
  it('puts it right after <meta charset>, before the scripts it governs', () => {
    const out = withContentSecurityPolicy(PAGE);
    const at = out.indexOf('http-equiv="Content-Security-Policy"');
    expect(at).toBeGreaterThan(out.indexOf('<meta charset'));
    expect(at).toBeLessThan(out.indexOf('<script>'));
  });

  it('refuses a page with no <meta charset>', () => {
    expect(() => withContentSecurityPolicy('<html><script>x()</script></html>')).toThrow(/meta charset/);
  });

  it.each(['index.html', 'compatibility.html'])('hashes every inline script in %s', (page) => {
    const html = web(page);
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]!);
    expect(inline.length).toBeGreaterThan(0);
    const scripts = directives(contentSecurityPolicy(html)).get('script-src')!;
    for (const s of inline) expect(scripts).toContain(scriptHash(s));
  });
});

describe('the hosts the app calls', () => {
  const origins = (file: string) => [...web(file).matchAll(/https:\/\/[a-z0-9.-]+/gi)].map((m) => m[0]);
  const policy = directives(contentSecurityPolicy(PAGE));

  it('lets the Open-Meteo frame reach every host openMeteo.ts names', () => {
    const named = origins('src/services/weather/openMeteo.ts').filter((o) => o.includes('open-meteo'));
    expect(named.length).toBeGreaterThan(0);
    for (const o of named) expect(allows(policy.get('connect-src')!, o), o).toBe(true);
  });

  it.each(['src/services/map/slippyMap.ts', 'src/services/map/terrainTiles.ts'])(
    'lets the maps load and read every tile host %s names',
    (file) => {
      const named = origins(file);
      expect(named.length).toBeGreaterThan(0);
      for (const o of named) {
        expect(allows(policy.get('img-src')!, o), o).toBe(true);
        expect(allows(policy.get('connect-src')!, o), o).toBe(true);
      }
    },
  );

  it('is written into the built pages by the build', () => {
    const config = web('vite.config.ts');
    expect(config).toMatch(/name: 'content-security-policy',\s*\n(?:\s*\/\/.*\n)*?\s*apply: 'build'/);
    expect(config).toContain('withContentSecurityPolicy(file.source, cspOptions)');
    expect(config).toContain('extraScripts: [FRAME_SCRIPT]');
  });
});
