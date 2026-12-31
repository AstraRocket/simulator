---
title: "Designing a Rocket"
sidebar_position: 8
---

The **Components** panel (left on desktop) holds your rocket's component tree. As you add and edit parts, the 2D view and the **stability stats** (bottom strip) update live, so you always see the effect of a change on CG, CP, and stability.

## Design notes

The collapsible **Design notes** section above the tree holds the designer, kit name, kit manufacturer, kit part number, design type, comments and revision history, plus a log of dated revisions: pick a date, write a note and press **Add revision**. Each change is one undo step.

A `.ork` saved here keeps all of it. The kit manufacturer, kit part number and dated revisions are this app's own, so desktop OpenRocket drops them if it saves the file. A `.rkt` keeps neither those three nor the kit name.

## The component tree

A rocket is a tree of components, nose-to-tail, grouped into stages. Select any part (in the tree **or** by clicking it in the 2D view) to edit its properties.

To add a part, select the part it goes in and pick it from the **＋ Add** list in the row above the tree. The list is grouped as Body, Fins, Inner, Recovery, Other and Assembly, and offers only the parts the selected one can hold.

Branches with children **fold** at their **▾ / ▸** chevrons (or fold/unfold everything from the header), and you can **collapse the whole component list** (its header keeps the selected part in view) to give the property editor more room on a tall design. Deleting a part (the **Delete** button in its properties, **Delete** in the tree's right-click menu, or the **Delete** key on a focused row) asks you to confirm first.

### Ignoring a part {#ignoring-a-part}

**Ignore this part**, at the top of any part's properties except a stage's, leaves that part and everything inside it out of the engine: the Information strip, the Aero view, simulations and the optimizer all work as if it were not there. The part stays in the design. The tree strikes it through with an **ignored** tag and dims its contents, and unchecking the box brings it back. A motor in an ignored mount is not flown, and the motor guide does not offer that mount. The flutter warnings skip an ignored fin set, and the design report's parts list leaves an ignored part out. Ignoring or restoring a part marks the simulations it changes **Outdated**.

The `.ork` keeps the flag in a tag of its own, which desktop OpenRocket skips, so desktop flies the part.

### Cut, copy, paste and duplicate

Right-click a part in the tree for **Cut**, **Copy**, **Paste**, **Duplicate** and **Delete**, each acting on that part with everything inside it. The right-click selects the part first. From the keyboard, the menu key or **Shift+F10** opens the menu on the focused row, and on a touch screen a long press on a row opens it. Each item shows its shortcut, and an item that is off says why when you hover it. With a row focused, **Ctrl+X**, **Ctrl+C**, **Ctrl+V** and **Ctrl+D** act on that row and select it (**⌘** on a Mac). They work as desktop OpenRocket's Edit menu does:

- **Paste** puts the copy inside the selected part when it can hold it, as its last child, and otherwise right after the selected part. When neither works, Paste is off and its tooltip says why: fins, for example, cannot go in a nose cone or beside one. A stage pastes after the selected stage.
- **Duplicate** puts the copy at the end of the part's parent.
- **Cut** removes the part and keeps it to paste. It does not ask first, since Undo brings it back. The exception is your only motor mount, which asks for confirmation. The last stage cannot be cut.
- The copy keeps the original's name. A stage has at most one drogue, so a pasted parachute or streamer that would make a second one comes in as a plain recovery device.

What was cut or copied stays available while you switch designs, and in every other tab of the app open in the same browser, so a part can move from one design to another. Its decals and materials come with it. A motor in a copied mount does not, since the other design's configurations do not know the part. Each paste or duplicate is one undo step.

### Moving parts by dragging {#moving-parts}

Drag a part in the tree to move it, with everything inside it. Where you drop it on a row decides where it goes: the top of the row puts it before that part, the bottom after it, and the middle inside it. A line or a ring marks the spot. If the part cannot go where you point, the nearest place it can go is used instead, and if there is none the drop is refused. A part cannot go inside itself, and the same rules as Paste decide what can hold what. Stages drag too, to reorder them.

The part keeps its identity, so its motor assignments and settings move with it, and it is selected where it lands. Dropping into a folded branch unfolds it. A parachute or streamer moved into a stage that already has a drogue (or a picked main) comes in as a plain recovery device. Each move is one undo step. Dragging needs a mouse; on a touch screen, use Cut and Paste.

The tree is fully keyboard-navigable: **Tab** into it, then **↑ / ↓** (and **Home / End**) move between parts, **← / →** collapse or expand a branch, and **Enter / Space** selects. A long tree is a single tab stop, not one per part.

Supported components include:

- **Body**: nose cone, body tube, transition (shoulder/boattail).
- **Fins**: trapezoidal, elliptical, freeform, and tube fins.
- **Inner**: inner tube (motor mount), tube coupler, centering ring, bulkhead, engine block.
- **Recovery**: parachute, streamer, shock cord.
- **Other**: launch lug, rail button, mass component.
- **Assembly**: pod, booster.

Each part exposes the dimensions and options the engine needs (lengths, diameters, thickness, fin geometry, etc.). Editing is debounced: the model rebuilds and the stats refresh as you type/drag.

### Dual deployment

A stage's editor has a **Recovery deployment type**: **Single deployment** or **Dual deployment**. Choose **Dual deployment** and pick the parachute or streamer that opens at apogee as the **Drogue device**, and the stage is treated as dual deployment: a small drogue first to bring the rocket down under control, then the main lower down. A stage has at most one drogue.

It is not only a label. The simulation judges a deployment differently depending on it, and warns on the main coming out too fast or too slow, and on a drogue too slow at apogee to inflate, against the thresholds in **[Settings ▸ Simulation ▸ Safety warnings](./settings.md#safety-warnings)**. With **Single deployment** the whole stage is judged against the one threshold instead.

With **Dual deployment**, the **Main device** picks which of the stage's other parachutes and streamers is the main. It starts on the first one that is not the drogue. It decides which bay carries the main charges on [Configurations ▸ Bays](./flight-configurations.md#bays): only the drogue and the main get a bay, so a further device in the stage, such as a nose cone streamer, has no charges of its own. The simulation does not use it; the flight is the same whichever device is picked. Desktop OpenRocket has no such setting, so the `.ork` keeps it in an element of the app's own, which desktop reads past. With **Single deployment** the picker reads **Every device**: each device in the stage is a main.

### Opens at {#opens-at}

A parachute's or streamer's **Opens at** says which end of its bay comes apart in the [3D flight path](./views-and-analysis.md#flight-effects): **Automatic**, the **front**, the **back**, or **nothing**. Automatic works it out from the parts around the device. It changes how the flight is drawn and nothing else, so no result goes out of date. OpenRocket has no such setting, so the `.ork` keeps it in an element of the app's own, which desktop reads past.

### Mass component types

A mass component's **Type** says what it is, and each type has its own symbol, the same in the component tree and in the 2D side view:

| Type              | Symbol          |
| ----------------- | --------------- |
| Altimeter         | A dial          |
| Battery           | A battery cell  |
| Deployment charge | A burst         |
| Flight computer   | A chip          |
| Mass component    | A canister      |
| Payload           | A crate         |
| Recovery hardware | Two chain links |
| Shear pins        | A pin           |
| Tracker           | A map pin       |

The side view shows the symbol once the part is large enough on screen, and draws shear pins as the pins themselves, around the tube.

### What goes inside a mass component

A mass component is not only a lump of ballast: it can hold inner structure of its own, so an altimeter bay or a payload sled can be modeled as the sled plus the rings, bulkheads, hardware and recovery gear nested inside it. Add parts to it the same way as to a body tube.

## How dimensions are stated

**Every round dimension is a diameter.** That is how tubes are sold, how the parts catalog lists them, how the component tree labels them and how OpenRocket states them. `.ork` files store radii internally, but that is a detail of the file format; the number you type is always a diameter.

**A tube also states its bore.** Body tubes, inner tubes, couplers, engine blocks, tube fins and launch lugs show an **inner diameter** between the outer diameter and the wall thickness. It is not an independent number: a tube has an outside diameter and a wall, and the bore is what remains. Typing a bore therefore changes the **wall**, and leaves the outer diameter alone, because the outside of a tube is usually decided by what it has to slide into. A bore wider than the tube itself is clamped to a wall of zero rather than a negative one. A wall or bore that would leave an inner diameter under 0.2 mm is refused, and the field keeps its old value and says why; a body tube meant to be solid is marked **Filled** instead.

That makes fit checks direct. Does the motor go in? Compare the motor's diameter to the mount's inner diameter. Does the coupler fit the tube? Its outer diameter against the tube's inner diameter. Will the rod clear the lug? The lug's inner diameter.

**A shoulder can follow the tube it plugs into.** Beside each shoulder diameter, on a nose cone and on both ends of a transition, is a switch. With it on, the diameter is the bore of the neighboring part (the one below a nose cone, above and below a transition), and it stays that way: change the tube's wall and the shoulder follows immediately. The box is read-only while the switch is on, and turning the switch off keeps the current value.

Only the diameter follows. You set the shoulder length yourself, so a part with the switch on and no shoulder length still has no shoulder.

The switch is on for parts you add here, and off for everything read from a file, because in a file an absent shoulder means the part has none. Imported parts never gain a shoulder. `.ork` has no way to record the switch, so a file written here carries the resolved number and a round trip through desktop OpenRocket freezes it at that value.

**A shoulder has a wall, and can be capped.** Each one carries its own thickness, and a **Shoulder capped** switch that closes its far end with a disc of the part's own material. The disc is as thick as the shoulder's wall, which turns a nose cone into a closed bay you can put nose weight or an altimeter behind. Both count toward mass, CG and the moments of inertia. A transition has a set per side, fore and aft, and they are independent.

Leave a shoulder's thickness blank and OpenRocket fills it from the part's own wall the moment the shoulder gets a length, so a blank value is not the same as zero.

## Required dimensions

A few values are ones the engine cannot fly at zero, so those fields are marked, and a design with one at zero cannot be flown. Every other dimension can be zero. A nose cone, body tube or transition with no length, diameter or wall is built and flown, as desktop OpenRocket flies it: the pods example carries its stabilizer on a body tube with all three at zero.

A required field carries a small red **\*** after its label, always, whether or not it is filled. This shows what a part needs _before_ you have left anything blank.

If a required value is **zero**, the label is also boxed in red and the input gets a red outline. The tooltip says why.

**You cannot leave one empty by accident.** Clearing the box shows it empty while you type, but nothing is written: tab away and the previous value is still there. (Focus is never trapped; you can always leave the field.) Typing an explicit **0** _is_ stored, because it is deliberate, and it is flagged and refused rather than flown. Clearing a box that is not required writes zero.

### Which dimensions are required

| Component                                    | Required                               |
| -------------------------------------------- | -------------------------------------- |
| Trapezoidal / elliptical / free-form fin set | Fin count                              |
| Tube fin set                                 | Tube count, Length                     |
| Centering ring, bulkhead, launch lug         | Instance count                         |
| Rail button                                  | Outer diameter, Height, Instance count |
| Pod set / parallel stage                     | Instance count                         |

**Diameters that fill their parent are left blank.** A coupler, engine block, centering ring or bulkhead takes its outer diameter from whatever it sits in, and a centering ring takes its inner diameter from the motor mount running through it, so leaving those empty is valid. It is what `.ork` files call _auto_, and the value follows along when you resize the tube. In the editor it is the small checkbox beside the field, and a new coupler, engine block, centering ring or bulkhead arrives with it checked, so the part fits the airframe you added it to without any changes. Clear it, or pick a part from the catalog, and the number you give is used instead. A centering ring with no motor tube running through it has an inner diameter of zero, which is a solid disc, as in desktop OpenRocket.

**Airframe diameters can be automatic too.** A new body tube and both ends of a new transition arrive with **Auto** checked, and a nose cone's base has the same checkbox. An automatic diameter follows the part next to it along the airframe, through other automatic tubes and across stages, so a tube added between two others matches them. With nothing to follow, it is 50 mm, as in desktop OpenRocket. A tube fin set's tube diameter can also be **Auto**, which sizes the tubes to touch each other around the body.

Many dimensions are zero as a matter of course. A **tip chord** of 0 is a delta fin; **sweep** or **cant** of 0 is a straight one; a **shoulder** or **fin tab** of 0 is simply absent; **motor overhang** 0 is flush; a centering ring's **inner diameter** of 0 is a solid disc; a mass component's **length** of 0 is a point mass; and every **delay** starts at 0, and a launch lug's or rail button's **angle offset** at 180° (the far side of the tube), as on the desktop. A stage has no required fields at all: its settings are triggers and delays.

## Fin fillets {#fin-fillets}

A fin set's **Fillet** section takes the radius of the glue bead along the fin root and the material the bead is made of. Both count: the fillet's volume is added to every fin's mass and its centroid pulls the CG aft, the same way desktop OpenRocket computes it.

The material matters because a fillet is rarely the fin's own. A 6 mm bead on three fins around a 26 mm tube is about 1.1 g in cardboard and 2.0 g in epoxy, and the CG moves a couple of millimeters with it. A fillet you add here starts as **Epoxy - West System Six10**, a thickened epoxy (1180 kg/m³), since fillets are usually epoxy; desktop OpenRocket starts one as cardboard. Pick any other bulk material from the list, the [adhesives](#adhesives) included, or add your own with the material picker. A fillet from a `.ork` that names no material is weighed as cardboard (680 kg/m³), which is how desktop OpenRocket reads such a file.

**Tube fins have no fillet.** A tube fin set is a tube, not a fin, so the kernel has no fillet to give it and the section does not appear.

**A fillet's material list holds every bulk material**, adhesives included. A structural part's list leaves the adhesives out. A material a part already uses stays in its list either way.

## Fin tabs {#fin-tabs}

A fin set's **Fin tab** is the part of the fin that passes through the body wall. Type its height, length and offset, or press **Calculate automatically**, which works out the height and length from the inner tubes and centering rings inside the body the fin is on, as desktop OpenRocket's button does. It is one undo step, and it sets the size once: press it again after moving a ring or changing the motor tube.

## Fairings and protuberances {#shrouds-and-protuberances}

On the [Astra engine](./settings.md#engine), **＋ Add ▸ Other** on a body part also offers mmrocket-sim's two surface parts. Both are saved in the `.ork` as mmrocket-sim saves them, so a design moves between the two apps; desktop OpenRocket drops them when it opens the file.

- **Fairing** (a camera shroud): a **length**, **width** and **height**, a **front shape** and **back shape** (streamlined, half-round or square), its **mass** and its **clocking** around the body. It flies as mmrocket-sim flies it: its drag comes from its frontal area (the box plus the crescent under it) and Hoerner's coefficient for its two ends, and follows the airframe's own drag across Mach; its lift is that of a slender strake of its outline, which moves the CP only when the shroud is turned off the wind's plane. On OpenRocket a fairing flies as its mass alone, as before.
- **Protuberance** (a raceway, a launch shoe, a camera bump): a **drag type**, a **width**, **height** and **length**, a **count** of identical bumps, a **plate angle** for a plate, an optional **frontal Cd**, its **mass** and its **clocking**. A streamlined bump has the airframe's own drag per unit of frontal area, without or with its base drag ("blunt base"); a plate has 1.17·sin²(angle); a frontal Cd you enter replaces the type's. It adds drag and mass only, no lift. OpenRocket does not fly a protuberance.

## Custom roughness {#custom-roughness}

A part's **Finish** sets how rough its surface is, which changes its skin-friction drag. On the [Astra engine](./settings.md#engine) the list ends with **Custom roughness**: type the surface's equivalent sand roughness in micrometers, from 0 to 500. Astra flies it on both aerodynamic models. Picking a finish again removes it.

The finish nearest to what you type is kept beside it. The OpenRocket engine flies that finish and does not offer the custom value; a part that has one says so. The `.ork` carries both, so the app reads back the exact roughness and desktop OpenRocket opens the part with the finish. RockSim and RASAero files get the finish, and the export says so.

## RASAero fin sections {#rasaero-fin-sections}

A fin set's **RASAero fin section** group picks one of RASAero's fin cross-sections: **Hexagonal**, **NACA**, **Double wedge**, **Biconvex**, **Hexagonal, blunt base** or **Single wedge**, with the **leading-edge** and **trailing-edge chamfers** that shape the hexagonal and wedge sections and an optional **leading-edge radius**. A chamfer of 0 uses the default proportions. They come from mmrocket-sim's RASAero extensions and are saved in the `.ork`.

A section changes only the fins' drag, and only with **MMRocket** picked as the aerodynamic model in **[Settings ▸ Simulation ▸ Flight model](./settings.md#flight-model)** or in a simulation's options. On OpenRocket's model, the **Cross-section** above decides, as in desktop OpenRocket, and the group is hidden; it shows on the Astra engine once the settings or any simulation picks the MMRocket model. A section already set keeps its value while hidden. **None** removes the section.

## Freeform fins {#freeform-fins}

A **freeform** fin set is shaped point by point instead of from a trapezoid's dimensions. Select one and the property panel shows a **Fin outline** editor.

- **Drag an amber point** to move it.
- **Tap a blue midpoint** on an edge to insert a point there.
- **Select a point** to delete it, or to type its exact coordinates. The first and last points, the two ends of the root, cannot be deleted.

The axes are the fin's own: **X runs along the body**, from the front of the root to the back, and **Y is height above the body surface**. The root edge closes the outline along Y = 0, so you shape the leading edge, the tip and the trailing edge, not the root.

Below the outline:

- **Scale fin** takes a factor, and **Apply** scales the outline, the wall, the tab and the fillet together.
- **Import from image** traces the outline from a picture. Use a solid dark shape on a light background, touching the bottom edge, which becomes the root. One pixel is one millimeter, so scale the fin afterward.
- **Export CSV** downloads the points.

A trapezoidal or elliptical fin set has a **Convert to freeform** button, which rebuilds it as a freeform outline with the same shape.

The outline drives the simulation, not just the drawing: mass, CG and the aerodynamics all follow it, and [scaling the whole rocket](#scaling-the-whole-rocket) moves the points with everything else. It round-trips through `.ork` and RockSim files.

## Fin flutter {#fin-flutter}

A trapezoidal, elliptical or freeform fin set has a **Fin flutter…** button. It opens the [Fin flutter tool's](./tools.md#fin-flutter) estimate for this fin set, with the fin, the launch site and the flight taken from the design and its active simulation.

- **The fin.** The root chord, height and thickness are the fin set's own. An elliptical or freeform fin is estimated as the trapezoid with the same root chord, height and area, and the dialog gives that trapezoid's tip chord.
- **The fin stock.** A design's material has a density and nothing else, so the stiffness comes from its name: **Fiberglass**, **Plywood (birch)**, **Balsa**, **PLA - 100% infill**, **PETG - 100% infill** and **Aluminum** fill in a typical shear modulus. Any other material leaves it for you to type, or to pick the closest stock. Your choice is kept for each fin set until the page is reloaded; it is not saved in the `.ork`, which has no place for it.
- **The flight.** The flutter speed at the pad is shown at once. Once the active simulation has run, and the run is up to date, the dialog reads the margin at every point of the flight and reports the closest one: the time, airspeed and altitude, and the fins' flutter speed there. It is not always the top speed: the air thins on the way up, which raises the flutter speed, so a slower point lower down can be closer.
- **The air.** Each point is read in the air the simulation flew through: the pressure and speed of sound the engine recorded there, whether the run used the standard atmosphere, the site's own temperature and pressure, or a forecast. The speed is the airspeed, from the recorded Mach number, so a headwind counts against the fins. Before there is a run, the speed at the pad uses the standard atmosphere at the site's elevation.

The margin is graded as in the tool: below 1 the flight is past the flutter speed, below 1.25 it is too close to call, and from 1.25 it is clear. A booster's fins are read against the stack's flight, which they fly until separation. An ignored fin set, or one on a stage the active simulation's configuration grounds, did not fly: the dialog says so and reads no margin, and the flight warnings leave it out.

**In the flight warnings.** A fin set under 1.25 is also listed at the top of the flight's warnings on the Results tab, and counted in the ⚠ beside its row in the simulations table: past the flutter speed as a serious warning, too close as a note. It uses the same fin stock as the dialog, so a fin set whose material has no typical value is not checked until you choose a stock or type a shear modulus for it.

## Staging (multi-stage rockets)

A rocket can have more than one stage. **＋ Stage** (in the row above the component list) appends a **booster** below the current bottom stage; its parts (body, fins, motor mount, recovery) are built and edited exactly like the sustainer's. Select a **stage** node to set how it leaves the stack:

- **Stage separation**: the event that releases the booster, one of **Upper-stage ejection charge**, **Upper-stage burnout**, **Launch**, **Upper-stage ignition**, **Next-stage ignition**, **Apogee**, **Altitude (ascending)**, **Altitude (descending)** or **Never**. A stage set to **Never** stays attached and comes down with the stage above it. An optional **delay** or **altitude** refines the trigger.
- **Nozzle exit diameter**: the stage's motor nozzle exit, also on a booster. While the stage's motor burns, its plume fills that much of the base, which lowers base drag, and the thrust gets its air-pressure correction. Leave it at 0 for none, which flies as desktop OpenRocket does without one. A blank field flies each motor's own [Nozzle exit](./motors.md#nozzle-exit), set in the motor picker, on any engine and model; the field then lists each motor with the exit it flies, such as "H128W: 11.0 mm, set for this motor". Without one, on the Astra engine with the [MMRocket model](./settings.md), a blank field flies each motor's **published nozzle exit**, for AeroTech and Loki motors whose maker publishes one (284 motors, from mmrocket-sim's collection of their drawings and instruction sheets). The field then lists each of the stage's motors with the exit it flies and whose figure it is, such as "H128W: 11.1 mm, AeroTech nozzle 01500", and marks a less certain one. A motor with neither flies with no nozzle, and a value you type here always wins. It is saved in the `.ork`, and a motor's own exit is saved with the motor; a published exit is not, since it comes from the catalog. **No nozzle on the MMRocket model**, under it, flies the stage's motors with no nozzle on the MMRocket model whatever they publish or carry: no relief of base drag and no pressure correction to thrust. A diameter typed above still wins, and OpenRocket's model ignores the mark. It is saved in the `.ork` as a stage nozzle exit of 0, which is how mmrocket-sim writes the same choice.
- **Ignition**: a motor lights on **Automatic**, **Launch**, **Ejection of stage below** or **Burnout of stage below** (or **Never**). The two stage-below events fire from the stage under the motor's own (a strap-on booster counts), so on the bottom stage they never fire. Each configuration's motor has its own, set on the motor card on the Configurations tab (see **[Flight Configurations](./flight-configurations.md#motors)**). The mount's **Ignition at** and its delay, in the **Motor** section of the Design tab, appear once the tube is a motor mount and are the ignition a motor new to that mount starts with. Changing them also changes each configuration's motor there that is still on the mount's previous ignition; a motor whose ignition was set to something else keeps it.

With a body tube selected, **＋ Add ▸ Assembly** adds a **Pod** or a **Booster** (a parallel, strap-on stage). Each starts with one body tube to build on, and a booster starts as two copies, as on desktop. After a staged flight, the **[Flight charts](./views-and-analysis.md#flight-after-a-simulation)** plot each stage's own trajectory.

> Staged flights **simulate** as independent branches (each spent booster flies, deploys, and lands on its own) and static mass / CG / stability come from the same OpenRocket code as desktop. The flown trajectory is checked against unmodified upstream OpenRocket as well: identical event sequences on every branch, and apogee agreeing within a relative difference of 1e-5.

## Undo / redo

Every edit is undoable. Use the **↶ / ↷** buttons in the top bar, or `Ctrl/⌘+Z` to undo and `Ctrl+Shift+Z` (or `Ctrl+Y`) to redo. One interaction is one step: a whole slider drag or a typed value undoes in a single press, not character by character. The keyboard shortcuts also work while the component editor is open as a dialog, as it is on windows too narrow for the property column; a dialog opened over it blocks them.

Undo/redo covers the **whole workspace** on one timeline: adding, removing, moving, and editing components, **and** simulation changes (motor, ignition, launch conditions, and adding/renaming/deleting simulations). It restores your selection too, so you land back on the part that changed. Opening a `.ork` or starting a new design clears the history. Undo restores your _inputs_; flight results stay readable and show as **Outdated** until you run them again.

## Scaling the whole rocket

The **⤢ Scale** button (in the row above the component list, beside **＋ Stage** and **＋ Add**) resizes the design by one factor: the "build this plan at half size" or "upscale to a bigger tube" workflow. It works like desktop OpenRocket's Scale dialog:

- **Scale**: the **Entire rocket**, the **Selection and all subcomponents**, or **Only selected component**. With a part other than a stage selected, it starts on that part and what is inside it.
- **Scale by** a factor (with 0.5× / 2× shortcuts), or **Scale from** one length **to** another and the factor follows. "From" starts at the selected part's diameter (the larger end, on a nose cone or transition), a fin set's root chord, a pod set's or booster's radial offset, or the length of any other part, or the widest body with nothing selected, so you can scale straight to the tube you're building in. The factor goes up to 100. If "From" starts at zero, the **to** box waits until you give **Scale from** a size.
- **Update explicit mass values**: mass components and mass overrides scale too. Off when the design has neither.
- **Scale component offsets**: positions scale too (axial and radial offsets, spacing between instances, override CGs). With it off, parts keep their stations and only change size. It starts off for **Only selected component**, where the usual intent is a bigger part in the same place, and on otherwise.

For the entire rocket, a live summary shows the before → after length and diameter.

It multiplies every length, diameter, wall thickness, fin planform (freeform points included), shoulder, tab, fillet, chute and streamer size, and cord length, and with offsets on, every position. It deliberately does **not** scale angles, fin/instance counts, material densities, drag coefficients, finish, motor choice, or launch settings; fixed-size hardware (rail buttons) keeps its size and just moves to its new station. A launch lug scales like any other tube, bore included, as on the desktop.

Solid parts keep their material, so their mass grows as the **cube** of the factor. Recovery fabric doesn't (a canopy scales with its area), so a scaled design is no longer exactly similar and its stability shifts slightly; re-check the parachute size and that the motor still fits its mount. The whole scale lands as a **single undo step** (`Ctrl/⌘+Z`).

## Selecting parts from a catalog

Instead of dialing in dimensions by hand, use the contextual **Select part…** pickers (the number in parentheses is how many catalog and saved parts of that kind there are) to drop in **real manufacturer parts** (Estes / Apogee / LOC / …):

- **Nose cones, body tubes, inner tubes, transitions, tube couplers, centering rings, bulkheads, engine blocks and launch lugs** prefill their geometry and material. A transition brings both ends and both shoulders.
- A **parachute** prefills its diameter and drag coefficient.
- A **streamer** prefills its strip length, width and material, and leaves the drag coefficient automatic, as desktop does.
- A **rail button** prefills its size, and its mass with the screw and nut that hold it.

These are the parts desktop OpenRocket's parts library offers: the community parts database, and the files desktop ships beside it (older manufacturer catalogs, several parachute makers and the rail buttons). Applying a preset just fills in the component's fields, and you can tweak it afterward. Legacy catalog parts are hidden by default; check the **Show legacy** checkbox in the picker to list them too. The catalog (~5,200 parts) comes with the app and follows the OpenRocket release the app is pinned to; the motor catalog is the one refreshed each week.

### Saving your own parts

You can add parts you built to that picker too. **Save as part**, under the picker in the component panel, stores the component as it stands and offers it back on every design in that browser. Your own parts are listed first, marked with a ★, and the ✕ beside one removes it.

It saves the **whole component**, not only the dimensions the picker's columns show: the material and finish, a nose cone's shoulder, a parachute's line count, a body tube's motor-mount flag, the color. Saving again under the same maker and part name replaces the earlier copy. Parts attached to the one you save (its fin set, its inner tube) are not saved with it.

Saved parts live in your browser alongside your custom materials and imported motors, so they follow you between designs but not between machines.

**Menu → Custom Parts** is the library itself: every saved part of every type, whatever the open design happens to contain. The list is on the left, grouped by type; selecting a part opens it on the right. It is available wherever the Components panel is, because a saved part is applied through a component. The picker inside a part's own editor is separate and is always available, since it resizes a part the design already has.

The editor uses the same fields the component panel does, in the same units, so a saved nose cone is edited as a nose cone: rename it, change its maker or notes, change its shape, length, diameter, shoulder, material or color. **Save** writes it in place and leaves it selected, so a rename does not leave the old copy behind and you can work down the list without reopening anything. **Discard** puts the part back as it was stored, and switching to another part with unsaved edits asks first. **Delete** is in the same row, at the other end, and also asks. The editor leaves out the fields that describe a part's place in a rocket (position, move, the fit-ranked picker, descent sizing), because a saved part has no parent or design until you apply it. The picker only opens when a component of a matching type is selected, so it is not the place to manage a saved bulkhead on a rocket that has no bulkhead in it. Deleting asks first, in both places, because the design a part came from may no longer exist.

### Sizing a parachute

A **parachute's** editor has a **Descent sizing…** button that opens the sizing in a dialog. From the design's descent mass (see _recovery weight_) and the air density at the launch site, it gives:

- the **descent rate** this canopy actually produces, in your [velocity unit](./settings.md#units), color-coded against the accepted **main** (15–20 ft/s) and **drogue** (50–75 ft/s) bands, and
- the **canopy diameter** you'd need to hit each band, at this canopy's own drag coefficient, and
- the diameter for **your own descent rate**, if you enter one.

Each diameter has a **Use** button that sets it on the canopy, as one undo step. Nothing else changes the design. It needs a motor loaded (to know the descent mass). With a current simulation it sizes from the mass this canopy brought down in the flight. Without one, on a rocket with more than one stage, it estimates the mass of the canopy's own stage, dry, with its motors burned out, as that stage comes down on its own after separating. A stage set never to separate counts with the stage above it, and a side booster set never to separate counts with the stage that carries it. A canopy in a side booster is sized for the whole rocket. The [Tools tab](./tools.md#parachute-sizing) has the same sizing for a rocket that is not designed here.

**Before you run a simulation these are estimates**, and the dialog says so. The mass, the rate and the air density are all worked out by the app from the design, not by the flight engine. Once a simulation has actually deployed this canopy, the mass and the descent rate are replaced by what the engine recorded, read from the flight itself, and the dialog says that instead. On a staged design it names the stage the figures came from: always for measured figures, and for an estimate when that stage comes down on its own.

The two suggested **diameters** stay estimates whatever happens, and are marked as such. A simulation cannot tell you what size a canopy should be.

### Sizing an ejection charge {#sizing-an-ejection-charge}

Ejection charges are sized on [Configurations ▸ Bays](./flight-configurations.md#bays), one card per bay, filled in from the design. The [Ejection charge tool](./tools.md#ejection-charge) does the same sum for a bay you type in by hand.

- **The bay** is the nearest body tube, nose cone or transition above the parachute or streamer in the component tree, so a main packed in the nose cone has its bay there; a nose cone's or transition's bay takes its widest inside diameter and its whole length, which overstates the volume, so type the real figures on the bay's card. The device can sit in the tube directly, or in an inner tube inside it, as many designs keep it so it can be moved about; either way the bay is the body tube around it. Its **inside diameter** is the tube's bore. Its **length** is the free stretch the device sits in: from the nearest part that closes the tube ahead of the device to the nearest one behind it. Bulkheads, centering rings, engine blocks, couplers, a motor mount's inner tube, and the shoulder of a nose cone or transition reaching into the tube all close it, wherever they sit inside the tube. An inner tube the device is kept in does not. If nothing closes it, the whole tube is used and the card says so; that overstates the charge, so add the bulkheads to the design or set the length on the card. The bay's own figures can be changed there without changing the design.
- **The target pressure** starts at 15 psi, as in the tool.
- **The shear pins** come from the design's **Shear pins** object: a **mass object** whose **Type** is **Shear pins**, anywhere inside the tube. It has a **Pin count**, a **Pin size** (#2-56, #4-40 or #6-32), a **Shear strength per pin** and a **Pin ring diameter**. Left blank, the strength is the size's typical one, 35 lbf for #2-56, 60 lbf for #4-40 and 90 lbf for #6-32; type the maker's or your own measured figure to replace it. The ring is the circle the pins are spaced around, and blank it is the airframe's own outside diameter. The 3D view draws the pins themselves, one screw per pin at the size picked, spaced evenly around the ring at the middle of the object, the first at the object's **radial direction**. The side view draws them too, one head per pin at the same place: filled on the side facing you, a dashed outline on the far side. The back view draws each pin around the ring too, head outside and shank going in. No name is read: a mass object of any other type is not pins, whatever it is called. With no Shear pins object the bay has **no shear pins**: none are assumed, and **Pin size** on the bay's card under **Configurations ▸ Bays** reads **No pins**. Picking a size there gives the bay one pin, and the card's pin count and size apply to that bay alone. The object weighs what you give it, so it is the pins' real weight in the design too, and it is saved in the `.ork`.

The card says in words where the pins came from: none in the design, from the Shear pins object, or set on the bay.

The charge is sized for the pressure above the outside air, which does not depend on how thin that air is: a vented bay starts at the outside pressure, so the powder adds the same pressure on top of it at any altitude. What altitude does change is how well black powder burns. In thin, cold air, roughly above 20,000 to 25,000 ft, it burns poorly, and no pressure figure accounts for that.

#### Saving the charges in the design {#saving-charges}

Each bay card keeps the charges its role carries in the design: the **drogue** charges for the bay its stage's drogue sits in, the **main** charges otherwise. Each role has a **Primary charge** and a **Backup charge**.

- The charges are written as **mass objects** in the bay's tube, of the **deployment charge** type, with the powder's mass. Each one records what it is wired to: whether it is the **primary** or the **backup**, and the parachute or streamer it deploys. It is a drogue or a main charge because its device is the stage's drogue or main, so changing the device's role moves its charges with it. Changed again, the same objects are changed in place, wherever in the tube they sit; clearing a box removes that charge. Each change is one undo step.
- A new charge is named **Main charge**, **Main backup charge**, **Drogue charge** or **Drogue backup charge**. The name is only a label: rename it to anything, and the app still knows the charge by its links.
- **Primary charge** and **Backup charge**, on the bay's card under **Configurations ▸ Bays**, pick a charge from every deployment charge mass object in the design, so a charge you added yourself on the Design tab, in the bay or on the altimeter bay, becomes the bay's by picking it. The bay a charge belongs to is its device's, not the tube the charge sits in. **None** takes the charge off the bay and keeps the mass object.
- **On the parts themselves**, in the Design tab's properties, with no name read anywhere: a deployment charge mass object has **Backup charge**, **Deploys** (the parachute or streamer) and **Wired to** (the altimeter or flight computer), and an altimeter or flight computer has **Backup unit**. A charge given its device becomes that device's bay's primary or backup at once. When the design has exactly one backup unit, a backup charge given a device is wired to it, and a primary charge to the only unit that is not a backup; with more than one of a kind, pick the unit yourself.
- **The whole chain shows on every part of it**, and a change in one place changes the others, because the links are kept once, on the charges. A **stage** has a **Recovery wiring** section: for each device of its plan, the **Primary charge** and **Backup charge** and the unit each is **Fired by**. A **parachute or streamer** has the same four choices under **Deployed by**. Picking a charge that another device or bay holds moves it.
- A unit marked **Backup unit** and a charge marked **Backup charge** are shown with **(backup)** after the name in the parts tree, in every list they are picked from and in the charges card and report. The name itself is not changed, so nothing is added to the `.ork`'s names.
- A backup slot lists backup parts only: **Backup charge** offers the charges marked **Backup charge** and the motor's ejection charge, and the **Fired by** or **Backup wired to** under it offers the units marked **Backup unit**. A charge marked as the backup likewise offers only backup units in its own **Wired to**. A part already picked stays listed whatever its mark. The primary lists offer every charge and every unit.
- A charge's own properties have a **Deployment** choice, **Drogue** or **Main**, beside **Deploys**. It is the same link seen by role: **Drogue** links the charge to its stage's drogue and **Main** to its main, and picking a parachute under **Deploys** shows that parachute's role here. These fields, and the **Backup charge** and **Backup unit** marks, show only on a mass object whose **Type** is **Deployment charge**, **Altimeter** or **Flight computer**; a part of any other type, whatever its name, has none of them.
- A charge's **Deployment** and a unit's **Deployment** show after the name too, as **(drogue)** or **(main)**, and with the backup mark as **(drogue, backup)** or **(main, backup)**: in the parts tree and in every list the part is picked from. A charge linked to a parachute always carries that parachute's role, so changing the stage's drogue or main device changes the tag with it. The tag is saved in the `.ork` with the backup mark.
- **Drogue or main, tagged on the part.** A parachute or streamer has a **Recovery role** of **Drogue** or **Main** in its own properties: the stage's **Drogue device** and **Main device** set from the other end, so either place changes the other. Drogue makes the stage dual deployment and moves the drogue to that device; changing the stage's drogue to Main leaves the stage with no drogue, which is single deployment. An altimeter or flight computer has a **Deployment** of **Drogue and main**, **Drogue** or **Main**: a charge given a device is wired to the one unit tagged for that deployment before any untagged unit, and never to a unit tagged for the other.
- **Motor ejection.** **Primary charge** and **Backup charge**, on the stage, the parachute and the bay, also offer the **Motor ejection charge**. As the **primary** it is the device's **Deploy at** setting: picking it sets Deploy at to the motor's ejection charge, so the flight changes and its simulations go out of date, and picking a charge part or None instead sets Deploy at back, to the deployment altitude for the main of a dual deployment and to apogee for any other device. As the **backup** it is a record only, since a flight has one deployment event: nothing in the simulation changes. It has no unit to pick, and with the motor's charge as the primary it is not offered as the backup too. A configuration that overrides Deploy at is not followed: the wiring shows the design's own setting.
- A charge is never deleted from the Bays view: **None** takes it off the bay, clearing a powder box leaves it as it is, and it is deleted only on the Design tab.
- **Primary wired to** and **Backup wired to** pick the altimeter or flight computer that fires each charge, from the mass objects of those types in the design. The charge keeps the link to that part, not its name, so renaming the altimeter changes nothing, and deleting it leaves the charge wired to none.
- Because they are mass objects, the powder's weight counts in the design, they show in desktop OpenRocket as deployment charges, and they round-trip through the `.ork`, links included.
- A design saved before charges kept their links had only the names to go by. Opening one links each mass object named with "charge" and "main" or "drogue" (and "backup" for the backup), and each deployment charge mass object named "main" or "drogue", to the device of that role in its bay. After that its name no longer matters. A mass object you add yourself and name that way is not a charge until the design is next opened; set the charge on the bay card instead.

The saved charges appear on the **Results** tab, in a **Recovery charges** card under the flight events, and in the [design report](./files-and-exports.md#rocket-design-report-pdf--csv): a **Recovery charges** table in the PDF and **Recovery charges** rows in the design CSV, with the bay each one goes in and the altimeter each is wired to.

## Materials

Every structural component has a **material**, which the engine uses (by its **density**) to compute mass and CG. A part you add carries one from the moment it exists: whatever you set in [Settings ▸ Materials](./settings.md#materials), or else the stock material the engine would weigh it with anyway: **Cardboard** for a solid part (**Delrin** for a rail button), **Ripstop nylon** for a canopy, **Elastic cord** for shroud lines and shock cord. Those are OpenRocket's own defaults, the same ones it builds every new component with.

A part can still read **Not specified** if its design names no material. It is not a weightless part: the engine falls back to the same stock materials. Pick one from the list to set it explicitly.

A part picked from the catalog carries its maker's material, such as "Balsa, bulk, BMS typical", at the maker's density. Most of those names are not in the list below, so the picker shows the part's own material under **From this part**, with its density, and that is what the part is weighed with. When the catalog also states the part's mass, as it does for many nose cones and transitions, the density is the one that spreads that mass over the part, so the part weighs what its maker says, as it does in desktop OpenRocket. A parachute with a stated mass takes it as its mass override instead.

- **Built-in materials**: OpenRocket's full list (bulk / surface / line, with densities). Each kind has its own [density unit](./settings.md#units) (bulk stock by volume, parachute fabric by area, cord by length) and a custom material's density is read in whichever unit is shown.
- **Custom materials**: define your own (name, density and which group it belongs in) with **＋ Add custom…**. As in desktop OpenRocket, a new material is kept **in this design** unless you check **Add to my custom materials, for every design**. When checked, it is saved in your browser and reusable across designs. A custom material in your browser sits **in that group**, marked with a ★, rather than in a group of its own: it is usually a variant of something already in the list, so it is listed beside it. Give one the **same name as a built-in** and it replaces that entry at your density instead of appearing twice.
- **In this design**: the design's own materials, the list desktop OpenRocket keeps in the `.ork` beside the rocket. Every part of the design is offered them, a file from desktop brings its list along, and a `.ork` save writes it back. An entry the built-in list already holds at the same density is not shown twice.

**Menu → Custom Materials** (also **Manage custom materials…** at the end of any material list) is where custom materials are edited and deleted, as desktop's Preferences ▸ Custom materials is. It lists the design's own materials and the ones in your browser, each under its own heading, and selecting one opens it on the right with the parts of this design made of it. **New material** adds one; its box starts checked, so it goes to your browser unless you clear it. The built-in materials are not listed, since none of them can be changed.

- Changing a material of **this design** changes every part made of it. Changing one in **your browser** changes no part that already uses it; if parts of this design use the old version, it stays in this design for them.
- A material of this design that parts are made of cannot be deleted; the dialog names the parts. Deleting one from your browser that parts use keeps it in this design instead.
- **Delete all** removes every material in both lists. Parts keep what they are made of.

> Note: a material's **name and density** both survive a `.ork` round-trip, including for a material this app has and desktop OpenRocket does not. A material kept in this design travels with the file; one in your browser's custom list does not. See the [FAQ](./faq.md).

The material list is **OpenRocket's own**: all 32 bulk, 8 surface and 42 line materials, with the same names, densities and groups. The app adds the two things below.

### Two corrected elastic cords {#corrected-materials}

Flat elastic cord in 19 mm and 25 mm is listed a second time as **Elastic cord, corrected**, at 0.0123 and 0.016 kg/m. The original entries are unchanged, so a design that already names one keeps the density it was saved with. Pick the corrected one on a new design.

### Adhesives {#adhesives}

The app adds an **Adhesives** group, for fin fillets. Every density below is taken from a manufacturer document, cited in the table and carried in the `source` and `note` fields of the entry itself.

| Material                       | kg/m³ | What the figure is                                          | Source                                                                                                                                                                                  |
| ------------------------------ | ----- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| West System 105/205 Fast       | 1180  | cured specific gravity 1.18                                 | [TDS](https://www.westsystem.com/app/uploads/2022/09/105_205-207-Combined.pdf)                                                                                                          |
| West System 105/206 Slow       | 1180  | cured 1.18                                                  | [TDS](https://www.westsystem.com/app/uploads/2022/09/105_205-207-Combined.pdf)                                                                                                          |
| West System 105/207 Clear      | 1150  | cured 1.15                                                  | [TDS](https://www.westsystem.com/app/uploads/2022/09/105_205-207-Combined.pdf)                                                                                                          |
| West System 105/209 Extra Slow | 1160  | cured 1.16                                                  | [TDS](https://www.westsystem.com/app/uploads/2022/09/105_205-207-Combined.pdf)                                                                                                          |
| West System Six10              | 1180  | cured 1.18 (resin 1.17, hardener 1.04)                      | [TDS](https://www.westsystem.com/app/uploads/2022/12/Six10-Technical-Data-Sheet.pdf)                                                                                                    |
| West System G/5 Five-Minute    | 1210  | cured 1.21                                                  | [TDS](https://eu.westsystem.com/app/uploads/2022/12/G5-Five-Minute-Epoxy-Adhesive-2024.pdf)                                                                                             |
| AeroPoxy PR2032/PH3660         | 1110  | cured 1.11                                                  | [PTM&W bulletin](https://web.archive.org/web/20220626225252/https://www.ptm-w.com/aeropoxy/AEROPOXY%20Product%20Bulletins/AEROPOXY%20PR2032%20Bulletin%20w-4%20Hardeners%2024Jun08.pdf) |
| AeroPoxy ES6209                | 1090  | cured 1.09 (resin 1.10, hardener 0.98)                      | [PTM&W bulletin](https://web.archive.org/web/20240712145738/https://www.ptm-w.com/aeropoxy/AEROPOXY%20Product%20Bulletins/AEROPOXY%20ES6209%20Bulletin.pdf)                             |
| RocketPoxy G5000               | 1500  | "specific gravity mixed 1.50"                               | [Glenmarc datasheet](https://www.glenmarc.com/datasheets/EPOXY/RP_G5000_DATASHEET.pdf)                                                                                                  |
| TotalBoat High Performance     | 1080  | **mixed liquid**: resin 1.11, hardener ~1.00, 2:1 by volume | [SDS](https://portal.sdsguru.com/SDS/Download/26223), [mix ratios](https://www.totalboat.com/products/high-performance-epoxy-resin)                                                     |
| BSI Quik / Mid / Slow-Cure     | 1060  | **mixed liquid**: SDS pair 0.97 / 1.15, 1:1 by volume       | [SDS](https://bsi-inc.com/sds_pdf/sds_slow_cure.pdf)                                                                                                                                    |
| J-B Weld Original              | 1840  | **mixed liquid**: Part A 1.78, Part B 1.902, 1:1 by volume  | [Part A SDS](https://cecas.clemson.edu/cedar/wp-content/uploads/2016/10/J-B-Weld.pdf), [Part B SDS](https://media.napaonline.com/is/content/GenuinePartsCompany/2118182pdf)             |
| Carpenter's glue (PVA, dried)  | 1190  | dried film; see below                                       | [Titebond III TDS](https://ardec.ca/media/catalog/specs/tds-titebond-III-ultimate-wood-glue.pdf)                                                                                        |

Notes on the figures:

- **Cured, not mixed.** West System, AeroPoxy and RocketPoxy give the cured solid. The rest give their liquid components at the maker's ratio; a cured bead runs 2 to 3 percent denser.
- **Carpenter's glue** is the dried figure. It describes the bead after it dries, not as applied.
- **A thickened fillet is a different material.** Microballoons drop a West System bead to roughly 600 to 800. Weigh your own mix and add it as a custom material.
- **ProLine 4500 is absent**: the maker publishes no density. To add it, weigh a known volume and divide.

## Appearance {#appearance}

Each part's **Appearance** section sets how the part is drawn. Nothing in it changes the simulation. It has two settings, as the Appearance tab in desktop OpenRocket does:

- **Figure style**: the **Component color** the 2D views and the 3D **Figure** view draw the part in, and the **Component line style** the 2D views outline it with: **Solid**, **Dashed**, **Dotted** or **Dash-dotted**. **Default style** leaves the outline as the view draws it, solid for most parts and dashed for the parts packed inside the airframe. With **Use default color** checked, the part takes its default color and line style, and neither can be set. **Save as default style** makes the part's color and line style the default for every part of its kind, in every design, and puts this part back on the default. The saved defaults are listed under [Settings ▸ Colors](./settings.md#colors), where each can be changed or removed. They are kept in your browser and are not saved in a design file.
- **3D appearance**: what the 3D **Finished** view and the 3D flight path render. **Color** is the paint, **Shine** is how glossy it is (a higher shine also reflects more of the soft studio room the 3D views light the model with), and **Opacity** is how solid it looks. With **Use default** checked, the part is drawn in the color its kind has under [Settings ▸ Colors](./settings.md#colors), with desktop OpenRocket's default shine for that kind.

Body tubes, inner tubes, nose cones, transitions, launch lugs, tube fins and fin sets also have an inside. Check **Use separate appearance for outside and inside** to give the inside its own appearance on an **Inside** tab, and use **Appearance for edges** to choose which of the two the cut ends take. On a fin set the two are the **Left side** and the **Right side**.

### Decals {#decals}

A **Decal** is an image laid over the paint in the 3D **Finished** view, the 3D flight path and the preview a saved `.ork` carries, as desktop OpenRocket's textures are. **Choose image…** takes a PNG, JPEG, GIF, BMP or WebP file of up to 32 MB, and the list beside it offers every image the design already uses, or **None**. A decal is set per appearance, so the inside of a tube or the right side of a fin can wear its own. Like the rest of the 3D appearance, it can be set only with **Use default** unchecked.

- **Scale** is the image's size against the part in each direction, around and along a tube, or across the chord and the span of a fin: at 1 the image covers the part once, and at 0.5 it is half as big and fits twice.
- **Offset** slides the image around and along the part, as a fraction of the part.
- **Rotation** turns the image.
- **Edges**: what shows past the image's edge, as desktop OpenRocket's 3D view draws it. **Repeat** tiles the image over the whole part. **Mirror** tiles it flipped every other time, so the tiles meet edge to edge. **Clamp** shows it once and stretches its edge pixels over the rest. **Sticker** shows it once and leaves the paint showing around it.
- **Opacity affects decal**: off, the decal stays solid where the paint has a lowered **Opacity**; on, the decal fades with the paint.

Saving packs each image into the `.ork` under `decals/`, as desktop does, so the file opens in desktop OpenRocket with its decals, and a desktop file's decals open here. The images are kept in your browser apart from the design, and a backup of your saved parts carries the ones those parts wear. When a browser no longer holds an image (a design from another browser, or site data cleared), the part shows bare paint, the editor says so, and a save leaves that image out; choose it again to put it back. Images no design or saved part uses any more are cleared from the browser now and then, and **Settings ▸ General ▸ [Clear unused decal images](./settings.md#general)** clears them on demand.

## Motor mount

To fly, a rocket needs a motor mount (an inner tube, or any body/inner tube with its **Motor mount** box checked) with a motor assigned. Picking and configuring motors is covered in **[Motors](./motors.md)**.

Mounts and motors stay in sync automatically: add a mount and it comes pre-loaded with a default motor; remove one and its motor is cleaned up. Because a design can't be simulated without one, deleting (or unchecking) your **only** motor mount asks for confirmation first.

## Stability at a glance

The bottom **Information** strip shows the current design's length, max diameter, fineness ratio, empty/loaded mass and CG, CP, recovery weight (descent mass), stability (in calibers on the pad and as % of length), the Mach-0.3 drag coefficient and normal-force slope, and the loaded roll/pitch moments of inertia. Click its title to collapse it to the length and the on-pad stability, and again to expand it. More detail is in **[Views & Analysis](./views-and-analysis.md)**.

### Base drag hack {#base-drag-hack}

The Barrowman method ignores base drag, which pulls the CP aft on short, wide rockets, so it can read such a rocket as less stable than it flies. **Base drag hack (stability readouts only)**, in the aft-most stage's properties, applies OpenRocket's "Base Drag CP Correction": an invisible cone behind the tail, tip forward, as wide as the tail and π diameters long, with no mass and no drag.

Only stability, CP and Cd include the cone. Simulations and the optimizer never fly it, so turning it on does not mark them outdated. No view draws or lists it, and the length and warnings are the design's own. The stability readout in the rocket view notes when the hack is on.

Desktop OpenRocket and RockSim have no such setting, so an exported file carries the cone itself (see [Files & Exports](./files-and-exports.md#base-drag-hack-cone)). Opening a file with that cone behind the tail, whether this app wrote it or you made it by hand, removes the cone and turns the hack on instead.
