# AUDIT_PROMPT_SECURITY - security audit (AstraRocket)

Companion to `docs/AUDIT_PROMPT.md`. That audit covers security as one category among many, inside its folder slices. This one looks at security in depth and nothing else, across the browser app, its hosting, the build and CI, and the data pipeline that feeds the live app. Correctness, accessibility, architecture and upkeep findings are out of scope unless they are the security issue.

Paste the block below to a capable agent. Run from the repo root (`simulator/`); all paths are repo-root-relative.

---

Do a security audit of this repo: the browser app in **`web/`** (React 19 + TypeScript + Vite + three.js, a PWA with no backend), its GitHub Pages hosting, the build and CI under `.github/workflows/`, the scripts under `web/scripts/`, and the catalog pipeline that publishes the `data` branch the deployed app reads at runtime. `web/src/engine/vendor/` and `web/public/engine/` hold the engines' builds, copied from the engines' releases by `npm ci` (gitignored); do not audit them, but do audit how the app loads them and how `npm ci` gets them. The engines' own build scripts are in the [engine-java](https://github.com/AstraRocket/engine-java) and [engine-astra](https://github.com/AstraRocket/engine-astra) repos, outside this audit.

## Threat model

There is no server and no account, so the attacker never reaches a database. What matters is what an attacker can make happen in a victim's browser, or in a build that ships to every user:

- **A malicious file.** The victim opens a shared `.ork`, `.rkt`, `.eng`, `.rse`, RASAero file, aero CSV, decal image, export template or backup. Goals: run script (XSS), corrupt or exfiltrate saved designs and stored API keys, hang or crash the tab, or persist a payload that recurs on every load.
- **A hostile page.** A page the victim visits frames the app, opens it, or messages it. Goals: read requests or data, inject responses, drive the app.
- **A compromised third party.** The CDN or the `data` branch, Open-Meteo, the tile hosts, ThrustCurve, npm or Maven dependencies, GitHub Actions, the Playwright image. Goals: code execution in the app or in CI, or altered motor and part data that changes flight results.
- **A contributor's pull request.** Goals: reach a CI secret or a write token, or poison a cache or artifact that a privileged job later trusts.

Location, launch dates and the user's Open-Meteo and Esri keys are the sensitive data. Designs are the user's work; losing or silently altering them counts.

## Method

**Fan out; do not read it all in one context.** Launch one read-only agent per slice below, in parallel. Each reads every file in its slice in full and follows each untrusted value from where it enters to where it is used. Each reports findings as
`SEV | CATEGORY | file:line | issue | attack scenario (who does what, and what the victim loses) | fix | VERIFIED or REPORTED`
ranked by severity, findings only, then a short list of what it checked and found safe, then the number of files it read.

**Prove what can be proved.** A ReDoS claim comes with a timing (run the regex in Node on growing input and show the growth). A size-cap claim names the cap and the path that skips it. An injection claim names the sink and shows the value reaching it unescaped. A CI claim quotes the workflow lines. Say plainly what was read, what was run and what was not checked.

**Then synthesize.** Merge duplicates, re-read the cited lines for every HIGH and MED finding before it goes in the report (agents misquote line numbers; re-resolve each citation by content), and drop anything on the "settled" list below.

## Slices

1. **Untrusted files and stored data**: `web/src/services/{files,exports,storage,report}/**`, `web/src/services/design/**`, the import and upload components that feed them (grep `web/src/components` for `useFilePick`, `arrayBuffer`, `FileReader`, `createImageBitmap`), and the backup restore. Hunt:
   - decompression bombs and reads with no cap (`importUnpack.ts`, `importLimits.ts` and `assertImportSize` in `decodeText.ts` set the caps; find every reader of a user file that does not go through them);
   - regexes applied to file content that backtrack (every pattern of the form `\d+\.?\d*`, nested quantifiers, alternations that overlap);
   - XML text reaching the DOM as markup, `href` or `src` values from a file (`javascript:` URLs), styles built from file values;
   - prototype pollution (recursive merges, `obj[key] = value` with a key from a file);
   - values from files reaching mustache templates (`services/exports/flightPath/userTemplate.ts`), the PDF report, or CSV, KML, DXF and XML exports unescaped;
   - images whose declared size is huge (decals, custom backgrounds, freeform fin traces);
   - spreads of file-sized arrays into `Math.min`/`Math.max` or function arguments, and loops whose bounds come from a file, on the main thread;
   - stored blobs (IndexedDB, localStorage, backups) parsed and trusted as fully typed.

2. **Web platform and network**: `web/src/services/{weather,map,app,landing}/**`, `web/src/components/layout/useHelpFrame.ts`, `web/src/engine/backends/openrocket/openRocketEngine.ts` (loading only), `web/src/components/design/richText.tsx`, `web/index.html`, `web/compatibility.html`, `web/public/capability.js`, `web/vite.config.ts` (the PWA settings and the `content-security-policy` plugin). Hunt:
   - every `postMessage` and `message` listener: origin and source checks, `targetOrigin`, and what a navigated or substituted frame could do;
   - the anonymous fetch frame (`anonymousFetch.ts`, `anonymousFrameScript.ts`): its invariants are listed below; break any of them;
   - URL, query and hash parameters that drive behavior (`?compat=skip`, pasted coordinates in `coordinateText.ts`);
   - the help frame: which URLs it will load and which links it follows or opens;
   - the service worker: what it caches, whether an opaque or error response can be cached, and how long a poisoned entry would live (`CacheFirst` rules);
   - the CSP: whether every directive is as narrow as the app allows, whether every inline script is covered by a hash and nothing else is, and whether a new host or inline script added since is missing from it;
   - every external host: https only, what each request reveals (coordinates, keys, Referer, Origin), and whether keys travel in URLs that get cached or logged;
   - `target="_blank"` without `noopener`, `window.open` targets;
   - storage of the Open-Meteo and Esri keys (`services/storage/userKey.ts`) and what else on the origin can read them.

3. **Build, CI and supply chain**: `.github/workflows/*.yml`, `web/scripts/**` (`copy-engines.mjs` is the `postinstall`), the engine release tarballs `web/package.json` installs by URL, `onshape/**`, the root `push.*`, `version.*` and `pushversion.*` scripts, and `web/package.json` with its lockfile. Hunt:
   - `pull_request_target` or `workflow_run` misuse, `${{ github.event.* }}` or other untrusted text interpolated into `run:` steps, jobs or workflows without a `permissions` block, secrets reachable from fork pull requests;
   - a write token (`contents: write`, `pages: write`, `id-token: write`) in a job that also runs dependency code (`npm ci` lifecycle scripts, Gradle, upstream builds), or saved by `actions/checkout` where later steps can read it;
   - actions not pinned by commit SHA, container images not pinned by digest;
   - caches and artifacts a privileged job restores that a less trusted job could have written;
   - downloads with no integrity check (Gradle distribution, Maven artifacts, upstream sources, catalog inputs), and inputs that float instead of being pinned;
   - shell commands built from strings (`exec`, `shell: true`), and paths built from fetched data when writing files;
   - secrets committed anywhere (grep for keys, tokens, private keys, `.env` and `.npmrc` files outside `node_modules`);
   - `npm audit` and `npm audit --omit=dev` in `web/` and `website/`: report only what an attacker can reach in this app or in CI, and say why the rest is not reachable.

4. **Published data**: `.github/workflows/sync-catalogs.yml`, `web/scripts/lib/dataManifest.mjs`, `web/src/services/app/remoteData.ts`. The deployed app reads its motor and part catalogs from the `data` branch through jsDelivr and nowhere else. Hunt: who can write that branch and from which job; whether what the app downloads is checked against anything it did not download from the same place; and what a tampered catalog can do (wrong flight results, or anything reaching the DOM).

## Invariants to check, not to assume

These were established by earlier work. Verify each still holds; a regression is a finding.

- **Anonymous fetch frame.** Every Open-Meteo call goes through `anonymousGet`. The frame is `srcdoc`, sandboxed with `allow-scripts` and without `allow-same-origin`, so its requests carry `Origin: null` and no Referer or cookies; the Privacy page promises the requests do not identify the app. The frame posts `{ ready: nonce }` with a `MessageChannel` port; the app takes the port only from the frame's window with the nonce from the frame's `<meta name="nonce">`, and all requests and replies travel over that port, never `window.postMessage`. The frame fetches only `https://` URLs and caps replies at 2 MB, and the app checks the cap again. `FRAME_SCRIPT` is fixed text so the CSP can allow it by hash. A plain `fetch` to Open-Meteo anywhere in `web/src` is a finding (it sends the app's origin).
- **CSP.** Built into `index.html` and `compatibility.html` by the `content-security-policy` plugin (build only). Inline scripts are allowed by hash only. `'unsafe-eval'` and `'wasm-unsafe-eval'` are required (see "Settled").
- **Catalog sync.** `build` is read-only and checks out with `persist-credentials: false`; `publish` holds `contents: write`, needs `build`, and runs no npm or Gradle. `web/tests/repo/ciTriggers.test.ts` guards this.
- **Untrusted files.** Every reader of a user file caps its size before decoding; unzip caps output per entry and in total and limits the entry count; the decimal regexes are linear (`numberText.ts`, `aeroTables.ts`, `photoSettings.ts`, `csvCell.ts`); decals over 8192 x 8192 pixels are not decoded.
- **No markup sinks.** No `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function` in `web/src` outside `engine/vendor/`. `richText.tsx` builds React elements from a three-tag whitelist (`b`, `i`, `sup`) with no attributes.
- **Parsing.** Browser `DOMParser` does not resolve external entities, so XXE is not exploitable. `orkImport` mints node ids with `freshId()`, so parsed strings are not used as write keys.

## The record: `SECURITY.md`

`SECURITY.md` at the repo root is the durable record. Read it before starting.

- **Closures** (`SEC-1`, `SEC-2`, ...): each one is a regression check. Confirm the fix is still in place and its guard still runs; a closure that came back is a finding under this run's ID, citing the `SEC-` ID it reopens.
- **Accepted risks**: not findings. Do not report them unless a change makes one materially worse, and say what changed.
- **Open items**: report each under this run's ID with its current state. Do not re-derive them as new discoveries.

## Reporting bar

- **HIGH**: script execution in the victim's origin, a write token or secret reachable by untrusted code, or a pipeline that lets a third party change what every user downloads.
- **MED**: reading or forging a user's data or requests from another origin, a crafted file that persists a crash or hang across reloads, or a realistic crafted file (small, shareable) that hangs the tab.
- **LOW**: defense in depth, or a real issue that needs an unlikely precondition.
- **Absurd scales.** A case that needs a crafted file at an absurd size or count is LOW at most. Say so plainly and give the cheap guard in one line; do not inflate it.
- A run that finds nothing at MED or above says so. A short report is the goal.
- No style findings, no theoretical issues without a sink, no "consider adding" without an attack.

## Fixes

A fix ships with a test that fails without it: the hostile input itself (the crafted string, file, message or workflow shape) asserted to be refused, bounded or ignored. Timing tests use a generous bound and an input large enough that the old code would blow it many times over. A CI fix gets a check in `web/tests/repo/` that reads the workflow and fails if the protection is removed. Every change then goes through `docs/AUDIT_PROMPT_CHANGES.md` before it is called done.

When a finding is fixed, add it to `SECURITY.md` under Closures with the next `SEC-` ID, newest first: severity, date closed, version, the issue as an attack, the fix, and the guard by path (or "None", which also goes under Open items). Move a fixed open item up the same way. Code comments and test titles never cite `SEC-` IDs; the record points to the code, not the reverse.

## Output

Overwrite `docs/AUDIT_SECURITY.md`. Date-stamp it. Do not edit `SECURITY.md` in the audit run itself; it changes only when a fix lands. Lead with a table of totals by severity and slice. Give each finding an id (`S1`, `S2`, ...), a severity, a VERIFIED or REPORTED tag, `file:line`, the attack scenario and the fix. Follow with a "checked and found safe" section per slice, so the next run knows what was covered. End with a recommended order of attack that front-loads small verified fixes.
