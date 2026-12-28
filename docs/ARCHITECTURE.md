# AstraRocket - Architecture & internals

> The developer/architecture reference: the extracted engine, the WASM/JS build pipeline and backend
> selection, threading (the simulation Web Worker), and the motor / material / component / `.ork`
> data flows.
>
> This lives in the repo rather than the docs site: it is written for someone with the source
> checked out, and it is too much for in-app Help. The
> [Developer Guide](./DEVELOPER.md) is the page to
> start from.

AstraRocket runs the **OpenRocket physics kernel** in the browser, compiled to **WebAssembly** (with a **JavaScript fallback**). This repo is the app and its Help site; the two engines are separate repos whose releases `npm ci` installs as npm tarballs (URLs in `web/package.json`) and copies into `web/`:

- [engine-java](https://github.com/AstraRocket/engine-java) - the OpenRocket physics core (from its **unstable** branch), extracted + minimally patched for TeaVM, compiled to **two** targets: a WebAssembly (WASM-GC) module and a JavaScript module (GPL-3.0; see its [`ATTRIBUTION.md`](https://github.com/AstraRocket/engine-java/blob/dev/ATTRIBUTION.md)).
- `web/` - the responsive UI: Vite + React + TypeScript + Tailwind CSS. Reaches the engine only through `engine()` in `web/src/engine/backend.ts`, which implements the contract in `web/src/engine/contract.ts` over the OpenRocket wrapper (`web/src/engine/backends/openrocket/openRocketEngine.ts`) or, when chosen in Settings, astra (`web/src/engine/backends/astra.ts` over the app's kernel loader in `web/src/engine/astra/`), offered to users as a beta. The shapes the app and the engine share live in `web/src/engine/types.ts`. See [ENGINE.md](./ENGINE.md).
- [engine-astra](https://github.com/AstraRocket/engine-astra) - astra: the Rust kernel, built as `astra-kernel.wasm`, which `npm ci` copies into `web/public/engine/` from its release. The app loads it through its own `web/src/engine/astra/kernel.ts` and `design.ts`.
- `website/` - the Docusaurus guide, served under `/docs/`.

## Where code goes in `web/src`

- `engine/` wraps the kernel and holds the design tree's types.
- `tree/` reads a design and never changes it: what a part is (`componentKinds`, including which parts may hold which), its numbers and fallbacks (`nodeProps`, `kernelDefaults`, `componentDefaults`), where it sits (`position`, `placement`, `axialRebase`), its shape and extent (`shapeProfile`, `finPlanform`, `discGeometry`, `partExtent`), and finding parts (`treeWalk` over a list of nodes, `findParts` over a whole design). It imports `engine/`, itself, and leaf helpers (`prefs/units`, `services/motors/mathEquals`). `tree/fairingEnds.ts` reads a fairing's two ends.
- `services/design/` does things to a design: builds and edits it (`treeEdit`, `scaleRocket`, `clipboard`, `treeMove`), sets defaults and automatic sizes (`autoRadius`, `autoShoulder`), defines the property panel's fields, checks it (`requiredComponent`, `motorBlocked`), styles it (`appearance`, `decal`), and prepares the tree the engine builds (`engineTree`). It builds on `tree/`, never the other way round; lint fails a `tree/` file that imports `services/design/`.
- The other `services/` folders are the domain around the design: flight, files, motors, parts, materials, exports, report, storage, weather, map and landing, plus `app/` for app-wide plumbing (remote data, the service worker's build id, help search).
- `state/` holds the stores, and `components/` the UI. `components/canvas/` is the center pane, grouped by view: `schematic/`, `rocket3d/`, `flight3d/`, `charts/`, `aero/`, `environment/` and `photo/`, with the controls the views share at its top.

## The extracted engine (engine-java)

engine-java's [README](https://github.com/AstraRocket/engine-java#how-the-engine-is-assembled) is the full account; this is what the app relies on. OpenRocket's full `core` module is ~700 Java files and pulls in Guice, JAXB, GraalVM-JS and classgraph - none of which TeaVM (the Java→JavaScript/WASM compiler) can handle. **Extraction** is a one-time copy of just the ~270 files the physics and simulation actually need, leaving behind all the reflection-heavy machinery (file loaders, plugin system, scripting, GUI hooks).

`src/java/` tracks OpenRocket's **unstable** branch, with the 23 overrides in `patches/` applied on top, each listed with its reason in `patches/LEDGER.md`. Most are TeaVM compatibility (`UUID`→`LongUUID`, concurrent collections swapped for plain ones, a reflection-free aerodynamic calculator lookup, `java.awt.geom` replaced by `Geo2D`, and a copy-constructor `ArrayList.clone()` that WASM-GC's strict casts require); the rest are the opt-in RASAero-style aero extensions and a few behavior changes (off-axis roll inertia, deterministic event and summation order, a refused freeform fin outline recorded so the bridge can refuse the build). **This is the engine** - when the UI calls `staticInfo()` or `simulate()`, this is the code that runs. Don't edit extracted files directly; changes go through a documented override in `patches/`, which also means re-blessing engine-java's `extract/DIVERGENCE.txt`.

**Before patching a kernel file to change flight behavior, check whether a `SimulationListener` can do it.** `SimulationConditions.getSimulationListenerList()` is a public mutable list the `src/api/` bridge populates, cloned per flight branch, and the engine fires hooks throughout its step loop. A listener costs no patched file, no re-bless, and leaves the default path byte-identical, because it is simply not attached when the feature is off.

`api/GuideClearanceListener.java` is the worked example: the opt-in guide-aware rod clearance model. `firePostStep` runs before the engine's own launch-guide check and is handed the mutable status; handling a `LAUNCHROD` event does nothing but set `launchRodCleared`, and the engine's own check is guarded on that same flag, so an event added earlier suppresses the engine's later one instead of duplicating it. Both steppers key the rod constraint on the flag, so the event releases the rocket as well as reporting it, and `FlightData` already interpolates `launchRodVelocity` at the event's own time. Two traps: override `isSystemListener()` to return true or every flight raises `Warning.LISTENERS_AFFECTED`, and capture a branch's origin in `startSimulationBranch`, which is where the engine reads its own.

The same goes for the models `SimulationConditions` holds: the atmosphere, wind, gravity and aerodynamic calculator are interfaces the bridge sets per flight. `api/AtmosphereProfile.java` is the example: an `AtmosphericModel` built from a forecast's levels (temperature, pressure, humidity by altitude) that `simulateJson` passes in place of `ExtendedISAModel` when a flight carries `atmosphereLevels`. It is not an upstream class, so it needs no patch and no bless, and it is covered by the `flight.atmo.*` parity lines.

Extracted sources by area:

| files | package           | what it is                                                                            |
| ----: | ----------------- | ------------------------------------------------------------------------------------- |
|    73 | `rocketcomponent` | rocket model: nose cone, body tube, fins, stages, motor mounts, flight configs        |
|    60 | `util`            | math/geometry helpers (Coordinate, quaternions, interpolation)                        |
|    47 | `simulation`      | flight simulator: RK4/RK6 integrators, steppers, tumble detection, flight events/data |
|    23 | `aerodynamics`    | Extended Barrowman + RASAero CP / drag / stability (force breakdown)                  |
|    16 | `unit`            | unit system (SI internally)                                                           |
|    12 | `models`          | atmosphere (ISA), gravity models, wind                                                |
|    10 | `motor`           | thrust-curve motor model                                                              |
|     4 | `masscalc`        | CG / mass / moment-of-inertia                                                         |
|     … | rest              | logging, i18n, materials, presets, appearance                                         |

(about 300 files under `src/java/`, 20 of them the bundled `de/congrace/exp4j` expression parser, plus `src/shims/`, `src/jdkstubs/`, the `src/api/` facade and a TeaVM compiler plugin in `src/teavm/`: about 330 Java files in all.)

## Who owns a number

**The engine owns the physics. The UI reports facts known before a run and facts known after a run; it does not calculate.**

This is the rule that keeps the app honest about what it is. The kernel is the thing being validated against desktop OpenRocket, so any figure the app works out for itself is a second implementation that nothing checks and that drifts the moment the kernel moves. CP, CG, calibers and the percentage margin all come from the kernel: the percentage margin divides by the aerodynamic length, which is not the length that bounds every component.

So for any readout, the question is which side of the run it comes from:

- **Before a run** the known facts are the design's own values and whatever the kernel reports about the built rocket (`staticInfo`, `componentInfo`, `componentMasses`, `aeroSweep`).
- **After a run** they are the flight's own record: `result.summary`, `result.events`, and `result.series` sampled at an event's time. `services/flight/interpolate.ts` (`lerpAt`) is the reader, and the kernel itself derives `launchRodVelocity` the same way.

Series and events are **per branch**. A staged flight splits into one branch per descending piece, and that is the only way to be right about a separated booster: it comes down on its own with its own mass, so any whole-design figure is the stack's and neither piece's.

### Geometry the app resolves itself

The schematic, the 3D view, the report, the printable solids and the cut sheets draw without waiting on a kernel call, so the app resolves some geometry itself, and each piece is a port of a Java rule. `services/design/autoRadius.ts` ports the kernel's automatic radius rules (`BodyTube.getAutoOuterRadius`, a transition's automatic ends, `getFrontAutoRadius` / `getRearAutoRadius`, the crossing into the next stage, and `KERNEL_AUTO_RADIUS`, 0.025 m, when nothing is found); a transition end with no radius is automatic, as `ComponentFactory` builds it. `tree/discGeometry.ts` gives a disc or ring the bore at its own faces (`boreAround`), and a centering ring the widest inner tube it overlaps (`ringBore`). `tree/shapeProfile.profileEnds` is a nose cone's or transition's two end radii, and every reader that places a profile uses it; a flipped nose cone is a tail cone with its base forward.

None of these is trusted on its own say-so. The bridge's `getComponentGeometry` returns what the kernel resolved for a part (its radii, inner radius, a sampled outer and inner profile, a fin set's maximum tab height, a mass object's radius, a rail button's diameters and heights), and `geometryParity.kernel.test.ts` compares the app's numbers with it over 200 generated designs. `tree/geometryFlags.test.ts` checks that every shape flag reaches every reader, and `catalogPatch.kernel.test.ts` that every catalog part with a stated mass flies at that mass. Three results are kernel behavior, not app defects: two automatic ends that follow each other resolve to -1 (desktop does the same), and an end following a flipped cone's tip, or a ring where the parent has no bore, resolves to 0. The parity test counts those parts as unresolved rather than as disagreements.

### Estimates

An app-side estimate is allowed, as a **design aid only**, and only if both of these hold:

1. the UI says it is an estimate, and
2. it is replaced by the kernel's figures once a run has them.

The worked example is the parachute panel's **Descent sizing** block and the **Mass (Recovery)** stats tile. `services/flight/recoverySizing.ts` estimates a descent mass (loaded mass less the propellant that burns off), a descent rate (the descent equation at an air density the app models itself) and the two canopy diameters that would hit the main and drogue bands. None of that is the kernel's, which is why it can be shown before the design has ever flown.

On a staged design that estimate would weigh boosters that drop off before the chute opens, so `services/flight/stageDescent.ts` narrows it to what comes down together. It starts from the stage that holds the device (`deviceStageIndex`) and joins each neighbor that never separates, then adds the stages' dry masses from the built rocket (`stageFigures`) and their own motors' burnout masses. The readout names that stage when it comes down alone, and the stats tile uses the sustainer's figure. It gives up, and the whole-rocket estimate stands, when the stages that come down together are the whole rocket, when the engine weighs fewer stages than the configuration flies, or when a booster pod that never separates rides down with them (the engine does not weigh pods on their own). It is still an estimate, replaced by the flown figures below once a run has them.

`services/flight/recoveryFlown.ts` is the other half: it reads what a run recorded for a named recovery device - the mass series at its deployment event, and the velocity at the END of its descent phase (the next chute, or the ground) where the rate has settled. The readout switches to those figures and says so, naming the branch when the flight had more than one. An **outdated** run falls back to the estimate rather than quoting a rocket that has since moved.

The two suggested diameters stay an estimate permanently and are marked as one, because _what size should I use_ is a question about a design that has not flown and no simulation answers it. The marker goes on a readout's **label**, never in place of a unit chip: that chip is the control that sets the readout's unit, and a marker is not worth a control.

The motor mount's **room** note is another permanent estimate. `services/design/motorBlocked.ts` (`motorRoom`) finds the longest motor as wide as the bore that slides home past the parts modeled ahead of the seat, and names the part that stops it. With nothing modeled in the way it says so and runs to the front of the stage, pod or booster. The note sits under the mount's motor fields (`MotorRoomNote`), and the motor picker's fit filter reads the same figure. `blockedMotors`, the build check, uses the same obstacles and shells, now including a tail cone that narrows behind the mount around a case that overhangs it. A stop behind the mount gives a room of 0, since no motor of any length loads past it.

### Rules the app reads from the configuration

Some warnings follow from the configuration alone, by OpenRocket's own rules, so the app can say what will happen before a run and confirm it after. `services/flight/pluggedCharges.ts` is the one for **plugged motors** (an ejection delay of `PLUGGED_DELAY` or more, so no charge):

- `pluggedDependents(tree, config)` lists each part that waits on a charge no motor can fire. A recovery device set to deploy on ejection waits on the motors in its own assembly (stage, booster or pod set). An upper-stage motor set to ignite automatically or on the ejection charge waits on the motors in the core stage below it. The part is listed only when every flying motor that could fire it is plugged, because one live charge is enough. A booster's charge, and a booster's "stage below", are left out.
- The configuration editor shows those parts on the plugged motor's card, before any run.
- `pluggedFindings(tree, config, result)` keeps the dependents the flight shows did not fire (no `RECOVERY_DEVICE_DEPLOYMENT` or `IGNITION` event from that part), and the results' **Warnings** card lists them (`usePluggedFindings`, `PluggedWarningRows`). A result read from a file names its events without part ids, so it gets none.

`services/flight/stagingTriggers.ts` is the one for **staging that cannot happen**, by desktop's `IgnitionEvent` and `SeparationEvent` (desktop gives no warning; the flight runs without it):

- `stagingFindings(tree, config)` first finds the motors that light, from the launch up. Launch lights a motor; Automatic lights one in the launch stage or a booster; Burnout and Ejection charge (and Automatic higher up) need a lit motor, with an unplugged charge for Ejection, in a stage whose `getUpperStage()` is the motor's own. That is the core stage below for a core stage, and the stage a booster rides on for a booster, so a booster's burnout never lights the stage above the one it rides on. A motor left unlit is named, unless lit motors below have only plugged charges (that one is `pluggedCharges`'s). A stage or booster set to separate on Ignition, Burnout or Ejection is named when no motor with its own stage number lights (or, for Ejection, all of them are plugged), and on Upper ignition when none with the number before it does. Stage numbers run in tree order over stages and boosters, ignored parts left out, as `Rocket.updateStageNumbers`.
- The configuration editor shows them on the motor's card and under the stage's separation event.
- `stagingFlightFindings(tree, config, result)` keeps those the flight confirms (no `IGNITION` from the mount, no `STAGE_SEPARATION` from the stage), for the **Warnings** card (`useStagingFindings`, `StagingWarningRows`) and the simulations table. A flight in which nothing lights never leaves the pad and names no parts, so only the note before flying covers it. `stagingTriggers.kernel.test.ts` checks each rule against the desktop engine's flights.

The kernel decides what fires; these only read the configuration and the flight's own events, so they report rules, not numbers.

### The tools and whose numbers they show

The Tools tab (`components/tools/`, `TOOLS` in `state/tabs.ts`) mounts only the open tool. The simple rocket is the **Benchtop**, a top-level tab of its own.

| tool | what it does | whose numbers |
| --- | --- | --- |
| Benchtop (`services/flight/simpleRocket.ts`) | builds a stand-in design (4:1 ogive nose, chosen fins) and flies it straight up in calm air, with its own motor guide | the **kernel's**: every flight figure is read from the result; only the suggested chute size is an estimate |
| Landing (`services/landing/`) | where a descent drifts in the forecast wind; see **Landing estimator** below | **app** estimate; no flight is flown |
| Parachute (`services/flight/recoverySizing.ts`) | canopy size for a descent rate from mass, Cd and the site's air | **app** estimate, and the tool says so |
| Fin flutter (`services/flight/finFlutter.ts`) | NACA TN 4197 flat-plate flutter speed against a speed the user types | **app** estimate; the design-side check reads a run's pressure, sound speed and Mach series instead |
| Ejection (`services/flight/ejectionCharge.ts`) | black powder for a bay, and shear-pin break pressure | **app** estimate (ideal gas, FFFFg constants) |
| Motors | the motor dashboard: catalog, compare, combine | catalog data |
| Photo Studio (`canvas/photo/`) | the 3D rocket over a sky or a background of the user's own | no figures |

The four estimate tools answer questions about a rocket that has not flown, so no kernel figure ever replaces them, as with the suggested canopy diameters above. The suggested deployment charges (`services/flight/recoveryCharges.ts`) are the ejection tool's formula applied to a bay: powder for the larger of the bay pressure and the pin-shear pressure, rounded up to 0.1 g, with a backup 1.5 times the primary. The charges themselves are ordinary mass components (`massComponentType: 'deploymentcharge'`), so the kernel flies their mass and desktop reads them as mass.

A seated motor's figures come from one function, `specStats` (`services/motors/specStats.ts`): the kernel's `motorStatistics` (desktop `ThrustCurveMotor.computeStatistics`), kept per spec, and the curve's own `curveStats` only until the engine loads or when it refuses a curve. The PDF report, the printable flight card (`services/flight/launchDocs.ts`), the power class (`services/flight/powerClass.ts`) and the motor spec dialog all read it, so they agree on impulse and class. Burn time and, in the report and the spec dialog, average thrust are left blank rather than taken from the curve. Catalog and file parsers still class a motor from its own curve as they read it, since that runs with no engine loaded.

## Build → run pipeline

1. [engine-java](https://github.com/AstraRocket/engine-java) (extracted core + `src/shims/` JVM-only replacements + `src/jdkstubs/` a JDK `Collator` stand-in + `src/api/OpenRocketEngine` @JSExport facade) is compiled by TeaVM to **two targets**: a **WASM-GC** module and a **JavaScript** module. Both come from the same sources and land in engine-java's `dist/`; [engine-astra](https://github.com/AstraRocket/engine-astra) builds `astra-kernel.wasm` into its own `dist/`.
2. Each engine's GitHub release ships them in an npm tarball, which `web/package.json` names by URL. `npm ci` installs the tarballs, and its postinstall copies the files into `web/` (gitignored), so the web app builds without a JDK or Rust. `npm run engines` copies an engine checkout's `dist/` there instead, for unreleased engine work:
   - JS → `web/src/engine/vendor/openrocket-engine.mjs`
   - WASM → `web/public/engine/openrocket-engine.wasm` (+ its `*.wasm-runtime.js`) and `web/public/engine/astra-kernel.wasm`
3. `web/` imports them through the typed `backends/openrocket/openRocketEngine.ts` wrapper, which only `engine/backend.ts` imports; React never touches the raw modules.

**Backend selection.** Settings ▸ Simulation ▸ Engine picks the backend: Automatic (the default), OpenRocket (WebAssembly), OpenRocket (JavaScript) or Astra. Automatic is OpenRocket: `engine().load()` loads **WASM-GC** (faster) and falls back to the **JS** build when the browser lacks WASM support or a load fails. Both are loaded **dynamically** (a separate chunk / fetch), so only one is ever downloaded, never both. Astra is engine-astra's Rust kernel (`web/public/engine/astra-kernel.wasm`, loaded by `web/src/engine/astra/`): it answers every read itself and never falls back to OpenRocket, so a kernel that fails to load fails the engine's load, with Retry. The choice is stored under `<prefix>:engine` (`astrarocket:engine` on the main build; a channel build uses its own prefix) (`storeBackendPref` in `web/src/engine/backend.ts`), and the page reloads to apply it, since the backend is chosen once per page, the sim workers' included; the workspace is kept by the unload flush and restored on load. Settings is the only way to choose; the address never picks the engine. A stored `js` / `wasm` from before astra still reads as the OpenRocket builds, and a stored `compare` works in development builds only. The header badge shows which is live (`wasm`, `js` or `astra`). A run flown on OpenRocket shows as outdated on Astra, and the other way around: on Astra the result key carries `engine: 'astra'` (`simPrefsOf`), which OpenRocket's keys leave out, so saved runs keep their keys. The end-to-end suite runs on any backend with `E2E_ENGINE=astra` (or `or-js`, `or-wasm`), which seeds the stored choice (`web/e2e/base.ts`). The two backends are not bit-identical. The JS build drops parentheses from some expressions where the right operand has the same precedence (`offset + (outer - inner)` compiles to `offset + outer - inner`; also `a * (b / c)`), so it rounds differently from the Java source in places, while the WASM build follows the source. Static figures and sweeps differ by 1 or 2 ulp and flights by small integrated drift. Where a 1-ulp position decides a discrete choice (the slice count of a canted fin root) the JS build can differ by much more, about 1e-5 relative in the one case found. The parity test ([engine-java's README](https://github.com/AstraRocket/engine-java#tests)) and the contract scenarios (`web/tests/contract/`) hold them to bands; the astra mass model matches the WASM build exactly.

**The compare backend** (`engine/backends/compare.ts`) is for development only: a stored `compare` is honored only under `import.meta.env.DEV`. OpenRocket is the reference and answers; astra is the candidate. Every design read, `checkExpressions`, `motorStatistics` and `motorSimilarity` run on both, and `engine/compareResults.ts` diffs the answers (bands of 1e-12 relative and 1e-15 absolute, after a JSON round trip, with the kernel's per-build part keys stripped) and logs each difference with `console.warn`. A read astra does not implement is skipped. `compareResults.ts` also checks the contract scenarios.

TeaVM requires `optimization = NONE` + `fastGlobalAnalysis = true` (see engine-java's [`build.gradle`](https://github.com/AstraRocket/engine-java/blob/dev/build.gradle)) - its default optimizer miscompiles the kernel (zeroes masses / collapses fin instances). WASM-GC additionally needs the copy-constructor `ArrayList.clone()` patch (its strict casts reject the JVM's `(ArrayList) super.clone()`).

**Threading.** The **interactive** engine calls - live CG/CP/stability on every edit (`staticInfo`), the aero sweep (`getAeroSweep`), component info - run **synchronously on the main thread** (they're fast, ~ms, and want to be instant). The **flight simulation** (`simulate`, ~500 ms) runs in a **Web Worker** with its own engine instance, so a run never freezes the UI (`engine/simClient.ts` + `engine/simWorker.ts`; the worker builds the identical rocket via the shared `services/design/buildRocket.ts`). Running several simulations is a **pool** of those workers, up to one per core less one and capped at four, so a batch flies several at a time rather than one after another; the rest queue, and idle workers are reaped. `simulate()` inside a worker is a synchronous engine call, so one request per worker is what lets a hung simulation be killed on its own without disturbing the others.

**App state.** The workspace is one Zustand store, `useWorkspaceStore` in `web/src/state/store.ts`, composed of eleven slices. `store.ts` itself is the editing core: the design tree, its build and undo history (edits in `editSlice.ts`). `state/configSlice.ts` holds the flight configurations, `state/simSlice.ts` the simulations and `state/runSlice.ts` running them, and `driftSweepSlice.ts`, `motorGuideSlice.ts` and `optimizerSlice.ts` hold the batch tools. Smaller stores sit beside it: `engineStore` (the live backend), `helpStore`, `updateStore`, `requestStore` and `catalogNoticeStore`. `state/viewSlice.ts` holds navigation (which tab and pane are open, the center view, the schematic's controls), which is not part of the design and is not in undo history. `state/fileSlice.ts` holds opening, importing and replacing the workspace, including `openOrkFile`, `openExample` and `homeForImport`. `state/designLibrarySlice.ts` holds the saved designs (`openDesign`, `saveDesignAs`, `renameDesign`, `deleteDesign`), and `state/exportSlice.ts` holds saving and exporting (`saveOrk`, `saveRkt`, `exportPrint`, `saveRasaero`, `exportJson`, `exportComponent`). `state/workspaceHandoff.ts` holds what they share: the claim tokens that make an overtaken action stop, and the flush of the outgoing design. `state/workspaceSelectors.ts` holds the store's pure helpers and selectors (`selectActive`, `selectConfig`, `selectDesignName`), outside `store.ts` because the slices read them while `store.ts` is still loading. `state/workInProgress.ts` answers whether a reload now would interrupt something (`workInProgress`): a batch of flights, a drift sweep, the motor guide or optimizer, a file being saved, or a dialog waiting on an answer. `reloadLosesWork` adds what a reload would take away: undo history, an edit not yet stored, or a save that is failing.

The store holds the run preferences as `simPrefs`, copied from Settings, and `runSim` / `runSims` read them from there. Each run resolves with an outcome per simulation (`landed`, `failed`, `skipped`, `canceled`, `dropped` or `busy`), and a second batch while one is flying is refused with `sim.busy`. `hydrate` and `resetWorkspace` bump a `quietReplace` counter so the autosave skips the save that follows a swap (`hydrate` does not when it repaired a value, so the repair is saved), and why the design does not build is `buildErr`, kept apart from `err` (the failure of the last action) so a rebuild cannot clear a message before it is read.

## Startup capability check and the compatibility page

`web/compatibility.html` is a second Vite page (`build.rolldownOptions.input` in `web/vite.config.ts`), outside the React app. It is plain ES5 and plain CSS on purpose: it has to load and report in the browsers the app cannot run in. It uses the app's theme colors as hex values and reads the saved theme the way `index.html` does.

**One set of checks.** `web/public/capability.js` defines `window.AstraCapability`: the requirement checks (ES2022 syntax, the Tailwind v4 CSS floor of `oklch`, `color-mix` and `CSS.registerProperty`, module workers, localStorage), the WASM-GC probe, WebGL details, and the two speed tests (`gpuBench`, a fill-heavy shader read back with `readPixels`; `cpuBench`, an RK4 loop). Both `index.html` and `compatibility.html` load it as a classic script, so the gate and the page cannot disagree. Files in `public/` are not transformed, so the storage prefix is passed in as an argument rather than read from `%STORAGE_PREFIX%`.

**The gate.** An inline script in `index.html` calls `AstraCapability.startup(prefix)` before the app's bundle loads:

- A missing requirement redirects to `compatibility?from=app`. The page's **Try anyway** link opens the app with `?compat=skip`, which the gate lets through.
- Otherwise it sets `window.__astraGraphics` to `{ enabled, reason, fps }`. `reason` is `'none'` (no WebGL), `'slow'` (under `GPU_MIN_FPS`, 30) or `'off'` (turned off by hand).

`web/src/services/app/graphics.ts` reads that value through `graphics3d()`. An absent value means on, which is what unit tests and any page without the gate get. `ViewToggle` disables the `3d` and `path` views through `Segmented`'s `optionDisabled`, and `CenterCanvas` and the Photo Studio tab in `ToolsPane` render `Graphics3dOffNotice` in their place. The decision is fixed for the life of the page.

**The stored result.** Under `<prefix>:compat-result:v1` the browser keeps `{ sig, at, blocked, webgl, fps, page? }`. `sig` is the user agent plus the WebGL renderer and vendor, so a browser update or a driver change discards it and the check runs again. The gate stores the short form; the compatibility page adds `page`, everything it displayed, and on a later visit shows that with its time instead of rerunning. **Check again** clears the key and reloads. A fresh run on the page goes through three steps (`STEPS`: the browser, 3D drawing, flight computation). `enter()` draws each step before starting its work, because the speed tests block the main thread; the ring's arc animates only `transform`, so it keeps turning through them. The gate runs the GPU test only when WebGL is present, no speed is stored and the mode is automatic.

**The 3D mode.** `<prefix>:graphics` holds `'on'` or `'off'`, set from the page's **3D views in AstraRocket** setting; absent means automatic. `decide()` applies it over the speed test. `web/e2e/base.ts` sets it to `'on'` in every test, because Playwright's Chromium renders with SwiftShader (about 8 frames a second) in CI, on platforms other than Windows and under `E2E_SWIFTSHADER=1`, and the 3D tests would otherwise find the views disabled there. Local Windows runs use the machine's GPU (`web/playwright.config.ts`).

## Offline & installability (PWA)

Everything the app needs is static (the WASM kernel runs the physics in-browser and there is no backend), so it can work with no connection at all. `vite-plugin-pwa` (configured in `web/vite.config.ts`) emits a service worker that precaches the app shell, the OpenRocket WASM engine, the materials catalog and the example rockets (about 15 MB, plus the built docs); the astra kernel and, in a deployed build, the motor and component catalogs are cached on first use instead (below), plus a web app manifest that makes it installable. Page loads themselves go network-first with the precached shell as the offline fallback, so a plain reload picks up a new deploy as soon as the CDN serves it, without waiting for the update prompt; the GitHub Pages CDN caches every file for ten minutes, so that is the floor on how fast a deploy can reach anyone.

What is kept out of the precache and cached at runtime instead (`workbox.globIgnores` and `runtimeCaching` in `vite.config.ts`):

- The **JS fallback engine** (~1.1 MB, emitted twice - main thread and sim worker), `CacheFirst` on first use. WASM-GC is the path essentially every current browser takes, so precaching ~2.2 MB of unused fallback on every install is a bad trade.
- The **astra kernel** (`astra-kernel.wasm`), `NetworkFirst` once a backend loads it, so only those who choose Astra download it.
- The **`data`-branch catalogs**, which the deployed build leaves out of its own files (`hostedCatalogs`): `StaleWhileRevalidate`, so they render instantly from cache and refresh in the background - which is how a weekly catalog refresh reaches an installed copy. The branch's `manifest.json` is `NetworkFirst` (3 s timeout), not stale-while-revalidate, because an old manifest names hashes nothing cached offline.
- The screen's **Japanese font** (120 files, 5 MB), `CacheFirst` as each is shown. The other screen fonts (`src/fonts.css`) are precached. The docs site and `compatibility.html` use that file too; the docs build emits its own copies, one set per language, and the precache leaves out the alphabets the guide does not use.
- The PDF report's **fonts** and Photo Studio's **skies**, `CacheFirst` on first use.
- The docs **search index**, which is not cached.

The worker is registered with `registerType: 'prompt'`, not `autoUpdate`: a silent activation reloads the page, which would interrupt an edit in progress. `components/layout/UpdateToast.tsx` asks instead. A waiting worker activates only when the page posts `SKIP_WAITING`, so an offer that is never answered would hold the tab on the old build for the life of the tab; the toast therefore applies the update itself once the tab has been hidden for `UPDATE_APPLY_HIDDEN_MS` (30 s, `services/app/updateCheck.ts`) with nothing in progress (`workInProgress`; `reloadLosesWork` for a tab that held the update back).

A waiting worker is taken up only when its build id is newer than the active worker's (`services/app/swBuild.ts`). A browser reports any changed `sw.js` as an update, older included, and the Pages CDN can serve the previous one for a few minutes after a deploy. `vite.config.ts` stamps each build with its build time and emits `sw-build-<id>.js`, which `sw.js` imports (`importScripts`) and which answers the page's request for the build id. **Check for updates** is in the app menu (`components/layout/UpdateCheckDialog.tsx`).

Icons are generated from `web/public/favicon.svg` by `npm run gen:icons` (rerun after changing the favicon). The maskable variant is inset to the ~80% safe zone because launchers crop to a circle or squircle and would otherwise clip the fins.

## The guide, and searching it

`website/` is a Docusaurus site and the only copy of the documentation. The deploy builds it once and uses it twice: published at the docs URL, and copied into `web/public/docs` so the app carries it. The in-app **Help** dialog (`components/layout/HelpDialog.tsx`) is a second _renderer_ over those built pages, never a second copy: it frames them and strips the site chrome with an embed stylesheet that ships with the docs (`website/src/css/custom.css`). `web/public/docs` is gitignored, so a dev build has no docs until `npm run docs:build` has been run, and the dialog offers the docs site instead.

Addressing is the whole offline story. `docs/<slug>/index.html` is the exact key Workbox precaches each page under; `docs/<slug>/` is not (`directoryIndex` is off), so every link inside the frame is intercepted and re-opened as a file. `npm run e2e:offline-help` proves it against a real build and a real worker.

The contents rail, the page headings and the search index are all read out of the sidebar and the markup Docusaurus builds into **every** page, so a new page is registered in `sidebars.ts` and nowhere else. (With one condition, noted there: a `collapsed` category renders its children into no page at all, and the whole group would go missing from the rail.)

**Two searches, because there are two places to search from.**

- The published site uses `@easyops-cn/docusaurus-search-local`, whose index is built with the site and fetched with a `?_=<hash>` of the sources behind it, so a deploy cannot be answered from a cached old index. That hash is what `docsDir` is for in this plugin and nothing else, which is why it lists `i18n` as well: the default is the English sources alone, so a Spanish-only change would not move it. That index is kept out of the app precache (`globIgnores` in `web/vite.config.ts`): it is about 1 MB per language, and the dialog could not use the plugin anyway, because the embed stylesheet hides the navbar its search box lives in.
- The dialog searches the built pages themselves (`services/app/helpSearch.ts`). The first search fetches every page the rail lists, splits each at its `h2`/`h3` anchors, and keeps that for the session. A section matches only if _every_ word typed appears in it, ranked heading over body over page title, and opening a result marks the words in the frame and scrolls to the first one. Because it reads the same precached files the frame renders, it works offline with nothing extra shipped and no index that can drift from the pages it describes.

## Motor data & thrust-curve caching

Motors come from [thrustcurve.org](https://www.thrustcurve.org), in two tiers that keep recurring API load to essentially one scheduled job (1 and 2 below). Two more pieces build on the catalog (3 and 4):

1. **Catalog (generated, fetched at runtime).** `web/scripts/sync-motors.mjs` sweeps thrustcurve for every motor, in production or not (out-of-production ones marked `oop`), and stages the specs and their bundled thrust curves (`web/scripts/lib/catalogStaging.mjs`); `web/scripts/sync-motor-digests.mjs` adds desktop's digests and writes the finished catalog to `web/public/data/motors.generated.json` (~1,150 motors). `public/data` is copied verbatim into the build rather than compiled into the JS bundle, and `services/app/remoteData.ts` fetches it on first use. `.github/workflows/sync-catalogs.yml` runs the sweep every Monday, by hand, and on a push to `master` that changes the catalog scripts, the workflow or the engine releases (`web/package.json`), and publishes the result to the orphan `data` branch, which the deployed app reads over jsDelivr (`VITE_DATA_BASE`), so a refresh needs no rebuild. The deployed app reads the two catalogs from that branch and nowhere else: its build leaves its own copy of them out (`vite.config.ts`), and the committed copy is what dev, preview and the tests read. To regenerate locally:

   ```bash
   cd web && npm run sync:motors && npm run sync:motor-digests   # regenerate the committed catalog (dev builds and tests)
   ```

   The catalog is **not** mirrored to `localStorage` - it ships its thrust curves, which is far too large for that - but it is memoized for the session and cache-busted by the content hash in `public/data/manifest.json`. thrustcurve.org itself is never called for the catalog at runtime.

2. **Thrust curves.** The sweep bundles each motor's curve samples into the catalog (1,063 of 1,156; the rest are flagged `noCurve`, having none published), so a picked motor builds its `MotorSpec` from local data (`web/src/services/motors/motorSpec.ts`: trapezoidal impulse → per-sample mass) with **no runtime call**. A `noCurve` motor is listed for its specs but cannot be selected or flown. The app does not ask thrustcurve.org for its curve at pick time: the sync already asked `download.json` for that motor and got no file with samples, so the same request at pick time would get none either. The weekly sync picks up a curve thrustcurve.org publishes later.

   **Imported motors.** A user can import a `.eng` (RASP) or `.rse` (RockSim) file - each carries its own thrust curve, so neither needs a thrustcurve lookup: `engParser.ts` / `rseParser.ts` parse them, the `MotorStore` persists the result (`motors:custom`), `loadCatalog()` merges it into the picker (flagged, deletable), and `catalogMotorSpec` builds its `MotorSpec` from the stored samples. `motorDb.importCustomMotors` picks the parser from the file's bytes rather than its extension, the way `designFile.ts` does for `.ork`/`.rkt`. This is user content, symmetric to custom materials.

   **`.rse` is the richer of the two**, and `rseParser.ts` is a TypeScript PORT of `file/motor/RockSimMotorLoader.java`, not an extraction of it, for the reason the `.rkt` reader is one: that class is SAX-based and pulls in SimpleSAX, WarningSet, MotorDigest, Manufacturer and ThrustCurveMotor.Builder, which is the file-loading machinery the extraction leaves behind. What the format adds over RASP is the motor TYPE (a hybrid imports as a hybrid), a delay list that can say _plugged_, the real launch CG, and a per-sample mass column - so `samplesToMotorSpec` flies the measured mass curve instead of reconstructing one from cumulative impulse. Three upstream pieces are deliberately not ported, each documented at the top of the file: `MotorDigest` (nothing here de-duplicates motors across files), manufacturer-based type inference (no `Manufacturer` table on this side), and `AbstractMotorLoader.calculateMass` - that last one because `samplesToMotorSpec` already does the identical arithmetic for every motor without a mass column, which `rseParser.test.ts` holds the two to.

   The motor picker's **source** filter (`motorDb.SOURCE_CHOICES`) shows catalog or imported motors, and imported ones by file format (`.eng` or `.rse`, kept as `fileType`). It appears only once a motor has been imported, and an import resets it to show everything, so the motors just imported are never hidden.

   Imported motors persist through the swappable **`MotorStore`** (`web/src/services/motors/motorStore.ts`; default `KeyValueMotorStore` over IndexedDB, key `motors:custom`). The catalog is not stored there: it is fetched and memoized as item 1 describes. Replace it with `setMotorStore(...)` to move motor data elsewhere - see **Where user data lives** below.

3. **Published nozzle exits.** `web/src/services/motors/nozzleExits.generated.json` holds the nozzle exit diameter the maker publishes for 284 AeroTech and Loki motors, copied from mmrocket-sim's `nozzles.json` (GPL-3.0; credited in [`ATTRIBUTION.md`](../ATTRIBUTION.md)), which they built from AeroTech's drawings and Loki's instruction sheets. It is bundled, not fetched, because only mmrocket-sim's maintainer can rebuild it. `npm run sync:nozzle-exits -- --source <path to nozzles.json>` refreshes it, matching each row to our catalog by maker, full designation and casing diameter (a row that matches no motor or more than one is skipped and listed). `buildRocket` passes each seated motor's exit to the engine as `MotorSpec.publishedNozzleExit` (`withPublishedExit`), and `astra` flies it only on the MMRocket aero model, when the stage's own nozzle exit is left blank. A motor's own exit (`MotorSpec.nozzleExitDiameter`, set in the motor picker or read from the `.ork`'s `<motor>`) comes before it, on every model and both engines. While either applies, the stage's panel lists the exit each motor flies and whose figure it is (`PublishedNozzleNote`), so a filled-in number is never mistaken for one the user typed. An imported motor has no published exit.

4. **Current versions of retired motors.** When a file loads an out-of-production motor, `services/motors/currentVersion.ts` (`currentVersionsOf`) looks for a motor in production that is the same one under the same name: same maker, common name, propellant letters and type, a diameter within 1.5 mm, a total impulse within 10%, and plugged-only or not alike. Each match becomes a note on the loaded-design banner, listing how the two differ (length, mass, impulse or delays). Only a note is made; the motor the file names is still the one loaded.

## Materials

Unlike motors, materials are **not** an external feed, but they are shipped the same way: a generated file under `public/data/`, fetched at run time rather than compiled into the bundle. Nothing in `src/` holds a material.

- **Built-ins** - `public/data/materials.generated.json` (97 entries: bulk / surface / line, with densities and groups), written by `web/scripts/sync-materials.mjs` from two inputs. Rows marked `upstream` are OpenRocket's own list, read straight out of its `Databases.java` and held to it by engine-java's extraction check (`extract/extract.mjs --check`); the rest come from the hand-maintained `web/scripts/data/materials.app.json`, which carries the adhesives (upstream has none, and a fin fillet is made of nothing else) and corrections to upstream values that are wrong. Each of ours cites the document its density came from. The editor's material picker fetches the merged file; the engine reproduces OpenRocket's mass/CG because it applies a material by its **density**.
- **Custom materials** - user-defined (name + density + group), persisted under `materials:custom`, merged into the picker by `services/materials/materials.mergeCustom` (a custom material replaces a built-in of the same name in place, and otherwise joins the group it names), and reusable across designs. The kernel accepts any density directly, so a custom material is just a named density. `services/materials/materials.ts` owns the domain rules; `materialStore.ts` is a typed store that sits on top of the shared key-value store (below).

- **Design materials** - desktop's per-document material database (`DocumentPreferences`, `<docprefs><docmaterials>` in the `.ork`), held on the tree as `tree.documentMaterials` (`services/materials/documentMaterials.ts`). It lives in one design, so it is saved with the workspace, has undo and travels in the file; a custom material is per browser and shared by every design. A material's identity is type, name, density and shear modulus, as desktop's `Material.equals`, so one name at two densities is two materials. The add form starts with **Save to library** cleared, as desktop's `CustomMaterialDialog` does, so a new material goes into the design unless the user asks otherwise.

**Editing a material** (`services/materials/myMaterials.ts`, `saveMaterial`) follows desktop's material manager, with one difference: desktop edits one shared `Material` object, and here each part holds its own copy, so an edit is a rewrite of the parts that use it (`materialEdits.partsUsing`, matched by name and density, not group, as `getComponentsThatUseMaterial` does). Editing a design material rewrites those parts and swaps the list entry in one undo step. Editing a library material leaves the parts on the old values, and if any part still uses the old material it is copied into the design so they keep it. Deleting a design material that parts use is refused, with the parts named; deleting a library material that parts use copies it into the design. On import, `ork/docMaterials.ts` parses desktop's `TYPE|name|density|shear|group` strings (and the older four-field form), counting the ones it cannot read in an `importNote.docMaterialsSkipped` note; on export it merges the block into the file's own `<docprefs>` or writes a new one. The list on its own is not a flight input, so changing it ages no result; rewriting parts does.

The material selection is applied to the kernel as a density override (`materialDensity`), so the **physics is exact** - mass/CG match OpenRocket regardless. Material **names** round-trip through `.ork` as well, including names upstream does not have, so a design still says what it is built out of when it is reopened here or on the desktop (`web/tests/services/files/ork/materialRoundTrip.test.ts` is what holds that). A material's density is carried in the file, so the engine shim never needs the table.

Because the catalog is a download it can fail to arrive. The picker says so rather than rendering an empty list, and keeps naming the material the part already has: an empty list and a lost name both read as "this part has no material", and neither is true.

## Components

Real manufacturer parts (Estes/Apogee/LOC/BlueTube/…), the third and last reference catalog (after motors and materials). It is the parts library desktop OpenRocket offers, read from the same two sources: the **OpenRocket-Components DB** ([`openrocket/openrocket-database`](https://github.com/openrocket/openrocket-database), the submodule OpenRocket builds its library from), the community-maintained `.orc` parts database, and the **internal** `.orc` files OpenRocket packs into its build under `datafiles/components/internal` (the legacy manufacturer files, several parachute makers and `RailButton_Database.orc`). (OpenRocket calls these "component presets"; here it's just the components catalog, symmetric with motors.)

- **`web/scripts/sync-components.mjs`** reads both sets of `.orc` XML, resolves each part's material to a density the way desktop's loader does (the part's own file by type and exact name, then the built-in materials of the engine's OpenRocket, read from its build through `MaterialDump` (`web/scripts/lib/builtInMaterials.mjs`, shared with the digest step), and density 0 with neither), normalizes units to SI, and stages the catalog in a temp file (`web/scripts/lib/catalogStaging.mjs`) for the digest step, which writes **`web/public/data/components.generated.json`** and the manifest (~5,200 parts, eleven types: body tubes, nose cones, transitions, tube couplers, centering rings, bulkheads, engine blocks, launch lugs, rail buttons, parachutes and streamers). Only rows identical in every field are dropped: desktop keeps parts that share a part number and tells them apart by digest. A nose cone row carries its wall and shoulder; a rail button row carries its diameters, heights, drag coefficient and mass. Both sets come from the build `npm run openrocket:build` makes of the commit in `engine-java/extract/UPSTREAM`: the database is the submodule that commit pins (`core/resources-src/datafiles/openrocket-database`), and the internal files are the ones the build packed. The run refuses a build of any other commit, and stops if the submodule's files differ from the copy the build packed.
- **`web/scripts/sync-preset-digests.mjs`** runs next. It compiles `scripts/preset-digests/PresetDump.java` against that same build and asks the desktop's own loader for each part's **digest** (without one, a saved `.ork` drops its link to the part) and its **stated mass**. The dumper reads the application's preset database, not the `.orc` files, and the script only adds fields to rows already in the catalog. A row is matched to a preset on type, maker, part number and description:
  - **Maker.** Names are compared the way desktop's `Manufacturer.matches` compares them: lower case, with every run of characters other than letters and digits turned into one space. A preset is found under every name the desktop knows its maker by (`Manufacturer.getAllNames()`), so "LOC Precision" in a file finds the desktop's "LOC/Precision".
  - **Part number.** Compared trimmed, because the catalog trims it and the desktop does not. A matched row takes the desktop's exact spelling, trailing spaces included, because `ComponentPresetDatabase.find` looks up a saved part by that exact string.
  - **Description.** Compared with whitespace collapsed. When no preset's description matches, the row still matches if exactly one preset has its type, maker and part number.
  - **Size.** When several presets remain, the row takes the one closest to its own sizes (the sum of relative differences over every size both state). At equal size, a preset no earlier row has taken wins, so two rows of the same size take one preset each.

  A row the build's library does not contain is removed from the catalog, and named in the run's report. The run refuses to write when a part still in the catalog has fewer digests than before (`digestChanges` in `scripts/lib/digestCoverage.mjs`, compared per type, maker and part number), or when the share of rows with a digest falls under the floor, overall or for any type with enough rows (`partProblems`). A stated mass becomes the row's `materialDensity`, the mass divided by the part's volume, so the part weighs what the catalog says. The volume is measured in the app's own engine (`scripts/lib/presetVolume.mjs`) rather than taken from the desktop's density, because OpenRocket builds disagree on a preset's volume. A rail button's stated mass (the button alone) becomes its `materialDensity` the same way, as `ComponentPresetFactory.makeRailButton` does. A part the engine gives no volume stops the run, unless the dumper reports the desktop's density for it as infinite (the desktop gives it no volume either): its mass then applies in neither build, and the row keeps its material's density and no `mass`. A row from one of the library's legacy files is marked `legacy` (`ComponentPreset.LEGACY`), and the picker hides those until **Show legacy** is checked, as desktop's chooser does. A parachute's stated mass becomes its mass override, and a streamer's stated mass is not carried, because the desktop does not apply it. A parachute row also takes what `Parachute.loadFromPreset` applies besides the canopy, read back from a desktop `Parachute` the preset was loaded into: the line count and length, the packed length and diameter where the preset states them, and the canopy and line materials with their densities where the desktop takes them from the preset (a part without one gets the default material when applied). `sync-components.mjs` writes only a parachute's diameter and drag coefficient. A rail button's mass override is the button, screw and nut masses (read by `sync-components.mjs` from the part file), and its stated drag coefficient its drag override. `presetVolume.mjs` repeats the geometry `catalogPatch` (`services/design/treeEdit.ts`) gives a row, because a script cannot import the TypeScript; `catalogPatch.kernel.test.ts` ("a stated catalog mass") builds every row with a mass through `catalogPatch` in the kernel and requires it to fly within 0.5% of that mass, which fails if the two drift apart.

  **To refresh the catalog** (needs a JDK for the digest step; see [Catalog tools](./DEVELOPER.md#catalog-tools)):

  ```bash
  cd web && npm run openrocket:build             # OpenRocket at the engine's commit, with its parts database
  npm run sync:components
  npm run sync:preset-digests
  npm run check:digests
  ```

- **`web/src/services/parts/componentDb.ts`** loads it (a discriminated union by `type`) and filters.
- **UI:** contextual **"Select a part…"** pickers in the editor for every type with a catalog (`componentKinds.hasCatalog`; an inner tube picks from the body tube rows). `treeEdit.catalogPatch` turns a row into node fields: geometry, material and density, a nose cone's or transition's shoulders (`presetShoulder`, as `Transition.loadFromPreset` applies them), a parachute's diameter, Cd, lines, packed size, canopy and line materials and mass override (anything the row leaves unstated goes back to a new parachute's value), a rail button's dimensions and its mass and drag overrides. Applying a part is pure app-side; the engine is unchanged.
- **The default design** is built from catalog rows (`DEFAULT_PRESETS` in `services/design/defaultRocket.ts`). Its nose cone, Estes PNC-50KA, takes the row's stated wall and shoulder and the density that spreads its stated 3.7 g over its volume, so it weighs what a picked PNC-50KA weighs.
- **Saved parts** - a component the user built, persisted under `parts:custom` through the swappable **`PresetStore`** (`services/parts/presetStore.ts`), the fourth store of the same shape as motors, materials and templates. Unlike a catalog row, which publishes a handful of dimensions, a saved part holds the **whole node**: `services/parts/customParts.ts` strips only what identifies the node it came from (`id`, `type`, `name`, `position`, `children`) and keeps the rest, so a cone's shoulder, a chute's lines, a tube's motor mount and the part's color all come back. `customParts` also projects each saved part down to a `Component` row (the inverse of `treeEdit.catalogPatch`, held to the catalog's own `isComponentRow`), so the picker searches, facets, fit-ranks and sorts one list rather than two; `catalogPatch` then applies the carried node instead of the per-type map. Saved parts sort ahead of the catalog under every column, because the picker draws a capped 200-row window and a part you saved must never fall off the end of it. Flagged with a ★ and deletable, like an imported motor.
- **The manage view** - `components/design/SavedPartsDialog.tsx`, reached from the menu beside the motor dashboard and the saved launch locations, for the reason those two exist: the picker only renders for a selected node of a matching type (`componentKinds.hasCatalog`), so it cannot show a saved bulkhead on a design that has none. It reads `customParts.listSavedParts`, which differs from `customRowsForType` in one way: a part that no longer projects to a row is kept, with a null row, because the only list you can delete from must not hide the parts the picker already drops.
- **Editing** - the dialog is master-detail (`layout="fill"`, list left at 300px, detail right), the shape the motor picker already uses, including its phone rule: one pane at a time under `md`, with a back control in the detail. `SavedPartEditor.tsx` composes the property panel's OWN pieces (`visibleFields` / `FieldRow`, `MaterialSection`, `AppearanceSection`), which is possible because all of them take a node and an `onChange` and nothing else; `RecoverySizingReadout` is the single store-coupled section and is the one it leaves out. A saved part's `id` is therefore opaque and stable (`custom:<base36 time>:<random>`): an id that encoded the label would make a rename inexpressible, since a new label would produce a different id and so copy the part instead of moving it. The label is what `saveCustomPart` matches on for "saving again under the same maker and name replaces it", and `updateCustomPart` keeps the id, refusing a label another part of the same type already holds.

Like the motor catalog, it is a generated file under `public/data/` fetched on first use (see above) rather than compiled into the bundle, so it costs nothing until a picker is opened - and it is published to the `data` branch on the same weekly schedule. Only the motors and components are read from the `data` branch: `remoteData.ts` reads the materials and contributors from the build's own copy (`BUILD_ONLY`), and `sync-catalogs.yml` does not publish them, because that sync does not regenerate them and a copy there would be older than the build's.

## RockSim (`.rkt`) I/O

Read by `services/files/rktImport.ts` and written by `services/files/rktExport.ts` - a TypeScript PORT of OpenRocket's `file/rocksim/` package, not an extraction of it. That package is SAX-based and pulls in the desktop's document, appearance and warning machinery; the schema it encodes is small enough to read directly, and reading it here keeps both directions on the same side of the engine boundary as the `.ork` pair: plain DOM, unit-testable, no kernel round trip. The element vocabulary, the unit factors and the four enums are transcribed from `RockSimCommonConstants.java` and its siblings, so an upstream bump can be diffed against those files.

**The specification is the handlers, not the element names.** `file/rocksim/importt/` (twenty of them) and `file/rocksim/export/` (the DTOs) are what a `.rkt` question is answered by; `RockSimCommonConstants.java` only names the tags. A dozen handlers do something the format alone gives no hint of, and reading the tag instead of the handler is how the reader came to be wrong about mass in four separate ways. Examples, each pinned by a case in `web/tests/services/files/rktDesktopParity.test.ts` that names its handler: a zero `<ID>` means a SOLID part, because `setInnerRadius` is `setThickness(outer - r)`; a recovery device's density may arrive in any of RockSim's three kinds and a BULK one only becomes areal once multiplied by the fabric's `Thickness`; a mass object's stated CG is measured from its parent's front and is already in its position, so it must be thrown away; most shock cords do not say they are shock cords; a fin set on a nose cone or transition must be converted to freeform or `addChild` refuses it outright; and a detachable pod is a strap-on booster.

Three conversions run through everything, and getting one wrong yields a design that is silently 2x or 1000x off rather than one that fails to load: RockSim is **millimeters** and **grams**, and every circular dimension in the file is a **diameter**. The exceptions are documented at their call sites - a parachute's `Dia` really is a diameter on both sides, and `ShroudLineMassPerMM` is kg/m despite its name.

**The package converts inbound by DIVIDING by its constant and outbound by multiplying**, and that direction is load-bearing: `ROCKSIM_TO_OPENROCKET_SURFACE_DENSITY` is `1/10`, so a surface density comes in at ten times the file's number and goes out at a tenth. Having those two swapped is a hundredfold error in each direction that cancels on a round trip, so a reader test and a writer test can agree with each other and with nothing else.

**One deliberate divergence:** every RockSim `RadialAngle` and `CantAngle` is degrees, and our nodes hold radians. The desktop importer feeds those degrees straight into `setAngleOffset`, `setRadialDirection` and `setBaseRotation`, all of which are radians, and its exporter writes radians back into the degrees field. We convert in both directions at all six sites, so an imported design differs from desktop's wherever a part carries a roll angle. Do not "align" these to upstream.

`services/files/designFile.ts` picks the reader from the file's bytes (a zip is a `.ork`; otherwise the root element decides), so `loadOrk` has one path for both formats and everything downstream - the notes banner, the safety-limit check, the unsaved-copy semantics - is shared rather than duplicated per format. The header carries one hidden file input per format, differing only in `accept`.

Neither side is lossless in general, and both say so: RockSim has ring tails, detachable pods and subassemblies we do not, and we have rail buttons and parallel stages it does not. The importer collects those into the loaded-design notes; the exporter returns the skipped types to the caller, which surfaces them rather than letting a user discover the gap when somebody else opens the file.

## Example rockets

The sixteen designs OpenRocket ships and opens from _File → Open Example_, bundled with the app under `web/public/examples/` and listed by a generated `examples.generated.json`.

`web/scripts/sync-examples.mjs` (`npm run sync:examples`) pulls them from the **same commit engine-java's `extract/UPSTREAM` pins for the engine** (read from an engine-java checkout), so an example can never demonstrate a feature the bundled kernel does not have. It also **strips each file's stored `<flightdata>`**: most of each file's bytes, and dead weight here: the importer reads only a stored flight's summary from it, and an example's summary would describe upstream's desktop run, not this kernel's (the app runs its own simulations). Stripped, the set is about 1.3 MB (`exampleLibrary.test.ts` holds it under 1.5 MB). Designs, appearances, decals, textures, the preview and thumbnail images and embedded thrust curves are untouched.

Deliberately **`public/examples/`, not `public/data/`**. The motor and component catalogs under `public/data` are refreshed weekly by `sync-catalogs.yml` and served from the `data` branch, because they change without the app; examples change only when the app is rebuilt against a newer OpenRocket. They are precached instead (`ork` is in the PWA's `globPatterns`), so an example opens on a first offline load.

`services/storage/exampleLibrary.ts` fetches the index and one file's bytes; `openExample` (`state/fileSlice.ts`) hands those bytes to **`openOrkFile`**, so an example takes the identical path a picked file does: the same notes banner, the same safety-limit check, the same unsaved-copy semantics, the same question when its name is already in the library, and no second code path. Reached from **Import → Examples**, and from the second tab of the design library.

`web/tests/services/storage/exampleLibrary.test.ts` imports and builds **every** example through the real kernel and resolves its motors against the committed catalog, so neither the strip nor an upstream bump can quietly ship a broken one.

## Geometry export (3D print / CAD / cut files)

Every printable output starts at `services/exports/solidMesh.ts`, which builds a **watertight solid** per component and is the choke point that refuses one it cannot make manifold (`solidForNode` returns null rather than writing a file no slicer accepts). From there:

- `services/exports/meshExport.ts` wraps three.js's STL / OBJ / glTF exporters, scaling meters → **millimeters** (`M_TO_MM`) because that is the unit every slicer and CAD tool assumes.
- `services/exports/threeMf.ts` writes **3MF** directly - it is a zip of three XML members (OPC content types, a relationship, and the model), not a three.js exporter, so it reads the geometry's vertex and index buffers itself. 3MF is the only one of the four that carries the part's **name**, a **color** and the **declared unit**, which is what makes a whole-rocket export useful rather than a pile of anonymous solids.
- `services/exports/dxfExport.ts` writes the flat outline of a plate-cut part.
- `services/files/componentFormats.ts` says which formats a component type offers (the tree's ⬇ button asks it, and it is deliberately free of heavy imports); `services/files/componentExport.ts` is the on-demand chunk that actually builds and downloads one part.
- `services/exports/rocketPrintExport.ts` is the whole-rocket path: it walks the design for printable parts, builds each solid by the same two routes `componentExport` uses (a disc/ring needs its parent tube's bore resolved), and writes either one 3MF of named objects or a zip of one file per part.

**Orientation is never changed.** Solids are lathed about Y and rotated into X (`solidMesh.ts`), so the rocket's axis runs along X and bodies export lying down. The print export's "place on the build plate" is a pure TRANSLATION for that reason: standing parts up would be right for tubes and wrong for every fin and ring, and it would make the 3MF differ from the STL of the same part.

## Reports and other exports

**PDF report** (`services/report/`, `components/report/`). jsPDF, loaded on demand so it stays out of the main bundle, writes the design (a vector side view from the app's resolved geometry, the header and the static summary, optionally per stage), motors and flight, charges and bays, parts per stage, templates for fins, nose cones and transitions, and the fin marking guide. Paper and orientation come from Settings. Static figures are the kernel's, per stage from scratch builds (`restoringEngine` rebuilds the live design afterward, since a scratch build resets the shared engine); flight rows are each simulation's summary, marked when outdated, and the dialog can run the simulations first. No raster image is embedded. The report is drawn once to learn whether any text is Japanese, then again in Noto Sans or Noto Sans JP, fetched from `public/fonts/` (about 0.34 MB, or 2.3 MB for Japanese); only the glyphs used are embedded. If the font cannot be fetched, it is saved in the built-in Helvetica. The file is saved with `saveBlob`, because jsPDF's own `save()` does nothing in an iOS PWA. The design and parts CSV live here too (`reportCsv.ts`).

**Flight path** (`services/exports/flightPathExport.ts`, `flightPath/`): KML, GPX and waypoint CSV, a port of desktop's `core.file.flightpath`. The built-in formats are Mustache templates rendered by the same code as the user's own (`<name>.<ext>.mustache`, the desktop convention, kept in the template store). Positions are the kernel's latitude and longitude series, or the east/north drift projected from the launch site. A user template is untrusted: Mustache has no logic, no partials are passed, escaping follows the output's extension (XML for KML, XML, HTML and SVG; formula neutralizing for CSV and TSV; string escaping for JSON; control characters stripped otherwise), and the output is only downloaded, never put into the page.

**Other exports.**

- **Flight video** (`services/exports/flightVideo.ts`): `MediaRecorder` over the 3D canvas at 30 fps, MP4 where the browser can and WebM otherwise, with the HUD drawn over it. `canRecordVideo` hides the option where neither works.
- **Schematic** (`services/exports/schematicExport.ts`): the on-screen SVG with a data header of the kernel's static figures, or that SVG rasterized (3840 px wide by default); the 3D snapshot takes the same header.
- **CSV** (`services/exports/csvExport.ts`): flight data with desktop's comment lines and separator choice, the aero sweep, events, the run table, the motor guide and the optimizer. Every text cell goes through `csvCell.neutralizeFormula`.
- **RASAero `.CDX1`** (`services/files/rasaeroExport.ts`, `rasaero/`): the selected configuration with the kernel's launch mass and CG, per stage for a staged design. What RASAero cannot hold is either refused (more than three stages, pods or parallel boosters, tube fins, some nose shapes, a fin count outside 3 to 8) or saved with a warning for each loss (non-trapezoid fins become the equivalent trapezoid, recovery past one apogee and one altitude chute is dropped, the wind keeps its lowest level, surface finishes reduce to the most common one).
- **Onshape** (`services/files/onshapeExport.ts`, `onshape/`): JSON for an Onshape feature (schema `1.2`) with the tree, each part's kernel figures, the kernel's static CP, motors, materials and colors. Fairings, protuberances and ignored parts are left out and reported.

## Flight configurations

A **flight configuration** is one way the rocket is set up to fly, and it is OpenRocket's own model: a motor per mount with its ignition, when each recovery device deploys, when each booster separates, and which stages are active. `web/src/services/flight/flightConfigs.ts` owns the type and the rules; `Simulation.configId` names the one a row flies, so several simulations share one setup and a change to it ages every flight that was flown on it.

The design tree holds the DEFAULT for deployment and separation, and a configuration overrides it **per field**: an empty field falls through to the part, which is what the editor shows as the placeholder. `configuredTree(tree, config)` writes those overrides into a copy of the tree before the build and returns the same object when there are none, so the rebuild key and the memo chains never see a change that is not one. Stage activeness cannot be expressed as a node value and is applied to the built rocket instead, by `setStageActiveById`, after the motors, since grounding a stage refreshes the configuration's active-motor list.

```
FlightConfig  →  configuredTree()  →  engineTree()  →  buildRocketTree()  →  setMotorById (+ setMotorIgnitionById) ×n  →  setStageActiveById ×n  →  simulate()
```

That one path is what the main thread and the sim worker both take (`services/design/buildRocket.ts`), so what you see and what you fly cannot drift.

**Numbering.** The kernel numbers stages in the order they are added, which is a pre-order walk over `stage` and `parallelstage` nodes, so a parallel booster nested in an early stage shifts every stage after it. `findParts.findStages` is that walk, and it is what the `.ork`'s `<stage number="n" active="…">` flags are keyed by; the facade itself takes a component id rather than a number, so nothing downstream has to reproduce the rule.

**Copies.** A part's per-configuration settings (its motor, its deployment override and its separation override) are keyed by its id, and desktop's `copy()` carries them with the part, so a duplicated booster or a split cluster flies loaded. `componentActions.reid(node, origins)` gives a copied subtree fresh ids and records each new id against its original's; the store's `commitTree(next, extra, origins)` passes that map to `flightConfigs.carryToCopies`, which gives each copy its original's settings in every configuration.

**Persistence.** Configurations live in the workspace (`version: 3`), not in each simulation. `services/storage/workspaceMigrate.ts` shape-checks every stored workspace read (boot, the unload journal, opening a library design) and refuses any other version, along with a workspace with no configurations.

## When a saved result goes stale

A run's numbers are kept and the row reads **outdated** rather than being thrown away, so a design edit ages a flight instead of destroying it, as OpenRocket does.

Outdated is **derived, never stored**. When a run is dispatched, the row records `resultKey` (`services/flight/simulations.ts`): one comparable string over everything the flight is computed from. `isOutdated` compares it with the key of the current inputs, so there is no trigger to forget, an edit undone back to the flown value reads current again, and the comparison survives a reload. The key covers four inputs, plus three that only some flights have:

| input                                                                            | in the key as                                                                                                                                                                            |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the design tree                                                                  | `flightKey(tree)`: every component but ignored ones, less the root's descriptive fields, part names and the recovery-bay keys (a renamed recovery device still counts, because a run names the device each deployment came from) |
| the flight configuration (motor, ignition, deployment, separation, stage active) | the configuration less its id and name                                                                                                                                                   |
| the simulation's launch conditions                                               | `launch`, less where the weather came from, the wind levels kept for display and the launcher                                                                                            |
| the run preferences in Settings ▸ Simulation                                     | `effectivePrefs`: the row's own overrides over the globals, read in `SIM_PREF_KEYS` order (`aeroModel` only when it flies MMRocket, `engine` only on astra)                              |
| the simulation's aero lookup tables                                              | `aeroTablesOf(sim.xmlExtra)`, only when it has them                                                                                                                                      |
| the design's custom expressions                                                  | `customExpressionsOf(tree)`, only when it has them                                                                                                                                       |
| astra-only flight settings                                                       | `astraFlightOf(sim)`, only on astra and only when the simulation sets one                                                                                                                |

**A new flight input has to go into `resultKey`**, or a change to it never ages a result. Results are **persisted** (`workspaceStore` splits them out to their own storage key), so a missing input does not merely mislead for a session: the row still claims to be current after a reload. A summary read from a `.ork` (`fileSummary`) carries a key and ages the same way.

`SimPrefs` is the authoritative list of settings a flight reads, and `SIM_PREF_KEYS` names them at runtime with a compile-time exhaustiveness check - adding a key to the type without listing it fails the build and the error names the missing key. `SimulationSettings` is a superset: `confirmDelete` and `autoRunOutdated` are interface behavior, so neither can move a number and listing them would age every result for nothing. `railExitVelocityMin` is keyed: the kernel flies it as the rod-exit threshold (`railExitMinSpeed`). The store takes a new `simPrefs` only when a flight-affecting key changed (`changedPrefKeys` compares key by key), because the settings store hands out a new `simulation` object on every unrelated change in it.

## Simulation extras

Four things a simulation can carry beyond the design, its configuration and its launch:

- **Custom expressions** (`services/flight/customExpressions.ts`): desktop's `<datatypes>`, stored on the tree as `tree.customExpressions` and evaluated by the engine after every step; each becomes a result series keyed `$symbol`. The engine validates them (`checkExpressions`, on each backend). They round-trip through `.ork` (`ork/dataTypes.ts`) and are in the result key.
- **Aero lookup tables** (`services/flight/aeroTables.ts`): desktop's `<draglookup>` and `<stabilitylookup>` (or the older path-only form), kept in the simulation's `xmlExtra` passthrough and rewritten there in desktop's own form when edited. The kernel applies them (`dragLookup`, `stabilityLookup`), and the app reports a flight that leaves a table's Mach or angle-of-attack range (`aeroRangeFindings`). `aeroTableFile.ts` downloads one as CSV without a byte-order mark, which desktop would read as part of the first column name. They round-trip through `.ork` and are in the result key when present.
- **Flight rules** (`services/flight/flightRules.ts`): stop, ignite or deploy on an altitude or speed, with a delay. Only astra flies them (engine-astra's [`kernel/src/sim/flight/rules.rs`](https://github.com/AstraRocket/engine-astra/blob/dev/kernel/src/sim/flight/rules.rs)). They live on the simulation in the workspace and the design library, not in the `.ork`, and are in the result key only on astra (`astraFlightOf`).
- **Safety limits** (`services/flight/safetyLimits.ts`): the NAR and Tripoli codes' rod angle (30° for a model rocket, 20° for high power) and pad wind (20 mph), checked against the configuration and the launch conditions before a run and when a file loads. They are rules, not inputs, so they are not in the key.

## Batch tools: the optimizer, the motor guide and the drift sweep

Three tools fly many flights from one simulation. They share the sim workers and one set of rules (`state/runBasis.ts`), and each has its own slice (`optimizerSlice.ts`, `motorGuideSlice.ts`, `driftSweepSlice.ts`).

**The worker pool** (`engine/simClient.ts`) holds one engine per worker, `min(cores - 1, 4)` of them, one request each, and closes a worker idle for 60 s. A flight times out after 30 s (120 s while the engine is still loading). Canceling drops a queued request and terminates the worker running one, since a flight in the engine cannot be interrupted.

**What a run is pinned to.** `batchBasis` captures the tree, the simulation's inputs, its `resultKey`, the effective preferences and one seed before the first await, so every flight in the batch flies the same rocket and weather. `jobSlot` gives each kind of job one current run: starting another of the same kind aborts the first, and `mine()` keeps a replaced run's late answers off the progress counter. Different kinds can run side by side, with each other and with an ordinary batch of simulations, sharing the pool; `jobRunning` (any of them busy) only holds back the update reload (`workInProgress`).

**Stale, not stored.** Each result carries the tree, inputs and key it was flown with, and `flownStill` compares them with the current design, using the same `resultKey` that marks a simulation outdated. None of the results is persisted: they live in the store's memory, and replacing the workspace aborts the work and clears them.

- **Optimizer** (`services/flight/optimizer/`): desktop's `optimization/general` search, with each parameter scaled to 0..1, golden-section search for one parameter and Dennis-Torczon multidirectional search for several, stopping when the step is under 0.005. Unlike desktop, a point is clamped to the bounds. The search runs on the main thread: each point is applied to the tree there (`applyParams`) and evaluated in a worker (`optimizePointInWorker` → `evaluateOptPoint`), which builds the rocket, skips the flight when the point breaks a stability limit or misses a stability goal, and otherwise flies it in summary mode. Points are cached by value, a refused point scores worst, and a run stops at 500 points (`limit`). It publishes every step (`running`, `converged`, `canceled`, `limit`), and a design edit mid-run marks the result stale rather than dropping it. **Apply** is one undo step, refused while running, when stale, or when the best point is the start.
- **Motor guide** (`services/flight/motorGuide.ts`): up to 8 motors, each flown at a middle delay and again at the listed delay nearest the kernel's optimum when that differs, so at most 16 flights. A guide flight asks for the full series, because thrust-to-weight at rail exit is not in the summary. A canceled guide keeps the motors it finished, marked partial; a design edit mid-run marks the result stale rather than dropping it, and **Use** is refused while it is stale. **Use** makes a new configuration and a copy of the simulation in one undo step.
- **Drift sweep** (`services/flight/windSweep.ts`): a grid of wind speeds and headings (up to 12 by 36, trimmed by headings to at most 200 flights) in an arc around the simulation's own wind. Each cell scales and rotates every wind level (`sweepLaunch`), keeping the turbulence intensity, and flies in summary mode; the landing point of every branch is collected. A canceled sweep keeps nothing, because cells finish in no set order and a partial envelope would understate the drift; after **Cancel** the panel says so. A design or settings edit mid-run keeps the finished sweep and marks it stale, as the guide and optimizer do.

**One flight job at a time** (`state/flightLock.ts`). Every job flies through the one sim worker pool, so while any job flies, no other may start: a simulation run, the motor guide, the optimizer, a drift sweep, a Benchtop flight or Benchtop guide, and the forecast-hour landings. The store's jobs are read from their run flags (`storeFlight`); the jobs a component flies itself hold the lock while busy (`useReportFlying`). Each store action refuses with "Already flying: <job>" (`heldByFlight`), and every start button is disabled with that reason (`useFlightHeld`); auto-run waits. A job does not block itself, since its own button is a Cancel while it runs. Monte Carlo, when it comes, is one more job in `FlightJob`.

`engine/batch.ts` (`batchBySimulating`) is the engine contract's `runBatch` on OpenRocket, which has no batch runner of its own: one summary flight per sample, with the requested metrics and expression reductions (apogee, min, max, final) read in TypeScript. astra runs a batch in the kernel. The worker has no batch message: the three tools above fly through `simulateInWorker` and `optimizePointInWorker`, one flight or point per call.

## Opening `.ork` files

**Open .ork** loads an existing OpenRocket design at **full fidelity** - any design the engine's component-tree API supports (stages, transitions, couplers, rings, bulkheads…), not just the fixed editor layout:

```
.ork (zip)  →  orkFile.importOrk()  →  RocketTree  →  OpenRocketDesign.buildTree()  →  staticInfo() / simulate()
```

- **`web/src/services/files/orkFile.ts`** re-exports the reader (`orkImport.ts`) and the writer (`orkExport.ts`); the reader unzips with `fflate` (`ork/importUnpack.ts`, with a zip-bomb guard) and parses the OpenRocket XML with `DOMParser`. No Java loader, no network - OpenRocket's own `.ork` loader lives in _core_ (`core/.../file/openrocket`), but parsing in JS is far lighter than dragging it through TeaVM.
- **`web/src/services/files/loadOrk.ts`** orchestrates: `parseDesignFile` (either format, `designFile.ts`) → `buildForImport` → resolve EVERY flight configuration's motors against our catalog (`matchCatalogMotor` → `catalogMotorSpec`, one resolution per distinct motor however many configurations use it, falling back to a curve the file embeds) → `staticInfo` on the one the file marks default. `wireLoadedOrk` then turns each configuration into a `FlightConfig`, keeping the file's own `configid`, and keeps the file's simulations, each with its stored summary and run settings (a file with none gets one simulation per configuration). Unresolved motors / unsupported components surface as notes on the loaded-design banner.
- **Import notes are keyed** (`services/files/importNote.ts`). An `ImportNote` is either `{ key, values? }`, naming an `importNote.*` translation (present in all ten locales) and the data it interpolates, or a plain string, which is final text: a repair note the app translated when it made it, or a note a workspace saved by an older build already holds. The `.ork` and `.rkt` importers emit keyed notes, and `LoadedBanner` renders each with `importNoteText(n, t)`, so a note reads in the language the app is showing now, not the one it had when the file was opened.

**Save .ork** exports the current design (`orkFile.exportOrk` → zipped with `fflate` → downloaded via `web/src/services/files/saveOrk.ts`), with every flight configuration it holds: a file that came in with three goes out with three, each writing its own motors, its own `<deploymentconfiguration>` and `<separationconfiguration>` blocks and its own stage flags. Export → re-import is verified **bit-identical** (same mass/CG/CP/stability), and the files re-open in desktop OpenRocket.

## Saved launch locations

A launch location is a named site: `latitudeDeg`, `longitudeDeg` and `launchAltitudeM`, in SI. It holds nothing else; the rod, the wind and the atmosphere are conditions on the day, not properties of a field.

`services/storage/launchLocationStore.ts` is a typed store over the shared key-value store, swappable via `setLaunchLocationStore`. Its key is `pads:custom`, the feature's older name, kept because existing browsers hold saved sites under it. Saves are validated against the same ranges `LaunchPanel` clamps to, so a hand-edited blob cannot put a latitude past ±90 into the kernel or a KML origin.

- `LocationPicker.tsx` (top of the launch panel's Site group) writes through the panel's own `onChange` / `onCommit`, so applying a location is an ordinary undoable edit.
- `LocationsDialog.tsx` is the list. It applies through `patchLaunch`, so one component serves both the panel's ⚙ and **menu → Launch locations**, where no site field is on screen.
- `LocationEditor.tsx`, shown inside `LocationsDialog`, edits in full and creates from nothing. Its `min` / `max` are the store's ranges, so `NumberInput` clamps what `isLocation` would reject.
- `useLocationList.ts` numbers its reads and drops a superseded answer, because the session's first IndexedDB `list()` is the slowest and would otherwise overwrite a newer one.

Which location is current is derived by comparing the numbers, not by remembering an id: the fields can change by import, by geolocation or by hand.

### Maps

`SiteMap.tsx` draws the site; `services/map/slippyMap.ts` holds the Web Mercator projection, the tile sources and the viewport math. There is no mapping library: one point, drag, pan and zoom is the whole requirement, so tiles are `<img>` tags at computed offsets, and a pure projection can be tested against hand-computed figures. `SiteMapDialog.tsx` is the same map over the launch panel, whose column is too narrow for a field and its surroundings.

- Tiles come from Esri (`World_Imagery`, `World_Street_Map`), whose paths are `{z}/{y}/{x}`, not `{z}/{x}/{y}`. A Workbox `CacheFirst` rule keeps up to 1200.
- **Never point a tile layer at `openstreetmap.org`.** The OSM Tile Usage Policy reserves those servers for OpenStreetMap's own use and the requests are blocked; Esri's street map carries OSM data and credits it. A unit test and an e2e test both enforce this.
- Tiles must send a referrer, and are requested with CORS, as are their service-worker entries: an opaque response cannot answer a CORS request, and a texture loaded without CORS taints the 3D canvas and silently breaks image export. The cache is `astra-map-tiles-v2`.
- Three consecutive tile errors with none loaded swap in a coordinate graticule rather than a gray box. Not a drawn coastline: a rough one puts the pin in a shape that is nearly a country.
- Pan and click-to-place handlers ignore pointer events starting on a control, and take the drag capture on the box rather than `e.target`, which is usually a tile that unmounts as the pan scrolls past it.

### The same tiles under the results views

`GroundTrack.tsx` lays tiles under the plan view and `LandscapeGround.tsx` lays them on the 3D path's ground ([The 3D path's ground](#the-3d-paths-ground)). `services/map/tileLayer.ts` holds the satellite/street choice, the on/off state, the terrain and its height, and whether landings are in 3D, so the answer is the same wherever it is switched. It keeps them in local storage, not in the settings, and starts with everything off, so a new browser fetches nothing until asked. The Privacy page says that a map left on is fetched again.

- Both results views start **off** and fetch nothing until asked; the rings and the trajectory are the measurement. `SiteMap` draws imagery by default, because there the picture is the answer.
- The plan view does not use `SiteMap`'s fixed `SITE_ZOOM`. `zoomForMetersPerPixel` picks the zoom nearest the resolution being drawn, rounding in log space; rounding up lays out up to twice the box in each direction, which is four times the tiles. The plan view scales by the leftover fraction so imagery bends to the rings. `trackExtent` floors at `MIN_EXTENT_M` (50 m), since a still-air flight lands a tenth of a meter from the pad.
- `<img>` tiles carry `max-w-none` and an explicit CSS size; the reset's `img { max-width: 100% }` is relative to the containing block, and the plan view's layer is deliberately narrower than its box when imagery is magnified.

### The 3D path's ground

Every camera of the 3D path stands on the same ground (`flight3d/useFlightLand.ts`, `FlightLandscape.tsx`). It is a bare floor until a map, terrain, a landing zone or the **Landscape** camera asks for more; then at least 6 km each way from the pad is laid over it. It does not depend on the camera otherwise, so changing cameras fetches nothing.

- **Tiles.** `services/map/landscapeTiles.ts` lays tiles for the whole square, each split up to three times toward the pad, so the pad's detail costs about 100 tiles and not thousands. It stops at zoom 17: past it Esri answers with a "not yet available" picture for much of the world's open country. `landscapeMesh.ts` gives each a skirt, because neighbors of different zooms do not meet exactly.
- **Terrain.** `useTerrainScene` fetches a second, wider height field. The drawn flight lands on it; `trueScene`, behind the numbers, stays on the finer field, so a figure does not change with the camera.
- **Level ground**, with terrain off, is one of `GROUND_LAYER`'s layers, drawn in order and without depth under the grid, so its tiles have no skirts. Ground with terrain is drawn with depth.
- **Cameras** keep above it: the rig asks the drawn ground's height under the eye, in the close views too.
- **Zones and hazards** are painted to canvases and mixed into the ground's own shader (`landscapeOverlay.ts`). A second mesh over the ground would poke through it, and the logarithmic depth buffer ignores `polygonOffset`. They start on, and the choice is kept in the settings (`flightZone`).
- **The prediction and the forecast hours** are held in `state/landingZoneStore.ts`, each with the result it was for. The Landing view runs them and drops one left unfinished when it closes. `LandingResults.tsx` puts both on one map; `hourMarks.ts` gives that map and the 3D path's flags (`scenery/HourFlags.tsx`) the same labels and outline.
- **Wind arrows** come from `airVelocityAt`, the launch's wind without turbulence, the same at every place. They start off, the choice is kept in the settings (`flightWind`), and their size goes by the view: kilometers of them in Landscape, the flight's own height around the pad in the others. Nothing here models flow over terrain, and the panel says so.
- **The Landing view's 3D** (`environment/Landing3D.tsx`) is the same `FlightPathPane`, opened on the Landscape camera, with the stage picked there and in the view held as one. Whether it is on is kept in the browser with the map layer and terrain.
- Picking the Landscape camera, or the Landing view's 3D, turns on imagery and terrain, which are otherwise off until asked. The Privacy page says so.

## Open-Meteo requests (the anonymous fetch frame)

Every Open-Meteo call goes through `anonymousGet` in `services/weather/anonymousFetch.ts`. That covers the forecast, the historical archive, place search, and single and gridded elevation. The callers are the Weather dialog, Find a place, the Landing estimator and its terrain grid, and **Fly the hours around this forecast**. The Privacy page promises that these requests "do not identify this app or the site hosting it", and the frame is what keeps that promise.

**Why a frame and not `fetch`.** A plain `fetch` from the app can drop cookies (`credentials: 'omit'`) and the Referer (`referrerPolicy: 'no-referrer'`). It cannot drop `Origin`: the browser adds `Origin: https://astrarocket.github.io` to every cross-origin request and page code cannot change it. The browser takes `Origin` from the document making the request. A frame sandboxed with `allow-scripts` and without `allow-same-origin` has an opaque origin, so its requests go out as `Origin: null`. Open-Meteo answers `Access-Control-Allow-Origin: *`, so the frame can still read the replies. **Do not replace `anonymousGet` with `fetch`**: the requests would still work, but the Privacy text would become false. Open-Meteo still sees the IP address, the User-Agent, the query and a paid key if one is set. Only the header naming the site is gone.

**How it works.**

- On the first request the app makes one hidden frame from `srcdoc`. The frame's program is the fixed text `FRAME_SCRIPT` in `anonymousFrameScript.ts`, which carries no DOM types so `vite.config.ts` can import it.
- The app writes a random nonce into a `<meta name="nonce">` tag beside the script. The frame creates a `MessageChannel` and posts `{ ready: nonce }` to its parent with one port attached.
- The app takes the port only from the frame's window, with the matching nonce. From then on requests and answers travel only over that port, never through `window.postMessage`.
- The frame fetches only `https://` URLs, with no credentials, no referrer and no cache, and cuts a reply off at 2 MB. The app checks the cap again on its side.
- A frame that does not report ready within 5 s is dropped, and the next request makes a new one.

**Why the port and nonce.** The app's frame window object stays the same when the frame navigates, and a top-level page that frames the app can navigate any frame nested under it. Before the port, the app checked only the sender's window and posted requests to `'*'`. A hostile page framing the app could therefore swap in its own document, read every request (coordinates, dates, the Open-Meteo key) and answer with forged weather. The new document cannot know the nonce, so it never receives a port and is never heard.

**Content-Security-Policy.** A `srcdoc` frame runs under its parent's policy. `FRAME_SCRIPT` is fixed text so that the CSP the build writes into `index.html` (the `content-security-policy` plugin in `vite.config.ts`) can allow it by hash. The nonce stays out of the script so the hash never changes, and `connect-src` lists `https://*.open-meteo.com` for the frame's fetches. If you change `FRAME_SCRIPT`, the build picks up the new hash on its own.

## Landing estimator

`services/landing/` (the Tools tab's Landing tool) estimates where a descent lands **without flying anything**. The user gives apogee and descent rates (one, or drogue and main with the main's deploy height); `descentDrift.ts` steps down in 10 m slices, drifting with the forecast wind at each slice's middle, until it reaches the ground. `landingEstimate.ts` flies the nominal descent at the chosen hour and then a spread around it (two hours either side, wind speed ±20%, direction ±15°, descent rate ±10%: up to 135 descents) and fits the same drift ellipse the Environment landing view draws.

It asks Open-Meteo, through the anonymous frame above, for three things: the pad's elevation (unless typed), the forecast, and a 15 by 15 terrain grid around the pad, sized from a flat-ground first pass (half-width 1.5 times the reach plus 500 m, between 1 km and 30 km) and sent as three requests of up to 100 points. The terrain is shifted so its height at the pad equals the pad's elevation. With no elevation the estimate stops; with no terrain it falls back to flat ground and says so. Answers are cached in memory by URL for 30 minutes. The inputs and the last result are kept in module memory, not storage, and a result reads as outdated when the inputs change.

## Landing zones and AltimeterCloud

Two features show where landings spread and what is under them: the Landing estimator, and **Predict the landing zone** on the Landing view (`EnvironmentLandingZone.tsx`), which flies the design itself. They share everything but the flights.

- **Winds.** `services/altimeterCloud/ensembleWinds.ts` fetches NOAA's GEFS ensemble and turns each of its 31 members into wind levels through `proposalFor`, the rules a forecast's wind goes through. The estimator shares the same `landingFlights` total out over the members as descent rates from 10% under to 10% over the one typed. `services/flight/flyEnsemble.ts` flies the design under each in the engine, sharing out the total `services/landing/landingFlights.ts` holds (1 to 300, kept in local storage) with `flightsEach`, rounded up, and the same turbulence seeds under every member. `flyForecastHours` shares the same total over its hours and gives each hour the middle of its flights. With no ensemble, the estimator keeps its fixed changes and its 2σ ellipse, and the Landing view says none is held.
- **Zones.** `services/landing/landingZones.ts` smooths the landings with a Gaussian kernel and outlines the smallest areas holding 50%, 70% and 90% of it. The kernel's width is set by the number of winds, not flights, because repeats under one wind are not separate draws of the weather. It also draws 10,000 landings from the smoothed spread, with a fixed seed.
- **Hazards.** `services/altimeterCloud/landingHazards.ts` fetches water, roads, power lines, trees, turbines and terrain over one square and counts those 10,000 landings on each. The square is at most 10 km, the largest the service sends as text, because the anonymous frame carries only text. A grid that is less than 99% covered is dropped and reads "no data", since a gap would read as no hazard. So is a terrain grid with impossible heights: the service's data is corrupt in places (a 29,674 m peak at Cape Canaveral), and its false slopes would read as steep ground. There is no pass or fail rating: the thresholds would be the app's own invention.

**Requests.** All go through `anonymousGet`, like Open-Meteo's, from `altimeterCloud.ts`. A run is one weather request and six for the grids. Without a key the service allows 20 grid requests per 5 minutes and 120 an hour, about 3 and 20 runs; with the user's own key (`altimeterCloudKey.ts`, kept like the Esri and Open-Meteo keys) 60 and 400. The key travels in an `X-API-Key` header, which the frame adds, so it stays out of addresses and server logs. The service refuses every request with a key it does not know, so a 401 or 403 marks that key as refused and the request goes again without it; `AltimeterCloudKeyNote` says so, and also says when a 429 means the limit is used up. **Predict the landing zone** and **Estimate landing** ask before they run (`confirmAltimeterCloud.ts`), with the limit that applies. To spend less of it, the square is rounded to 0.01° and whole kilometers and answers are kept for 30 minutes. A refusal arrives with HTTP status 200 and `success: false`. The service is free for non-commercial use and asks for a credit with a link, and the OpenStreetMap grids are under the ODbL: `AltimeterCloudCredit` carries both.

**Map size.** The Ground track and Landing views draw their maps at one size, from `planSize.ts`. The Landing view and the Tools pane scroll, so each measures itself and hands the height down; the Landing estimator's map follows the same rule. Both put their controls, map and results in one, two or three columns by their own width, not the window's (`LandingColumns.tsx`), and `Map3dFrame.tsx` gives both 3D views the map's height.

**The estimator in 3D.** `flight3d/DescentPath3D.tsx` draws the descent with no `FlightResult`, rocket or playback. It shares the ground, the zone and hazard overlays, the hour flags and the panels with the 3D path: `useWideTerrain` and `useLandscapeSwitches` take plain landings, and `useFlightLandings` gets a flight's. `descentDrift` gives each point its height and time, and `rowsOnTerrain` ends the line on the ground as drawn, whose heights differ a little from the estimate's own grid. With no ensemble, the 2σ ellipse is laid down as a single zone. The 2D or 3D choice is one for the estimator and the Landing view (`MapOr3d.tsx`).

## Report a Bug

**Report a Bug** in the app menu (`components/layout/ReportBugDialog.tsx`) saves a JSON bug report file for the user to attach in the Discord bug report channel or to a GitHub issue. The links are in `services/app/discord.ts`.

- `services/bugReport/problems.ts` keeps the newest 100 problems in memory: console errors and warnings, uncaught errors, unhandled rejections and failed `fetch` requests. `main.tsx` starts it before anything else. Each still reaches the console. Web addresses lose their query and fragment, which can carry a launch site's coordinates or a user's key.
- `services/bugReport/bugReport.ts` writes the file: the app's and engines' versions, the engine preference and the backend running, the open view, the browser, the graphics card from `public/capability.js`, an allowlist of settings (never `launchDefaults` or `flyer`) and the problems. It never holds the design. **Also save the open design (.ork)** in the dialog, on by default, runs the store's `saveOrk` in the same click, without the preview images, so the design is its own `.ork` file, the one **Export ▸ OpenRocket** saves; the box is disabled while there is no built design (`info`), as that menu item is.
- The dialog shows the whole file before anything is saved. **Report on Discord** opens the channel in the click itself, so the browser does not block the tab, and then saves the file and the `.ork`. Chrome may ask once to allow the two downloads.

What the file holds is said in the dialog (`bugReport.file`, `bugReport.withOrkHint`), on the Privacy page (`privacy.bugReport`) and in the Help site's FAQ. Keep them in step with `bugReport.ts`.

## Where user data lives (swappable stores)

Client-side user data lives behind **independently swappable, typed domain stores** (one each for designs, motors, materials, saved parts, launch locations and export templates) so any of them can be replaced with a different implementation without touching the services or the UI:

```
keyValueStore.ts    KeyValueStore (get/set/remove/update) + LocalStorageKeyValueStore  - the interface
idbKeyValueStore.ts IndexedDbKeyValueStore - the DEFAULT backend for every store

designLibrary.ts    DesignLibrary - getDesignLibrary() / setDesignLibrary(lib)
   list / read / write / create / rename / remove, plus the active-design pointer. One
   key per design (astrarocket:designs:<id>) and a small separate index of
   {id, name, updatedAt} - autosave rewrites ONE design on a 500 ms debounce, so a single
   document holding every design would be rewritten on every keystroke and grow with the
   library. workspaceStore.ts is a narrow facade over "the design being edited".

motorStore.ts       MotorStore   - getMotorStore() / setMotorStore(store)
   list / add / remove the user's imported motors. Default KeyValueMotorStore persists via a
   KeyValueStore; used by motorDb.ts and motorSpec.ts.

materialStore.ts    MaterialStore - getMaterialStore() / setMaterialStore(store)
   list / add / remove Material. Default KeyValueMaterialStore persists via a KeyValueStore;
   materials.ts owns the domain rules (validation, merging built-ins with custom).

presetStore.ts      PresetStore  - getPresetStore() / setPresetStore(store)
   list / add / remove CustomPart - the components the user saved for reuse, each holding a
   whole node rather than a catalog row's dimensions. Default KeyValuePresetStore persists via
   a KeyValueStore; customParts.ts owns the domain rules (what is saved, the projection to a
   picker row, the change signal the picker subscribes to).

launchLocationStore.ts  LaunchLocationStore: getLaunchLocationStore() / setLaunchLocationStore(store)
   list / save / remove LaunchLocation. Default KeyValueLaunchLocationStore persists via a
   KeyValueStore; see Saved launch locations.

templateStore.ts    TemplateStore: getTemplateStore() / setTemplateStore(store)   (services/exports/)
   list / add / remove UserTemplate, the flight-path export templates (Mustache) the user
   imported. Default KeyValueTemplateStore persists via a KeyValueStore.
```

All of them default to persisting through an **`IndexedDbKeyValueStore`**, and their interfaces are async so a different implementation (a backend, a shared store) fits without reshaping callers. To replace one on the client, implement its interface and swap it:

- **Motors:** `setMotorStore(new MyMotorStore())`
- **Materials:** `setMaterialStore(new MyMaterialStore())`
- **Saved parts:** `setPresetStore(new MyPresetStore())`

…or keep the default domain logic over a different key-value backend:

- `setMotorStore(new KeyValueMotorStore(new MyKeyValueStore()))`
- `setMaterialStore(new KeyValueMaterialStore(nsKey('materials:custom'), new MyKeyValueStore()))`
- `setPresetStore(new KeyValuePresetStore(nsKey('parts:custom'), new MyKeyValueStore()))`

Swapping one does not affect the others.

Three more IndexedDB stores have no setter, only a `__set…ForTests` hook, because they are caches of something that lives elsewhere rather than a library the user curates:

- **Decal images** (`services/storage/decalStore.ts`, `decal:<hash>`). A part's appearance holds only the decal's archive name (`decals/logo.png`), its placement and a content hash (`services/design/decal.ts`); the bytes stay out of the design, because the design is rebuilt into the engine on every edit and written to localStorage on unload. The hash is computed synchronously from the bytes, so an importer can name an image as it reads it, and a per-tab cache plus `onDecalImage` wake the 3D view when an image arrives. An image is at most 32 MiB (desktop's `MAX_DECAL_IMAGE_BYTES`) and recognized by its signature (PNG, JPEG, GIF, BMP, WebP). Opening an `.ork` stores the archive's images (`ork/importDecals.ts`, `loadOrk.keepDecalImages`), and saving one reads them back (`ork/exportDecals.ts`, `saveOrk.decalArchiveFiles`); an image this browser no longer holds keeps its name and is reported, so a save writes the reference back unchanged.

  **Clearing unused images** (`services/storage/decalCleanup.ts`). An image outlives the last design that wears it, so the ones nothing names are found and removed: once a day at most when the browser is idle (`sweepDecalsWhenIdle`, started in `main.tsx`), and on demand from **Settings ▸ General ▸ Clear unused decal images** (`components/layout/DecalCleanup.tsx`), which says how many and how much and asks first. An image counts as used when its hash appears anywhere in a stored value, whatever that value's shape or version; a hash is 20-odd base36 characters, so a false match only keeps an image. The search runs in a worker (`decalSweepWorker.ts`, logic in `decalSweep.ts`), because it reads every stored design: it lists the images in IndexedDB and reads every other value but flight results, one short transaction each so autosave is never held. A worker cannot read localStorage or the page's memory, so the page sends those as text: the journals, the part clipboard and any value that fell back to localStorage, plus the open design, its undo history and the clipboard (`state/decalSweep.ts`). The worker only finds; the page removes, and never an image this tab stored this session (`decalsStoredThisSession`), since an import stores its images before the design naming them is saved. Another tab's undo history and unsaved import are invisible from here, so nothing is removed while another tab is open: each tab holds a shared Web Lock (`<prefix>:tab`) for its life, and `otherTabsOpen` counts them. The automatic run needs that count to say one tab, so a browser without Web Locks is left to the button, whose prompt asks the user to close the others. Both IndexedDB openers create the database through `idbSchema.ts`, so whichever opens it first leaves the store the other expects.
- **Recovery-bay copies** (`services/storage/bayStore.ts`, `recoveryBays:<design name>`). A body tube's bay records (shear pins, bore, charges, ground tests; `services/flight/recoveryBays.ts`) go in the `.ork` as an app element, `<ejectionbays>`, which desktop throws away when it saves the file. So the browser keeps a copy (`state/useBayBackup.ts`, written on every change while the tree has records). When a file loads with no records of its own and the copy fits some of its tubes (matched by position and name, and only when the tube's diameter and length still match), a confirm dialog asks before filling it in, because the key is the rocket's name and two designs of one name share one copy. An accepted restore completes the load, not an undo step, and a banner note says so. Declining drops the copy unless another saved design has that name. The copy follows the design: renaming the rocket, or clearing every bay record, drops the copy under the old name about 2 s after the edit settles, and deleting a design drops the copy for its rocket name. Each drop is skipped while another saved design in the library, or the open workspace, still has that name (`forgetBaysUnlessUsed`, which reads each saved design once). Bay records are not flight inputs (`NOT_FLOWN` in `flightKey`), so restoring them ages no result.
- **The catalog-update notice** (`services/app/catalogUpdates.ts`, `catalogSeen:<name>`), what the user has already been told about.

Small values stay on localStorage: settings, the unload journal (below), the cross-tab part clipboard (`clipboard:part`), when the decal images were last swept (`decalSweep:last`), the engine choice, UI preferences, and the Esri, Open-Meteo and AltimeterCloud API keys, which `userKeyStore` keeps out of settings so no copy of the settings carries them.

### Backup and restore

`services/storage/backup.ts` (the **Backup** dialog, `components/layout/BackupDialog.tsx`) writes the user's libraries to one JSON file, `{ format: 'astrarocket-backup', version: 1, … }`: custom materials, saved parts and the decal images they wear, launch locations, imported motors, export templates and settings. Designs are not in it (they are saved as `.ork` files), and neither are design decals, bay copies or API keys.

A backup file is untrusted input. The dialog checks its size first (64 MiB, the archive entry limit), `readBackup` refuses anything that is not a backup or is from a newer version, and each item is checked by its own store's validator (`isMaterial`, `isCustomPart`, `isLocation`, `isCustomMotor`, `isUserTemplate`); the rest are counted as refused. Decal images are re-hashed and re-checked rather than trusted by the hash and type the file states, so a mislabeled entry cannot take another image's key. Restore merges: per library the user ticks, it adds or replaces by key and never deletes (a saved part keeps its existing id). Settings are the exception and are replaced whole. The dialog reports what was added, replaced and refused per library.

### Why IndexedDB, and the two places localStorage remains

localStorage is synchronous - every read and write blocks the main thread - and capped near **5 MB per origin**, shared across designs, custom motors and materials, saved parts and imported templates. `workspaceStore.save()` throwing `storage-full` is that cap showing through. IndexedDB is async and effectively uncapped.

A value IndexedDB refused lands in localStorage instead, and a later read moves it back **per key**: copied across, with the localStorage copy deleted only once the write is confirmed, so an interrupted move retries next load rather than destroying the only copy. If IndexedDB is unavailable (blocked by policy, some private modes), every operation transparently falls back to localStorage, so the app degrades to its previous behavior rather than losing storage.

`designLibrary.ts` makes designs addressable. The unload journal is kept per design (`UNLOAD_KEY:<id>`), because replaying it into whatever happens to be open would overwrite an unrelated rocket: a boot replays the active design's journal, keeps another design's until that design is opened (`openActive`), and drops a journal whose design is gone.

### One design in, one entry out

Two rules keep the library from filling up with copies of the same rocket. Both failures look identical from the File > Open list, and neither is recoverable by the user.

**An import is detached, and named before it lands.** `openOrkFile` points the workspace at the entry `homeForImport` chose: none, so the next autosave creates one, or on **Overwrite** the existing design of that name. Either way an imported rocket is not an edit to whatever was on screen. `homeForImport` in `state/fileSlice.ts` resolves a name clash **before** `replaceWorkspace`, offering either to overwrite the existing entry or to name this one (the next free `… (2)` is suggested). It has to run before the swap, or the 500 ms debounce fires while the dialog is open and creates the very entry being asked about. The answer reaches the autosave through `WorkspaceStore.setPendingName`, so there is exactly one `create`, made by the autosave, rather than the caller racing it with a second. The dialog is `state/promptStore.ts` plus `components/common/PromptDialog.tsx`, the promise-based sibling of `confirmStore`, for a store that needs an answer mid-action and cannot render.

**Only one create can be in flight.** Overlapping saves share a single `create` in `LibraryWorkspaceStore.save`, and a create that resolves after the workspace has been replaced does not adopt its id. The window is wide enough to matter: the debounce is 500 ms, the first IndexedDB create is the slowest write the app makes, and the `visibilitychange` flush saves outside the debounce entirely. `DesignLibrary.create` also rolls back when its active-pointer write is refused, since a half-done create leaves the design indexed while the caller still has no active id.

**Two tabs on one design do not overwrite each other.** Both open whatever design was active, and each autosaves its own copy. A tab's saves to the active entry run one after another (`LibraryWorkspaceStore` chains them), and each goes through `DesignLibrary.writeIfUnchanged`, which writes only if the entry's `updatedAt` has not moved past the stamp this tab last saw; the compare and the new stamp happen inside one index transaction, so two tabs cannot both pass. A tab that finds the entry moved refuses to save, keeps refusing, and skips its unload journal, so the other tab's newer work survives.

There is no **File > Save**: editing autosaves on the debounce, and unload writes the journal. `components/layout/SaveStatus.tsx` reports the last write from `lastSavedAt`, which `writeWorkspace` (`state/writtenWorkspace.ts`, called by `useWorkspaceEffects` and `workspaceHandoff`) sets only after the store's `save` resolves rather than where a save was requested, so a refused write cannot claim one.

Two things stay on localStorage deliberately:

- **Settings** (`settings.ts`) are read **synchronously** so the very first render already has the user's units and preferences - an async read would flash defaults.
- **The unload journal** (`services/storage/workspaceJournal.ts`). An IndexedDB write cannot complete while the page is tearing down, so `WorkspaceStore.saveSync()` writes the workspace to that design's journal in localStorage on `pagehide`/`beforeunload` and the next `load()` of that design folds it back in (it is by definition the newest copy) and clears it. Without this, an edit made inside the 500 ms autosave debounce would be lost on a quick refresh. A `visibilitychange → hidden` handler also fires the ordinary async save, which on mobile is often the last chance before the tab is discarded.

Small UI preferences (dashboard columns, picker filters) also stay on localStorage - they are tiny, and a synchronous read keeps the first paint correct.

## Translations

`web/src/i18n/` holds ten locales (en, de, es, fr, ja, nl, pl, pt-BR, pt-PT, ru). Only English is bundled; the others load on demand through a custom backend (`partialBundledLanguages`), and `languageReady` waits up to 3 s for one. The language comes from the query string, then the stored choice, then the browser, and regional variants are kept (pt-BR and pt-PT are different files).

- **`keyedError.ts`**: a `KeyedError` carries a translation key and its values (values can nest further keys), so an error raised in the sim worker or the engine glue crosses to the UI as data and is shown in the language the app has now. Import notes and warnings use the same `{ key, values }` shape. Its `message` is the English text on the page, where `i18n/englishText.ts` (loaded by `i18n/index.ts`) registers it, and the key and values in the sim worker, which never loads it; the page rebuilds a worker's error from the key and values (`simClient.ts`).
- **`uiText.ts`**: the UI language for code the sim worker shares with the page (`uiT` for a translation, `uiLanguage` for Intl formats; `format.ts` and the default stage names read it). `i18n/index.ts` registers i18next into it; in the worker it answers keys and `en`. So the sim worker carries neither i18next nor a locale bundle (about 97 kB instead of 317 kB), and `tests/engine/simWorkerImports.test.ts` fails if a module the worker loads imports `i18n/index` or a locale.
- **`format.ts`**: number, percent, unit, date and list formatters over `Intl`, cached per language, plus `stageLabel` and `partLabel`.
- **Tests** (`web/tests/i18n/`): every English key is used in `src` (literally, or as part of a listed key family) and every key `src` names exists; every locale has the same keys, the same placeholders and the plural forms its language needs, with no empty strings; and only English is imported statically.

## Units

The engine, the component tree and every saved file are **pure SI / radians**. Units are a display-and-entry concern that lives only at the UI edge - a unit that leaks inward is how upstream OpenRocket got bugs like #2475, and `.ork` round-trips have to stay byte-stable.

- **`web/src/prefs/units.ts`** - the unit groups (mirroring the desktop's `UnitGroup`), their SI factors, and the pure conversion functions. The convention matches the desktop: `si = (ui + offset) * toSI`, with `offset` used only by temperature. `siToUiDelta` converts a _difference_ rather than a reading, so a 1 K spinner step is 1 °C and not −272.15.
- **`web/src/prefs/useUnits.ts`** - the React hook everything that puts a number on screen goes through: `sym / toUi / fromUi / fmt / step / factor` for the preference-level units, plus `at(scope, quantity)` for one field's own. `at` is a plain function rather than its own hook because fields are rendered in loops. `fmt` is locale-aware (it routes through `i18n/format`).
- **`web/src/components/common/UnitChip.tsx`** - the unit printed beside a value, as a picker for that field.

Two layers, both persisted in `settings.ts`, resolved by `unitFor(units, unitOverrides, quantity, scope)`:

| field           | keyed by               | written by         | reach                                     |
| --------------- | ---------------------- | ------------------ | ----------------------------------------- |
| `units`         | quantity               | the Units tab only | everything without an override of its own |
| `unitOverrides` | field (`unitScope(…)`) | `UnitChip` only    | that one field                            |

**A chip changes its own field and stops there.** Re-basing every length in the app is too big an effect to hang off a small control beside one number. Component fields are scoped by component TYPE, not per instance, so selecting another body tube does not forget the unit just set on that card.

Stored symbols are validated at read time, in `unitFor`, against the quantity the field turns out to be. A scope key does not name its quantity, so an `in` left behind on a field that is now a mass would otherwise reach `unitDef` and quietly become grams.

Three rules keep the two layers from getting stuck: picking the preference back from a chip **removes** the override rather than storing a matching one (so the field resumes following the preference); the Metric / Imperial presets **clear every override**, or they would leave stranded fields on top of the preset; and the Units tab surfaces a **Reset N fields** button whenever any exist, since a per-field choice is otherwise hard to find again.

Orphaned keys are **not** pruned. A scope only exists while its field renders, so nothing can enumerate the live set at load time, and a renamed field key simply leaves an entry nothing reads (`unitFor` falls back for it). That is a deliberate non-feature: the map tops out in the low tens of entries at a few dozen bytes each, so a reaper would cost more code than the bytes it reclaims. `PropertyPanel.test.tsx` guards the failure that would actually matter - two fields of one component type colliding on a key, which would silently make them share a unit.

Exports deliberately do not see the per-field layer - a document half in inches and half in centimeters because of where someone clicked is not one anyone wants. The report dialog picks `current` (the preferences), `metric` or `imperial` through `resolveUnitChoice`.

Values stored in a non-SI convention convert at their own boundary and nowhere else - `LaunchConditions` (degrees, °C, hPa) in `LaunchPanel`, and the motor catalog (mm, g) in the motor components.

## Attribution & license

The engine derives from the OpenRocket core (its **unstable** branch). Full credits and license lineage: [`ATTRIBUTION.md`](../ATTRIBUTION.md) for what this repository carries, and [engine-java's `ATTRIBUTION.md`](https://github.com/AstraRocket/engine-java/blob/dev/ATTRIBUTION.md) for the engine (and `docs/rasaero/` for the extensions' physics + diffs).
