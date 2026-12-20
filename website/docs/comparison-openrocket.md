---
title: "Compared with OpenRocket"
sidebar_position: 18
---

import AppVersion from '@site/src/components/AppVersion';
import UpstreamPin from '@site/src/components/UpstreamPin';

:::info About this snapshot

Written **2026-09-29** and checked again **2026-12-18**, comparing **AstraRocket <AppVersion />** (engine built from OpenRocket <UpstreamPin />) against **desktop OpenRocket**: release **24.12**, the current numbered release, the **26.11** beta (26.11.beta.01, 2026-11-18), and the `unstable` development line the engine pin sits on.

:::

## The engine

The aerodynamics, the mass and CG build-up, and the flight integration are **OpenRocket's own code**, extracted from the commit above and compiled to WebAssembly and JavaScript. They are not a reimplementation. Their static figures are checked against the same kernel running on a JVM and match apart from rounding in the last digit, and their flights agree with that JVM run within a small tolerance. For the same design, the same motor and the same conditions, the same code computes the numbers.

That is the default. **Settings ▸ Simulation ▸ Engine** also offers **Astra (beta)**, AstraRocket's own engine: a Rust kernel compiled to WebAssembly that answers every question itself and never hands one to OpenRocket. It is checked against OpenRocket on every figure. Masses match to the last bit or within rounding, and a flight can differ slightly in the angle-of-attack figures of a rocket that weathercocks or rolls. Astra can also fly an opt-in [MMRocket model](./settings.md#flight-model), whose results no longer match desktop OpenRocket. See [Engine](./settings.md#engine).

## The product

Desktop OpenRocket is a Java program you install. AstraRocket runs in a browser, installs from there, and keeps working with the network off. The tables below are about **the program around the engine**: what you can author, what you can look at, and what you can get out.

## What desktop OpenRocket has

| Desktop feature | Here |
| --- | --- |
| **Component colors and 3D appearance** | Available. Color, line style, paint, shine and opacity, drawn in the 2D and 3D views. |
| **Saving your own components** | Partly. **Save as part** keeps a component in your browser and carries it in the backup file, but not as an `.orc` file. |
| **Printing** | Available, as a PDF design report with 1:1 templates. |
| **Textures and decals** | Available. Choose, place and save decals as desktop does, and open a desktop file's decals. Not here: the wood and cardboard textures desktop draws a part on the defaults with, its **Edit** button that opens an outside image editor, and its texture template maker. |
| **Photo Studio** | Available, on the Tools tab, with desktop's settings, skies and effects, kept in the browser rather than in the design. A `.ork`'s own Photo Studio settings are kept untouched when it is saved again. The shading is this app's own, so pictures match desktop's in framing and setup, not pixel for pixel. |
| **Rocket optimization** | Available, with desktop's goals, stability limits and search methods. Left out: the values no goal can use, such as fin cant, wall thickness, mass and CG overrides and drag coefficients. See [Rocket Optimization](./optimization.md). |
| **Custom expressions** | Available, with desktop's own parser, and saved in the `.ork` as desktop saves them. See [Custom Expressions](./custom-expressions.md). |
| **Simulation extensions and scripting** | Partly. On the Astra engine, desktop's Air start, Stop simulation and Roll control extensions fly, read from and saved to the `.ork`. Other extensions and scripts do not run here; a `.ork` keeps them on save, so desktop still has them. See [Running a Simulation](./running-a-simulation.md#flight-rules). |
| **Languages** | Partly. OpenRocket ships in more languages. |

## What AstraRocket has

| Feature | Notes |
| --- | --- |
| **Runs in a browser, installs, and works offline** | No JDK and no download; a full simulation runs at a field with no signal. See [Offline & Installing](./offline-and-installing.md). |
| **A layout that fits a phone** | Tabs along the bottom, with the rocket views rotated to run down the long edge of the screen. |
| **Ground-track view** | The flight from above, with range rings and each stage's landing distance and bearing. |
| **Flight-path export to KML / GPX / waypoint CSV** | Opens the flight in Google Earth or a GPS app, with custom Mustache templates. |
| **Whole-rocket 3MF, and per-part STL / GLB / 3MF** | Ready for a slicer. OpenRocket exports OBJ, which this does too. |
| **DXF cut sheets** | Fins, rings and bulkheads as 2D cut files. |
| **RASAero II (`.CDX1`) export** | Hands the design to RASAero II for its own aerodynamic analysis. |
| **RockSim `.rkt` export** | OpenRocket reads RockSim files but does not write them. See [Files & Exports](./files-and-exports.md#rocksim-rkt). |
| **Saved launch locations, on a map** | Name a field and recall its coordinates and elevation, with satellite or street imagery and click-to-set. A similar feature is [open upstream as a pull request](https://github.com/openrocket/openrocket/pull/3211). |
| **Weather from a forecast, for a chosen date** | Fills the launch conditions and the wind profile from [Open-Meteo](./running-a-simulation.md#weather). Desktop's version (PR #3211) is not merged and fetches current conditions only. |
| **A forecast atmosphere aloft** | Temperature, pressure and humidity by altitude, flown in place of the standard atmosphere. Issue #2737 proposes this for desktop. |
| **Environment view** | The air the flight actually met, from the conditions at launch to profiles against altitude. See [Views & Analysis](./views-and-analysis.md#environment-after-a-simulation). |
| **Landing across the forecast hours** | Flies the design under each hour from two before to two after and marks where each hour lands. See [Views & Analysis](./views-and-analysis.md#where-it-landed). |
| **Landing zone prediction** | Flies the design under every wind of NOAA's ensemble forecast and maps the 50%, 70% and 90% landing zones, with the share of landings on water, roads, railways, power lines, trees and steep ground. See [Views & Analysis](./views-and-analysis.md#where-it-landed). |
| **Landing estimator** | A site, a forecast hour, an apogee and descent rates give a landing zone, with no design needed: the ensemble's zones where it covers the site, and a 2σ ellipse elsewhere. See [Tools](./tools.md#landing-estimator). |
| **3D flight path** | The flight in 3D over the country around the launch, with playback, five cameras, flight events, voice callouts, and video recording with markers for a video editor. See [Views & Analysis](./views-and-analysis.md#flight-video). |
| **Flight card** | A printable card for the range table: the motors and the certification they need, the predicted flight, the recovery events, and lines for the pad and the RSO. See [Views & Analysis](./views-and-analysis.md#flight-card). |
| **Fin flutter and ejection charge tools** | Fin flutter speed and its margin under the flight's top speed (NACA TN 4197), and the black powder that pressurizes a recovery bay, with shear pins. See [Tools](./tools.md#fin-flutter). |
| **A second aerodynamic model** | On the Astra engine, the [MMRocket model](./settings.md#flight-model) adds supersonic corrections, fin-body interference drag, RASAero fin sections and a floor on a short, blunt nose's drag. |
| **Custom surface roughness** | On the Astra engine, any roughness from 0 to 500 µm, not only the finish presets. The `.ork` keeps the nearest finish, which desktop flies. See [Designing a Rocket](./designing-a-rocket.md#custom-roughness). |
| **Rail length needed** | Each run reports how long a launcher the design needs to leave it at your minimum exit speed, beside the time, thrust to weight and angle of attack at exit. See [Running a Simulation](./running-a-simulation.md). |
| **Parachute descent sizing** | The descent rate a canopy gives, and the diameter needed to hit a target rate. |
| **NAR / Tripoli limits, enforced** | A run past the rail angle or surface wind limits is refused rather than flown. See [Safety](./safety.md). |
| **A shoulder that follows the tube it plugs into** | A switch keeps a shoulder at the bore of the adjoining part. See [Designing a Rocket](./designing-a-rocket.md). |
| **Grounding a stage per configuration** | A checkbox on each configuration's Staging card. See [Flight Configurations](./flight-configurations.md#staging). |
| **Ignoring a part** | Leaves a part and its contents out of the readouts and simulations while it stays in the design and the `.ork`. Desktop flies everything in the tree. See [Designing a Rocket](./designing-a-rocket.md#ignoring-a-part). |
| **The base drag hack as a setting** | On desktop, the "Base Drag CP Correction" tutorial has you build the cone by hand, and it flies in every simulation. Here it is one checkbox that changes the stability readouts only, and a desktop file with that cone opens with it turned on. See [Designing a Rocket](./designing-a-rocket.md#base-drag-hack). |
