---
title: "Compared with mmrocket-sim"
sidebar_position: 20
---

import AppVersion from '@site/src/components/AppVersion';
import UpstreamPin from '@site/src/components/UpstreamPin';

:::info About this snapshot

Checked **2026-11-09**, comparing **AstraRocket <AppVersion />** (engine built from OpenRocket <UpstreamPin />) against **[mmrocket-sim](https://github.com/mtnmanak/mmrocket-sim)** at v0.198 (2026-11-09), read from its user guide and API README.

:::

## The engine

Both run OpenRocket's own kernel, compiled out of Java with TeaVM. mmrocket-sim builds from OpenRocket 24.12 and compiles to JavaScript. AstraRocket builds from the newer **unstable** branch and compiles to WebAssembly, with a JavaScript fallback. Two cores on different OpenRocket commits can give different numbers without either being wrong.

mmrocket-sim also offers its own aerodynamics models beside OpenRocket's, including a supersonic model (beta) calibrated against published wind-tunnel and free-flight data. AstraRocket flies OpenRocket's Extended Barrowman model unchanged by default. An opt-in aerodynamic model on the Astra engine, the [MMRocket model](./settings.md#flight-model), flies the RASAero-style extensions mmrocket-sim's authors wrote for OpenRocket's kernel, as one choice: their supersonic corrections, their fin interference (from their Rogers Modified Barrowman, Kbf, work), the stubby-nose drag floor and their RASAero fin sections. The newer OpenRocket core already counts the fin-body carryover for trapezoidal fins on a body tube, so on those fins the fin interference adds only its drag.

The MMRocket model here is checked against mmrocket-sim's own engine (v0.249) on a set of test designs. Drag, CP, normal force, and pitch, yaw and roll damping agree. One thing differs on purpose: the roll force from **canted fins**. AstraRocket uses the newer OpenRocket's formula on both of its models, and mmrocket-sim uses the one in 24.12, which gave 1.2 to 1.8 times as much roll force on those designs. A rocket with canted fins therefore spins faster there.

## The product

Both are browser apps from independent authors, with no install, an installable version and offline use. mmrocket-sim, by Mountain Man Rockets, leans toward building and flying a kit: fabrication aids, a field screen and motor sweeps. AstraRocket leans toward launch-day planning: forecasts, maps, landing estimates and exports.

## What mmrocket-sim has

| mmrocket-sim feature | Here |
| --- | --- |
| **Selectable aerodynamics models, including supersonic (beta)** | Partly. On the Astra engine this app offers two: OpenRocket's Extended Barrowman and the [MMRocket model](./settings.md#flight-model), which flies their RASAero-style extensions (supersonic corrections, fin interference, stubby-nose floor, fin sections) together. Their other models are not here. |
| **Fairings** (camera shrouds) | On the Astra engine: a **Fairing** with mmrocket-sim's drag (Hoerner, by its front and back shape) and slender-strake lift, saved in the `.ork` as mmrocket-sim saves it. On OpenRocket it flies as mass alone. See [Designing a Rocket](./designing-a-rocket.md#shrouds-and-protuberances). |
| **Protuberances** (drag-only bumps such as raceways) | On the Astra engine, with mmrocket-sim's drag classes, saved in the `.ork` as mmrocket-sim saves them. OpenRocket does not fly them. See [Designing a Rocket](./designing-a-rocket.md#shrouds-and-protuberances). |
| **Vent and marking holes on a tube** | Not available, and not planned. |
| **Measured mass and CG matching** | Available, through mass and CG overrides. There is no suggested ballast mass. |
| **Batch simulation across the motor catalog** | Available as the **[motor guide](./motors.md#motor-guide)**: up to 8 filtered motors in one mount at a time, one motor choice for a whole cluster. |
| **Fly screen for phones** | Not available. The phone layout uses the same tabs as the rest of the app. |
| **Sharing a design by link** | Not available. Share a design by sending the `.ork`. |
| **Motor links from thrustcurve.org** (once that site offers them) | Not available. A link there opens a design with no motors, loads the linked motor in the launch mount and flies it. Here, pick the motor in the app. |
| **A hosted API** (needs a key) | Not available. Theirs opens and flies an `.ork`, `.rkt` or `.CDX1` sent to it, with no browser. This app runs only in the browser. |
| **Fin alignment jigs** | Not available. |
| **Splitting tall parts to a 3D printer's build volume** | Not available. |
| **Custom X-Y plots** | Not available. |

## What AstraRocket has

| Feature | Notes |
| --- | --- |
| **A newer OpenRocket core** | The **unstable** branch carries upstream fixes that are not in 24.12. |
| **WebAssembly** | With a JavaScript fallback; a badge in the header says which loaded. |
| **Multilingual** | |
| **Several simulations, each with its own launch conditions** | Theirs share one set of launch conditions across configurations. |
| **A library of saved designs** | Theirs keep one autosave and a recent-files list. |
| **Forecast atmosphere aloft and humidity** | Temperature, pressure and humidity by altitude from the forecast. Theirs fetch winds aloft only. |
| **Saved launch locations, on a map** | Name a field and recall its coordinates and elevation, with satellite or street imagery. |
| **Ground track over map imagery** | With range rings and each stage's landing distance and bearing. Theirs is a plain chart. |
| **3D flight path with playback** | Countdown, scrub and speed control. |
| **Environment view** | The air the flight actually met. See [Views & Analysis](./views-and-analysis.md#environment-after-a-simulation). |
| **Landing across the forecast hours** | Flies the design two hours either side and maps the landings. See [Views & Analysis](./views-and-analysis.md#where-it-landed). |
| **Wind-sweep drift region** | Flies a grid of wind speeds and headings and draws the landing envelope. |
| **Tools that need no design** | Landing estimator, rail exit check and parachute sizing. See [Tools](./tools.md). |
| **NAR / Tripoli limits, enforced** | A run past the rail angle or surface wind limits is refused rather than flown. Theirs cautions. |
| **Per-component stability and roll tables** | CNα, CP, mass, and roll forcing and damping per part. Theirs breaks down drag only. |
| **Motor Dashboard** | Overlay thrust curves and combine motors into a cluster. |
| **Freeform fins from an image** | Trace a fin outline from a picture, or convert a fin set to freeform. |
| **3D cutaway and appearance styles** | A cutaway, and line style, shine and opacity per part. |
| **Flight-path export to KML / GPX / waypoint CSV** | Opens the flight in Google Earth or a GPS app, with custom Mustache templates. |
| **Whole-rocket 3MF and Onshape export** | One file with a named object per part, or the rocket as Onshape parts. |
| **Undo that covers simulations too** | Theirs covers the design tree only. |
| **A unit picker on every value** | Theirs sets units per quantity. |
| **Random seed and gravity model settings** | Theirs fixes the seed and the gravity model. |
| **Backup file** | Materials, parts, locations, motors, templates and settings in one file. |
| **Ignoring a part** | Leaves a part and its contents out of the readouts and simulations while it stays in the design. Theirs hides a part from the views only; it still counts in every number. See [Designing a Rocket](./designing-a-rocket.md#ignoring-a-part). |
| **The base drag hack as a setting** | One checkbox that changes the stability readouts only, never a simulation. Theirs deliberately leaves the hack out and warns when a design models it with a cone. See [Designing a Rocket](./designing-a-rocket.md#base-drag-hack). |
| **Reorderable simulation columns** | Drag a heading or use the move buttons. Theirs chooses columns but adds each at the end. |
