---
title: "Overview"
sidebar_position: 1
slug: /
---

## What is AstraRocket?

**AstraRocket** is a browser-based app for designing model rockets and simulating their flights. It works on a phone as well as a desktop, and is built on the **OpenRocket physics engine**: the same simulation core used by the OpenRocket desktop program, compiled to run directly in your web browser.

What you can do with it:

- **Design**: build a rocket from components (nose cone, body tubes, fins, motor mount, recovery, …) and watch its **center of gravity, center of pressure, and stability** update live as you edit.
- **Simulate**: pick a motor, set your launch conditions, and run a full flight simulation. See apogee, max velocity/acceleration, and the whole flight profile as charts and a 3D trajectory.
- **Analyze**: drag and stability by Mach and by component, a ground track over satellite imagery, a 3D flight path you can play back and record as a video, the landing zone and what is under it, and a flight card to print.
- **Choose motors and optimize**: compare the catalog's motors, fly a set of candidates in one go, and let the optimizer tune the design's dimensions toward a goal.
- **Check things at the field**: **Benchtop** flies a rocket you have not designed, and the **Tools** tab answers quick questions (ejection charge, fin flutter, landing, parachute size) with no design at all.
- **Move files**: OpenRocket `.ork` and RockSim `.rkt` both ways, plus RASAero II, a PDF design report, 3D print files and flight data.

**[Getting Started](./getting-started.md#what-you-can-do)** has the short list with links to each page, and **[Features](./features.md)** has everything.

Everything runs **on your device**. There's no server, no account, and nothing is uploaded: your designs are kept in your browser, and the `.ork` files you import and export stay on your own disk.

> **There is no sync between devices, by design.** To have your rockets on another computer or your phone, and backed up, save them into a Google Drive, OneDrive, Dropbox or iCloud Drive folder: see **[Syncing your work](./syncing-your-work.md)**.

## How it relates to OpenRocket

AstraRocket is **not** a re-creation of OpenRocket's desktop app. It's a streamlined web interface over the **same physics core**:

- The aerodynamics (Extended Barrowman), mass/CG, and flight integration (RK6 by default, or RK4) are OpenRocket's own code, compiled to WebAssembly (with a JavaScript fallback).
- **Astra** _(beta)_, AstraRocket's own engine, can fly in its place, checked against OpenRocket on every figure. On Astra, the opt-in [MMRocket model](./settings.md#flight-model) swaps Extended Barrowman for mmrocket-sim's RASAero-style aerodynamics. See [Settings](./settings.md#engine).
- It opens and saves standard **`.ork`** files, so designs move both ways between AstraRocket and desktop OpenRocket.
- It does not have every desktop feature, and it has some desktop does not. The [comparison with OpenRocket](./comparison-openrocket.md) lists both.

For the underlying physics models, the [OpenRocket documentation](https://openrocket.readthedocs.io) is the reference. AstraRocket is an independent project and is not affiliated with OpenRocket.

## How this wiki is organized

- **Introduction**: this page, [Features](./features.md), [Technical Documentation](./technical-documentation.md) and the [FAQ](./faq.md).
- **Getting Started**: [what you can do, opening the app and your first rocket](./getting-started.md), [Syncing your work](./syncing-your-work.md), the [Settings](./settings.md), and [Offline use & installing](./offline-and-installing.md).
- **User Guide**: [designing](./designing-a-rocket.md), [motors](./motors.md), [flight configurations](./flight-configurations.md), [the views](./views-and-analysis.md), [simulating](./running-a-simulation.md), [custom expressions](./custom-expressions.md), [optimization](./optimization.md), [Benchtop](./benchtop.md), [tools](./tools.md), [files and exports](./files-and-exports.md), and [Safety](./safety.md).
- **Appendix**: the [Glossary](./glossary.md), and dated feature maps against [OpenRocket](./comparison-openrocket.md), [Astraea](./comparison-astraea.md), [RocketYard](./comparison-rocketyard.md), [ZenRockets](./comparison-zenrockets.md), [mmrocket-sim](./comparison-mmrocket-sim.md) and [ThrustCurve.org](./comparison-thrustcurve.md), including what each of them does that this does not.

:::warning Before you fly

A simulation is an estimate, not a promise. Before you fly anything you designed here, read **[Safety](./safety.md)**: how far to trust a result, what the model does not know (structural loads, parachute inflation, your motor on launch day, and fin flutter, which the [Fin flutter](./tools.md#fin-flutter) tool estimates on its own), and what to measure on the real rocket before trusting the margin.

:::
