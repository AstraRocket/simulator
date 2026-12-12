# Security audit (2026-11-29)

Run against `docs/AUDIT_PROMPT_SECURITY.md`, with `SECURITY.md` as the record (closures SEC-1 to SEC-13, the accepted risks, no open items). Four read-only agents, one per slice. Every HIGH and MED citation below was re-read by content, and its timing was rerun, before it went in.

Nothing is HIGH. Two MEDs, both crafted files that hang the tab once. Neither one persists across a reload. Every closure is still in place, and every guard file it names exists. No accepted risk got worse.

## Totals

| Slice | HIGH | MED | LOW |
|---|---|---|---|
| 1. Untrusted files and stored data | 0 | 2 | 4 |
| 2. Web platform and network | 0 | 0 | 1 |
| 3. Build, CI and supply chain | 0 | 0 | 2 |
| 4. Published data | 0 | 0 | 1 |
| **Total** | **0** | **2** | **8** |

S3 is reachable from slice 1 (a backup) and from slice 4 (a catalog). It is counted once, under slice 1.

## Findings

### S1 | MED | VERIFIED | Quadratic motor-name matching on a crafted `.ork`

- **Where:** `web/src/services/motors/motorDb.ts:282-294` (`shrink` and `stripped` in `matchCatalogMotor`). The value enters at `web/src/services/files/ork/importConfigs.ts:138` (`<designation>`, no length cap) and reaches the matcher at `web/src/services/files/loadOrk.ts:185`.
- **Issue:** `stripped` is built before any match tier runs. `shrink` removes one `-` or `_` segment per pass with `replace(/[-_][^-_]*$/, '')` over the whole string, and pushes two full-length copies each pass. Time and memory are both O(L^2) in the designation length.
- **Attack:** an attacker shares a `.ork` whose motor `<designation>` is `H-` repeated. 100k characters deflate to about 170 bytes, far under every archive cap. Opening the file freezes the tab for about 16 s at 2.8 GB RSS. Past 200k characters it runs for minutes or the tab runs out of memory, and the victim loses unsaved work in that session.
- **Proof:** a verbatim port in Node gave 10k chars 142 ms, 20k 507 ms, 40k 1559 ms (rerun for this report). The agent's run gave 100k 15.8 s at 2815 MB RSS.
- **Fix:** cap the designation at import (real ones are under about 40 characters; 256 is generous) and stop `shrink` after a few segments (about 8). Test: a 200k-character designation imports in under 1 s.
- **Status:** fixed 2026-11-29 as `SEC-14`: `matchCatalogMotor` returns no match past 256 characters. Pinned by `web/tests/services/motors/motorDb.test.ts` ("gives up at once on a name far longer than any motor").

### S2 | MED | VERIFIED | Fin image trace hangs on a comb-pattern image

- **Where:** `web/src/services/design/finImage.ts:93-121` (`simplify`), called at `:167`. The cap is `MAX_TRACE_EDGE` at `:124`. It runs on the main thread from `web/src/components/design/FreeformFinActions.tsx:51`.
- **Issue:** `MAX_TRACE_EDGE = 1200` bounds the pixel size but not the length of the traced outline, and `simplify` grows faster than linearly in the outline (a triple loop). A comb image at 1200 x 1200 traces to about 1.4M points.
- **Attack:** an attacker shares a small comb-pattern PNG as a "fin outline". The victim uses Import image on a freeform fin, and the tab freezes for more than two minutes. Nothing is saved, so a reload recovers.
- **Proof:** the real `finImage.ts` under Node strip-types on a comb image gave 100 px 79 ms, 200 px 702 ms, 400 px 5.1 s, 800 px 46 s, 1200 px 139 s.
- **Fix:** refuse an outline over about 20k points before `simplify` with a `FinImageError`, or switch to linear Douglas-Peucker. Test: a 1200 x 1200 comb is refused, or finishes, in under 1 s.
- **Status:** fixed 2026-11-29 as `SEC-15`: the trace stops past 20,000 distinct pixels with `FinImageError('tooComplex')`. Distinct, not raw, because a fin one row tall retraces itself to the step limit over a few hundred pixels. Pinned by `web/tests/services/design/finImage.test.ts` ("refuses a comb of one-pixel teeth quickly").

### S3 | LOW | VERIFIED | Motor curves with no sample cap crash the motor detail view

- **Where:** `web/src/components/sim/MotorDetail.tsx:72` and `:206` spread `samples` into `Math.max(...)` during render. Two inputs skip `MAX_CURVE_SAMPLES` (20k, `curveFinalize.ts:3`), which `engParser.ts:73` and `rseParser.ts:72` enforce:
  - catalog rows (`isCatalogMotor`, `web/src/services/motors/motorDb.ts:108-109`; the pipeline's `web/scripts/lib/motorRow.mjs:60-65` copies whatever ThrustCurve returns);
  - restored backups (`web/src/services/storage/backup.ts:191` to `isCustomMotor` and `isThrustSampleArray` in `web/src/services/motors/motorStore.ts:44-56,81-98`, which also skip `MAX_THRUST_N`).
- **Attack:** the victim restores an attacker's backup holding a motor with 200k samples. Or, given a tampered catalog (the accepted-risk precondition), a curve of 150k samples (about 2.2 MB of JSON, under the 32 MB catalog cap). The motor persists in IndexedDB, or in the service worker's StaleWhileRevalidate entry, and showing it throws `RangeError` every time. The entry needs a crafted backup the victim chooses to restore, or a compromised catalog, so this is LOW.
- **Proof:** in Node, the spread works at 100k elements and throws at 150k.
- **Fix:** add `samples.length <= MAX_CURVE_SAMPLES` (and the thrust ceiling) to `isThrustSampleArray` and `isCatalogMotor`, and replace the two spreads with a loop.

### S4 | LOW | VERIFIED | Quadratic duplicate-point removal on catalog curves

- **Where:** `web/src/services/motors/curveFinalize.ts:39-45` calls `splice` inside a loop. Catalog curves reach it with no length cap at `web/src/services/motors/motorSpec.ts:38` (picking a motor to fly), `web/src/components/sim/MotorDetail.tsx:56-58` (every curve offered when "hide similar" is on) and `web/src/services/motors/motorCombine.ts:42`.
- **Attack:** needs a tampered catalog (accepted risk) holding a curve of repeated points. Picking or viewing that motor hangs the tab: 100k points 7.6 s, 200k 21.5 s (about 1.2 MB).
- **Fix:** the sample cap from S3 covers this (20k points take about 0.3 s). Filtering into a new array makes it linear.

### S5 | LOW | REPORTED | Import notes grow without limit and are kept with the design

- **Where:** `web/src/services/files/ork/importConfigs.ts:82` (`captureOverrides` adds to `ctx.notes` for every config and node); `web/src/services/files/ork/importReaders.ts:482` (`ctx.ignored` grows with every distinct unknown tag); rendered with no cap at `web/src/components/canvas/LoadedBanner.tsx:25,81`.
- **Attack:** 256 configs times 1000 recovery parts, each with an unknown `<deployevent>`, give about 256k notes from a file that compresses well. They are stored in `loadedMeta`, rendered as 256k list items on every load and stringified again by every autosave, so the tab stays sluggish until the design is deleted. This needs a file at the extreme of every count cap.
- **Fix:** dedupe identical notes and cap the list (the first 50 and "and N more"). Cap `ctx.ignored` the same way.

### S6 | LOW | VERIFIED | Quadratic scan of a custom expression from a file

- **Where:** `web/src/services/flight/expressionVocabulary.ts:100-112` (`appliesLate`), on text from `web/src/services/files/ork/dataTypes.ts:12` (no length cap). It runs on every render at `web/src/components/sim/ExpressionFormulaField.tsx:59`.
- **Attack:** a shared `.ork` carries a custom expression of `+rms(` repeated 40k times (200k characters). When the victim opens that expression in Custom expressions, each render freezes for about 13 s (25k 138 ms, 50k 459 ms, 100k 1.9 s, 200k 13 s). It takes an absurdly long formula plus a deliberate click, so it is LOW.
- **Fix:** cap expression length at import (4096 characters).

### S7 | LOW | REPORTED | Two image decodes have no pixel cap

- **Where:** `web/src/components/design/FreeformFinActions.tsx:51` (`createImageBitmap(file)` decodes the full image before `traceSize` shrinks it); `web/src/components/canvas/photo/customBackground.ts:42-46` (custom background, no byte cap and no pixel cap). `web/tests/repo/userFileReads.test.ts` misses the second, because its raw-read patterns do not include `createObjectURL` plus `Image`.
- **Attack:** a small PNG declaring 30000 x 30000 pixels (about 3.6 GB decoded) crashes the tab once. Neither path is persisted.
- **Fix:** check `naturalWidth * naturalHeight` after load as `decalTexture.ts:26` does (or pass resize options to the first `createImageBitmap`), and call `assertImportSize` in `customBackground`.

### S8 | LOW | REPORTED | A framing page can kill the weather frame for the life of the tab

- **Where:** `web/src/services/weather/anonymousFetch.ts:57`, `:74` and `:80`. After the port is handed over, `frame` is cleared only on the 5 s start timeout, so nothing notices if the port dies later.
- **Attack:** a hostile page frames the app, waits for the port handoff, then navigates the hidden fetch frame. The original document dies and takes the port with it. Every later Open-Meteo call (weather, place search, elevation, Landing terrain) times out after 12 s until reload. No data is read or forged (the nonce holds). This needs the victim to use the app inside a hostile frame, where the framer can already cover the UI.
- **Fix:** on a reply timeout, remove the frame and set `frame = null`, so the next request builds a new frame and nonce.

### S9 | LOW | VERIFIED | Deploy build jobs hold `pages: write` and `id-token: write`

- **Where:** `.github/workflows/deploy.yml:20-23` and `.github/workflows/channel-deploy.yml:52-55` set `contents: read`, `pages: write` and `id-token: write` at the workflow level, so the build job gets them too. That job runs `npm ci` for `web/` (`deploy.yml:49`) and `website/` (`:77`) and both builds. Its `actions/checkout` (`deploy.yml:39`, `channel-deploy.yml:83`) has no `persist-credentials: false`, and `deploy.yml:59` passes `GITHUB_TOKEN: ${{ github.token }}` to a step after `npm ci`.
- **Attack:** a compromised npm install script can read the token and mint OIDC tokens for the repo. It gains little: the same code already writes `web/dist`, which is what gets deployed, and no cloud in the repo trusts this repo's OIDC subject. Defense in depth.
- **Fix:** make the workflow-level permissions `contents: read`, and put `pages: write` and `id-token: write` on the deploy job alone (it runs only `actions/deploy-pages`). Add `persist-credentials: false` to both build checkouts. Extend `web/tests/repo/ciTriggers.test.ts` to hold this.

### S10 | LOW | VERIFIED | 214 lockfile entries have no `integrity`

- **Where:** `web/package-lock.json` (for example `node_modules/@babel/runtime`). 214 entries have neither `resolved` nor `integrity`. 72 of them ship in the app, among them `jspdf@4.2.1`, `mustache@4.2.0`, `fflate@0.8.3`, `three-stdlib@2.36.1` and `core-js@3.50.0` (which has an install script). `website/package-lock.json` has no entries missing either field.
- **Attack:** `npm ci` in `deploy.yml:49` cannot check those tarballs against the lock, so it trusts the hash the registry serves. If one of those exact versions were swapped at the registry, deploy would ship it to every user with no `EINTEGRITY` failure. A registry-side compromise is unlikely, so LOW.
- **Fix:** regenerate the lock with a clean `node_modules` and npm cache so every entry gets `resolved` and `integrity`. Add a `web/tests/repo/` check that every non-link, non-bundled entry has `integrity`.

## Notes on the record

- SEC-3 in `SECURITY.md` says a compromised build "can still produce wrong catalog data (see Open items)", but Open items reads "None", and the "Runtime catalogs are trusted as served" risk names only the CDN and pushes from outside the publish job. The deploy job builds and ships the app's JavaScript from the same dependency set, so this residual risk adds nothing new. Only the cross-reference is stale.
- ThrustCurve data: `web/scripts/lib/rankCurves.mjs:3` ranks `user`-source sim files last, but `motorRow.mjs:61-65` still publishes them. For a motor with no cert or manufacturer file, a curve a ThrustCurve user contributed becomes `curves[0]`, the curve the app flies, and the weekly sync publishes it without review. This is the catalog's data model, and the desktop app uses the same source. Its strings reach the DOM only as text, and the S3 cap bounds the crash side. Not checked against ThrustCurve.

## npm audit

| Run | critical | high | moderate | low |
|---|---|---|---|---|
| `web/` | 0 | 1 | 12 | 1 |
| `web/ --omit=dev` | 0 | 0 | 0 | 0 |
| `website/` | 0 | 1 | 0 | 0 |
| `website/ --omit=dev` | 0 | 0 | 0 | 0 |

None of these is reachable. They are all dev or build tools, and they only ever see input from the repo.

- **`brace-expansion` (high, `web/`):** reached through `minimatch` under eslint and jake. The patterns are the repo's own globs.
- **`minimatch`, `glob`, `workbox-build`, the typescript-eslint chain, `fast-uri` (moderate, `web/`):** lint and the PWA build only, on repo config and sources.
- **`serialize-javascript` (low, `web/`):** used by `@rollup/plugin-terser` in `workbox-build` to serialize the service worker config written in `vite.config.ts`. No attacker value is serialized.
- **`undici` (high, `website/`):** pulled in through `cheerio` under `@easyops-cn/docusaurus-search-local`. The plugin parses the site's own built HTML and never calls cheerio's fetch helpers.

## Checked and found safe

### Slice 1: untrusted files and stored data

**Size caps before decoding.** Every reader of a user file caps the size first:
- `fileSlice.ts:130`, `DecalFields.tsx:83`, `FreeformFinActions.tsx:49` and `CustomExpressionsDialog.tsx:68` call the check directly;
- `BackupDialog.tsx:69`, `useExportTemplates.ts:52`, `AeroTableRows.tsx:84`, `useWindLevels.ts:88` and `motorDb.ts:161-162` go through `readFileText` or `assertImportSize`;
- `decodeText.ts:41` checks again, and `designFile.ts:36` checks string input.

The only gap is `customBackground` (S7).

**Unzip** (`importUnpack.ts`):
- it counts inflated bytes per entry and in total (`:116-132`, limits at `importLimits.ts:14-18`);
- it caps the entry count while streaming (`:121`) and from the directory (`:181`);
- it caps gzip members at 4 (`:75`);
- the stall guard is at `:48-62`.

**Regexes.**
- The four SEC-1 decimal patterns are `\d+(\.\d*)?` (`numberText.ts:18`, `aeroTables.ts:152`, `photoSettings.ts:164`, `csvCell.ts:5`), and their linear-time tests are present.
- These are also linear: `decodeText.ts:24`, `importUnpack.ts:262`, the CSV trigger patterns, `windProfileCsv`, `engParser`, and `rseParser.ts:32`.

**Images.** Decals: `decalTexture.ts:12,26` refuses anything over 8192 x 8192 before `decode()`. Every decal decode goes through `decalImage`, and the guard test is present (SEC-6).

**No markup sinks.**
- There is no `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function` or `document.write` in `web/src` outside `engine/vendor/`.
- The only `srcdoc` is the app's own fetch frame.

**Ids and pollution.**
- `orkTree.ts:6` `freshId()` is a uuid. It is used at `importReaders.ts:47,499` and `rktImport.ts:175,267,798`.
- Lookups use own properties or Maps.
- `orkBays.ts:107` is followed by a whitelist check.

**Exports.**
- Mustache escaping is chosen per extension (`userTemplate.ts:7-30`), and template output is downloaded, never rendered.
- CSV goes through `csvField` and `neutralizeFormula`.
- DXF text is folded to ASCII with control characters replaced.
- XML and SVG use `escapeXml`.
- File colors are validated.

**Loop bounds from files are capped:**
- components 1000 and instances 20k;
- fin points 10k;
- configs 256 and simulations 1000;
- nesting depth 29;
- fin count 8.

**Stored data.**
- Workspace, design library, `JsonListStore` validators and settings are shape-checked.
- Backup decals are re-sniffed, capped and rehashed.
- Saved parts pass `repairNode`.
- Backups carry no API keys.

**Closures.**
- SEC-5: `aeroTables.ts:225` uses a loop, and its 300k-row test is present.
- SEC-7: the size checks are in place, and `userFileReads.test.ts` is present.

### Slice 2: web platform and network

**Anonymous fetch frame (SEC-2).**
- The frame is `srcdoc` with `sandbox="allow-scripts"` only (`anonymousFetch.ts:61,66`). The nonce is 16 random bytes (`:51-54`).
- The app takes the port only when the sender is the frame's window, the nonce matches and a port is present (`:71`), and then it removes the listener (`:73`).
- Requests and replies travel only over the port (`:74,118,133`).
- `https://` is checked by the app (`:112`) and by the frame (`anonymousFrameScript.ts:37`).
- The frame fetches with `credentials: 'omit'`, `no-referrer` and `no-store` (`:44`).
- The 2 MB cap is checked against content-length and against streamed bytes (`:16,25`), and the app checks it again (`anonymousFetch.ts:42`).
- `FRAME_SCRIPT` is fixed text, and its hash matches the deployed CSP.

**No plain Open-Meteo fetch.**
- `getJson` uses `transport ?? anonymousGet` (`openMeteo.ts:402`).
- `setWeatherTransport` and `fetchImpl` have no production callers.
- The Open-Meteo hosts appear only at `openMeteo.ts:9-16`.

**CSP (SEC-4).**
- In `contentSecurityPolicy.mjs:25-48`, `script-src` has no host and no `'unsafe-inline'`. `object-src` is `'none'`, and `base-uri` and `form-action` are `'self'`.
- The deployed `index.html` and `compatibility.html` carry the meta tag before every script. Their inline scripts (2 per page) and the frame script are all hashed, with no extra hashes.
- Every host the app loads is allowed, and nothing extra is.

**Other web platform checks.**
- `richText.tsx:6`: only `b`, `i` and `sup` are allowed, with no attributes.
- Message listeners: the frame hello is the only `window` listener. The service worker build query uses a private `MessageChannel` (`swBuild.ts:10-17`).
- URL parameters: `?engine=` accepts only `wasm` or `js` (`openRocketEngine.ts:246-247`), and `?compat=skip` only skips the redirect (`index.html:34`). The engine loads fixed same-origin URLs. `coordinateText.ts` regexes are bounded and linear, with `decodeURIComponent` inside try/catch.
- Help frame: it loads only `BASE/docs/...` (`helpDocs.ts:221-225`) and follows only same-origin links under the docs root (`:269-287`). Other links open with `noopener,noreferrer` (`useHelpFrame.ts:114`). The docs search plugin escapes its output.
- Links: every `target="_blank"` has `noreferrer`. `window.open` in `FileMenu.tsx:206` passes `noopener`. Contributor links must be `https://github.com/<login>` (checked by `sync-contributors` and again in the About dialog).
- Service worker: only status 200 is cached, except Esri tiles, which also allow 0. Tile and texture loads use CORS. The Esri token is stripped from the cache key (`vite.config.ts:521-525`). The CacheFirst routes are same-origin with content-hashed engine names.
- Keys: they are kept in localStorage under `nsKey` (`userKey.ts:23-28`), outside settings and designs. The Open-Meteo key travels only through the frame.

### Slice 3: build, CI and supply chain

**Catalog sync (SEC-3).**
- The workflow default is `contents: read` (`sync-catalogs.yml:57-58`).
- `build` is `contents: read` (`:77-78`), checks out with `persist-credentials: false` (`:85`), removes its seed clone (`:130`) and uploads three files (`:197-205`).
- `publish` has `needs: build` (`:208`) and `contents: write` (`:214-215`), uses a sparse checkout of `web/scripts/lib` with `persist-credentials: false` (`:217-220`), and runs no npm or Gradle. Its setup-node has no cache.
- Guard: `ciTriggers.test.ts:141-161`.

**Other closures.**
- SEC-8: `githubUrls.mjs:15,21-24,27-31`, used at `sync-contributors.mjs:44,50` and `sync-examples.mjs:45`. The guard is present.
- SEC-9: the images are pinned by digest (`gates.yml:179`, `e2e-full.yml:28,101`). All 9 actions are pinned by SHA, and each SHA matches its tag on the GitHub API. Guards: `ciTriggers.test.ts:61-78`.
- SEC-10 and SEC-12: `dependency-audit.yml` is read-only, uses `persist-credentials: false` and runs `npm audit --omit=dev` (`:54`). `dompurify` is 3.5.0, and the `website/package.json:48-53` overrides are present.
- SEC-13:
  - `gradle-pins.mjs:9-12` matches Gradle's published checksums (fetched from services.gradle.org), and the committed wrapper jar matches.
  - `gradle-exec.mjs:18` checks the wrapper on every launch.
  - `build-openrocket.mjs:45-50` checks upstream's jar and writes its checksum.
  - All three `verification-metadata.xml` files verify by SHA-256, with no trusted artifacts.
  - Upstream does not turn verification off at the pinned commit.

**Triggers and interpolation.**
- There is no `pull_request_target` and no `workflow_run`.
- Every workflow has a `permissions` block.
- No `github.event.*` text reaches a `run:` step.
- The `channel-deploy.yml` input goes through `env` and is checked against a fixed list (`:76-81`).

**Caches, downloads and processes.**
- Caches: the PR-scoped `actions/cache` entries are never restored by a privileged job, and the setup-node cache keys differ between deploy and sync.
- Downloads: upstream OpenRocket is fetched by commit SHA, and ThrustCurve by https on a fixed host with a 64 MiB cap (`thrustcurveHttps.mjs:11,51`). Example file names are reduced to safe characters.
- Processes: everything uses `execFileSync` or `spawn` with argv arrays. The one `shell: true` (`build-openrocket.mjs:74`) runs on Windows only, with fixed arguments.

**Secrets and lock sources.**
- Secrets: no `.env`, `.npmrc`, `.netrc`, key or keystore files outside `node_modules`, and no token patterns match.
- Every lock entry resolves to `registry.npmjs.org`. The only install scripts are `core-js`, `fsevents` and `@swc/core`.
- The root `push.*`, `version.*` and `pushversion.*` scripts are local helpers with no outside input. `onshape/**` runs in no CI job.

### Slice 4: published data

**Who can write `data`.** Only `publish` holds the token (above), and no other workflow pushes to `data`. The triggers (push to master on fixed paths, schedule, dispatch) cannot be started by a fork pull request.

**The publish job.**
- It copies the artifact files under fixed names (`:261`) and rebuilds the manifest from the repo's own `dataManifest.mjs` (`:263`).
- The summary step only parses JSON (`:297-312`).
- All paths it writes are fixed.

**App fetch.**
- `remoteData.ts:139` uses a fixed base URL with an encoded hash.
- The 32 MB cap counts bytes actually received (`fetchProgress.ts:27`).
- A body with the wrong shape fails its check and is not memoized (`remoteData.ts:171`, `componentDb.ts:275`).

**Pollution.** A `__proto__` key in `manifestCatalogs` (`remoteData.ts:90-94`) changes only a local object. `catalogRow` strips `patch`, `custom` and `id` (`componentDb.ts:254-258`), and `catalogPatch` maps each field explicitly (`treeEdit.ts:305-409`).

**DOM.**
- No catalog string reaches markup, a style or a regex. `filterMotors` uses `includes` (`motorDb.ts:238`).
- The only href built from catalog data is a fixed ThrustCurve host with each segment encoded (`MotorDetail.tsx:77`).
- `exhaustIdFor` maps to a fixed set of looks (`exhaust.ts:94-99`).

**Caching.** The manifest is NetworkFirst, and catalogs are keyed by `?v=hash`, so a fixed publish loads a new URL. `catalogSeen` is shape-checked on read (`catalogUpdates.ts:19-23`).

## Not checked

- **Run:** no tests and no builds; no guard test was run. What was run: `npm audit` (four runs), Node timing scripts, and HTTPS fetches of the deployed pages, `sw.js`, Gradle checksums, action tags and upstream files.
- **Slice 1:** the pure-geometry modules (`autoRadius`, `treeEdit`, `solidMesh`, `threeMf`, `meshValidate`, `markingSection`, `pdfPage`) were covered by grep for regexes, spreads, sinks and file-sized loops, not read in full.
- **Slice 2:**
  - `magneticDeclination.ts`, `geodesy.ts` and the landing math were covered by grep only.
  - `openRocketEngine.ts` was read for loading only (`:95-294`).
  - `compatibility.html` was covered by grep for sinks.
  - The SEC-11 locale text was not re-read.
- **Slice 3:**
  - about 35 `web/scripts` and `engine-java` helpers (`check-*`, `e2e-*`, `sync-components`, `sync-*-digests`, `sync-materials`, `diff-motors`, extract and provision) were covered by grep for exec, spawn, shell, fetch, writeFile and http sinks, not read in full;
  - not checked: setup-java's Temurin download, setup-node's Node download, and the actions referenced inside composite actions.
- **Slice 4:**
  - not checked: the live jsDelivr manifest, and the ThrustCurve claim in the record notes;
  - `sync-motor-digests.mjs`, `sync-preset-digests.mjs` and `check-catalog-digests.mjs` were not read in full (they run in the read-only build job and write fixed paths).

## Recommended order

1. **S1:** cap the designation length at import and the `shrink` segment count. Two lines and a timing test; it closes the easiest shareable hang.
2. **S3 and S4:** add the `MAX_CURVE_SAMPLES` check to `isThrustSampleArray` and `isCatalogMotor`, and replace the two `Math.max` spreads with a loop. One check covers the backup, the catalog and the quadratic `splice`.
3. **S6:** cap expression length at import.
4. **S2:** refuse an outline over about 20k points before `simplify`, with a comb-image test.
5. **S7:** add the pixel check and `assertImportSize` to `customBackground` and the first fin bitmap, and extend `userFileReads.test.ts` to find `createObjectURL` plus `Image`.
6. **S9:** move `pages: write` and `id-token: write` to the deploy job, add `persist-credentials: false`, and add a repo check.
7. **S8:** on a reply timeout, drop the frame.
8. **S5:** dedupe and cap import notes.
9. **S10:** regenerate `web/package-lock.json` with integrity on every entry, and add a repo check.
