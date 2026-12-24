---
title: "Tools"
sidebar_position: 12.5
---

The **Tools** tab holds quick answers that need no design: how much black powder an ejection charge needs, how fast a rocket's fins can fly, where it lands, how the motors in the catalog compare, and what size parachute it needs. They suit a rocket you have not modeled, or a quick check at the field. On a phone it is **🧰 Tools** on the bottom bar. Pick a tool from the row of tabs at the top. Each one keeps its inputs and its last result while you switch tools or tabs, until the page is reloaded.

Every tool here is an estimate, and says so. A rocket designed here gets better answers from its own simulation.

## Ejection charge {#ejection-charge}

The black powder that pressurizes a recovery bay enough to separate it.

- **Recovery bay.** The airframe's inside diameter, the bay's free length (bulkhead to bulkhead, less the coupler), and the target pressure above the outside air. It starts at 15 psi, where hobby practice usually starts.
- **Shear pins** (optional). The number of pins and the shear strength of one, from the pin's maker or your own test. Nylon pins vary by size, brand and batch, so there is no built-in figure.

The result gives the **black powder** for the target pressure. With pins, it also gives the **pressure to shear the pins** (their total strength spread over the bore) and the powder that reaches it, and warns when the target pressure is below that, since the bay would not separate.

The charge is the ideal gas law for FFFFg powder's combustion gas, which works out close to the familiar rule of 0.006 × D² × L grams at 15 psi, with D and L in inches. It does not count heat lost to the airframe, gas escaping past the coupler, powder that burns late, or the volume the recovery gear takes up. **Ground test every charge before it flies**, and add whatever margin the test shows you need.

## Fin flutter {#fin-flutter}

The speed at which a fin starts to flutter: a twisting oscillation that grows until the fin breaks. Compare it with how fast the flight goes.

- **Fin.** The root chord, the tip chord (blank or 0 for a pointed fin), the height from root to tip, and the thickness.
- **Material.** Pick the fin stock for a typical shear modulus, or type a measured or published one; typing a value switches the stock to **Custom**. The stock values are starting points: real fin stock varies by maker, layup and grain, and a printed fin by infill and print direction.
- **Fastest point of the flight.** The top speed, usually at burnout (a simulation's maximum velocity), and the altitude above the pad where it happens, with the site's elevation. Thinner air raises the flutter speed, so leaving the altitude blank gives the cautious answer.

The result gives the **flutter speed** and its Mach number there. With a top speed entered, it also gives the **margin**, the flutter speed divided by the top speed:

- **Below 1**: the flight goes faster than the fins' flutter speed.
- **1 to 1.25**: under it, but too close for an estimate this rough.
- **1.25 or more**: under it with room to spare.

The speed comes from NACA Technical Note 4197, the estimate hobby flutter calculators use. It treats the fin as a flat plate of even thickness clamped at the root, so edges shaped to an airfoil, fillets, tip-to-tip layups and through-the-wall tabs, all of which stiffen a real fin, are not counted. Treat the margin as one to keep, not a line to fly up to.

## Landing estimator {#landing-estimator}

Where a rocket comes down, from a launch site, a forecast hour, an apogee and descent rates. A designed rocket's simulation flies the whole flight, the way up included; see [where it landed](./views-and-analysis.md#where-it-landed) on the Landing view.

### Enter the flight {#enter-the-flight}

- **Launch site.** Pick a [saved location](./running-a-simulation.md#saved-locations), type the latitude and longitude, or use **Show on map** to pick the spot. Leave **Site elevation** blank to use the terrain model's height at the site.
- **When.** The date and the hour, in the site's local time. Dates from about three months back to 15 days ahead use the forecast, which has the wind at a range of heights. Earlier dates, back to 1940, use Open-Meteo's historical record, which has only the wind near the ground, so the whole descent drifts on that and the result says so.
- **Flight.** The apogee above the pad, then the recovery:
  - **Single**: one descent rate from apogee to the ground.
  - **Dual**: the drogue's rate from apogee down to the height the main opens, then the main's rate to the ground. The main has to open below apogee, and **Estimate landing** stays disabled until it does.

Press **Estimate landing**. It asks first and names the limit, because part of the data comes from a [free service with limited use](./settings.md#altimetercloud-key). The inputs and the last result stay while you switch tabs, until the page is reloaded.

### How it works {#how-it-works}

The estimator fetches the [Open-Meteo](./running-a-simulation.md#weather) forecast for the site, through the free service or [your key](./settings.md#open-meteo-key) if you have one. The descent starts at apogee straight above the pad and falls at the rates you entered. At each height it drifts with the forecast wind there, taken between the forecast's pressure levels.

The flight up is not modeled: no weathercocking and no drift on the way up. The rates are the ones you type, not ones worked out from a parachute.

**Terrain.** The estimator also fetches ground heights over an area around the drift, up to 30 km either side of the pad, and ends the descent where it meets the ground. A landing in a valley falls longer and drifts farther; one on a hillside stops sooner. If the ground heights cannot be fetched, the landing is on flat ground at the pad's height, and the result says so.

**The landing zone.** Besides the main estimate, the estimator flies many more descents to see how far the landing can move. Where NOAA's ensemble forecast covers the site and date, it uses that: 31 runs of the weather model, each an equally likely version of the day's wind. It shares **Flights** out over the winds, each at descent rates up to 10% either way of yours, rounded up where they do not divide evenly. **Flights** is the same remembered number as the Landing view's, and starts at 124, 4 under each wind. It then draws lines that hold 50%, 70% and 90% of the landings. The ensemble has a time every 3 hours, so the nearest to your hour is used, and the result says which. It covers Europe, North America, Australia and New Zealand, from a few months back to about ten days ahead.

Elsewhere, or when the ensemble cannot be fetched, the estimator flies 135 descents on changes of its own:

- each forecast hour from two before to two after the one you chose,
- the wind speed 20% either way,
- the wind direction 15° either way,
- the descent rates 10% either way.

The landing zone is then the 2σ ellipse around where they land. It is a spread, not a probability. An hour near the start or end of the forecast has fewer hours around it, so it flies fewer descents.

**Landings by hour.** The estimator also flies the main descent under the forecast for each hour from two before to two after the one you chose, with nothing else changed, to show what launching earlier or later does.

**2D and 3D.** **2D** and **3D**, in the corner of the map, switch between the plan from above and the descent over the [landscape](./views-and-analysis.md#landscape): the hills around the site, the descent as a line, a dashed line for the climb it assumes straight up from the pad, pins at the pad and the landing, and the same zone, hour flags and hazard colors. Drag to orbit and scroll to zoom. Picking **3D** turns on **Satellite** (unless you already chose a layer) and **Terrain**, and either can be turned off again. There is no rocket, playback or wind arrows here; for those, design the rocket and use the [Landing](./views-and-analysis.md#where-it-landed) view.

The 3D ground comes from finer height data than the estimate uses, so the line can end a little to one side of the chosen hour's flag. With the heights drawn 2×, 5× or 10× taller it can end well away from it. The estimate's own numbers do not change.

**Under the landings.** The estimator then looks up what is on the ground where the rocket may land, and gives the share of landings on each: water, roads, railways, power lines, trees of 3 m or taller, wind turbines (inside the rotor's reach) and ground steeper than 20°. The data comes from [AltimeterCloud](https://www.altimetercloud.com/), over a square of up to 10 km around the landings. It is a free service with limited use, which [your own free key](./settings.md#altimetercloud-key) raises.

- This is not a safety check. The maps can be out of date or miss things, so look at the site yourself.
- The maps are made of cells about 9 m across, and a cell with any water, road or line in it counts whole, so narrow ones read high.
- A kind the service has no complete data for here reads **no data**, not zero.
- When some landings fall outside the square, the result says how many it covers.

The ringed main landing flies on Open-Meteo's forecast and the zone on NOAA's ensemble. When the two disagree enough to put the ring outside the 90% line, the result says so: allow for both.

### Read the result {#read-the-result}

The map is seen from above, with the pad at the center, north up and range rings for scale. It shows the descent's path, a ring where it lands, a dot for each descent and the landing zone around them. Each hour's landing is labeled with its time, in white with the hour you chose in blue, inside a dashed outline of two standard deviations. **Landing zone** and **Landings by hour** under the map turn each on or off, and **Show hazards on the map** colors the ground by what is there, in the colors of the hazard list. Your choices are kept, and the **Landing** view's map shares them. The **None**, **Satellite** and **Street** buttons choose what is drawn underneath, the same as on the [ground track](./views-and-analysis.md#ground-track-after-a-simulation).

Beside the map, or below it on a smaller screen:

- **Lands at**: latitude and longitude.
- **Distance** and **Bearing from the pad**.
- **Descent time**: from apogee to the ground.
- **90% land within**: with the ensemble, the distance from the middle of the landings that holds 90% of them.
- **Landing zone (2σ)**: without it, the ellipse's size. A very tight spread has none drawn.
- **Ground at landing**: the ground's height there.
- **Date / time**: the forecast hour, in the site's time zone.

- **Hour**: each hour's landing, as distance and bearing from the pad.
- **Under the landings**: the share on each hazard, and on any of them.

The credits for Open-Meteo, AltimeterCloud and its sources are shown below them.

## Motor Dashboard {#motor-dashboard}

The same table as **Motor Dashboard** on the menu: every motor in the catalog, to sort and filter, with **Compare** and **Combine** for two or more selected motors. [Motors](./motors.md) covers its filters. Here it keeps its filters and selection while you switch tools or tabs; the one on the menu starts fresh each time it opens.

### Exhaust styles {#exhaust-styles}

**Exhaust styles** on the dashboard's title bar, here and on the menu, shows how the [3D flight path](./features.md) draws each motor's flame and smoke, one tile per style: an animated preview, what the style stands for, and every propellant in the motor catalog that uses it. **Back to list** returns to the table. The style is picked from the propellant's name as the catalog gives it:

- **Dark smoke**: Blackjack, Black Max, Dark Matter, Smoky Sam and their kin.
- **White smoke**: White Lightning and the other white propellants.
- **Blue flame**, **Red flame** and **Green flame**: Blue Thunder, Redline, Mojave Green and the other blues, reds and greens.
- **Fast and clean**: Warp 9, Vmax, Imax and other fast propellants.
- **Sparky**: metal-salt propellants such as Skidmark and Metalstorm, which throw sparks.
- **Black powder**: black powder motors, with a thick trail and a few sparks.
- **Hybrid**: a pale flame and almost no smoke.
- **Classic composite**: the orange flame for every other propellant, and for a motor whose propellant the catalog does not name.

A motor the catalog calls sparky adds sparks to whatever style it uses. Each motor's detail shows the same preview and names its style, and on the dashboard that name opens this view. It is a picture, not a measurement: real exhaust varies with the motor, the weather and the light.

## Parachute sizing {#parachute-sizing}

The canopy that lands a rocket at a chosen descent rate. Enter what comes down under the canopy (the rocket after its propellant has burned), the canopy's drag coefficient, and the site's elevation and temperature for the air density. Leave the temperature blank for the standard atmosphere at that elevation. Add a canopy diameter to see how fast that canopy comes down.

The result gives the diameter for the **main** band (15 to 20 ft/s) and the **drogue** band (50 to 75 ft/s), and for **your own descent rate** if you enter one. Each is rounded up to a whole centimeter or inch, whichever unit it is shown in, so it is a size you can buy or cut and lands a little slower than the rate, never faster. These come from the descent equation, the same one the parachute editor uses; see [sizing a parachute](./designing-a-rocket.md#sizing-a-parachute).

## Photo Studio {#photo-studio}

A picture of the design, as desktop OpenRocket's Photo Studio takes one: the rocket in its [3D appearance](./designing-a-rocket.md#appearance), decals included, posed against a sky, with its flame, smoke and sparks. Unlike the other tools it draws the open design, with the motors of the active simulation's flight configuration.

Drag the picture to turn the camera around the rocket, right-drag or Alt-drag to move the sun, and scroll to move the camera in or out. **Save image** saves a PNG at twice the size shown, and **Copy image** puts the same picture on the clipboard (where the browser allows it). The sun casts the rocket's shadows onto itself, fins on the tube and the tube on the fins, as in desktop. **Reset** puts every setting back to desktop's defaults. The settings are on three tabs, as in desktop:

- **Orientation**: the rocket's **Pitch**, **Yaw** and **Roll**, and **Advance**, which slides it along its length; the camera's **View azimuth**, **View altitude**, **View distance** and **Field of view**.
- **Environment**: the **Sunlight** color, **Light strength**, **Ambiance** (the light from everywhere at once), and the sun's **Light azimuth** and **Light altitude**. The **Background** is a **Solid color** (lower its opacity for a see-through PNG), a **Gradient** from a top color to a bottom one, or a **Sky image**: desktop's Mountains, Meadow, Stormy Days, Frozen Lake, Orbit and Miramar, each credited under the picture. A sky image is fetched the first time you pick it and kept for offline use. **Load background…** puts a picture of yours behind the rocket instead, cropped to fill the view, and **Remove** goes back to the chosen background type. It lasts until the page is reloaded and is not saved in the design or the `.ork`, since desktop has no such background.
- **Effects**: **Smoke**, **Flame** and **Sparks** at each motor's nozzle, with their colors, the smoke's opacity, the flame's aspect ratio and the sparks' concentration and weight, all sized by **Exhaust scale**. They are off when the flight configuration has no motors. **Motion blur** smears the rocket along its length, as if it were flying past, and leaves the sky sharp.

The settings are kept in this browser, not in the design, so every design is shot the same way until you change them. A `.ork` that holds desktop's Photo Studio settings keeps them when saved again, untouched. The framing, pose, light and background follow desktop's settings and formulas. The shading is this app's 3D look rather than desktop's renderer, and the flame, smoke and sparks are drawn this app's way at the sizes the settings ask for, so the two pictures match in framing, pose, light and background but not pixel for pixel.
