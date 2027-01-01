---
title: "Running a Simulation"
sidebar_position: 12
---

Simulations live on the **Simulations** tab: a table with one row per simulation. On a wide screen the selected simulation's editor sits in a column to the right of the table; on a phone it sits under the table. A simulation is a [flight configuration](./flight-configurations.md) (the motors, the recovery and the staging) flown under a set of launch conditions, so each row stores its own name, the configuration it flies, its conditions and its last result. You can keep **several named simulations** for one design (e.g. different motors or launch sites), **duplicate** one as a starting point, and delete them. The toolbar above the table holds **＋ New**, **Duplicate simulation** and the red **Delete simulation**. Duplicate and Delete act on every selected row, or on the current one when none is selected. Each copy goes right after the row it came from, and copies of several rows come out selected. Duplicate asks first when **Confirm duplication of simulations** is on, and Delete when **Confirm deletion of simulations** is on, both in [Settings ▸ Simulation](./settings.md#simulation-defaults) and both on by default. The workspace always keeps at least one simulation, so Delete is disabled when only one remains, or when every row is selected.

**Run outdated (N)** in the toolbar flies every simulation that has never run or whose result is outdated; N is how many that is. It ignores the checkboxes, and it is disabled when every simulation is up to date.

A row that has a result ends in a 📊 button, **View results**, which opens the Results tab on that simulation.

**Columns** in the toolbar chooses which columns the table shows, from every figure the results offer: apogee, the speeds, acceleration and Mach, Max-Q, max q·α, max roll rate, Cd at Max-Q, the lowest and highest margin in boost, the launcher-exit figures, max wind, rail length needed, the times, the optimum delay, deployment and landing speeds, and downrange distance. The table scrolls sideways when they do not fit. Drag a column heading onto another to move it there, or use the ◀ ▶ buttons beside it in the menu. A column you turn on goes last. **Name** can move but not hide. Your choice and order are remembered in this browser. Columns worked out from the flight samples (Max-Q, max q·α, max roll rate, Cd at Max-Q, the margins in boost, the exit time, thrust/weight, margin and angle, and downrange) stay blank for a simulation with only a summary from a file until it is run here.

Select rows as in a file list: click a row to pick it alone, **Ctrl+click** (**⌘+click** on a Mac) to add or drop a row, and **Shift+click** to pick every row from the current one to the one you click. The checkboxes do the same, for a touch screen. The selection chooses which rows **Run** flies, which rows **Duplicate** and **Delete** act on, and which rows the editor changes. With more than one selected, the editor says _Editing N selected simulations_, and a field you change is set on all of them, the configuration included. Names stay per simulation. A field where the selected simulations differ says so, and changing it sets them all to the new value.

**⬇ CSV** in the toolbar downloads the **run table**: every simulation as one row, with its configuration, motors, status and results (apogee, speeds, times, Max-Q, max q·α and max roll rate) in your units; max q·α is in your pressure unit times your angle unit, as its column header says. A simulation that has not flown is listed with its figures blank, and an outdated one is marked as such, since its figures describe the design before your latest edits.

## Pick what it flies

The picker at the top of the editor chooses which [flight configuration](./flight-configurations.md) the row flies, or every selected row; the motors it seats are spelled out underneath. The **Configuration** column in the table shows it but does not change it. **Edit motors…** opens the Configurations tab on that one.

Several rows can fly the same configuration, which is the point of having them: change a motor once and every flight that uses it is flagged for a re-run. Two rows that should fly different motors need two configurations, one for each.

## Set up the launch

Each simulation has its own launch configuration, grouped into cards:

- **Launch rail**, **Launch rod** or **Launcher**: length, angle from vertical, and direction (or "launch into the wind"). The card takes its name from the design's guides: rail buttons ride a rail, launch lugs ride a rod, and a design with neither, or both, says launcher. The same word is used in the results tiles, the flight events, the warnings and the report.
- **Launch site**: altitude, latitude, and longitude, plus [saved locations](#saved-locations) and a [map](#the-map).
- **Atmosphere**: ISA standard, or override temperature, pressure and humidity, or fill them and the wind from a [weather forecast](#weather). **Pressure** is the pressure _at the site_, not the sea-level figure weather apps and airport reports usually give. A typed pressure well above the standard pressure for the site's elevation gets an amber note under the field saying so, since that is what a sea-level figure looks like at a high field. The note never blocks a run, since the value may be correct.
- **Wind**: average speed, gusts (standard deviation), and direction; or a **multi-level** wind profile that varies with altitude.
- **Earth model**: flat, spherical, or WGS84 (affects long/high flights), and **Gravity**: WGS84 or **Constant**. Constant takes a **g** value.

New simulations start from your global [Settings](./settings.md) defaults.

### Compass {#compass}

The **Compass** card draws the setup two ways: from above, the rod and the pad wind on a compass rose, and from the side, the rod tipped toward or away from the wind. **View the pad in 3D** opens the pad itself. The wind's direction is where it blows **from**, and the rod's is where it **leans toward**.

**North: Magnetic** takes readings straight from a handheld compass. They are converted with the site's magnetic declination, from the World Magnetic Model 2025, worked out in the app with no connection, so it needs the site's latitude and longitude. Bearings are saved from true north either way.

### Saved locations

The launch site is a property of the **field**, not of a flight, so it does not have to be retyped every time. The row at the top of the Launch site card saves and recalls them:

- **🔍 Find a place** sets the site from a place name, a postal code, pasted coordinates or a map link. A name or postal code is looked up with Open-Meteo's place search, the same way the weather is fetched, and lists the matches with their elevation; choosing one sets latitude, longitude and elevation as one edit. Coordinates and map links from Google, Apple, OpenStreetMap or Bing are read in the app and never sent anywhere, and only the elevation at that point is looked up. When no elevation is found, as when you are offline, the elevation is left blank rather than kept from the previous site. A shortened link (`maps.app.goo.gl/…`) hides the place behind a redirect, so open it and paste the full address instead. Place names come from GeoNames, under CC BY 4.0.
- **💾 Save this location** stores the three site fields under a name. Saving under a name you already used updates that location instead of adding a second one you could not tell apart in the list.
- The **dropdown** applies a saved location's latitude, longitude and elevation. It is one ordinary edit, so it undoes like any other. It reads **Custom location** whenever the fields match no saved location, recognized from the numbers themselves, so it stays right whether you typed them, imported them from a `.ork` or used 📍 **Use my location**. Picking **Custom location** yourself returns the three site fields to your [Settings](./settings.md) launch defaults: the **Kennedy Space Center** unless you have changed them. Use it when you are somewhere new and would rather start from a known place than edit a saved location's numbers one at a time. The map has a place to open, and all three fields stay filled, so the run is never refused for a blank field. It is an ordinary edit too, so undo brings the old site back.
- **⚙ Manage saved locations** is a two-pane library: the locations on the left with their coordinates, so two fields with similar names can be told apart, and the selected one open on the right. The editor is the whole location (name, latitude, longitude, elevation and the map) because a mistyped coordinate is the thing you most often want to fix. **Save** writes it and leaves it selected, **Discard** puts it back as it was stored, and moving to another location with unsaved edits asks first. **Use** applies the selected location to the simulation you have open, and is refused while you have unsaved edits, since it applies a site you have _saved_. **New location** creates one by typing the numbers in. The same library is in the **menu → Launch Locations**, beside the Motor Dashboard, so you can look at your locations without first opening a simulation, and **New location** is the way to add one from there, where no launch fields are on screen to save from.

Elevation is shown and edited in whatever unit your **Launch site** card uses, so a field at 6,004 ft reads that way in both places. Latitude and longitude are always degrees, and both are required: 0°, 0° is a point in the Gulf of Guinea, not "unset". Beside each one, the unit names the hemisphere the sign puts the site in (**° N** or **° S**, **° E** or **° W**) as you type, so a dropped minus sign shows at once.

### The map

A latitude and longitude are hard to check by reading them, and a dropped minus sign moves a field to the other side of the world, so the site has a map: **🗺 Show on map** on the Launch site card opens it, and the location editor carries one beside its fields.

- **Satellite or street.** Satellite imagery is the default, because a club field usually shows on imagery and not on a street map. The street layer shows the roads and the nearby town. Both come from Esri's map services; the street layer is built on OpenStreetMap data and credits it. The app does not use OpenStreetMap's own tile servers. You can add your own free Esri key in **[Settings](./settings.md#esri-key)**; until you do, a note under the layer buttons says so.
- **Clicking the map sets the coordinates**, to four decimal places (about 10 m, the same precision 📍 Use my location writes). This is the only way to enter a field that has no published numbers, and it is one ordinary edit, so it undoes like any other. Drag to pan, scroll or use **+** / **−** to zoom; a drag never counts as a click.
- **Typing moves the pin**, so the map and the fields always show the same point.

Tiles you have already looked at are stored by the app, so a location you checked at home still draws at the field with no signal. A place you have never viewed cannot be drawn offline. The map says so and falls back to a coordinate grid, which still places the point by hemisphere. Tiles come from Esri, and only the ones for the area you are viewing are requested. See **[Offline & Installing](./offline-and-installing.md)**.

A location holds **only the site**. The launcher, the wind and the atmosphere change from day to day, so a location does not store them. Locations live in this browser on this device, like your custom motors and materials; nothing is uploaded.

### Weather from Open-Meteo {#weather}

**Get weather…** on the Atmosphere card fills the launch conditions from an [Open-Meteo](https://open-meteo.com/) forecast for the launch site. Set the site's latitude, longitude and elevation first, then pick a date and an hour in the site's own time and press **Fetch**.

The dialog shows what it found, each with a checkbox, and changes nothing until you press **Apply**:

- **Temperature**, **Pressure** and **Humidity** at the pad. The pressure is the pressure at the site's elevation, not the sea-level figure a weather report gives.
- **Wind**: the 10 m wind at the pad, the winds at 80, 120 and 180 m above it, and the wind at each of Open-Meteo's pressure levels higher up, written as a multi-level wind profile measured from sea level. The turbulence at the pad is estimated from the gusts, and the levels above it get 10%. The average wind fields are filled from the pad wind as well.
- **Atmosphere aloft**: temperature, pressure and humidity at each pressure level above the pad. With it applied, the flight uses this atmosphere instead of the ISA standard above the site. The Atmosphere card shows it as **Forecast atmosphere to** a height, with **Clear** to go back to the standard one.

Dates from about three months back to 15 days ahead use the forecast. Earlier dates, back to 1940, use Open-Meteo's historical record, which has surface values only, so the wind profile and the atmosphere aloft are not offered. When the site altitude and Open-Meteo's terrain height differ by more than 30 m, the dialog offers the terrain height as the site altitude, and the values it shows follow that choice.

The dialog says when the answer was fetched. An answer is reused for 30 minutes for the same place and dates, since the fastest forecast model publishes a new run once an hour; the dialog says when it was reused, and **Fetch fresh** asks Open-Meteo again anyway.

Below them, for the same hour, the dialog shows the forecast **cloud cover** (all levels, and low cloud) and the **visibility** (forecast dates only; the historical record has none). They are information for deciding whether to fly, not inputs: nothing in a flight reads them, so they have no checkbox and are never applied. The field's waiver and the RSO decide whether the sky is good enough.

A forecast is a model's estimate. Applying it is an ordinary edit that undoes like any other, and results flown under the old conditions show as outdated.

The Atmosphere card then says where the values came from, such as _Open-Meteo forecast for Oct 5, 2026, 12:00 PM MDT at 39.739°, -104.990°, fetched Oct 4, 2026, 9:14 AM MDT_, with Open-Meteo's credit, and adds a note when one of these is true:

- **Edited since it was applied**: a value the forecast filled has been changed.
- **The launch site has moved**: the latitude or longitude is no longer the place the forecast was for.
- **Fetched over 3 hours ago**: the forecast is for a time still ahead, and Open-Meteo has likely published a newer one.

**Refresh…** opens the dialog on the same date and hour with the same boxes checked and fetches at once; nothing changes until you press Apply. A refresh that brings back the same values leaves your results current. The record is saved with the simulation and in a `.ork`.

**The service.** Requests go from your browser to Open-Meteo only when you press Fetch, and carry the site's coordinates and elevation and the chosen date. They do not name this app or the site it is served from. Without an API key the app uses Open-Meteo's free service, which is for non-commercial use and has daily limits. If you have a paid Open-Meteo plan, enter its key in [Settings](./settings.md#open-meteo-key), at the bottom of the Atmosphere card on the Launch tab. The key is kept only in this browser and is never saved into a design or a `.ork`. Weather data is by Open-Meteo.com under CC BY 4.0, and the dialog credits it.

The forecast atmosphere is this app's addition. Desktop OpenRocket uses the ISA standard above the site, and a `.ork` saved here carries the levels as an extension that desktop OpenRocket skips.

## Custom aerodynamic data {#custom-aero}

A simulation can fly drag or stability figures you supply in place of the calculated ones, from CFD, a wind tunnel or another tool, as desktop OpenRocket 26.11 does. Under **Simulation options**, **Custom aerodynamic data** has a **Drag table** and a **Stability table**, each with **Upload CSV**, then **Replace** and **Remove** once one is in. **Show** lays the table out beneath it, and **Download** saves it as a CSV under the name it came with; that works for a table a desktop `.ork` brought in too, so you can take it out, edit it and upload it again. Each table belongs to the simulation it was uploaded to; a duplicate keeps it.

The file is a CSV whose first row names the columns:

- **Drag table**: `mach` and `cd`.
- **Stability table**: `mach`, `cn`, `cm` and `cp`.
- Either may add `aoa` (angle of attack, in degrees) when the values change with it.

`cd`, `cn` and `cm` are coefficients; `cp` is the center of pressure in **meters from the nose tip**. A `cp` in calibers or inches is read as meters without complaint and gives a wildly wrong stability, so check it.

Once a table is in, its row shows the span it covers, such as "Mach 0.3 to 2, AoA 0° to 10°". Past the end of a table, the flight keeps the table's last values, as desktop OpenRocket does. A flight that goes faster than the table's top Mach, or past its largest angle of attack before recovery, gets a warning on the Results tab, since the figures beyond that point are a guess. Starting below the table's first Mach is normal (every flight starts at Mach 0) and is not flagged.

A drag table gives one total drag coefficient. The flight counts all of it as friction drag, so in the flight chart the friction drag coefficient equals the total and pressure and base drag read 0; the chart says so when those are shown. The **Aerodynamic analysis** view always works from the design with Extended Barrowman, and says so when the active simulation flies a table.

A table not yet uploaded shows a short example of the format under its row. The picker takes `.csv`, `.txt` and `.dat` files.

Fields are separated by commas, semicolons or tabs, read off the first row; column names ignore case, spaces and underscores, and a line starting with `#` is a comment. Because the separator comes from the first row, a semicolon or tab file that opens with a comment is read as comma-separated, in desktop OpenRocket too; it is refused with that reason, so move the comment below the header. A file that does not fit is refused with the line and column at fault, and the simulation keeps what it had. The rules are desktop OpenRocket's, so a table it accepts is accepted here.

The table is saved inside the `.ork`, in the form desktop OpenRocket writes, so a file opened in either flies the same. A simulation flying a table carries a **Custom aero** tag in the simulations table, and its **Calculation method** names what the table replaces. A desktop file that only names its CSV by a path on that computer, with no copy inside, opens marked outdated with the path shown; upload that CSV to fly it here.

## Flight rules (Astra) {#flight-rules}

The **Flight rules (Astra)** card, below the simulation options, holds what only the [Astra engine](./settings.md#engine) flies. Astra is in beta. The card shows only on Astra: with an OpenRocket engine selected it is hidden, and OpenRocket flights ignore everything in it, so the flight is the same as without it.

- **Air start**: desktop OpenRocket's Air-start extension. The flight starts at the **start altitude** above the launch site, already moving at the **start speed** along the rocket. An empty Air-start from a desktop file starts at 100 m and 50 m/s, as desktop does.
- **Stop simulation**: desktop OpenRocket's Stop Simulation extension. The flight ends at the **stop time**, in whole seconds as desktop reads it, or after the **stop after steps** count, whichever comes first. Both always apply; desktop's defaults are 10 s and 5,000 steps.
- **Roll control**: desktop OpenRocket's Roll Control extension. From the **start time**, a PI controller turns the cant of the **fin set** you name (desktop finds it by its exact name) to hold the **target roll rate**, no faster than the **fin rate** and within the **largest fin angle**; a fin set turns at most 15°. **KP** and **KI** are its gains, and desktop's defaults are filled in. If no fin set has the name, the flight is refused.

All three are saved in the `.ork` exactly as desktop OpenRocket saves them, so a file that uses them flies the same in desktop and here on Astra. A file from desktop that has them opens with a note saying they run only on Astra; other desktop extensions, such as scripts, still run in no engine here.

**Event rules** are this app's own and are kept with the simulation, not in the `.ork`. Add one with **+ Stop**, **+ Ignite** or **+ Deploy**:

- **Stop the flight at** an event: the launch guide clearance, burnout, stage separation, apogee or a recovery deployment. Each stage's flight stops at its own first such event.
- **Ignite stage**: a stage above the one the rocket lifts off on (that one lights at launch, before any rule could act, so it is not offered): the stage's motors light when the altitude **rises above** or **drops below** a value, or the speed does, plus an optional delay. This is an air start for an upper stage, such as lighting a sustainer once the coast has slowed it to a set speed.
- **Deploy** a recovery device when the altitude or speed crosses a value, plus an optional delay.

A rule acts when the reading **crosses** its value after the rocket leaves the launch guide, once per flight: "speed drops below 50 m/s" waits for the rocket to go faster than that first, so it never fires on the pad. A rule for a stage or a recovery device **replaces** that stage's own ignition or that device's own deployment event, so what the rule says is what flies. If the part a rule names is deleted, the rule says so and the flight is refused until you pick another.

Changing anything on the card marks the simulation's Astra results outdated. Results flown on OpenRocket are not affected.

## Run it

Press **Run flight simulation**. The flight runs in a background **Web Worker**, so the interface stays responsive. While it computes (typically well under a second), the button reads **Cancel run** and the simulation's row shows **Running**. When it finishes, the **Results** tab opens with its **Summary**, **Flight Plots**, **3D path**, **Ground track**, **Landing**, **Environment** and **Flight card** views (see [Views & Analysis](./views-and-analysis.md)).

### When a run is refused

A flight that cannot be computed correctly is not flown. The Run button says why, naming the part, field or simulation at fault.

There are two kinds of problem, and they behave differently:

**Faults in the design** stop everything, because every simulation shares one rocket:

- **No motor mount**: nowhere to seat a motor. Add one (see [Designing a Rocket](./designing-a-rocket.md#motor-mount)).
- **A required dimension is zero**: the part is named, along with which of its dimensions. See [Required dimensions](./designing-a-rocket.md#required-dimensions).
- **The fin cant turns the root inside the body**: a fin set's **Cant angle** puts the front of its root chord inside the body tube. The fin set is named. Reduce the **Cant angle** or shorten the **Root chord**.

**Faults in one simulation** only skip that row. Select six and run them: the good ones fly, and the button tells you which are being left out and why.

- **No usable motor**: nothing loaded on the primary mount, or an imported `.ork` whose motor could not be matched to a thrust curve.
- **A required launch field is blank**: rail or rod length, rail or rod angle, site altitude, latitude or longitude, and, with single-level wind, wind speed and wind standard deviation (a wind profile replaces those two). These have no sensible default, so a blank one is named rather than guessed at.
- **Two wind levels at the same altitude**: the multi-level wind profile has two rows at one altitude. Change or remove one in the **Wind Profile Editor**.
- **Launch conditions outside the safety codes**: a launcher more than 30° from vertical for a model rocket or 20° for a high power one, or surface wind above 20 mph. See [Safety limits](#safety-limits) below.

The button is disabled only when _nothing_ selected can fly. Otherwise it stays enabled, counts the rows that will actually run, and names the ones it is skipping. A row that cannot fly does not stop the others.

### Safety limits

Launch conditions are checked against the **NAR** and **Tripoli** safety codes, and two fields do not accept values past them:

- **Launcher angle** (rail or rod): within **30°** of vertical for a model rocket, and within **20°** for a high power rocket.
- **Wind speed**: at or below **20 mph** (32 km/h).

Which angle applies depends on the flight configuration the simulation flies. It is high power when any motor has more than 160 N·s of total impulse or more than 80 N of average thrust, when the motors together hold more than 320 N·s or more than 125 g of propellant, or when the rocket weighs more than 1,500 g at liftoff; otherwise it is a model rocket. The hint under the angle field says which code applies. In Settings, where the defaults serve every configuration, the field stops at 30° and the hint states both limits.

The codes state these in imperial, so the metric figures the app shows are exact conversions rather than round numbers. The fields clamp as you type, and a `.ork` file that arrives outside them is listed in the import banner rather than quietly flown.

Only the wind **at the pad** is judged. On a multi-level profile that is the ground layer; winds aloft are not used to decide a launch, because nobody at the field measures them. Gust standard deviation is not checked either. The codes cover wind speed, and a mean inside the limit with gusts above it is a judgment call the app does not make.

These are flying limits, not modeling limits. They are about whether the launch should happen, so unlike your rocket's geometry, a file's values are not accepted as they stand. Out-of-limits conditions from a file are flagged, and the run is refused until they are brought inside.

These two checks are also the _only_ safety rules the app enforces. What the simulation does and does not model, and what to verify on the real rocket before you fly it, is in [Safety](./safety.md).

## Read the results

Running opens the **Results** tab on the flight you just ran, whether one simulation or a batch. It opens on **Summary**; to open another view, change **When a simulation finishes, open** in **Settings ▸ Simulation**.

On the Astra engine, **Run all models**, under the Run button and beside **Run** in the top bar, flies the picked simulation once with each aerodynamic model, all on the same wind. **Results ▸ Summary** then has a table of every figure: a line per model, and each one's difference from the simulation's own model. It takes the place of the summary cards, so it also has their verdicts, such as **Unstable** or **Too fast**. **Columns** on the card picks which figures show there and in the PDF's comparison; your choice is remembered in this browser. **Flight events compared** follows: each event once, with a line under it for each model's time, altitude, velocities and range, and the difference in parentheses. A model without that event has a blank line. Each model's own flight events come last, and the side panel still shows each model's cards. With one model turned on, Summary shows its cards again. No simulations are added to the list, and the simulation keeps its own model's flight as its result. The **Flight Plots**, **3D path**, **Ground track** and **Landing** views draw a line for each model, until you run the simulation again. In the 3D path both use the same boost, coast and descent colors, and the other model's path has a white edge. A button for each model, beside the Results view buttons, turns it on or off in all of them, and in what **⬇ CSV** and **⬇ PDF** save. All are on to start with, and at least one stays on. With the simulation's own model off, the other model's flight takes its place everywhere, including in new landing predictions; the **Drift** sweep, which flies the simulation's own model, is then not offered. The comparison is not saved with the design.

A **Before you fly** card heads the results: what these numbers are (estimates from a model, not a flight card), what the model never had (fin flutter, structural loads, parachute inflation and opening shock, your motor's behavior on launch day), and the reminder to weigh and balance the rocket you actually built and enter those as overrides before trusting the margin. It links to **[Safety](./safety.md)**. It comes before the numbers because you should know how far to trust them before you read them.

Click its heading to fold the explanation away. Folding asks you to acknowledge the notes first, because the folded state is remembered and the notes are not offered again in this browser. Canceling leaves the card open, and opening it again asks nothing. The heading itself never folds, so the warning glyph and the words stay above the numbers either way.

Under it, results are shown as tiles, in roughly chronological flight order, including:

- **Rail exit** (**Rod exit** or **Launcher exit**, after the design's guides): the speed as the rocket leaves the launcher, flagged if below your safety minimum
- **Static margin @ rail exit** (**@ rod exit** or **@ launcher exit**, after the design's guides): the stability margin in calibers at the moment the rocket leaves the guide, with the CP at that moment, marked stable, marginal, unstable or over-stable in the same bands as the Information strip. The Information strip's stability figure is for the rocket on the pad; this one uses the real speed and the partly burned motor.
- **Time at exit**, **thrust/weight at exit** and **angle of attack at exit**: when the rocket left the launcher, how hard the motor was pushing against its weight then, and the angle the airflow met it at. That angle is the weathercocking, flown with the run's own wind, and it is flagged above the usual 20° limit.
- **Max wind for 20°**: the steady wind that would turn the airflow 20° at the launcher-exit speed (that speed times tan 20°)
- **Rail length needed** (**Rod length needed** or **Launcher length needed**, after the design's guides): how long a launcher this rocket needs to leave it at your minimum exit speed from **Settings > Simulation**. The engine flies a short extra probe of the same rocket on a very long launcher to find it. It is flagged when it is longer than the launcher you set, or when no launcher is long enough because the motor burns out first.
- **Optimum delay**, with the delay the motor actually fired with under it, and **time to apogee**, which is empty for a flight that stopped while still climbing
- **Apogee** (max altitude) and **max velocity / acceleration / Mach**. A flight that stopped while the rocket was still climbing, cut off by **Max sim time** or by a failure, never reached an apogee: its last height is only the highest point on record, so the tile reads **Highest recorded** instead of **Apogee**, and so do the motor guides, the launch card and the reports.
- **Deploy velocity** (flagged if above your warning threshold; green when safely low). On a [dual-deployment](./designing-a-rocket.md#dual-deployment) design the flight engine judges the main and the drogue against their own thresholds instead, and reports a warning for each.
- **Landing**: the landing speed, its vertical and horizontal parts, and whether the rocket **Landed** with a recovery device open, came down with **No recovery deployed**, or did not land within the simulation's time. Then **Flight time** and **Downrange** distance
- **Max-Q**, the peak dynamic pressure over the whole flight. The engine does not record it, so it is derived from the air density and speed of sound the run already carries; it is the peak load the airframe has to withstand. A result with no stored air density reports no Max-Q rather than a zero.
- **Max q·α**, the largest dynamic pressure times angle of attack while the rocket still flies forward (up to the first deployment; without one, up to the highest point of the flight, so a motor that lights after a first apogee and carries the rocket higher is covered), in the Max q pressure unit times your angle unit (kPa·° or psi·°, for example). The side load on fins and couplers follows it. Derived the same way as Max-Q.
- **Max roll rate**, the fastest the rocket rolled during the flight, read from the engine's roll rate series.
- **Cd at Max-Q**, the drag coefficient at the peak dynamic pressure.
- **Min margin in boost** and **Max margin in boost**, the lowest and highest static margin from launcher exit to the last burnout, or to the end of forward flight if that comes first. A motor that burns out after a first apogee, with no device open yet, is covered.

### Plugged motors {#plugged-motors}

A plugged motor has no ejection charge. When every motor that could fire a part is plugged, that part never fires, and the Results tab raises a **Serious** warning naming it and the plugged motors' mounts:

- **A parachute or streamer set to deploy on the ejection charge.** A charge opens only the devices in its own motor's stage, booster or pod set, so a plugged motor elsewhere does not matter. The rocket can come down far too fast. Deploy it at apogee or at an altitude instead, or fly a motor with a delay.
- **An upper-stage motor set to Automatic or Ejection of stage below**, over a stage whose motors are all plugged. The rocket carries that motor up unburned. Set it to **Burnout of stage below**, or fly a motor with a delay under it. A stage with strap-on boosters below it is not checked.

The warning follows the flight itself: it appears only when the run shows the part did not deploy or the motor did not light, on either engine. The simulations table counts it with the other warnings. A result read from a file is not checked, because its events do not say which part they belong to. Before you fly, the motor's card in the [flight configuration](./flight-configurations.md#motors) gives the same caution.

### Saving the summary

**⬇ CSV** and **⬇ PDF**, under **Before you fly**, save every figure above with the flight events. The PDF is one page in the units the screen shows, on the paper set for the design report. The CSV starts with the figures, two label and value pairs a line, then the events table. After **Run all models**, both save every model: the PDF has both comparison tables, then a page per model, and the CSV has each model's figures, then one events table with a **Model** column. See **[Files & Exports](./files-and-exports.md#exporting-data)**.

### Flight events

In the **Summary** view, first in the Results views, the tiles fill the width and the **Flight events** table follows them. **Open full summary**, under the tiles in the side panel, opens it. The table is the flight as a list you can read down: one row per event, with the time it happened and the state of the rocket at that instant. The charts mark the same events as labels, which show only _when_ they happened.

Every event the engine raises is named, not just the five the charts label, including rail departure, ignition, stage separation and tumble, which the charts do not label. Each row carries the **altitude**, the **velocity** and its **vertical** and **horizontal** parts (a descent reads negative), and the **range**, how far over the ground from the pad, at its instant, in units you set from the column headers. These events add more figures on a second line:

- **Rail departure** (or rod or launcher departure, after the design's guides) gives the static margin, thrust-to-weight and angle of attack it left with.
- **Burnout** gives its Mach.
- **Max-Q** gives the dynamic pressure and the Mach at the peak.
- **Ejection charge** gives the delay it fired with: the time since the burnout before it.

A **recovery deployment** names the parachute that fired, so a dual-deploy drogue can be told apart from the main, and a clustered stage gets one row per motor rather than one for the stage. On a staged flight every stage is in the one table, tagged and interleaved on the single launch clock, because that is the order the flight happened in: a spent booster comes down while the sustainer is still coasting.

For the full time-history, open the **[Flight Plots and 3D-path views](./views-and-analysis.md)**. To save the numbers, see **[Files & Exports](./files-and-exports.md)**.

## Editing invalidates results

Changing the design does not delete a simulation's result. The numbers stay readable, and the simulation is marked **Outdated** in the table and on the Results tab, because they no longer describe the rocket. Press **Run** (or **Run outdated**) to bring them up to date. **Undo/redo** restores your design and simulation _inputs_ and keeps the current results; a result reads as outdated unless the restored inputs are the ones it was flown with.
