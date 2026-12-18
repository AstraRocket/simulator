# Security

## Reporting a vulnerability

Please report security issues privately, not in a public issue or in the Discord bug report channel. Use **Report a vulnerability** on this repository's [Security tab](https://github.com/AstraRocket/simulator/security), or on our [Discord server](https://discord.gg/yKDnzj6XZV) send a direct message to anyone with the **Maintainer** role. Include what an attacker does, what the victim loses, and the steps or file that show it.

Only the current production site, <https://astrarocket.github.io/simulator/> (built from `master`), is supported. The dev, beta and hotfix channel sites get fixes when they next build from a branch that has them.

AstraRocket runs entirely in the browser. There is no server, no account and no database, so the issues that matter are what a crafted file, a hostile page, a compromised third party or a pull request can make happen in a user's browser or in a build that ships to every user. That includes a bug report file from **Report a Bug** that carries something private, such as a design, a launch site or a key. `docs/AUDIT_PROMPT_SECURITY.md` sets out the full threat model and how the audit is run.

## How this file works

- **Closures** are fixed issues, newest first. Each has a permanent ID (`SEC-1`, `SEC-2`, ...) that is never renumbered or reused. Audit reports (`docs/AUDIT_SECURITY.md`, `docs/AUDIT.md`) number their findings afresh each run and are replaced; when a finding is fixed it gets the next `SEC-` ID here.
- Each closure names its **guard**: the test or gate that fails if the fix is undone. "None" means nothing automated holds it, which is listed again under Open items.
- References run one way. This file points to tests and code; code comments and test titles never cite `SEC-` IDs.
- **Accepted risks** are decisions not to change something, with the reason. An audit does not report them unless a change makes them worse.
- **Open items** are known and not yet fixed. They describe the weakness without a recipe, since this repository is public. When one is fixed it moves to Closures.

## Closures

### SEC-16 | LOW | Help site build used css-what with selector parsing advisories

- **Closed:** 2026-12-10, after 0.5.61.
- **Issue:** the weekly `npm audit --omit=dev` in `website/` failed on 28 moderate advisories, all from `css-what` 6.2.2 (GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942 and GHSA-9j36-46c5-8qff: raw CSS delimiters passed through, and stack overflow on deeply nested selectors). It reaches the build through `cheerio` (the search index), `svgo` (SVG optimization) and `renderkid` (build error output). Only the site's own selectors are parsed, and the code runs at build time, not in users' browsers. npm reported no fix because every user of it asks for `css-what` 6.
- **Fix:** an `overrides` entry in `website/package.json` pins `css-what` to `^8.1.0`, the patched release. It is ESM only and loads through Node 24's `require` of ES modules. Cheerio, svgo and renderkid selectors were checked against it, the site typechecks, and `npm run build` builds every locale with its search index.
- **Guard:** `.github/workflows/dependency-audit.yml` (see SEC-10).

Versions are `web/package.json`. "After 0.5.46" means the fix is in the working tree and ships with the next version.

### SEC-15 | MED | Tracing a fin from a comb-shaped image froze the tab

- **Closed:** 2026-11-29, after 0.5.48.
- **Issue:** Import image on a freeform fin caps the image at 1200 pixels on a side, but not the outline it traces. A small comb-pattern PNG (one-pixel teeth off a spine) traces through about a million pixels, and the outline simplification ported from desktop slows with the cube of its length, so the tab froze for more than two minutes on the main thread.
- **Fix:** `web/src/services/design/finImage.ts` counts the distinct pixels the trace meets and stops past 20,000 with a new `tooComplex` reason, which the import shows as "The outline is too detailed to trace" (`freeform.imageTooComplex`, all locales). A fin filling the largest image meets a few thousand; the slowest outline under the cap simplifies in about 0.3 s. The trace also stops when it repeats a state, so a fin one row tall, which walks back and forth over a few pixels and so never meets the cap, no longer runs to the step limit (about a gigabyte).
- **Guard:** `web/tests/services/design/finImage.test.ts` ("refuses a comb of one-pixel teeth quickly": a 1200 x 1200 comb is refused in under one second, 85 s on the old code; "stops a fin one row tall, which walks back and forth, once it repeats itself"; "still traces a plain fin that fills the largest image"), `web/tests/components/design/FreeformFinActions.test.tsx` (the message is shown and the fin is left alone) and `web/tests/services/storage/silentFailures.test.ts` (a fin one row tall, which retraces itself to the step limit, still imports).

### SEC-14 | MED | A long motor designation in a shared file froze the tab

- **Closed:** 2026-11-29, after 0.5.48.
- **Issue:** opening a design matches each motor's designation to the catalog by shortening it one hyphenated segment at a time, which takes time and memory proportional to the square of its length. A shared `.ork` with a designation of `H-` repeated 100,000 times (about 170 bytes zipped, far under every archive cap) froze the tab for about 16 s at 2.8 GB, and longer ones ran it out of memory.
- **Fix:** `matchCatalogMotor` in `web/src/services/motors/motorDb.ts` returns no match for a designation over 256 characters. Catalog designations and codes run under 20.
- **Guard:** `web/tests/services/motors/motorDb.test.ts` ("gives up at once on a name far longer than any motor": 200,000 characters under one second; the old code runs the worker out of memory).

### SEC-13 | LOW | Gradle downloads were not integrity-pinned

- **Closed:** 2026-11-29, after 0.5.46.
- **Issue:** the engine build, the reference build and upstream OpenRocket's build (run by `sync-catalogs.yml`) ran a wrapper jar nothing checked, fetched a Gradle distribution with no checksum, and resolved every Maven and plugin artifact unverified. A compromised download host or artifact repository could run code in the build.
- **Fix:** `engine-java/gradle-pins.mjs` holds Gradle's published checksums for each pinned version. Every engine-java launch (`gradleArgv` in `engine-java/gradle-exec.mjs`) refuses a wrapper jar that is not Gradle's own or a distribution without the pinned `distributionSha256Sum`; `engine-java/build-openrocket.mjs` (`npm run openrocket:build`) checks upstream's jar and writes the checksum into upstream's wrapper before it starts. All three builds verify every artifact against a committed SHA-256: `engine-java/gradle/verification-metadata.xml`, `engine-java/reference/gradle/verification-metadata.xml` and `engine-java/extract/upstream-verification-metadata.xml`. `docs/DEVELOPER.md` (Verified Gradle downloads) covers bumping the pin, changing dependencies and a new Gradle version.
- **Guard:** `web/tests/scripts/gradlePins.test.ts` (a tampered jar, a missing or wrong checksum, an unpinned version, another host and plain http are refused) and `web/tests/repo/gradleVerification.test.ts` (verification on in all three builds, by full SHA-256 with no trusted groups; the launcher checks the wrapper; the upstream file is copied in before Gradle starts). A corrupted hash in either verification file was confirmed to stop the build.

### SEC-12 | HIGH | Help site build dependencies with critical advisories

- **Closed:** 2026-11-29, after 0.5.46.
- **Issue:** `npm audit --omit=dev` in `website/` reported 34 advisories (17 critical), among them remote code execution in `serialize-javascript`, prototype pollution to code execution in `tinypool`, and `shell-quote` and `proxy-addr` in the dev server. They run when the Help site is built or served, not in users' browsers, but the build writes pages served from the app's own origin.
- **Fix:** `npm audit fix` for the direct fixes, and `overrides` in `website/package.json` for `qs`, `serialize-javascript`, `tinypool` and `uuid`, whose fixes sit under Docusaurus (npm's suggested fix was a downgrade to Docusaurus 3.7.0). The site typechecks and `npm run docs:build` builds every locale.
- **Guard:** `.github/workflows/dependency-audit.yml` (see SEC-10).

### SEC-11 | LOW | The Privacy page understated what is sent to Open-Meteo

- **Closed:** 2026-11-29, after 0.5.46.
- **Issue:** the Privacy page said coordinates go to Open-Meteo only from the Weather dialog, and "nothing is sent otherwise". Find a place, the Landing estimator (pad elevation and its terrain grid) and Fly the hours around this forecast also send them.
- **Fix:** `privacy.weather` in all ten locales (`web/src/i18n/locales/*.json`) names every feature that calls Open-Meteo and what each sends. `docs/ARCHITECTURE.md` (Open-Meteo requests) lists the callers.
- **Guard:** `web/tests/repo/openMeteoPrivacy.test.ts`. Every function in `openMeteo.ts` that sends a request is listed, every module that calls one is listed with its feature, and the English `privacy.weather` names each feature. A new caller fails until it is added and named.

### SEC-10 | LOW | DOMPurify with known DOM XSS advisories

- **Closed:** 2026-11-28, after 0.5.46.
- **Issue:** `dompurify` 3.4.15, pulled in by jsPDF, had advisories for DOM XSS in its `IN_PLACE` mode. Not reachable here: the app does not import DOMPurify, and jsPDF uses it only in `.html()`, which the app does not call.
- **Fix:** updated to 3.5.0 within jsPDF's range (`web/package-lock.json`).
- **Guard:** `.github/workflows/dependency-audit.yml` runs `npm audit --omit=dev` for `web/` and `website/` on every pull request that changes a lock file, and weekly. It reads the lock files only: no install, no write token. `web/tests/repo/ciTriggers.test.ts` ("the dependency audit") holds its triggers, its scope and that nothing softens a failure.

### SEC-9 | LOW | The Playwright CI container was pinned by tag

- **Closed:** 2026-11-28, after 0.5.46.
- **Issue:** `mcr.microsoft.com/playwright:v1.65.1-noble` could be repointed to other code. The e2e jobs are read-only, so the reach was small.
- **Fix:** pinned by digest in `.github/workflows/gates.yml` and `.github/workflows/e2e-full.yml`. The digest is bumped with `@playwright/test`.
- **Guard:** `web/tests/repo/ciTriggers.test.ts`, "pins every container image by digest" and "pins every action by commit SHA". The e2e job's first step also fails when the tag and `@playwright/test` differ.

### SEC-8 | LOW | Sync scripts followed URLs from GitHub API answers to any host

- **Closed:** 2026-11-28, after 0.5.46.
- **Issue:** `sync-contributors.mjs` fetched each `avatar_url` and inlined the response's `content-type` into a `data:` URI, and `sync-examples.mjs` fetched each `download_url`, both with no host check. A hostile API answer could point the build at any host and inline any content type.
- **Fix:** avatars are fetched only from `https://avatars.githubusercontent.com` and inlined only as PNG, JPEG, GIF or WebP; examples are downloaded only from `https://raw.githubusercontent.com`. The checks live in `web/scripts/lib/githubUrls.mjs`.
- **Guard:** `web/tests/scripts/githubUrls.test.ts`: other hosts, look-alike hosts, http, `file:` and `javascript:` URLs, and non-image content types are refused.

### SEC-7 | LOW | Two file reads skipped the input size check

- **Closed:** 2026-11-28, after 0.5.46.
- **Issue:** importing custom expressions from an `.ork` (`CustomExpressionsDialog.tsx`) and tracing a fin from an image (`FreeformFinActions.tsx`) read the whole file without `assertImportSize`, which every other import calls. Only a multi-gigabyte file the user picked mattered.
- **Fix:** `assertImportSize(file.size)` before each read.
- **Guard:** `web/tests/repo/userFileReads.test.ts`. Every raw read of a `File` or `Blob` in `web/src` needs a size check in the same module; `readFileText` checks for itself. Blobs the app made itself are listed with their reason.

### SEC-6 | LOW | Decal images had no pixel limit

- **Closed:** 2026-11-28, after 0.5.46.
- **Issue:** decals are checked by byte size (32 MiB) but not by pixel dimensions. A small, highly compressed image declaring 30000 x 30000 pixels decodes to about 3.6 GB. A decal is stored with the design and autosaved, so the crash could recur on every load.
- **Fix:** `decalTexture.ts` waits for the image header, then refuses anything over 8192 x 8192 pixels before `decode()` allocates the pixels.
- **Guard:** `web/tests/components/canvas/rocket3d/decalImage.test.ts`: an image at the cap is decoded; one declaring more pixels is refused without `decode()` being called.

### SEC-5 | LOW | A large aero table overflowed the stack during render

- **Closed:** 2026-11-28, after 0.5.46.
- **Issue:** `aeroTableRange` spread every row into `Math.min(...)` and `Math.max(...)`, which throws past about 150k rows. It runs in render, so an `.ork` or CSV with that many rows crashed the simulation options and flight warnings, and again after a reload while the table stayed in the design.
- **Fix:** a single loop (`web/src/services/flight/aeroTables.ts`).
- **Guard:** `web/tests/services/flight/aeroTables.test.ts`, "reads a table too long to spread into Math.min without overflowing the stack" (300k rows).

### SEC-4 | LOW | No Content-Security-Policy

- **Closed:** 2026-11-28, after 0.5.46.
- **Issue:** with no CSP, any future injection would run unrestricted and could load script from or send data to any host.
- **Fix:** the `content-security-policy` plugin in `web/vite.config.ts` (the policy is built in `web/scripts/lib/contentSecurityPolicy.mjs`) writes a CSP meta tag into `index.html` and `compatibility.html` at build time. Inline scripts are allowed by hash only, including the fetch frame's script (SEC-2). `connect-src` and `img-src` are limited to the hosts the app uses. `object-src` is `'none'`, and `base-uri` and `form-action` are `'self'`. See Accepted risks for `'unsafe-eval'` and `frame-ancestors`.
- **Guard:** `web/tests/scripts/contentSecurityPolicy.test.ts`: no `'unsafe-inline'` or host in `script-src`, every inline script in `index.html` and `compatibility.html` hashed, the frame script hashed, the exact `connect-src` list, `object-src 'none'`, and every host `openMeteo.ts`, `slippyMap.ts` and `terrainTiles.ts` call allowed. `npm run gate:e2e:core` runs against the production build, so a policy that blocks the app fails it.

### SEC-3 | MED | CI: the catalog publish token was reachable by dependency code

- **Closed:** 2026-11-28, after 0.5.46.
- **Issue:** `.github/workflows/sync-catalogs.yml` ran `npm ci` lifecycle scripts and upstream OpenRocket's Gradle build in the job that held `contents: write`, with the token saved in `.git/config` by `actions/checkout`. A compromised npm package or Maven artifact could push to the `data` branch, which the deployed app downloads its motor and part catalogs from.
- **Fix:** two jobs. `build` is read-only, checks out with `persist-credentials: false`, deletes its seed clone after use, and uploads only the three catalog files. `publish` holds `contents: write`, needs `build`, and runs no npm or Gradle: a sparse checkout of `web/scripts/lib`, the downloaded files, Node built-ins and git. A compromised build can still produce wrong catalog data (see Open items), but it can no longer push.
- **Guard:** `web/tests/repo/ciTriggers.test.ts`, "keeps the write token away from the job that runs dependency code" (run by the `repo` gate).

### SEC-2 | MED | The weather fetch frame could be taken over by a page framing the app

- **Closed:** 2026-11-28, after 0.5.46.
- **Issue:** every Open-Meteo request goes through a hidden sandboxed frame, so the requests do not identify the app (`docs/ARCHITECTURE.md`, Open-Meteo requests). The app trusted a reply by its sender window and posted requests with target origin `'*'`. That window object stays the same when the frame navigates, and a top-level page that frames the app can navigate frames nested under it. A hostile page could swap in its own document, read every request (launch coordinates, dates, the user's Open-Meteo key) and answer with forged weather that the app would fly.
- **Fix:** the frame creates a `MessageChannel` and hands one port to the app with a per-frame nonce from a `<meta name="nonce">` tag in its `srcdoc`. The app takes the port only from the frame's window with that nonce, and all requests and replies travel over the port. A substituted document cannot know the nonce, so it never gets a port. The frame's script moved to `web/src/services/weather/anonymousFrameScript.ts` as fixed text so the CSP can allow it by hash.
- **Guard:** `web/tests/services/weather/anonymousFetch.test.ts`: a wrong nonce, a ready with no port, a ready from another window, and replies posted to `window` are all ignored; requests are never posted to a window. `web/tests/repo/openMeteoPrivacy.test.ts`: Open-Meteo requests go through the frame, and no other module names an Open-Meteo API host or swaps in a plain `fetch`.

### SEC-1 | MED | Number parsing backtracked quadratically on crafted files

- **Closed:** 2026-11-28, after 0.5.46.
- **Issue:** the decimal pattern `\d+\.?\d*` can split a run of digits many ways, so a failing match takes time proportional to the square of its length. A shared `.ork` holding a numeric tag of a million digits followed by a bad character (about 1 KB zipped, far under every archive cap) froze the tab for minutes. The same pattern read aero CSV uploads, photo settings and CSV export cells.
- **Fix:** `\d+(\.\d*)?` in `web/src/services/files/numberText.ts`, `web/src/services/flight/aeroTables.ts`, `web/src/services/design/photoSettings.ts` and `web/src/services/exports/csvCell.ts`.
- **Guard:** `web/tests/services/files/numberText.test.ts` ("refuses a long run of digits with a bad tail in linear time") and `web/tests/services/flight/aeroTables.test.ts` ("refuses a cell of a long digit run with a bad tail in linear time"), `web/tests/services/design/photoSettings.test.ts` and `web/tests/services/exports/csvCell.test.ts` ("... in linear time"): each 200k digits under one second, and each fails on the old pattern.

## Accepted risks

- **Production and the dev, beta and hotfix channels share the `astrarocket.github.io` origin.** That is how GitHub Pages serves an organization's sites. Storage, IndexedDB and Cache Storage are scoped to the origin, so a channel build can read what production stores; the per-channel key prefixes only keep the data apart. Revisit if the app starts storing anything a channel build could abuse beyond the user's own keys and designs.
- **No security headers, and no `frame-ancestors`.** GitHub Pages sends no custom headers, and browsers ignore `frame-ancestors` in a meta CSP. The fetch frame's port and nonce (SEC-2) are the defense against framing.
- **`'unsafe-eval'` in `script-src`.** The TeaVM wasm runtime builds its JavaScript interop with `new Function` on the main thread, and `web/public/capability.js` probes modern syntax the same way. The CSP's value is in blocking injected inline scripts and script from other origins.
- **The user's Open-Meteo and Esri keys are kept in localStorage.** The user enters them, and there is no server to hold them. They are kept out of settings files and saved designs.
- **Esri's legacy tile URLs with no key, and offline tile caching.** By decision. Tiles send a Referer on purpose (`docs/ARCHITECTURE.md`, Maps).
- **Runtime catalogs are trusted as served.** The app downloads its motor and part catalogs from the `data` branch through jsDelivr, and the manifest hash it checks is a cache-buster from the same place, not an integrity check. Accepted because the catalogs are data the app renders as text, never code; only the publish job of `sync-catalogs.yml` can push to `data` (SEC-3); and jsDelivr is trusted to serve the branch as it is. A compromised CDN or a push to `data` from outside that job could change flight-relevant numbers.
- **The launch site's location goes to the map tile hosts, Open-Meteo and AltimeterCloud.** Required to draw the map, fetch weather and elevation, and look up the hazards under a landing zone. The Privacy page says so.

## Open items

None.
