# AstraRocket - A lean engine to replace the OpenRocket kernel (thought exercise)

> **Status: exploration only. Nothing here is planned or scheduled.** This records what replacing
> the extracted OpenRocket kernel with an engine of our own would involve, so the idea has a
> starting point if it comes back. Read [ARCHITECTURE.md](./ARCHITECTURE.md) and
> `engine-java/README.md` first for how the engine works today.

## Why consider it at all

Not licensing: the project stays GPL-3.0, so OpenRocket's math can still be lifted wherever it is good. Not build overhead either: the extract, patch and bless machinery is tolerable.

The reason is that OpenRocket is **heavy for what we use it for**. It is a desktop application's core, and most of its weight comes from serving a desktop UI, a plugin system and a general-purpose document model that the browser app does not need.

## What exists today

- About 300 OpenRocket source files plus our shims, around 64k lines of Java, compiled by TeaVM to a 3.4 MB JavaScript module and a 2.9 MB WASM-GC module.
- The app reaches the physics only through the `@JSExport` facade (`engine-java/src/api/java/api/OpenRocketEngine.java`, about 33 methods). The input is the app's design tree as JSON, the results are JSON, and everything goes through `web/src/engine/openRocketEngine.ts` and the simulation worker.

That clean boundary is what makes a replacement possible at all: the facade contract is the only thing a new engine has to honor.

## Where OpenRocket's weight lives

- **The component model.** Mutable `RocketComponent` objects that fire change events, carry per-flight-configuration maps on every part, and hold presets and appearance. The app already owns the real model (the `ComponentNode` tree); `ComponentFactory` exists only to rebuild it as OpenRocket objects so OpenRocket can analyze it. We keep two models of one rocket.
- **Application plumbing inside the physics.** Preferences, Guice injection, the `Application` singleton, the unit system, l10n, and the parts and presets databases. Most of `src/shims/` exists to stub these out.
- **The simulation loop.** Generalized for desktop plugins: `SimulationStatus` objects, simulation listeners, `FlightDataBranch` with its type registry, and warning collection on every step. Flexible, and mostly dead weight here.
- **The aerodynamic calculators.** A calculator looked up per component, plus caches that are invalidated whenever the mutable model changes. The design works around the mutable model rather than reading a fixed description of the rocket.

## What a lean engine would look like

1. **Input:** the app's `ComponentNode` tree as it is, validated and frozen. No second component model, no `ComponentFactory`.
2. **Compile step:** tree plus flight configuration becomes a flat model of plain records holding only what the physics needs: positions, reference areas and the aero coefficients that do not change during flight, the mass breakdown, motors with their timing, and recovery devices. This runs once per analysis or simulation instead of re-walking the tree.
3. **Pure functions over the flat model:** `mass/CG/inertia(t)`, `aero(mach, aoa, roll)`, `atmosphere(alt)`, `thrust(t)`.
4. **Simulation:** a small RK4 or adaptive integrator over plain number arrays. Events and staging run as an explicit state machine, and results come out as flat channel arrays the charts consume directly.
5. **Extensions as data, not subclasses.** The RASAero-style supersonic model, Rogers-modified Barrowman and stubby-nose drag become alternate aero functions selected by a flag, instead of calculator subclasses and patched files.

Language is a secondary question. TypeScript keeps everything in one toolchain and debuggable in the browser; Rust compiled to WASM is faster and smaller but brings back a foreign toolchain. For this workload the integrator over flat arrays is fast in either.

## What it would buy

- **Speed.** Compile once, then a tight numeric loop. Monte Carlo dispersion, drift sweeps and optimization become cheap (see the Monte Carlo item in `TODO.md`).
- **A small engine we can read**, debug with ordinary browser tools, and change without the extract, patch, `DIVERGENCE.txt` and `LEDGER.md` cycle.
- **New physics as a function to write**, not an OpenRocket class to patch: fairing and shroud drag, forecast atmospheres (today `AtmosphereProfile.java`), and similar items in `TODO.md`.
- **No TeaVM workarounds:** `LongUUID`, `Geo2D`, the `Collator` stub, the reflection-free calculator chain and the WASM-GC `clone` fix all go away.

## What it would cost

- **The trust story.** The project's rule is that CP, CG, mass and stability come from the kernel, and today the kernel is OpenRocket's own code. After a rewrite, every number is ours to defend.
- **Free upstream fixes.** An upgrade today is a re-extraction and a review. Afterward, every upstream fix worth having is ported by hand, the way the mmrocket-sim RASAero changes already are (`engine-java/extract/MMROCKET-SIM`).
- **Users comparing against desktop.** A result that is right but different from desktop OpenRocket still reads as a bug report. Every deliberate divergence needs to be decided and written down.

## What stays hard regardless

- **Geometry and aero edge cases.** Freeform fins, fin tabs, transitions, fins on pods and parts that size themselves to their neighbors. This is accumulated correctness, not bloat, and is worth translating close to verbatim from OpenRocket.
- **Flight configurations and stage activation.**
- **Events and recovery.** Ignition delays, staging, deployment conditions, tumble detection. This is where an engine looks right on a single-stage rocket and quietly diverges on two-stage or dual-deploy flights.
- **Custom expressions** (today OpenRocket's bundled exp4j) and motor statistics and similarity.

The physics that matters is a fraction of the 64k lines; the cost is in the long tail of edge cases and validating them, not the main path.

## How it could be done safely

- **Keep the OpenRocket build as a test-only oracle.** It stops shipping but keeps running in the parity harness (`engine-java/test/parity/`), and the existing scenarios and goldens become the acceptance test for the new engine.
- **Run both engines side by side.** Both build from the same design tree, so each facade method can be routed to either engine and compared on the same input.
- **Move goldens to tolerance bands.** Java's and JavaScript's `Math` differ in the last bits, and a different evaluation order changes more than that, so exact matching cannot survive.
- **Ship in slices**, each one only once it matches:
  1. Mass, CG and inertia (`getComponentMasses`, the mass half of `getStaticInfo`)
  2. Barrowman CP and drag (`getStaticInfo`, `getAeroSweep`)
  3. Atmosphere, motor and wind models
  4. `simulateJson`: steppers, events, staging, recovery, tumble
  5. Custom expressions, the RASAero extensions, motor statistics and similarity

Static analysis is the natural first slice: it is self-contained, easy to compare against OpenRocket part by part, and shows quickly whether the flat-model design holds up before the simulation loop is touched.
