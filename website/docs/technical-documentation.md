---
title: "Technical Documentation"
sidebar_position: 3
---

By default AstraRocket runs **OpenRocket's own physics kernel**: the aerodynamics, mass/CG and flight integration are OpenRocket's code, not a reimplementation (see [Architecture & internals](https://github.com/AstraRocket/simulator/blob/HEAD/docs/ARCHITECTURE.md)). So for _how the physics works_, OpenRocket's own technical documentation is the reference, and nothing here restates it. The **Astra** engine _(beta)_ is AstraRocket's own reimplementation of the same models, checked against OpenRocket on every figure; its documents are listed [below](#what-is-specific-to-astrarocket).

## OpenRocket technical documentation

OpenRocket began as the Master's thesis of **Sampo Niskanen** at Helsinki University of Technology. The thesis was later extended and updated into the OpenRocket technical documentation, which is the authoritative description of the models the simulator uses: Barrowman and Extended Barrowman aerodynamics, drag build-up, mass and moment-of-inertia calculation, the flight simulation and its integrators, and recovery.

- **[OpenRocket technical documentation](https://github.com/openrocket/openrocket/releases/download/OpenRocket_technical_documentation-v13.05/OpenRocket_technical_documentation-v13.05.pdf)** (2013-05-10, PDF ~1.2 MB): the current document; start here.
- **[Development of an Open Source model rocket simulation software](https://github.com/openrocket/openrocket/releases/download/Development_of_an_Open_Source_model_rocket_simulation-thesis-v20090520/Development_of_an_Open_Source_model_rocket_simulation-thesis-v20090520.pdf)** (Master's thesis, 2009-05-20, PDF ~1.3 MB): the original work the documentation grew out of.

Both are linked from OpenRocket's [documentation page](https://openrocket.info/documentation.html).

> **Licensing.** The technical documentation is under a **Creative Commons Attribution-ShareAlike** license; the Master's thesis is under **Attribution-NonCommercial-NoDerivs**. They are OpenRocket's documents, not ours.

## User documentation

- **[OpenRocket user guide](https://openrocket.readthedocs.io)**: the desktop application's manual. Much of it describes desktop features AstraRocket does not have, but the sections on rocket design, stability and simulation parameters apply to the same underlying engine.

## Rocketry resources

OpenRocket's **[Resources wiki page](https://github.com/openrocket/openrocket/wiki/Resources)** collects the primary literature: Barrowman's original report and thesis, extensions to the Barrowman method, experimental rocket data, and related references.

## What is specific to AstraRocket

These documents are specific to AstraRocket:

- **[Architecture & internals](https://github.com/AstraRocket/simulator/blob/HEAD/docs/ARCHITECTURE.md)**: which parts of the OpenRocket core were extracted, the TeaVM compilation to WebAssembly and JavaScript, and the handful of compatibility patches applied to the kernel.
- **[The Astra engine](https://github.com/AstraRocket/engine-astra)**: AstraRocket's own engine, a Rust kernel compiled to WebAssembly, and how it is built and checked.
- **[Known differences from OpenRocket](https://github.com/AstraRocket/engine-astra/blob/HEAD/DIVERGENCE.md)**: every difference between Astra and desktop OpenRocket that is not a bug, with the reason and what it affects.
- **[mmrocket-sim reviews](https://github.com/AstraRocket/engine-astra/blob/HEAD/MMROCKET-SIM.md)**: what Astra's MMRocket model took from each mmrocket-sim review, and how.

AstraRocket is an independent project and is not affiliated with OpenRocket.
