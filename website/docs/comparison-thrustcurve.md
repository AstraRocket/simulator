---
title: "Compared with ThrustCurve.org"
sidebar_position: 21
---

import AppVersion from '@site/src/components/AppVersion';
import UpstreamPin from '@site/src/components/UpstreamPin';

:::info About this snapshot

Checked **2026-12-18**, comparing **AstraRocket <AppVersion />** (engine built from OpenRocket <UpstreamPin />) against **[ThrustCurve.org](https://www.thrustcurve.org)**, read from its menus, its Attribute Search and Match a Rocket forms, its motor guide and flight simulation help pages, and [its source code](https://github.com/JohnCoker/thrustcurve3) as of 2026-12-16.

:::

## Two different tools

ThrustCurve.org is the motor database: thrust curve files from the certifying bodies, the manufacturers and users, with search, motor pages and a quick motor guide. AstraRocket is a flight simulator, and its motor catalog is built from ThrustCurve.org's data. The two work together more than they compete: ThrustCurve.org is where the data comes from, and this app is where it gets flown.

## The motor data

The weekly catalog sync asks ThrustCurve.org for every motor, in production or not, and bundles each one's thrust curves with the app, so picking a motor works offline. 1,063 of the 1,156 motors have a curve; the other 93 have no curve published on ThrustCurve.org either. They are listed here for their specs but can't be flown unless you import an `.eng` or `.rse` file for them. A motor with several curves (certified, manufacturer, user) keeps them all, and the picker hides curves more than 95% similar to the one shown.

## Choosing a motor

ThrustCurve.org's **Match a Rocket** and this app's **[motor guide](./motors.md#motor-guide)** answer the same question: which motors suit this rocket.

| | ThrustCurve.org Match a Rocket | AstraRocket motor guide |
| --- | --- | --- |
| **The rocket** | Body diameter, dry weight, a drag coefficient (typed, or a finish preset from 0.3 to 1.0), motor mount diameter and the longest motor it takes. A saved rocket can also carry its CG and CP, clusters and adapters, or be built from an uploaded `.ork`, `.rkt` or `.CDX1`. | Your design: every part, with the engine's mass, CG and drag. |
| **The physics** | A quick simulation on the original RASP algorithms: one fixed drag coefficient, no wind, stopping at apogee. The air cools and gravity weakens with altitude. Transonic drag rise is not modeled, so a flight past Mach 0.9 is marked as likely too high. | The engine's full flight simulation (OpenRocket's, or Astra's): drag that changes with speed, wind and turbulence, the atmosphere, through recovery to landing. |
| **The launch** | Temperature, base altitude, guide length and a stable velocity. | The simulation's own launch conditions: rail or rod, site, weather and wind profile. |
| **Motors per run** | Every motor that fits and passes the filters. | Up to 8, ticked from the filtered list. |
| **Filters** | Impulse class, motor type, manufacturer, out of production, favorite motors. A saved rocket can take several values of each. | Impulse class, manufacturer, total impulse, diameter, fit (by the bore and the room ahead of the mount), plugged, sparky, source (catalog or imported), out of production, average and max thrust, burn time, weights, length, Isp, and thrust-to-weight for your rocket. |
| **Results** | Liftoff weight, thrust-to-weight, launch speed, max velocity, max acceleration, apogee, time to apogee, optimal delay, and each motor's max Mach. | Those, plus stability margin and thrust-to-weight at launcher exit, deployment and landing speeds, and each motor flown at the delay it offers nearest its best one. |
| **Safety** | Flags motors with too little initial thrust for the weight, with notes when the 5:1 ratio or minimum velocity could not be checked. On a saved rocket with its CG and CP, motors that leave it unstable at liftoff (the CG less than one caliber, or a tenth of the length, ahead of the CP) fail too. | The warnings a normal run gives: exit speed against your minimum, margin at exit, deployment speed, and the engine's flight warnings. NAR and Tripoli launch limits refuse a flight outright. |
| **Keeping a result** | | **Use** turns a row into a flight configuration and a simulation of it. |
| **Saved rockets** | Rockets saved to an account, from the form or an uploaded design file, and a list of other users' public rockets. | Designs saved in the browser's design library; share one by sending the `.ork`. |

## What ThrustCurve.org has

| ThrustCurve.org feature | Here |
| --- | --- |
| **Contributing motor data** (from a certifying body, a manufacturer or a user) | Not available. The app reads the data ThrustCurve.org publishes. |
| **TCtracer**, to trace a thrust curve from a graph image | Not available. Import an `.eng` or `.rse` file. |
| **Search/Download API** | Not available. The app works from the synced catalog. |
| **Search by flame, smoke, case, propellant, Class 1 (under 125 g), HazMat exempt and CSFM approved** | Not available, apart from sparky: the motor picker, the Motor Dashboard and the motor guides can keep only sparky motors or leave them out. The catalog does not carry the other fields; the propellant shows in a motor's detail. |
| **Search by motor type** (single use, reload, hybrid) | Not a filter. The type shows in a motor's detail and as a Motor Dashboard column. |
| **Most popular, recently viewed and latest updates** | A banner says when a refreshed catalog arrives, with how many motors are new and how many were removed. |
| **Certification, manufacturer and statistics pages** | Not available. The [Glossary](./glossary.md) covers the terms. |
| **Manufacturer file sets** to download | Not available. |
| **Accounts, saved and public rockets** | Not available. Nothing here needs an account. |
| **Every fitting motor in one guide run** | Up to 8 per run, picked from the filtered list. |
| **Your saved rockets on each motor's page** (which ones it fits, with a quick altitude and speed, and the design file to download with that motor in it, or to open in MMRocket Sim) | Not available. Open the `.ork`, `.rkt` or `.CDX1` here and pick the motor in the app, or fly candidates in the motor guide. |

## What AstraRocket has

| Feature | Notes |
| --- | --- |
| **Your actual design, flown** | The motor guide flies the design's own parts, recovery and launch conditions, not a diameter and a drag coefficient. |
| **No design, and still no drag coefficient** | The **[Benchtop](./benchtop.md)** takes what Match a Rocket takes, less the drag coefficient and plus the CG and fins, and flies it through the full engine, with a motor guide of its own. |
| **Results past apogee** | Deployment speed, landing speed and where it came down, with the engine's warnings for each motor. |
| **Each motor at a delay it offers** | Flown again at the charge nearest its best delay, so the deployment speed is the one that charge gives. |
| **Keeping a motor** | **Use** makes a configuration and a simulation from a guide row, as one undo step. |
| **Filters ThrustCurve.org's search does not have** | Total impulse, total and propellant weight, Isp, and thrust-to-weight worked out from your rocket, including the motors in other mounts and every motor in a cluster. |
| **Motor Dashboard** | Overlay thrust curves to compare them, or combine motors into one cluster curve. |
| **Imported motors fly** | An `.eng` or `.rse` file becomes a motor you can pick and fly, saved in the browser. |
| **Offline, with no account** | The catalog and its curves come with the app. |
