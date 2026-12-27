import { readFileSync, rmSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { CATALOG_CACHE, MAP_TILE_CACHE } from './src/services/app/cacheNames.ts';
import { FRAME_SCRIPT } from './src/services/weather/anonymousFrameScript.ts';
import { withContentSecurityPolicy } from './scripts/lib/contentSecurityPolicy.mjs';
import { readEngineVersions } from './scripts/lib/engineFiles.mjs';

interface PackageInfo {
  version: string;
  repository?: { url?: string };
  wiki?: { url?: string };
  contributorsPage?: { url?: string };
}
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as PackageInfo;

const CHANNEL_TITLES: Record<string, string> = {
  '': 'AstraRocket',
  dev: 'AstraRocket Dev',
  beta: 'AstraRocket Beta',
  hotfix: 'AstraRocket Hotfix',
};
const channel: string = process.env.APP_CHANNEL?.trim() ?? '';
if (!Object.hasOwn(CHANNEL_TITLES, channel)) {
  throw new Error(`APP_CHANNEL must be '', 'dev', 'beta' or 'hotfix', not '${channel}'`);
}
const appTitle: string = CHANNEL_TITLES[channel] ?? 'AstraRocket';

const baseVersion: string = process.env.APP_VERSION_OVERRIDE || pkg.version;
const runNumber = process.env.GITHUB_RUN_NUMBER;
const version: string = channel ? `${baseVersion}-${channel}${runNumber ? `.${runNumber}` : ''}` : baseVersion;

// Must increase per build: the CDN can serve an older sw.js, so the page only takes a
// higher id (services/app/swBuild.ts). The script name is per build to dodge stale CDN copies.
const buildId = Date.now();
const swBuildFile = `sw-build-${buildId}.js`;
const swBuildSource = `// Answers the page's "which build are you?" (services/app/swBuild.ts).
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'GET_BUILD' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ build: ${buildId} });
  }
});
`;

const repoUrl: string = (pkg.repository?.url ?? '').replace(/^git\+/, '').replace(/\.git$/, '');
const helpUrl: string = process.env.HELP_URL || pkg.wiki?.url || (repoUrl ? `${repoUrl}/wiki` : '');

// `contributorsPage`, not `contributors`: that key is npm's own people array.
const contributorsUrl: string =
  process.env.CONTRIBUTORS_URL ?? pkg.contributorsPage?.url ?? (repoUrl ? `${repoUrl}/graphs/contributors` : '');

// The engine releases the app loads, and the OpenRocket build engine-java's was made from: read from the installed
// packages (scripts/lib/engineFiles.mjs).
const pins = readEngineVersions();
const openrocket = pins.java.openrocket;
const upstream = {
  // `git describe` of the pin, less its hash and tag prefix: release-24.12-2533-g5496188d8 is 24.12-2533.
  version: openrocket.describe.replace(/-g[0-9a-f]+$/, '').replace(/^release-/, ''),
  ref: openrocket.ref,
  shortRef: openrocket.ref.slice(0, 9),
  date: openrocket.date,
  commitUrl: `${openrocket.repo.replace(/\.git$/, '')}/commit/${openrocket.ref}`,
};
const astra = { version: pins.astra.version };
const javaEngine: { version: string | null } = { version: pins.java.version };

const hostedCatalogs = process.env.VITE_DATA_BASE?.trim()
  ? ['data/motors.generated.json', 'data/components.generated.json']
  : [];

// The page policy (scripts/lib/contentSecurityPolicy.mjs). The anonymous fetch frame (services/weather) is srcdoc, so
// it runs under the page's policy and its script is hashed with the page's own.
const catalogBase = process.env.VITE_DATA_BASE?.trim();
const cspOptions = {
  extraScripts: [FRAME_SCRIPT],
  // The folder services/app/remoteData.ts reads, with its trailing slash, so the source matches by prefix.
  dataBase: catalogBase ? new URL(catalogBase).href.replace(/\/*$/, '/') : '',
};

export default defineConfig({
  base: process.env.PAGES_BASE || '/',
  plugins: [
    react(),
    tailwindcss(),
    // The prefix rule must match services/storage/storageKeys.ts.
    {
      name: 'html-channel',
      transformIndexHtml: {
        order: 'pre' as const,
        handler: (html: string) =>
          html
            .replaceAll('%APP_TITLE%', appTitle)
            .replaceAll('%STORAGE_PREFIX%', channel ? `astrarocket-${channel}` : 'astrarocket'),
      },
    },
    {
      // Build only: the dev server injects inline scripts and styles of its own. Last, so every inline script the
      // other plugins add is in the page before it is hashed.
      name: 'content-security-policy',
      apply: 'build',
      enforce: 'post',
      generateBundle: {
        order: 'post',
        handler(_options, bundle) {
          for (const file of Object.values(bundle)) {
            if (file.type === 'asset' && file.fileName.endsWith('.html') && typeof file.source === 'string') {
              file.source = withContentSecurityPolicy(file.source, cspOptions);
            }
          }
        },
      },
    },
    {
      name: 'sw-build-id',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: swBuildFile, source: swBuildSource });
      },
    },
    (() => {
      // The resolved folder, not `./dist`, so a build given `--outDir` still drops them.
      let outDir = '';
      return {
        name: 'drop-hosted-catalogs',
        apply: 'build' as const,
        configResolved(config: { root: string; build: { outDir: string } }) {
          outDir = resolvePath(config.root, config.build.outDir);
        },
        closeBundle() {
          for (const file of hostedCatalogs) rmSync(resolvePath(outDir, file), { force: true });
        },
      };
    })(),
    VitePWA({
      // 'prompt', not 'autoUpdate': a silent activate reloads the page mid-edit.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png'],
      manifest: {
        name: appTitle,
        short_name: appTitle,
        description: 'Design and simulate model rockets in your browser.',
        theme_color: '#0b1020',
        background_color: '#0b1020',
        display: 'standalone',
        orientation: 'any',
        // Relative so it resolves against `base`.
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,json,ork,woff2}'],
        // The JS engine fallback is runtime-cached on use; the docs search index is hidden in Help.
        // The astra kernel is cached on first use too, once a backend loads it (docs/ENGINE.md).
        globIgnores: [
          '**/openrocket-engine-*.js',
          // 120 files, 5 MB: cached as Japanese text is shown. The guide's one such file is precached with it.
          'assets/noto-sans-jp-*.woff2',
          // Alphabets the guide, in English and Spanish, does not use.
          'docs/**/noto-sans-{cyrillic,cyrillic-ext,devanagari,extra,greek-ext,latin-ext,vietnamese}-*.woff2',
          '**/astra-kernel.wasm',
          '**/search-index*.json',
          '**/sw-build-*.js',
          ...hostedCatalogs.map((file) => `**/${file}`),
        ],
        importScripts: [swBuildFile],
        // The WASM kernel alone is ~2.5 MB, over Workbox's 2 MiB default.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        // The precache is keyed without `?v=` (remoteData.ts) and `?retry=` (openRocketEngine.ts).
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^v$/, /^retry$/],
        cleanupOutdatedCaches: true,
        // Both off so navigations reach the network-first route and a reload shows a new deploy.
        navigateFallback: null,
        directoryIndex: '',
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) => request.mode === 'navigate' && !url.pathname.includes('/docs/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'astra-shell',
              networkTimeoutSeconds: 3,
              precacheFallback: { fallbackURL: 'index.html' },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Precache holds `docs/<slug>/index.html`; with directoryIndex off, `docs/<slug>/` needs this.
            urlPattern: ({ request, url }) => request.mode === 'navigate' && url.pathname.includes('/docs/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'astra-docs',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Not stale-while-revalidate: an old manifest names hashes nothing cached offline.
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/gh\/.*@data\/manifest\.json$/,
            handler: 'NetworkFirst',
            options: {
              cacheName: CATALOG_CACHE,
              networkTimeoutSeconds: 3,
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // No maxAgeSeconds: this is the only offline copy and Workbox refuses expired entries.
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/gh\/.*@data\//,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: CATALOG_CACHE,
              expiration: { maxEntries: 16 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Not hashed, so never cache-first: a stale kernel would fail the front end's layout check.
            urlPattern: /\/engine\/astra-kernel\.wasm$/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'astra-kernel',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 2 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /\/openrocket-engine-[\w-]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'astra-engine-js',
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /\/noto-sans-jp-[\w-]+\.woff2$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'astra-japanese-fonts',
              expiration: { maxEntries: 130 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Never revalidated: bump the cache name when public/fonts changes.
            urlPattern: /\/fonts\/[\w-]+\.ttf$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'astra-report-fonts-v1',
              expiration: { maxEntries: 8 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Photo Studio's skies, about 5 MB, so fetched on first use rather than precached. Never revalidated:
            // bump the cache name when public/sky changes.
            urlPattern: /\/sky\/[\w/-]+\.jpg$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'astra-photo-skies-v1',
              expiration: { maxEntries: 24 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // No maxAgeSeconds on purpose (scripts/check-offline-data.mjs).
            urlPattern:
              /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/(World_Imagery|World_Street_Map)\//,
            handler: 'CacheFirst',
            options: {
              // Versioned: older opaque entries cannot answer the CORS requests WebGL makes.
              cacheName: MAP_TILE_CACHE,
              expiration: { maxEntries: 1200 },
              cacheableResponse: { statuses: [0, 200] },
              // Drop the Esri token so it is never stored and a new key keeps cached tiles.
              plugins: [
                {
                  cacheKeyWillBeUsed: ({ request }) => {
                    const url = new URL(request.url);
                    url.searchParams.delete('token');
                    return Promise.resolve(url.href);
                  },
                },
              ],
            },
          },
        ],
      },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_CHANNEL__: JSON.stringify(channel),
    __HELP_URL__: JSON.stringify(helpUrl),
    __CONTRIBUTORS_URL__: JSON.stringify(contributorsUrl),
    __UPSTREAM__: JSON.stringify(upstream),
    __ASTRA__: JSON.stringify(astra),
    __JAVA_ENGINE__: JSON.stringify(javaEngine),
  },
  build: {
    // compatibility.html is its own page: it must still load in a browser the app cannot run in.
    rolldownOptions: {
      input: {
        main: resolvePath(import.meta.dirname, 'index.html'),
        compatibility: resolvePath(import.meta.dirname, 'compatibility.html'),
      },
    },
  },
  // The sim worker dynamic-imports the engine; only ES format can code-split.
  // astra's fairing reader and contract types are source in ../engine-astra; without this the dev server refuses files
  // outside web/.
  worker: { format: 'es' },
});
