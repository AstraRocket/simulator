// The Content-Security-Policy the build writes into each page, as a meta tag: GitHub Pages sends no headers, so
// frame-ancestors (header only) is out. 'unsafe-eval' is for the TeaVM runtime, which builds its JS interop with
// `new Function` on the main thread, and for public/capability.js's syntax probe. Inline scripts are allowed only
// by hash, so injected markup cannot run.
import { createHash } from 'node:crypto';

/**
 * Map imagery (services/map/slippyMap.ts) and terrain heights (services/map/terrainTiles.ts). The terrain source is
 * its bucket's path, not all of S3, which would let a script send data to any bucket. A source path ending in `/`
 * matches by prefix.
 */
export const TILE_SOURCES = ['https://server.arcgisonline.com', 'https://s3.amazonaws.com/elevation-tiles-prod/'];

/** Ensemble winds and landing hazards (services/altimeterCloud/altimeterCloud.ts), its API path only. */
const ALTIMETER_CLOUD = 'https://www.altimetercloud.com/api/';

const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
const CHARSET = /<meta charset="[^"]*"\s*\/?>/i;

/** @param {string} text */
export const scriptHash = (text) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

/**
 * The policy for one page: every inline script in it, plus `extraScripts` (scripts that run under the page's
 * policy without being in it, such as a srcdoc frame's), allowed by hash.
 * @param {string} html
 * @param {{ extraScripts?: string[], dataBase?: string }} [options] `dataBase`: the catalog URL (`VITE_DATA_BASE`),
 *   a path source, so only that folder of the CDN is allowed, not all of it.
 * @returns {string}
 */
export function contentSecurityPolicy(html, { extraScripts = [], dataBase = '' } = {}) {
  const inline = [...html.matchAll(INLINE_SCRIPT)].map((m) => m[1] ?? '');
  const hashes = [...new Set([...inline, ...extraScripts].map(scriptHash))];
  /** @type {Record<string, string[]>} */
  const directives = {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-eval'", "'wasm-unsafe-eval'", ...hashes],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...TILE_SOURCES],
    'font-src': ["'self'", 'data:'],
    // Open-Meteo's weather, archive, geocoding and keyed customer hosts.
    'connect-src': [
      "'self'",
      'data:',
      'blob:',
      'https://*.open-meteo.com',
      ALTIMETER_CLOUD,
      ...TILE_SOURCES,
      ...(dataBase ? [dataBase] : []),
    ],
    'media-src': ["'self'", 'data:', 'blob:'],
    'worker-src': ["'self'", 'blob:'],
    'frame-src': ["'self'"],
    'manifest-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

/**
 * The page with its policy in a meta tag right after `<meta charset>`, before any script it governs.
 * @param {string} html
 * @param {{ extraScripts?: string[], dataBase?: string }} [options]
 * @returns {string}
 */
export function withContentSecurityPolicy(html, options) {
  if (!CHARSET.test(html)) throw new Error('csp: the page has no <meta charset> to put the policy after');
  const policy = contentSecurityPolicy(html, options);
  // A function replacement, so `$` in the policy is never read as a pattern.
  return html.replace(CHARSET, (m) => `${m}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
}
