---
title: "Settings"
sidebar_position: 6
---

Open **Settings** from the app menu (top-right ☰). Settings are **global**: they apply to every design and simulation, and are remembered in your browser.

## Units

Every quantity has its own unit, set on the **Units** tab. **Metric defaults** and **Imperial defaults** set them all at once; below those, each quantity has its own dropdown:

| Quantity             | What it covers                                                                        | Metric | Imperial |
| -------------------- | ------------------------------------------------------------------------------------- | ------ | -------- |
| Component dimensions | lengths, diameters, thicknesses, CG / CP, the 2D rulers                               | cm     | in       |
| Motor dimensions     | a motor's own diameter and length, the motor browser's diameter filter and mount bore | mm     | in       |
| Altitude / distance  | apogee, downrange, deployment altitudes, launch-site altitude                         | m      | ft       |
| Area                 | a streamer's strip area                                                               | cm²    | in²      |
| Mass                 | component and rocket masses                                                           | g      | oz       |
| Velocity             | launcher exit, max speed, deployment and landing speeds                               | m/s    | ft/s     |
| Wind speed           | launch-condition wind and gusts                                                       | m/s    | mph      |
| Acceleration         | max acceleration                                                                      | m/s²   | ft/s²    |
| Angle                | fin and launcher angles, wind direction                                               | °      | °        |
| Density (bulk)       | solid materials, by volume                                                            | g/cm³  | oz/in³   |
| Density (fabric)     | parachute and streamer material, by area                                              | g/m²   | oz/ft²   |
| Density (cord)       | shock cord and shroud lines, by length                                                | g/m    | oz/ft    |
| Temperature          | launch-site air temperature                                                           | °C     | °F       |
| Pressure             | launch-site air pressure                                                              | hPa    | psi      |
| Thrust / force       | motor thrust                                                                          | N      | lbf      |
| Impulse              | total impulse                                                                         | N·s    | lbf·s    |
| Roll rate            | the flight's roll rate                                                                | r/s    | r/s      |

A fresh install starts on the **metric defaults**, and the reset buttons restore the same set.

Everything follows your choice: the property fields you type into, the component tree, the Information strip, the 2D rulers and calipers, the 3D callouts, the flight and drag charts, the motor browser, and the PDF and CSV exports (which name the unit they used, and can be set to metric or imperial separately; see [Files & Exports](./files-and-exports.md)). The **Component dimensions** unit also reaches the flight: see [What units don't change](#what-units-dont-change).

### Changing a unit on one field

The unit printed next to a value is also a picker: click it and pick another. That changes **that field and nothing else**: set a nose cone's _Length_ to inches and its _Thickness_, the component tree, the rulers and the Information strip all stay in your default unit. The change sticks across reloads.

A field showing something other than your default is **tinted amber**, so an inch value among centimeters is clearly something you chose and not an error. Hovering over it shows your default.

Pickers appear on **individual named values**: the fields you type into, the stat tiles, the launch conditions, a material's density. The combined flight plot's **Plot setup** has one for each series too. They deliberately don't appear on tables, other chart axes, ruler scales or component-tree rows: those are many values at once, and are always shown in your defaults.

This tab stays the one place that moves everything at once. A field you have never changed keeps following it, so changing a default here still updates every field you left alone.

Because a per-field choice lives on one field, it can be easy to forget where you set it. Three controls put things back, from narrowest to widest:

| Control                                                               | What it does                                                                                                                     |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Reset N fields back to these units** (appears only when some exist) | Clears every per-field choice. Your quantity defaults are left alone.                                                            |
| **Metric defaults** / **Imperial defaults**                           | Sets all the quantity defaults _and_ clears every per-field choice, so a preset always takes full effect.                        |
| **Reset Units** (bottom of the dialog)                                | Back to the metric defaults with no per-field choices: units only, leaving your colors, simulation and other settings untouched. |

A per-field choice is _cleared_ rather than rewritten, so the field goes back to **following** your defaults: change a default later and it moves with it.

### Where your unit choices live

Units belong to **the browser you set them in**, not to a design and not to a file. This means:

- They apply to every design you open here, and stay put until you change them.
- They do **not** travel in a `.ork`. Open one of your files in desktop OpenRocket and it shows it in _OpenRocket's_ units, set in its own preferences; a file from OpenRocket opens here in yours. The rocket is identical either way: only the presentation differs.
- They do **not** follow you to another computer, another browser, or a private window, and clearing your browser's site data resets them along with every other setting.

### Aero table shading

**Colors ▸ Aero table shading** picks how the [Aero](./views-and-analysis.md) per-component tables tint their cells. _By magnitude_ is one color that strengthens with the value, scaled against the largest figure in the table. _By heat_ reproduces desktop OpenRocket's green-to-red exactly: its formula, its fixed 0–1.5 Cd scale, dark text on light cells. Neither is more correct; pick the one you read faster. _By heat_ applies to the **drag** table only. Its scale is an absolute Cd scale, and CNα and the roll coefficients do not fit it: a fin set's CNα of 15 would clamp to the same red as a nose cone's 2. Those tables stay unshaded under _By heat_, as desktop OpenRocket colors only its drag tab. The same switch sits beside the legend under the table, so you can change it without leaving the view.

### What units don't change

Units are a **display and entry** preference. Your design is always stored in SI, so switching units never edits a rocket or re-saves a file. The one exception is the **Component dimensions** unit: the kernel compares airframe diameter steps, gaps and overlaps in that unit when it decides whether to warn about them, as desktop OpenRocket does in its own length unit. Changing it can change the warnings a run reports, so it marks every simulation that has already run as **outdated**.

Otherwise:

- `.ork` files stay in meters and kilograms: byte-for-byte what desktop OpenRocket writes.
- Format-defined exports keep their own units: RASAero (`.CDX1`) in inches/pounds, DXF cut sheets and 3D meshes in millimeters.
- The PDF report's 1:1 templates and its printed scale bar stay in mm/cm: that bar measures the **page**, so it must match a real ruler. (The report and design CSV otherwise follow your units, or can be set to metric or imperial in the export dialog: see [Files & Exports](./files-and-exports.md).)
- Unitless figures don't move either: stability in calibers or % of length, drag coefficients, Mach, CNα, times in seconds.

## Colors

The **Colors** tab holds four settings:

- **Part colors (3D model)**: the color each kind of part is drawn in on the 3D model, for a part whose [3D appearance](./designing-a-rocket.md#appearance) is on the default. A row you have changed gets a reset button that puts back its default color.
- **Default figure styles**: the figure color and line style each kind of part takes when it has none of its own, one row per kind you saved one for with **Save as default style** in a part's [Appearance](./designing-a-rocket.md#appearance) section. Change either value here, or use the reset button to remove the row and go back to the views' own colors and lines.
- **Flight-path phase colors**: the colors of the **Boost**, **Coast** and **Descent** segments of the 3D flight path.
- **Aero table shading**: see [above](#aero-table-shading).

## Materials {#materials}

What a **newly added part** is made of. There is one row per material slot: the fourteen structural part types, plus a parachute's canopy and shroud lines, a streamer and a shock cord, because a part can carry more than one kind of material at once.

The choice is applied when you add the part: the material is written onto the part at that moment, so it shows in the property panel and travels with the design in the `.ork`. Parts already in the rocket are not touched, and neither is a design you open. Leave a row unset and the part gets the engine's own stock material for that slot instead (Cardboard, Ripstop nylon or Elastic cord, and Delrin for a rail button), so a new part always names what it is made of.

Desktop OpenRocket's equivalent preference works the same way: each new part takes the preferred material when it is created, so what you chose is in the file.

Custom materials can be defaults too. Adhesives are not offered, matching a structural part's own material list. The first option in each row's list sets no default for that slot, and the part type keeps getting the stock material named above.

There is no row for fin fillets. A fillet you add starts as West System Six10, a thickened epoxy; a fillet in a file that names no material reads as Cardboard, as desktop OpenRocket reads it.

## Simulation defaults

These are on the **Simulation** tab, and seed each new simulation's run (you can still tune per-simulation launch conditions: see [Running a Simulation](./running-a-simulation.md)):

- **Confirm deletion of simulations**: ask before removing a simulation. On by default, because a deleted simulation takes its results with it.
- **Confirm duplication of simulations**: ask before duplicating the selected simulations. On by default.
- **Run outdated simulations automatically**: when the Results tab shows a simulation that has never run or whose result is outdated, run it. Off by default.
- **When a simulation finishes, open**: which Results view comes up after **Run** or **Run all models**: 3D path, Environment, Flight card, Flight Plots, Ground track, Landing or Summary. **Summary** by default.

Under **Simulator options**:

- **Aerodynamic model**: first under the heading, and shown only on the [Astra engine](#engine). **OpenRocket** by default, which is OpenRocket's own aerodynamics, or **MMRocket**, which only Astra flies: on OpenRocket the choice is not shown and every flight uses Extended Barrowman. Picking the MMRocket model asks you to confirm, because results stop matching desktop OpenRocket. It is mmrocket-sim's RASAero-style model, fitted to wind-tunnel data (ARCAS, Basic Finner, HB-2, and NACA and NASA base-drag tests), taken as a whole:

  - **Past Mach 1**, the body's CP and normal force grow with Mach instead of staying at their Mach 1 values, fin lift follows 2D supersonic theory, and nose, boattail and fin wave drag, base drag and skin friction fall off with Mach as measured. The CP usually moves aft, so the margin reads higher at speed.
  - **At every speed**, fin friction drag rises 80%, the share RASAero II books as fin-body interference, so apogee comes out lower. Fins induce lift on the body beside them (NACA Report 1307): OpenRocket already counts it for trapezoidal fins on a body tube, and the MMRocket model counts it for the rest too (elliptical and freeform fins, fins not on a body tube), which moves their CP aft.
  - **Below about Mach 1**, the body's base drag is held to the level measured in wind tunnels, which is lower than OpenRocket's from about Mach 0.35 up.
  - Pitch and yaw are damped more at small rates, so a disturbed rocket settles sooner.
  - A body tube ahead of an **in-line pod** takes no base drag where the pod's parts continue the body, and a motor lit after launch follows every point of its thrust curve.
  - A short, blunt nose's pressure drag gets RASAero's floor.
  - A fin set's **[RASAero fin section](./designing-a-rocket.md#rasaero-fin-sections)** sets its fin drag.
  - A rocket that turns nose first even with the airflow broadside **does not tumble**. OpenRocket hands a rocket to the slow tumble descent once a high angle of attack has lasted, which in still air happens to every rocket just after apogee. On the MMRocket model, a rocket whose CP stays behind its CG even broadside, with no motor burning, gets no `TUMBLE` event and keeps flying. A nose-heavy rocket whose recovery never opens then comes down nose first and lands several times faster, which is the figure to plan around.
  - A stage marked **[No nozzle on the MMRocket model](./designing-a-rocket.md)** flies its motors with no nozzle.

  The Design tab's CP and margin, the aero charts, flights, reports and the optimizer follow it on Astra, and the **Calculation method** row names it. The Benchtop does not. Each simulation can pick its own model in its options, or follow this one. The corrections were fitted to a few wind-tunnel models, not to your design, and a CP placed too far aft overstates how stable a rocket is, so treat a margin that only clears your minimum on the MMRocket model as not clearing it.

  Picking the MMRocket model marks every simulation that has already run as **outdated**. Going back to OpenRocket brings back the earlier results' status.

- **Time step**: the integrator step size. Smaller is more accurate but slower.
- **Max sim time**: a safety cap on simulated flight time, which ends a run that never lands. 1,200 s (20 minutes) by default and with no upper limit, as in desktop OpenRocket. A flight it cuts off while the rocket is still climbing has no apogee: its results show **Highest recorded** in place of **Apogee**.
- **Max angle step**: the most the rocket may rotate in one integration step. Smaller is more accurate through a fast pitch-over, and slower.
- **Random seed**: fixes the wind/turbulence randomness so a run is reproducible; leave it unset for varied runs.
- **Simulation method**: the integrator the flight steps with, **6-DOF Runge-Kutta 6** (the default) or **6-DOF Runge-Kutta 4** (desktop OpenRocket's default). RK6 is a higher-order step and slightly slower; the two usually agree closely. A simulation opened from a `.ork` keeps the method the file names, and one that names none (saved before desktop had RK6) flies RK4. Descent under a parachute and tumbling use their own steppers either way. Saved in the `.ork`; a desktop OpenRocket without RK6 flies RK4.
- **Calculation method**: shown for reference only, not chosen. Every flight runs Extended Barrowman aerodynamics, unless a simulation flies [custom aerodynamic data](./running-a-simulation.md#custom-aero) in its place.

Each simulation can override any of these. An override left **empty** is not missing: it means _follow the global_, and the field shows the global value as its placeholder. That is why run options never block a flight: there is always a default underneath. **Reset to default** clears a simulation's overrides; **Save as default** copies the simulation's current values into these global settings.

Changing the simulation method, time step, max sim time, max angle step or random seed marks every simulation that has already run as **outdated**. A simulation that overrides that setting is left alone, since its own value still applies.

## Launch

The **Launch** tab holds the launch conditions a new simulation starts from, in the same cards as a simulation's own launch panel (see [Running a Simulation](./running-a-simulation.md)). Changing them does not touch simulations that already exist; edit those in their own launch panel.

### Required launch conditions

Seven launch fields have no sensible default, so they cannot be left blank: **launcher length**, **launcher angle**, **wind speed**, **wind standard deviation**, **site altitude**, **latitude** and **longitude**. They are marked with a red **\*** wherever they appear, and behave exactly like a component's [required dimensions](./designing-a-rocket.md#required-dimensions): clearing one writes nothing, and a simulation missing one is named and skipped rather than flown. Wind speed and wind standard deviation are required only with the **Average** wind model: a **Multi-level** profile does not use them, and the panel hides them while one is set.

These seven are _required_, not _non-zero_: still air, no gusts, sea level, the equator, the prime meridian and a launcher straight up are all real settings, and all of them are zero. Only launcher length has to be positive in practice.

In this dialog the same fields can never end up blank at all: they seed every new simulation, so clearing one here keeps the value it had.

### Open-Meteo API key {#open-meteo-key}

At the bottom of the Atmosphere card on the Launch tab is a field for an Open-Meteo API key, used by [weather from Open-Meteo](./running-a-simulation.md#weather). Leave it empty to use Open-Meteo's free service, which is for non-commercial use. A key from a paid Open-Meteo plan sends requests to its paid service instead. The key is stored only in this browser, outside these settings, so **Reset** leaves it alone and no design or `.ork` you save carries it.

### Esri map key {#esri-key}

The **Map imagery** card at the bottom of the Launch tab has a field for an Esri map key. The maps (the launch site map, and the imagery under the flight views) come from Esri's map services, and they load without a key. A key from your own free ArcGIS Location Platform account is sent with every map request, so the maps you look at are used under your own account. Leave the field empty to use the maps as they are; while it is empty, every satellite and street map shows a note under its layer buttons saying a key can be added here. The key is stored only in this browser, outside these settings, so **Reset** leaves it alone and no design or `.ork` you save carries it.

To get a key:

1. Create a free account at [location.arcgis.com](https://location.arcgis.com/).
2. In its dashboard, open **Developer credentials** and create **API key credentials**.
3. Under privileges, choose **Basemaps** and nothing else.
4. Under referrers, add the address you open this app at, so the key works only there.
5. Choose an expiry date (a key lasts at most a year), create the key, and copy it right away: it is shown only once.
6. Paste it into the field.

When the key expires, create a new one and paste it in, or clear the field to go back to the maps without one.

### AltimeterCloud API key {#altimetercloud-key}

The **Landing zone data** card at the bottom of the Launch tab has a field for an [AltimeterCloud](https://www.altimetercloud.com/) key. **[Predict the landing zone](./views-and-analysis.md#where-it-landed)** and the [landing estimator](./tools.md#landing-estimator) get the ensemble winds and the ground data from there. It is a free service for non-commercial use, with limits:

|                  | Predictions in 5 minutes | Predictions in an hour |
| ---------------- | ------------------------ | ---------------------- |
| Without your key | about 3                  | about 20               |
| With your key    | about 10                 | about 66               |

There is a daily limit too. Without a key the limits are counted for your internet address, so people sharing your connection share them. While the field is empty, a note under the buttons that use the service says a key can be added here. The key is sent only to AltimeterCloud. It is stored only in this browser, outside these settings, so **Reset** leaves it alone and no design or `.ork` you save carries it.

To get a key:

1. Create a free account at [altimetercloud.com](https://www.altimetercloud.com/) and log in.
2. Open [your profile page](https://www.altimetercloud.com/profile/#api-key) and create an API key.
3. Copy it and paste it into the field.

If AltimeterCloud does not accept the key, the app says so and carries on without it, under the lower limits.

## Playback {#playback}

- **Default speed**: the speed the 3D flight path starts playing at, from 0.1× to 16×, where 1× is real time. It is a starting point, not a lock: the speed control in the view changes the current playback without touching this.
- **Effects**: the 3D flight path's [effects](./views-and-analysis.md#flight-effects), the same switch as **✨** in the view.
- **Event labels**: the flight events labeled along the 3D flight path, the same switch as **Labels** in the view.
- **Wind arrows**: the launch's wind drawn around the 3D flight path, the same switch as [**Wind arrows**](./views-and-analysis.md#landscape) in the view. Off to start with.
- **Landing zone and hazards**: a predicted landing zone and the hazards around it, drawn on the 3D flight path's ground, the same switch as [**Landing zone and hazards**](./views-and-analysis.md#landscape) in the view. On to start with.
- **Voice callouts**: the 3D flight path's [voice callouts](./views-and-analysis.md#flight-voice), the same switch as **🔊** in the view. Hidden in a browser that cannot speak, along with the three below.
- **Voice**: which of your device's voices speaks, the same list as beside **🔊** in the view.
- **Voice speed**: from 0.75× to 2×, where 1× is the voice's own pace.
- **Test**: plays a short sample in the chosen voice and speed.

## Sketch

Defaults for the 2D view. You can also toggle these on the view itself.

- **Center of gravity / pressure**: show the CG and CP markers.
- **Rulers**: one switch per side (top, bottom, left, right).

## Safety warnings

Also on the **Simulation** tab: five thresholds, in the units you have chosen for velocity.

- **Min launcher-exit velocity**: below this the fins have too little airflow to steer, so the rocket can weathercock into the wind or go unstable as it leaves the launcher. The launcher-exit tile is green at or above this and warns below it, and each run asks the engine how long a launcher the rocket needs to reach it (the **Rail length needed** tile). Because that figure is part of the result, changing this marks results outdated. It has no per-simulation override.

The other four are deployment thresholds. They color the result tiles _and_ reach the flight engine, so they decide which warnings a run reports rather than only how the numbers are colored.

- **Deploy-speed warning above**: single deployment (no drogue): above this speed, opening the parachute risks zippering the airframe or tearing the canopy.

The last two apply only to **dual deployment** (a stage carrying a drogue), where the main is judged instead of the single threshold above. The drogue has no speed check: it opens at apogee, where the rocket is meant to be at its slowest.

- **Main deploy speed (max)**: above this the main is coming out too fast, usually a drogue too small to slow the rocket, or a main set to deploy too high.
- **Main deploy speed (min)**: below this the main opens while the rocket is barely descending, which normally means it deployed near apogee: a slow descent from full altitude that can drift a long way.

Both depend on the rocket saying which chute is which. That is set on the stage: choose **Dual deployment** under **Recovery deployment type** and pick the parachute or streamer that opens at apogee as the **Drogue device**, and the flight is judged as dual deployment. With **Single deployment** the whole stage is judged against **Deploy-speed warning above** alone.

**Drogue deploy speed (min)** is the slowest a drogue should open at apogee. Desktop OpenRocket saves it in the `.ork` but does not warn on it yet, so neither does the app: it reaches no engine and colors no tile. It is kept so a file opened from desktop saves back with its value.

Each of the four deployment thresholds can also be overridden per simulation, in the simulation's own options.

Changing any of those four marks every simulation that has already run as **outdated**, because its saved results no longer match the current settings. A simulation that pins the setting for itself is left alone, since its own value still applies. Run it again to bring the numbers up to date.

Five more limits only decide how a figure is marked. They never reach the flight engine, so changing one changes no result and marks nothing outdated, and they have no per-simulation override.

- **Max landing speed**: a landing faster than this reads **Too fast** on the Landing tile, in the flight summary's PDF and CSV, and in the Benchtop. It starts at 20 ft/s (6.1 m/s), the top of the usual band for a main parachute.
- **Min thrust/weight at launcher exit**: the **Thrust/weight at exit** tile is green at or above this and reads **Below minimum** under it. It starts at 5.
- **Stability: marginal from**, **stable from** and **over-stable above**: the three edges of the stability bands, in calibers. They start at 0.8, 1 and 6. A margin under the first is unstable, from the first to the second marginal, from the second to the third stable, and over the third over-stable. The same bands color the stability figure on the Design tab, in the header, on the drawings, at launcher exit on the Simulations tab, in both motor guides and in the Benchtop. The edges stay in order: moving one past its neighbor moves the neighbor with it.

## Flight model

Also on the **Simulation** tab. Everything above decides when a flight _warns_. This changes what the flight does.

- **Guide-aware launcher clearance**: off by default, which is OpenRocket's own behavior: the rocket stays on the launcher for its full length wherever its launch lugs or rail buttons sit. OpenRocket computes a guide-aware length and then never uses it, so a guide mounted above the rocket's aft end is credited with guided travel it does not have, and rail buttons are not considered at all.

  Turn it on and the guided phase ends by a rule for each kind of guide. A launch lug guides until its aft end leaves the rod. A rail needs two rail buttons and guides only until the second-to-last button leaves it, so a single rail button gives no guided travel at all. The simulation's launcher picks the guide: a **Rail** follows the rail buttons and a **Rod** the launch lugs, so a design with both rides the one you chose. A design with only the other kind rides on that instead. The rocket is released at that moment as well as reported there, so the flight itself changes, not just the number. Expect the rocket to leave a little sooner and the exit velocity to come out a little lower. A design with no guide at all is a tower launcher and flies identically either way.

  It is a setting rather than a correction because the engine is tested to match desktop OpenRocket flight for flight. Left off, a run matches OpenRocket exactly.

  Changing it marks every simulation that has already run as **outdated**.

## Engine {#engine}

Also on the **Simulation** tab. **Engine** picks which physics engine computes every number in the app: stability, masses, the aero sweeps, flights and optimizer runs.

- **Automatic (OpenRocket)**: the default. OpenRocket's engine compiled to WebAssembly, falling back to its JavaScript build in a browser without WebAssembly GC support.
- **OpenRocket (WebAssembly)** and **OpenRocket (JavaScript)**: one of those two builds, always. Both give the same results.
- **Astra (beta)**: AstraRocket's own engine, a new engine written for this app. It is checked against OpenRocket on every figure it computes and agrees with it closely, but it is newer and has seen far less real-world use, so it is offered as a beta. A flight can differ slightly from OpenRocket's, most of all in the angle-of-attack figures (stability, CP and the attitude) of a rocket that weathercocks or rolls; apogee, speeds and event times stay close. If you need results that match desktop OpenRocket, stay on an OpenRocket choice.

Changing the engine asks you to confirm, then reloads the app. Your design is kept. The header badge shows which engine is running: **WASM** or **JS** for OpenRocket, **astra** for Astra. A simulation flown on one engine shows as **outdated** on the other, so run it again to get that engine's numbers.

Astra also flies what OpenRocket cannot: desktop's Air-start and Stop Simulation extensions, and event rules, all set per simulation under [Flight rules (Astra)](./running-a-simulation.md#flight-rules), plus a warning when a stage separates while a motor in it is still burning.

The choice is kept in this browser. If Astra cannot load, the app says so and offers Retry, as it does for OpenRocket; it never quietly switches engines.

**Menu ▸ About** shows each engine's version under the app's own: OpenRocket's as the release it builds on and the commits past it (for example **24.12-2533**, the 24.12 release plus 2533 commits), with the exact commit linked below, and Astra's as its own version number.

### How fast each engine is {#engine-speed}

Times for three of the example rockets, measured in Node on one desktop computer in December 2026 with Astra 0.7.1. Your device's times will differ; the gap between the engines is what to read.

| Design               | Test          | Astra  | OpenRocket (WebAssembly) | OpenRocket (JavaScript) |
| -------------------- | ------------- | ------ | ------------------------ | ----------------------- |
| Simple model rocket  | one flight    | 4.2 ms | 76 ms                    | 200 ms                  |
|                      | 100 flights   | 0.24 s | 14.7 s                   | 38.2 s                  |
|                      | 1,000 flights | 2.4 s  | 145 s                    | 375 s                   |
| Dual deploy          | one flight    | 4.4 ms | 85 ms                    | 201 ms                  |
|                      | 100 flights   | 0.18 s | 10.3 s                   | 24.2 s                  |
|                      | 1,000 flights | 1.8 s  | 103 s                    | 242 s                   |
| Two-stage high power | one flight    | 6.3 ms | 74 ms                    | 197 ms                  |
|                      | 100 flights   | 0.28 s | 10.1 s                   | 26.9 s                  |
|                      | 1,000 flights | 2.8 s  | 102 s                    | 271 s                   |

For one flight, Astra is 12 to 19 times faster than OpenRocket's WebAssembly build and 31 to 47 times faster than its JavaScript build. The WebAssembly build is itself 2.3 to 2.7 times faster than the JavaScript one.

The rows of 100 and 1,000 flights fly one design many times in a single batch, where Astra gains the most. The app does not fly batches yet: the optimizer and the drift sweep fly one simulation at a time, so expect the one-flight gap there.

## General

- **Theme**: Dark, Light, Follow system (light or dark as your device is set, changing when it does) or Daylight (high contrast), a light theme with black text and darker colors for reading a screen in sunlight at the field. Dark by default. The 3D views and the schematic follow the theme; a downloaded or printed schematic keeps its own print colors whatever the theme. The ☀ button in the header switches to Daylight in one tap, and a second tap goes back to the theme you had.
- **Save design info (statistics) in the file**: writes the design's derived figures (mass, CG, CP, stability) into a saved `.ork`, for other programs to read. Desktop OpenRocket skips them and drops them if it saves the file. Off by default.
- **Ask where to save each file**: opens the browser's own save dialog for every export, so you choose the name and the folder. On by default, and shown only in browsers that have that dialog (Chrome and Edge). Off, or in Firefox and Safari, files go straight to your downloads folder.
- **Clear unused decal images**: [decal images](./designing-a-rocket.md#decals) are kept in your browser apart from the designs that wear them, and stay when the last design using one is deleted. This finds the images no saved design, saved part or copied part uses, says how many and how much space they take, and removes them when you confirm. A `.ork` file you saved keeps its own copy. Close the app's other tabs first: an image only another tab's undo history uses would be lost, so the button refuses while it can see another tab open. The same cleanup also runs by itself, at most once a day, when the app is open in only one tab.

## Flyer {#flyer}

Who flies, for the [flight card](./views-and-analysis.md#flight-card): your **Name**, and each organization you fly under with your **Member number** and the **Highest certification** you hold there (None, or Level 1 to 3). **+ Add membership** adds one; pick **NAR**, **Tripoli** or **CAR** (Canada), or **Other** and type its name, for UKRA or a club of your own. ✕ removes one.

The card prints all of it, and warns when a flight needs a higher certification than the highest one saved here. It is kept in this browser only, like every other setting, and goes with a [backup](./faq.md).

## Reset

Two buttons sit at the bottom of the dialog: **Reset ‹tab›** puts back just the tab you are on (so **Reset Units** touches units and nothing else), and **Reset all** returns every setting on every tab to its default. Reset all asks first, since it cannot be undone. **Reset Launch** and **Reset Materials** also ask first, because those tabs hold what you entered.
