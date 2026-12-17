import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  contentSecurityPolicy as policyOf,
  withContentSecurityPolicy as withPolicy,
  scriptHash as hashOf,
  TILE_SOURCES as tileSources,
  // @ts-expect-error - a plain .mjs build script helper, no types
} from '../../scripts/lib/contentSecurityPolicy.mjs';
import { FRAME_SCRIPT } from '../../src/services/weather/anonymousFrameScript';

type Options = { extraScripts?: string[]; dataBase?: string };
const contentSecurityPolicy = policyOf as (html: string, o?: Options) => string;
const withContentSecurityPolicy = withPolicy as (html: string, o?: Options) => string;
const scriptHash = hashOf as (text: string) => string;
const TILE_SOURCES = tileSources as string[];

const web = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');

const directives = (policy: string): Map<string, string[]> =>
  new Map(
    policy.split(';').map((d) => {
      const [name = '', ...values] = d.trim().split(/\s+/);
      return [name, values];
    }),
  );

// CSP source matching: a source with no path allows its whole host, a path ending in `/` allows that prefix, and any
// other path only that URL.
const allows = (sources: string[], url: string): boolean => {
  const u = new URL(url);
  return sources.some((s) => {
    if (!s.startsWith('https://')) return false;
    const at = s.indexOf('/', 'https://'.length);
    const host = s.slice('https://'.length, at < 0 ? undefined : at);
    const path = at < 0 ? '' : s.slice(at);
    const hostOk = host.startsWith('*.') ? u.host.endsWith(host.slice(1)) : u.host === host;
    if (!hostOk || !path) return hostOk;
    return path.endsWith('/') ? u.pathname.startsWith(path) : u.pathname === path;
  });
};

const CATALOG = 'https://cdn.example/gh/owner/repo@data/';

const PAGE = '<!doctype html><head><meta charset="UTF-8" /><script>one()</script><script src="/a.js"></script></head>';

describe('the page policy', () => {
  const policy = directives(contentSecurityPolicy(PAGE, { extraScripts: [FRAME_SCRIPT], dataBase: CATALOG }));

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

  it('connects only to self, Open-Meteo, AltimeterCloud, the tile sources and the catalog folder', () => {
    expect(policy.get('connect-src')).toEqual([
      "'self'",
      'data:',
      'blob:',
      'https://*.open-meteo.com',
      'https://www.altimetercloud.com/api/',
      ...TILE_SOURCES,
      CATALOG,
    ]);
    expect(TILE_SOURCES).toEqual(['https://server.arcgisonline.com', 'https://s3.amazonaws.com/elevation-tiles-prod/']);
  });

  it('allows the terrain bucket and the catalog folder by path, not every bucket or every CDN path', () => {
    for (const d of ['img-src', 'connect-src']) {
      expect(allows(policy.get(d)!, 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/1/2/3.png'), d).toBe(true);
      expect(allows(policy.get(d)!, 'https://s3.amazonaws.com/attacker-bucket/x'), d).toBe(false);
    }
    const connect = policy.get('connect-src')!;
    expect(allows(connect, `${CATALOG}motors.generated.json`)).toBe(true);
    expect(allows(connect, 'https://cdn.example/gh/attacker/repo@data/x')).toBe(false);
  });

  it('leaves the catalog folder out when the build has none', () => {
    expect(directives(contentSecurityPolicy(PAGE)).get('connect-src')).not.toContain(CATALOG);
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
  // Each URL up to its first template placeholder or quote.
  const origins = (file: string) => [...web(file).matchAll(/https:\/\/[^\s'"`$]+/gi)].map((m) => m[0]);
  const policy = directives(contentSecurityPolicy(PAGE));

  it('lets the Open-Meteo frame reach every host openMeteo.ts names', () => {
    const named = origins('src/services/weather/openMeteo.ts').filter((o) => o.includes('open-meteo'));
    expect(named.length).toBeGreaterThan(0);
    for (const o of named) expect(allows(policy.get('connect-src')!, o), o).toBe(true);
  });

  it('lets the frame reach AltimeterCloud, its API path only', () => {
    const connect = policy.get('connect-src')!;
    for (const o of origins('src/services/altimeterCloud/altimeterCloud.ts')) expect(allows(connect, o), o).toBe(true);
    expect(allows(connect, 'https://www.altimetercloud.com/other')).toBe(false);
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

  it('allows the catalog folder the build points the app at, not only its host', () => {
    const config = web('vite.config.ts');
    expect(config).toContain("dataBase: catalogBase ? new URL(catalogBase).href.replace(/\\/*$/, '/') : ''");
    expect(config).not.toContain('VITE_DATA_BASE.trim()).origin');
  });
});
