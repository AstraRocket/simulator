# AstraRocket

**▶ [Launch the app](https://astrarocket.github.io/simulator/)** - runs in your browser, nothing to install. Works **offline** once loaded, and can be installed to your home screen or desktop if you want it there.

A **lightweight, browser-based UI for the OpenRocket engine** - not a full re-creation of OpenRocket's desktop app, but a fast, mobile-friendly interface over the same physics, with **full OpenRocket (.ork) support** (open, edit, save round-trip). Design a rocket, watch its CG/CP/stability update live, and run a full flight simulation - entirely in the browser, with nothing to install and nothing uploaded.

The UI is **responsive**: the workbench has six tabs (Design · Configurations · Simulations · Results · Benchtop · Tools, with **Results** shown once a run has produced one), each with its own column layout on desktop. On a phone the tabs move to a bottom bar and Design splits into **Rocket** and **Sketch**, with the rocket views turned a quarter turn so the airframe runs down the screen's long edge. The rocket view switches between a **2D schematic**, a **3D model**, an **aerodynamics** view, and, after a simulation, a **summary**, **flight plots**, a **3D flight path**, a **ground track** map, a **landing** view, the **environment** the flight met, and a printable **flight card**.

## Highlights

**Real OpenRocket physics, fast, in the browser**
- The actual OpenRocket core (extended Barrowman aerodynamics, mass/CG, RK4/RK6 flight), compiled to **WebAssembly** (JavaScript fallback) via TeaVM. The kernel is upstream OpenRocket at a pinned commit with a small set of patches ([`patches/` in engine-java](https://github.com/AstraRocket/engine-java/tree/dev/patches)), and parity tests check that the browser builds return numbers identical to the same kernel run on the JVM.
- Flight simulations run in a **Web Worker**, off the main thread, so the UI stays responsive during a run.
- **Astra engine (beta)** - AstraRocket's own engine, a Rust kernel compiled to WebAssembly, offered beside OpenRocket's in **Settings ▸ Simulation ▸ Engine**. It answers everything the app asks of an engine, is checked against OpenRocket on every figure, and records each measured difference in [DIVERGENCE.md](https://github.com/AstraRocket/engine-astra/blob/dev/DIVERGENCE.md). OpenRocket stays the default.

**Design & analyze**
- Component-tree editor with **live CG / CP / stability** as you edit - calibers, % of length, **on-pad *and* launcher-exit** margins, and fineness ratio.
- **Undo / redo** across the whole workspace - component edits *and* simulation changes on one timeline (`Ctrl/⌘+Z`, `Ctrl+Shift+Z`).
- **Multi-stage rockets** - add booster stages, pods, and parallel boosters, with configurable separation and upper-stage ignition (staged flights simulate as independent branches, checked against upstream OpenRocket).
- **2D schematic** with drag-to-measure **calipers**, length + cross-section rulers, zoom/pan, spin (roll), and an aft (head-on) view.
- **3D model** view with a cutaway, part paint and **decals**, plus a **3D flight path** after a simulation: playback over the real terrain, five cameras and a director, voice callouts, and **video recording**. CG/CP markers and a length·mass·CG·CP·stability card can be toggled on the 2D and 3D views.
- **Scale the whole rocket** by a factor or to a target body diameter in one undoable step, and **parachute descent sizing** that reads the descent rate a canopy gives you and the diameter each target rate needs.
- **Aerodynamic analysis**: Cd vs Mach, the drag breakdown (friction / pressure / base) and CP vs Mach, plus **per-component tables** - drag split into pressure / base / friction, each part's mass / CNα / CP, and every fin set's roll forcing and damping - flown at a chosen angle of attack, wind direction and roll rate. The same figures desktop OpenRocket shows in *Component Analysis*.
- **Flight Plots**: one plot with two Y axes and desktop OpenRocket's presets, any recorded variable on any axis, or a stacked chart for each series - with a line per stage for staged flights.
- **Fill the window** or **Full screen**, from the toolbar, for the aerodynamics, flight plots, 3D path, ground track, landing and environment views.

**Plan the flight**
- **Flight configurations**, as in OpenRocket: a motor per mount with its ignition, deployment and separation per configuration, and which stages fly. A plugged motor that leaves a chute or an upper stage with no charge to fire it is flagged before you run. So is a motor that waits on a stage below with no motor that lights, and a stage set to separate on a motor event that cannot come.
- **Optimizer** (OpenRocket's general optimization), a **motor guide** that flies a shortlist of motors side by side, and a **drift sweep** over wind speed and heading.
- **Benchtop**: fly a kit or a rocket you have not designed from what you can measure on the bench (size, weight, balance point, motor mount, fins, parachute), to answer "how high on this motor?" or "which motors suit it?", then open it as a design.
- **Tools**: landing estimate from the forecast wind and terrain, parachute sizing, fin flutter, ejection charge sizing, the motor dashboard, and a Photo Studio for renders of your rocket.
- **Launch day**: launch conditions and winds aloft from a **forecast**, a **landing zone prediction** under every wind of NOAA's ensemble forecast with the hazards beneath it, and a printable **flight card**.
- **Recovery bays**: primary and backup ejection charges for each bay, each linked to its parachute and to the altimeter or flight computer that fires it, with shear pins and a log of ground tests.
- **Flight rules** (Astra): stop a flight at an event, or light a stage or deploy a recovery device when the altitude or speed crosses a value.
- **Custom expressions** (OpenRocket's custom flight data) and **aero lookup tables**, both read from and written back to `.ork`.

**Data & I/O**
- **Full `.ork` support** - open and save round-trip at full fidelity (files re-open in desktop OpenRocket).
- **RockSim `.rkt` import and export** - designs move both ways with RockSim as well, across up to three stages. Motors and launch conditions stay behind, since RockSim keeps those with its simulations rather than its designs.
- **The sixteen example rockets that ship with OpenRocket**, built in under **Import → Examples** - clusters, pods, tube fins, parallel and serial staging, dual deployment, a separating payload section. Pulled from the same OpenRocket commit the engine is built from, and opened as your own unsaved copy.
- Keep **several rockets** in the browser and switch between them; everything autosaves (the top bar says when the last save landed), and `.ork` import/export moves designs to and from your disk. Importing a rocket whose name you have already saved asks whether to overwrite it or keep both, so the library does not fill up with copies.
- Real motor **thrust curves** from thrustcurve.org (~1,150 motors), plus **`.eng` and `.rse` import**. A file naming a motor that is out of production gets a note when the maker sells a current version of it.
- OpenRocket **materials** (built-in + your own) and a **component-preset** catalog (~5,200 real Estes/Apogee/LOC/… parts), plus **your own saved parts**: save a component you built and it joins that picker on every design.
- **Exports**: a full **rocket design report** (summary, parts detail, motors, 1:1 fin/nose/transition templates and wrap-around fin marking guides) to **PDF**, or the design summary to **CSV**; the design to **RASAero II (`.CDX1`)**; the whole design's printable parts to **3MF** (one file, a named object per part) and individual components to **3D models (STL / OBJ / GLB / 3MF)** for printing/CAD, with flat parts to **DXF** cut sheets; flight data & aero tables to **CSV**; the **flight path** to **KML / GPX / waypoint CSV** (Google Earth / GPS, with a **Mission** name and per-stage track colors, and importable custom **templates**); the 2D schematic to **SVG / PNG / JPG** and the 3D view to an image; the flight in 3D to a **video**; and the design to **Onshape**.
- Multiple named **simulations**, each with full launch setup (rail or rod, site, atmosphere, multi-level wind, earth model).
- **Run all models** (Astra): fly one simulation with every aerodynamic model (OpenRocket and MMRocket) on the same wind, and compare them in the summary, the flight charts, the ground track, the 3D path and the CSV/PDF exports.

**Yours, on your device**
- No server, no accounts, nothing uploaded - the physics runs entirely on your device. Your designs, custom motors, materials and settings are kept in the browser (so a refresh won't lose your rocket), and `.ork` import / export moves designs to and from **files on your disk**. A **backup** file carries your materials, saved parts, launch sites, motors, export templates and settings to another browser.
- **Units are yours to pick** - metric or imperial presets, or a unit per quantity (lengths, altitude, mass, velocity, wind, acceleration, angle, density, temperature, pressure, thrust, impulse), and the unit printed beside any value is a picker for that one field. Designs are always stored in SI, so switching units never edits a rocket or changes how a `.ork` is written - units live in your browser, not in the file, so a design opened in desktop OpenRocket shows in OpenRocket's units.
- **Responsive** (the same tabs on desktop and phone, with Design split in two on a phone and the rocket views turned to the screen's long edge), in **ten languages**.
- **Says what its numbers are worth** - launch conditions are held to the NAR / Tripoli flying limits (rail or rod within 30° of vertical for a model rocket and 20° for a high power rocket, surface wind at or below 20 mph) and a run outside them is refused. Every set of results carries a **Before you fly** card naming what the model does not have (fin flutter, structural loads, parachute inflation and opening shock, your motor on the day), linking to a **[Safety](https://astrarocket.github.io/simulator/docs/safety)** page.

## Getting started

Just want to use it? Open **<https://astrarocket.github.io/simulator/>** - that's the current `master` build, deployed to GitHub Pages.

To run it locally you need only **Node 24+** (no Rust, no JDK). `npm install` fetches the released engines:

```bash
cd web && npm install && npm run dev
```

Full setup (dev server, build, engine updates, catalog tools, and tests) is in the **[Developer Guide](docs/DEVELOPER.md)**. The user guide is the **[Documentation](https://astrarocket.github.io/simulator/docs/)** site.

## Layout

- `web/` - the app: Vite + React + TypeScript + Tailwind CSS.
- `website/` - the [Documentation](https://astrarocket.github.io/simulator/docs/) site (Docusaurus), in English and Spanish.

The engines live in their own repos. `npm ci` installs their releases (npm tarballs on each repo's GitHub releases) and copies their builds into `web/`; `npm run engines` copies the builds of engine checkouts beside the simulator instead:

- [engine-java](https://github.com/AstraRocket/engine-java) - OpenRocket's physics core, extracted + patched for TeaVM and compiled to the WebAssembly + JavaScript modules the app loads (GPL-3.0).
- [engine-astra](https://github.com/AstraRocket/engine-astra) - astra, AstraRocket's own engine (beta): a Rust kernel compiled to WebAssembly (GPL-3.0). The app's TypeScript loader for it is in `web/src/engine/astra/`.

## Documentation

- **[Documentation](https://astrarocket.github.io/simulator/docs/)** - the user guide: getting started, designing a rocket, motors, the views, running simulations, files/exports, and safety.
- **[Safety](https://astrarocket.github.io/simulator/docs/safety)** - what a simulation result is worth, what the model does not know, and what to check on the rocket you actually built before you fly it.
- **[Architecture & internals](docs/ARCHITECTURE.md)** - how the extracted engine, motor/material/component data, `.ork` I/O, and swappable stores work (the developer reference).
- **[CONTRIBUTING.md](CONTRIBUTING.md)** - how to report bugs, translate, and submit changes.
- **[Developer Guide](docs/DEVELOPER.md)** - requirements, install, running the app, updating the engines, the catalog tools, tests and the PR gates.
- **[Code of Conduct](CODE_OF_CONDUCT.md)**

## Contributing

Contributions are very welcome - code, bug reports, translations, docs, and more. Start with **[CONTRIBUTING.md](CONTRIBUTING.md)**.

## Status

Engine: working. Parity tests check that the TeaVM JavaScript and WASM-GC builds return numbers identical to the same patched kernel on the JVM. Astra: beta, opt-in in Settings; it passes the contract suite, the validation scorecard floors and the full e2e suite, and is compared against OpenRocket over every example and test `.ork`. UI: actively developed - component-tree editor, stability, 2D/3D views, motor picker, `.ork` import/export, and flight simulation with charts (run off the main thread in a Web Worker to keep the UI responsive).

## Safety and disclaimer

A simulation is a model, and a model is only as good as what it knows. Before you fly a rocket you designed here, read the **[Safety](https://astrarocket.github.io/simulator/docs/safety)** page and check the rocket you actually built against it.

This software is provided "as is", without warranty of any kind, express or implied, including any warranty of accuracy, merchantability, or fitness for a particular purpose. Simulation results are estimates. They are not a substitute for the applicable safety code, a range safety officer, an airspace waiver, or your own judgment.

**You, and you alone, are responsible for any rocket you build, any motor you use, and any flight you make.** Neither AstraRocket, its contributors, nor the authors of the software it derives from accept any liability for injury, death, property damage, regulatory violations, or any other loss arising from use of this software or reliance on its output, to the fullest extent permitted by law. By using the software you accept this.

## Attribution & license

The engine derives from the OpenRocket core (GPL-3.0) at one pinned commit, named in engine-java's [`extract/UPSTREAM`](https://github.com/AstraRocket/engine-java/blob/dev/extract/UPSTREAM) and shown, with its date, in the app's About dialog and on the docs' [comparison pages](https://astrarocket.github.io/simulator/docs/comparison-openrocket); the opt-in supersonic-aero (RASAero) extensions, the fairing component and the published nozzle exit diameters are the original work of the mmrocket-sim project. Full credits and license lineage: **[`ATTRIBUTION.md`](ATTRIBUTION.md)** for what this repository carries (the example rockets, shape descriptions, mmrocket-sim's app-side work and the report fonts) and **[engine-java's `ATTRIBUTION.md`](https://github.com/AstraRocket/engine-java/blob/dev/ATTRIBUTION.md)** for the engine (and `docs/rasaero/` for the extensions' physics + diffs). The PDF report's Noto fonts in `web/public/fonts/` are under the SIL Open Font License 1.1 (`web/public/fonts/OFL.txt`).
