---
title: "Views & Analysis"
sidebar_position: 11
---

The center pane's toolbar switches between views, and each tab has its own set. The **Design** tab has **2D**, **3D** and **Aero**. The **Results** tab, which appears once a simulation has produced a result, has **Summary**, **Flight Plots**, **3D path**, **Ground track**, **Landing**, **Environment** and **Flight card**.

On a phone the design views live on the **Sketch** tab and the flight views on **Results**, which appears once a run has produced one. Each tab's toolbar offers only its own views. The toolbar turns with the drawing so it always sits along the long edge of the screen. See [Getting Started](./getting-started.md#the-layout).

## 2D schematic

A to-scale side view of the rocket with **CG** (▲) and **CP** (●) markers and the stability margin called out.

- **Calipers**: **↔ Length** and **↕ Diameter** in the toolbar are drag-to-measure tools. **Length** measures the distance between two vertical lines; **Diameter** measures across (diameters / spans). Lines **snap** to component edges. Zoomed in, each caliper's readout stays in view, and Diameter's grips move to the view's left edge once the nose is off screen.
- **Rulers**: a measurement frame around the drawing, with a **toggle per side** (top / bottom / left / right) next to the CG/CP and Info buttons. The rulers stay through a zoom or pan: their marks follow the drawing and get finer as you zoom in, so a zoomed-in part can still be read off them.
- **Grid**: draws lines at the ruler's marks behind the side view, and follows a zoom or pan. Image and SVG exports leave it out.
- **Zoom / pan**: **+**, **−** and **Fit** in the drawing's bottom-right corner, or scroll, to zoom. Once zoomed in, drag to pan; **Fit** brings the whole rocket back. The CG / CP markers, their labels and the calipers keep their size as you zoom. The aft view has the same zoom block.
- **Roll**: at the fitted view, a sideways drag on the drawing spins the rocket about its long axis, so you can see fin sets edge-on or broadside. The slider along the left edge does the same at any zoom.
- **Side / Aft**: switch between the side profile and an aft (head-on) view; **Reset** restores the default framing.

## Hiding parts (2D and 3D)

The eye button on a row of the component tree hides that part and everything inside it from the side view, the aft view and the 3D model, so you can get at what is behind it. The parts behind it stay where they are. **Show all** under the tree brings every part back.

Hiding changes only the picture: hidden parts still count in mass, CG, aerodynamics and every flight number, and the 3D flight path still draws them. Hiding is not saved with the design, and opening another design clears it.

## View toggles (2D and 3D)

Two toolbar buttons control what's overlaid on the **2D** and **3D** views:

- **CG / CP**: show or hide the **CG / CP / stability** markers and their callouts.
- **Info**: show or hide the quick-glance **length · mass · CG · CP · stability** card in the upper-left corner. It starts off, since the [Information strip](#reading-the-stats-strip) under the drawing shows the same figures; it is handy on a phone, where the strip is on the other tab.

## 3D model

An interactive 3D model of the rocket: orbit to inspect the geometry from any angle. Drag to turn it, scroll to zoom, and Shift-drag or Ctrl-drag (two fingers on a touch screen) to pan.

- **Right-drag** swings the light around the model, as in desktop OpenRocket: across moves it left and right as you see it, up and down raises and lowers it. The lighting turns with your view, so whichever side faces you is lit the same way as you orbit. While you drag, a small ball in the bottom right corner is lit the same way, its bright side pointing at the light; a light from behind the rocket leaves it dark with a lit rim. Lighting from low and to the side shows the joints and the fin edges; lighting along a glossy part shows its shine.
- **⟲ Reset** re-fits the current view and puts the light back.
- **Side** and **Aft** move the camera to the side profile or behind the rocket, where clusters and the fin count show as they sit.
- **Cutaway** opens the airframe along the centerline to show the internal parts.
- **Figure** and **Finished** are two of desktop OpenRocket's 3D view types. **Figure**, the one the view opens on, draws each part in its figure color with the airframe see-through, so the parts inside show. **Finished** draws each part in its [3D appearance](./designing-a-rocket.md#appearance), solid unless you lowered its opacity. The 3D flight path always shows the finished rocket.
- **⬇ SVG** saves the current view as a vector drawing with the design data, framed as **Fit rocket to frame** frames an image. Each visible face becomes a flat-shaded shape, so the drawing has no shine and no smooth shading, and **Cutaway** does not apply to it. A typical rocket is a file of about 1 MB.
- **📷 Image** saves the current view as PNG or JPG at a width you choose, with the design data. Turn the model to the angle you want first. **Fit rocket to frame**, on by default, moves the camera in so the rocket fills the image; your viewing angle is kept.

## Aerodynamics (Aero)

Drag and stability vs Mach number, for analyzing high-speed behavior:

- **Cd vs Mach**: total drag coefficient across the Mach range. A second **power-on** curve appears only when a stage declares a nozzle exit diameter (the stage's **Nozzle exit diameter**, a motor's own **Nozzle exit** from the motor picker, or on the MMRocket model a motor's published exit). It is the one figure in this panel that depends on the motor (everything else is geometry) so the toolbar names the motor it was computed for, which is whichever the active simulation has loaded.
- **Drag breakdown**: friction / pressure / base contributions, stacked. For the same split _per part_, see the **Per component** pane below.
- **CP vs Mach**: how the center of pressure moves with speed. The buttons in the card's corner choose how the axis reads: your **length unit**, **% body** (a percentage of the overall airframe length, which is how far along the rocket you are looking at), or **% length** (a percentage of the _aerodynamic_ length, which is the figure desktop OpenRocket quotes). The two percentages differ on any design carrying something outside the aerodynamic envelope (an overhanging rail button, a shock cord, a tail mass) so both are offered rather than one being chosen for you. A reading with no length to divide by is not offered at all.

A row of **flight conditions** sets what the whole sweep is flown at:

- **AoA**: angle of attack, in your angle unit. At 0 the rocket flies straight; raising it moves the CP.
- **Wind dir**: the wind's direction about the roll axis, in your angle unit. **Worst** sets it to the angle where this rocket's CP sits farthest forward, i.e. where it is _least_ stable: the safety question "is it stable in any orientation". For a symmetric three-fin rocket the CP does not depend on this angle at all and Worst reports 0; on a two-fin or otherwise asymmetric design it matters a great deal.
- **Roll rate**: in your roll-rate unit, revolutions per second by default (set on **Settings ▸ Units**). Roll _damping_ opposes an existing roll, so that column reads zero until you set one.
- **Altitude**: the altitude the whole sweep is flown at, in your altitude unit. The air there sets the Reynolds number and so the skin friction; 0 is sea level.

A **Charts / Per component** switch chooses what the panel shows: the three curves, or the tables below. The tables report at a single Mach: the hover crosshair on the **Charts** pane picks it, and so does a slider shown on both panes, which steps only to Mach numbers the sweep actually computed. The two share one value, so switching panes lands on whatever you were just looking at.

**Fill the window** and **Full screen**, in the toolbar beside its **⤢**, spread the view over the whole browser window or the whole screen. The pair then stands inside the view: press the button again, or Escape, to go back. The charts grow to share the height. The flight charts, the 3D path, the ground track, the landing view and the environment view have the same two buttons in the same place. A browser with no full screen for pages, as on an iPhone, shows only the first.

**Drag by component** tabulates each part's drag at that Mach, split into **pressure / base / friction**: the same figures desktop OpenRocket shows in _Component Analysis ▸ Drag characteristics_. Rows are ordered worst-first and sum to the whole rocket. Cells are **shaded in proportion to their value** so the parts that cost you drag stand out without reading every figure, with the scale shown beneath the table. Two styles are offered, switched from the buttons beside the legend (or from **Settings ▸ Colors**: it is one preference, so either place sets it and it is remembered): _By magnitude_ (the default) is one color that strengthens with the value, scaled against the largest figure in the table; _By heat_ is the desktop's green-to-red on its own fixed 0–1.5 Cd scale, with dark text on light cells, for anyone used to reading it there. _By heat_ shades this drag table only: its scale is an absolute Cd one, and CNα and the roll coefficients are not on it, so those tables stay unshaded under that choice (the desktop colors only its drag tab for the same reason).

A part that exists more than once (a fin set, most often) also gets a **Per instance** column reading `0.251 × 3`: one fin's drag and how many there are. The **Cd** column is always the total for all of them.

**Stability contribution** is the companion table, and the one that answers _why the CP is where it is_: each part's **CNα** (its share of the rocket's normal-force slope) and its own **CP**. The fin set usually carries the great majority of the CNα (that is what holds the CP aft) while the nose cone contributes a couple of units pulling it forward. The rocket's CP is the CNα-weighted mean of the rows. Parts that carry no normal force, such as a straight body tube, are left out rather than listed as zeros. Each row also carries the part's **mass** (one instance and all instances) and the CG of the set, so the two halves of a stability question sit side by side. The CP is given three ways: in your **length unit**, as **CP (% body)** over the overall airframe length, and as **CP (% length)** over the aerodynamic length, which are the same two percentages the CP vs Mach chart offers. Do not confuse either with the **%** column at the far right, which is the part's share of the rocket's CNα, not a position.

**Roll dynamics** lists every fin set with its **roll forcing** and **roll damping** coefficients. Both read zero on a rocket that is neither canted nor rolling: that is the correct value, not a missing table. Give a fin set a **cant angle** and the forcing coefficient comes up, which shows the cant at work. Damping opposes an existing roll, so it needs the **Roll rate** control above.

**Max Mach** sets how far the sweep runs: **M1** (the default: most hobby rockets never go supersonic, and a wider sweep squeezes the subsonic part of the curve into the left edge), or **M2 / M3 / M5** for one that does.

You can export these as **CSV** (see [Files & Exports](./files-and-exports.md)).

## Flight Plots (after a simulation) {#flight-after-a-simulation}

The **flight charts** come in two layouts, and the buttons beside the title switch between them: **Combined** puts every series in one plot, and **Stacked** gives each its own chart. The layout, and what each one shows, is remembered for every design.

### Combined: one plot, two axes {#combined-plot}

The combined plot works as desktop OpenRocket's does. It opens on **Vertical motion vs. time**, and the list above it holds desktop's other presets: angle of attack and orientation, drag coefficients against Mach, the flight side profile, the ground track, roll characteristics, the simulation time step, stability, and total motion. Change a series or its axis and the list reads **Custom**. One unsaved plot is kept: pick another and **Custom** stays in the list to go back to.

**Plot setup** opens a panel beside the plot, or under it on a narrow screen, and every change shows at once:

- **X axis**: time, or any variable the simulation recorded.
- **Y axes**: a row for each series, up to 15. Each has its variable, its unit, its color, its line style, and its axis: **Left**, **Right** or **Auto**. Auto uses desktop's own rule, which fills the height as well as it can, lines up the two zeros, and prefers one axis where one will do. **Add a series…** adds a row, **✕** removes one, and **↺** gives a line its automatic color back.
- **Flight events**: which ones to mark, and whether by upright **Lines** with their names on top or by **Symbols** on the curves. Against anything but time they are always symbols; hover over one for its name.

**Save plot as…**, at the top of the panel, keeps the plot under a name: its series, axes, colors, line styles and events. Save it in **This browser** to use it with every design, or in **This design** to have it travel in the `.ork`. Save it in both to have both. Each place is a group of its own in the list above the plot, in alphabetical order, with the presets in a third.

- **Save** updates the saved plot once you have changed it. Picking another plot first asks whether to discard the changes.
- **Rename** and **Delete** act on the saved plot on screen. After a delete the plot stays on screen as **Custom**.
- A plot saved in the design is an undo step, and saving one never makes a flight outdated. Desktop OpenRocket opens the file but has no saved plots: it drops them if it saves the file, so keep a copy in the browser if you work in both.
- A plot saved in the browser goes in the **[backup file](./syncing-your-work.md)**. On a design without one of its custom expressions, that row says the flight did not record it.
- Units are not part of a plot: each follows your own choice. Nor are **Show events** and **Show data points**.

**Show events** and **Show data points** turn those marks on and off. Move over the plot for a crosshair: the key under the plot reads every line at that moment, and a card reads the nearest one.

| To                  | Do this                                                                            |
| ------------------- | ---------------------------------------------------------------------------------- |
| Zoom into a box     | Drag across it. A flat drag zooms only the X axis, an upright one only the Y axes. |
| Zoom in and out     | Scroll, at the pointer; pinch on a touch screen; or **+** and **−**, at the middle |
| Move a zoomed plot  | Shift-drag, drag with the middle button, or drag with a finger                     |
| See all of it again | Double-click, or **⤢**                                                             |
| Save a picture      | **⬇ PNG**: the plot as it is zoomed, with its title and key                        |
| Make it bigger      | **Fill the window** or **Full screen**, in the toolbar above                       |

With several stages or aerodynamic models shown, each one's line for each series has its own color, and dashes once the colors run out. A color you pick applies to that series for every stage, and dashes tell the stages apart. Lines run from launch to landing, so stability, CP and the coefficients can jump about under a parachute, as they do on desktop: zoom in on the climb to read them.

### Stacked: a chart for each series {#stacked-charts}

A panel of charts over time: altitude, velocity, acceleration, Mach, thrust, drag, mass, stability, CP, CG and angle of attack, plus **dynamic pressure**, **q·α** (dynamic pressure times the angle of attack, which the side load on fins and couplers follows), **roll rate**, and **roll rate ÷ pitch frequency**. That last one divides the roll rate by the pitch natural frequency (`ωn`), both in rad/s, so it has no unit. A shaded band from 0.85 to 1.15 with a line at 1 marks where roll and pitch can couple ([roll–pitch resonance](./glossary.md)), and a line under the chart says when the roll rate crossed the pitch frequency during forward flight (to the first deployment, or without one to the highest point, a second climb after a first apogee included) and how long it stayed within ±15% of it. The chart is blank on the launch guide and wherever the engine leaves `ωn` blank (CP ahead of CG); after deployment it runs on to the landing, where the rocket hangs from its parachute and the ratio says nothing about coupling. In the simulation a rocket rolls when its fins are canted; without cant it hardly rolls, and the chart stays near zero. Flight events (burnout, apogee, deployment, landing) are marked, which answers _when_; the **[Flight events](./running-a-simulation.md#flight-events)** table in the [Summary](#summary) view reads the same events down a list, each with the state of the rocket at that instant. Toggle which measures show from the chip bar. **Add a series…** at the end of the bar adds a chart for anything else the simulation recorded, named as desktop OpenRocket names it: position east and north, lateral distance, latitude and longitude, pitch and yaw rates, the Reynolds number, the drag coefficients and their friction / pressure / base split, the moment coefficients, wind, the air's temperature, pressure and density, motor mass, the time step and more. An added chart gets a chip of its own, which closes it. **Custom Expressions…**, also in the list, opens the dialog to [define your own](./custom-expressions.md). **Y against X…** plots one series against another instead of against time: pick the Y and X axes and **Add chart**, for drag coefficient against Mach, north against east, or any other pair. Two distances (north against east) are drawn to one scale, so the curve keeps its shape over the ground. Hover for a synchronized crosshair and value readout across every chart, and zoom / pan the time axis (the +/− buttons, drag, or Ctrl / pinch-scroll). **The measures you pick are remembered**: open thrust and mass once and they are still open next time, in this design and any other. **Velocity vs altitude** plots the climb and the descent against altitude instead of time. It and every pair you add do not zoom with the time axis, and the crosshair's moment shows as a dot on the curve. The **⤢** in a chart's corner shows that chart alone at the full height of the pane, and **⤡** brings the others back. **Fill the window** and **Full screen** work here as on the combined plot, and the charts grow to share the height.

**Choosing which flight**: run one simulation and the pane's title is simply its name. Run several at once and the title becomes a **picker** listing exactly those: click it and choose the flight to read. One flight shows at a time, and the choice applies to every results view, so switching shows you the same flight whichever way you are looking at it.

This picker is separate from the Simulations tab's checkboxes, which choose what **Run** flies, not what you are reading.

**Staged rockets**: when a flight separated into more than one stage, a **stage selector** appears above the charts. Each selected stage draws as its own colored line (a spent booster's separate climb, descent, and landing) sharing each chart's scale, with the hover readout and event markers covering every shown stage. Past five lines, as with several stages under several aerodynamic models, the colors come round again in another shade with dashes, and the key above the charts shows each line's. Deselect a stage to focus on the rest.

## Summary (after a simulation) {#summary}

The result tiles from the side panel across the full width, then the **[Flight events](./running-a-simulation.md#flight-events)** table, with each event's velocity split into vertical and horizontal and its range from the pad. **Open full summary**, under the tiles in the side panel, comes here. **⬇ CSV** and **⬇ PDF** save it all; see **[Saving the summary](./running-a-simulation.md#saving-the-summary)**.

## Ground track (after a simulation)

The flight seen from **directly above**: where the rocket went over the ground, ignoring height. The 3D path shows _how it flew_; this view shows _where it came down, and how far from the pad_.

North is up, the pad is at the center, and both axes share one scale, so the picture reads like a map of the field you are standing on. **Range rings** carry the measurement, labeled in your distance unit, and each track ends in a ring at its landing point. Underneath, every track reports **how far** and **which bearing** it landed from the pad.

**Fill the window** and **Full screen**, in the toolbar, give the map the whole browser window or the whole screen. The pair then stands in the map's top right corner: press the button again, or Escape, to go back.

The [Landing](#where-it-landed) view draws a map like this one too. [Ground track or Landing?](#ground-track-or-landing) says which to use.

It draws the same traces the flight charts do, so a staged flight shows each stage's own descent: a spent booster usually lands well away from the sustainer.

After [Run all models](./running-a-simulation.md), each aerodynamic model has its own path, in the 3D path's boost, coast and descent colors: a dark edge for the simulation's own model and a white one for the other. The model buttons beside the view buttons show or hide each one, and a **Landing** card gives where each lands, with its coordinates, distance and bearing.

### The ground under the track

The track can be drawn over **aerial imagery of the field you flew from**, at the coordinates that simulation was flown at.

**None · Satellite · Street** in the corner chooses the layer. It starts on **None** the first time, and nothing is fetched until you ask for the ground: the rings and the numbers are the measurement and do not depend on the imagery. Which layer you pick is shared with the [launch-site map](./running-a-simulation.md#the-map), and turning the ground on or off carries between this view, the landing views and the 3D path. Your choice is kept in this browser, so a ground you left on is drawn, and fetched, the next time too.

The zoom follows the flight: a 200 m drift draws closer in than a 5 km one. The view never zooms closer than about **100 m across**, however short the flight: still air lands a rocket a few centimeters from the pad, so a landing on the pad reads as a dot on the pad.

Tiles are the same ones the launch-site map uses and are cached the same way, so a field you checked at home still draws with no signal. A place you have never viewed draws without them, as the plain plot, which is still a correct measurement: the range rings do not depend on the picture. The provider's credit sits in the corner whenever imagery is showing, as its terms require.

The imagery comes from **Esri**. It works without a key, and a note under the layer buttons suggests adding [your own free Esri key](./settings.md#esri-key) until you do.

To take the same thing outside the app, the [flight-path export](./files-and-exports.md) writes it as KML or GPX for Google Earth, and the flight CSV has **East** and **North** columns beside altitude.

### The drift region (a wind sweep) {#the-drift-region-a-wind-sweep}

:::warning Experimental

Each flight in a sweep goes through the same kernel as any other simulation, so the individual landings are as good as the app's flight results generally are. The **region drawn around them has not been checked against a real recovery**.

Read it as a planning aid: how big a field this needs, and roughly which direction to walk. It is not a range-safety clearance, and it is not a substitute for the [safety checks](./safety.md) or for looking at the actual field.

:::

The track above is where the rocket comes down under the **one** set of conditions you typed. The wind on launch day is not known that precisely, so **Drift**, at the top right, flies a **grid** of wind speeds and headings and keeps where each flight landed.

You set the grid: a wind speed **from** and **to**, how many **speeds** to step through, how many **headings**, and how wide a **spread** of headings to cover (all around the compass, or an arc centered on the wind you typed). The two step counts multiply, so the panel says how many flights that is before you run it. They fly over the same worker pool a batch of simulations uses, several at once, and the count goes down as they land; **Cancel** stops them. A canceled sweep draws nothing, since the flights that happened to finish would understate the region, and the panel says so. Only one thing flies at a time: while a sweep runs, the Run buttons, **Run outdated**, the motor guide, the optimizer, Benchtop and the forecast-hour landings are unavailable until it finishes or you cancel it, and while any of those is flying, **Run sweep** is unavailable in turn. The disabled button says what is flying. If you change the design or the simulation while it runs, the finished sweep is kept and marked as older than what is on screen.

The result draws three things on the plan view, in each stage's own color:

- The **shaded envelope**: the exact region of the conditions flown. Nothing in the sweep landed outside it, and this is the shape to walk out and look at.
- The **dashed ellipse**: the same landings as a center, two axes and a bearing, at two standard deviations. This is the familiar recovery ellipse, the version that fits on a flight card and compares between designs, motors and days. Over an all-around sweep it correctly sits _inside_ the ring of landings rather than around it.
- A **dot per flight**, and a cross at the mean landing. Where the dots crowd is where the rocket lands on most of the days the sweep covers.

The readout under the plot gains the **range band** for each stage (the nearest and farthest of its swept landings) beside the distance and bearing of the flight you were already reading.

Everything but the wind is held exactly as the simulation has it: the same design, motor, ignition, launcher, site and run settings, and one turbulence seed across the whole grid. So the spread comes from the wind alone, and the same sweep run twice draws the same region. The speed band is capped by the same [safety-code limit](./safety.md) the Run button enforces, so a sweep never draws ground the app will not fly to.

A sweep belongs to the flight it was built around, and only one is held at a time: pick a different flight and the region is not drawn. Edit the design, the motor or the launch conditions afterward and the region stays up with a note saying it is older than what is on screen: the landings still describe the rocket that flew them. **Clear** removes it. Nothing about a sweep is saved with the design.

## 3D path (after a simulation)

The flight **trajectory in 3D**: the rocket's path through space, including drift from wind.

**Fill the window** and **Full screen**, in the toolbar, give the view the whole browser window or the whole screen. They then move beside **⬇ Export** at the top: press the button again, or Escape, to go back. The replay carries on, and a video being recorded keeps the size it started with, with black bars where the new shape does not fill it.

The rocket flies it in the **attitude the engine recorded**, so it leans into the wind, shows its angle of attack and rolls as its fins drive it. Each **stage that separates** leaves the stack and flies its own path to the ground. Once a recovery device opens, the part under it swings to hang nose up, which is drawn rather than simulated: the engine stops turning the rocket there. An imported flight with no recorded attitude points along its path instead.

Every **motor** has its own flame, at its own nozzle and in its propellant's [exhaust style](./tools.md#exhaust-styles), longer or shorter as the recorded thrust rises and falls. Every **recovery device** opens at its own deployment and stays out until its stage lands. A parachute has the part's diameter, lines and color, and a streamer its strip; how they fill, lean and sway is drawn rather than simulated.

**Smoke** leaves each nozzle and drifts with the wind the flight recorded, with a puff at each ejection charge and each in-line stage separation. The **pad** has a rod of the launch's length, leaning the way the rocket did at launch. The **compass** at the top right turns with the camera; its arrow points the way the wind is blowing where the tracked part is, over the wind's speed. The **grid** has lines every meter, 10 m, 100 m and so on, the finer ones showing as you move closer.

The **ground plane can carry the same aerial imagery**, laid at the launch site's coordinates so the trajectory arcs over the real field rather than over an empty grid. The same **None · Satellite · Street** buttons sit at the top left, starting on **None** and sharing their choice with the ground track and the launch-site map. The imagery covers a little past the farthest the rocket got from the pad rather than the whole plane, so a three-hundred-meter flight does not fetch a kilometer of scenery on either side; the reference grid continues beyond its edge. As there, the imagery comes from **Esri**, and the note under the buttons goes away once you add [your own free Esri key](./settings.md#esri-key).

### Terrain {#terrain}

The engine flies every flight over level ground at the pad's height. **Terrain**, under the layer buttons, raises the ground to its real shape instead, and lands the drawn flight on it. It starts off, and nothing is fetched until you turn it on.

- **The ground**: the imagery is draped over the hills and valleys, with slopes facing away from the light shaded darker; with the layer on **None** the bare ground is drawn. Hills hide the path behind them. The ground covers the same area as the imagery.
- **Landing on higher ground**: the descent ends where it first meets the terrain. Everything drawn is the engine's flight, only shorter.
- **Landing on lower ground**: the engine stops at the pad's height, so the descent is carried on from there at its last descent rate and drift until it meets the ground. That stretch is an estimate, not engine output, and is drawn **dashed**.
- **The landing** ring, the landed rocket, the landing label, its caption and its mark on the timeline all move to where the drawn path ends.

A panel under the button gives each part's landing **on terrain**, as distance and bearing from the pad, beside the **simulation**'s own landing on level ground, and how much of the drop was estimated. The results cards, the ground track and the exports keep the simulation's numbers.

**1× · 2× · 5× · 10×** beside the button draws the ground that many times taller, so gentle slopes show. The drawn path lands on the ground as drawn, so it ends sooner over an exaggerated hill and later in an exaggerated valley; the panel's numbers always come from the real heights, and it says when the heights are exaggerated.

Heights come from the [Mapzen terrain tiles on AWS Open Data](https://registry.opendata.aws/terrain-tiles/), built from SRTM, USGS 3DEP, GMTED and other sources, about 30 m apart in the United States and about 90 m elsewhere. A flight needs only a few tiles; the requests carry the tiles' map coordinates, which name the launch area, and nothing else. Tiles are kept for the session but not for offline use, so terrain needs a connection. If they cannot be loaded, a note at the bottom right says why.

An **⬇ Export** button saves the flight path for mapping tools as **KML (Google Earth)**, **GPX track** or **Waypoint CSV**, with options for which waypoints and lines to include, and support for your own templates. See [Files & Exports](./files-and-exports.md#exporting-the-flight-path-kml--gpx--csv).

### Playing the flight back

The 3D path replays the flight rather than only drawing it. **▶** (**Play flight**) starts a T-minus countdown (5, 4, 3, 2, 1) and then launches; clicking again during the countdown cancels it, and during the flight pauses. Drag the **timeline** to scrub to any moment, and pick a **speed** from ⅒× to 16×. 1× is real time.

Beside the play button, **⟲** (**Reset to launch**) stops playback and returns to liftoff, and **⟳** (**Loop playback**) starts the flight again each time it ends. The marks over the timeline are the flight's events; **Jump to event** lists them and goes straight to one. The path still to be flown is drawn faintly.

Each of those events is also labeled on the path where it happened, once the flight reaches it: liftoff, burnout, separation, apogee, each recovery deployment and each landing, on the track of the part it happened to. Events at the same spot, such as a drogue opening at apogee, share one label. Each label sits a little out to the side of the path, on the outside of the flight, so it does not cover the line; it moves to stay there as you turn the camera. **Labels** (**Event labels**) turns the labels on and off; your choice is kept, and it is also under **[Settings ▸ Playback](./settings.md#playback)**.

When stages separate, a menu picks **which part to track**: the cameras and the altitude and velocity readouts go with it.

### Recording a video {#flight-video}

**⏺** (**Record video**) saves the replay as a video file. It goes back to liftoff, plays the flight through without the countdown, and saves the video when the replay ends. The button turns red while it records. Altitude, velocity and time are drawn into the top left, and the phase colors and the wind compass into the top right, the compass turning with the camera as it does on screen. Each event marked on the timeline (liftoff, burnout, separation, apogee, deployment, landing) pops up as a caption at the bottom as it happens, with the height for those off the ground, and a bar along the bottom edge shows the flight's progress with a tick at each event. A caption stays up for the same few seconds of video at any playback speed. Pausing, dragging the timeline, reset or **⏹** ends the recording early and saves what was recorded. Recording turns **Loop playback** off, since a looping flight never ends.

The video is what the 3D view shows at the size it is on screen, so a larger window gives a sharper video. The camera, speed and effects are yours to set before you start, and the camera can be moved while it records. Browsers that can write MP4 save MP4; others save WebM. The button is hidden in a browser that cannot record video.

The recording is saved as a **zip** holding the video and four marker files, all named alike, so a video editor can cue off the flight's events. Each event is timed where it fell in the video, so changing the speed or jumping to an event while recording keeps them right; events jumped over are left out.

| File              | What it is for               | How to use it                                                                                                                       |
| ----------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `.mp4` or `.webm` | The video                    |                                                                                                                                     |
| `.srt`            | Subtitles, one cue per event | Import it into any editor (Premiere, Resolve, Final Cut, Shotcut, CapCut); it lands on its own track at the events.                 |
| `.edl`            | DaVinci Resolve markers      | Put the video on a timeline starting at 01:00:00:00 (Resolve's default), then **Timeline ▸ Import ▸ Timeline Markers from EDL**.    |
| `.fcpxml`         | Final Cut Pro project        | **File ▸ Import ▸ XML** in Final Cut Pro or Resolve: the video on a timeline with a marker at each event. Keep it beside the video. |
| `.chapters.txt`   | YouTube chapters             | Paste it into the video's description. YouTube wants each chapter at least 10 seconds long, so events closer together share one.    |

Final Cut Pro cannot open WebM, and Resolve's support for it varies, so record in a browser that writes MP4 (Chrome, Edge or Safari) when the video is going to an editor.

The video has no sound: [voice callouts](#flight-voice) play through your speakers but are not recorded.

### Voice callouts {#flight-voice}

**🔇** (**Voice callouts**) reads the flight aloud as it plays: the countdown, then each event as the flight reaches it, in the same words as the video's captions, with units said in full (**Apogee, 275 meters**). It speaks in the app's language, in a voice installed on your device. It starts off, and your choice is kept; it is also under **[Settings ▸ Playback](./settings.md#playback)**. The button is hidden in a browser that cannot speak.

While it is on (**🔊**), a list beside it picks the **Voice**: the voices your device has for the app's language, with **Default voice** first. Which voices there are depends on the system and the browser; Windows, macOS and Android each add their own, and Chrome and Edge add online voices that need a connection. A voice chosen on another device, or for another language, falls back to one for the current language.

Jumping to an event or dragging the timeline past one does not read it out; only playing through it does. At high speeds, events close together queue up and are heard late.

### Effects {#flight-effects}

**✨** (**Effects**) turns on the parts of the view that are drawn for looks. The engine does not work them out, and they change no path, time or number. It starts on, and your choice is kept; it is also under **[Settings ▸ Playback](./settings.md#playback)**.

- A **recovery device opens the airframe** when it deploys, and the sections hang on the design's **shock cord**, at the length the design gives it, or the rocket's length where the design has none. The view works out which joint opens: the one at the front of the device's bay, or at the back where the front is walled off by a bulkhead, ring or inner tube. A coupler across a joint, or a shoulder in it, is what comes apart; tubes that only meet end to end are taken as glued unless nothing else opens. Where either end could open, a Shear pins object in the tube decides, as in **[Ejection charge](./tools.md#ejection-charge)**, and without any the front opens. With dual deployment the drogue parts the rocket in the middle and the main takes the nose off. Each copy of a strap-on or pod opens on its own. A device's **[Opens at](./designing-a-rocket.md#opens-at)** overrides all this.
- **Blast** spreads over the pad, an ejection charge **flashes** at the mouth of its bay, and the flame **lights** the tail and the ground.
- A **vapor cone** forms around Mach 1. Whether a real one does depends on the air.
- A stage the engine says is **tumbling** turns end over end. On the [MMRocket model](./settings.md#flight-model) a rocket that stays nose first is not said to tumble, and comes down pointing along its path.
- What lands **lies down** along the wind, each section on its own, under its spilled canopy, in a puff of **dust**. Strap-ons share one recorded path, so they are drawn apart from each other once their devices open.

With effects off, a recovery device hangs from the nose tip and goes away at landing, and everything stays in the attitude the engine left it in.

### Cameras

- **Overview** frames the whole flight, with the rocket drawn large enough to see. Drag to orbit, scroll to zoom.
- **Landscape** looks over the country for kilometers around the pad, and turns on the map and terrain to show it. See [below](#landscape).
- **Follow** keeps the camera on the rocket. Drag and scroll as in the overview.
- **Launch pad** watches from head height beside the pad, through a lens that narrows as the rocket climbs to keep it the size it was at launch. Scroll to zoom the lens.
- **Chase** rides behind the rocket along its direction of travel.
- **Onboard** looks back down the rocket's side, rolling with it.
- **Director** picks the camera for you and cuts between them: Launch pad for liftoff, Chase through the burn, then Follow through apogee and down. When the part it tracks lands within 150 m of the pad, the last 4 seconds of the descent are seen from the pad, and the landing itself up close. The cuts come from the flight's recorded events, so they fall at the same moments every time.

Every camera but the overview and the landscape draws the rocket at its **true size** against its path. When that leaves it too small to see, a ring marks where it is. Follow and Chase back off as a recovery device opens, to keep it in view. **⊙** (**Reset the camera**) returns the current camera to its opening framing. If your system asks for reduced motion, the camera cuts between views instead of moving.

### The landscape around the flight {#landscape}

Every camera can show the flight in its surroundings. With **Satellite**, **Street** or **Terrain** on, the ground reaches at least 6 km each way from the pad, sharpest near it. With **None** and no terrain it is a plain grid and nothing is fetched. The launch needs a latitude and longitude. Cameras stay above the hills, but a hill can still stand between the camera and the rocket, as it would at the field.

The **Landscape** camera looks over all of it from the south. Picking it turns on **Satellite** (unless you already chose a layer) and **Terrain**, and either can be turned off again. Drag to orbit, scroll to zoom. Pins mark the pad and each landing, the same size from any distance.

These switches work in every camera:

- **Wind arrows**, off until you turn them on, show the wind in the launch conditions: near the ground in one color, and at three heights up to apogee in the other, longer where it blows harder. Each height has one wind everywhere. Hills do not bend it, so the arrows are not a wind map of the valley. Your choice is kept, and it is also under **[Settings ▸ Playback](./settings.md#playback)**.
- **Landings by hour**, once you have pressed **Fly the hours around this forecast** on the **[Landing](#where-it-landed)** view, stands a flag with the time where each hour lands, with the dashed outline around them.
- **Landing zone and hazards** lays the 50%, 70% and 90% zones in pink, strongest in the middle, with the flown landings as white dots and the hazard colors on the ground around them. Press **Predict the landing zone** on the **[Landing](#where-it-landed)** view first. The list gives each color its name and says **no data** where a hazard could not be fetched, so ground with no color on it is not mistaken for clear ground. Hazards are fetched for a square of at most 10 km around the landings, and ground outside it was not checked. It starts on, your choice is kept, and it is under **[Settings ▸ Playback](./settings.md#playback)** too.

The map is often 100 to 200 Esri imagery tiles, and terrain a dozen or two more. Changing cameras fetches nothing again.

On a phone, or where the view is narrow, the panels start folded so the flight shows. **Layers** opens the map layers, terrain, wind arrows, landing zone and path colors, and **⋯** in the playback bar opens the rest of its controls. Tap either again to fold it.

The speed a run starts at comes from **[Settings ▸ Playback](./settings.md#playback)**.

## Landing (after a simulation) {#where-it-landed}

Where each stage came down: its latitude and longitude, and its distance and bearing from the pad. The launch needs a latitude and longitude.

**Flights**, above both buttons, is how many flights each one runs, from 1 to 300. It starts at 124 and your choice is kept in this browser. The hours share them out over the five hours, and the zone over the ensemble winds it flies. Where they do not divide evenly, each hour or wind gets the next whole number, so 124 flights over five hours is 25 an hour, 125 in all. More flights take longer, and they are all flown on this device.

When the launch conditions came from an [Open-Meteo forecast](./running-a-simulation.md#weather), **Fly the hours around this forecast** flies this design again under the forecast for each hour from two before to two after. Each hour gets its share of **Flights**, each flight with different turbulence, and its landing is the middle of those flights. Every hour uses the same random seeds, so only the weather differs between the hours. They use the forecast as it stands now, which may have changed since it was applied. The map then shows the flight's path from above and where each hour's flight landed, labeled with its time, in white with the flown hour in blue. The dashed outline around them is two standard deviations: it shows how the landing moves from hour to hour, not how likely a place is. A table lists each hour's landing.

An hour whose wind or launch angle is over the safety limit is not flown, the same as a run, and its row says which. When the simulation's result is outdated, the button is disabled until you run the simulation again, so the hours are flown for the rocket and site as they are now. It is also disabled with no network connection.

**Predict the landing zone** asks first, because its data comes from [AltimeterCloud](https://www.altimetercloud.com/), a free service with limited use: about 3 predictions in 5 minutes, or 10 with [your own free key](./settings.md#altimetercloud-key). It flies this design, the way up included, under each wind of NOAA's ensemble forecast: 31 runs of the weather model, each an equally likely version of the day. Each wind gets its share of **Flights**, each flight with different turbulence: at the starting 124, that is 4 under each wind. **Cancel** stops them. The same map then draws lines that hold 50%, 70% and 90% of the landings, with a dot for each flight, and **90% land within** gives the distance from the middle of the landings. With more than one stage, choose whose landings to show.

The two answer different questions. The hours show what flying earlier or later does under one forecast; the zone shows how sure the forecast is at the hour you chose. With both on the map, **Landing zone** and **Landings by hour** under it turn each on or off, so you can see both or either one, and your choice is kept.

On a wide screen the controls are on the left, the map in the middle and the hours and hazards on the right. With less room the hours and hazards go under the controls, and on a small screen everything is in one column that scrolls.

**Fill the window** and **Full screen**, in the toolbar, give the view the whole browser window or the whole screen, with the map in 2D or 3D growing to fit. The pair then stands beside the **Landing** title: press the button again, or Escape, to go back.

**2D** and **3D**, in the corner of the map, choose how to see it. **3D** opens the [3D path](#landscape) here on its **Landscape** camera, with the zones, a flag for each hour's landing and the hazard colors on the terrain, and everything else the 3D path offers: the other cameras, the replay, **Wind arrows**. It turns on **Satellite** (unless you already chose a layer) and **Terrain**, as picking that camera does. Your choice is kept, along with the map layer and terrain.

**Under the landings** gives the share of landings on water, roads, railways, power lines, trees, wind turbines and steep ground, as the [landing estimator](./tools.md#landing-estimator) does, and with the same limits: it is not a safety check.

- Only the wind and its turbulence vary. The rocket, its motor and its recovery are the same in every flight, so a real spread is wider.
- The flights land on flat ground at the pad's height.
- The wind is the ensemble's at the nearest of its 3-hour times, which the result names. The temperature and pressure are the simulation's own.
- Winds over the safety limits are not flown, and the result says how many.
- The ensemble covers Europe, North America, Australia and New Zealand, from a few months back to about ten days ahead.

Without a forecast, the view says how to get one. For a rocket not designed here, the [landing estimator](./tools.md#landing-estimator) on the Tools tab gives an estimate from typed descent rates.

### Ground track or Landing? {#ground-track-or-landing}

Both show the flight from above, at the same size, with the pad, the path and where it came down. They differ in where the wind comes from.

|                | [Ground track](#ground-track-after-a-simulation)                       | Landing                                                                        |
| -------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Use it to**  | see the path, and how big a field the rocket needs in winds you choose | see where it may land on launch day                                            |
| **Wind**       | a range of speeds and headings you set (**Drift**)                     | the forecast: the hours around yours, and NOAA's ensemble for the landing zone |
| **Needs**      | a flight; a latitude and longitude only for the imagery                | a latitude and longitude, and weather from a forecast for the map              |
| **Connection** | none, except for new imagery                                           | needed to fly the hours or predict the zone                                    |
| **Stages**     | all at once                                                            | one at a time                                                                  |
| **Only here**  | the drift region                                                       | landing coordinates, landings by hour, the landing zone, hazards, **3D**       |

## Environment (after a simulation) {#environment-after-a-simulation}

The air the flight actually flew through, as the engine recorded it at every step. The launch panel shows what you entered; this shows what that became, including the standard atmosphere when temperature and pressure are left blank, a wind profile measured above ground turned into real heights, and a [forecast](./running-a-simulation.md#weather) when one is applied.

The row along the top gives the site's latitude, longitude and elevation, the date and time when the conditions came from a forecast, and the air when the motor lit: temperature, pressure, density, speed of sound, wind speed and wind direction. Still air has no direction, so it shows a dash. When the conditions came from [Open-Meteo](./running-a-simulation.md#weather), Open-Meteo's CC BY 4.0 credit follows, with a note if a value has been edited or the site moved since it was applied.

Four charts plot **wind speed**, **wind direction**, **air temperature** and **air pressure** against altitude above the pad, from the ground to apogee. The way up is the bright line. The way down is the faint one under it: a rocket under a parachute passes the same heights for a minute or more while the gusts keep changing, so its wind is a dense scatter rather than a curve. Temperature and pressure are the same on both passes, so there the two lines lie on top of each other. A wind direction line breaks where it crosses north instead of sweeping across the chart.

**Fill the window** and **Full screen**, in the toolbar, give the view the whole browser window or the whole screen, with the four charts growing to share it. The pair then stands in the top right corner: press the button again, or Escape, to go back.

The charts cover only the altitudes the flight reached. Values use your units, and density is shown to four significant figures so that it reads sensibly in g/cm³ as well as kg/m³.

## Flight card (after a simulation) {#flight-card}

A card for the range table, filled in from the flight being shown and the configuration it flies:

- **Flyer**: your name and each membership, with its number and the highest certification you hold there, from [Settings ▸ Flyer](./settings.md#flyer). Whatever is not saved there is a line to write on, and so are the **Date**, and at the bottom the **Pad** and the **RSO**.
- **Rocket**: length, diameter, liftoff mass, CG, CP and stability, and the **certification needed**. That comes from the total impulse of every motor on the pad, as NAR and Tripoli both rate a cluster or a staged rocket: none up to G, Level 1 for H and I, Level 2 for J to L, Level 3 above. When the highest certification saved under Settings ▸ Flyer is below it, the card says so.
- **Motors**: each with its stage, mount, full name, count, class and delay, or **Plugged**.
- **Predicted flight**: apogee, time to apogee, top speed and Mach, the speed off the rail with the rail's length and angle, the wind, the best delay, and the deployment and landing speeds.
- **Recovery**: each device, its role, and when it opens on this flight, the configuration's own setting where it has one; then the saved [recovery charges](./designing-a-rocket.md#saving-charges).

The mass, CG and stability are the live build's, which weighs the configuration being edited. A simulation flying another one leaves them out and says so; make it the active simulation to fill them in.

**Print**, or Ctrl+P while the card is open, prints the card alone, black on white, onto as many sheets as it needs. It ends with the same **Before you fly** notes as the Results tab: what to check on the rocket you built, what the model never had, your safety code, and who is responsible.

## Reading the Information strip {#reading-the-stats-strip}

The **Information** strip under the drawing summarizes the current design as a grid of tiles (collapse it with the chevron on its header):

- **Length**, **Max diameter**, **Fineness** (length / diameter).
- **Mass** and **CG**, each shown **empty / loaded** (dry, and with the motor) in one tile.
- **CP** (center of pressure).
- **Mass (Recovery)**: the descent mass (loaded mass minus the propellant that burns off; on a rocket with more than one stage, the sustainer's alone, without the boosters it drops). Before a motor is loaded the tile shows a dash and _load a motor_; this is the mass the parachute actually brings down. The tile reads **Mass (Recovery, est.)** while that figure is the app's own estimate from the design, and drops the marker once a simulation has deployed a recovery device and the engine's own mass has replaced it.
- **Stability**: in **calibers** (on the pad) and as **% of length**.
- **Drag coeff.**: the coast (power-off) drag coefficient at Mach 0.3.
- **Normal-force slope**: CNα (per radian), the Barrowman normal-force-coefficient slope at Mach 0.3.
- **Pitch inertia (loaded)** and **Roll inertia (loaded)**, the moments of inertia in kg·m².

The stability tile is colored by band: 1 to 6 calibers is stable; 0.8 to 1 is marginal and over 6 is over-stable, both in the warning color; under 0.8 is unstable, in the danger color. The margin at rail exit on the Simulations tab reads the same bands. Those are the bands to start with; [Settings](./settings.md#safety-warnings) moves each edge. Many flyers aim for 1 to 2 calibers.
