# AstraRocket - Developer Guide

> How to build the project, run it, and submit a change. Internal documentation: it assumes a
> source checkout, so it lives in the repo rather than in the app's Help.

This repo is the **web app** (`web/`) and its Help site (`website/`). The two engines it runs live in their own repos and reach the app as GitHub releases: the **OpenRocket engine** ([engine-java](https://github.com/AstraRocket/engine-java)), compiled to WebAssembly + JavaScript by TeaVM, and **astra** ([engine-astra](https://github.com/AstraRocket/engine-astra)), the project's own engine, a Rust kernel compiled to WebAssembly. This page is how to build the app, run it and submit a change; each engine's README covers building and testing that engine.

- **[Architecture & internals](./ARCHITECTURE.md)** - how it all fits together: the extracted engine, the WASM/JS build pipeline and backend selection, threading (the simulation Web Worker), and the motor / material / component / `.ork` data flows.
- **[Contributing](../CONTRIBUTING.md)**: reporting bugs, suggesting features, translating, and the docs.
- **[Dependencies](./DEPENDENCIES.md)** - the npm version policy, and why a package is deliberately held back from its latest (read this before "fixing" anything `npm outdated` flags).

## Project layout

The parts:

- **`web/`** - the app: **Vite + React + TypeScript + Tailwind CSS**. This is where the vast majority of contributions happen (UI, 2D/3D views, `.ork` import/export, editor, simulation setup).
  Colors come from the semantic tokens in `web/src/index.css` (`bg-surface`, `text-ink-muted`, `ring-line/10`, `text-accent-300`, `text-warn-400`), never a Tailwind palette class such as `bg-slate-800`. A color set in code (an SVG `stroke`, a gradient stop, an inline style) uses `token('name')` from `web/src/components/common/colorTokens.ts`, and the name is defined on `:root` in `index.css`. The 3D views read `scene-*` tokens through `useSceneColors()` (`web/src/components/canvas/rocket3d/sceneColors.ts`), because three.js and a canvas need a value rather than a variable; the schematic draws with `sch-*` tokens on screen, and `PRINT_COLORS` in `services/exports/schematicExport.ts` gives each its color in a downloaded SVG. Hex colors are kept only where the color is not the interface's: part paint, the motor flame, file formats and print output. `tests/colorTokens.test.ts` enforces all three. The themes are those tokens with other values: dark is the base `:root` block, and light and daylight are `:root[data-theme='light']` and `:root[data-theme='daylight']` blocks below it, which may only set tokens the base defines (`tests/services/app/theme.test.ts`). `services/app/theme.ts` turns the setting into the `data-theme` attribute and the `theme-color` meta; an inline script in `index.html` sets the attribute before the first paint, and `main.tsx` applies it again. A new color token needs a value in the base block, and in the light blocks when the dark value does not read on white.
- **`website/`** - the Help site (Docusaurus), in English and Spanish.
- **[engine-java](https://github.com/AstraRocket/engine-java)** - OpenRocket's physics `core`, extracted and compiled by **TeaVM** to **WebAssembly + JavaScript**. The app loads its release, installed by `npm ci` (WASM by default, JS as a fallback), through the typed wrapper `web/src/engine/backends/openrocket/openRocketEngine.ts`.
- **[engine-astra](https://github.com/AstraRocket/engine-astra)** - astra, AstraRocket's own engine: a Rust kernel compiled to WASM, behind the same contract ([ENGINE.md](./ENGINE.md)). The app's loader for it is its own code (`web/src/engine/astra/kernel.ts` and `design.ts`), and the engine contract types are `web/src/engine/types.ts`. Building, testing and the kernel's rules are in [engine-astra's README](https://github.com/AstraRocket/engine-astra#readme). Users pick it in Settings ▸ Simulation ▸ Engine; the default stays OpenRocket. `npm run contract`, `npm run score:astra` and `npm run compare:astra` (astra against OpenRocket over every `.ork` in the repo) check it against OpenRocket; `E2E_ENGINE=astra npm run gate:e2e` runs the end-to-end suite on it.

For the full architecture - engine build pipeline, WASM/JS backend selection, threading (the sim Web Worker), and the motor/materials/`.ork` data flows - see **[Architecture & internals](./ARCHITECTURE.md)** in the repo.

## Getting started

**Requirements**

- **Node 24+** (npm ships with Node) - for the web app and the catalog tools. Running, building and testing the app needs nothing else: no Rust and no JDK.
- **Only for the catalog tools and the desktop checks:** a **JDK** (Temurin **21**; CI pins 21.0.12) and an [engine-java](https://github.com/AstraRocket/engine-java) checkout. `npm run openrocket:build`, `sync:components`, `sync:motor-digests`, `sync:preset-digests`, `check:ork`, `check:fields` and `npm run check -- desktop helpers` use the checkout named by `ENGINE_JAVA`, or else a sibling folder `<simulator>/../engine-java` (`web/scripts/lib/engineCheckouts.mjs`). Most contributors never need this; the catalogs are committed.
- **Only if you change an engine:** that engine's repo and its own requirements (a JDK for engine-java, [rustup](https://rustup.rs/) for engine-astra), as its README describes.

**Install** - `web/` and `website/` (the Help site, which `npm run docs:build` builds) have npm dependencies:

```bash
cd web
npm install
cd ../website
npm install
```

**Before you push** (from `web/`), run one command:

```bash
npm run check
```

It covers `npm run build`, `npm run test` and `npm run test:e2e`, so there is no need to run those as well, and adds what they leave out: format, spell, knip, dupes, the repo checks and the docs typecheck, which CI gates too. After a change to the `.ork` or `.rkt` writer, an importer or the catalogs, also run `npm run check -- desktop helpers`. Every step runs even after one fails, and a pass/fail table comes at the end. The steps are listed below under `npm run test:<step>` and `npm run typecheck:docs`.

**Run the app** (from `web/`):

```bash
npm run dev          # dev server with hot reload - prints a local URL
npm run build        # typecheck (tsc) + lint + production build; part of check
npm run preview      # serve the production build locally
npm run test         # Vitest: every test under tests/ but tests/repo (unit, component and
                     # .kernel.test.ts); the `unit` step of check
npm run test:watch   # Vitest in watch mode while developing
npm run gate:e2e     # Playwright end-to-end tests against a fresh production build on port 5180
                     # (run `npx playwright install chromium` once first; nothing installs the browser for you)
                     # A local run is below-normal priority with 4 workers; E2E_WORKERS=8 for more.
                     # On Windows it draws with the GPU; E2E_SWIFTSHADER=1 draws in software, as CI does,
                     # to reproduce a 3D test that passes locally and times out in CI.
npm run test:e2e:sections # the same suite one section at a time (shell, design, aero, motors, simulation,
                     # results, tools, files, a11y), then the offline-data, offline-help and update
                     # checks as steps; a report after each and a table at the end.
                     # `-- --skip a11y,update`, `-- --only aero,motors`, `-- --list`; Playwright
                     # options after a second `--`. Sections and steps live in
                     # scripts/lib/e2eSectionList.mjs.
npm run check        # THE ONE TO RUN BEFORE YOU PUSH, in place of build, test and
                     # test:e2e: every test and check in the project (all unit tests,
                     # all e2e, the offline and update checks, format, spell, knip,
                     # dupes, the repo checks, the docs typecheck), then one pass/fail
                     # table. A step whose prerequisite is missing (desktop and helpers
                     # need `npm run openrocket:build`) is SKIP in the table, with the
                     # command that sets it up; named on its own, it stops the run.
npm run check -- desktop helpers # only when named, after a change to the .ork or
                     # .rkt writer, an importer or the catalogs. desktop opens the
                     # files the app saves in desktop OpenRocket and compares every
                     # part read back with what the app's kernel flies; helpers
                     # compiles the Java helpers. Both need a JDK and
                     # `npm run openrocket:build`, once and after each engine-java pin.
npm run check -- <step> ... # only those steps, e.g. `npm run check -- repo desktop`
npm run test:<step>  # one step of check: types, lint, build, format, spell, knip,
                     # dupes, unit, repo, desktop, helpers, e2e
npm run typecheck:docs # the docs step of check: `npm run typecheck` in website/
npm run test:coverage # the unit suite with coverage and its floors. `check` leaves it
                     # out, since it repeats the unit suite; `npm run check -- coverage`
                     # runs it as a step.
npm run test:quick   # the fast pass while you work, by hand or for an AI assistant:
                     # typecheck, lint and the unit suite, with no build, so it is safe
                     # during an e2e run. It does not replace check before a push.
npm run metrics      # the figures docs/CODE_QUALITY.md grades on: function size, complexity,
                     # non-null assertions, casts, and the functions over each limit
npm run dupes        # jscpd copy-paste check over src (see below); part of check
npm run openrocket:build # clones and builds the OpenRocket commit engine-java is
                     # extracted from, into .openrocket-build in the engine-java
                     # checkout, by running that checkout's build-openrocket.mjs.
                     # ~350 s, which is why it is not a CI gate and you run it by hand.
```

`npm run dupes` runs jscpd with `web/.jscpd.json`. It scans the TypeScript and TSX under `web/src` and fails on any repeated block of at least 45 tokens and 5 lines (the reported duplication threshold is 0%), so a copied helper, formula, parser step or option list fails the gate before the two copies can drift apart. Below that size, the repeats are JSX table and chart boilerplate. What it leaves out, and why:

- `web/tests`: fixtures and parallel test cases repeat by design, and a scan of them reports hundreds of clones.
- `src/engine/vendor` (the downloaded engine build) and `*.d.ts` (declarations mirror the engine's parallel signatures and hold no logic).
- Import blocks (`ignorePattern`): two files importing the same modules is not duplicated logic.

When it fails, move the shared code into one function, component, type or constant and call it from both places. When the repeat is structure that should stay separate (two charts drawing their series at different weights, say), wrap one copy in `// jscpd:ignore-start` and `// jscpd:ignore-end` (`{/* jscpd:ignore-start */}` inside JSX) with a one-line reason on the start marker.

`npm run knip` runs knip with `web/knip.json`. JSON takes no comments, so the one setting there that needs a reason is explained here: `ignoreExportsUsedInFile` is on for types and interfaces only. An exported type that its own file also uses is part of that module's signature (a component's props, a function's options or result), exported so a caller can name it rather than rebuild it with `Parameters<>` or `ReturnType<>`. knip does not catch every value export used only in its own file: a type in that file (`keyof typeof CAPABILITIES`) counts as a use, and a test that loads the module through a dynamic `import()` marks all its exports used. The repo check `web/tests/repo/srcExportReach.test.ts` covers that. It follows each src value export through real imports: a named value import (not `import type` or a `type` specifier), a namespace import, a re-export that is itself reached, or a dynamic `import()`, which counts only the names read off it (destructured, `(await import(...)).name`, `m.name` on a variable or a `.then` parameter holding it, also through a `load = () => import(...)` helper) and every name when it cannot tell. A same-named identifier or a type-only import is not a use. It fails on an export no other file reaches, and on one only tests reach that its own file does not use, unless the export is listed in one of that test's baselines.

Please **verify UI changes in a real browser**, not just that it compiles.

A few house rules that keep the codebase consistent:

- **All user-facing text goes through i18n.** Add keys to `web/src/i18n/locales/en.json` **and** every other locale file (`web/tests/i18n/locales.test.ts` fails otherwise) - never hardcode strings in components. See [Translation](../CONTRIBUTING.md#translation).
- **Never hardcode the app name, version, or the help/docs URL.** They come from `web/src/services/app/appInfo.ts` - name from i18n, version from `package.json`, and `HELP_URL` from `package.json`'s `wiki.url` (overridable at build time with `HELP_URL=…`).
- **Match the surrounding code** - its naming, comment density, and style.
- **No em dash (U+2014).** Prose takes a colon, comma, period or parentheses. `web/tests/repo/noEmDash.test.ts` fails on the character or its HTML entity anywhere in the project's own text; its header lists what it scans.
- **Layers point one way.** `engine`, `services`, `tree`, `i18n` and `prefs` import nothing from `state` or `components`, and `state` imports nothing from `components`: pass what they need as an argument. ESLint enforces this, including through `import()`, and `import-x/no-cycle` rejects runtime import cycles. A later `no-restricted-syntax` block replaces an earlier one on the files they share, so a new block repeats the selectors it has to keep (`web/tests/repo/lintScope.test.ts` holds this).
- **Functions stay under 200 lines and complexity 30.** ESLint enforces both in `web/src`. Split a function that mixes jobs, such as state, async work and markup. One that is a flat list or table can stay, with `// eslint-disable-next-line <rule> -- <the reason>` on it. A disable that is no longer needed fails lint, so an exception ends when the function shrinks. `npm run metrics` lists them.
- **A deliberate exception states its reason where it is.** That goes for a lint disable, a long function, a `jscpd:ignore` and anything left out of a check on purpose. A decision not to change something broader goes in [`docs/CODE_QUALITY.md`](./CODE_QUALITY.md) or the Watch list in `TODO.md`.
- **Non-null assertions are for an index with a known bound.** ESLint rejects every other kind in `web/src`. Narrow the value first, and use `must` from `services/app/must.ts` when the code guarantees it where the compiler cannot see why. Never quiet the compiler with `?? 0`: it turns a visible failure into a wrong number. Data from a file, a saved workspace or the network is validated before either one is used on it.
- **Split code by moving it, not rewriting it.** Move by line range, then compare what a pure function returns or a component renders, before and after. Moving state into a conditionally rendered child resets it when the child unmounts. jsdom cannot render the 3D views, so a change there also needs a look in the browser. Some tests name files or components, and those lists follow the code: `web/e2e/dialogSurfaces.ts`, `web/e2e/popupSurfaces.ts`, `web/tests/colorTokens.test.ts`, `web/tests/prefs/entryValueCoverage.test.ts` and `web/tests/tree/finPlanform.kernel.test.ts`.
- **A new lint rule is proven by planting a violation.** A rule can pass while checking nothing: `import-x/no-cycle` follows no import until its parser settings are in place. Plant one violation in each config block the rule has to reach, see it fail, and remove it.
- **Script names say what they are for.** `test:*` is a check to run by hand and `gate:*` is a set CI runs, with one command per job. `web/tests/repo/docsMatchTheProject.test.ts` fails on a guide that names an npm script that does not exist, or that leaves out a job in `gates.yml`.
- **Coverage floors sit about 2 points below actual,** in `web/vitest.config.ts`. Raise them as coverage grows. Lowering one needs a reason in the change that does it.
- **Comments and test titles state the present constraint.** A comment says what holds and why; a test title says what it guards, not the bug it came from. No change history, issue or PR tags, audit finding IDs, dates or named people. `web/tests/repo/commentsStateTheConstraint.test.ts` scans comments and `describe`/`it`/`test` titles in `web/src` (not `src/engine/vendor`), `web/tests`, `web/e2e`, `web/scripts`, the config files at the `web` root, `web/index.html`, `website/src` and the website config, `onshape`, `design`, the issue templates and the workflows for issue references (`#123`, `PR #12`, `issue 12`, `openrocket#123`), audit IDs (`finding 12`, an ID beside the word audit or finding), ISO dates, and history phrases such as "until now", "previously", "used to be" and "we now". String literals and Markdown are not scanned. A line that needs one of these for a present-tense reason goes in the test's `ALLOWED` list with that reason.

## Where a number comes from

**The engine owns the physics. The UI reports facts known before a run and facts known after a run; it does not calculate.** The kernel is what gets validated against desktop OpenRocket, so a figure the app works out for itself is a second implementation that nothing checks.

Before adding a readout, ask which side of the run it comes from. Before a run, that is the design's own values and what the kernel reports about the built rocket; after a run, it is `result.summary`, `result.events` and `result.series` sampled at an event's time with `lerpAt`. Series and events are per branch, which is the only way to be right about a separated booster.

An app-side **estimate** is allowed as a design aid, and only if the UI says it is an estimate and it is replaced by the kernel's figures once a run has them. `services/flight/recoverySizing.ts` (the estimate) against `services/flight/recoveryFlown.ts` (the reader) is the worked pair.

Full reasoning and the exceptions: [**Who owns a number**](./ARCHITECTURE.md#who-owns-a-number).

## Detecting a phone or tablet

Some features make sense only on a desktop computer, because the file they make or read belongs to a desktop program: RockSim (import and export), RASAero II, the 3D print `.3mf`, a part's STL, OBJ, 3MF and DXF, and the JSON for Onshape. They are hidden on a phone or tablet. The user-facing list is in the docs under _Files & Exports → On a phone or tablet_.

**Each one is a capability.** `web/src/services/app/capabilities.ts` is the config: one entry per capability, naming the device classes it is available on (`desktop`, `mobile`) and why. `web/src/services/app/device.ts` classes the device and reads the config. Code asks by capability name and never tests the device itself:

- **React:** `const can = useCapability()` (`components/common/useMediaQuery.ts`), then `can('export:rasaero')`. It re-renders on a resize and when the browser's `formFactors` answer arrives. Outside React, `deviceClass()` (`services/app/device.ts`) gives the class itself.
- **Outside React:** `hasCapability('import:rocksim')`, read once (the file-open path uses it to refuse a `.rkt`).

To restrict a new feature, add an entry to `CAPABILITIES` and ask for it where the feature is offered. To change where an existing one is available, change its `availableOn`; nothing else moves. Do not add another user agent test anywhere.

The device is `desktop` when both hold, else `mobile`:

1. **It is wide enough for the desktop layout**: at least 1024 px, or 1040 px on a touch screen (`(pointer: coarse)`), which is Tailwind's `lg:` as redefined at the top of `src/index.css`. The extra 16 px keep a 13" iPad Pro in portrait (1032 px) on the phone layout. `DESKTOP_QUERY` in `services/app/device.ts` and the two phone-only `@media` rules in `index.css` say the same thing and must change with it.
2. **The device is not a phone or tablet:**
   - In **Chromium** (Chrome, Edge, Samsung Internet): the `formFactors` User-Agent Client Hint, from `navigator.userAgentData.getHighEntropyValues(['formFactors'])`. A device that lists `"Desktop"` is a desktop; one that does not (`"Mobile"`, `"Tablet"`, `"XR"`, ...) is not. It is asynchronous, so it is asked for once and cached, and the fallback below answers until it lands.
   - Everywhere else, or before that answer: **iOS/iPadOS** when the user agent contains `iPhone`, `iPad` or `iPod`, or `navigator.platform === 'MacIntel'` with `navigator.maxTouchPoints > 1`. **Android** when `navigator.userAgentData.platform === 'Android'`, else when the user agent contains `Android`.

Windows is never tested for: a Windows tablet runs desktop programs, and it reports `"Desktop"` or passes the fallback.

**Why it is this crude (as of 2026).** Browser makers treat "what device is this" as fingerprinting data and keep cutting it back, and no standard API answers "is this a tablet" in every browser:

- **Safari, and so every iPhone and iPad, tells sites almost nothing.** Apple refused to implement User-Agent Client Hints, and Safari on an iPad pretends to be a Mac on purpose. The touch-point check is the trick everyone uses, because Apple offers nothing better. Every iOS browser, Chrome and Firefox included, is WebKit underneath, so this holds for all of them.
- **Firefox has neither.** It gets the user agent string and nothing else: no Client Hints, so no `platform` and no `formFactors`.
- **Chromium** is the one engine with a real answer, `formFactors`, and only asynchronously.
- **CSS media queries are the wrong tool.** `(pointer: coarse)` and `(hover: none)` describe the input, not the device: a touchscreen Windows laptop matches them and can run every desktop program.

**Known gaps.** A browser set to "request desktop site" changes its user agent, so the fallback sees a desktop (`formFactors` is not fooled). ChromeOS is a desktop to the fallback. Tests stub `window.matchMedia`, `navigator.userAgent` and `navigator.userAgentData`; see `tests/services/app/device.test.ts` and `tests/components/layout/FileMenu.test.tsx`.

## Engines

The app runs the engines' releases. Each engine's GitHub release ships an npm tarball, and `web/package.json` names both by URL as dependencies (`astrarocket-engine-astra` and `astrarocket-engine`), so `npm ci` installs them, checked against the integrity hash in `package-lock.json`. The app loads the files the WebAssembly builds need (`astra-kernel.wasm`, `openrocket-engine.wasm`, `openrocket-engine.wasm-runtime.js`) from `web/public/engine/`, and the JS build from `web/src/engine/vendor/openrocket-engine.mjs`. Those are gitignored and copied in, from one of two places:

- **`npm ci`** installs the releases, and its `postinstall` (`web/scripts/copy-engines.mjs --release`) copies them in. Every CI job runs a full `npm ci`. The About dialog (`web/vite.config.ts`, through `readEngineVersions` in `web/scripts/lib/engineFiles.mjs`) and the docs site (`website/docusaurus.config.ts`) read the engine versions and the OpenRocket build engine-java is extracted from out of the installed packages (each `package.json`, and engine-java's packaged `extract/UPSTREAM`), so the docs site needs `npm ci` run in `web/` first.
- **`npm run engines`** (`web/scripts/copy-engines.mjs`) copies them from the engine checkouts' `dist/` folders (`<simulator>/../engine-astra/dist` and `<simulator>/../engine-java/dist`; `ENGINE_ASTRA` or `ENGINE_JAVA` names another checkout), to run dev, the build and the tests on engine work that is not released. It stops when a `dist/` file is missing. The next `npm ci` puts the releases back.

CI and the deploy only ever use the releases; nothing there builds an engine.

**Updating an engine:** make the change in the engine's repo and build it there (`npm run build`), run `npm run engines` here, and run the checks. Then release the engine (bump its version and merge to its `master`; see its README), point its URL in `web/package.json` at the new release, and run `npm install` in `web/`, which locks the tarball's integrity in `package-lock.json`. Commit those two files.

Most contributions don't touch the engines. If you do, work in the engine's repo and follow its README ([engine-java](https://github.com/AstraRocket/engine-java#readme), [engine-astra](https://github.com/AstraRocket/engine-astra#readme)): how to build it, the extraction and patch rules for OpenRocket's sources, the parity and validation checks, and the saved answers astra is held to. Some rules that shape a change from the app's side:

- **Before patching an OpenRocket file in engine-java to change flight behavior, try a `SimulationListener` first.** The bridge can add one to `SimulationConditions`, which costs no patched file, no `DIVERGENCE.txt` re-bless, and leaves the default path byte-identical because the listener is simply not attached when the feature is off. `api/GuideClearanceListener.java` is the worked example; see [**The extracted engine**](./ARCHITECTURE.md#the-extracted-engine-engine-java) for the hooks it relies on and the two traps.
- **engine-java's extracted OpenRocket sources (`src/java/`) are not edited directly** - they track OpenRocket's **unstable** branch. Necessary tweaks go through a documented override in its [`patches/`](https://github.com/AstraRocket/engine-java/tree/dev/patches) (see also its [`ATTRIBUTION.md`](https://github.com/AstraRocket/engine-java/blob/dev/ATTRIBUTION.md)). AstraRocket's own engine glue (the `@JSExport` facade, the component-tree builder, overrides) lives in its `src/api/`.
- **Tests that compare the app with engine source** (OpenRocket's Java in engine-java's `src/java`, engine-java's facade, engine-astra's recorded fixtures and `DIVERGENCE.md`) read the checkout `ENGINE_JAVA` or `ENGINE_ASTRA` names, else the sibling folder, and are skipped when there is none, as in CI. The kernel recording tests write fixtures into the engine-astra checkout.
- **astra** is checked from the app's side by the contract suite and, with an engine-java checkout, the scorecard floors in the unit suite; the compare run, the bench and rewriting the scorecards with `npm run score:astra` are run by hand.

## Catalog tools

The reference catalogs - motors and components - are **build artifacts** under `web/public/data/`, regenerated by scripts in `web/scripts/` and committed. The app fetches them at runtime rather than bundling them, so a refresh can ship without rebuilding (see **Catalog publishing** below). Run them from `web/`. The sync scripts need only Node; `sync:components` and the two digest steps also need a JDK, and every step that reads OpenRocket needs an engine-java checkout (`ENGINE_JAVA`, else `<simulator>/../engine-java`) and the build `npm run openrocket:build` makes of the commit it pins:

```bash
cd web
npm run sync:all                     # every step below, in this order, stopping at the first failure
npm run openrocket:build             # clone and build OpenRocket at the engine-java checkout's extract/UPSTREAM, with the parts database it pins
npm run sync:motors                  # sweep thrustcurve.org → a staged motor catalog (~1,150 motors), not yet in public/data
npm run sync:motor-digests           # after sync:motors: OpenRocket's motor digests → public/data/motors.generated.json (needs a JDK and the build)
npm run sync:materials               # OpenRocket's material database + ours → public/data/materials.generated.json (97 materials)
#   reads the engine-java checkout's .openrocket-src, or --src <openrocket checkout>. The app's OWN materials
#   (adhesives, and corrections to upstream values that are wrong) are in scripts/data/materials.app.json,
#   hand-maintained; this merges them in but never writes to that file. Every row keeps a `kind` saying
#   which input it came from, and `extract --check` holds the upstream rows to upstream.
npm run sync:components              # the build's parts database plus the part files it packs → a staged parts catalog (~5,200 parts)
#   reads the database the build pins as its submodule and the files under datafiles/components/internal in
#   the build. A part whose file does not define its material takes it from the build's built-in materials
#   (scripts/preset-digests/MaterialDump.java, needs a JDK)
npm run sync:preset-digests          # after sync:components: each part's digest and stated mass → public/data/components.generated.json (needs a JDK)
#   runs scripts/preset-digests/PresetDump.java against the build
npm run check:digests                # the digest coverage per type, and a failure below the floors the publish step holds the catalogs to
npm run sync:examples                # OpenRocket's example rockets → public/examples/ (16 designs, ~1.3 MB)
#   pulls from the commit the engine-java checkout's extract/UPSTREAM pins, and strips each file's stored flight data
#   (90% of the bytes). --src <full-openrocket-checkout> to work offline; the extractor's own sparse
#   .openrocket-src does NOT have them (it is limited to core/src/main/java).
npm run sync:contributors            # GitHub contributors → public/data/contributors.generated.json (About dialog)
#   avatars are inlined as data URIs; set GITHUB_TOKEN to avoid the 60 req/hour unauthenticated limit
npm run sync:nozzle-exits -- --source <path>   # mmrocket-sim's published nozzle exits → src/services/motors/nozzleExits.generated.json
#   not part of sync:all: <path> is mmrocket-sim's packages/app/src/data/nozzles.json, which only its
#   maintainer can rebuild. Matches each AeroTech and Loki row to motors.generated.json by maker, full
#   designation and casing; lists the rows it skipped (not in the catalog, or ambiguous). Run it after a
#   motor catalog refresh changes a designation, or when mmrocket-sim publishes a new nozzles.json.
```

**The pinned build.** The catalogs are built against the OpenRocket commit engine-java is extracted from (`ref` in the engine-java checkout's `extract/UPSTREAM`, the same file as in the engine-java release `web/package.json` installs), the same build the desktop checks use. `npm run openrocket:build` runs engine-java's `build-openrocket.mjs` in that checkout, which fetches the commit into the checkout's `.openrocket-build` (gitignored), checks out the parts database it pins as its submodule, and builds it. Every step that reads OpenRocket refuses a build of any other commit, because a digest is right only for the build it was computed with. Bumping `UPSTREAM` therefore moves the catalogs too: rebuild, then rerun the sync steps.

**Verified Gradle downloads.** Upstream's build in `.openrocket-build` checks every Maven and plugin artifact against a SHA-256 engine-java records (`extract/upstream-verification-metadata.xml`), and its Gradle wrapper against engine-java's `gradle-pins.mjs`. A build that resolves anything unrecorded, or anything whose bytes changed, stops with "Dependency verification failed". When engine-java bumps `UPSTREAM`, `npm run openrocket:build -- --write-verification` records the new commit's dependencies; review what changed, then build again without the flag. The rest of engine-java's Gradle verification is described in [its README](https://github.com/AstraRocket/engine-java#build).

**Staging.** The motor and parts catalogs are each made in two steps, and only the digest step writes them. `sync-motors.mjs` and `sync-components.mjs` write their rows to a staging file in the system temp folder, named for the checkout so two checkouts never share one (`web/scripts/lib/catalogStaging.mjs`), not to `public/data`. `sync-motor-digests.mjs` and `sync-preset-digests.mjs` read the staged catalog, add the digests, write the finished catalog to `public/data`, refresh `manifest.json` and remove the staged file. A digest step that fails leaves `public/data` holding the last finished catalog, and running it again reads the same staged file. Run on its own, with nothing staged, a digest step reads and rewrites the catalog already in `public/data`. `sync:materials` and `sync:contributors` write their own files and refresh the manifest too.

The parts catalog takes both steps, in that order. `sync-components.mjs` reads the two sets of `.orc` files desktop's parts library reads: the community database and the files OpenRocket packs into its build (the legacy manufacturer files, several parachute makers and `RailButton_Database.orc`). The database the build checked out has to match the copy the build packed file for file (line endings aside); a stale build stops the run, and `npm run openrocket:build` makes it again. A part's material is looked up the way desktop's loader does it: in the part's own file by type and exact name, then among desktop's built-in materials (read from the build by `scripts/preset-digests/MaterialDump.java`; name compared ignoring case), and with neither the part gets density 0. A row is dropped only when an earlier one matches it in every field, and for a parachute that includes the line count, line length, packed size and materials the digest step later fills in (`scripts/lib/partRows.mjs`), because desktop keeps parts that share a part number and tells them apart by digest. Nose cone rows carry their wall and shoulder; rail buttons are a catalog type of their own.

`sync-preset-digests.mjs` then adds what only OpenRocket's loader knows, matched on type, manufacturer, part number and description (or type, manufacturer and part number when that names one part): the digest a saved `.ork` needs to keep its link to the part, and the part's stated mass. The manufacturer matches under any name desktop knows the maker by ("LOC Precision" is desktop's "LOC/Precision"), the part number is compared trimmed and then takes desktop's spelling, trailing spaces included, and parts that share all four but differ in size each take the preset of their own size. A stated mass becomes the row's `materialDensity`, the mass divided by the part's volume, and the volume is measured in the app's own engine (`scripts/lib/presetVolume.mjs`) because OpenRocket builds disagree on a preset's volume. A parachute's stated mass becomes its mass override, and a parachute row also takes the line count and length, packed size, and canopy and line materials desktop applies when the part is picked. A rail button's mass override is the button, screw and nut masses from its file, and a stated drag coefficient becomes its drag override. Both digest steps refuse to write a catalog in which a row that is in both the previous and the new catalog lost its digest, or one below the floors in `scripts/lib/digestCoverage.mjs`. A row the source dropped takes its digest with it; that is reported, not refused.

`check:digests` reads both catalogs in `public/data` and fails if either is below its floor. It prints the coverage per type, and adds it to the job summary when it runs in a workflow.

`diff:motors` lists which motors were added, removed or changed between two motor catalogs, matched on the row key, with the fields that changed. The sync workflow runs it against the `data` branch's copy before publishing, so each run's job summary says what ThrustCurve changed, and the run's front page carries a notice with the counts when anything did. Locally, keep a copy of `public/data/motors.generated.json` before a refresh and run `npm run diff:motors -- <that copy>` afterward.

Examples are the one artifact here that is **not** published to the `data` branch: they are pinned to the engine's upstream ref, so they change with a rebuild rather than on a schedule, and they are precached so an example opens offline. Re-run `sync:examples` after pinning an engine-java release built from a new OpenRocket commit; `exampleLibrary.test.ts` fails if the index's ref and the engine-java checkout's `extract/UPSTREAM` disagree (it is skipped without a checkout).

## Catalog publishing

Catalogs do not ride along with a deploy. `.github/workflows/sync-catalogs.yml` (Mondays at 06:00 UTC; on a push to `master` that changes `web/scripts/`, the workflow or the engine releases in `web/package.json`; and by **Run workflow**, which can regenerate just the motors or just the components) regenerates the motor and component catalogs and pushes them, with a manifest of just those two, to an orphan **`data`** branch, which jsDelivr serves. It sets up Java, checks out AstraRocket/engine-java at the release tag in the engine-java tarball URL in `web/package.json` into `engine-java/` with `ENGINE_JAVA` pointing at it, builds OpenRocket at the commit that checkout's `extract/UPSTREAM` names (`npm run openrocket:build`, which brings in the parts database that commit pins), and runs `sync:motors` then `sync:motor-digests`, and `sync:components` then `sync:preset-digests`, against it, then `check:digests`, which fails the run before it publishes if either catalog has fewer digests than its floor (`scripts/lib/digestCoverage.mjs`) and puts the coverage per type in the job summary. It starts from the catalogs already on the `data` branch and never commits the copy under `web/public/data`. It publishes only `motors.generated.json` and `components.generated.json`, with a manifest that names only those two, and removes any materials or contributors file an earlier run left on the branch. After the push it asks jsDelivr to purge the two catalogs and then the manifest, so a refresh does not wait up to 12 hours for the CDN copy to expire; a failed purge is a warning, not a failure. Every action the workflow uses is pinned by commit SHA, because the job holds a write token for the branch the live app reads. The built app reads that branch via `VITE_DATA_BASE` (set in `deploy.yml`), so **a catalog refresh goes live without rebuilding or redeploying the app**.

The deployed app reads the motors and components from the `data` branch and nowhere else, so it never shows a catalog older than the published one. Its build leaves its own copy of the two out of the output and the precache (`vite.config.ts`). Offline, the service worker answers from its cached download, which `src/services/app/warmCatalogs.ts` fetches in the background on the first visit. The copy committed under `web/public/data/` is what dev, preview and the tests read; refresh it by running the scripts above and committing.

Run a sync locally only if you want the catalogs current in a dev build, or to refresh the committed copy. The parts catalog keeps its previous `generated` timestamp when the finished parts (after the digest step) are unchanged, so a run that changes nothing leaves the file and its manifest hash untouched.

Materials and the contributor list are the exception: the app reads both from its own build, never from the `data` branch (`src/services/app/remoteData.ts`), so they change with a deploy. Materials change with a commit. The Pages deploy re-runs `sync-contributors.mjs` before `npm run build`, so a newly merged contributor is credited automatically on the next deploy to `master`. That step is best-effort (`continue-on-error`) - if the GitHub API is unavailable the build falls back to the committed JSON, which is why the file stays in the repo. Run `npm run sync:contributors` locally only if you want the list current in a dev build.

## Branches

| Branch   | What it is                                      | Site                                              |
| -------- | ----------------------------------------------- | ------------------------------------------------- |
| `dev`    | Where development happens. Every PR targets it. | <https://astrarocket.github.io/simulator-dev/>    |
| `beta`   | A snapshot of `dev` being tested.               | <https://astrarocket.github.io/simulator-beta/>   |
| `hotfix` | Urgent fixes to what is live, kept off `dev`.   | <https://astrarocket.github.io/simulator-hotfix/> |
| `master` | What is live.                                   | <https://astrarocket.github.io/simulator/>        |

`master` publishes on every merge (`deploy.yml`). The other three sites are rebuilt by hand (see [Channel sites](#channel-sites)).

A change moves `dev` to `beta` to `master`, one PR per step:

1. **Your branch to `dev`.** Branch from `dev` and open the PR against it. Squash merging is fine here.
2. **`dev` to `beta`**, when `dev` holds a set of changes worth testing. Once it lands, `beta` is frozen: nothing else goes into it until it is promoted or replaced by the next `dev` to `beta` PR. `dev` keeps moving in the meantime.
3. **`beta` to `master`**, only once the change has been checked on the beta site.

Merge the promotion PRs (`dev` to `beta`, `beta` to `master`, `hotfix` to `master`) with a regular merge, never squash or rebase. A squashed promotion gives the target branch new copies of changes it already has in another form, so the branches drift apart and every later promotion PR shows old changes again or conflicts.

### Hotfixes

A fix that cannot wait for the next `dev` to `beta` to `master` cycle goes through `hotfix` instead:

1. Bring `hotfix` up to date with `master` (merge `master` into it) before starting, so it holds exactly what is live.
2. Branch from `hotfix` and open the PR against it.
3. If the fix is judged worth shipping, PR `hotfix` into `master`. If not, it stays on `hotfix` and goes nowhere.
4. After it reaches `master`, merge `master` into `beta` and into `dev`, so the next promotion does not undo the fix.

Check a fix on the hotfix site before step 3.

### Channel sites

The dev, beta and hotfix sites are each built by `.github/workflows/channel-deploy.yml` from the branch of the same name. GitHub Pages gives a repository one site, so each lives in its own repository, `AstraRocket/simulator-dev`, `AstraRocket/simulator-beta` and `AstraRocket/simulator-hotfix`, whose only workflow calls `channel-deploy.yml` from a **Run workflow** button. The workflow's header has that caller to copy; it names the channel twice, as the ref the workflow is read from (`@dev`) and as the `channel` input.

To rebuild a site after a merge into its branch, open its repository's Actions tab and press **Run workflow**.

To set up a new one: create the repository, turn on Pages with **GitHub Actions** as the source, and add the caller. Nothing in this repository needs a token for it, since a called workflow runs as its caller.

The build sets `APP_CHANNEL` to the channel. All four sites share the `astrarocket.github.io` origin, so the channel gives each its own storage prefix (`astrarocket-dev:` and so on, `web/src/services/storage/storageKeys.ts`): designs and settings saved on one site never appear on another. It also names the app (`AstraRocket Dev`, `AstraRocket Beta`, `AstraRocket Hotfix`) in the tab title and the installed PWA, and suffixes the version with the channel and the run number (`0.5.1-beta.27`), so a bug report says which site it came from.

### Branch protection

`master` is protected in the repository settings: no direct pushes, and a PR merges only once `CI / verify` passes. That matters because `deploy.yml` publishes every push to `master`, and only a PR runs the gates (see below). `dev`, `beta` and `hotfix` carry the same rule. The full rulesets, including which merge methods each branch allows, are in [`docs/BRANCH_PROTECTION.md`](./BRANCH_PROTECTION.md).

## Pull requests

Open a PR from your branch to **`dev`** (or to **`hotfix`** for a hotfix, see [Branches](#branches)). In the description:

1. Which issue it addresses - e.g. "Solves #123, where …".
2. The underlying cause.
3. How you fixed it.

Make sure `npm run check` passes (every test and check in the project), and that you've checked the change in the browser. Add or update tests for any logic you touch under `web/src/services` or `web/src/engine`. An engine change is made and released in that engine's repo; a PR here that needs it points `web/package.json` at the new release and runs `npm install` (see [Engines](#engines)).

What CI gates on the PR itself (`.github/workflows/gates.yml`):

| Job              | Runs                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| `build-and-test` | `npm run build` in three parts: `typecheck`, `lint`, `vite build`                                             |
| `housekeeping`   | `format:check`, `spell`, `knip` and `dupes`, one runner each                                                  |
| `unit`           | the unit suite, without coverage, split three ways (`vitest run --shard`)                                     |
| `repo`           | the checks on the project itself (`tests/repo`, with `REPO_CHECKS=1`), also a step of `npm run check`         |
| `e2e`            | `npm run gate:e2e:core`, the core Playwright specs (`CORE_SPECS` in `playwright.config.ts`), split three ways |
| `website`        | `npm run typecheck` in `website/` (Docusaurus builds through Babel, which checks no types)                    |

`.github/workflows/dependency-audit.yml` runs `npm audit --omit=dev` in `web/` and `website/`, the packages that end up in what users load. It reads only the lock files, so it installs nothing and runs no dependency code. It runs on a pull request or a push to `master` that changes a lockfile, on Mondays at 07:00 UTC (after the catalog sync) for advisories against packages already in use, and by hand; not on every pull request, so a new advisory against an untouched package does not turn unrelated work red. Fix a failure with `npm audit fix` in that folder, or an `overrides` entry in its `package.json` when the fix is in a dependency's dependency.

No job here checks out an engine or checks one. Each engine repo runs its own CI (`.github/workflows/ci.yml`) and its own pre-release checks, such as engine-java's parity and validation (see [engine-java's tests](https://github.com/AstraRocket/engine-java#tests) and [engine-astra's "Before a change counts as done"](https://github.com/AstraRocket/engine-astra#before-a-change-counts-as-done)). The tests here that read engine source skip without a checkout, as they do in CI.

The checks against desktop OpenRocket are not CI gates either, since they need a JDK and a build of OpenRocket. They run against the commit engine-java is extracted from (`ref` in the engine-java checkout's `extract/UPSTREAM`), which `npm run openrocket:build` clones and builds, and they refuse a build of any other commit. The catalog sync scripts read the same build. `npm run check:ork` in `web/` opens the `.ork` and `.rkt` files the app writes in desktop; `orkDesktopSamples.test.ts` writes them when `ORK_SAMPLES_DIR` is set (see `web/scripts/check-ork-opens.mjs`). `npm run check:fields` reads every part of those files back in desktop and compares it with what the app's kernel flies, which the samples test writes beside each file (see `web/scripts/check-desktop-fields.mjs`). Run `npm run check -- desktop`, which does all three, after changing anything either writer emits or anything the bridge builds. The catalog Java helpers under `web/scripts/` (`MotorDump.java`, `PresetDump.java`, `MaterialDump.java`) compile when a sync step runs them, by hand or in the catalog workflow. `npm run check -- helpers` (a step that runs only when named) compiles every Java helper under `web/scripts/`, the `ork-check/` programs included, with the engine-java checkout's `src/api/java/api/ComponentFields.java`.

Every change goes through the change audit in [`docs/AUDIT_PROMPT_CHANGES.md`](./AUDIT_PROMPT_CHANGES.md) before it is called done, and every fix for an audit finding ships with a test whose expected value comes from the kernel, the Java or desktop and that fails without the fix ("Fixes" in [`docs/AUDIT_PROMPT.md`](./AUDIT_PROMPT.md)).

The full Playwright suite is not a PR gate. It runs in `npm run check`, and by hand from `.github/workflows/e2e-full.yml` (**Run workflow**), sharded two ways. A check belongs where its result can still change the work, not at the last step before a deploy.

A push to a branch with no pull request open runs no gate in CI. Run `npm run check` in `web`.

`npm run check` does not measure coverage unless asked, and no CI job does. Run `npm run test:coverage` in `web` while the work can still change: after adding or moving a lot of code, or after changing the floors. `npm run check -- coverage` runs it as a step. It repeats the whole unit suite, so it is not needed on every push.

A pull request runs every `gates.yml` job on the merge result (`ci.yml`), then its own `verify` job, `CI / verify`: one check that stands for every gate on the merge result, and the one a pull request from a fork also gets. `web/tests/repo/ciTriggers.test.ts` fails if the `verify` job stops running after a failed gate or stops failing with it.

The service worker checks (`npm run e2e:update`, `npm run e2e:offline-data` and `npm run e2e:offline-help`, against production builds) are the `update-flow` job in `e2e-full.yml`, which runs with the full suite. No PR job builds the Docusaurus site; a broken MDX page, config or `sidebars.ts` fails `e2e-full.yml` and the deploy.

The axe scans (`a11y.spec.ts`, `a11y-phone.spec.ts`) are not in `CORE_SPECS`. There are about 300 of them, and on a runner's two workers they take longer than a pull request should wait. They run in the full suite.

Each `gates.yml` job in `web/` runs a full `npm ci`, with `setup-node` caching npm's downloads, so its `postinstall` always copies in the released engines `web/package.json` names; no job builds an engine. The jobs that need the docs site restore `website/node_modules` from a cache keyed on its lockfile and run `npm ci` there only when it changed.

The astra compare run, the bench and rewriting the scorecards with `npm run score:astra` stay manual (with an engine-java checkout, the unit suite checks the scorecard floors).

`gates.yml` is a reusable workflow, which `ci.yml` calls on a PR. Add a gate to `gates.yml`, not to `ci.yml`.

A PR into `dev`, `beta`, `hotfix` or `master` runs the same gates. A merge into `dev`, `beta` or `hotfix` publishes nothing by itself (see [Channel sites](#channel-sites)). On a merge into `master`, `deploy.yml` builds the docs and the app and publishes to Pages. It runs no gate set of its own: the PR's run of `ci.yml` tested the merge result. Its `npm run build` is `typecheck`, `lint` and `vite build`, so a type or lint error still stops the publish. A direct push to `master`, or a PR merged after `master` moved, publishes without the rest of the gates.

## Which kind of test

|                                                         | For                                                                                           | Example                                         |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **`.test.ts`** (Vitest, node)                           | Pure logic: parsers, transforms, conversions, stores. Most tests are these.                   | `prefs/units.test.ts`                           |
| **`.kernel.test.ts`** (Vitest, node, the real engine)   | App-side copies of kernel math checked against the downloaded engine. Part of `npm run test`. | `services/design/geometryParity.kernel.test.ts` |
| **`.test.tsx`** (Vitest + React Testing Library, jsdom) | A rule that lives in a component and has no service to test instead.                          | `components/common/UnitChip.test.tsx`           |
| **`e2e/*.spec.ts`** (Playwright)                        | Whole journeys, and anything needing the real engine, layout or persistence across a reload.  | `e2e/units.spec.ts`                             |

Component tests render through `web/tests/testing/renderWithProviders.tsx`, which wraps the component in the app's providers and initializes real translations, so assertions read the strings a user actually sees, and a renamed i18n key fails a test instead of showing a raw key on screen. Seed preferences with `seedSettings({ … })` before rendering and read back what a component wrote with `readSettings()`.

**A test of ported math takes its expected value from the kernel or the Java, never from an app constant.** The app resolves automatic radii, profiles and bores itself so it can draw and export without a kernel call, and each of those is a copy of a Java rule. Three tests guard the copies:

- `services/design/geometryParity.kernel.test.ts` builds 200 generated designs in the kernel and compares every automatic radius, bore, profile and fin tab limit the app resolves.
- `tree/geometryFlags.test.ts` toggles every shape flag (flipped, filled, clipped) under every reader (station radius, schematic, report side view, PDF template, printable solid, 3D view). Each pair has to react, or it is listed in `UNAFFECTED` with the reason the reader cannot see the flag.
- `services/parts/catalogPatch.kernel.test.ts` ("a stated catalog mass") builds every catalog row that states a mass and requires it to fly within 0.5% of that mass.

The `KNOWN` lists in the first two are empty. Finding IDs are numbered per audit run and `docs/AUDIT.md` is replaced each run, so an entry cites an ID in the current `docs/AUDIT.md` or states its reason in words. `tests/testing/kernelGeometry.ts` is the shared helper, reading the kernel's geometry through the bridge's `getComponentGeometry`.

**Prefer a `.test.ts`.** If logic is hard to reach without rendering, that is usually a sign it should move into a module of its own, as the launch-condition unit bridge did (`prefs/launchUnits.ts`).

## Maintainer tasks

Occasional, advanced tasks - you won't need them for a typical change.

### Validation & fidelity tests

The engines' own harnesses (engine-java's parity test, which proves the TeaVM WASM-GC and JS builds return numbers identical to the JVM, its aero validation against wind-tunnel anchors, its differential check against pristine upstream, and engine-astra's recorded goldens) live in the engine repos and run there. Their scripts and what each does are in [engine-java's README](https://github.com/AstraRocket/engine-java#tests) and [engine-astra's README](https://github.com/AstraRocket/engine-astra#tests-and-saved-answers).

The parity scenarios compile into **every** engine-java build and ship in the engine (about 2% of its size, never run by the app), so parity checks the exact binary users get.

### Other scripts

The scripts the sections above do not cover, by folder.

`web/`:

| script                               | what it does                                                                                                                                                                                                                                   |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run format`                     | `prettier --write .`, the fix for a `format:check` failure                                                                                                                                                                                     |
| `npm run lint` / `npm run typecheck` | the two halves of `build` on their own                                                                                                                                                                                                         |
| `npm run e2e:ui`                     | Playwright's interactive UI mode                                                                                                                                                                                                               |
| `npm run contract`                   | the engine contract scenarios (`tests/contract/`, `docs/ENGINE.md`) on or-js and astra against desktop OpenRocket's recorded answers; `-- --wasm` adds or-wasm                                                                                 |
| `npm run contract:gen`               | rewrite `tests/contract/scenarios/` from `public/examples/`                                                                                                                                                                                    |
| `npm run contract:bless`             | record `tests/contract/golden/` again from desktop OpenRocket (engine-java on the JVM), after a new OpenRocket or a changed scenario                                                                                                           |
| `npm run record:desktop`             | record every desktop OpenRocket answer the tests use, the contract's included; needs the engine-java and engine-astra checkouts                                                                                                                |
| `npm run bench:astra`                | astra's performance budgets (`docs/ENGINE.md`, Performance); `-- --or` times or-wasm and or-js too                                                                                                                                             |
| `npm run fuzz:astra`                 | astra's differential fuzz: random designs flown on astra and OpenRocket (`-- --seed 7 --count 200 [--jobs 4] [--budget 150] [--no-shrink]`, or `-- --case tests/engine/fuzz-cases/<file>.json` to replay one); logs go to `test-results/fuzz/` |
| `npm run gen:icons`                  | the PWA icons in `public/`, from `public/favicon.svg` on the boot splash's background color                                                                                                                                                    |
| `npm run build:inc`                  | bump the patch version and date in `package.json` (what `version.sh` and `pushversion.sh` call)                                                                                                                                                |
| `npm run updates`                    | `npm-check-updates`, a report of newer versions; read [DEPENDENCIES.md](./DEPENDENCIES.md) before acting on it                                                                                                                                 |
| `npm run engines`                    | copy the engine builds from the engine checkouts into `web/`, to run unreleased engine work (see [Engines](#engines))                                                                                                                          |

The engines' own scripts are listed in their READMEs: [engine-java](https://github.com/AstraRocket/engine-java#build) and [engine-astra](https://github.com/AstraRocket/engine-astra#build).

### Upgrading OpenRocket

Adopting a newer OpenRocket happens in engine-java: re-extracting its sources, re-diffing its patches and re-recording its baselines are described in [engine-java's README](https://github.com/AstraRocket/engine-java#extraction--upgrading-openrocket). Once engine-java builds from the new commit, copy that build in with `npm run engines` to check it here. Once it is released, point `web/package.json` at the release and run `npm install` in `web/`. Then, with that engine-java checkout, run `npm run openrocket:build` and the catalog sync steps (`sync:all`), re-run `sync:examples`, and run `npm run check -- desktop helpers`.
