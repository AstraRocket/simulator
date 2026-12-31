---
title: "Glossary"
sidebar_position: 17
---

The terms the app puts on screen, and the symbols in its plots and downloads. Each entry gives a plain definition, then where you meet it (_In the app_). A bold word after **See** is another entry here.

Use the search box at the top of this site, or the search in the app's **Help** dialog, to jump to a term from anywhere.

## A

**Acceleration**: How quickly velocity is changing. _In the app:_ the **Max accel** tile, the acceleration plot, and the `Az`, `Al`, `Ax`, `Ay`, `Abx`, `Aby`, `Abz` columns of a flight-data export. An onboard accelerometer reads about 1 G on the pad where this reads zero, because this is acceleration relative to the ground with gravity already accounted for.

**Aerodynamic length**: The nose-to-tail span of the rocket's _external_ parts. _In the app:_ it is the denominator behind stability shown as a percentage of length, and behind the **% length** reading of CP vs Mach and the **CP (% length)** column of the stability table. It differs from the **Length** tile whenever an internal part, such as a motor tube, reaches past the airframe.

**Aft / fore**: Toward the tail / toward the nose, whichever way the rocket points. _In the app:_ field labels such as **Fore diameter**, **Aft shoulder** and **Motor overhang**. Moving the CP aft raises the stability margin; moving the CG aft lowers it.

**Aft view**: The rocket seen end-on from behind, so a fin count, a clock angle or a motor cluster shows as it really sits. _In the app:_ the **Aft** button beside **Side**, in both the 2D and 3D views.

**Air density**: The mass of air per cubic meter. It falls as air warms or pressure drops, and it scales every aerodynamic force and every descent rate, so the same rocket flies differently at two sites. _In the app:_ set by **Temperature** and **Pressure** in the launch conditions; the `ρ` column follows it through a flight. See **ISA**.

**Air pressure**: Pressure at the launch site, not at sea level. _In the app:_ **Pressure** in the launch conditions; leave it blank for standard air at your site altitude.

**Airframe**: The rocket's external body: the tubes, nose and transitions air actually flows over, as opposed to what is inside them.

**Airspeed**: The rocket's speed through the air, which in wind is not its speed over the ground. _In the app:_ the dynamic-pressure and Mach figures use airspeed; `Vz` and `Vl` are ground-relative.

**Airfoil**: A fin cross-section rounded at the leading edge and tapered at the trailing edge, with less drag than a square edge. _In the app:_ **Cross-section** on a fin set, alongside square and rounded. See **Cross-section**.

**Angle of attack (AoA, α)**: The angle between where the rocket points and where it is going. _In the app:_ the **Angle of attack** column, and the large-angle-of-attack warning, which fires when a flight leaves the range the aerodynamics are valid over.

**Apogee**: The highest point of a flight. _In the app:_ the **Apogee** tile and the `APOGEE` flight event. A flight that stopped while still climbing has none, and its tile reads **Highest recorded**.

**Aspect ratio**: A streamer's length against its width: high is long and narrow, low is short and wide. _In the app:_ **Aspect ratio** on a streamer, a derived field: typing one keeps the strip area and changes the length and width.

**Axial / radial**: Along the rocket's axis / out from it. _In the app:_ axial placement is **Position from** and **Offset**; radial placement is **Radial offset** and **Radial direction**.

**Azimuth / zenith**: Compass heading / angle from straight up. _In the app:_ the `Φ` and `Θ` columns; the launch guide's aim uses the same pair.

## B

**Ballast**: Mass added on purpose, usually in the nose, to move the CG forward and raise the stability margin. _In the app:_ a **Mass component**.

**Ballistic descent**: Coming down with no recovery device deployed. _In the app:_ a flight with no device, or one where deployment never fired, lands at a ballistic speed; the ground-hit velocity says how hard.

**Barrowman method**: The original analytical method for finding a rocket's center of pressure from its component shapes. The engine uses the extended form. See **Extended Barrowman**.

**Base drag hack**: OpenRocket's "Base Drag CP Correction": a cone with no mass or drag behind the tail, π diameters long, that moves the CP aft the way base drag does on short, wide rockets, which the Barrowman method leaves out. _In the app:_ **Base drag hack** in the aft-most stage's properties; it changes the stability readouts only, never a simulation. See [Base drag hack](./designing-a-rocket.md#base-drag-hack).

**Boattail**: A transition at the tail that narrows toward the rear, reducing base drag. _In the app:_ a **Transition** whose **Aft diameter** is smaller than its **Fore diameter**.

**Body tube**: A straight tube of constant diameter: the main airframe section. _In the app:_ **Body tube** in the component tree.

**Booster / sustainer**: In a staged rocket, the stage that lights first and drops away / the stage that continues. _In the app:_ stage names, and each booster's own flight branch after it separates. See **Simulation branch**.

**Bore**: The inside diameter of a tube. _In the app:_ the **Inner diameter** field, which is paired with the outer diameter and the wall: typing an inner diameter writes the wall back and leaves the outside where it is.

**Bulkhead**: A solid disc closing off a tube, used to take an ejection load or seal a bay.

**Burn time / burnout**: How long the motor produces thrust / the moment it stops. _In the app:_ the `BURNOUT` flight event, and the motor's own burn time in the browser.

**Burnout mass**: The rocket's mass at burnout, with the propellant gone. See **Recovery weight**.

## C

**CAD, 3D printing and cut files**: Geometry exported for building: a mesh for printing, solids for CAD, and flat outlines for cutting fins, rings and bulkheads. _In the app:_ the geometry exports.

**Caliber**: One body diameter, used as the unit for stability margin. Two calibers of margin means the CP sits two body diameters behind the CG. _In the app:_ the stability readouts, which also offer a percentage of length.

**Canopy**: The fabric part of a parachute, as opposed to its lines. _In the app:_ the parachute's **Diameter** is its canopy diameter.

**Cant angle**: A fin tilted about its own root, which spins the rocket up in flight. _In the app:_ **Cant angle** on a fin set.

**Capped shoulder**: A shoulder closed off by a disc, which adds mass. _In the app:_ the **Shoulder capped** checkbox. See **Shoulder**.

**Cd (drag coefficient)**: Drag expressed independently of size and speed, so shapes can be compared. _In the app:_ the `Cd` column, the drag-coefficient tile, the **Cd at Max-Q** result, and each recovery device's own **Drag coeff**.

**Cd override**: Replacing a part's computed drag coefficient with one you supply. _In the app:_ the **Overrides** section. See **Override**.

**Centering ring**: A ring that holds an inner tube centered inside a larger tube.

**Center of gravity (CG)**: Where the rocket balances. _In the app:_ the CG marker on the views, the CG tile, and the **CG** plot and column. It moves forward as propellant burns.

**Center of pressure (CP)**: Where the aerodynamic forces act. _In the app:_ the CP marker, the CP tile, and the **CP** plot and column. It moves with angle of attack and Mach number. On the Aero view it can be read as a length or as a percentage of either the overall or the **Aerodynamic length**.

**Chord / root chord / tip chord**: A fin's width along the airflow / at the body / at its tip. _In the app:_ fields on a trapezoidal fin set.

**Cluster**: More than one motor in one stage, firing together. _In the app:_ the **Cluster** pattern on an inner tube.

**Coast**: The unpowered part of the climb, from burnout to apogee.

**Component**: One part of the rocket. The **component tree** is the nested list of them, and a part's **parent**, **children** and **subtree** are its position in that nesting. _In the app:_ the tree down the left of the design workspace.

**Component preset**: A catalog entry for a real commercial part, so picking it fills in the dimensions and material. _In the app:_ the component picker.

**Coriolis acceleration**: The apparent sideways acceleration of anything moving over a rotating Earth. Tiny for model flights; it exists in the data because the engine models it. _In the app:_ the `Ac` column, and the **Geodetic** launch option that switches the model.

**Cross-section**: The shape of a fin seen edge-on: square, rounded or airfoil. It changes drag, and it changes mass. _In the app:_ **Cross-section** on a fin set.

## D

**Damping ratio**: How quickly an oscillation of the rocket dies out on its own. _In the app:_ the `ζ` and `ωn` columns.

**Delay**: A pause between one event and what it triggers. _In the app:_ the **Delay** of a motor's ejection charge, the delay after a motor's **Ignition** event, **Separation delay** between stages, and **Deploy delay** on a recovery device.

**Deployment**: A recovery device opening. Its **trigger** is what opens it: apogee, an altitude on the way down, a motor's ejection charge, or a stage event. _In the app:_ **Deploy at** on a recovery device, and the `RECOVERY_DEVICE_DEPLOYMENT` flight event, which names the device that opened.

**Deployment velocity (opening speed)**: How fast the rocket was moving when a device opened. Too fast risks a zippered tube or a torn canopy. _In the app:_ the **Deploy velocity** tile and the deployment-speed warnings. See **Zippering**.

**Descent rate**: How fast the rocket comes down under a device. _In the app:_ the descent-sizing block, measured from the flight once one has flown. See **Terminal velocity**.

**Drag**: The force opposing motion through air. **Power-on** drag is drag while the motor runs, **power-off** after it stops; they differ because a burning motor fills the base of the rocket. _In the app:_ the `Cd` family of columns and the drag analysis panel.

**Drift**: How far downwind the rocket lands from the pad. _In the app:_ the ground track, the drift readout, and the **Drift sweep**.

**Drift ellipse**: The ellipse at two standard deviations around the landings of a **Drift sweep**, drawn on the ground track. It shows the spread that a single landing point hides.

**Drift sweep**: Flying the same simulation across a grid of wind speeds and headings to see where it could land. _In the app:_ the **Drift** button on the ground track, which opens the **Drift sweep** panel.

**Drogue**: A small chute deployed at apogee to bring the rocket down fast but stable, before the main opens lower. _In the app:_ on the stage, choose **Dual deployment** under **Recovery deployment type** and pick the device that opens at apogee as the **Drogue device**. With **Single deployment** the stage has no drogue. See **Dual deployment**.

**Dry mass (empty mass)**: The rocket with no motor at all. _In the app:_ the first figure of the **Mass** tile (_empty / loaded_), and **Mass (empty)** in the design report.

**Dual deployment**: Two-stage recovery: a drogue at apogee, a main lower down, to cut drift without landing hard. _In the app:_ choose **Dual deployment** under the stage's **Recovery deployment type** and pick the **Drogue device**; the main is then judged against its own speed limits.

**Dynamic pressure (q, max Q)**: The pressure of the airflow, ½ρV². It is what decides whether an airframe holds together, and its peak is max Q.

## E

**Ejection charge**: The powder charge that pressurizes the airframe to push a recovery device out. Usually the motor's; sometimes electronic.

**Ejection delay**: The motor's built-in delay between burnout and its ejection charge. _In the app:_ the motor's **Delay**, with **Plugged** for a motor with no charge. See **Optimum delay**.

**Engine block (thrust ring)**: A ring inside a motor tube that stops the motor sliding forward under thrust.

**Estimate**: A figure the app works out from the design rather than reading from a flight. The app says so where it shows one, and replaces it with the engine's own figure once a simulation has one. _In the app:_ **Mass (Recovery, est.)** and the descent-sizing block before a run.

**Extended Barrowman**: The aerodynamic method the engine uses for CP, normal force and stability. It is accurate through subsonic and transonic flight and approximate above about Mach 1.5, where the app says so. See **Barrowman method**.

## F

**Fin interference**: The extra drag and lift where a fin meets the body. OpenRocket counts the lift fins carry onto the body for trapezoidal fins on a body tube (NACA Report 1307). _In the app:_ the opt-in **MMRocket** aerodynamic model adds 80% to every fin set's friction drag, and the same carryover lift to fins OpenRocket's model leaves out. See [Settings → Flight model](./settings.md#flight-model).

**Fin set**: A group of identical fins spaced around the body. _In the app:_ trapezoidal, elliptical and freeform fin sets, each with a fin count.

**Fin tab (through-the-wall tab)**: The part of a fin that passes through the airframe wall to anchor inside it. _In the app:_ **Fin tab length**, **Fin tab height** and **Fin tab offset** on a fin set.

**Fineness ratio**: Overall length divided by maximum diameter. A low number is stubby, a high number is a needle. _In the app:_ a stats tile.

**Flight configuration**: One named combination of motors, ignition and deployment choices for the same design, so several setups can be kept side by side. _In the app:_ the configuration selector.

**Flight event**: Something the engine records at an instant: liftoff, launcher departure, burnout, apogee, deployment, separation, ground hit. _In the app:_ the events table, and the markers on the plots.

**Flight model**: Which physics option a run uses where the app offers a choice. _In the app:_ Settings ▸ Simulation ▸ **Flight model**. See **Guide-aware launcher clearance**.

**Flight time**: How long the whole flight lasted. **Time to apogee** is the climb alone.

**Freeform fin**: A fin whose outline you draw point by point instead of choosing a trapezoid or an ellipse. _In the app:_ the freeform fin editor, which also imports an outline from an image.

## G

**Ground track**: The path over the ground the flight took, drawn on a map at the launch site. See **Drift ellipse**.

**Ground-hit velocity**: How fast the rocket was descending when it landed. _In the app:_ the landing-speed readout.

**Guide-aware launcher clearance**: An optional flight model in which the rocket is released from the launch guide when its aft-most launch lug, or its second-to-last rail button, leaves the guide, rather than after the guide's full length. Off by default, which matches OpenRocket. On, the rail-exit velocity usually reads a little lower. _In the app:_ Settings ▸ Simulation ▸ Flight model.

## H

**Haack (Von Kármán)**: A nose profile derived to minimize drag for a given length and volume; the LV-Haack and LD-Haack forms sit at either end of a shape parameter. _In the app:_ a nose-cone **Shape**, with a **Shape parameter**.

## I

**Ignition event**: What lights a motor: **Launch**, **Ejection of stage below** or **Burnout of stage below**. **Automatic** is Launch for the stage that lifts off and the ejection of the stage below for the others; **Never** leaves the motor unlit. With an **ignition delay** it waits that long afterward. _In the app:_ the motor's **Ignition** and **Ignition delay** settings.

**Impulse**: Thrust multiplied by the time it lasts, in newton-seconds: the total push a motor gives. Motors are grouped into **impulse classes** (A, B, C and up), each twice the one below. _In the app:_ the motor browser and the **Total impulse** report row.

**Information strip**: The row of tiles under the design views, headed **Information** (once called the stats strip): length, diameter, fineness ratio, empty and loaded mass, CG, CP, recovery weight, stability, drag coefficient, normal-force slope and the moments of inertia. Every figure in it comes from the engine as you edit, except the ones marked an estimate. See **Estimate**.

**Inner tube**: A tube inside another, most often the **motor mount** the motor sits in. _In the app:_ **Inner tube**, with **Motor mount** checked to make it one.

**Instance**: A repeat of a part: a pair of rail buttons, a ring of pods, a cluster of tubes. _In the app:_ **Instance count** and **Instance spacing** on a part that can repeat.

**Integration**: Stepping the flight forward in small slices of time, which is how the whole trajectory is computed. The engine uses **RK6**, a sixth-order Runge-Kutta integrator, by default, or **RK4**, the fourth-order one desktop OpenRocket defaults to, when the simulation method asks for it; both adapt their step. See **Time step**.

**ISA**: The International Standard Atmosphere: an agreed model of how temperature, pressure and density change with altitude. _In the app:_ what a flight uses when the launch conditions leave temperature and pressure blank.

## K

**Kernel**: OpenRocket's own physics core, compiled to run in your browser. Every number a simulation produces comes from it. See **OpenRocket**.

## L

**Landing rate**: How fast the rocket is descending at the moment it touches down. It is the figure that decides whether the airframe survives the landing. _In the app:_ the landing-speed readout, and the descent bands the sizing block compares against.

**Lateral**: Sideways, across the flight path. _In the app:_ the `Al`, `Vl`, `Pl` and `θl` columns, which give lateral acceleration, velocity, distance and direction.

**Latitude and longitude**: The launch site's coordinates, and the rocket's position over the ground during a flight. _In the app:_ **Latitude** and **Longitude** in the launch site card and the **Launch Locations** editor, and the `φ` and `λ` columns.

**Launch guide**: Whatever holds the rocket straight until it is fast enough for its fins to work: a **rod** through launch lugs, or a **rail** engaging rail buttons. _In the app:_ **Length** and **Angle** in the launch conditions, under a heading named after the design's guides: **Launch rail** for rail buttons, **Launch rod** for launch lugs, and **Launcher** for a design with neither or both.

**Launch lug**: A small tube on the airframe that slides over a launch rod. _In the app:_ **Launch lug** in the component tree.

**Launch site altitude**: The launch site's height above sea level, which sets the standard air you fly in when temperature and pressure are left blank. _In the app:_ **Altitude** in the launch conditions. See **ISA**.

**Length**: The nose-to-tail span of every active part, including internal ones. Compare **Aerodynamic length**.

**Lift / normal force**: The aerodynamic force across the rocket's axis, which is what makes it weathercock or correct. Its coefficient is `Cn`, and the slope of that against angle of attack is CNα.

**Loaded mass (pad mass)**: The rocket ready to fly, motor and all. _In the app:_ the second figure of the **Mass** tile (_empty / loaded_), and **Mass (loaded)** in the design report.

## M

**Mach number**: Speed as a fraction of the speed of sound. **Subsonic** is below Mach 1, **transonic** around it, **supersonic** above. _In the app:_ the **Max Mach** tile and the **Mach** column.

**Main parachute**: The chute that brings the rocket down to a safe landing speed, whether or not a drogue opened first.

**Marking guide**: A printable wrap-around template for marking fin and lug positions around a tube. _In the app:_ an export.

**Mass component**: A part that is only mass: ballast, an altimeter, a battery, a payload. _In the app:_ **Mass component**, with a type that names what it is.

**Mass override / CG override**: Replacing a part's computed mass or CG with a measured one, optionally for its whole subtree. _In the app:_ the **Overrides** section. See **Override**.

**Material density**: How heavy a material is per unit of volume, area or length: bulk for solids, surface for fabric, line for cord. _In the app:_ the material picker, where custom materials can be added.

**Moment of inertia**: How strongly the rocket resists being rotated. **Pitch** (or longitudinal) inertia resists tipping; **roll** (or rotational) inertia resists spinning. _In the app:_ the inertia tiles and the `Il` and `Ir` columns.

**Moment (torque)**: A twisting force. _In the app:_ the pitch, yaw and roll moment coefficients in a flight-data export.

**Motor type**: What kind of motor it is: single-use, a reload, or a hybrid. The **propellant type** names what is in it. Both come from the motor catalog rather than from your design, and neither changes the simulation: the thrust curve is what flies. _In the app:_ the motor browser’s filters and detail rows.

**Motor designation**: A motor's name, such as `C6-5`: impulse class, average thrust, ejection delay. _In the app:_ the motor browser.

**Motor overhang**: How far a motor sticks out past the end of its mount. _In the app:_ **Motor overhang** on a mount.

## N

**Newton (N)**: The unit of force, so the unit of thrust. A **newton-second (N·s)** is the unit of impulse.

**Nose cone**: The rocket's front, shaped to cut drag. Its **profile** is the curve of its outline. See **Ogive**, **Haack**, **Shape parameter**.

**Nozzle**: The motor's throat and bell, which accelerate the exhaust. _In the app:_ a stage's nozzle exit diameter, when set (else a motor's own nozzle exit from the motor picker, or its published exit on the MMRocket model), lowers the base drag while the motor burns, and the Aero view then shows a power-on drag curve. A stage's **No nozzle on the MMRocket model** flies that stage's motors with no nozzle on that model.

## O

**Ogive**: A nose profile whose outline is an arc. A **tangent** ogive meets the body smoothly; a **secant** ogive meets it at an angle. _In the app:_ a nose-cone **Shape**.

**Offline install**: The app installs to your device and runs with no network, including this documentation and the bundled example designs. A launch site often has no signal. _In the app:_ the install prompt in your browser, and **Help**, which reads offline after the first visit, installed or not.

**Offset**: How far a part sits from the reference its **Position from** names: the top or bottom of its parent, the middle, or an absolute distance from the nose.

**Opening shock**: The jolt when a canopy inflates. A high deployment speed makes it harder. See **Zippering**.

**OpenRocket**: The desktop rocket simulator whose physics core this app runs. This app is not affiliated with it. See **Kernel**.

**Optimum delay**: The ejection delay that would put deployment at apogee, computed by the engine from the flight. _In the app:_ the **Optimum delay** tile.

**Outdated run**: A saved simulation whose result no longer describes the current inputs, because the design, the simulation's own settings, the flight configuration or a run preference has changed since. _In the app:_ the row is marked outdated; run it again to bring the numbers up to date.

**Override**: Replacing something the app would compute with a value you supply: a mass, a CG, a drag coefficient. Used when you have weighed the real part.

## P

**Packed length / packed diameter**: The space a recovery device takes up folded in the airframe, as opposed to the size of its canopy. _In the app:_ fields on the device.

**Parallel stage (strap-on booster)**: A booster mounted alongside the rocket rather than below it, which separates and flies its own branch. _In the app:_ **Booster** in the component tree.

**Payload**: Whatever the rocket carries that is not there to make it fly: an altimeter, a camera, an egg.

**Pitch / yaw / roll**: Rotation about the three axes: nose up and down / nose left and right / spin about the long axis. _In the app:_ the rate columns `dθ`, `dΨ` and `dΦ`.

**Planform**: A fin seen flat-on, and **planform area** is the area of that outline.

**Plugged motor**: A motor with no ejection charge, for a rocket that deploys electronically. _In the app:_ the **Plugged** delay option.

**Pod set**: A group of external pods carried alongside the airframe, each able to hold its own parts. _In the app:_ **Pod** in the component tree.

**Propellant mass**: How much of a motor's mass burns away. _In the app:_ the difference between a motor's loaded and burnout mass, which is what recovery weight subtracts.

## R

**Rail button**: A small stud on the airframe that runs in a launch rail's slot, the usual alternative to launch lugs on larger rockets.

**Rail or rod aim**: Which compass direction the launch guide leans toward. _In the app:_ **Direction** in the launch conditions, or check **Always launch into the wind** and the guide follows the surface wind, which is the usual practice and what the weathercocking figures assume. See **Weathercocking**.

**Rail or rod angle**: How far the launch guide is tilted from vertical. _In the app:_ **Angle** in the launch conditions, with **Direction** for which way it leans, or **Always launch into the wind** to aim it automatically.

**Rail-exit velocity**: How fast the rocket is moving as it leaves the launch guide. Too slow and the fins have too little airflow to steer, so it can weathercock or go unstable. _In the app:_ the **Rail exit**, **Rod exit** or **Launcher exit** tile, named after the design's guides, judged against a minimum you set. See **Guide-aware launcher clearance**.

**Recovery sizing**: Working out what canopy a rocket needs for a chosen descent rate. _In the app:_ the descent-sizing block under a selected parachute, which is an estimate until a run has flown it. See **Estimate**.

**Recovery weight**: The mass the recovery system actually has to bring down: the rocket with the propellant gone. _In the app:_ the **Mass (Recovery)** tile.

**Reference area / reference length**: The area and length the aerodynamic coefficients are expressed against, both taken from the body diameter. _In the app:_ the `Ar` and `Lr` columns. Reference length is not the same as **Aerodynamic length**.

**Report export**: The printable summary of a design and its runs. _In the app:_ **Rocket Design Report** in the menu.

**Reynolds number**: A measure of how a flow behaves at a given size and speed, which is what decides how much of the drag is skin friction. _In the app:_ the `R` column of a flight-data export.

**RK4**: Fourth-order Runge-Kutta, desktop OpenRocket's default integration scheme, and the one a `.ork` saved before desktop had RK6 flies. See **Integration**.

**RK6**: Sixth-order Runge-Kutta, the integration scheme the flight simulator steps with by default here. See **Integration**.

**RockSim**: Another rocket simulator, whose `.rkt` design files the app reads and writes.

**Roll rate**: How fast the rocket is spinning about its long axis. _In the app:_ the `dΦ` column. A cant angle drives it up.

**Roll–pitch resonance**: When the roll rate comes close to the pitch natural frequency (`ωn`), a small asymmetry such as a slightly misaligned fin pushes the pitch swing in step with itself, and the angle of attack can grow. _In the app:_ the **Roll rate ÷ pitch frequency** flight chart, with a band from 0.85 to 1.15. The simulation does not model fin misalignment, so a crossing says when a real rocket could couple, not that the simulated one did.

## S

**Saved run**: A simulation kept in the list with its results, so several can be compared. See **Outdated run**.

**Scale factor**: Multiplying a whole design's dimensions to make a larger or smaller version of it. _In the app:_ the **Scale rocket** dialog.

**Schematic (2D) and 3D view**: The two ways the design is drawn: a flat side view with optional rulers, and a rotatable solid model. Both can show the CG and CP markers and the info card. See **Aft view**.

**Separation event**: A stage letting go of the one below it, optionally after a **separation delay**. _In the app:_ the stage's separation settings, and the `STAGE_SEPARATION` flight event.

**Shape parameter**: The number that picks a variant within a nose or transition profile family, for power, parabolic and Haack shapes. It has no meaning on the others. _In the app:_ **Shape parameter**, shown only where it applies.

**Shock cord**: The line joining a rocket's sections so they stay together after ejection. _In the app:_ **Shock cord**, with a cord length and a line density. A new one is on **Auto**, as on desktop: the engine makes the cord three times the rocket's length, and the box shows that figure.

**Shoulder**: The stepped-down end of a nose cone or transition that plugs into the tube behind it. A **capped** shoulder is closed off by a disc, which adds mass. _In the app:_ **Shoulder diameter**, **Shoulder length**, **Shoulder thickness** and **Shoulder capped**.

**Shroud lines**: The cords from a canopy to the rocket. _In the app:_ **Shroud lines**, **Line length** and **Shroud line material** on a parachute.

**SI units**: Meters, kilograms, seconds. Everything the app stores, the engine computes with, and every saved file holds is SI; the units you choose change only what is shown and typed. See **Units**.

**Simulation and design**: The design is the rocket; a simulation is one set of conditions to fly it under. One design can carry several simulations, each with its own launch conditions and its own saved result, so two sites or two wind speeds can be compared side by side. See **Outdated run**.

**Simulation branch**: One descending piece of a staged flight. The sustainer is one branch and each separated booster is another, each with its own events and its own mass, which is why a booster's figures are not the whole stack's.

**Six degrees of freedom (6DOF)**: A flight model that tracks position in three axes and rotation in three more, rather than treating the rocket as a point. It is what lets angle of attack, roll and weathercocking exist in the results.

**Solid (filled)**: A part with no hollow inside, so its mass is its whole volume. _In the app:_ the **Filled** checkbox, which hides the wall and bore fields.

**Speed of sound**: How fast sound travels in the air the rocket is in, which falls as air gets colder. It sets what Mach number a given speed is. _In the app:_ the `Vs` column.

**Spill hole**: A vent in the middle of a canopy, which lets it descend faster and more stably. _In the app:_ there is no field for it; a spill hole diameter read from a `.ork` file is kept and written back when the design is saved.

**Stability margin**: How far the CP sits behind the CG, in **calibers** or as a percentage of length. Positive means the rocket tends to fly straight; too little and it is twitchy, too much and it weathercocks hard. _In the app:_ the stability tile and badge, computed by the engine, and the **Min margin in boost** and **Max margin in boost** results.

**Stage**: A section with its own motor that can separate. **Serial staging** is stages stacked nose to tail; see **Parallel stage** for alongside.

**Standard deviation (σ)**: How much a random quantity varies about its average. _In the app:_ the wind's gust σ, which sets how much the wind fluctuates around the average you gave.

**Streamer**: A ribbon used instead of a chute for a fast, drifting descent on small rockets. _In the app:_ **Streamer**, sized by strip length and width.

**Surface finish**: How rough a part's surface is, which changes skin-friction drag. _In the app:_ **Finish** in a part's material fields, or on the Astra engine a [custom roughness](./designing-a-rocket.md#custom-roughness).

**Sweep**: How far a fin's tip sits back from its root. The **sweep angle** is the same thing as an angle. _In the app:_ **Sweep** and **Sweep angle** on a fin set, which follow each other.

## T

**Terminal velocity**: The steady speed a falling object settles at once drag balances weight; under a canopy it is the descent rate. _In the app:_ the descent figures, measured from the flight where one exists.

**Thrust**: The force a motor produces. **Average thrust** is its mean over the burn (the number in a motor's name), **peak thrust** its maximum. _In the app:_ the **Thrust** column and the thrust curve.

**Thrust curve**: Thrust against time for a particular motor, measured on a test stand. _In the app:_ the motor browser's plot, and what a simulation actually flies.

**thrustcurve.org**: The public database of measured motor thrust curves the app’s motor catalog is built from. _In the app:_ the motor browser, and the curve a simulation actually flies.

**Thrust-to-weight ratio**: Thrust divided by the rocket's weight at liftoff. Below about 5:1 a rocket leaves the pad sluggishly. _In the app:_ the **Thrust:weight** column of the design report's motor table, and the `Twr` column.

**Time step**: How large a slice of time the integrator takes. Smaller is more accurate and slower; the stepper shortens it further when the rocket is rotating fast. _In the app:_ Settings ▸ Simulation ▸ **Time step**, and the `dt` column. See **Integration**.

**Transition**: A part whose diameter changes from one end to the other, joining tubes of different sizes. A narrowing one at the tail is a **boattail**.

**Tube coupler**: A tube that fits inside two airframe tubes to join them.

**Tube fin**: A short tube mounted alongside the airframe as a fin. _In the app:_ **Tube fin set**.

**Tumbling**: Coming down end over end rather than under a device. It is slower than a ballistic descent and is what a rocket with no recovery device does. _In the app:_ the `TUMBLE` flight event. On the [MMRocket model](./settings.md#flight-model) a rocket whose CP stays behind its CG even broadside does not tumble: it comes down nose first, and much faster.

**Turbulence intensity**: Gust σ expressed as a percentage of the average wind, which is often the easier way to think about it. _In the app:_ **Turbulence intensity** in the launch conditions and in the wind-profile editor, where it and the standard deviation follow each other.

## U

**Units**: The units shown and typed. A **preference** per quantity sets the default; a **unit chip** beside a field overrides it for that field alone. Everything stored stays SI. _In the app:_ Settings ▸ Units, and the small unit control beside a value. See **SI units**.

## V

**Velocity**: Speed with a direction. **Vertical velocity** (`Vz`) is the up-and-down part alone; **lateral velocity** (`Vl`) is the sideways part.

## W

**WASM-GC / JS fallback**: The two forms OpenRocket's engine ships in. WebAssembly is the fast path essentially every current browser takes; the JavaScript build is the fallback for the rest. _In the app:_ the header says which one is running, or **astra** when AstraRocket's own engine (beta) is chosen in [Settings](./settings.md#engine).

**Weathercocking**: A stable rocket turning into the wind as it leaves the guide, which costs altitude and moves the landing point upwind. A low rail-exit velocity and a large stability margin both make it worse.

**Wind average / gusts**: The steady wind speed, and how much it varies about it. _In the app:_ the launch conditions, or a layered **wind profile** giving speed and direction at several altitudes.

## Z

**Zippering**: A parachute opening hard enough that its shock cord tears a slit along the airframe tube. The usual cause is deploying too fast. See **Deployment velocity**, **Opening shock**.

## File types

| Type                           | What it is                                                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `.ork`                         | OpenRocket's own design file. The app's primary format, read and written.                                                        |
| `.rkt`                         | RockSim's design file, read and written. Neither side is lossless; both say what they could not carry.                           |
| `.CDX1`                        | RASAero II's design file, written only.                                                                                          |
| `.csv`                         | Flight data, drag tables, the events table and the run table, and the design report's summary and parts list, for a spreadsheet. |
| `.eng`, `.rse`                 | Motor files (RASP and RockSim), read only, for a motor the catalog does not carry.                                               |
| `.stl`, `.3mf`, `.obj`, `.glb` | Geometry for 3D printing and CAD.                                                                                                |
| `.zip`                         | The whole rocket's printable parts, one file per part, when the 3MF export is set to do so.                                      |
| `.dxf`                         | 2D cut sheets for fins, centering rings and bulkheads.                                                                           |
| `.pdf`                         | The design report, with its 1:1 templates and the fin marking guide.                                                             |
| `.svg`, `.png`, `.jpg`         | The 2D schematic as a drawing or an image. PNG and JPG also snapshot the 3D view.                                                |
| `.kml`, `.gpx`                 | The flight path, for Google Earth and GPS tools. Waypoints also go to `.csv`.                                                    |
| `.mustache`                    | A flight-path export template, imported or downloaded.                                                                           |

## Symbols in plots and downloads

A flight-data export writes each column under its name, with its unit: **Time**, **Altitude**, **Velocity**, **Acceleration**, **Mass**, **Thrust**, **Drag**, **Mach**, **Stability margin**, **CP**, **CG** and **Angle of attack**, then the names below. The symbols are OpenRocket's short forms for those names, which the entries above use. The engine records every column; the app only labels them.

| Symbol                 | Name in the export                                                                |
| ---------------------- | --------------------------------------------------------------------------------- |
| `ha`                   | Altitude above sea level                                                          |
| `Vz`                   | Vertical velocity                                                                 |
| `Vl`                   | Lateral velocity                                                                  |
| `Az`                   | Vertical acceleration                                                             |
| `Al`                   | Lateral acceleration                                                              |
| `Ax`, `Ay`             | Acceleration to the East, Acceleration to the North                               |
| `Abx`, `Aby`, `Abz`    | X body acceleration, Y body acceleration, Z body acceleration                     |
| `Ac`                   | Coriolis acceleration                                                             |
| `g`                    | Gravitational acceleration                                                        |
| `Px`, `Py`             | Position East of launch, Position North of launch                                 |
| `Pl`                   | Lateral distance                                                                  |
| `θl`                   | Lateral direction                                                                 |
| `Φ`                    | Lateral orientation (azimuth)                                                     |
| `Θ`                    | Vertical orientation (zenith)                                                     |
| `dθ`, `dΨ`, `dΦ`       | Pitch rate (Y), Yaw rate (X), Roll rate (Z)                                       |
| `Vs`                   | Speed of sound                                                                    |
| `ρ`                    | Air density                                                                       |
| `P`                    | Air pressure                                                                      |
| `T`                    | Air temperature                                                                   |
| `Vw`, `θw`             | Wind velocity, Wind direction                                                     |
| `φ`, `λ`               | Latitude, Longitude                                                               |
| `Fta`                  | Thrust pressure correction                                                        |
| `Twr`                  | Thrust-to-weight ratio                                                            |
| `mp`                   | Motor mass                                                                        |
| `Cd`                   | Drag coefficient (CD)                                                             |
| `Cda`                  | Axial drag coefficient (CA)                                                       |
| `Cdf`                  | Friction drag coefficient (CD_friction)                                           |
| `Cdp`                  | Pressure drag coefficient (CD_pressure)                                           |
| `Cdb`                  | Base drag coefficient (CD_base)                                                   |
| `Cn`                   | Normal force coefficient (CN)                                                     |
| `CNα`                  | Normal force coefficient derivative (CNα)                                         |
| `Cθ`                   | Pitch moment coefficient (Cm)                                                     |
| `CτΦ`, `CτΨ`           | Roll moment coefficient, Yaw moment coefficient                                   |
| `Cτs`                  | Side force coefficient                                                            |
| `Ccm`                  | Corrective moment coefficient                                                     |
| `Cdm`                  | Damping moment coefficient                                                        |
| `Cdm_aero`, `Cdm_prop` | Damping moment coefficient (aerodynamic), Damping moment coefficient (propulsive) |
| `Cζθ`, `CζΦ`, `CζΨ`    | Pitch damping coefficient, Roll damping coefficient, Yaw damping coefficient      |
| `CfΦ`                  | Roll forcing coefficient                                                          |
| `ζ`                    | Damping ratio                                                                     |
| `ωn`                   | Natural frequency                                                                 |
| `Il`                   | Longitudinal moment of inertia                                                    |
| `Ir`                   | Rotational moment of inertia                                                      |
| `Ar`                   | Reference area                                                                    |
| `Lr`                   | Reference length                                                                  |
| `R`                    | Reynolds number                                                                   |
| `dt`                   | Simulation time step                                                              |
