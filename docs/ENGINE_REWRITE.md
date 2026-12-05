# AstraRocket - A lean engine to replace the OpenRocket kernel (thought exercise)

> **Status: exploration only. Nothing here is planned or scheduled.** This records what replacing
> the extracted OpenRocket kernel with an engine of our own would involve, so the idea has a
> starting point if it comes back. Read [ARCHITECTURE.md](./ARCHITECTURE.md) and
> `engine-java/README.md` first for how the engine works today. The concrete plan built on this is
> [ENGINE_PROPOSAL.md](./ENGINE_PROPOSAL.md), whose engine, `astra`, now answers every read and is
> selectable in Settings beside the OpenRocket backends (its Phase 6); the default stays OpenRocket.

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
5. **Extensions as data, not subclasses.** The RASAero-style supersonic model, Rogers-modified Barrowman and stubby-nose drag become alternate aero functions selected by a flag, instead of calculator subclasses and patched files. See [Alternative models](#alternative-models-mmrocket-sim-and-our-own).

**Language:** speed for Monte Carlo, optimization and sweeps decides it. The hot path (aero terms, integrator, events, batch runner) is a Rust kernel compiled to WASM, with deterministic math through the `libm` crate; the compile step and result shaping stay in TypeScript, where they share the app's types. Rust over Zig for stability (Zig is pre-1.0 and breaks between releases) and a larger pool of people who know it. Details in [ENGINE_PROPOSAL.md](./ENGINE_PROPOSAL.md#5-inside-astra).

## Alternative models (mmrocket-sim and our own)

Any replacement has to carry the alternative calculations we already ship: the mmrocket-sim RASAero-style extensions (supersonic aero, Rogers Kbf, the stubby-nose drag floor, power-on base drag, airfoil fin sections) and any correction added later.

**Today** they reach the kernel three ways: calculator subclasses in the shims (`RASAeroDragCalculator`, `RASAeroStabilityCalculator`), edits to OpenRocket files carried in `patches/` (`BarrowmanDragCalculator`, `BarrowmanStabilityCalculator`, `FinSetCalc`, `SymmetricComponentCalc`), and extra inputs added to OpenRocket's parts (`nozzleExitDiameter` on the stage, `airfoilSection` on fin sets). Each is behind a flag, and with every flag off the numbers are bit-identical to stock OpenRocket. See `docs/rasaero/README.md` and `engine-java/ATTRIBUTION.md`.

**In a lean engine:** split aero into named terms, and let a model replace terms.

1. **Separate terms**, each a pure function of the flat model and flight state: body CNα and CP, fin CNα and CP, body-fin interference, friction drag, nose and boattail pressure drag, base drag, wave drag, fin section drag.
2. **A model is a set of term replacements:**
   - Rogers Kbf replaces only the interference term.
   - The supersonic model replaces body CNα/CP, fin CNα and the wave and pressure drag terms, and only above its Mach threshold.
   - The stubby-nose floor wraps the existing pressure-drag term rather than replacing it.
   - Power-on base drag replaces base drag when `nozzleExitDiameter` is present.
3. **The model set is chosen per simulation**, as a list of model names (or today's flags mapped onto them). No models chosen means plain Barrowman.
4. **Extra inputs are optional fields in the flat model.** The compile step carries `airfoilSection` or `nozzleExitDiameter` when the tree has them; terms that do not use them never look.
5. **A new correction**, from mmrocket-sim or our own, is a new term replacement plus a name in a registry. No subclass, no patch, no `LEDGER.md` entry.

**Verification with options on:**

- **Against OpenRocket plus our patches.** The test-only OpenRocket build keeps today's patches, so parity scenarios run for each flag alone and for the combinations users can actually pick.
- **Against wind-tunnel data.** The validation scorecard (`engine-java/validation/score.mjs` against `anchors.json`) compares to measured data, not to OpenRocket. It carries over unchanged, and for the supersonic model it is the better judge anyway, since that model exists to disagree with OpenRocket.
- **The default stays a guarantee:** with no models selected, results match stock OpenRocket within tolerance.

**What gets harder: tracking mmrocket-sim.**

- Their changes arrive as Java edits to OpenRocket's calculator classes. Today we mostly take them across as they are; with a new engine, every review becomes a translation.
- **Mitigation:** keep one term function per OpenRocket method it replaces, with a mapping table (for example `BarrowmanDragCalculator.pressureDrag` → `terms/pressureDrag`), so a diff on their side lands in one obvious place on ours.
- `engine-java/extract/MMROCKET-SIM` stays as the review record, noting what was translated as well as what was taken or skipped.
- The further our structure drifts from OpenRocket's, the more each review costs. That is the main reason to model the terms on OpenRocket's own breakdown even if everything around them is new.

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
