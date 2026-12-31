# AstraRocket - The engines: a pluggable contract, the OpenRocket backends and astra

> The app reaches the physics only through a typed contract, and three backends answer it: OpenRocket's kernel in
> two builds, and `astra`, AstraRocket's own engine. `astra` answers every contract read and is selectable in
> Settings ▸ Simulation ▸ Engine as a beta; OpenRocket stays the default. To work on `astra`, start with
> [engine-astra's README](https://github.com/AstraRocket/engine-astra#readme). This page is how the engines fit together, why `astra`
> exists, how it is verified, its performance budgets, and, at the end, the record of how it was built.

## Summary

A typed **engine contract** sits between the app and the physics, and each engine is a **backend** behind it. Three backends implement the contract:

| backend   | what it is                                                              | status          |
| --------- | ----------------------------------------------------------------------- | --------------- |
| `or-wasm` | the extracted OpenRocket kernel, TeaVM WASM-GC                          | ships, default  |
| `or-js`   | the same kernel, TeaVM JavaScript                                       | ships, fallback |
| `astra`   | a new lean engine: Rust kernel compiled to WASM, thin TypeScript loader | ships, beta     |

The OpenRocket backends keep shipping and stay the reference `astra` is checked against. `astra` answers only from itself and never hands a read to OpenRocket; it became selectable beside them once it answered every read ([How astra was built](#how-astra-was-built)). The default backend is unchanged: Automatic stays OpenRocket.

## Why astra

OpenRocket is **heavy for what the app uses it for**. The extracted kernel is about 300 source files and 59k lines of Java, compiled by TeaVM to a 2.9 MB WASM-GC module (and a JavaScript build), against `astra`'s 1.3 MB kernel. It is a desktop application's core, and most of its weight serves a desktop UI, a plugin system and a general-purpose document model that the browser app does not need:

- **The component model.** Mutable `RocketComponent` objects that fire change events, carry per-flight-configuration maps on every part, and hold presets and appearance. The app already owns the real model (the `ComponentNode` tree); `ComponentFactory` exists only to rebuild it as OpenRocket objects so OpenRocket can analyze it. We keep two models of one rocket.
- **Application plumbing inside the physics.** Preferences, Guice injection, the `Application` singleton, the unit system, l10n, and the parts and presets databases. Most of `src/shims/` exists to stub these out.
- **The simulation loop.** Generalized for desktop plugins: `SimulationStatus` objects, simulation listeners, `FlightDataBranch` with its type registry, and warning collection on every step, none of which the app uses.
- **The aerodynamic calculators.** A calculator looked up per component, plus caches that are invalidated whenever the mutable model changes. The design works around the mutable model rather than reading a fixed description of the rocket.

The app reaches OpenRocket only through the `@JSExport` facade (engine-java's [`src/api/java/api/OpenRocketEngine.java`](https://github.com/AstraRocket/engine-java/blob/dev/src/api/java/api/OpenRocketEngine.java)), with the design tree in as JSON and results out as JSON. That clean boundary is what made a second engine possible: [the contract](#2-the-contract) is the only thing it has to honor. `astra` takes the lean shape instead:

1. **Input:** the app's `ComponentNode` tree as it is, validated and frozen. No second component model, no `ComponentFactory`.
2. **Compile step:** tree plus flight configuration becomes a flat model of plain records holding only what the physics needs: positions, reference areas and the aero coefficients that do not change during flight, the mass breakdown, motors with their timing, and recovery devices. This runs once per analysis or simulation instead of re-walking the tree.
3. **Pure functions over the flat model:** `mass/CG/inertia(t)`, `aero(mach, aoa, roll)`, `atmosphere(alt)`, `thrust(t)`.
4. **Simulation:** OpenRocket's RK4 and RK6 steppers over plain number arrays. Events and staging run as an explicit state machine, and results come out as flat channel arrays the charts consume directly.
5. **Extensions as data, not subclasses.** The alternative aero models are term replacements selected by name, instead of calculator subclasses and patched files. See [Alternative models](#alternative-models).

**Language:** speed for optimization, sweeps and Monte Carlo decides it. The hot path (aero terms, integrator, events, batch runner) is a Rust kernel compiled to WASM, with deterministic math through the `libm` crate. The compile step and result shaping were first written in TypeScript and are now Rust too, in the same kernel, so one implementation serves the web app and native callers; TypeScript keeps only a thin loader. Rust over Zig for stability (Zig is pre-1.0 and breaks between releases) and a larger pool of people who know it. Details in [Inside astra](#5-inside-astra).

**What it buys:**

- **Speed.** Compile once, then a tight numeric loop: a flight is 12 to 19 times faster than on or-wasm and a batch 36 to 62 times ([engine-astra's README, Performance](https://github.com/AstraRocket/engine-astra#performance)), so optimization and sweeps are cheap.
- **A small engine we can read**, debug with ordinary browser tools, and change without the extract, patch, `DIVERGENCE.txt` and `LEDGER.md` cycle.
- **New physics as a function to write**, not an OpenRocket class to patch: the fairing, protuberances, event rules and roll control landed this way, and similar items in `TODO.md` would too.
- **No TeaVM workarounds** on `astra`: `LongUUID`, `Geo2D`, the `Collator` stub, the reflection-free calculator chain and the WASM-GC `clone` fix are OpenRocket-backend concerns only.

**What it costs:**

- **The trust story.** The project's rule is that CP, CG, mass and stability come from the kernel. On the OpenRocket backends that is OpenRocket's own code; on `astra`, every number is ours to defend, which is why it is checked against OpenRocket on every figure ([Verification](#verification)).
- **Free upstream fixes.** An OpenRocket upgrade is a re-extraction and a review for the OpenRocket backends. For `astra`, every upstream fix worth having is ported by hand, the way the mmrocket-sim RASAero changes already are (engine-java's [`extract/MMROCKET-SIM`](https://github.com/AstraRocket/engine-java/tree/dev/extract/MMROCKET-SIM)).
- **Users comparing against desktop.** A result that is right but different from desktop OpenRocket still reads as a bug report. Every deliberate divergence needs to be decided and written down.

## Goals

- **Any backend, same app.** Every screen, export, worker and tool works on any of the three backends. The only backend checks outside `web/src/engine/` hide or offer what only `astra` flies (the MMRocket model, the fairing and drag bump, event rules and the other astra-only options).
- **Runtime choice.** The stored preference, set in Settings, picks the backend. The address never does.
- **No hybrid.** `astra` answers every read itself and never hands one to OpenRocket.
- **Provable.** Every backend runs the same scenarios, and differences are measured, bounded and written down.
- **Alternative models as one choice.** The aerodynamic model is one setting, `aeroModel: 'openrocket' | 'mmrocket'`. The MMRocket model (Rogers Kbf, supersonic aero and the stubby-nose floor together) is flown by `astra` only; the OpenRocket backends fly OpenRocket's own model and refuse any other with `AstraOnlyOptionError`.
- **Fast bulk runs.** Optimization, sweeps and, when it comes, Monte Carlo run as fast as the browser allows: thousands of flights per design, reproducible from a seed, identical in every browser.

## Non-goals

- Changing the license (stays GPL-3.0).
- Retiring the OpenRocket backends. They remain shipped and supported; whether that ever changes is a later decision.
- Changing the design tree, `.ork` import/export, or any UI behavior.

## Architecture

### 1. Shared types

Every type the app shares with an engine (the design tree, motor spec, flight configuration input, options, and every result shape) is defined in the app's `web/src/engine/types.ts`. They are the app's types, not OpenRocket's, and the OpenRocket adapter converts to and from them.

### 2. The contract

`web/src/engine/contract.ts`:

```ts
export interface EngineDesign {
  setMotorById(componentId: string, motor: MotorSpec): void;
  setMotorIgnitionById(
    componentId: string,
    event: IgnitionEvent,
    delayS?: number,
  ): void;
  setStageActiveById(componentId: string, active: boolean): void;
  setAeroModel(model: AeroModelId): void;
  staticInfo(): StaticInfo;
  componentInfo(componentId: string): ComponentInfo;
  componentMasses(): ComponentMass[];
  stageFigures(): { mass: number; stackCg: number }[];
  aeroSweep(options?: AeroSweepOptions): AeroSweep;
  worstThetaDeg(mach?: number, aoaDeg?: number): number;
  simulate(options?: SimulationOptions): FlightResult;
}

export type BackendId = "or-wasm" | "or-js" | "astra";
export type BackendPref = "auto" | BackendId | "compare";

export interface EngineBackend {
  load(
    onStatus?: (s: EngineLoadStatus) => void,
    pref?: BackendPref,
  ): Promise<BackendId>;
  resetLoad(): void;
  retryCanRecover(): boolean;
  ready(): boolean;
  onLost(listener: () => void): () => void;
  setLengthUnit(symbol: string): void;
  lengthUnit(): string;
  setAeroModelDefault(model: AeroModelId): void; // 'openrocket' | 'mmrocket'
  build(tree: RocketTree): EngineDesign;
  reset(): void; // voids every design built so far
  runBatch(design: EngineDesign, request: BatchRequest): BatchSummary[];
  checkExpressions(list: readonly CustomExpression[]): ExpressionFault[];
  standardPressurePa(altitudeM: number): number | null;
  motorSimilarity(a: [number, number][], b: [number, number][]): number | null;
  motorStatistics(
    curve: readonly (readonly [number, number])[],
  ): MotorStatistics | null;
}
```

`load` resolves to the backend that actually loaded, since `auto` can fall back from WASM to JS.

What the app's real use decided:

- **Designs keep their setters.** An immutable input was the first idea, but the app changes a built design on purpose: the report and two file exports each weigh stage stacks by toggling `setStageActiveById` on one design, and `.ork` import builds first (to catch an unbuildable file) and seats the motors after. Rebuilding per stage set would multiply builds on OpenRocket. For `astra`, a setter only marks the compiled model stale, so it costs nothing.
- **`componentGeometry`, `componentFields` and `setShoulderLength` are not in the contract.** The facade exports them, but the app never calls them.
- **The length unit is an input, not only formatting.** The kernel compares airframe step and gap warnings as text in the chosen unit, as desktop does (`setKernelLengthUnit`), so the unit changes which warnings appear. `astra` has to reproduce that comparison, and the contract carries the unit.
- **Errors.** The OpenRocket adapter throws `EngineCallError` (operation + detail) or a `KeyedError`; the JSON envelope, `JavaError` and handle generations are its details. `astra` throws an `Error` with the kernel's message, `AstraKernelUnavailable`, `KernelTrapped` or `KernelOutOfMemory`. Every backend throws `AstraOnlyOptionError` or `AstraOnlyReductionError` (`engine/astraOnly.ts`) for what only `astra` flies: the MMRocket model, the options in `ASTRA_ONLY_OPTIONS` (`airStart`, `stopSimulation`, `rules`, `rollControl`) and the batch reductions in `ASTRA_ONLY_REDUCTIONS` (`atBurnout`, `atDeployment`, `atSeparation`).
- **`reset()` voids every design built so far**, which the app relies on before each build. OpenRocket frees its handles (and keeps `StaleDesignError` internally); `astra` drops its compiled models.
- **The free functions return null before the backend is ready**, so a component can render before the engine loads.
- **`runBatch` takes a built design** so optimization and sweeps work on every backend. A `BatchRequest` is base simulation options, one options overlay per sample, and the summary figures wanted; each sample answers with its figures or its own error. Today a sample can vary anything in `SimulationOptions` (wind, launch angle, atmosphere, seed); perturbing the design itself (thrust scale, mass, CG, drag scale, delays) is added when `astra` can apply it to a compiled model without a rebuild. The OpenRocket adapter implements it as a loop over `simulate`: correct, and slow. `astra` implements it natively. Optimization and sweeps are meant to be its first users, but today the optimizer and the drift sweep still fly one `simulate` per point in the worker pool, and `runBatch` is exercised only by the tests and the bench. The worker pool has no batch message; one comes back with the first caller. Monte Carlo is not built yet.

### 3. Backends

```
web/src/engine/
  types.ts                the shared types: the engine contract's inputs and results
  contract.ts             EngineBackend, EngineDesign, BackendId, BackendPref
  backend.ts              engine(), the preference (stored setting, aliases)
  backends/
    openrocket/           openRocketEngine.ts: loader for both targets, handle table, envelope
                          parsing, OpenRocketDesign; kernelLogSink.ts
    astra.ts              thin adapter over the astra loader
    compare.ts            OpenRocket checked against astra, reporting differences (dev only)
  compareResults.ts       the structural diff with per-path bands (compare backend, contract scenarios)
  astraOnly.ts            AstraOnlyOptionError, AstraOnlyReductionError: what OpenRocket refuses
  protuberances.ts        strips the drag bump OpenRocket does not fly
  noneSection.ts          drops `airfoilSection: 'none'` before either engine builds
  batch.ts                batchBySimulating (runBatch on OpenRocket)
  simClient.ts            the sim worker pool (simulateInWorker, optimizePointInWorker)
  simWorker.ts            the worker: one engine per worker, the same backend as the page
  simProtocol.ts          the worker's request and answer types
  astra/                  kernel.ts and design.ts: the loader for engine-astra's kernel .wasm
  vendor/openrocket-engine.mjs   the TeaVM build of engine-java (JS target; the .wasm is in web/public/engine/),
                          copied from its release by `npm ci`, gitignored
web/public/engine/        the engines' .wasm files, copied from their releases by `npm ci`, gitignored
```

- **`openrocket`**: one adapter, two loaders.
- **[engine-astra](https://github.com/AstraRocket/engine-astra)** is its own repo: the Rust kernel only. The web app loads the kernel `.wasm` from `web/public/engine/` through a thin TypeScript loader of its own (`web/src/engine/astra/kernel.ts` and `design.ts`). Everything that computes is in the kernel, which keeps the project rule intact: the numbers come from the engine, not from the app.
- **The app installs the engines' releases.** Each engine repo builds into its own `dist/`, checks itself in its own CI, and publishes a GitHub release with an npm tarball of that build. `web/package.json` names each tarball's URL, so `npm ci` installs them and copies the files into `web/` (its postinstall), and the web app builds without a Rust toolchain or a JDK. Only changing an engine needs them; `npm run engines` copies an engine checkout's build in to run it unreleased.
- **`astra` never falls back**, and there is no per-method routing between engines. How a missing read or an unloaded kernel fails is in [engine-astra's README](https://github.com/AstraRocket/engine-astra#readme).
- **`compare`** is OpenRocket with a checker: it builds on OpenRocket and `astra`, answers with OpenRocket, and logs any difference beyond tolerance. It is for development, never a user setting.

### 4. Selection

`BackendPref` is `'auto' | 'or-wasm' | 'or-js' | 'astra' | 'compare'` (`compare` in development builds only), with `'wasm'` and `'js'` kept as aliases so existing links and stored preferences keep working.

- `auto` is `or-wasm`, falling back to `or-js`.
- Resolution is on the main thread and is passed to the worker in `WorkerRequest.engine`.
- **Users pick the backend in Settings**: Automatic (OpenRocket), OpenRocket (WebAssembly), OpenRocket (JavaScript) and Astra (beta). The setting writes the stored preference, and the page reloads to apply it. The address never picks the engine.
- A backend's code is loaded only when it is selected.
- **Offline caching:** the OpenRocket WASM module is in the install-time precache (`globPatterns` in `web/vite.config.ts`), and the JS fallback is cached on first use. `astra` is cached on first use the same way. If `astra` is selected while offline and was never cached, its load fails with the reason and Retry, as an OpenRocket load does; it never runs on OpenRocket in its place.
- The header's backend indicator shows which of the three is active.
- A stored `compare` preference works in development builds only.

### 5. Inside `astra`

The design from [Why astra](#why-astra), split into two layers inside one Rust kernel, so that speed lives where it matters and the once-per-design work stays out of the hot path. The diagram of the two layers and the buffers between them is in [engine-astra's README, How astra works](https://github.com/AstraRocket/engine-astra#how-astra-works).

**TypeScript loader (`web/src/engine/astra/`)**: `kernel.ts` loads the `.wasm` and moves JSON in and out of its memory; `design.ts` is the `AstraDesign` API as a class over a kernel handle. Nothing in it computes. The app's panel, drawing and `.ork` writer read a fairing's ends synchronously from `web/src/tree/fairingEnds.ts`.

**Front end (engine-astra's `kernel/src/front/`)**, not on the hot path:

- **Compile:** the design tree (`RocketTree`, with the design's motors, ignition and stage settings) becomes a flat, immutable model (positions, reference areas, mass breakdown, motors with timing, recovery devices, stage and event setup) written into one numeric buffer with a documented layout. Computed once per design.
- **Geometry and static analysis** that run once per design: mass, CG, inertia, component info and stage figures. Edge cases (freeform fins, fin tabs, transitions, pods, auto-sizing) are translated close to verbatim from OpenRocket rather than redesigned. If profiling shows any of it is hot, it moves into the hot path.
- **Results:** the hot path's output becomes `FlightResult`, `AeroSweep` and the other app shapes, as JSON.
- **Custom expressions:** a small parser of our own, not a port of OpenRocket's. OpenRocket's evaluator is its bundled copy of exp4j (20 files) plus its own extensions, three of which we already patch (`CustomExpression`, `IndexExpression`, `RangeExpression`). The grammar is small: numbers, operators, functions, flight-data variables by symbol, and the `[index]` and `[from:to]` forms. The parser accepts exactly OpenRocket's grammar, so expressions in a `.ork` round-trip unchanged, and the existing expression parity scenarios define what "exactly" means. `checkExpressions` reports faults with the same keys as the OpenRocket backends. The parser (`front/expressions/`) compiles each expression that flies into postfix ops (layout `ExpressionSet`) in the flight's options buffer; the kernel evaluates them during the flight, as OpenRocket's listener does after each step, so a batch can reduce them without recording a series.

**Hot path (the rest of engine-astra's `kernel/src/`)**:

- **Terms:** aero as separate pure functions, one per OpenRocket method they correspond to, with a mapping table so upstream and mmrocket-sim diffs land in an obvious place.
- **Models:** a registry of named term replacements (`kernel/src/aero/models.rs`). The model buffer's list of model ids (`ModelEntry`) selects them from the design's aero model: `mmrocket` selects `rogersKbf`, `supersonicAero` and `stubbyNoseFloor` together, and `openrocket` selects none (`aero_model_terms` in `kernel/src/front/design.rs`).
- **Aero tables:** per design, the kernel can tabulate the coefficients over Mach and angle of attack (the design's `aeroTable`, `tableLookup` and `tableDirect` reads), verified against direct evaluation within a stated bound (slice 3d). Flights do not use them: the integrator evaluates every term directly at each step, as OpenRocket does.
- **Simulation:** an integrator over the flat model with events and staging as an explicit state machine. Two entry points: a single flight that records full series, and a batch runner that flies each sample's options over the compiled models and records only the requested summaries, custom expressions reduced to one figure each among them.
- **Determinism:** all transcendental math goes through the `libm` crate compiled into the module, never the browser's `Math`, and random draws come from a seeded generator in the kernel. The same seed gives bit-identical results in every browser, every worker and the native test build. The one exception is the square root: the kernel takes it from `f64::sqrt`, which is WASM's `f64.sqrt` instruction (and the native build's own). IEEE 754 requires a correctly rounded square root and the WASM spec holds `f64.sqrt` to it, as `libm::sqrt` is, so the result is the same for every argument; in the WASM build the instruction took 20% to 31% off the kernel's time for a flight of the three benchmark designs (measured in Node).

**The boundaries:** inside the kernel, the front end hands the hot path the model buffer, an options buffer and, for a batch, a sample buffer; the hot path returns a result buffer. The layouts are `#[repr(C)]` structs in `kernel/src/layout.rs`, and the buffers never leave the kernel, so there is no second copy of the layout to drift. Between the app and the kernel, a design is a handle and every read, setter and helper but one is JSON in and JSON out (`astra_design_new`, `astra_design_call`, `astra_call`); the standard pressure is a direct numeric export (`astra_standard_pressure`), with a flight's series as raw `f64` columns after the JSON. How the layout, its version and the exports work is in [engine-astra/README.md, Build](../engine-astra/README.md#build).

**Parallelism:** bulk runs are split across Web Workers, one kernel instance and one compiled model per worker, one fewer than `navigator.hardwareConcurrency`, at most 4 (`MAX_POOL` in `simClient.ts`). Shared-memory WASM threads are not an option: they need `SharedArrayBuffer`, which needs COOP and COEP headers that GitHub Pages cannot send. Samples are independent, so separate workers lose almost nothing.

## Alternative models

The alternative calculations are the mmrocket-sim RASAero-style extensions (supersonic aero, Rogers Kbf, the stubby-nose drag floor) and any correction added later. In the app they are one choice, the MMRocket model, which `astra` alone flies.

**On the OpenRocket backends** they reach the kernel three ways: calculator subclasses in the shims (`RASAeroDragCalculator` with its helper `InlinePodBases`, `RASAeroStabilityCalculator`), edits to OpenRocket files carried in `patches/` (`BarrowmanDragCalculator`, `BarrowmanStabilityCalculator`, `FinSetCalc`, `SymmetricComponentCalc`, `BasicEventSimulationEngine`, `BasicLandingStepper`), and extra inputs added to OpenRocket's parts (`nozzleExitDiameter` on the stage, `airfoilSection` on fin sets). Each is behind a flag, and with every flag off the numbers are bit-identical to stock OpenRocket. The web adapter keeps every flag off and refuses the MMRocket model (`setAeroModel`, `setAeroModelDefault`); the flags remain for engine-java's own validation. A fairing flies on OpenRocket as mass alone, and a protuberance never reaches it (`engine/protuberances.ts`). See `docs/rasaero/README.md` and `engine-java/ATTRIBUTION.md`.

**On `astra`** aero is split into named terms, and a model replaces terms (`kernel/src/aero/models.rs`):

1. **Separate terms**, each a pure function of the flat model and flight state: body CNα and CP, fin CNα and CP, body-fin interference, friction drag, nose and boattail pressure drag, base drag, wave drag, fin section drag.
2. **A model is a set of term replacements:**
   - Rogers Kbf replaces 9 terms: the fin body carryover, and 8 it shares with the supersonic model.
   - The supersonic model replaces 18 terms: those 8, and 10 of its own.
   - The 8 shared terms: the fin interference drag, the fin section pressure drag, the base drag floor (Mach 1.3 to 4), the ogive joint slope, the body base level below Mach 1.05, the linear pitch and yaw damping, the bases on a centerline with in-line pods, and the thrust curve points of a motor lit after launch.
   - The supersonic model's own 10: the supersonic fin normal force, body-fin interference, nose normal force growth, fin thickness wave drag, boattail wave drag, ogive nose wave drag, nose wave drag past the tables, the friction compressibility fade, the base drag cap, and the base behind a boat tail of 16° or less above Mach 1.05.
   - The stubby-nose floor wraps the existing pressure-drag term rather than replacing it.
   - Both Rogers Kbf and the supersonic model fly a parachute's spill hole (`Term::CanopySpillHole`), mmrocket-sim's own: the chute's Cd is scaled by `1 - (h/D)^2`, the hole capped at 0.95 D. Desktop has no spill hole, so OpenRocket's model flies the whole canopy.
   - Both also carry mmrocket-sim's tumbling rule (`Term::TumbleGate`): when the tumble detector fires, a rocket whose CP stays behind its CG at 1e-4 rad and broadside, in eight roll planes, with no thrust, gets no `TUMBLE` event and keeps flying; a separated stage has to clear it by half a reference length broadside. OpenRocket's model tumbles such a rocket as desktop does.
   - Power-on base drag is not a model: base drag reads a stage's `nozzleExitDiameter` on any model. A blank one falls back to the motor's own exit (`MotorSpec.nozzleExitDiameter`, desktop's per-configuration `MotorConfiguration` exit) on any model, then under the MMRocket model to the motor's published nozzle exit (`publishedNozzleExit`). Every exit is held to the motor's diameter. Under the MMRocket model a stage's or pod set's `nozzleOff` flies an exit of 0 in place of its motors' own and published exits (mmrocket-sim's stage exit of 0, which the `.ork` reader maps to it); a typed exit above 0 still wins, and OpenRocket's model ignores it.
3. **The model buffer lists the selected model ids** (`ModelEntry`), from the design's aero model. None selected means plain Barrowman.
4. **Extra inputs are optional fields in the flat model.** The compile step carries `airfoilSection` or `nozzleExitDiameter` when the tree has them; terms that do not use them never look.
5. **A new correction**, from mmrocket-sim or our own, is a new term replacement plus a name in the registry. No subclass, no patch, no `LEDGER.md` entry.

**Verification with models on:**

- **Against OpenRocket with our patches.** The contract scenarios run with each model alone and all together, `astra` against desktop OpenRocket (slice 3b).
- **Against wind-tunnel data.** The validation scorecard compares to measured data, not to OpenRocket, and `astra` holds the same floors (slice 3c). For the supersonic model it is the better judge anyway, since that model exists to disagree with OpenRocket.
- **The default stays a guarantee:** with no models selected, results match stock OpenRocket within the bands.

**Tracking mmrocket-sim:**

- Their changes arrive as Java edits to OpenRocket's calculator classes. The OpenRocket backends mostly take them across as they are; on `astra`, every review is a translation.
- Each term function corresponds to the OpenRocket method it replaces, with a mapping table ([engine-astra's README, Where OpenRocket maps to astra](https://github.com/AstraRocket/engine-astra#where-openrocket-maps-to-astra)), so a diff on their side lands in one obvious place on ours.
- Each review is recorded twice: engine-java's [`extract/MMROCKET-SIM`](https://github.com/AstraRocket/engine-java/tree/dev/extract/MMROCKET-SIM) notes what the OpenRocket backends took or skipped, and engine-astra's [`MMROCKET-SIM.md`](https://github.com/AstraRocket/engine-astra/blob/dev/MMROCKET-SIM.md) what `astra` translated.
- Both engines' MMRocket model is held to the answers of the engine mmrocket-sim ships, recorded by engine-astra's `goldens/mmrocket.mjs`. A known difference is marked in its [`goldens/mmrocket-exceptions.json`](https://github.com/AstraRocket/engine-astra/blob/dev/goldens/mmrocket-exceptions.json) with the designs, the figures and the reason, and fails the check once it matches again. The one there now is roll force on canted fins, kept until mmrocket-sim takes the newer OpenRocket.
- The further `astra`'s structure drifts from OpenRocket's, the more each review costs. That is the main reason the terms follow OpenRocket's own breakdown even though everything around them is new.

## Verification

### Scenarios become data

In place since Phase 1, in `web/tests/contract/`:

- **Scenarios** (`scenarios/*.json`) are generated from the 16 bundled example designs (`public/examples/`) by `npm run contract:gen`: each is the tree the app sends for the example's chosen configuration, the motors and grounded stages it sets (`designSetup` in `services/design/buildRocket.ts`, the same function the app's builds use), and fixed sweep, flight and batch options. Plain data, so every backend runs the same inputs.
- **The runner** (`scenario.ts`) reads each scenario through the contract only: static figures, component masses, a Mach 0.1 to 2.0 sweep, the worst roll angle, a flight (summary, events, branch events, and each main channel sampled at 25 evenly spaced times), and a three-sample batch. Sampling is by time, not by step index, because backends take different steps. Kernel part keys (a fresh UUID per build) become `part-N` in order of first appearance.
- **Golden files** (`golden/*.json`) are desktop OpenRocket's results through the contract, recorded only by `npm run contract:bless` (see "Desktop OpenRocket's answers"). `npm run contract` holds or-js, `astra` and, with `-- --wasm`, or-wasm to them within bands; the or-js and `astra` runs are also part of the ordinary unit suite. The worst roll angle is recorded and compared for none: on symmetric fins it is a choice among angles an ulp apart.

**The TeaVM builds are not bit-identical to the JVM.** Their math functions are the browser's, so static figures, masses and sweeps differ by 1 to 2 ulp and flights integrate that. Their bands in `contract.kernel.test.ts` are 1e-14 relative for static figures, masses and sweeps, and 1e-3 relative for flights and batches, with wider ones for the few figures that simulation-extensions, simulation-scripting and three-stage-low-power-rocket magnify past that (flight time 2.5e-3, a batch's 4.5e-3, and the samples that move with it).

### Comparisons

| check                   | OpenRocket backends                           | `astra`                                         |
| ----------------------- | --------------------------------------------- | ----------------------------------------------- |
| kernel parity           | `ParityMain` against `golden.txt` (unchanged) | not run (kernel internals)                      |
| contract scenarios      | banded, against desktop's answers             | banded, against desktop's answers               |
| contract suite (vitest) | runs                                          | runs                                            |
| validation scorecard    | runs (`validation/score.mjs`)                 | runs, same floors                               |
| alternative models      | refused (OpenRocket's own model only)         | each model set against desktop's answers        |
| kernel unit tests       |                                               | `cargo test`, native, per term and per model    |
| own golden              |                                               | exact, native and WASM (deterministic math)     |
| performance             |                                               | benchmark budgets for single flight and batches |

- **Tolerance bands** are per output: relative and absolute bounds for scalars, and for flight series a bound on the channel plus event times within one step. Bands live with the scenarios. A flight's are one set for every flight, just above the largest difference measured from desktop (engine-astra's `DIVERGENCE.md`); widen one only with a new measurement and its cause.
- **The contract suite** (`tests/contract/contract.kernel.test.ts`) runs every scenario on each backend against the golden files, plus `astra` with each model set and six flight options against desktop's recorded answers, and checks that every scenario has its golden file. Error and edge-input checks are per backend, in `tests/engine/` (`engineBoundary.test.ts`, `openRocketEngine.errors.test.ts`, `astraBackend.test.ts`).
- **Differential fuzzing** (`npm run fuzz:astra`, `tests/engine/astraFuzz.kernel.test.ts`): random designs flown on `astra` and OpenRocket. A failing case is shrunk and written to `test-results/fuzz/`; the committed cases in `tests/engine/fuzz-cases/` replay with `-- --case`.
- **Kernel checks in engine-astra's CI** (its `check` script, see [its README](https://github.com/AstraRocket/engine-astra#tests-and-saved-answers)): the unit tests, the JVM goldens (`kernel/tests/java_goldens.rs`, against answers its `goldens` script records from engine-java's facade), the flight and batch goldens and `kernel/tests/malformed_input.rs`.
- **`astra`'s own golden** is exact, because its math is deterministic: the native build and the WASM build must print identical lines, the same check `or-js` and `or-wasm` pass against the JVM. Bands apply only between `astra` and OpenRocket.
- **Performance budgets:** speed is a goal of this engine, so it is tested like correctness. A change that misses a budget fails `npm run bench:astra` ([Performance](#performance)).
- **Known differences** go in engine-astra's [`DIVERGENCE.md`](https://github.com/AstraRocket/engine-astra/blob/dev/DIVERGENCE.md), one entry per deliberate difference from OpenRocket with the reason and the affected scenarios. A difference with no entry is a bug.

## Performance

How `astra` compares with or-wasm and or-js, and how to run the bench, is in [engine-astra's README, Performance](https://github.com/AstraRocket/engine-astra#performance). This section holds the budgets and how the times got there.

Besides the budgets, `npm run bench:astra` prints the same flights with the 39 expressions; then each design's flight split at the kernel boundary (time in the kernel against `JSON.stringify`, `JSON.parse` and the rest of the JS side, and the answer's size); and, when cargo and an engine-astra kernel are present, the kernel's own time split natively into request parsing, compiling, the hot path, shaping and encoding (`boundary_cost` in `kernel/src/api.rs`, over the requests the test captured). The splits only print and never fail the bench. `-- --or` adds or-wasm's and or-js's times beside astra's; those two take most of its half hour.

The bench (`npm run bench:astra`) times one flight to the ground (the median of 20 runs after 3 warm-ups) and batches of 100 and 1000 samples on one worker (the best of a few), for a single stage, a dual deploy and a staged design. A batch varies wind, gusts, seed and rod angle as a sweep or dispersion study does. Each budget is about three times the measured time, so a loaded machine passes and a change that makes `astra` several times slower fails:

| design                      | measured (flight, 100, 1000) | budget (flight, 100, 1000) |
| --------------------------- | ---------------------------- | -------------------------- |
| a-simple-model-rocket       | 2.6 ms, 0.22 s, 2.2 s        | 8 ms, 0.7 s, 7 s           |
| dual-parachute-deployment   | 2.9 ms, 0.18 s, 1.7 s        | 9 ms, 0.55 s, 5.2 s        |
| two-stage-high-power-rocket | 4.5 ms, 0.26 s, 2.6 s        | 14 ms, 0.8 s, 8.1 s        |

Measured again on 2026-12-15 with kernel 0.5.0: 4.7 ms, 0.24 s and 2.4 s; 4.5 ms, 0.19 s and 1.9 s; 6.8 ms, 0.28 s and 2.9 s. Kernel 0.4.1, timed the same day against an earlier build of 0.5.0, took the same time for a flight and 1% to 3% less for most batches, so most of the change from the table is the machine or Node, not the kernel. Measured again on 2026-12-26 with kernel 0.7.1: 4.2 ms, 0.24 s and 2.4 s; 4.4 ms, 0.18 s and 1.8 s; 6.3 ms, 0.28 s and 2.8 s.

The table's figures are after two performance passes that left every result bit for bit the same. The first: a cached stage list in the front end, flight rows decoded by column, the WASM square root, each fin set's terms computed once per set, the roughness limit worked out once per model; before it they were 7.5 ms, 0.64 s and 6.4 s; 8.1 ms, 0.42 s and 4.2 s; 18.6 ms, 0.66 s and 6.8 s. The second, a step at a time (the same bench, one run each; a flight's time moves by up to a millisecond or so between runs):

| step                                                   | a-simple-model-rocket (flight, 100, 1000) | dual-parachute-deployment | two-stage-high-power-rocket | with the 39 expressions (flight; 100 samples) |
| ------------------------------------------------------ | ----------------------------------------- | ------------------------- | --------------------------- | --------------------------------------------- |
| before                                                 | 3.9 ms, 405 ms, 4.09 s                    | 3.2 ms, 168 ms, 1.68 s    | 4.9 ms, 256 ms, 2.64 s      | 25.8, 21.2, 17.6 ms; 2.74, 1.92, 1.33 s       |
| the coast flight forked (DIVERGENCE.md)                | 3.3 ms, 224 ms, 2.27 s                    | 3.2 ms, 172 ms, 1.72 s    | 6.2 ms, 264 ms, 2.64 s      | 24.8, 20.7, 17.7 ms; 2.54, 1.93, 1.35 s       |
| whole-flight ranges folded (slice 5b)                  | 3.1 ms, 219 ms, 2.19 s                    | 3.1 ms, 171 ms, 1.69 s    | 4.9 ms, 260 ms, 2.61 s      | 13.2, 11.3, 12.0 ms; 1.27, 0.95, 0.82 s       |
| the front end: instances, model, programs, series kept | 2.6 ms, 221 ms, 2.21 s                    | 2.9 ms, 175 ms, 1.71 s    | 4.5 ms, 260 ms, 2.64 s      | 10.4, 9.6, 9.5 ms; 1.17, 0.86, 0.71 s         |

Of the three, only a-simple-model-rocket deploys before apogee (its recorded flight flies a coast flight, the other two's do not), so only it gains from the fork. The front end keeps a compile's part instances (`FlightConfiguration.memoizeInstances`) while its parts stand still, the design's flight model between flights until an edit, or a read that fills state the model depends on (such as an automatic radius), which compiles it again once, and lately compiled expression programs by their symbols and formulas, and shapes each series in one pass. The bench builds a design for every flight, so the kept model shows only where a design flies again: there a flight of a-simple-model-rocket takes 1.9 ms against 2.5 ms on a fresh design, two-stage-high-power-rocket 2.4 ms against 4.0 ms (Node, the median of 30).

With custom expressions on (the 39 test expressions, every operator, function, index and range, a third of them ranges over the whole flight), a flight takes 10.4, 9.6 and 9.5 ms and a batch of 100 samples 1.17 s, 0.86 s and 0.71 s; before the ranges were folded and the coast flight forked, 28.5, 25.5 and 30.1 ms and 2.9 s, 2.2 s and 1.7 s.

## Working on astra from the app

engine-astra builds and releases the kernel and tests it natively ([its README](https://github.com/AstraRocket/engine-astra/blob/dev/README.md)). Everything between that `.wasm` and the app is here: the adapter `web/src/engine/backends/astra.ts` loads the kernel once per page or worker and builds designs through the loader in `web/src/engine/astra/` (`kernel.ts` instantiates the `.wasm`, checks its exports against `REQUIRED_EXPORTS` and throws `KernelTrapped` or `KernelOutOfMemory`; `design.ts` is `AstraDesign`, a class over a kernel handle that rebuilds its design on a fresh kernel after a trap, replaying its setters).

### The tests on the kernel

Run Vitest under PowerShell: under Git Bash every file fails with "reading 'config'".

| tests (`web/tests/`)                                                                                                                               | what they hold                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `engine/astraKernel.test.ts`, `astraBackend.test.ts`                                                                                               | the loader, its refusals, traps and memory; the adapter answering every contract read                |
| `engine/astraMass`, `astraStatic`, `astraAero`, `astraTable`, `astraEnvironment`, `astraMotor` (`.kernel.test.ts`)                                 | each slice against desktop OpenRocket, with its bands                                                |
| `engine/astraFlight`, `astraFlightMessages`, `astraBatch`, `astraExpressions`, `astraMotorCurve` (`.kernel.test.ts`), `astraFlightOptions.test.ts` | flights, failures, batches, custom expressions and motor curves against OpenRocket; the WASM goldens |
| `engine/astraScorecard.kernel.test.ts`                                                                                                             | the validation scorecard and its floors (`npm run score:astra` also writes the scorecards)           |
| `engine/astraCompareRun.kernel.test.ts`, `astraBench.kernel.test.ts`                                                                               | run only through `npm run compare:astra` and `npm run bench:astra`                                   |
| `contract/` (`contract.kernel.test.ts`, bands in `astraBands.ts`)                                                                                  | every contract scenario on astra against the golden files, per model, to astra's bands               |

All but the compare run and the bench are part of `npm run test`; `npm run test -- tests/engine/astra tests/contract` runs only astra's. `ASTRA_FLIGHT_NUDGE=1` makes `astraFlight.kernel.test.ts` fly each case again with the wind direction one ulp off (`ASTRA_FLIGHT_NUDGE=windAverage`: the wind's average) and print how far astra's own flight moves; that is how the bands for last-bit effects in engine-astra's `DIVERGENCE.md` were measured.

The fuzz run (`npm run fuzz:astra`) shrinks a read past astra's bands to the smallest design that keeps it outside and writes it to `web/test-results/fuzz/<read>-<seed>-<index>.json`. `--seed`, `--start` and `--count` pick the cases, `--no-shrink` only reports, `--jobs 4` runs four Vitest runs side by side, `--budget` is each run's seconds (150 by default), and `--case tests/engine/fuzz-cases/<file>.json` replays one saved case. A find worth keeping goes in `web/tests/engine/fuzz-cases/`, and its fix gets its own test.

### Recording the kernel's fixtures

engine-astra's flight and batch goldens fly buffers recorded from the design's `flightBuffers` and `batchBuffers` reads. After a layout change, record them again from an engine-astra checkout's own build: in that checkout run `node build-kernel.mjs --wasm`, then here run `npm run engines` and the recording tests with `ENGINE_ASTRA` set to the checkout:

| env var                         | read by                                       | what it rewrites                                     |
| ------------------------------- | --------------------------------------------- | ---------------------------------------------------- |
| `ASTRA_WRITE_FLIGHT_FIXTURES=1` | `web/tests/engine/astraFlight.kernel.test.ts` | the buffers in the checkout's `kernel/tests/flights` |
| `ASTRA_WRITE_BATCH_FIXTURES=1`  | `web/tests/engine/astraBatch.kernel.test.ts`  | the buffers in the checkout's `kernel/tests/batches` |

Without them, those tests hold the recorded buffers to what the front end compiles today. Then `npm run build` in the checkout must pass on the new buffers.

### Desktop OpenRocket's answers

Every test that holds an engine to OpenRocket holds it to OpenRocket as desktop runs it: engine-java's facade on the JVM, with the JVM's own math. `web/scripts/lib/desktopEngine.mjs` starts it (through engine-astra's `goldens/run.mjs --serve`) and answers the same calls the JavaScript build does. It needs the engine-java and engine-astra checkouts and their Java.

`npm run compare:astra` and `npm run fuzz:astra` ask it live. The unit suite reads recorded answers, so it needs no Java:

- `web/tests/contract/golden`: each contract scenario, and `variants` for the models and flight options.
- `web/tests/engine/desktopAnswers`: a file for each `astra` kernel test, and one for each flight of `astraFlight.kernel.test.ts`. An answer is found by the call and every call before it on that design, so a test that asks something new fails until it is recorded.

`npm run record:desktop` records both again. Run it after a new OpenRocket, which no test notices, or after changing what one of these tests asks. It runs the tests on the new answers, so it exits with an error when an engine is outside its bands.

### Adding to astra from the app

- **An aerodynamic model the app offers.** Add its id to `AeroModelId` (`web/src/engine/types.ts`), its term list to the kernel's `aero_model_terms`, and its label and translations in `services/flight/aeroModel.ts`. The contract carries only the id (`aeroModel`, `setAeroModel`, `setAeroModelDefault`).
- **A contract read.** Add it to `web/src/engine/contract.ts`, implement it in the OpenRocket adapter and in astra (a method in the kernel's `api.rs` dispatch, its call in `web/src/engine/astra/`, then `web/src/engine/backends/astra.ts`), add it to the scenario runner (`web/tests/contract/scenario.ts`) and its golden files (`npm run contract:bless`, a deliberate change only), and to the checks in `web/src/engine/backends/compare.ts`.
- **A kernel export.** Its signature goes in the loader's interface (`web/src/engine/astra/kernel.ts`) and its name in `REQUIRED_EXPORTS`, after a kernel release that has it.

## Upkeep

- **OpenRocket upgrades** flow into the OpenRocket backends through extraction. Whether a given upstream fix is also ported to `astra` is decided per fix, using the term mapping table, and recorded.
- **mmrocket-sim reviews** cover both: taken into the OpenRocket patches (engine-java's [`extract/MMROCKET-SIM`](https://github.com/AstraRocket/engine-java/tree/dev/extract/MMROCKET-SIM)), and translated into `astra` terms (engine-astra's [`MMROCKET-SIM.md`](https://github.com/AstraRocket/engine-astra/blob/dev/MMROCKET-SIM.md)).
- **Optimization and sweeps** are to move onto `runBatch`, which runs on any backend and is fast on `astra`; today they fly one `simulate` per point. Monte Carlo, when it comes, builds on the same entry point.
- **New physics** (fairing drag, new corrections) lands in `astra` first. Whether it is also carried in the OpenRocket backends is a per-feature choice; a feature that exists only in `astra` is not shown when another backend is selected.

## Risks

- **Two engines to maintain.** Every contract change lands in both backends for as long as the OpenRocket backends stay supported.
- **A second language.** The kernel adds Rust beside TypeScript and Java. The released `.wasm` keeps it out of the web build: only changing the kernel needs Rust.
- **Aero tables trade accuracy for speed.** Their interpolation bound is verified against direct evaluation (slice 3d), and flights do not use them, so a flight's accuracy does not depend on the grid.
- **The long tail of edge cases.** The physics that matters is a fraction of OpenRocket's 59k lines; the cost is in validating the edge cases. Geometry and aero edge cases (freeform fins, fin tabs, transitions, fins on pods, parts that size themselves to their neighbors) are translated close to verbatim. Staging, clusters, dual deploy and recovery are where an engine looks right on a single-stage rocket and diverges on the rest, which is why the flight checks fly each of them (slices 4d and 4e).

## Decisions

- **Name:** `astra`.
- **Default backend:** Automatic stays OpenRocket; `astra` is a beta the user picks.
- **Monte Carlo:** not built yet; it would build on `runBatch`.

## How astra was built

The record of the work: where the engine code stood, then each phase and slice in order, with what was ported, how it was checked and what it measured. Figures here are as measured at the time; the current ones are in the sections above.

### Where things stood

How the app's engine code looked before this work began, kept as the starting point the phases below changed.

- `web/src/engine/openRocketEngine.ts` (about 930 lines) does four jobs at once: it defines the app's engine types (`ComponentNode`, `RocketTree`, `MotorSpec`, `FlightResult`, `StaticInfo`, ...), loads the TeaVM module (WASM with JS fallback), manages kernel handles (`resetEngine`, `StaleDesignError`), and wraps each facade call (`OpenRocketDesign`, `callEngine`, `parseEnvelope`).
- About 250 app files import from it, almost all for **types** (`ComponentNode` and `RocketTree` dominate). Only a handful call the engine: `services/design/buildRocket.ts`, `autoRadius.ts`, `treeEdit.ts`, `services/files/loadOrk.ts`, the stage-figure helpers of two file exports, `services/report/reportModel.ts`, `state/exportSlice.ts`, `components/canvas/aero/useAeroSweep.ts`, and the simulation worker.
- Configuration is **imperative and global**: build a handle, then `setMotorById`, `setMotorIgnitionById`, `setStageActiveById`, `setRogersKbf`; the length unit and the Rogers Kbf choice are module-level (`setKernelLengthUnit`, `setKernelRogersKbf`).
- Backend choice is `BackendPref = 'wasm' | 'js' | 'auto'`, resolved on the main thread (`backendPref()`) and passed to the worker in every `WorkerRequest`.
- Parity scenarios are Java code in engine-java's `test/parity/ParityMain.java` (about 1,400 lines), printed as lines and compared against `golden.txt` on JVM, JS and WASM. Some scenarios exercise the facade; others exercise kernel internals (UUID, `Collator`, `Mutable`, preferences, quaternions).

### Rollout

Each phase ends with every existing gate green and nothing user-visible changed unless the phase says so.

**Phase 0a: contract, no behavior change. Done.**
Types in `engine/types.ts` (re-exported from `openRocketEngine.ts` while importers move); `engine/contract.ts`; `engine/backend.ts` as the app's one door (`engine()`); `OpenRocketDesign` implements `EngineDesign`. Every builder, reset and free-function call outside `engine/` goes through `engine()`, and every design type is `EngineDesign`.

**Phase 0b: loading and settings behind the contract. Done.**
`load`, `resetLoad` and `retryCanRecover` on `EngineBackend` (`state/engineStore.ts` and the worker use them); the length unit and the Rogers Kbf default as backend settings (`state/useWorkspaceEffects.ts`, the worker, `simClient.ts`); the preference in `backend.ts` with `or-wasm` / `or-js` ids and `wasm` / `js` as aliases (the header badge still reads `wasm` / `js`); the OpenRocket code in `backends/openrocket/`, imported only by `backend.ts`; every type import in `src`, `tests` and `e2e` pointed at `types`, and the re-export removed. Parity and e2e were not run for this phase: the kernel is untouched, and the unit suite covers the wrapper.

**Phase 1: tooling. Done.**

- `runBatch(design, request)` on the contract; the OpenRocket backend loops over `simulate` (`engine/batch.ts`), a failed sample reporting its error without stopping the rest.
- Contract scenarios, runner, golden files and band comparison (see "Scenarios become data"), with `npm run contract`, `contract:gen` and `contract:bless`.
- `engine-astra/`: the toolchain pinned to Rust 1.99.0 with the WASM target (`rust-toolchain.toml`); the `astra-kernel` crate with the `#[repr(C)]` layout, `astra_alloc` / `astra_free` / `astra_layout_version` / `astra_check_model`, and native tests; `ts/layout.generated.ts` written from `offset_of!`, with `cargo test` failing while it is stale; `ts/kernel.ts`, the loader that moves buffers through kernel memory; `build-kernel.mjs` (`npm run build` and `check`), which vendors the 21 KB release build to `web/public/engine/astra-kernel.wasm`, left out of the install-time precache. The TypeScript layout, its check and script, `astra_layout_version` and `astra_check_model` went when the front end moved into the kernel (Phase 7).
- A web test loads that `.wasm` through the loader and round-trips a model header exactly, frees what it allocates, and refuses a kernel built for another layout.

Moved to Phase 2: the `compare` backend (it needs a second backend to pair with), and loading the kernel in the browser and a worker (it comes with the `astra` adapter; the loader already streams from a fetch).

**Phase 2: `astra` static analysis.**
The `astra` adapter loading the kernel in the page and the sim worker (cached on first use); the `compare` backend. Compile step, mass/CG/inertia, Barrowman CP and CNα: `staticInfo`, `componentMasses`, `componentInfo`, `stageFigures`. Done when those scenarios pass their bands.

_Slice 2a, done:_

- `backends/astra.ts` loads the kernel once per page or worker (retried after a failure; runtime-cached network first, since the file is not hashed and the loader refuses a stale kernel) and builds an `astra` design only when every part is modeled.
- `backends/astra.ts` is the `astra` backend: designs built by the front end, every contract read answered by `astra` (since 5c); a read while the kernel is not loaded throws `AstraKernelUnavailable`.
- `backends/compare.ts`: a stored `compare` preference in development builds runs both, answers with OpenRocket and logs differences.
- `engine-astra/ts/mass/` (about 4,300 lines, now `kernel/src/front/`) ports OpenRocket's mass model for stage, nose cone, body tube, tube coupler, bulkhead, centering ring, engine block, inner tube (clusters included: their copies differ only sideways, which mass and axial CG never read), launch lug, rail button, trapezoid fins, parachute, shock cord and mass component, with positions, automatic radii, overrides and motors.
- Result: `astra` computes masses for 10 of the 16 scenarios. Of 681 figures, 678 are bit-identical to OpenRocket and the rest are 1 ulp off. `tests/engine/astraMass.kernel.test.ts` checks every scenario part by part.
- OpenRocket behaviors the port had to reproduce: setters that ignore a value within 1e-8 relative of the current one; automatic packed radii that depend on read order (a design keeps its state between reads, as OpenRocket's does); clamps that depend on build order (couplers, engine blocks, fin tabs, rail button heights); a float constant in the rail button volume; motors sharing a designation sharing one row.

_Slice 2b, done:_ elliptical, freeform and tube fins, pod sets, parallel stages, streamers, and motors inside pods and boosters. `astra` computes masses for all 16 scenarios. It follows the Java source's operation order everywhere and matches the or-wasm build bit for bit on all 1,038 figures; against or-js, 1,033 are bit-identical and the rest within 3e-16, every one a place where the TeaVM JS build departs from the source (see ARCHITECTURE.md, "Backend selection"). `astraMass.kernel.test.ts` checks or-js always and or-wasm with `CONTRACT_WASM=1`. Not yet modeled: automatic shock cord length (three times the whole rocket's bounding length, recomputed per read), transitions and fairings.

_Slice 2c, done:_ transitions, fairings and the automatic shock cord length, so `astra` builds every part type the app has. Clusters, pods and boosters carry their real sideways placement. `astra` computes `componentInfo` (every part of all 16 scenarios, recovery Cd included) and the mass half of `staticInfo` (lengths, launch and empty mass and CG, reference diameter, roll and pitch inertia). Both are bit-identical to or-wasm and within 1e-12 of or-js (`astraStatic.kernel.test.ts`). `stageFigures` is not implemented yet.

_Slice 2d, done:_ the aerodynamic half of `staticInfo`, so `astra` answers all of it.

- **Front end** (`ts/aero/`, now `kernel/src/front/aero/`). Compiles the geometry computed once per design into the model buffer: what `SymmetricComponentCalc`, `FinSetCalc` (with its NACA 1307 model) and `TubeFinSetCalc` precompute, plus `checkGeometry` and the calculators' warnings.
- **Kernel** (`kernel/src/aero/`). Holds the terms that depend on Mach and angle, one module per OpenRocket calculator, with transcendentals from `libm`. `astra_aero_forces` sums them into the rocket's CP, CNa and CN at any Mach, angle of attack and roll angle, Rogers Kbf and supersonic aero included. Roll forcing and damping are not computed yet.
- **Layout:** version 2 (`AeroInstance`, `BodyAero`, `FinAero`, `TubeFinAero`, `AeroResult`).
- **Warnings** print lengths in the backend's unit (`mm`, `cm`, `m`, `in`, `ft`; `in/64` is refused).
- **Checked against both OpenRocket builds.** CP, CNa, calibers and percent are bit-identical on all 16 scenarios and the focused designs (classic, with Rogers Kbf, with supersonic aero, and in inches), and the warnings match exactly. From Mach 0.05 to 3, at 0 and 3 degrees, the kernel is within 6e-14 of OpenRocket's sweep CP and CNa.

`astra` is a backend of its own and never asks OpenRocket; it is not selectable until it answers every read. The contract suite runs it alone for `staticInfo`, `componentMasses` and `componentInfo` (a `parts` section in the golden files) on all 16 scenarios.

_Slice 2e, done:_ `stageFigures`, the first three stages' structure mass alone and the structure CG of the stack from the sustainer through each, weighed in configurations of their own so an automatic shock cord keeps its length. Bit-identical to or-wasm and within 1e-12 of or-js on all 16 scenarios and the focused designs (four stages, boosters, an automatic shock cord, grounded stages), and a `stages` section in the contract suite.

**Phase 2 is complete:** `astra` answers `staticInfo`, `componentMasses`, `componentInfo` and `stageFigures`.

**Phase 3: `astra` aerodynamics.**
Aero terms in the kernel, `aeroSweep`, `worstThetaDeg`, the alternative models as term replacements, and the aero tables. Done when the scenarios for each flag and the validation scorecard pass, and table interpolation stays within its bound of direct evaluation.

Slices:

- **3a:** `aeroSweep` and `worstThetaDeg`: the drag terms (friction with Reynolds number and roughness, nose, shoulder and boattail pressure with their Mach tables, base drag power off and on, fin and tube drag, lugs and rail buttons, CD overrides), roll forcing and damping, the standard atmosphere for Mach-altitude pairs, and the per-part breakdown. The model flags (`rogersKbf`, `supersonicAero`, `stubbyNoseFloor`) are still header flags read inside the terms.
- **3b:** the alternative models as named term replacements: a registry in the kernel, a model list in the buffer in place of the flags, and the contract scenarios run per model alone and combined.
- **3c:** the validation scorecard for `astra`: a runner outside `engine-java/` that reads `validation/anchors.json`, its fixtures and `floors.json` without writing there, held to the same floors, classic and supersonic.
- **3d:** the aero tables: each design's coefficients tabulated over Mach and angle of attack in the kernel, interpolated, and verified against direct evaluation within a stated bound.

_Slice 3a, done:_ `aeroSweep` and `worstThetaDeg`.

- **Front end.** Compiles every active part (assemblies included, for CD overrides) into layout version 3 (`AeroPart`, `BodyAero`, `FinAero`, `TubeFinAero`, `LugAero`, `ButtonAero`, and an `f64` pool for fin chords and button stations). It also compiles the drag calculator's geometry: base and step areas, the body friction correction, and thrusting nozzle areas.
- **Kernel.** Adds the drag terms, roll forcing and damping, the wing-incidence factor, the standard atmosphere, `astra_aero_sweep` and `astra_worst_theta`. Degrees convert as `java.lang.Math` defines it, not as TeaVM does.
- **Checked against or-js and or-wasm** on all 16 scenarios and focused designs (every nose shape, stubby and slender; shoulder, boattail and nozzle; rounded, airfoil and sectioned fins; CD overrides; finishes). Each flag is run alone and all together, at zero angle, at 4 degrees rolled 30 with a roll rate, and through the atmosphere. Every sweep figure agrees within 7.1e-12 relative:
  - whole-rocket drag within 2.5e-14;
  - CP and CNa within 1e-13;
  - per-part figures within 1e-13, except one nose's supersonic-model pressure drag at Mach 0.05 (7.1e-12).
- **Contract suite.** Holds `astra`'s `sweep` section to 1e-10.
- **`worstThetaDeg` can pick a different angle.** With three or more fins the CP is flat in roll, and `libm`'s sine differs from the browser's in the last bit on about 1 in 140 arguments. So in 49 of the 220 cases measured, `astra` picks a different angle that is just as bad. The CP at the angle it picks matches OpenRocket's worst CP within 5e-16 (engine-astra's [`DIVERGENCE.md`](https://github.com/AstraRocket/engine-astra/blob/dev/DIVERGENCE.md)).

_Slice 3b, done:_ the model flags are named term replacements. `kernel/src/aero/models.rs` holds the registry: `rogersKbf`, `supersonicAero` and `stubbyNoseFloor`, each a list of the terms it replaces (13 terms, among them fin body carryover, fin interference drag, boattail wave drag, the base drag cap), and every term asks the selected set instead of a flag. The model buffer carries the selection as a list of model ids (layout version 4, `ModelEntry`); an id the registry does not know is refused. Results are unchanged from 3a: the same comparisons give the same largest differences on both builds, figure for figure. The contract suite runs every scenario with each model alone and all together, `astra` against or-js live, static and sweep sections, at `astra`'s bands.

_Slice 3c, done:_ `npm run score:astra` (`web/tests/engine/astraScorecard.kernel.test.ts`) scores engine-java's `validation/` anchors (from an engine-java checkout) on `astra`, reading `anchors.json`, the fixtures and `floors.json` without writing there, and writes the scorecards to the engine-astra checkout's `validation/`. It applies `score.mjs`'s checks and `floors.json`'s gates: every fixture builds to its recorded length and reference diameter, `astra`'s pinned CD, CNa and CP agree with the recorded OpenRocket pins within 1e-3, the gated set is 217 points with the floors' hash, and the score holds the floor. It scores the two models engine-java scores (classic, and the MMRocket model as flown through `setAeroModel('mmrocket')`: Rogers Kbf, supersonic aero and the stubby-nose floor), including `cdAfterbody`, `cdBase`, `cdTailPressure`, `cdTail`, `cdDelta` and per-point tolerances. `astra` scores 29/217 classic and 89/217 MMRocket, the floors and the committed OpenRocket scorecards' scores. The unit suite runs it too, without writing.

_Slice 3d, done:_ aero tables (`kernel/src/aero/table.rs`).

- **What is tabulated.** CP, CNa, CN and drag (power off and on), over Mach and angle of attack, read by bilinear interpolation. Direct evaluation stays available (`astra_aero_point`). The tables are exported as `astra_aero_table` and `astra_aero_table_lookup` (layout version 5, `TableGrid`, `TableRow`).
- **Grid.** There is a node at every point where a term switches formula (Mach 0.05, 0.5, 0.9, 1.0, 1.1, 1.5, 2; 10, 17.5, 20 and 45 degrees). Below Mach 0.1 the grid is four times finer, because friction's Reynolds fit curves sharply there.
- **Stated bound,** for Mach nodes 0.01 apart and angle nodes a quarter degree apart: CP, CNa and CN within 5e-4, and drag within 2e-3, of the coefficient's largest magnitude in the table.
- **Measured** against direct evaluation on all 16 scenarios, classic and supersonic, 400 points each up to Mach 2.5 and 15 degrees: CP 1.0e-4, CNa 1.7e-4, CN 1.4e-4, drag 6.4e-4 (`astraTable.kernel.test.ts`). The kernel's own test, on a synthetic rocket to Mach 3 and 30 degrees, holds the same bounds.
- **Not yet.** Tables are built in the default 20 °C sea-level air. Altitude and Reynolds number as a table dimension come with the flight in Phase 4.

**Phase 3 is complete:** `astra` answers `aeroSweep` and `worstThetaDeg`, the models are term replacements, the scorecard holds the floors, and the tables hold their bound.

**Phase 4: `astra` simulation.**
Atmosphere (including forecast levels), wind, motors and thrust, integrator, events, staging, clusters, recovery, tumble, then the batch runner and worker fan-out. Done when every flight scenario passes its bands, including staging, split clusters, dual deploy and pods, the native and WASM goldens match exactly, and the performance budgets are set and met.

Slices:

- **4a:** the environment in the kernel: the atmosphere (ExtendedISAModel with launch-site conditions and humidity, the forecast-level profile), gravity (WGS and constant), and wind (pink noise, single and multi-level, on `java.util.Random`'s generator so a seed draws OpenRocket's gusts).
- **4b:** motors and thrust: thrust curves, motor mass and CG over the burn, clusters, ignition events and delays, burnout and ejection, and the launch mass model moving with them.
- **4c:** the integrator for one stage: OpenRocket's RK4 stepper with its step-size control and angle limit, the launch guide, pitch and yaw damping, the geodetic computation, and the event state machine from launch to ground hit, with the single-flight series and summary.
- **4d:** recovery and tumble: deployment events, altitudes and delays, dual deploy, the tumble detector and stepper, and landing.
- **4e:** staging: separation branches, split clusters, boosters and pods, and the flight warnings.
- **4f:** the rest of `simulate`: the drag and stability lookup-table overrides, the guide-aware rod clearance and rail-exit probe, and `FlightResult` in series and summary modes. Custom expressions stay Phase 5: `simulate` given any throws `AstraNotImplemented`.
- **4g:** `runBatch` in the kernel and the Web Worker fan-out, the native and WASM goldens, and the performance budgets against or-wasm.

_Slice 4a, done:_ `kernel/src/sim/environment.rs`: `ExtendedIsa` (both constructors, the 500 m sampling), the forecast-level `AtmosphereProfile`, `Gravity`, `JavaRandom` (the 48-bit generator and the polar Gaussian), `PinkNoise`, `PinkNoiseWind` and `MultiLevelWind`. Cargo tests check the JDK's first draws for seed 42 exactly, site conditions, profile interpolation, wind averages and level interpolation. The standard atmosphere is checked against OpenRocket through `standardPressurePa`, which `astra` now answers (`astra_standard_pressure`): within 2.8e-16 of or-js and or-wasm from -500 m to 90 km (`astraEnvironment.kernel.test.ts`). The site, humidity, profile, gravity and wind models reach OpenRocket only through flights, so they are compared once 4c flies.

_Slice 4b, done:_ motors and thrust (`kernel/src/sim/motor/` and `sim/mass.rs`).

- **Ported from OpenRocket:**
  - `ThrustCurveMotor`'s interpolation: the pseudo index with its snaps, thrust, and mass and CG through the CG points.
  - `MotorClusterState` and `ThrustState`.
  - `IgnitionEvent`'s rules (a parallel stage is its own launch stage while it flies).
  - `handleEvents`' IGNITION, BURNOUT and EJECTION_CHARGE cases: burnout comes at the curve's last time, and plugged motors never eject.
  - `calculateThrust`, with the nozzle-area pressure correction.
  - `calculateMotor` for a simulation status: one cluster per parent copy, and the off-axis roll inertia patch.
  - The rocket as structure plus motors, combined by `RigidBody.add`, and the jet damping coefficient.
- **Front end.** Compiles the motors in `getAllMotors` order into layout version 6 (`StageEntry`, `MotorEntry`, `MotorPlacement`, `MassBody`, with curves and per-copy figures in the pool), together with the launch configuration's structure.
- **New entry points** (astra only). `astra_motor_timeline` runs the motor events alone from launch, and `astra_motor_eval` evaluates thrust and mass at any time along them; on the design they are `motorTimeline` and `motorState`. The timeline lands the simulation time on each event; 4c's integrator calls the same handlers at its own times.
- **Checked against OpenRocket without a flight,** on all 16 scenarios and focused designs (a cluster, pods, boosters, three stages with every ignition rule, a grounded launch stage), in `astraMotor.kernel.test.ts`:
  - the launch rocket's mass and CG, and every motor row of `componentMasses`, are bit-identical to or-wasm and within 1.9e-16 of or-js;
  - roll and pitch inertia, summed in the simulation's order rather than `staticInfo`'s, are within 6.2e-16 of both.
- **Checked later.** Thrust and mass over the burn, and the ignition chain, reach OpenRocket only through flights. Cargo tests check them against the Java for now; the OpenRocket comparison comes with 4c.
- **Known difference.** OpenRocket sums the thrusting nozzle areas of three or more stages or pod sets in `HashMap` order, keyed by random ids, so that total can differ from `astra`'s in the last bit.

_Slice 4c, done:_ one stage flies from launch (`kernel/src/sim/flight/`).

- **Ported from OpenRocket:**
  - `BasicEventSimulationEngine`'s loop and event handling. The event queue is `java.util.PriorityQueue`'s heap, because events that compare equal leave in its order.
  - `RK4SimulationStepper` with `computeTimeStep`'s limits.
  - The launch guide, liftoff, apogee, ground hit, the ground stepper and the tumble detector.
  - `computeAcceleration` (thrust, drag, gravity, Coriolis, jet damping) and `calculateFlightConditions`.
  - `SimulationStatus` and `DataStore`, recording every `FlightDataType` at each point, summarized as `FlightData` does.
  - Support modules: `sim/vector.rs`, `sim/geodetic.rs` (flat, spherical and WGS84) and `sim/events.rs`.
- **Aero additions:**
  - pitch and yaw damping moments (`aero/damping.rs`), over the body and fin geometry the front end measures;
  - the axial drag, Cm and roll in the non-axial sums;
  - in flight, base drag reads each assembly's thrusting nozzles;
  - `AerodynamicForces.setCP`'s equality check: a copy whose lift weight is tiny keeps its own CP, as OpenRocket's does at small angles of attack.
- **Layout:** version 7 (`RecoveryEntry`, `DampingFin`, the header's damping and recovery fields, `BodyAero.assembly`, `FlightOptions`, `FlightLevel`, `FlightHeader`, `FlightRow`, `FlightEventRow`). `astra_flight` returns its answer in kernel memory, which the caller frees. The step loop allocates nothing except the recorded points.
- **Front end** (`ts/sim/flight.ts`, now `kernel/src/front/sim/setup.rs` and `result.rs`). Reads `SimulationOptions` as `buildConditions` does, with its defaults, checks and messages, and shapes the answer as the app's `FlightResult`. The design's `flight` and `flightBuffers` are astra only.
- **Limits of this slice:**
  - A flight stops where a later slice takes over: before a recovery device deploys, and where the rocket begins to tumble. It raises no warnings.
  - More than one active stage, RK6, lookup tables, custom expressions, guide-aware rod clearance and the rail probe throw `AstraNotImplemented`.
  - `simulate` stays `AstraNotImplemented` until 4f.
- **Checked against or-js and or-wasm** on the 11 single-stage scenarios and 9 focused flights (a ground hit, an abort under thrust, a coasting tumble, site conditions, forecast and wind levels, gusts, a tilted rod, flat and WGS84, constant gravity, nozzles on a stage and its pods, a delayed ignition, an altitude deployment, a maximum time, Rogers Kbf). The bands are in `astraFlight.kernel.test.ts`.
  - Every event comes in the same order from the same parts. The guide's and scheduled events land on the same step, and apogee and ground hit are within 0.8 of a step.
  - Summary figures are within 3e-6 relative (7e-5 for the ground hit velocity, 2e-4 for the flight time).
  - Altitude is within 3e-5 of its range, velocity 6e-5, acceleration 2e-3.
  - Channels that read the angle of attack differ by up to 0.6 of their range. A flight's attitude carries a last-bit difference a long way: a one-ulp change in the wind spreads `astra`'s own flight as far (DIVERGENCE.md).
- **Goldens.** Nine of these flights are recorded as model and options buffers in `kernel/tests/flights`. `cargo test` flies them natively against `golden.txt`, and the WASM build reproduces every line, each whole answer hashed.
- **Speed.** Flown to the ground, a-simple-model-rocket takes 8.8 ms on astra (6.6 ms of it in the kernel) against 108 ms on or-wasm (Node, 20 runs each).

_Slice 4d, done:_ recovery, tumbling and landing, so a single-stage flight runs to the ground as OpenRocket flies it.

- **Ported** in `kernel/src/sim/flight/`:
  - RECOVERY_DEVICE_DEPLOYMENT handling. A device deploys once, at launch, ejection charge, apogee or altitude, after its delay. DEPLOY_UNDER_THRUST aborts under the RK4 stepper.
  - A deployment before apogee flies `computeCoastTime`'s coast flight (deployments ignored, apogee ending it) to find the optimum delay. OpenRocket flies it again from launch; `astra` now forks it from the flight at that deployment and carries it on from there, with the same result to the bit, except while a rail exit probe is still measuring (DIVERGENCE.md).
  - `AbstractEulerStepper`'s step and acceleration, with two sources of CD:
    - `BasicLandingStepper`'s: each deployed device's copies, CD and area, in deployment order, as the patched `LinkedHashSet` keeps them;
    - `BasicTumbleStepper`'s: the fin and body planform areas, summed by the front end in instance-map order.
  - TUMBLE switching to the tumble stepper, and the ground hit under either Euler stepper.
  - `FlightData`'s deployment velocity, and the maximum acceleration up to the first deployment.
- **Layout:** version 8. `RecoveryEntry` carries the device's copies, CD and area; `ModelHeader` carries the tumble areas; `ABORT_DEPLOY_UNDER_THRUST` is added; `END_RECOVERY` and `END_TUMBLE` are gone.
- **Checked against or-js and or-wasm** on the 11 single-stage scenarios and 15 focused flights (dual deploy, chute release, streamers, apogee and altitude deployment, a deployment delay, a deployment at launch while coasting before apogee, one under thrust, tumbling to the ground, tumbling then a chute, a maximum time under the chute):
  - Every event comes in the same order from the same parts, scheduled events land on the same step, and apogee is within 0.21 of a step.
  - In 20 of the 26 flights every event lands on the same step, and everything after the first deployment agrees within 2e-10 relative (deployment velocity 6e-11, descent rates 1e-11, flight time 2e-11, ground hit velocity 2e-10).
  - In the other 6, a detected event lands part of a step away and the rest of the flight shifts with it: deployment velocity and descent rates within 6e-5, flight time within 6e-4. Channels compared by time differ by their jumps, so the test gives those points their own bands, marked "(shifted)". Nudging astra or or-js by one ulp against or-wasm moves them as far (DIVERGENCE.md).
- **Goldens.** Fifteen flights, recovery and tumbling among them, are recorded in `kernel/tests/flights`; the WASM build reproduces every native line.
- **Speed,** flown to the ground (Node, 20 runs each after 3 warm-ups). The kernel time for a-simple-model-rocket includes its coast flight.

| design                    | astra (in kernel) | or-wasm |
| ------------------------- | ----------------- | ------- |
| a-simple-model-rocket     | 7.1 ms (5.3 ms)   | 83 ms   |
| dual-parachute-deployment | 6.8 ms            | 93 ms   |
| simulation-extensions     | 14.3 ms           | 112 ms  |

- **Open at the end of 4d:** a synthesized streamer with an automatic radius, and a packed length set for another radius, flew with a different launch CG on OpenRocket than OpenRocket's own `staticInfo` gives (astra matches `staticInfo`). The streamer flight uses a fixed radius. 4e explains and matches it.

_Slice 4e, done:_ staging and the flight's warnings, so the astra-only `design.flight()` flies every design in the 16 scenarios. `simulate` stays `AstraNotImplemented` until 4f.

- **Staging** (`kernel/src/sim/flight/`):
  - `handleEvents`' separation check and STAGE_SEPARATION case. The stages from the separating one down leave as a branch of their own: a copy of `SimulationStatus` with the branch's points, its events from that stage and the separation, and the maximum altitude unset.
  - Each branch is queued to fly after the rocket that flies on, the last queued flying first. Each starts from `simulateLoop`'s stepper choice (RK4 reseeding its random draws) and `checkGeometry`.
  - Branches share what OpenRocket's share: the motor states, the four steppers' `DataStore`s (the landing and tumble steppers' now separate) and the flight's `WarningSet`.
  - LOWER_STAGE_SEPARATION deploys recovery devices, and `removeUnattachedEvents` removes events as the JDK `PriorityQueue` iterator does.
- **Warnings.** Every warning OpenRocket's simulation raises, each with the SIM_WARN event `SimulationStatus.addWarning` records, and keyed, worded and ranked as `OpenRocketEngine.appendWarnings` writes them:
  - NO_RECOVERY_DEVICE and RECOVERY_DROGUE_NO_MAIN;
  - `checkGeometry`'s warnings. All of them are dropped (as `filterOut` drops every `Warning.Other`) when the rocket is unstable at launch, a device deploys within half a second, or one has deployed;
  - the calculators' warnings while `recordWarnings` holds: fin and tube fin geometry, PARALLEL_FINS, and SUPERSONIC above Mach 1.1, at sub-step times;
  - LargeAOA (keeping its largest angle), SEPARATION_ORDER, EARLY_SEPARATION and RECOVERY_LAUNCH_ROD;
  - the three deployment speed warnings (moved here from 4f), EventAfterLanding and EMPTY_BRANCH.
- **Front end.** Compiles one model per set of active stages a separation can reach, each in its own configuration, with the launch configuration's motors and recovery devices numbered the same way. Each model carries its own aerodynamics, structure (a `MassBody` per stage set), recovery, damping and tumble geometry, and the warnings it raises.
- **Layout:** version 9.
  - `ModelHeader` gains `stage_set_count`, `warning_count`, `launch_cg_x`, `flags` and `top_stage`, with `ModelWarning` rows.
  - `StageEntry` gains the separation event, delay and altitude.
  - `RecoveryEntry` gains a recovery id and the drogue flags.
  - `FlightOptions` gains the speed limits.
  - The answer gains `FlightBranchRow` and `FlightWarningRow` rows.
  - New constants: `NO_PART` and `ABORT_NO_ACTIVE_STAGES`.
- **A flight flies a copy, as OpenRocket's does.** Every active mass object's automatic radius is settled before anything is weighed (OpenRocket computes the copy's bounds first), and the design keeps its state. This explains 4d's streamer launch CG (OpenRocket's flight 0.26560 against its `staticInfo`'s 0.26609). `astra`'s flight now matches OpenRocket's within 1.7e-14, and its `staticInfo` after a flight matches OpenRocket's after `simulate`.
- **Checked against or-js and or-wasm** on all 16 scenarios and 31 focused flights. The focused flights are 4d's, plus: three stages separating at each ejection charge; parallel boosters with motors separating at burnout; a split cluster; a booster with no recovery tumbling down; a booster separating at apogee after its chute opened; a drogue at the lower stage separation; and one flight per warning kind.
  - Every branch's events come in the same order from the same parts. Equal events at one instant are compared as a set, because the split cluster's two burnouts come out in the JDK heap's order (DIVERGENCE.md).
  - Warnings match key for key and text for text, with their printed figures equal.
  - Separated branches are within 2e-5 of each channel's range, the time step aside (3e-5 after the parallel boosters' apogee, which lands 0.01 of a step apart).
  - The first branch's bands widen for the new flights:
    - the supersonic flight's chaotic attitude: body-frame accelerations 0.61 of their range, pitch rate 0.66, sideways position 0.09. Each is less than a one-ulp wind nudge moves `astra`'s own flight;
    - the weathercocking flight's yaw coefficient: 1.9;
    - a staged burn's points at other times: thrust 5.4e-6, motor mass 1.5e-8, mass 7.5e-9. On the same flights, or-js and or-wasm differ from each other by 6.8e-7, 1.4e-8 and 7.5e-9.
- **Goldens.** Twenty-two flights, with up to three branches, are recorded in `kernel/tests/flights`; the WASM build reproduces every native line.
- **Speed,** flown to the ground (Node, median of 20 runs after 3 warm-ups). On two-stage-high-power-rocket, most of `astra`'s time outside the kernel is compiling its three stage sets.

| design                       | astra (in kernel) | or-wasm |
| ---------------------------- | ----------------- | ------- |
| two-stage-high-power-rocket  | 21 ms (7.0 ms)    | 101 ms  |
| three-stage-low-power-rocket | 25 ms (11 ms)     | 226 ms  |
| a-simple-model-rocket        | 8.7 ms (5.6 ms)   | 92 ms   |

_Slice 4f, done:_ `simulate` on `astra` returns OpenRocket's `FlightResult` in summary and full modes, `railLengthNeeded` included. Only custom expressions still throw `AstraNotImplemented`.

- **Kernel additions:**
  - `RK6SimulationStepper`;
  - the drag and stability lookup tables (`aero/lookup.rs`, with `MachAoALookup`'s clamping and interpolation). The front end parses the rows as `CsvMachAoALookup` does, with `lookupOf`'s separator and messages;
  - `GuideClearanceListener`;
  - `RailSpeedProbe`'s flight, its state carried into separated branches and coast flights;
  - the messages of a failed flight.
- The `in/64` unit prints as `FractionalUnit` does.
- **Layout:** version 10.
- **Checked against or-js and or-wasm:** 15 new flights hold the existing bands, except one: a stability table on tube fins standing apart, which widens the trajectory's band (DIVERGENCE.md). `railLengthNeeded` is bit-identical.
- **Contract suite.** Holds `astra`'s flight section on all 16 scenarios to bands taken from these flights. It also flies each option against or-js live, on the scenarios where events stay on OpenRocket's steps. It skips 11 of the 96 scenario and option pairs, where an event lands a step apart; `astraFlight.kernel.test.ts` compares those flights point by point instead.
- **Goldens.** The golden records 31 flights, probes included; the WASM build reproduces every native line.
- **Also:** ESLint and cspell now cover `engine-astra`'s TypeScript.

_Slice 4g, done:_ `runBatch` on `astra` flies every sample in one kernel call (`astra_batch`, `kernel/src/sim/batch.rs`).

- **Front end.** Compiles each distinct model once and writes each sample's options as a flight's. A sample's `rogersKbf` stays set for the samples after it, as a flight's does.
- **Kernel.** Reads each model's stage sets once, then flies each sample, streaming its summary as it flies (`sim/summary.rs`) and keeping only the last point. No series is recorded, and the step loop allocates nothing. If a summary would need a point its windows dropped, the sample is flown again in full; none of the flights below needed that.
- **Layout:** version 11 (`BatchHeader`, `BatchModel`, `BatchSample`, `BatchResultRow`).
- **Checked:** every sample matches its single flight's figures to the bit (`astraBatch.kernel.test.ts`):
  - the 31 recorded flights as one-sample batches, natively;
  - 14 samples (winds, gusts, seeds, rod, step, RK6, Rogers Kbf, a probe, a drag table, site conditions, a maximum time, wind levels, a refused stepper) on each of the 16 scenarios, through `runBatch` against `simulate`.
- **Contract suite.** Holds the batch section to the flight's summary bands, except three that its harder winds push past them (DIVERGENCE.md).
- **Workers.** `runBatchInWorkers` splits a batch across the sim worker pool (`hardwareConcurrency` less one, at most four). Each worker builds the design once and flies every fourth sample (with four workers), so a sweep whose flights lengthen along the list loads each worker alike; the results are put back in sample order. The answer is the same for 1 to 64 shares. Later removed with the worker's batch message, since nothing in the app called it; the pool comes back for batches with their first caller.
- **Goldens.** Seven batches (one stage, dual deploy, two and three stages, boosters, pods, a cluster) are recorded in `kernel/tests/batches`; the WASM build reproduces every native line.
- **Budgets** set and met against or-wasm, after two performance passes that left every result bit for bit the same; the measurements, each pass's effect and the budgets are under [Performance](#performance).

**Phase 4 is complete:** every flight scenario is within its bands (staging, split clusters, dual deploy and pods included), the native and WASM flight and batch goldens match exactly, and the budgets are set and met.

**Phase 5: the rest.**
The custom expression parser (`checkExpressions` and evaluation in `simulate`), then motor statistics and similarity. (`componentGeometry` and `componentFields` are not contract reads, and standard pressure was answered in 4a.) Done when `astra` answers every contract method, which is when it becomes selectable.

_Slice 5b, done:_ `astra` answers `checkExpressions` and runs custom expressions in `simulate`. Motor statistics and similarity still throw `AstraNotImplemented` (see 5c).

- **The formula parser.** `engine-astra/ts/expressions/formula.ts` (now `kernel/src/front/expressions/formula.rs`) reads and evaluates a formula. It follows OpenRocket's grammar, quirks included:
  - Whitespace is removed before numbers are read, so `1 2` is 12.
  - A sign is allowed only at the start, after `(`, or after an operator.
  - `-2^2` is 4.
  - Any kind of closing bracket closes any kind of opening one.
  - OpenRocket's own functions (`mean`, `lclip` and the rest) stay on the operator stack past the operators that follow them. So `lclip(h,5)+1` clips at 6, instead of adding 1 to the clipped value.
  - A value is a number, a range's samples, or unknown: the same three cases exp4j's `Variable` holds.
- **Expression handling.** `expressions.ts` (now `front/expressions/check.rs` and `program.rs`) mirrors OpenRocket's `api/Expressions` on top of `CustomExpression`, `IndexExpression` and `RangeExpression`:
  - Symbol and formula errors are reported in list order, and each formula can use only the symbols defined before it.
  - `x[t]` (a value at a time) and `x[a:b]` (a range) are tried in `FlightDataType`'s order, with the same hashes.
  - A formula is checked to compute, as `ExpressionCache` checks it.
  - Values between points are interpolated as `BranchSeries` does.
  - A range's samples are one time step apart.
- **Where evaluation runs.** First built as a TypeScript evaluator run after the flight over the recorded points, with three bookkeeping columns per point to recover what OpenRocket's listener saw. Since moved into the kernel's flight loop, closer to how OpenRocket works:
  - **During the flight.** After every step (`Flight::post_step`, OpenRocket's `firePostStep`) the kernel evaluates each expression in list order into the branch's last point (`kernel/src/sim/expressions/`, CustomExpressionSimulationListener). It sees what the listener sees: the last point as it stands, with the time step as the stepper left it so far; every earlier point; each built-in type only once the branch has stored it (unknown before, as OpenRocket's placeholder); the earlier expressions' values just set; and ranges sampled at the options' time step. A separated branch copies the expressions' values and types with its points, as `FlightDataBranch`'s copy does. The coast flight evaluates none: OpenRocket's does, but nothing reads them.
  - **Index and range forms** read a series kept as `BranchSeries` keeps it: each point once final (only the last point ever changes after it is stored), the last point laid over it for the read, a repeated time keeping the later value.
  - **Whole-flight ranges fold** (`kernel/src/sim/expressions/fold.rs`). A range is sampled a time step apart by repeated addition from its start, so while the start stays the same each sample's time does too; and a sample no later than the point before the last final one reads only points that never change again. Those samples are folded once and kept, and each step carries the kept fold on over the samples after them in the same order, so the figure is the whole array's to the bit. It folds a range whose samples go only through pure element-by-element steps (a function other than `random`, a negation, an operator with a constant) into `mean`, `min`, `max` or `trapz`, `binf` with constant bounds or `tnear` with a constant value; a range read only as a double (its first value) is sampled at its start alone. Everything else (`var`, `stdev`, `rms`, a bound or operand that varies, two ranges together, `random` over the samples) is sampled in full each step as before. A new branch starts the folds over. `cargo test` flies every recorded expression flight and batch, cut at six maximum times, with and without the folds, and a set of programs covering each fold and each case left alone over uneven steps, repeated times, NaN values, a separated branch and long flights: the same bits. The WASM build gives the same answers as the one before the folds on the five designs with the 39 expressions and 32 more expressions over ranges, at three time steps and five maximum times (150 flights, 2,739,180 values, every branch).
  - **The program.** The parser (then TypeScript, now `front/expressions/program.rs`) compiles each expression that flies into postfix ops (`ExpressionSet`, `ExpressionEntry`, `ExpressionPart`, `ExpressionOp` and `f64` constants after the options' table rows): a number, a built-in type (`EXPRESSION_SYMBOLS`' order), an earlier expression, an unknown, a part, a function, one of OpenRocket's own functions, or an operator. Each variable is resolved to the type it reads and each part's hash to the part it stands for (the last part with that hash, as OpenRocket's `setVariable` leaves it). A formula that does not compute is never flown, so the kernel's stack never runs short; the kernel checks that when it reads the program.
  - **What went.** The post-flight evaluator, the calculator half of `formula.ts`, and the `FlightRow.stored`, `posted` and `posted_time_step` columns. `checkExpressions`' compute check is now structural: with every variable unknown, only the stack's shape can make a calculation throw.
  - **The clock.** `tc` reads `FlightRow.computation_time`, which the kernel records only in a flight one of whose expressions reads it.
- **Layout:** version 12 added the bookkeeping columns, version 13 `FlightRow.computation_time` (DIVERGENCE.md). Version 14 removes the bookkeeping columns and adds the program structs, `FlightOptions.expressions`, `FlightHeader.expression_count`, `FlightBranchRow.expressions`, `BatchHeader.expression_count`, `ReplayPoint`, and the `OP_*`, `FUNCTION_*`, `CUSTOM_*`, `PART_*` and `REDUCE_*` constants. A flight's answer ends with each branch's expression values; `astra_expression_replay` replays a recorded branch through the evaluator, for the comparison below. Version 15 adds `ReplayHeader` and puts each kernel-allocated answer (`astra_flight`, `astra_expression_replay`) 8 bytes past its allocation, behind its length, freed by `astra_free_answer`.
- **Math functions.** Every function and `^` go through `libm`, except `sqrt`, the correctly rounded WASM instruction ("Determinism" above; DIVERGENCE.md).
- **Batch.** `BatchRequest.expressions` lists the expressions a batch calculates, each with a reduction (`max`, `min`, `final` or `apogee`, the value at the point the time to apogee reads), and `BatchSummary.expressions` answers one figure per expression. The kernel reduces each over the first branch as it flies, streamed like the summary, with no series recorded; the OpenRocket backend reduces each flight's series (`reduceExpressions` in `engine/batch.ts`). Expressions in a sample's or the base's options are left out on both.
- **Checked against or-js and or-wasm** (`astraExpressions.kernel.test.ts`):
  - `checkExpressions` gives OpenRocket's answer on 129 formulas, 23 symbols and 10 lists. One list differs: a symbol that equals a function name only under `java.lang.String.equalsIgnoreCase` (DIVERGENCE.md).
  - 39 expressions, covering every operator, function, index and range, are flown on five designs (one stage, dual deploy, two stages, boosters, tube fins). Probe expressions recover where OpenRocket's listener ran, its time step there, and which types each branch had.
  - The kernel's evaluator, replayed over OpenRocket's own flight data in every branch, reproduces 33 of the 39 expressions bit for bit on every point (118,169 of 124,260 points on or-js, 118,211 on or-wasm, `random` left out). The other six use `^`, `exp` and `log`, or functions the TeaVM runtime computes its own way; each is within 7.3e-14 relative (`expm1`), the rest within 6.6e-16 (DIVERGENCE.md).
  - Against the post-flight evaluator on the same `astra` flights, before it was removed: 900 of 124,260 points differ, all in `^`, `cbrt`, `exp` and `log`, the hyperbolic functions and `log10`, within 3.9e-16; every point has a value in both or in neither.
  - `astra`'s own flights record every series in every branch. On the 6 branches whose point counts match or-js, the points match, each type starts at the same point, and the values are as close as the flights themselves (at most 6.3e-5 of a series' range, `h%7` on tube-fin-rocket).
  - A summary flight records the same series.
  - A batch's expression figures are the single flight's series reduced, to the bit, on all 16 scenarios (`astraBatch.kernel.test.ts`), and natively on the golden's expression flights (`batch_golden.rs`); a batch without expressions answers exactly as before, its recorded goldens unchanged. Against OpenRocket's batch they are as close as the flights: within 4.4e-6 of a series' range calm, 1.5e-7 at 4 m/s, and up to 0.18 at 8 m/s with gusts, where events land a share of a step apart (DIVERGENCE.md).
- **Speed** (`npm run bench:astra`, the same 39 expressions, a third of them ranges over the whole flight): a flight of a-simple-model-rocket takes 28.5 ms with them and 7.3 ms without, dual-parachute-deployment 25.5 and 7.6 ms, two-stage-high-power-rocket 30.1 and 18.2 ms; a batch of 100 samples 2.9 s, 2.2 s and 1.7 s with them, 0.61 s, 0.41 s and 0.65 s without. With the ranges folded and the coast flight forked (slice 4g's second pass), a flight with them takes 10.4, 9.6 and 9.5 ms and a batch of 100 samples 1.17 s, 0.86 s and 0.71 s.
- **Also:** the `compare` backend now checks `checkExpressions`. The flight and batch fixtures were recorded again for each layout, two expression flights and an expression batch joined the goldens, and the native and WASM goldens agree.

_Slice 5c, done:_ `motorStatistics` and `motorSimilarity` on `astra`. **`astra` now answers every contract read** and throws `AstraNotImplemented` for none (`astraBackend.test.ts` calls each on a loaded backend).

- **The motor curve code.** `engine-astra/ts/sim/motorCurve.ts` (now `kernel/src/front/sim/motor_curve.rs`) ports the facade's `curveMotor`, every sum and product in Java's order. In sequence:
  1. its own checks;
  2. `ThrustCurveMotor.Builder.build`'s checks, with their messages (figures printed in `Double.toString`'s form);
  3. `computeStatistics`: the burn runs between the crossings of 5% of peak thrust, found through `MathUtil.map` and `equals`, and the impulse is taken over the whole curve;
  4. `MotorCorrelation`: both curves are sampled every 0.01 s over 1000 s through `getPseudoIndex` and `interpolateAtIndex`, then compared by average thrust, burn time and impulse ratios.
- **Ran in TypeScript,** with no kernel call, until Phase 7 moved it into the kernel: each sample is a few additions and products, with no transcendental. The search for each sample's index resumes where the last one stopped. Since sample times only rise, it finds the same index as `getIndex`'s search from the first sample.
- **Edge behavior** matches the OpenRocket adapter: statistics of a curve OpenRocket refuses are null, similarity throws OpenRocket's message, and both are null before the backend is ready.
- **Checked against or-js and or-wasm** (`astraMotorCurve.kernel.test.ts`):
  - Statistics of 3,871 curves: all 1,922 curves of the bundled catalog's 1,063 motors with curves (25 manufacturers, classes A to O, single use, reload and hybrid), each as stored and as the app finalizes it, plus 27 edge cases. The edge cases include empty, one point, no thrust, flat thrust, a spike, zero thrust between burns, irregular grids, times or thrusts a billionth apart at the burn's start, late and near-zero starts, repeated and falling times, negative, NaN and over-limit thrust, and infinite, huge and tiny times. 2,850 are answered with every figure to the bit, and 1,021 are refused with OpenRocket's message.
  - Similarity of 2,901 pairs: all 923 pairs of curves that one catalog motor offers, one pair across the catalog for each of the 1,922 curves, and 56 edge pairs. 2,882 are answered to the bit, and 19 are refused with OpenRocket's message.
  - Nothing differs, so DIVERGENCE.md gains no entry.
- **Also:** the `compare` backend now checks both reads. `astra` is not selectable, and `auto` stays OpenRocket, until Phase 6.

**Phase 6: complete.**
`astra` meets the completion criteria and is selectable. `or-wasm` and `or-js` keep running in CI as the reference.

_Phase 6, done:_ **`astra` is selectable.**

- **The picker.** Settings ▸ Simulation ▸ Engine offers Automatic (the default: OpenRocket, WASM falling back to JS, unchanged), OpenRocket (WebAssembly), OpenRocket (JavaScript) and Astra (`SELECTABLE_BACKENDS` in `engine/backend.ts`). `compare` stays development only and is never offered.
- **The stored choice.** The choice is a stored preference (`ENGINE_PREF_KEY`), and `parseBackendPref` reads `astra` again. The address never picks the engine; `?engine=` was removed.
- **Switching.** Choosing asks first, then stores the choice and reloads the page (`switchBackend` in `state/engineStore.ts`), because a backend is chosen once per page and each sim worker loads it on its first request. Where storage is blocked, nothing changes and the picker says the browser refused to store it. The workspace is kept by the unload flush and restored on load.
- **No fallback.** If the `astra` kernel fails to load, the engine's load fails, with Retry, as an OpenRocket load does.
- **Header and results.** The header badge reads `astra`, with its own tooltip. A run flown on one engine shows as outdated on the other: on `astra` the result key carries `engine: 'astra'`, which OpenRocket's keys leave out, so runs saved earlier keep their keys.
- The new strings are in all 10 locales.

The completion criteria, measured:

- **Every contract method** is answered by `astra` (since 5c, `astraBackend.test.ts`).
- **Facade scenarios:** the contract suite runs 193 tests and skips none. The 11 scenario and option pairs it skipped since 4f, where apogee lands a share of a step from OpenRocket's, are compared now: every event in order with its type and source, the event times and the summary held to shifted-flight bands measured on them (`ASTRA_SHIFTED_BANDS` in `tests/contract/astraBands.ts`), the samples left out. On each of the 11, every figure is within what `astra`'s own flight moves with the wind 1 to 3 ulp off, and or-js and or-wasm differ from each other by as much on the same flights (DIVERGENCE.md).
- **Scorecard:** `npm run score:astra` scores 29/217 classic and 89/217 MMRocket, the floors.
- **The full e2e suite on `astra`:** `E2E_ENGINE=astra` seeds the stored choice (`e2e/base.ts`), so the suite runs on any backend without changing the default. All 61 spec files, the new `engine-picker.spec.ts` among them, pass on `astra` (635 tests) and on OpenRocket (635). One failure was `astra`'s and is fixed in the app: the badge in capitals wrapped the header's row in Dutch at 1180 px, so `astra` shows in its own lower case. `workbench-header.spec.ts` looked for an OpenRocket tooltip and now accepts Astra's.
- **Compare run:** `npm run compare:astra` (`tests/engine/astraCompareRun.kernel.test.ts`) flies `astra` against desktop OpenRocket, live, over each `.ork` file once by content, in every flight configuration. It is not part of the unit suite. The figures below were measured against or-js, over 51 files and 124 configurations, before the run moved to desktop.
  - Files: the 16 examples, the 3 e2e fixtures, and 32 others in an engine-java checkout (OpenRocket's own examples, its test files and its parts libraries, read only).
  - Reads: static figures, masses, component info, stage figures, the sweep, a flight, a three-sample batch, and the statistics and similarity of each design's motors.
  - Static figures, masses, component info, stage figures and sweeps are within the contract's bands on all 124. 95 motor statistics and 195 similarity pairs agree to the bit. No file has custom expressions.
  - Flights: 120 within the contract's bands; 2 within the shifted-flight bands (three-stage-low-power-rocket in configuration da326836, both the example and OpenRocket's copy); 2 within `astra`'s own last-bit spread (the same design in configuration b13e8ca2).
  - Batches: 120 within the bands; 2 within or-wasm's bands (pods-airframes-and-winglets, where or-js and or-wasm differ by 5.5e-6); 2 within `astra`'s own spread (three-stage-low-power-rocket in b13e8ca2).
  - None is outside. DIVERGENCE.md records each with its measured bounds.

**Phase 7: the front end in Rust. Done.**
The TypeScript front end was ported into the kernel (`kernel/src/front/`), held to engine-java's answers rather than to the TypeScript's (`kernel/tests/java_goldens.rs`; the plan is engine-astra's [`PORT.md`](https://github.com/AstraRocket/engine-astra/blob/dev/PORT.md)).

- **What moved.** The mass model (`ts/mass/` to `front/`, with `build.ts` to `front/design.rs` and `front/design/`), the compile step (`ts/aero/` to `front/aero/`; `models.ts`'s term lists to `front/design.rs` and `front/aero/compile.rs`), flight options and results (`ts/sim/flight.ts` to `front/sim/setup.rs` and `result.rs`), batches, motors, motor curves, guides, rules and lookup tables (`front/sim/`), custom expressions (`front/expressions/`) and Java's number text (`front/text.rs`).
- **The API.** A design is a handle: `astra_design_new` builds one, `astra_design_call` runs any `AstraDesign` read or setter by name (`{method, args}`), and `astra_design_free` and `astra_design_count` manage the handles. `astra_call` runs the helpers that need no design. Every call is JSON in and JSON out (`kernel/src/api.rs`). The per-read buffer exports named in the slices above (`astra_check_model`, `astra_layout_version`, `astra_aero_forces`, `astra_aero_sweep`, `astra_worst_theta`, `astra_aero_point`, `astra_aero_table`, `astra_aero_table_lookup`, `astra_motor_timeline`, `astra_motor_eval`, `astra_flight`, `astra_expression_replay`, `astra_batch`) are gone.
- **What stayed in TypeScript.** A thin loader, now the app's own `web/src/engine/astra/kernel.ts` and `design.ts`. The app reads a fairing's ends itself (`web/src/tree/fairingEnds.ts`): the cleanup step writes both ends of a fairing that has the older single `fairingShape`, so the app reads the two keys alone. The loader throws a refusal as an `Error` with the kernel's message, a trap as `KernelTrapped` (memory the kernel cannot grow to included) and a request or answer no allocation can hold as `KernelOutOfMemory`; `KernelRefused` and `FlightFailed` are gone.
- **What went.** `ts/layout.generated.ts`, the `typescript_layout_is_current` test, the layout script and `ASTRA_WRITE_LAYOUT`: the buffers no longer leave the kernel. The fixtures in `kernel/tests/flights` and `kernel/tests/batches` are still written by the web tests with `ASTRA_WRITE_FLIGHT_FIXTURES=1` and `ASTRA_WRITE_BATCH_FIXTURES=1`, through the `flightBuffers` and `batchBuffers` reads, and the golden lines come from `kernel/src/golden.rs`, printed natively and by the `.wasm`.

#### Completion criteria

- Every contract method answered by `astra`.
- Every facade scenario within its bands, with every out-of-band case either fixed or recorded in `DIVERGENCE.md`.
- Validation scorecard at or above the OpenRocket backends' floors, classic and supersonic.
- The full e2e suite green on `astra`.
- A side-by-side run of `compare` over the sample designs and a set of real user `.ork` files with no unexplained differences.
