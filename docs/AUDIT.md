# AUDIT - `web/` engineering audit (AstraRocket)

<!-- cspell:ignore Kbf FCPXML unflips reflips Strg draglookup -->

Date: 2026-11-29. Branch `dev` at e80741c. Run per `docs/AUDIT_PROMPT.md`: ten parallel review agents, one per slice, with slices 1 and 3b split by subfolder because they were too large for one agent (1a `services/files` and `orkTree.ts`; 1b `services/{exports,storage,motors,materials,report,app}`; 2; 3a; 3b-i `components/{sim,report}`; 3b-ii `components/{common,config,design,layout,tools}`; 4; 4b; 5; 6). The coordinator then confirmed every MED claim against the source independently, and spot-checked the LOW findings that involve lost work. The engine audit (`docs/AUDIT_ENGINE.md`) and the duplication audit (`docs/AUDIT_DUPLICATION.md`) were not run in this audit.

Paths and line numbers are as of e80741c. If one does not match, search for the quoted expression.

## How to read this

- **VERIFIED** means the cited lines were read and the claim confirmed (against the Java, for a port). Every MED finding was confirmed a second time by the coordinator. **REPORTED** means an agent raised it with citations and it is plausible, but it was not confirmed that way.
- Severity follows the reporting bar in `docs/AUDIT_PROMPT.md`. LOW is reported only for security and correctness, and for gate gaps and test-only exports in the same form the previous runs used.
- Upkeep is listed after the defects and is not counted in them.

## Status

| Category                       | HIGH  | MED   | LOW    | Total  |
| ------------------------------ | ----- | ----- | ------ | ------ |
| 🔴 Security                    | 0     | 0     | 7      | 7      |
| 🟠 Architecture and tooling    | 0     | 1     | 12     | 13     |
| 🟡 Correctness, tests and a11y | 0     | 4     | 62     | 66     |
| 🟢 Dead code                   | 0     | 0     | 2      | 2      |
| **Total**                      | **0** | **5** | **83** | **88** |

No HIGH finding. No security finding at MED or above. F1 to F42 are the full audit; F43 to F72 are the change audit below; F73 to F76 are the change audit of the fix batch; F77 to F81 are the change audit of the second fix batch; F82 is the change audit of the duplication fix batch; F83 and F84 are the change audit of the landing and stage label batch; F85 and F86 are the change audit of the terrain, forecast map and stage branch batch; F87 is the change audit of the stability band batch; F88 is the change audit of the browser engine JVM semantics batch; the change audits of the stability band fix batch and of the stability wording batch added no finding. The counts include the findings marked fixed (F12, F13, F22, F25, F67, F74, F75, F76, F82, F83, F84, F85, F86, F87 and F88), so 73 are open. F37, F43 and F44 are marked fixed in part and stay open.

## Change audit (F43 to F72)

Run the same day per `docs/AUDIT_PROMPT_CHANGES.md`. **Substitution:** git was not used (the user's rule), so the change set is not `git diff` against a base. It is every tracked file whose modification time is after 2026-11-14 07:00, when the previous full audit wrote its report, found by file time with `node_modules`, `dist`, `build`, `.gradle`, `coverage`, `.git`, the ignored folders (`engine-java/bin`, `engine-java/.openrocket-build`, `website/.docusaurus`, `web/public/docs`, `web/test-results`), `engine-java/.openrocket-src`, `web/src/engine/vendor`, `web/public/engine`, `web/public/data` and the four audit reports written today left out. **917 files.** The 338 under `engine-java/` outside `src/api/` belong to the engine audit (`docs/AUDIT_ENGINE.md`, run today) and were skipped. The other **579** (including the 5 changed bridge files in `engine-java/src/api/`) were mapped to slices and read by eleven parallel agents: 1a files, 1b exports and storage, 2, 3a, 3b sim, 3b rest, 4 with design and parts, 4b flight with the bridge, 5, 6, and the user docs under `website/` with their Spanish twins. Without a diff, "changed" means the file as it is now; what each change altered inside a file was not visible.

The two MED findings (F43, F44) and every security finding (F45 to F49) were confirmed against the source by the coordinator. Findings already in F1 to F42 were not repeated. **No finding of F1 to F42 was found fixed.** One correction to F7: `noEmDash.test.ts:70` (`top(web.slice(0, -1), ...)`) does read `web/compatibility.html`; it is still outside cspell and the comment-history gate.

**Gates (the "Gates" paragraph of `docs/AUDIT_PROMPT_CHANGES.md`): none run in this audit**, by the user's rule. Not run: `npm run test:quick` in `web/`; `npx playwright test` (full, no shards); `npm run audit` in `web/` (required: the change touches `services/files`, `services/design`, `tree`, `engine` and `engine-java`); `npm run audit` in `engine-java/` (required: the change touches `engine-java/src/api/`). Today's known result: `npm run audit` in `web/` failed at coverage (F2) with all 9045 unit tests passing, so its `repo`, `samples`, `desktop` and `fields` steps did not run and no writer change in this set (F44, F56, F57) has a desktop check.

## Change audit of the fix batch (F73 to F76)

Run the same day per `docs/AUDIT_PROMPT_CHANGES.md` on the batch that closes S1 and S2 (`docs/AUDIT_SECURITY.md`, now SEC-14 and SEC-15) and D1, D2, D3, D5, D10 and D96 (`docs/AUDIT_DUPLICATION.md`). Git was not used; the change set was given by the person running it: `services/motors/motorDb.ts`, `services/design/finImage.ts`, `components/design/FreeformFinActions.tsx`, the ten locale files (`freeform.imageTooComplex`), `components/canvas/charts/flightChartTraces.ts`, `services/flight/simulations.ts` (`copySim`), `state/simSlice.ts`, `state/motorGuideSlice.ts`, `services/exports/videoMarkers.ts`, `components/canvas/flight3d/flightScene.ts`, `components/canvas/flight3d/FlightPath3D.tsx`, `services/storage/photoPrefs.ts`, `services/storage/storageKeys.ts`, their eight tests, `SECURITY.md`, `docs/AUDIT_SECURITY.md` and `docs/AUDIT_DUPLICATION.md`. Each was read whole, with every caller and callee of a changed export found by grep in `web/src` and `engine-java/src/api` (none in the bridge). One reviewer, no agents. The fin trace was timed on a scratch copy of `finImage.ts` under Node (no repo test was run).

**Claimed fixes.**

| Finding | Judged | Why |
| ------- | ------ | --- |
| S1 (SEC-14) | Complete | `matchCatalogMotor` (`motorDb.ts:275`) refuses past 256 characters before `shrink` runs; its two callers (`loadOrk.ts:185`, `exportMotors.ts:66`) both go through it, and the other designation paths (`removeDelay`, `norm`, the note text) are linear. The longest catalog designation or code is 19 characters. The test feeds the hostile input with a 1 s bound, and the old code takes minutes. |
| S2 (SEC-15) | Complete for the comb, with F73 left open | The distinct-pixel cap (`finImage.ts:58-78`, 20,000) refuses the comb, and the only caller is `FreeformFinActions.tsx:82`. A fin filling the largest image meets about 3,600 pixels and a jagged edge under 1,000, so no realistic image is refused; the slowest comb under the cap took 0.4 s. A one-row image still runs to the step limit (F73). |
| D1 | Complete | `scope` on the three metas (`flightChartTraces.ts:59, :93, :110`) matches `SimSummary.tsx`'s scopes; every reader (`FlightChartPanel`, `FlightXYPanel`, `useCrosshairAnnouncement`) goes through `traceScale`, `traceOffset` and `traceUnit`. The test's factors are the unit definitions (standard gravity, the psi, one rpm), and it fails without the scopes. |
| D2 | Complete | `copySim` (`simulations.ts:205-211`) is used by both `duplicateSims` and `promoteGuideRow`; no other path copies a simulation. The test fails without `xmlExtra`. |
| D3 (and F25) | Complete | `videoMarkers.ts:3` imports `escapeXml`; no other hand-written XML escaper is left in `web/src`. The test fails on the old escaper. |
| D5 | Complete | `flightStageNames` (`flightScene.ts:167-173`) uses `stageLabel`; no other hand-written `flight.stageN` call is left. The test fails with the old expression on a padded and a default name. |
| D10 | Fixed, no test that fails without it (F74) | `FlightPath3D.tsx:86, :156` read `selectDesignName`, and `useFlightRecorder` reads the naming at save time. The helper's test repeats the helper's own expression. |
| D96 (and F22) | Fixed for production; the channel half has no test (F75), and an old-build tab can still lose settings (F76) | `photoPrefs.ts:8-23`. Blocked storage reads defaults with nothing written; a failed write keeps the old key and retries on the next load; a second tab on the same build reads the moved key. |

**Gates.** Run by the person after these changes: `npm run test:quick` passed (755 files, 9230 tests); `format:check`, `spell`, `knip`, `dupes` and the repo checks (`REPO_CHECKS=1 tests/repo`) passed; the web audit's `samples` (20 tests), `desktop` (0 new warnings, 2 known, 0 stale), `fields` (0 new differences, 51 known, 0 stale) and `helpers` steps passed. **Not run:** `npx playwright test` (full), and `npm run audit` in `engine-java/` (not touched). No fix test was run on the code before its fix, so "fails without the fix" was judged by reading.

## Change audit of the second fix batch (F77 to F81)

Run the same day per `docs/AUDIT_PROMPT_CHANGES.md` on the batch that closes F12, F13, F43 and F44. Git was not used; the change set was given by the person running it: `services/flight/optimizer/optPoint.ts`; `components/design/{MaterialEditor,CustomMaterialForm,MaterialPicker,DensityInput,ShearModulusInput}.tsx`, `useCustomMaterialForm.ts` and `components/common/FieldUnitInput.tsx`; `services/design/{engineTree,buildRocket}.ts`, `services/flight/{powerClass,flightConfigs,runnability,launchDocs}.ts`, `components/canvas/useRecoveryMass.ts`, `RecoverySizingReadout.tsx`, `RecoveryChargesCard.tsx` and `services/report/reportModel.ts`; `services/files/{rktExport,rasaeroExport,onshapeExport}.ts`, `state/exportSlice.ts`, the ten locale files and `files-and-exports.md` with its Spanish twin; their tests and `tests/testing/ignoredMount.ts`. Each was read whole, with what calls every changed export, and what it calls, found by grep in `web/src` and `engine-java/src/api` (the bridge's `getComponentInfo` and `setStageActiveById` were read for what an id outside the build does). One reviewer, no agents.

**Claimed fixes.**

| Finding | Judged | Why |
| ------- | ------ | --- |
| F12 | Complete | `evaluateOptPoint` (`optPoint.ts:15-25`) reads a `'static'` build when the hack is on and sets `options.rogersKbf` before `staticInfo()`; `runOptimizer` always passes a boolean (`effectivePrefs`, the settings migration makes it one), and no `.ork` reader or writer carries a per-simulation `rogersKbf`, so the optimizer and the Design tab (`computeStaticInfo`, main-thread flag) agree in all four combinations. With the hack off the read build is the `'flight'` build as before, and with it on the flight is a fresh `'flight'` build, so flights flown are unchanged. The expected values come from `computeStaticInfo` with the kernel flag set; the elliptical fins make Kbf move the CP. |
| F13 | Complete | Both drafts hold SI (`MaterialEditor.tsx:50`, `useCustomMaterialForm.ts:33`) and every box goes through `FieldUnitInput`. `NumberInput` keeps the typed text while focused, so a per-keystroke `toSi` changes only what is stored; density has no lower limit and its 30,000 kg/m³ cap only bites on a value already out of range; the dirty and unchanged checks compare `fu.fmt`, so a unit switch alone neither dirties the editor nor rounds the stored density. No other draft held in a display unit was found (grep for `useState` seeded with `toUi`). One drifted copy of `onSi` (upkeep). |
| F43 | Fixed at the named sites; siblings open (F77 to F80) | `seatedMotors`, `flyingNodes`, `designBlocker`, `launchDocs`, `computeStaticInfo`'s failure path, the charges card, the report's charges, bays and motors and both recovery estimates now skip ignored parts, and `liftoffFor` follows through `seatedMotors`. Still counting an ignored part: the flutter check (F78), the motor guide's mount (F79), the printed parts list (F80), and every stage-by-stage weighing when a parallel stage is ignored (F77, the report's loaded masses among them). The two left on purpose: the Recovery Bays pane edits design parts and has no desktop counterpart, so its reason holds; the configuration label's reason holds for ignore, since desktop has no ignore, but desktop's own label leaves a grounded stage out, which is F81. |
| F44 | Fixed except for an ignored parallel stage (F77) | All three writers start from `withoutIgnored` and note each outermost ignored part; the test compares each file with the same design's parts deleted and the written weights, CG and CP with the kernel build. With a parallel stage ignored, the multi-stage `.CDX1` export fails and the `.rkt` loses its stage overrides (F77). No other export pairs written shape with written weights: the printable, template and mesh exports carry no weights, and the `.ork` keeps the flag. |

**Gates.** Run by the person after these changes: `npm run test:quick` passed (758 files, 9262 tests) before the last small refactor (`DensityInput` and `FieldUnitInput`); after it, the 92 affected test files (896 tests), `typecheck`, `eslint`, `format:check`, `spell`, `knip`, `dupes` and the repo checks passed; the web audit's `samples` (20 tests), `desktop` (0 new warnings, 2 known, 0 stale), `fields` (0 new differences, 51 known, 0 stale) and `helpers` steps passed. **Not run:** `npx playwright test` (full), a full `npm run test:quick` after the refactor, and `npm run audit` in `engine-java/` (not touched). No gate was run in this audit; the Status paragraphs say each fix test was run on the old code, which was judged by reading here.

## Change audit of the duplication fix batch (F82)

Run the same day per `docs/AUDIT_PROMPT_CHANGES.md` on the batch that closes D4, D6, D8, D9, D11, D12, D13, D21, D22 and D23 (`docs/AUDIT_DUPLICATION.md`). Git was not used; the change set was given by the person running it: `services/flight/{isa,finFlutter,recoverySizing,windLevels,bearing,simulations}.ts`, `services/files/ork/{exportSimulation,exportParts,importTags}.ts`, `services/files/{loadOrk,rktImport,importNote,onshapeExport}.ts`, `services/files/rasaero/launchSite.ts`, `components/sim/{simColumns.ts,SimSummary.tsx,MotorGuideDialog.tsx,optimizerFigures.ts}`, `services/exports/csvExport.ts`, `prefs/{units,useUnits}.ts`, `components/config/{configColumns,ConfigEditor,DeploymentSection,SeparationSection,OtherMountsOffer}.tsx` with `partName.ts` and `configs.partNumbered` removed, `components/canvas/{schematicParts.tsx,aftScene.ts}`, `services/design/motorBlocked.ts`, `services/materials/materialTypes.ts`, `services/storage/settings.ts`, their tests and `docs/AUDIT_DUPLICATION.md`. Each was read whole, with every caller and callee of a changed export found by grep in `web/src` and `engine-java/src/api` (none in the bridge; its blank-atmosphere fill and rod direction were read). The files as they were before the batch were read from the `web/coverage/lcov-report` copies written earlier the same day, which predate every file of the batch. One reviewer, no agents.

**Claimed fixes.**

| Finding | Judged | Why |
| ------- | ------ | --- |
| D4 | Complete for parts; stage labels now drift (D171) | The four citations hold at the pinned build: `RocketComponent.java:202` (`this.name = getComponentName()`), `:372-377` (`toString` gives the type name for an empty name), `FlightConfigurableTableModel.java:109` (`d.toString()`) and `GeneralOptimizationDialog.java:1365` (`getRelatedObject().toString() + ": " + ...`), the last two in `engine-java/.openrocket-build/swing`. Every part label in `web/src` goes through `partLabel` (about 40 callers grepped); flight events name parts through `componentName`, the kernel's type name; no CSV header, report or note numbers a part. The `.rkt` export's `#n` cluster and pod copies (`rktExport.ts:452, :479`) mirror `InnerBodyTubeDTO.java:133`. But the configuration views also label stages, which `stageLabel` numbers everywhere else (D171). |
| D6 | Complete | `fairingShape` projects by `Math.cos(turn)` as `lugShape` does and `drawFairing` adds `turn`; the 3D view already places it through the pod's `at.xform`. The only other fairing reader, `components/canvas/schematic/schematicLayout.ts:171`, is a radial extent. F37's 3D box is left. |
| D8 (and F67) | Fixed at both named copies; siblings open (F82) | `flightFigures` (`simColumns.ts:59-76`) gates downrange on `summary.groundHitVelocity` and `SimSummary` reads it. Compared with the pre-batch `SimSummary`: rail-exit time, margin, TWR and AoA (the absolute value moved into `flightFigures`, the 20° tone and status compare the same), max q, max q·α and max roll take the same values under the same gates (`!= null` on the figure where the old code tested the object). The Environment landing panel, the Ground track, the drift sweep and the forecast hours still take an unlanded flight's last point as its landing (F82). |
| D9 | Complete | Every note producer that passes a number rounds it: `motorTooWide` (`roundTo(..., 1)`, `loadOrk.ts:244-245`), `rktParachuteArea` (`roundTo(..., 1)`, `rktImport.ts:517-518`), `rktShapeParameter` (`toPrecision(4)`, `:218`), and counts (`finPointsUnreadable`, `finPointsCapped`, `configsNoMotors`, `strayConfigs`, `docMaterialsSkipped`, `rktNewerVersion`'s `supported`). Versions and raw file values stay strings. Nothing prints more digits than before; an integer of 1,000 or more now takes the locale's grouping separator (`finPointsCapped` reads "10,000"). |
| D11, D21 | Complete | Each constant against the Java: `R_AIR` 287.053 (`AtmosphericConditions.java:16`), 288.15 K and 101325 Pa (`ExtendedISAModel.java:42, :45`, the fill the bridge applies to a blank, `OpenRocketEngine.java:1471-1472`, not `AtmosphericConditions.STANDARD_TEMPERATURE` 293.15), G 9.80665 (`:51`, `motorMath.G0`), Earth radius 6356766 (`:54`), the layers and temperatures (`:60, :65`), and the Mach speed (`AtmosphericConditions.java:172-173`). A grep for the constants, `GAMMA` and a square-root speed of sound finds no other copy; `recoverySizing.ts:56` `toGeopotential` is the inverse of `geometricFromGeopotential`, with no second copy. The flutter cases fail on the old `GAMMA` formula; the `.ork` writer case passes either way (same numbers), as a consolidation's test may. |
| D12 | Complete | `centersOf` is `placementOffsets` for every obstacle and seat, which for a coupler is `RingComponent`'s shift (`RingComponent.java:128-129, :173-174`); bulkheads, blocks and rings read the same as before, inner tubes take the same cluster default. No other reader puts a coupler on the axis. |
| D13 | Complete | All five sites call `shearModulusOf`. The UI writers that drop 0 by truthiness (`MaterialEditor.tsx:52, :63`, `useCustomMaterialForm.ts:46, :52`, `DefaultMaterials.tsx:22`, `MyMaterialsDialog.tsx:66`, `materialEdits.ts:42`, `materials.ts:49`) change what desktop reads only through `MaterialSetter.java:94-97`: an absent attribute takes a database material's modulus, `shearModulus="0"` keeps 0. Reaching that needs a file that states 0 on a database material and then a material edit in the app; the kernel does not fly the modulus and the flutter check treats 0 and absent alike. Not reported. |
| D22 | Complete for the reduction; F16 still open | `SimulationOptions.getLaunchRodDirection` (`:158-169`) reduces the wind direction into the wind and returns the rod direction its setter reduced (`:171-172`); the multi-level direction is already in [0, 2π) (`MultiLevelPinkNoiseWindModel.java:152-157`). `rodHeadingDeg` applies `norm360` to both; the wind-level path was already reduced through `windFrom` and `bearingFromPad`, so the test's single-wind cases cover the only path that changed (the fixed rod at -160° fails at `simConditions` on the old code). The `.ork` writer keeps the stored value, which desktop reduces on load. With AGL levels the rod still aims at a different wind than desktop (F16), and `windLevels.ts:96-99` repeats F16's comment (upkeep). |
| D23 | Complete | `qAlphaFactor` is the old `pres.f * ang.f` and `toUi(v) * factor('angle')` (no pressure or angle unit has an offset); the tile, column and CSV use it. |

**Gates.** Run by the person after these changes: `npm run test:quick` passed (766 files, 9327 tests, typecheck and lint included); `format:check`, `spell`, `knip`, `dupes` and the repo checks passed; the web audit's `samples` (20 tests), `desktop` (0 new warnings, 2 known, 0 stale), `fields` (0 new differences, 51 known, 0 stale) and `helpers` steps passed. **Not run:** `npx playwright test` (full), and `npm run audit` in `engine-java/` (not touched). No gate or test was run in this audit, and no fix test was run on the code before its fix, so "fails without the fix" was judged by reading.

## Change audit of the landing and stage label batch (F83, F84)

Run the same day per `docs/AUDIT_PROMPT_CHANGES.md` on the batch that closes F82 and D171 (`docs/AUDIT_DUPLICATION.md`). Git was not used; the change set was given by the person running it: `services/flight/groundTrack.ts` (`landedPoint`; `groundTrackLine` takes `{ events, series }`), `components/sim/simColumns.ts`, `components/canvas/{EnvironmentLanding,FlightTerrainParts,GroundTrack}.tsx`, `state/driftSweepSlice.ts`, `services/flight/forecastHours.ts`, the `flight.notLanded` key in the ten locale files, `components/config/{configColumns,SeparationSection}.tsx`, the new `tests/services/flight/landedPoint.kernel.test.tsx` and `tests/testing/chuteFlight.ts`, `unnamedPartLabel.test.tsx`, `simDownrange.kernel.test.tsx`, and the fixtures given a `GROUND_HIT` (`EnvironmentLanding`, `EnvironmentView`, `GroundTrack`, `groundTrack`, `driftSweep`, `forecastHours`, `SimSummary`, `simColumnReadings`). Each was read whole, with every caller and callee of a changed export found by grep in `web/src` and `engine-java/src/api`; the bridge's `flightDataToJson`, `appendEvents` and `appendBranchSeries` (`OpenRocketEngine.java:1652-1829`), `FlightData.calculateInterestingValues` (`FlightData.java:199-249`), `MathUtil.interpolate` (`MathUtil.java:332-369`), the engine's branch loop, ground hit and stage separation (`BasicEventSimulationEngine.java:142-192, :284-286, :559-617`), the kernel's stage numbering (`Rocket.java:706-713`, `RocketComponent.java:2323-2332`, `FlightConfiguration.java:189-206`) and desktop's `LandingDistanceParameter` and `SimulationBasedParameter` (`engine-java/.openrocket-src`) were read. One reviewer, no agents.

**Claimed fixes.**

| Finding | Judged | Why |
| ------- | ------ | --- |
| F82 | Complete at the five named sites and the tile and table; its two "left" items are F83 and F84 | `grep landingPoint` finds only `optGoals.ts:67`, which matches desktop: `LandingDistanceParameter.getResultValue` is `getBranch(0).getLast(TYPE_POSITION_XY)` after `SimulationBasedParameter.computeValue` runs the flight to its end, landed or not. Every other last-point read of a landing (`EnvironmentLanding.tsx:66, :124`, `FlightTerrainParts.tsx:124`, `groundTrack.ts:92`, `driftSweepSlice.ts:87`, `forecastHours.ts:94`, `simColumns.ts:63`) goes through the `GROUND_HIT` gate; `landingLatLon` is read only beside a landed point; the KML export (`buildModel.ts:401`), the 3D director and the terrain track already read `GROUND_HIT`. `useStageTraces` carries each branch's events, so the Ground track's gate sees them. The bridge writes every branch's events whatever `series` asks for (`appendEvents` sits outside the `fullSeries` test), so the summary-only sweep runs need nothing added. Moving `flightFigures` from `summary.groundHitVelocity` to branch 0's own `GROUND_HIT` cannot change a kernel flight: the top-level `events` are branch 0's (`OpenRocketEngine.java:1675`), and `groundHitVelocity` is set only from that same event, interpolated at its time (`FlightData.java:203, :244-247`), which is the branch's last step after liftoff, so the interpolation has its samples. A flight landing on terrain above the pad is not shown as not landed: the kernel flies to the pad's level and records `GROUND_HIT` there, and the terrain only shortens the drawn path, except when that extra descent runs past Max sim time (F83). The kernel test takes its expected points and ground hits from the kernel's own series and events. The fixtures given a `GROUND_HIT` were landed flights before and still test the same readings; one test lost its subject (upkeep). The locale strings name each language's Max sim time label (`settings.maxTime`) except Spanish, which spells out the abbreviation (upkeep). |
| D171 | Incomplete (`docs/AUDIT_DUPLICATION.md`, D171) | The table column and the separation card follow `stageLabel` by `findStages` index, and with parallel stages the kernel's branches still come out in that order. But a stage ahead that flies no branch of its own shifts every flight view's number and not the configuration's, and the Recovery Bays pane still reads "Stage" for each unnamed stage. |

**Gates.** Run by the person after these changes: `npm run test:quick` passed (767 files, 9364 tests, typecheck and lint included); `format:check`, `spell`, `knip`, `dupes` and the repo checks passed. **Not run:** `npx playwright test` (full); the web audit's `samples`, `desktop` and `fields` steps (no file writer or importer changed); `npm run audit` in `engine-java/` (not touched). No gate or test was run in this audit, and no fix test was run on the code before its fix, so "fails without the fix" was judged by reading.

## Change audit of the terrain, forecast map and stage branch batch (F85, F86)

Run the same day per `docs/AUDIT_PROMPT_CHANGES.md` on the batch that closes F83, F84 and the two gaps left in D171 (`docs/AUDIT_DUPLICATION.md`). Git was not used; the change set was given by the person running it: `components/canvas/{terrainTrack.ts,flightScene.ts,FlightTerrainParts.tsx}` (`rowsOnTerrain` returns `metTerrain`); `components/common/map/LandingMap.tsx` (`landing` may be null; `landing.mapLabelSamples` in the ten locale files) and `components/canvas/environment/EnvironmentLanding.tsx`; the new `services/flight/stageBranches.ts` (`stageBranches`, `stageBranchLabel`) and `components/config/{configColumns.tsx,ConfigsPane.tsx,SeparationSection.tsx,RecoveryBaysPane.tsx}` (`separationColumns` takes the configuration); `flight.notLanded` in `es.json`; `tests/services/flight/groundTrack.test.ts`; the two new cases in `landedPoint.kernel.test.tsx`, the new `tests/components/config/stageBranchLabel.kernel.test.tsx`, and `RecoveryBaysPane.test.tsx`, `secondsSymbol.test.tsx` and `unnamedPartLabel.test.tsx`. Each was read whole, with every caller and callee of a changed export found by grep in `web/src` (`useTerrainScene` in `useFlightTerrain.ts`, `LandingParts.tsx`, `ConfigEditor.tsx`, `recoveryBays.designBays`, `flightConfigs`, `engineTree`, `findStages` and `collectNodes`, and the two readers that already map a flown branch to its stage, `flightBodies.ts` and `flightSources.ts`). Against the kernel: the branch loop, the separation check and `STAGE_SEPARATION` handling (`BasicEventSimulationEngine.java:88-181, :430-441, :559-617`), every `SeparationEvent.isSeparationEvent` (`StageSeparationConfiguration.java:17-113`), stage numbering and the topmost stage (`Rocket.java:319-329, :706-713`, `RocketComponent.java:2323-2332`), stage activeness (`FlightConfiguration.java:152-157, :175-279`) and the bridge's grounding (`OpenRocketEngine.java:527-539`). One reviewer, no agents.

**Claimed fixes.**

| Finding | Judged | Why |
| ------- | ------- | --- |
| F83 | Complete | `rowsOnTerrain` sets `metTerrain` only where it returns the cut rows (`terrainTrack.ts:55-59`, `:91`), and `buildFlightScene` copies it onto the same track it draws (`flightScene.ts:82-103`), so the readout's point (`FlightTerrainParts.tsx:123-128`, the track's last scene point) is where the path ends. The readout is fed `trueScene` while the view draws `scene` (`useFlightTerrain.ts:149-158`); with heights drawn taller the two can disagree on whether a cut-off branch met the ground, which `flight.terrainScaled` states under the readout ("The numbers above are for the real ground"), so it is not a finding. A landed branch whose carried-on descent never meets lower ground keeps its engine landing as before. The test takes the hill from the kernel's own altitudes and the expected point from `rowsOnTerrain`'s cut, which predates the batch and is what the path draws; it fails on the old readout, which returned no point. |
| F84 | Complete | `LandingMap` draws the ring and the distance label only with a landing (`LandingMap.tsx:39, :53-57, :68`), and `EnvironmentLanding.tsx:161` shows the map when either the flown flight or an hour landed. The other caller (`tools/LandingParts.tsx:112`) always has a landing. The ten `landing.mapLabelSamples` strings are each locale's `landing.mapLabel` in the plural, without the distance; none is left in English. The test counts the hour dots and no ring on a kernel flight cut off by max time; the map was missing before. |
| D171 | Fixed for the named cases; incomplete (F85, F86) | `stageBranches` follows the kernel for the cases it names: pre-order numbering (`findStages` is the same walk as `getSubStages`), branch 0 the topmost active stage, a separation only while the stage numbered above is active (`:564`), and the stack order, which with parallel stages, a pod that separates first carrying the stages below it, and a stage set never to separate still comes out in stage-number order. The Configurations table, the separation card and the bays pane read it, and the kernel test takes its labels from the flown branches' `STAGE_SEPARATION` sources, so it fails on the old `findStages` numbering. A stage with no branch reads by its type, which is desktop's configuration table header (`FlightConfigurableTableModel.java:109`, `d.toString()`). But the rule is new kernel knowledge held by that one case: a separation that cannot fire under the configuration and a grounded stage's parallel stages still give branches the kernel never flies (F85), and the labels follow the configuration being edited, also on rows and a pane that show others (F86). |

The upkeep items the previous change audit left are resolved: the `configColumns.tsx` comment now says the header follows the edited configuration, `groundTrack.test.ts:66-70` passes a `GROUND_HIT` with no track, and `es.json` `flight.notLanded` uses the Spanish Max sim time label.

**Gates.** Run by the person after these changes: `npm run test:quick` passed (768 files, 9395 tests, typecheck and lint included); `format:check`, `spell`, `knip`, `dupes` and the repo checks passed. **Not run:** `npx playwright test` (full); the web audit's `samples`, `desktop` and `fields` steps (no file writer or importer changed); `npm run audit` in `engine-java/` (not touched). No gate or test was run in this audit, and no fix test was run on the code before its fix, so "fails without the fix" was judged by reading.

## Change audit of the stability band batch (F87)

Run the same day per `docs/AUDIT_PROMPT_CHANGES.md` on the batch that closes D7 (`docs/AUDIT_DUPLICATION.md`) by the owner's call: 1 cal and up is stable (ok tone), 0.8 to 1 is "Marginal" (warning tone), under 0.8 is "Unstable" (danger tone), over 6 is over-stable (warning tone), the same on the pad and at rail exit. The bands themselves were not questioned; the audit checks that they are applied everywhere and correctly. Git was not used; the change set was given by the person running it: `services/flight/simReport.ts` (the `STABILITY` table, `StabilityState` with `marginal`, `stabilityState`, `stabilityToneOf`, `railBand`, `stabilityVerdictKey`), `components/canvas/{SchematicOverlay.tsx,stabilityInks.ts}`, `components/canvas/stabilityText.ts` (`STABILITY_GLYPH`), and the tests `tests/services/flight/simReport.test.ts`, `tests/components/canvas/schematic/schematicLayout.test.ts`, `tests/components/sim/motorGuideIssues.test.ts` and `tests/components/canvas/stabilityReadouts.test.tsx`. Each was read whole, with every reader of a changed export found by grep in `web/src`: `canvas/{StabilityBadge,InfoOverlay,StabilityCallout}.tsx`, `layout/simSummaryReadouts.tsx` (header summary, collapsed Information line), `sim/SimSummary.tsx` and `sim/motorGuideIssues.ts`. Then a sweep for any other stability threshold or band: every comparison of a margin, calibers or `stability` figure with a number in `web/src`; the optimizer's limits (`OptimizerDialog.tsx:105-108`, 1 and 5 cal, matching desktop's `GeneralOptimizationDialog.java:434-435`, `ref` and `5 * ref`); the report and print (`report/{pdfPage,reportCsv,designInfo}.ts`), the flight card, the CSV exports, the schematic export, the events table and the flight chart (figures only, no band); Benchtop (`simpleRocket.ts`); the locale strings for the verdict, guide and Benchtop keys in all ten languages; and the user docs under `website/` with their Spanish twins. One reviewer, no agents.

**Claimed fixes.**

| Finding | Judged | Why |
| ------- | ------ | --- |
| D7 | Incomplete (F87, D173) | The pad readouts and the rail-exit tile read 0.8 and 1 from the one table, the pad verdict is `railVerdictKey` below 6, and every reader of `StabilityState` handles `marginal` (`MARGIN_INK`, `STABILITY_VAR` and `STABILITY_GLYPH` are exhaustive `Record`s; `stabilityToneOf` ends in the warning tone). The tests' expected values are the owner's bands, not a computed figure, and the "classifies" and "same word in the same tone" cases fail on the old 0 cal edge by reading. But rail exit has no over-stable band (F87), and Benchtop keeps its own threshold and calls 0.8 to 1 "likely unstable" (D173). |

**Gates.** Run by the person after these changes: `npm run test:quick` passed (767 files, 9399 tests, typecheck and lint included); `format:check`, `spell` and `knip` passed. **Not run:** `npx playwright test` (full); `dupes` and the repo checks (not reported); `npm run audit` in `web/` (required by the "Gates" paragraph, since the change touches `src/tree/`; no file writer or importer changed, so its `samples`, `desktop` and `fields` steps have nothing new to compare); `npm run audit` in `engine-java/` (not touched). No gate or test was run in this audit, and no fix test was run on the code before its fix, so "fails without the fix" was judged by reading.

## Change audit of the stability band fix batch (no new finding)

Run the same day per `docs/AUDIT_PROMPT_CHANGES.md` on the batch that closes F87 and D173 (`docs/AUDIT_DUPLICATION.md`), by the owner's bands, which were not questioned: 1 to 6 cal stable (ok tone), 0.8 to 1 "Marginal" (warning tone), under 0.8 "Unstable" (danger tone), over 6 over-stable (warning tone), the same on the pad, at rail exit, on Benchtop and in both motor guides. Git was not used; the change set was given by the person running it: `services/flight/simReport.ts` (`STABILITY` exported; `railBand` with `overStable`; the `STATE` and `VERDICT` records; `railVerdictKey` removed), `components/sim/{SimSummary.tsx,motorGuideIssues.ts,MotorGuideDialog.tsx}` (`railOverStable`), `services/flight/simpleRocket.ts` (`SimpleIssue` `unstable`, `marginal` and `overStable` from `railBand`; `SIMPLE_STABILITY_MIN` removed), `components/tools/{SimpleResults.tsx,SimpleMotorGuide.tsx}`, `components/canvas/{SchematicOverlay.tsx,stabilityInks.ts}`, `components/canvas/stabilityText.ts`; the keys `guide.issue.railOverStable`, `simpleTool.marginalStability` and `simpleTool.overStability` (new) and `simpleTool.lowStability` (changed) in the ten locale files; `benchtop.md`, `views-and-analysis.md`, `running-a-simulation.md` and `motors.md` with their Spanish twins; and the tests `simReport.test.ts`, `motorGuideIssues.test.ts`, `simpleIssues.test.ts`, `SimpleRocketTool.test.tsx`, `SimpleMotorGuide.test.tsx`, `schematicLayout.test.ts` and `stabilityReadouts.test.tsx`. Each was read whole, with every reader of a changed export found by grep in `web/src`, `web/tests`, `web/e2e` and the docs: `canvas/{StabilityBadge,InfoOverlay,StabilityCallout}.tsx`, `layout/simSummaryReadouts.tsx`, `sim/simColumns.ts` (`exitMargin`, a figure with no band), `services/flight/{motorGuide,flightEvents}.ts` (`railMargin` and `railStability` are `seriesAtEvent`, finite or null) and `services/exports/csvExport.ts` (the guide CSVs write the status words and the figure). `railVerdictKey`, `RAIL_VERDICT`, `RAIL_TONE` and `SIMPLE_STABILITY_MIN` have no reader left anywhere in the repository outside the audit reports, and no e2e spec names a stability word. Then a sweep for any other threshold or band: every comparison of a name containing stability, margin or caliber with a number in `web/src` (only `rocketExportCamera.ts:46`, a camera margin), the literals 0.8, 1 and 6 beside a caliber word, and the stability, guide and Benchtop keys in all ten locales. One reviewer, no agents.

**Claimed fixes.**

| Finding | Judged | Why |
| ------- | ------ | --- |
| F87 | Complete | `railBand` (`simReport.ts:7-14`) is the one classifier: `stabilityState` maps it through `STATE`, `stabilityTone` and `stabilityVerdictKey` through `STATE` and `VERDICT`, all exhaustive `Record`s over `RailBand`, so for every finite margin the pad and rail-exit readings are the same band, word and tone by construction. A rail-exit margin over 6 cal now reads `schematic.overStable` in the warning tone on the Simulations tile (`SimSummary.tsx:67-68`) and raises `railOverStable` in the motor guide (`motorGuideIssues.ts:26`, `MotorGuideDialog.tsx:347`). A non-finite margin never reaches `railBand` from a reader: the pad readers go through `stabilityState`'s finite check, and the rail figures are `finiteOr(..., null)`. The tests fail on the old code by reading: `simReport.test.ts:64` and `:119-120` (7 cal was "Stable" in the ok tone), `motorGuideIssues.test.ts:37` (no issue at 7). Their expected values are the owner's bands. |
| D173 | Complete for the drift it names; Benchtop's tone and guide word left (D174) | `simpleIssues` (`simpleRocket.ts:302-303`) raises the `railBand` band itself, and the result card words each band with the table's edges (`SimpleResults.tsx:108-120`); 0.8 to 1 cal now reads "Marginal" on Benchtop and in its guide, as on the Simulations tab, and `benchtop.md:84, :100` with their Spanish twins state those bands. But the card paints the unstable band in the warning tone and the Benchtop guide calls it "Low stability" (D174). |
| D7 | Complete | Closed by F87 and D173: one `STABILITY` table, one `railBand`, read by every pad readout, the rail-exit tile, both guides and Benchtop. The verdict word for the over-stable band comes from another namespace in lower case (D175). |

The upkeep item the previous change audit left is resolved: `views-and-analysis.md:260` and its Spanish twin `:194` state the four bands and their colors, and `running-a-simulation.md:164` refers the rail-exit tile to the same bands.

**Gates.** Run by the person after these changes: `npm run test:quick` passed (767 files, 9404 tests, typecheck and lint included); `format:check`, `spell`, `knip`, `dupes` and the repo checks passed. **Not run:** `npx playwright test` (full); `npm run audit` in `web/` (required by the "Gates" paragraph, since the change touches `src/tree/`, though only in the `STABILITY_GLYPH` table; no file writer or importer changed, so its `samples`, `desktop` and `fields` steps have nothing new to compare); `npm run audit` in `engine-java/` (not touched). No gate or test was run in this audit, and no fix test was run on the code before its fix, so "fails without the fix" was judged by reading.

## Change audit of the stability wording batch (no new finding)

Run the same day per `docs/AUDIT_PROMPT_CHANGES.md` on the batch that closes D174 and D175 (`docs/AUDIT_DUPLICATION.md`), by the owner's bands, which were not questioned. Git was not used; the change set was given by the person running it: `services/flight/simReport.ts` (`VERDICT.overStable` reads `stability.overStable`), `components/tools/{SimpleResults.tsx,SimpleMotorGuide.tsx}` (`Figure` takes a `tone`; `ISSUE_KEYS.unstable` is `guide.issue.railUnstable`); the ten locale files (`stability.overStable` added; `schematic.overStable` and `simpleTool.issueStability` removed; the Polish Benchtop stability keys on one word; English and Spanish `simpleTool.lowStability` plural); `website/docs/benchtop.md` and its Spanish twin; and the tests `SimpleRocketTool.test.tsx`, `SimpleMotorGuide.test.tsx`, `simReport.test.ts` and `schematicLayout.test.ts`. Each was read whole, with every reader of `stabilityVerdictKey` and `stabilityTone` found by grep in `web/src` (`canvas/StabilityBadge.tsx:119`, `layout/simSummaryReadouts.tsx:16`, `sim/SimSummary.tsx:67-68`, `components/canvas/stabilityText.ts:21`, all in a status or parenthesized slot where a capitalized verdict reads like the other three), `simpleRocket.ts:298-306` (`simpleIssues`) and `csvExport.ts:412-461` (the Benchtop guide CSV writes the same notes as the table). One reviewer, no agents.

**Claimed fixes.**

| Finding | Judged | Why |
| ------- | ------ | --- |
| D174 | Complete | The Benchtop stability value and its note take `stabilityTone(fig.railStability)` (`SimpleResults.tsx:109`, `:182`, `:188`), the function behind the Simulations tile (`SimSummary.tsx:67`), so the four bands read danger, warning, ok and warning on both by construction; `fig.railStability` is `seriesAtEvent`, finite or null, and the row renders only when it is not null. The stable band's value moves from the plain ink to the ok tone, as on the tile. The Benchtop guide's unstable note is `guide.issue.railUnstable` (`SimpleMotorGuide.tsx:183`), the word the Simulations guide uses. `SimpleRocketTool.test.tsx:146-162` pins all four bands' tones and `SimpleMotorGuide.test.tsx:315-321` pins "Unstable at exit"; both fail on the old code by reading (the warning tone at 0.5 and 2 cal; "Low stability"). Their expected values are the owner's bands. `benchtop.md:100` and its Spanish twin name the guide's words ("marginal, unstable or over-stable"). |
| D175 | Complete | `VERDICT.overStable` is `stability.overStable` (`simReport.ts:37`), present in all ten locales and capitalized as each one capitalizes "Stable", "Marginal" and "Unstable" (Japanese has no case). `keys.test.ts` holds every literal key in `src` to `en.json` and `locales.test.ts` the other locales to it, so a missing key fails a gate; the case itself is held by no test (`schematicLayout.test.ts:285` compares with `t('stability.overStable')`), which is translation content, not a computed result. |

`schematic.overStable` and `simpleTool.issueStability` have no reader left in `web/src`, `web/tests`, `web/e2e` or `website/`, and no locale still holds them. No e2e spec names a stability word. `benchtop.md:84` and its Spanish twin state the four bands as the card words them.

**Gates.** Run by the person after these changes: `npm run test:quick` passed (767 files, 9405 tests, typecheck and lint included); `format:check`, `spell`, `knip`, `dupes` and the repo checks passed. **Not run:** `npx playwright test` (full); `npm run audit` in `web/` (not required: the change touches no file under `src/services/files/`, `src/services/design/`, `src/tree/`, `src/engine/` or `engine-java/`); `npm run audit` in `engine-java/` (not touched). No gate or test was run in this audit, and no fix test was run on the code before its fix, so "fails without the fix" was judged by reading.

## Change audit of the ignore gaps and motor label batch (no new finding)

Run on 2026-11-30 per `docs/AUDIT_PROMPT_CHANGES.md` on the batch that closes F77 to F81. Git was not used; the change set was given by the person running it: `services/design/stageStack.ts`, `services/files/rocksim/stageStacks.ts`, `services/report/reportModel.ts`, `services/flight/{finFlutter,flightConfigs,powerClass}.ts`, `components/sim/{useFlutterFindings,useSimConfig}.ts`, `components/sim/{MotorGuideDialog,OptimizerDialog}.tsx`, two help pages and their tests.

**Claimed fixes.** F77, F79 and F80 complete. F78 complete at the named sites, with one sibling missed. F81 partial: the walk, copy counts, sort and count format match the Java, but the comment, the help page and a test said desktop gives a grounded stage no entry, when it writes an empty one, and the brackets went unstated.

**Found, and fixed the same day.**

- The `repo` gate (`tests/repo/srcExportReach.test.ts`) failed: the new `loadoutLabel` left `motorSpecs` with test readers only. It is removed; its tests read `liveMotors`.
- The fin set's **Fin flutter** dialog still read a margin for an ignored or grounded set (folded into F78's status).
- F81's undeclared differences and its parts check, which counted ignored children (folded into F81's status).
- `website/i18n/es/.../flight-configurations.md` did not describe the label; it now does. The Spanish `designing-a-rocket.md` has no ignore or flutter section at all, a gap older than this batch.

Callers checked: every reader of `configLabel` and `loadoutLabel` (no source, unit test or e2e spec parses the old " + "; the run-table CSV quotes every cell, so the new commas are safe), `seatedMotors` (no other reader of `stageId`), `flutterFindings`, `stageParts`, `stageIdsByTopStage` and `stageStacks`.

**Gates.** After the follow-up fixes: `npm run test:quick` passed (769 files, 9424 tests); `format:check`, `spell`, `knip`, `dupes`, the repo checks (`REPO_CHECKS=1`, 12 files, 96 tests) and `vite build` passed; the audit's `samples`, `desktop` and `fields` steps passed in the change audit. **Not run:** `npx playwright test` (full) and the coverage step.

## Change audit of the canvas folder regrouping (no new finding)

Run on 2026-11-30 per `docs/AUDIT_PROMPT_CHANGES.md`. `components/canvas/` was regrouped by view into `schematic/`, `rocket3d/`, `flight3d/` (with `body/`, `scenery/`, `export/`), `charts/`, `aero/`, `environment/` and `photo/`, and its tests moved to the same folders. `tests/components/canvas/TreeSchematic.test.ts`, which tests `tree/schematicGeometry.ts`, became `tests/tree/schematicGeometry.layout.test.ts`. A script resolved every relative import and `vi.mock` path to its file and rewrote it from the new location. No function body changed; Prettier rewrapped 13 files whose import lines grew.

**Refactors.** Nothing moved between components, so no state, effect order, key or memo changed. The lists in tests that name moved files (`tests/colorTokens.test.ts`, `tests/prefs/entryValueCoverage.test.ts`, `tests/repo/userFileReads.test.ts`) were rewritten, and every path they name exists. Paths in `docs/` and `SECURITY.md` were rewritten the same way. Before and after compared: the unit test and file counts.

**Gates.** `npm run typecheck`, `lint`, `format:check`, `spell`, `knip` and `dupes` passed; `npx vitest run` passed with the same 769 files and 9424 tests as before; the repo checks (`REPO_CHECKS=1`) passed, 12 files and 96 tests. **Not run:** `vite build` and e2e.

## Change audit of the `tree/` and `services/design/` line (no new finding)

Run on 2026-12-01 per `docs/AUDIT_PROMPT_CHANGES.md`. `docs/ARCHITECTURE.md` now states the line: `tree/` reads a design, `services/design/` changes, checks or styles it. Moved to match: `scaleRocket` into `services/design/`; `discGeometry`, `componentDefaults`, `finOutline` and `overriddenBy` into `tree/`; `treeEdit`'s finders into `tree/findParts.ts` and its part-kind rules (`canHost`, `allowedChildren`, `hasCatalog`, `hasMaterial`, `isRecoveryDevice`, `isAxial`) into `tree/componentKinds.ts`. `tree/schematicGeometry.ts` was split: the part extents and `MotorDims` into `tree/partExtent.ts`, the drawing layout into `components/canvas/schematic/schematicLayout.ts`, the zoom state into `components/canvas/zoom.ts`, the stability glyph and labels into `components/canvas/stabilityText.ts`. Its tests became `tests/components/canvas/schematic/{schematicLayout,computeSchematicLayout}.test.ts`.

**Refactors.** The moved code was cut from its old file by line range, not retyped, so no body changed. A script split each import of a moved name into an import from its new file; the two dynamic imports of `treeEdit` (`treeEdit.ids.test.ts`, `componentDb.test.ts`) read only names that stayed. No `tree/` file imports `services/design/`, `state/` or `components/`. Doc references were moved to the new file and line; history in `CHANGELOG.md` and the canvas audit above was left as written. Before and after compared: the unit test and file counts.

**Gates.** `npm run typecheck`, `lint`, `format:check`, `spell`, `knip` and `dupes` passed; `npx vitest run` passed with the same 769 files and 9424 tests; the repo checks (`REPO_CHECKS=1`) passed, 12 files and 96 tests. **Not run:** `vite build` and e2e.

## Change audit of the browser engine JVM semantics batch (F88)

Run on 2026-12-05 per `docs/AUDIT_PROMPT_CHANGES.md`, with `docs/AUDIT_PROMPT.md` and `docs/AUDIT_PROMPT_ENGINE.md`. Git was not used; the change set was given by the person running it: the TeaVM compiler plugin `engine-java/src/teavm/` (`JvmSemanticsPlugin.java`, `JvmCasts.java`, the `META-INF/services` registration) and its wiring in `engine-java/build.gradle` (`compileOnly` teavm-core 0.15.0); the bridge's `CoastFailureProbe.java` and `OpenRocketEngine.simulateJsonImpl`; the rebuilt `web/src/engine/vendor/openrocket-engine.mjs` and `web/public/engine/openrocket-engine.wasm`; `engine-java/README.md`, the `src/teavm/` row of `docs/AUDIT_PROMPT_ENGINE.md` and `.cspell/project-words.txt`; and `web/tests/engine/jvmSemantics.kernel.test.ts`. One reviewer, no agents. Each file was read whole, with TeaVM 0.15.0's `TMath`, `TStrictMath` and `TClass` sources and the generated JavaScript for `JvmCasts`, `Math.rint` and every remaining `Long_fromNumber`.

**What the change claims, judged.**

| Claim | Judged | Why |
| ----- | ------ | --- |
| Assertions off | Complete | `TClass.desiredAssertionStatus()` is `return true`; the plugin sets its one constant to 0 and fails the build on any other body. Nothing in `web/src` or the tests reads an `AssertionError`. If a TeaVM upgrade stopped presenting the class as `java.lang.Class`, the transform would be skipped without a build failure, but the NaN case of the new test then fails on both targets. |
| JVM float-to-integer casts | Complete | Every `CastNumberInstruction` from float or double to int or long, in every class TeaVM loads (its class library included), goes to `JvmCasts`; the class's own in-range casts are left alone. In the generated JavaScript the only `Long_fromNumber` calls left are inside `JvmCasts.d2l` and `Date.getTime`. For a value in range the result is the old cast's, so only NaN, infinities and out-of-range values change, now to the JVM's; the hash codes that cast a scaled double (`FlightConditions`, `Coordinate`, `WorldCoordinate`) now clamp where they wrapped, as on the JVM. |
| JVM `Math.round` | Complete; F88 fixed | `JvmCasts.round` matches `Math.round` for NaN, the infinities, ties, `0.49999999999999994` and values past 2^63. TeaVM's `Math.rint` calls its `Math.round`, so the rewrite reaches `rint` too (F88). |
| Coast failure named | Complete | `computeCoastTime` (`BasicEventSimulationEngine.java:921-937`) swallows any `Exception` and returns null, and `:706-708` dereferences it. `fireEndSimulation` runs on success (`:183`) and on a `SimulationException` (`:375`), never on a `RuntimeException`, so two starts without an end means the nested coast run died: a coast run that ends in a `SimulationException` decrements both levels and reaches the bridge's `SimulationException` branch, and the rail probe flies its own conditions without the probe. The probe changes no status, so `SimulationListenerHelper.warn` never fires for it. |
| No result moved | Complete | `npm run audit`: parity 407 lines on both targets and the golden 407 values bit-identical. The vendored binaries are a build of this source (`committed`). |

**The test.** Its expected values are the JVM's: the two error strings and the four `Math.round` values were reproduced by calling the same bridge methods on the JVM build in `engine-java/build/classes` (a scratch harness, not kept). Each of the six cases fails on the engine before the change, run against the pre-change build still in `web/dist`: JS returns `RangeError: The number NaN cannot be converted to a BigInt` for the NaN flight and `Cannot read properties of null (reading '$getMaxAltitude')` for the coast, and gives -3 for `round(-2.5)`, with no series for the non-finite cases; WASM-GC throws `Should be zero: NaN in Quaternion` (an assert), returns `NullPointerException` for the coast, and gives -3 for `round(-2.5)`.

**The app-side workarounds.** The comments and the test that described the old `BigInt` crash are fixed (see Upkeep). `assertFiniteCurve` and `curveProblem` stay: the bridge refuses a non-finite curve in untranslated English and does not check the delay.

**The zero-length tube fin set is not a regression of this change.** `getStaticInfo` returns `cp`, `cna` and `stabilityCalibers` as null for it on the pre-change engine in `web/dist` as well as on the new one (the bridge writes a non-finite figure as null), so `computeStaticInfo`'s catch path had already stopped firing for that design before this change, and the banner `CHANGELOG.md:900` describes no longer appears for it. What the user sees: the stats panel with no CP and a neutral stability dash, and the Run button disabled with "Fix the design first. A required dimension is zero: "Tube fins" (length)." under it (`RunButton.tsx:42-47`, `designBlocker`). The part is named where the flight is refused, which is what the entry promised. The catch path still names zero dimensions for a build that throws. `CHANGELOG.md:900` is a released entry and was left as written.

**Gates.** `npm run audit` in `engine-java/` ran first, before anything rebuilt, and passed all five steps (parity 407 lines on JS and WASM-GC, golden unchanged, `committed` byte-identical, `extract`, `date`, scorecards 13/135 and 61/135); it ran again after the plugin's comment was edited and passed the same way. In `web/`: `npm run typecheck` and `lint` passed; `npx vitest run` in three chunks passed, 774 files and 9477 tests; `npm run check -- format spell knip dupes repo helpers` passed (the repo checks 12 files, 97 tests). **Not run:** Playwright, coverage and `npm run check -- desktop` (no file writer or importer changed).

## Previous run (F1 to F25 at 228b0a2)

| Status                                         | Old IDs                                                                                                                             |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Fixed, and the fix holds                       | F1, F6, F7, F8, F10, F12, F13, F15, F16, F17, F18, F19, F21, F22                                                                    |
| Fixed, but no gate holds it                    | F9 (`fields` compares no base humidity), F11 (`fields` compares no part names)                                                      |
| Fixed on the cited path, same defect elsewhere | F5 (motors and devices fixed; a grounded booster's charges still print, now F14)                                                    |
| Partly fixed                                   | F4 (the tube fin wall reader and the freeform root check exist; the other readers, generator cases and seeds are still open, now F8) |
| Still open                                     | F2 (now F4, with three more entries), F3 (now F6), F14 (now F16), F20 (now F20), F23 (now F39), F24 (now F40), F25 (now F41)        |

Sibling items checked by the slices: D1 fixed in the 3D HUD, chart panels, flight card and motor guide (a similar gap remains in the drawing's info card, F38); D2 fixed with F5; D3, D4, D5, D6 fixed; D11 fixed in the 3D path reader. D7, D8, E1, E2, E31 and E32 were not rechecked.

## Gates run

| Gate                            | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run audit` in `web/`       | Run by the user today. `format`, `spell` (0 issues), `knip` and `dupes` (0 clones) passed. **`coverage` failed** (F2): all 744 files and 9045 tests passed, but statements 86.61% < 88%, lines 88.14% < 89%, functions 83.76% < 84% (branches 81.36% passes). The audit stops at the first failure (`scripts/audit.mjs:13-16`), so **the `repo`, `samples`, `desktop`, `fields` and `helpers` steps were not run**. Nothing in this report rests on them having passed. |
| `npm run audit` in `engine-java/` | Not run in this audit.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `npm run knip` in `web/`        | Clean. Run again with three scratch configs to find what it cannot see (F5).                                                                                                                                                                                                                                                                                                                                                                                                         |
| `npm run metrics` in `web/`     | 8,832 functions. Every size and complexity disable states a reason; `importOrk`'s was read against its body and holds. `docs/CODE_QUALITY.md` figures are stale (upkeep).                                                                                                                                                                                                                                                                                                          |
| `npm run dupes` in `web/`       | 0 clones in 798 files.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ESLint rule planting            | One planted file in each config block (components, a component import cycle, services, tree, prefs, state, tests, e2e, scripts), linted alone with `npx eslint` and deleted in the same command; none left behind. Every rule fired.                                                                                                                                                                                                                                              |
| Vitest, Playwright, builds      | Not run (the user's runs share the outputs). The axe scan lists were audited by reading.                                                                                                                                                                                                                                                                                                                                                                                             |
| Published catalogs              | Fetched from the `data` branch (head 6218147) and through jsDelivr (byte-identical). Components: 5228 rows, every one digested, no shared digest, rows identical to the committed copy (only `generated` differs). Motors: 1156 rows, 1068 with digests, none shared. Manifest hashes match every published file; catalogs minified. Only two component rows changed since the previous publish, and no-op runs published nothing. The committed manifest is stale (F11).            |

**`KNOWN` lists.** `fieldReadback.kernel.test.ts`, `geometryParity.kernel.test.ts`, `geometryParityEdges.kernel.test.ts` and `geometryFlags.test.ts` have empty `KNOWN` lists. No entry in `web/scripts/check-desktop-fields.mjs` or in the `desktop` step's loader-warning list (`web/scripts/check-ork-opens.mjs`) cites a finding ID; each states its reason in words (a RockSim format limit or a desktop reader limit), and those reasons were checked against desktop's handlers and hold. So no citation was rewritten this run. Six entries in `check-desktop-fields.mjs` accept more than their reasons name (F4).

---

## 🔴 Security

### F1 | LOW | A composed CSV cell can start with `-` or `+` from file text | REPORTED (Excel behavior not confirmed)

`web/src/services/exports/flightPath/formats.ts:161` (the name cell `"{{rocketName}} {{motor}} {{label}} - ..."`) with `userTemplate.ts:437` (`neutralizeFormula(raw)`). The escaper neutralizes each Mustache value alone and exempts a plain number (`csvCell.ts:12`), so a file-sourced rocket name such as `-1`, or a motor designation like `+1` when the name is empty, starts the composed cell with an operator followed by more file text.
**Why it matters:** a spreadsheet may read the cell as a formula.
**Fix:** start that cell with app-fixed text, or never exempt a value placed first in a composed cell.

Otherwise clean: every user-file reader caps its size before decoding (inflate stall guard, member, entry and total caps); nesting depth is capped in both importers; number readers go through `readDecimal`; the XML, CSV, KML, DXF, 3MF, SVG and GLB writers escape or neutralize file text; zip entry names go through `safeFilename`; remote fetches have timeouts, byte caps and shape checks; the anonymous fetch frame is sandboxed with a nonce and source check; there is no `dangerouslySetInnerHTML` (`richText` whitelists three tags); every `target="_blank"` carries `rel="noreferrer"`.

### F45 | LOW | A restored settings file can put a formula into every flight data CSV | VERIFIED (code); REPORTED (spreadsheet behavior)

`web/src/services/storage/settings.ts:537` (`if (typeof c.separator !== 'string' || !c.separator) c.separator = ','`) and `:540` (the same for `commentChar`) accept any non-empty string, and `settingsFrom` is also the backup restore path (`backup.ts:202`). `services/exports/csvExport.ts:112, :136` write the separator raw between cells (`.join(sep)`) and `:96` writes `commentChar` raw at the start of every comment line; neither goes through `csvCell`. The dialog offers only a fixed list (`FlightCsvDialog.tsx:121-128`).
**Why it matters:** a shared backup with `"separator": ",=HYPERLINK(...),"` puts a live cell in every row of every later flight CSV.
**Fix:** accept only the dialog's separators on load, and a single `commentChar` outside `=+-@\t\r`, else `#`.

### F46 | LOW | The TSV escaper strips control characters after neutralizing, which can create a trigger | VERIFIED

`web/src/services/exports/flightPath/userTemplate.ts:23` (`(raw) => stripControls(neutralizeFormula(raw))`). A file-sourced name `"\x01=HYPERLINK(...)"` has no trigger when neutralized, then `stripControls` (`:33-35`) turns `\x01` into a space, leaving `" =HYPERLINK(...)"`, which `csvCell.ts:9` (`LEADING_TRIGGER = /^ *[=+\-@\t\r]/`) itself counts as a trigger.
**Fix:** `neutralizeFormula(stripControls(raw))`.

### F47 | LOW | Fin outline image import decodes the full image before any pixel cap | VERIFIED (code); REPORTED (crash depends on the browser)

`web/src/components/design/FreeformFinActions.tsx:49-51`: `assertImportSize(file.size)` caps bytes, then `createImageBitmap(file)` decodes at full size; `traceSize` (`services/design/finImage.ts:124-130`) shrinks only after that. A small PNG declaring 50,000 x 50,000 pixels asks for about 10 GB. The decal path guards this before decoding (`components/canvas/rocket3d/decalTexture.ts:12, :26`, `MAX_DECAL_PIXELS`). The comment at `:50` ("Resized before any canvas") reads as if the import were size-safe.
**Fix:** read the natural size first and refuse over a pixel cap with a keyed error, then decode with `resizeWidth`/`resizeHeight`.

### F48 | LOW | The CSP allows all of `s3.amazonaws.com` and all of jsDelivr | VERIFIED

`web/scripts/lib/contentSecurityPolicy.mjs:8` (`TILE_HOSTS = [..., 'https://s3.amazonaws.com']`) goes into `img-src` and `connect-src` (`:31, :39`), and `vite.config.ts:84` adds `new URL(VITE_DATA_BASE).origin`. The app reads one bucket (`services/map/terrainTiles.ts:7`, `/elevation-tiles-prod/`) and one jsDelivr path. Defense in depth only (`script-src` is hash-only), but any bucket on S3 is an allowed place to send stolen data. Not in `docs/AUDIT_SECURITY.md`.
**Fix:** path sources (`https://s3.amazonaws.com/elevation-tiles-prod/`, the `VITE_DATA_BASE` URL itself), and match by path prefix in `tests/scripts/contentSecurityPolicy.test.ts`.

### F49 | LOW | Two sync scripts publish remote URLs without pinning them | VERIFIED (code)

`web/scripts/sync-contributors.mjs:74` (`url: c.html_url`) goes unchecked into a published file, and `AboutDialog.tsx:25-26` accepts any `https://` host as the link. `web/scripts/sync-examples.mjs:45` (`rawDownloadUrl(e.download_url, e.name)`) checks only the host (`scripts/lib/githubUrls.mjs:27-31`), so a listing pointing at another repository on `raw.githubusercontent.com` ships its `.ork` files as the pinned examples. Sibling sites of the closed SEC-8.
**Fix:** require `https://github.com/<login>` for `html_url`; build each example URL from `slug`, `ref` and the examples path, or assert its path starts with `/${slug}/${ref}/`.

### F73 | LOW | A fin image dark only along its bottom row traces to the step limit, about 1.1 GB on the main thread | VERIFIED (timed on a scratch copy)

`web/src/services/design/finImage.ts:57` (`const limit = 8 * width * height`) with `:72-80`: the walk ends only after it leaves the bottom row and comes back, so a fin one row tall walks back and forth until the step limit and pushes a point on every step (`:74`). The new cap counts distinct pixels (`:75-78`), which stay at the row's width, so it never fires. A 1200 x 1200 image, white except its bottom row (a few KB as a PNG), gave 11.5 million points: 1.1 s and RSS from 104 MB to 1190 MB under Node. Simplification is fast because the points are in line, so it is a memory spike, not a hang; on a phone it can kill the tab once. Nothing is persisted. SEC-15's "a fin one row tall still imports" covers the same path.
**Fix:** cap the points pushed at a small multiple of `MAX_OUTLINE_PIXELS` (or stop when the walk repeats a pixel and heading), with a test on this image bounding the outline length.
**Status: fixed 2026-11-29.** `traceOutline` stops when the walk meets a position, facing and `offBottom` it has met before; the step depends only on those, so the rest is a loop that never reaches the end condition. The one-row image now takes 25 ms and about 2 MB (was 1180 ms and 1017 MB). The triangle, half-ellipse, wavy-edge and spiked shapes trace to identical points; a one-row fin's last point is now 1 mm along the row rather than wherever the step limit cut the walk. Pinned by `web/tests/services/design/finImage.test.ts` ("stops a fin one row tall, which walks back and forth, once it repeats itself"; 1.35 s and a failure with the stop disabled).

## 🟠 Architecture and tooling

### F2 | MED | Coverage is below its floors, so the audit's desktop and repo steps did not run | VERIFIED

`web/vitest.config.ts:39` (`thresholds: { lines: 89, branches: 80, functions: 84, statements: 88 }`). Today's run: statements 86.61, lines 88.14, functions 83.76. The gap sits mostly in `components/canvas` (69.1% statements), `components/sim` (78.3%), `components/tools` (67.4%), `components/layout` (76.0%), `services/exports/flightVideo.ts` (16.9%) and 23 files at 0% (among them `App.tsx`, `PromptDialog`, `PrivacyDialog`, `SavedPartsDialog`, `PrintExportDialog`, `services/report/chargesSection.ts`). `scripts/audit.mjs:13-16` stops at the first failure, as `docs/DEVELOPER.md` says.
**Why it matters:** the gate fails, and the `repo`, `samples`, `desktop` and `fields` steps behind it (`scripts/lib/checkSteps.mjs:60-89`) went unverified. `docs/DEVELOPER.md` ("Coverage floors sit about 2 points below actual") and `docs/CODE_QUALITY.md:40` (91.2/89.7/86.1/82.8) no longer hold.
**Fix:** add tests for the uncovered UI and services, or lower a floor with a stated reason. Then run the remaining steps (`npm run check`, which does not stop at a failure).
**Status: fixed 2026-11-29.** Twelve new test files lift `services/exports/flightVideo.ts`, `components/canvas/photo/orkImages.ts`, `components/canvas/photo/photoRender.ts`, `components/sim/{motorColumns,simColumns}.ts`, `components/sim/{MotorGuideDialog,OptimizerDialog}.tsx`, `components/tools/SimpleMotorGuide.tsx`, `components/design/{DecalFields,SavedPartsDialog}.tsx` and `components/report/PrintExportDialog.tsx` to 98-100% statements. Coverage is now statements 89.83, lines 91.41, functions 87.61, branches 83.52 (755 files, 9218 tests passed). The steps it blocked then passed: `repo` (96 tests), `samples` (20 tests), `desktop` (0 new warnings, 2 known, 0 stale), `fields` (0 new differences, 51 known, 0 stale) and `helpers`. The floor notes in `docs/DEVELOPER.md` and `docs/CODE_QUALITY.md:40` are still out of date.

### F3 | LOW | The `desktop` step reads a desktop crash as a warning report | VERIFIED

`web/scripts/check-ork-opens.mjs:56-60` (`catch (e) { if (typeof e.stdout !== 'string') throw e; out = e.stdout; }`). When desktop cannot open a file, `loader.load()` (`ork-check/OrkCheck.java:48`) throws, the JVM exits 1 with the stdout of the files before it, and that is parsed as a full report; later files are never opened. Today the step still fails, but only because the `source/rocksim.rkt` entries (the last file) then count as stale, and it says "NO LONGER WARNS" rather than naming the crash. Once `KNOWN` is empty, its stated goal, a sample desktop refuses to open passes with "0 new warnings".
**Fix:** catch per file in `OrkCheck` and print `FAILED: <exception>`; in the script, require a `== ` header and a components line for every file passed.

### F4 | LOW | Six `check:fields` `KNOWN` entries accept more than their reasons name | VERIFIED

`web/scripts/check-desktop-fields.mjs`. The previous F2, with three more:

- `rkt:stage.*` (`af.massOverridden !== true && df.massOverridden === true` and its CG twin): accepts any stage mass or stack CG `writeStageOverrides` writes.
- `rkt:freeformfinset.planformArea` (`Math.abs(a - d) < 0.02 * ...`): never checks the tapered parent its reason names.
- `rkt:shockcord.radius` (`d > 0`): never checks the parent's bore.
- `rkt:*.overrideCD` (`af.cdOverridden === true`): a single-stage design's stage CD override goes out as `FixedCd` and desktop reads it back (`RockSimHandler.applyFixedCD`, `RockSimHandler.java:359-371`), so a wrong value passes. Add `&& df.cdOverridden !== true`.
- `rkt:parachute.length` (`d === df.radius`) and `rkt:parachute.radius` (`d === df.length`): `ParachuteHandler` sets both to the same packed value (`ParachuteHandler.java:94-101`), so both are always true. Require the packed size desktop computes from the parent.
- `rkt:masscomponent.radius` (`d === 0.0125`) also runs on `source/rocksim.rkt`, where it hides F23.
  **Why it matters:** the gate passes while the writer value it should hold is wrong.
  **Fix:** write the stage figures into the samples' JSON and require `d` to equal them; add the parent conditions to the others; limit the mass component entry to files the app saved.

### F5 | LOW | knip cannot see value exports used only in their own file | VERIFIED

`web/knip.json:13-16` (`"ignoreExportsUsedInFile": { "interface": true, "type": true }`) counts `type Capability = keyof typeof CAPABILITIES` (`services/app/capabilities.ts:29`) as a use. And tests that load a module through a dynamic import (`const load = () => import(...)`, as in `tests/services/app/device.test.ts:22`, `remoteData.test.ts:38`, `catalogProgress.test.ts:26`, and seven `(await import('../../../src/i18n')).default`) make knip mark every export of that module as used; about 40 src modules are loaded that way. `srcExportReach.test.ts:112` skips any export its own file uses. So `docs/DEVELOPER.md:99` ("an exported function or constant used only in its own file is still reported") is untrue, and the five exports in F42 pass every gate.
**Fix:** in `srcExportReach`, flag a value export mentioned in no other src file and no test, with a baseline for deliberate ones; correct `DEVELOPER.md`.

### F6 | LOW | The export-reach gate counts any identifier of the same name as a use | VERIFIED

`web/tests/repo/srcExportReach.test.ts:113` (`mentionedElsewhere(srcFiles, name, file)`) has no import check, and `:99` (`occurrences(code(f), name) > 0 && importsFrom(f, self)`) accepts a type-only import. The previous F3. `isFirstStage` passes through a prop and local of that name; `selectRunIds` through the type-only import (F41).
**Fix:** resolve uses through import declarations.

### F7 | LOW | `web/public/capability.js` and `web/compatibility.html` are outside every text gate | VERIFIED

`capability.js` (325 lines, the ES5 startup gate `index.html:25` and `compatibility.html:417` load) is ignored by ESLint (`eslint.config.js:38`, `public`), cspell (`web/public/**`), `noEmDash.test.ts:65-79` and `commentsStateTheConstraint.test.ts:61-81`; no unit test runs it. `compatibility.html` is user-facing English but is not in cspell's `files` list and not read by the em dash or comment-history gates.
**Why it matters:** an error in it turns the app or its 3D views off for every visitor with every gate green.
**Fix:** a lint block for `public/capability.js` (ES5, browser globals), and both files in cspell, `noEmDash` and `commentsStateTheConstraint`.

### F8 | LOW | The mechanical geometry checks still miss readers and cases | VERIFIED (tables and generators read)

The rest of the previous F4.

- `web/tests/tree/geometryFlags.test.ts:552` `FIN_READERS` (and `READERS`, `:114`) lacks, with no `UNAFFECTED` reason: the fin marking guide (`services/report/markingGuide.ts:128`, `finCant(fin) !== 0 || bool(tube, 'filled')`, and `:148`), the fin position table (`services/report/reportModel.ts:358`, `positionX - cantFrontShift(n, root)`) and the motor blocking check (`services/design/motorBlocked.ts:132-139`, `solid ? 0 : stationRadius(...) - wall`, and `:104` `shouldersOf`).
- `FIN_FLAGS` (`:627`) has no tube fin set, and `FILL_REASON` ("filling does not move" a fin) is false for one: its wall follows a filled parent (F26).
- `geometryParity.kernel.test.ts` never generates a planar fin `rotation`, an internal part inside a filled part, a disc inside a coupler, inner tube or mass component (F27), or a centering ring with a fixed outer radius.
- `fieldReadback.kernel.test.ts:40-65` `SEEDS` has no flipped nose cone and no filled part (so `ComponentFactory.settleFlippedShoulders` and the flipped clamp in `autoShoulder.ts:142-147` are never compared); every internal part is hosted in a 50 mm body tube only; selects are compared only at their default and one option (no `lower_stage_separation`, no `radiusMethod: 'free'`, no `conical` or `ellipsoid` nose cone).
- `catalogPatch.kernel.test.ts:26-44` never picks onto an inner tube (`InnerTube.loadFromPreset`), a flipped nose cone (`NoseCone.java:312-320`), a solid cone (`hollowWall`'s `wasSolid` branch) or `ringPatch`'s kept-bore branch.
  **Why it matters:** each path can drift from the kernel with every gate green.
  **Fix:** add each reader, case and seed, or list it as unaffected with its reason.

### F9 | LOW | The tree context menu is invisible to the popup gate and never scanned | VERIFIED

`web/tests/popupSurfaces.test.ts:8` (`EXPANDED = /aria-expanded=|<details[\s>]/g`) cannot see `components/design/TreeContextMenu.tsx:61-67` (`role="menu"`, opened by right-click, the menu key, Shift+F10 or a long press, with no trigger carrying `aria-expanded`), and `e2e/a11y.spec.ts` never opens it. "Every popup is listed and scanned" passes while this one is not.
**Fix:** a `TreeContextMenu` scan, and let the gate count `role="menu"` shells.

### F10 | LOW | The result views' pre-run state is never scanned | VERIFIED

`web/e2e/a11y.spec.ts:284-287` (`RESULT_VIEWS.map(...)` through `resultView`, which runs a flight first, `:399-403`). The Path view before a run (`FlightPathPane.tsx:38-50`, the pad preview with the `sim.prompt` overlay) and the other views' prompts are alternate views with their own markup and are never scanned.
**Fix:** a "before a run" scan per result view, at least for Path.

### F11 | LOW | The committed manifest names a components hash its file does not have | VERIFIED

`web/public/data/manifest.json:3` names components at `8e5cd93aa3f7`; the committed `components.generated.json` hashes to `5e4af771e75c` with the scripts' own `catalogHash` (`scripts/lib/dataManifest.mjs:15`). Motors, materials and contributors match. Dev and test builds only (the deployed build reads the `data` branch, `vite.config.ts:137`), where a browser caches the components under a hash that names other content. No gate compares the two.
**Fix:** rerun `npm run sync:preset-digests`, and a repo test that `catalogHash(file) === manifest[key]` for every file in `public/data`.

### F50 | LOW | The Gradle verification gate misses other trust forms and a switch that turns verification off | VERIFIED

`web/tests/repo/gradleVerification.test.ts:23` (`expect(xml).not.toMatch(/<trust\s+group=/)`) rejects only a trust entry that starts with `group=`; `<trust file="..." regex="true"/>` or `<trust name=...>` exempts artifacts with the test green. It never reads `gradle.properties` or the launch arguments, where `org.gradle.dependency.verification=off` or `lenient` disables it. None is present today.
**Fix:** `/<trust\b/`, and a check that no `gradle.properties` or launcher sets `dependency.verification`.

### F51 | LOW | The simulations Columns menu and the compact header summary are never scanned | VERIFIED

`web/e2e/a11y.spec.ts` opens neither. The Columns menu (`components/sim/SimulationsPane.tsx:129-155`, with the move buttons and a disabled Name checkbox) is a new call site of `CheckMenu`, which `tests/popupSurfaces.test.ts:8-15` counts per defining file, so the two Motor Dashboard scans satisfy it. The compact summary (`HeaderSummary.tsx:110-117`, glyph-only Run) never shows at the scans' 1600 px and nothing seeds `headerSummary: 'compact'`. Same form as F9 and F10.
**Fix:** a "simulation columns" popup scan and a scan with `headerSummary: 'compact'`; let the gate count `<CheckMenu` call sites.

### F52 | LOW | The examples record the pinned commit when they were copied from a local checkout | VERIFIED

`web/scripts/sync-examples.mjs:26` takes the source from `arg('src') ?? process.env.OPENROCKET_SRC`, but `:123` (`arg('src') ? { slug: 'local', ... } : pinnedUpstream()`) checks only the argument. With `OPENROCKET_SRC` set, as `docs/DEVELOPER.md:380` tells developers to do, `examples.generated.json` names the `UPSTREAM` ref for files from any commit, and `exampleLibrary.test.ts` ("is pinned to the same upstream...") passes.
**Fix:** decide the source once and record `local` whenever it is set.

## 🟡 Correctness, tests and a11y

### F12 | MED | The optimizer's stability ignores Rogers modified Barrowman and the base drag hack | VERIFIED

`web/src/services/flight/optimizer/optPoint.ts:13-14` (`buildConfiguredRocket(p.tree, p.config, 'flight')`, then `design.staticInfo()`), run in the sim worker (`engine/simWorker.ts:54-58`).

- Rogers: the kernel flag is a module variable (`openRocketEngine.ts:874`, `let rogersKbf = false`) applied at build time (`:686`, `if (rogersKbf) design.setRogersKbf(true)`) and set only on the main thread (`state/useWorkspaceEffects.ts:217`). The worker's copy is always off. `simulate` applies `options.rogersKbf` (`:770`), but `staticInfo()` runs before it, and a stability goal (`fly: false`) never simulates.
- Base drag hack: a `'flight'` build skips `withBaseDragHack` (`services/design/buildRocket.ts:24`, `engineTree.ts:124`); the Design tab's readout is a `'static'` build that includes the cone.
  **Why it matters:** with either setting on, the optimizer's stability goal, its stability limits (`domainDistance`) and its Stability column use a CP and margin different from the Design tab. Points the readout calls inside the limits are skipped, or the reverse, and the applied optimum shows a different margin. `tests/services/flight/optPoint.kernel.test.ts:23` ("reads the stability the design panel shows") runs with both off on the main thread.
  **Fix:** `design.setRogersKbf(p.options.rogersKbf === true)` before `staticInfo()`, and read the static figures from a `'static'` build. Test: a `baseDragHack: true` design with `rogersKbf: true`, expected values from the kernel's `computeStaticInfo` with the flag set.
  **Status: fixed 2026-11-29.** `evaluateOptPoint` reads from a `'static'` build when the hack is on and applies the run's `rogersKbf` before `staticInfo()`; a flown point still flies a `'flight'` build. Pinned by `web/tests/services/flight/optPoint.kernel.test.ts` ("reads the stability the design panel shows with Rogers Kbf and the base drag hack on": elliptical fins, since Kbf leaves a trapezoid on a tube unchanged; expected from `setKernelRogersKbf(true)` then `computeStaticInfo`; cp 0.42855 against 0.43954 on the old code, and each half fails alone) and "flies the design without the base drag hack cone, as a plain flight does". A flown point with the hack on now takes three builds instead of one.

### F13 | MED | Changing the density unit in the material editor reinterprets the number | VERIFIED

`web/src/components/design/MaterialEditor.tsx:50` (`useState<number | null>(material ? fu.toUi(material.density) : null)`, "In the field's unit"), `:58` (`fu.toSi(dens)`), with the `UnitChip` at `:150`. Same pattern in `design/useCustomMaterialForm.ts:36, :48`, whose chip shares the scope (`MaterialPicker.tsx:112`). The draft is held in the display unit, so switching the chip keeps the digits and changes their meaning.
**Why it matters:** open a 1850 kg/m³ material, switch the chip to g/cm³: the box reads 1850 g/cm³ and the editor turns dirty. Save writes 1.85e6, clamped to 30000 kg/m³ (`SI_LIMITS.density`, `prefs/entryValue.ts:10`); for a design material, `saveMaterial` rewrites every part using it, about 16 times too heavy.
**Fix:** hold the draft in SI and show it through `fu.toUi`, as `ShearModulusInput` does. Test: switch the chip and the saved density is unchanged.
**Status: fixed 2026-11-29.** Both drafts hold SI, shown through the new `components/design/DensityInput.tsx`, which with `ShearModulusInput` uses the new `components/common/FieldUnitInput.tsx` (SI held, field unit shown, `toSi` entry limits). An out-of-range density is now clamped as it is typed rather than at save, as the shear modulus already was. Pinned by `web/tests/components/design/MyMaterialsDialog.test.tsx` ("converts the density when its unit changes, so a save keeps the material as heavy"; read 0.65 kg/m³ on the old code) and `MaterialPicker.documentMaterials.test.tsx` ("converts the typed density when its unit changes before the save"; fails with the display-unit draft swapped back).

### F14 | LOW | The flight card lists a grounded booster's ejection charges | VERIFIED

`web/src/services/flight/launchDocs.ts:142` (`charges: chargeRows(tree)`) with `recoveryCharges.ts:86`. The previous F5 fix routed motors and devices through `flyingNodes` (`:88`, `:109`); the charge rows still walk the whole tree. **Fix:** filter `chargeRows` through `flyingNodes`.

### F15 | LOW | The power class of every configuration uses the active one's dry mass | VERIFIED (code path; threshold case reasoned)

`web/src/components/sim/RunButton.tsx:36` (`configPowerClass(tree, configOf(configs, sim), dryMass)`), also `sim/SimEditor.tsx:60-62`, `sim/useLiftoffFields.ts:15, :18`, `state/runBasis.ts:47`, `state/motorGuideSlice.ts:59, :79`, `state/runSlice.ts:77`. `dryMass` is `info.massEmpty` from the build of the selected configuration (the kernel counts only its active stages, `engine-java/src/api/java/api/OpenRocketEngine.java:630, :658`). A configuration that grounds a booster is judged at the full stack's mass, so across the 1.5 kg liftoff rule Run refuses a 25° rod or the panel caps a model at 20°, or a high-power configuration escapes the cap; the motor picker's thrust-to-weight filter is off too. `FlightCard.tsx:49` already treats other configurations' `info` as unknown. **Fix:** per-configuration dry mass from the bridge, or treat it as unknown for configurations other than the built one.

### F16 | LOW | "Launch into wind" with an AGL wind profile aims at a different wind than desktop | VERIFIED (against the Java)

`web/src/services/flight/simulations.ts:262-264` and `windLevels.ts:72` (`h = launch.windAltitudeReference === 'agl' ? 0 : ...`), also `bearing.ts:148-149`. Desktop's `SimulationOptions.getLaunchRodDirection` (`SimulationOptions.java:158-168`) reads the levels at the site elevation through the two-argument `getWindDirection`, which ignores the reference (`MultiLevelPinkNoiseWindModel.java:110-160`). The previous F14; the comments at `simulations.ts:262` and `bearing.ts:144-145` still say the app does what desktop does. **Fix:** follow desktop, or record the choice in `docs/CODE_QUALITY.md` and fix the comments.

### F17 | LOW | After a degraded boot, opening another design stops the unload journal for the session | VERIFIED

`web/src/services/storage/workspaceStore.ts:113` (`this.journalHeld = true`, set when `activeIdChecked()` threw), cleared only in the detached-create branch of `save()` (`:268`); `setActiveId` (`:331-339`) never clears it, and `saveSync` returns early while it is set (`:348`). Opening a library design or the home design before the boot workspace autosaves leaves every later unload out of the journal; edits after the last IndexedDB write are lost on close. **Fix:** clear `journalHeld` in `setActiveId`.

### F18 | LOW | A transient index read failure at boot deletes every unload journal | REPORTED (ordering reasoned)

`web/src/services/storage/workspaceStore.ts:118-121` (`new Set((await lib.list()).map((m) => m.id))`, then `clearJournal(e.key)`). `list()` reads through `IndexedDbKeyValueStore.get`, which turns a read error into null (`idbKeyValueStore.ts:180-186`), so every journal with an id is dropped as stale; the journal can be the only copy of the last edits. **Fix:** read the index with `getChecked` at boot and skip pruning on failure.

### F19 | LOW | A journal replay can overwrite another tab's newer save | REPORTED

`web/src/services/storage/workspaceStore.ts:165-181`: `journalIsCurrent` checks a stamp read at `:165`, then two awaited reads, then an unconditional `lib.write`. Another tab's autosave in that window is overwritten and that tab only gets a conflict notice. **Fix:** `writeIfUnchanged` with the stamp the check used.

### F20 | LOW | "Degraded storage" can overwrite "the saved design could not be opened" | REPORTED (ordering reasoned)

`web/src/state/store.ts:268-270` (`kind === 'degraded' || kind === 'loadFailed' ? { ...s.storageNotices, standing: notice }`), `useWorkspaceEffects.ts:111-117, :153-155`. An IndexedDB read error both marks storage degraded and rejects the load (`idbKeyValueStore.ts:199-203`); on a cold non-English load the degraded notice lands second. The previous F20. **Fix:** never let `degraded` replace `loadFailed`.

### F21 | LOW | A backup restore reports decals as restored when storing them was refused | VERIFIED

`web/src/services/storage/decalStore.ts:116` (`if (mime) await putDecalImage(bytes, mime).saved;`) with `backup.ts:177-184`. A refused write (quota) is ignored; the images show from memory for the tab, then are gone after a reload with no message. **Fix:** count refused images and report them in the restore result.

### F22 | LOW | Photo Studio settings are shared between production and the channel builds | VERIFIED

`web/src/services/storage/photoPrefs.ts:7` (`const KEY = 'astra.photoStudio';`) is the only key not built with `nsKey`; `storageKeys.ts:1` states channels share production's origin. Each build overwrites the other's settings. **Fix:** `nsKey('photoStudio')`, reading the old key once.
**Status:** fixed 2026-11-29 with the duplication audit's D96: `photoPrefs.ts:8` uses `nsKey('photoStudio')`, and production moves the old key once. Pinned by `web/tests/services/storage/photoPrefs.test.ts` ("keeps the settings under the build's own namespace, apart from other channels", "moves the settings production saved under its old key, once"). The channel half has no test (F75); an old-build tab can still lose changes (F76).

### F23 | LOW | A RockSim mass object's radius is read from `Dia`, which desktop ignores | VERIFIED

`web/src/services/files/rktImport.ts:584` (`put(n, 'radius', dia(el, 'Dia'))`) and `:580` (`bore ?? dia(el, 'Dia')`, shock cord). Desktop's `MassObjectHandler` reads `Len`, `KnownMass`, `KnownCG`, `TypeCode` and `Material`, never `Dia`, so it keeps the 12.5 mm default (a cord in a coaxial parent takes the bore). The e2e fixture `rocksim.rkt`'s "Altimeter" (`<Dia>20</Dia>`) opens at 10 mm in the app and 12.5 mm on desktop. Hidden in `fields` by F4's `rkt:masscomponent.radius` entry. **Fix:** keep the default as desktop does, or record the divergence in `docs/CODE_QUALITY.md`.

### F24 | LOW | A desktop simulation's drogue low-speed warning is dropped on the round trip | VERIFIED

`web/src/services/files/ork/passthrough.ts:180` (`'droguelowspeedwarning'` in `KNOWN_CONDITIONS_TAGS`), `ork/simulationTags.ts:22` (no entry in `SIM_PREF_TAGS`), `ork/exportSimulation.ts:115`. Desktop writes and reads it (`OpenRocketSaver.java:415`, `SimulationConditionsHandler.java:199`); the app neither reads it nor passes it through, so desktop shows its 3.048 m/s default after a round trip. Nothing flies differently. **Fix:** add it to `SIM_PREF_TAGS`, or drop it from the known list so it passes through.

### F25 | LOW | The FCPXML marker export keeps control characters that XML forbids | VERIFIED

`web/src/services/exports/videoMarkers.ts:217` copies `files/xmlUtil.escapeXml` without its `stripXmlForbidden` step. A design name carrying a control character (from an imported file) gives a file XML parsers refuse. **Fix:** call `escapeXml`.
**Status:** fixed 2026-11-29 with the duplication audit's D3: `videoMarkers.ts:3` imports `escapeXml`. Pinned by `web/tests/services/exports/videoMarkers.test.ts` ("writes no character XML 1.0 forbids, from a pasted control character in a name").

### F26 | LOW | A tube whose wall equals its radius is left out of the printable export | VERIFIED (against the Java)

`web/src/services/exports/solidMesh.ts:353` (`if (!(wall < R)) return null;`). The kernel flies it as a rod (`TubeFinSet.java:165-166, :201`); tube fins on a filled body tube reach it, since `BodyTube.addChild` copies the radius as the wall (`BodyTube.java:595-596`, `SymmetricComponent.java:105-107`). `discGeometry.ts:232-233` keeps the same case as solid. The part lands in the export's `skipped` list. **Fix:** `discSolid(R, Math.max(R - wall, 0), len)` for `wall <= R`, and a tube fin case in `FIN_FLAGS` (F8).

### F27 | LOW | An automatic disc inside a mass component is drawn at three sizes | REPORTED (pre-run check not traced)

`web/src/tree/discGeometry.ts:12, :49-50` (`FALLBACK_RADIUS = 0.012`) against `:177` (`tubeRadii(node) ?? enclosing`). The kernel resolves 0 (`RadiusRingComponent.java:15, :41`; `MassComponent` is no radial parent); the 3D view and print export use the enclosing tube's bore; the aft view and schematic (`aftScene.ts:331`, `schematicParts.tsx:353`) use 12 mm. **Fix:** `plateOuter` returns 0 when the parent has no `tubeRadii`, and the case in `geometryParity`.

### F28 | LOW | A flipped nose cone's part filter matches against the wrong end of the part ahead | REPORTED (desktop's chooser is Swing, not in the checked-out source)

`web/src/services/parts/componentFit.ts:29-33` (`aftSide = flipped ? around.previous : around.next; ... endDiameter(aftSide, 'fore')`). A flipped cone's base meets the previous part's aft end, so a tail cone behind a transition is ranked against the transition's front diameter and "Fits only" hides the right parts. **Fix:** read `'aft'` when flipped.

### F29 | LOW | A drag or stability table picked for one simulation can land on another | VERIFIED

`web/src/components/sim/AeroTableRows.tsx:84` (`setAeroTable(kind, { file: file.name, rows: aeroTableRows(await readFileText(file), kind) })`); the store writes to the active simulation when the read resolves (`state/simSlice.ts:240-250`). Switch simulations during the read and the other one flies the table. `useWindLevels.ts:86` guards the same case with `csvImport.claim()`. **Fix:** pass the simulation id captured before the `await`.

### F30 | LOW | Importing expressions overwrites edits made while the file parses | VERIFIED

`web/src/components/sim/CustomExpressionsDialog.tsx:72-73` (`importExpressions(list, found)` then `apply(next)`); `list` is captured before two awaits, and `apply` replaces the whole list. Undo recovers it. **Fix:** build from the current tree inside the action.

### F31 | LOW | A decal read in progress is applied to whichever part is selected when it finishes | REPORTED (narrow race)

`web/src/components/design/DecalFields.tsx:87` (`await f.arrayBuffer()`, up to 32 MB), then `:96` through `patchSelected` (`state/editSlice.ts:104`). Select another part during the read and part A's appearance lands on part B. **Fix:** capture the node id and write through `applyTreeAction(updateNode(tree, id, ...))`, as `FreeformFinActions.importImage` does.

### F32 | LOW | The simulations table's warning badge leaves out aero-table range findings | VERIFIED

`web/src/components/sim/SimulationsTable.tsx:44-47` (`WarningsButton`) counts flutter and kernel warnings but not `useAeroRangeFindings`, which `FlightWarnings.tsx:19-20` counts. A simulation flown past its drag table's Mach range shows no badge while Results lists the warning. **Fix:** add `useAeroRangeFindings(sim)` to the badge.

### F33 | LOW | Photo Studio number boxes accept values their sliders refuse | VERIFIED

`web/src/components/tools/PhotoFields.tsx:78-88`: the local `NumberRow`'s box has no `min`/`max` and `settled()` (`services/design/photoSettings.ts:109`) clamps only a few fields. "Sky opacity" 150 gives alpha 382 (`:278, :336`), which is saved, then refused by `colorOf` on the next load, resetting the color. **Fix:** `min={lo} max={hi}` on the box.

### F34 | LOW | The "load into the other mounts" offer is never announced | VERIFIED

`web/src/components/config/OtherMountsOffer.tsx:74` (`<div role="status" ...>`) mounts with its text (`ConfigEditor.tsx:103-105`), which by the app's own rule (`StatusLine.tsx:11`) is not announced. **Fix:** an always-mounted region in `ConfigEditor` whose children change.

### F35 | LOW | The Aero view without a build tells the user to run a simulation | VERIFIED

`web/src/components/canvas/CenterCanvas.tsx:176` (`{info ? <AeroAnalysis /> : prompt}`, `prompt` from `t('sim.prompt')`). Running does not fill the Aero pane, and on a broken design Run is blocked. **Fix:** render `AeroAnalysis` unguarded (it handles no sweep) or show `aero.unavailable`.

### F36 | LOW | A failed video recording shows a raw English error | VERIFIED

`web/src/components/canvas/flight3d/useFlightRecorder.ts:40, :53` (`setError(e instanceof Error ? e.message : String(e))`), shown in `FlightPath3D.tsx:229`; the messages come from `services/exports/flightVideo.ts:327, :332` or the browser. **Fix:** `errorText(e, t)` and `KeyedError` at the throw sites.

### F37 | LOW | The fairing is drawn without the view roll and pod angle, and as a box in 3D | VERIFIED

`web/src/components/canvas/schematic/schematicParts.tsx:200-201` and `aftScene.ts:264` (`angle: Math.PI / 2`) ignore `turn`, unlike the rail button and launch lug beside them; `rocketPieces.ts:423` always draws a box while the side view honors `fairingShape`. Drawing only (the bridge flies a fairing as a mass component). **Fix:** project by `turn` as `lugShape` does, `Math.PI / 2 + turn` in the aft view, and the profile shape in 3D.

**Status: fixed in part 2026-11-29** with the duplication audit's D6: the side and aft views turn the fairing as they turn a lug, pinned by `web/tests/components/canvas/schematic/fairingTurn.test.ts`. The 3D view still draws a box whatever `fairingShape` says.

### F38 | LOW | The drawing's info card ignores the Stats unit chips | REPORTED (intent not confirmed)

`web/src/components/canvas/InfoOverlay.tsx:18-21` (`u.fmtSym('length', info.length)` and the rest) prints in the global unit while the Stats tiles under it use their own chips (`StabilityBadge.tsx:30-35`). The same length reads in mm and inches side by side. The same pattern as D1. **Fix:** read the `stats` scopes, or record that the card follows the global unit.

### F39 | LOW | The parts sync reads XML comments and ignores the density unit | VERIFIED (0 rows wrong today)

`web/scripts/sync-components.mjs:28-30` (`blocks`) and `:67-77` (the part file's own `<Materials>`, "First definition wins"), and `:72` (`Number(b.match(/<Density>([^<]*)<\/Density>/)?.[1])`, the previous F23). The regex parser reads commented-out blocks (two `<RailButton>` blocks today, dropped only because desktop has no part under that key), so a commented-out `<Material>` ahead of a live one would win; and `<Material UnitsOfMeasure="...">` is ignored where desktop converts (`MaterialDTO.java:134-146`). Nothing compares those densities with desktop (`PresetDump.java:134-136` emits a density only for presets that state a mass). An emulation of `BaseComponentDTO.find` over all 33 packed files found no wrong row today. **Fix:** strip `<!--[\s\S]*?-->` first, apply the unit or refuse an unmapped one, and have `PresetDump` emit every preset's material and density for comparison.

### F40 | LOW | Two presets that tie on every matched field would get their digests by row order | REPORTED (no instance)

`web/scripts/sync-preset-digests.mjs:133-146` (`presetFor`). The previous F24. Three key and description pairs share type, maker, part number and description today; each differs in size, so none ties. **Fix:** as before, when the preset data next changes.

### F43 | MED | The app's own motor and part readers still count ignored parts | VERIFIED

"Ignore this part" is applied only to what reaches the kernel: `engineTree.withoutIgnored` (`services/design/engineTree.ts:23, :122`), `buildRocket`'s `present` set and `simulations.ts:75` (`flightKey`). Nothing else calls it. These walk the whole tree:

- `services/flight/powerClass.ts:34-54` (`seatedMotors`): power class, installed impulse, propellant and liftoff mass;
- `services/flight/flightConfigs.ts:146-163` (`flyingNodes`) and `:170-174` (`primaryMotor`), used by `launchDocs.ts:84, :88, :109` for the flight card's motors, certification level and recovery devices;
- `services/flight/runnability.ts:73-79` (`designBlocker`: `findMounts`, `badDimensions`, `overturnedFins`, `requiredComponent.ts:34-79`);
- `services/motors/exhaust.ts:118` (flame drawn at an ignored mount) and `services/flight/optimizer/optParams.ts:151` (parameters offered on ignored parts).
  **Why it matters:** CHANGELOG 0.5.7 says a motor in an ignored mount is not flown, and the kernel does not fly it. But ignore a mount holding an H motor and the configuration stays high power, so Run, batch runs, sweeps, the optimizer and the motor guide cap the rod at 20° (`safetyLimits.ts:13`) and add the motor's mass to the 1.5 kg rule; the flight card lists the motor, its impulse, an L1 requirement and ignored parachutes; a design whose only motor is ignored passes the "no motor" check while the kernel flies none; and a bad dimension on an ignored part still blocks every run, naming a part the build does not have. `engineTree.kernel.test.ts:37` covers only the build. The comment at `engineTree.ts:116` ("Neither sees an ignored part") holds for the engine only.
  **Fix:** skip `canIgnore(n) && isIgnored(n)` subtrees in `seatedMotors`, `flyingNodes`, `liveMotors`, the exhaust walk and the optimizer's parameter walk, and run `designBlocker` on `engineTree(tree, 'flight')`. Test: an ignored mount with an H motor, expected class and installed mass from the kernel build (`staticInfo().mass - massEmpty`).
  **Status: fixed 2026-11-29.** One predicate, `isLeftOut` in `services/design/engineTree.ts`, used by `withoutIgnored`. `seatedMotors` and `flyingNodes` skip left-out subtrees (which carries `primaryMotor`, the no-motor check, `mountExhausts`, `optimizableParams` and the flight card's loops); `designBlocker`, `launchDocs`, the failed-build message in `buildRocket.ts`, `RecoveryChargesCard` and the print report's charges, bays and motors (`reportModel.ts`) read `engineTree(tree, 'flight')`. The recovery sizing readout and `useRecoveryMass` take propellant off with the new `flownMotorCopies` (one spec per flown copy), which also fixes grounded stages and clusters there. `liveMotors` is unchanged: the `.ork` export and the drawn motor need the motor in an ignored mount. Pinned by `web/tests/services/flight/ignoredParts.kernel.test.ts` and `ignoredParts.recovery.kernel.test.tsx` (expected values from the kernel build, or the same design with the part deleted; 17 tests failed on the old code). Left as they are: `loadoutLabel` and `configLabel` keep a motor in an ignored mount, as desktop's `MotorConfigurationSubstitutor` does, since desktop has no ignore (they also name a grounded stage's motors, which desktop leaves out; not changed); the Recovery Bays pane edits design parts and keeps reading the whole tree, so an ignored chute or inner tube can differ there from the printed bay.
**Change audit: fixed in part.** The named sites hold; the flutter check (F78), the motor guide's mount (F79), the printed parts list (F80) and the stage-by-stage weighing with an ignored parallel stage (F77) still count ignored parts. The grounded-stage half of the label note is F81.

### F44 | MED | The `.rkt` and `.CDX1` exports write an ignored part's shape with weights measured without it | VERIFIED

`saveRasaero` writes geometry from `configuredTree(tree, config)` (`web/src/state/exportSlice.ts:199`) and `designSurface` (`services/files/rasaero/surface.ts:72`) walks ignored parts, while the launch weight and CG come from builds without them (`:204`, `cumulativeStageLaunch(flown, buildConfiguredRocket(flown, config))`, and `:214`, `launchMassKg: info?.mass`). `exportRkt` (`services/files/rktExport.ts`) writes every child, while its stage overrides (`:167`, `stageStacks(built, ...)`) are weighed on the build that dropped them. No file under `services/files/` calls `isIgnored` or `withoutIgnored`.
**Why it matters:** RASAero and desktop (reading the `.rkt`) get the ignored part's drag and shape with stage masses and CG that leave it out: neither the app's flight nor the whole rocket. No export note is raised; `website/docs/files-and-exports.md` covers only `.ork`, where `<isignored>` is kept.
**Fix:** for the formats with no tag, drop ignored parts with `withoutIgnored` and raise an export note (or weigh the part as written). Test: an ignored part, comparing the written geometry and weights with the kernel build.
**Status: fixed 2026-11-29.** `.rkt` (`rktExport.ts`), RASAero `.CDX1` (`rasaeroExport.ts`) and the Onshape JSON (`onshapeExport.ts`, which had the same split: ignored parts written with no mass, the center of pressure from a build without them) write from `withoutIgnored` and name each outermost ignored part (`ignoredParts` in `engineTree.ts`) in a note: `errors.rktSkip.ignored`, `errors.exportRasaeroIgnored`, `errors.exportJsonIgnored`, all locales. `.ork` keeps `<isignored>`. Pinned by `web/tests/state/exportIgnored.kernel.test.ts`: each saved file equals the save of the same design with the parts deleted, and the written stage masses, CG and center of pressure equal the kernel build's; each failed on the old code. `orkPartFlags.test.ts` now expects the ignored tube left out of the `.rkt` round trip. The `desktop` and `fields` steps pass after the change. `website/docs/files-and-exports.md` and its Spanish twin say so for each format.
**Change audit: fixed in part.** An ignored parallel stage still breaks the multi-stage `.CDX1` export and drops the `.rkt` stage overrides (F77).

### F53 | LOW | Two shipped preset corrections are held only by the correction table | VERIFIED

`web/tests/scripts/presetCorrections.test.ts:51-57` (`expect(applyPresetCorrections(cat.components)).toBe(0)`) shows only that the catalog agrees with `PRESET_CORRECTIONS`. The streamer and TAC rows are held independently by the density range test (`:59-74`); the seven BMS NB `outerDiameter` rows and the two Quest coupler rows are not, so a typo in a `to` value passes every gate.
**Fix:** derive each BMS `to` from the stated inch value (`from * 25.4`, NB20-2 from the BT-20 bore) and read Quest's `Kraft phenolic` from the build's `Quest-legacy.orc`.

### F54 | LOW | Claimed 0.5.7 fixes whose tests take hand-typed expected values | VERIFIED (tests read)

- Clustered mounts counted once per tube: `tests/services/flight/powerClass.test.ts:83-95` expects `[3]` and `[6]` by hand. The rule (`powerClass.ts:42-44`) agrees with `MotorClusterState.java:29` (`getMount().getComponentLocations().length`), but no kernel test holds nested clusters.
- Motor thrust limit: `services/motors/curveFinalize.ts:6` (`MAX_THRUST_N = 10.0e6`) matches `ThrustCurveMotor.java:24, :254`, but `engParser.test.ts:249-250` and `rseParser.test.ts:352-353` refuse only `2e7`, which any limit below it passes.
- Zero-length transition: `tests/tree/shapeProfile.test.ts:247-255` hand-types its values (the port matches `Transition.java:665-669`), and "fins and tabs on such a part are placed and sized to match" has no test.
- Cluster ring holes in the 3D view and print files: `tests/services/exports/rocketPrintExport.test.ts:84-97` uses a layout symmetric in y, so a sign slip in the frame mapping (`solidMesh.ts:259`, `rocketPieces.ts:135`) passes; `aftRingHoles.kernel.test.ts` checks one centered cluster only.
- The file fixes (material with no `type`, letter case, undeclared configurations, unreadable numbers): `orkDesktopReaders.test.ts`, `rktImport.test.ts:250-264` and `designFile.test.ts:46-58` assert the value fed in, cite desktop by class name only, and desktop never opens these inputs.
  **Why it matters:** per "Fixes" in `docs/AUDIT_PROMPT.md`, each passes whether the rule is right or wrong.
  **Fix:** kernel tests through the bridge (mount location counts, a curve at and just above the limit, a fin on a zero-length transition, an offset cluster's `clusterPoints` against the mesh hole centers), and desktop file and line citations for the importer cases.

### F55 | LOW | Two 3D flight path fixes have no test | VERIFIED (tests read)

- "No recovery deployment no longer shows one": `components/canvas/flight3d/flightScene.ts:88` (`hasAttitude(rows) ? Infinity : ...`). `flightScene.test.ts:139-153` covers only the attitude-less branch.
- "Shows the motors the flight flew with": `components/canvas/CenterCanvas.tsx:61-63` (`configOf(s.configs, selectShownSim(s))`). The only `CenterCanvas` render passes `pathResult={null}`.
  **Fix:** a scene with Θ/Φ and no deployment expecting `deployT === Infinity`; two configurations with different motors and the shown simulation on the inactive one.

### F56 | LOW | Enum values are read in any letter case, which desktop refuses | VERIFIED (against the Java)

`web/src/services/files/ork/importTags.ts:222` (`raw.trim().toLowerCase().replace(/_/g, '')`), used by `enumTag` (`:237-251`). Desktop's `DocumentConfig.findEnum` (`DocumentConfig.java:539-551`) compares the trimmed file text with `e.name().toLowerCase().replace("_","")` exactly. A hand-edited `<shape>Ogive</shape>`, `<finish>SMOOTH</finish>` or `<deployevent>Apogee</deployevent>` flies that value in the app; desktop warns and keeps the default. The 0.5.7 case rule is right for booleans and `auto`/`filled`, not for enums.
**Fix:** match `raw.trim()` exactly and send the rest to the unknown-value note.

### F57 | LOW | A desktop simulation's max time over 2400 s is dropped silently and saved back as the default | VERIFIED

`web/src/services/files/ork/importSimulations.ts:82, :91-94` (`maxTime: SIM_BOUNDS.maxTime`, `v >= min && v <= max`) with `services/storage/settings.ts:233` (`max: 2_400`); `ork/exportSimulation.ts:115` writes the default back. Desktop has no clamp (`SimulationOptions.java:430-433`) and reads any value. The CHANGELOG states the drop, but no import note does, and no test covers the import side.
**Why it matters:** a desktop file set to 3600 s re-saves at 1200 s, and desktop then cuts that flight off.
**Fix:** a keyed import note (or clamp to 2400 with the note), and an import test.

### F58 | LOW | The tree's cut, copy, paste and duplicate shortcuts do nothing on non-Latin layouts | VERIFIED

`web/src/components/design/useTreeNavigation.ts:33` (`{ x: on.cut, c: on.copy, v: on.paste, d: on.duplicate }[e.key.toLowerCase()]`). The 0.5.7 fix reached undo and redo (`layout/useUndoShortcuts.ts:20`, falling back to `e.code`) but not these; Ctrl+D falls through to the browser's bookmark dialog. The context menu advertises them (`useTreeEdit.ts:55, :70, :88, :98`).
**Fix:** share `useUndoShortcuts`' key resolution, with a test using `key: 'с', code: 'KeyC'`.

### F59 | LOW | An update in another tab still reloads a tab with an open draft dialog or a recording | REPORTED (dialogs not checked one by one)

`web/src/state/workInProgress.ts:8-30` counts a running job, the confirm and prompt stores, undo history, a failing save and an edit not yet stored. A dialog holding a local draft (the material editor, `MaterialEditor.tsx:50`; Optimize ranges; a Saved Parts edit) or a flight video recording (`useFlightRecorder`) is not counted, so a tab with empty undo history reloads with the other tab, or by itself once hidden (`UpdateToast.tsx:136-139`). The 0.5.7 fix names "a dialog open". `UpdateToast.otherTab.test.tsx` covers only undo history and an edit not yet stored.
**Fix:** a busy registry that draft dialogs, exports and recordings join, read by `workInProgress`; a test with an open dialog.

### F60 | LOW | A tab held back from the update reload can fail its next run | REPORTED (Workbox cleanup not traced)

`web/src/components/layout/UpdateToast.tsx:48-55` keeps the tab (`setHeld(true)`) on the old bundle while the new service worker activates and drops the old precache entries (as `reloadOnceLeft`'s comment says). `engine/simClient.ts:143-148` reaps idle workers after 60 s and starts new ones from the old hashed `simWorker` URL, which is then gone, so runs fail with `errors.sim.workerCrashed` in the tab kept "so nothing is lost"; lazy dialogs likewise.
**Fix:** keep one worker alive while held, or say in the held banner that runs need the reload.

### F61 | LOW | Parts inside an ignored part show their state by style alone | VERIFIED

`web/src/components/design/ComponentTree.tsx:236-249`: only the part ignored itself gets the text tag (`ownIgnored && ... t('tree.ignoredTag')`); its descendants get only `line-through` and `opacity: 0.5`, which a screen reader does not announce.
**Fix:** an `sr-only` "ignored" on rows where `ignored && !ownIgnored`.

### F62 | LOW | The base drag hack cone is not lifted on reopening when an ignored part is last | VERIFIED

`web/src/services/design/engineTree.ts:76` sizes the written cone from `aftBodyRadius(withoutIgnored(aftParts(tree)))` (written by `orkExport.ts:35` and `rktExport.ts:635`), but the reader at `:156-161` compares against `aftBodyRadius(trimmed)` including ignored parts (`designFile.ts:41`). With the hack on and an ignored tail part of another radius, the reopened design keeps the cone as a real part that every simulation flies, and the hack flag is lost.
**Fix:** compare against `aftBodyRadius(withoutIgnored(trimmed))`; a round trip test.

### F63 | LOW | A saved custom part carries the ignored flag, bay records and recovery roles | VERIFIED

`web/src/services/parts/customParts.ts:12` (`NOT_SAVED`) keeps every key except `id`, `type`, `name`, `position` and `children` (applied at `treeEdit.ts:448`). A part saved from an ignored part leaves the part it is applied to out of every build without a word, and a saved body tube carries another tube's ejection-charge records.
**Fix:** add `IGNORED_KEY`, `BAYS_KEY`, `drogue` and `MAIN_DEVICE_KEY` to `NOT_SAVED`.

### F64 | LOW | Automatic radii next to an ignored part are drawn at a radius the kernel does not fly | REPORTED (write-back not fully traced)

`web/src/services/design/autoRadius.ts:679-722` (`syncAutoRadii`) resolves against the full tree, while the kernel resolves the stripped one (`engineTree.ts:121-125`). A tube on automatic behind an ignored nose cone is drawn, and used by `tubeRadii` (motor fit, ring bores, fin tabs), at the cone's radius. `geometryParity.kernel.test.ts` never generates an ignored part.
**Fix:** resolve readouts on `withoutIgnored`; add ignored parts to the generator.

### F65 | LOW | A tube fin set on a transition or nose cone is never re-resolved | REPORTED

`web/src/services/design/autoRadius.ts:637` (`parent.type === 'bodytube' ? ... : num(parent, 'outerRadius', NaN)`) with `tree/tubefins.ts:11-13`: the stored `outerRadius` wins. The kernel uses the parent's `getRadius(x)` at the fin's position (`TubeFinSet.java:388-399`). `geometryParity.kernel.test.ts:174` (`inTube &&`) builds tube fins on body tubes only.
**Fix:** `stationRadius(parent, front)` for tapered parents, and tube fins on transitions in the generator.

### F66 | LOW | Guide-aware clearance ignores the simulation's Rod or Rail choice | REPORTED (behavior reasoned)

`engine-java/src/api/java/api/GuideClearanceListener.java:105-107` (`Math.min(lugLength, buttonLength)`) and `:126-127` (`Math.max(lug, button)`) take whichever guide leaves first; the launcher kind is not sent (`services/flight/simulations.ts:102`, "None is flown"). With the setting on, a design with a lug and buttons flown from a Rail clears when the lug leaves: an early exit, a low exit speed and a long "rail length needed". The settings hint (`en.json:665`) describes a per-launcher rule.
**Fix:** send the launcher kind and survey only lugs for a rod and only buttons for a rail; key the result on it when guide-aware is on.

### F67 | LOW | The simulations table's Downrange is shown for a flight that did not land | VERIFIED

`web/src/components/sim/simColumns.ts:71` (`downrange: landing ? distanceFromPad(landing) : null`) against `SimSummary.tsx:193` (`Number.isFinite(s.groundHitVelocity) && downrange != null`). A flight stopped by Max sim time gets a "Downrange" that is not a landing distance, while Results shows none.
**Fix:** one helper with the landed gate for both; a `simColumns.test.ts` case.

**Status: fixed 2026-11-29** with the duplication audit's D8: `flightFigures` (`simColumns.ts:59-76`) gates downrange on the ground hit and both read it. Pinned by `web/tests/components/sim/simDownrange.kernel.test.tsx`. The other views that take an unlanded flight's last point as its landing are F82.

### F68 | LOW | "Rail length needed" shows a dash when no rod is long enough | VERIFIED

`web/src/components/sim/simColumns.ts:128` with `SimulationsTable.tsx:209`. The bridge sends `null` for "never reaches it" and leaves the key out for "not computed" (`OpenRocketEngine.java:1665-1669`); the table shows both as a dash, while Results warns "Never reaches it" (`SimSummary.tsx:113-117`).
**Fix:** render null as `t('sim.railNeverReaches')` in the warning tone.

### F69 | LOW | Moving a column right from the keyboard loses focus | REPORTED (reasoned from React's keyed reorder)

`web/src/components/sim/SimulationsPane.tsx:142-147` (`MoveButtons` in keyed rows, `CheckMenu.tsx:56-57`): the ▶ swap moves the focused row's DOM node, which blurs it, and at the end the button turns disabled. These buttons are the only keyboard path (drag is pointer-only).
**Fix:** restore focus to the same button after `moveCol`; a test on `document.activeElement`.

### F70 | LOW | Switching the optimizer's stability unit keeps the Seek target's digits | VERIFIED

`web/src/components/sim/OptimizerDialog.tsx:124-130` (`switchUnit` resets the limits, "Calibers and a length do not convert", but not the target). Seek 2 cal, switch to Length, and the search runs toward 2 m.
**Fix:** reset the target too when `goal === 'stability'`.

### F71 | LOW | The new Max wind column shows an app estimate without saying so | VERIFIED

`web/src/components/sim/simColumns.ts:121-127` (`maxWindMs(r.launchRodVelocity)`, exit speed x tan 20°, "A display figure only" in `services/flight/weathercock.ts:6`), labeled "Max wind for {{angle}}" like the Results tile. The house rule allows an app-side estimate only if it says it is one.
**Fix:** mark it as an estimate in the label or the header title.

### F72 | LOW | A Sticker or Clamp decal on a fin's right side may not draw | REPORTED (desktop's renderer is not in the checked-out source)

`web/src/components/canvas/rocket3d/rocketPieces.ts:386` (right face `-u`) with `services/design/decal.ts:84` (the fin `HALF_TURN`) and `decalTexture.ts:117-121`: with default transform the right side samples u in [1, 2], where the Sticker mask is 0 and Clamp gives the edge column. `decalUvs.test.ts:99-104` pins the `-u` geometry only.
**Fix:** compare with desktop's `RocketMeshBuilder.mirrorFinRightTextureCoordinates`; map the right side into [0, 1] if desktop does, or record that it matches desktop.

### F74 | LOW | The flight video name fix has no test that fails without it | VERIFIED (tests read)

D10's defect is in `web/src/components/canvas/flight3d/FlightPath3D.tsx:86` and `:156` (the component must read `selectDesignName`). Its pin, `web/tests/components/canvas/flight3d/flightScene.test.ts:31-37`, passes an already resolved name to `flightVideoNaming` and expects `exportFilename(['Bertha', 'flight'], '').slice(0, -1)`, which is the helper's own body (`flightScene.ts:177`). Put `tree.name` back in the component and every test still passes. The record says so.
**Fix:** a jsdom test of `FlightPath3D` with `FlightPathScene` mocked (`vi.mock`), a design with no `tree.name` and a `loadedMeta.name`, asserting the name the recorder's `naming` returns.
**Status: fixed 2026-11-29.** `web/tests/components/canvas/flight3d/FlightPath3DControls.test.tsx` ("names the flight video after the design as every other export does") renders the view with WebGL mocked, wraps the real `useFlightRecorder` to keep the `naming` it is handed, and requires `Bertha-flight` for a design with no `tree.name` loaded from a file named Bertha. It fails with `tree.name` put back.

### F75 | LOW | Nothing tests that a channel build leaves production's old Photo Studio key alone | VERIFIED (tests read)

`web/src/services/storage/photoPrefs.ts:13` (`if (ON_CHANNEL || ...)`). `photoPrefs.test.ts` runs only with no channel (`__APP_CHANNEL__` undefined). Drop `ON_CHANNEL` from that line and the suite passes, while a channel build would then copy production's settings under its own key and delete `astra.photoStudio`, so production's settings are lost on its next load.
**Fix:** a case with `vi.stubGlobal('__APP_CHANNEL__', 'beta')` before the module loads, asserting the old key is neither read nor removed.
**Status: fixed 2026-11-29.** `__APP_CHANNEL__` is replaced at build time, so the case mocks `storageKeys` as a channel build instead. Pinned by `photoPrefs.test.ts` ("leaves production's old key alone on a channel build, which shares the origin"), which fails with `ON_CHANNEL` dropped from the guard.

### F76 | LOW | Photo Studio changes made in a tab still on the previous build are lost after the move | REPORTED (reasoned from the code)

`web/src/services/storage/photoPrefs.ts:13`: once `nsKey('photoStudio')` exists, production never reads `astra.photoStudio` again. A tab that has not reloaded into the new build (an update held back, or a channel tab before its own rebuild) still writes the old key, so changes made there after another tab moved the settings never reach the new build, and the old key stays in storage. Blocked storage, a failed write and a second tab on the same build were traced and lose nothing.
**Fix:** in production, move the old key whenever it is present (its presence after the move means an older build wrote it later), not only when the new key is missing. A channel's older build writes it too, which is the trade the move already makes.
**Status: fixed 2026-11-29.** Production moves the old key whenever it is present, and every save there also removes it. Without the removal, an older tab's save followed by a save here would leave the older settings to win the next load; with it, the old key is present only when an older build saved last, so the latest save wins either way. Pinned by `photoPrefs.test.ts` ("takes what a tab still on the previous build saved after the move", which fails on the earlier code, and "keeps a change made here over what an older tab saved before it", which fails with the removal on save taken out).

### F77 | LOW | An ignored parallel stage breaks every stage-by-stage weighing | VERIFIED (code and bridge read)

`canIgnore` (`web/src/services/design/engineTree.ts:18`) lets a parallel stage be ignored, and `withoutIgnored` leaves it out of the build. But `stageIdsByTopStage` (`services/design/stageStack.ts:6-7`) and `stageStacks` (`services/files/rocksim/stageStacks.ts:27`) take their ids from `findStages` on the whole tree, and `setStageActiveById` throws for an id outside the build (`engine-java/src/api/java/api/OpenRocketEngine.java:531-535`, "is not a stage"). So, with an ignored strap-on in a design:

- the print report and the `.ork` design info: `configMotors` (`services/report/reportModel.ts:215, :227-232`) catches the throw and gives every motor a loaded mass of NaN (all but the last stage's when the configuration is the one built);
- the multi-stage RASAero export: `cumulativeStageLaunch` (`services/files/rasaero/stageLaunch.ts:14-16`, called at `state/exportSlice.ts:216` with the whole tree) throws and the export fails with an engine error;
- the `.rkt`: `stageStacks` returns `undefined`, so every stage override is dropped with a skip note and the file loses `UseKnownMass` (desktop then weighs the stages itself); if the ignored stage is also grounded, the `finally` (`stageStacks.ts:34`) throws and the save fails.

`buildRocket.assemble` (`:46-48`) already guards with its `present` set. **Fix:** take the stage ids from `engineTree(tree, 'flight')` in `stageIdsByTopStage` and `stageStacks`. Test: an ignored strap-on in a two-stage design, expected loaded masses, stage figures and launch cells from the same design with the strap-on deleted.

**Status: fixed 2026-11-30.** `stageIdsByTopStage` and `stageStacks` take their stages from `engineTree(tree, 'flight')`, so the report's loaded masses, RASAero's launch cells and the `.rkt` stage overrides weigh only the stages the kernel holds. Pinned by `web/tests/services/design/ignoredStrapOn.kernel.test.ts` (an ignored strap-on of two on a two-stage design against the same design with it deleted; all four fail on the old code, the last also with the strap-on grounded).

### F78 | LOW | The fin flutter check warns about an ignored fin set | VERIFIED

`web/src/services/flight/finFlutter.ts:184` (`flutterFindings` walks `tree.components`), fed the whole design by `components/sim/useFlutterFindings.ts:15-20`, shown in the flight warnings (`FlightWarnings.tsx:18`) and the simulations table badge (`SimulationsTable.tsx:43`). An ignored fin set, or one on a grounded booster, gets a flutter verdict from a flight that did not carry it. **Fix:** walk `flyingNodes(tree.components, config, isPlanarFinSet)` for the simulation's configuration. Test: an ignored fin set that flutters on the flight gives the findings of the design with it deleted.

**Status: fixed 2026-11-30.** `flutterFindings` takes the simulation's configuration and walks `flyingNodes`; `useFlutterFindings` passes it. Pinned by `web/tests/services/flight/finFlutter.test.ts` ("judges only the fin sets that flew", "leaves out a grounded booster's fin set"; both fail on the old code). The change audit found the same defect in the fin set's own **Fin flutter** dialog (`components/design/FinFlutterReadout.tsx`), fixed the same day: it reads no margin for a set `flyingNodes` leaves out of the active simulation's configuration and says why (`finFlutter.notFlown`, all ten locales). Pinned by `web/tests/components/design/FinFlutterReadout.test.tsx` ("reads no margin for an ignored fin set, which the run did not fly"; fails on the old code).

### F79 | LOW | The motor guide flies its candidates in an ignored mount | VERIFIED

`web/src/components/sim/MotorGuideDialog.tsx:57` offers every mount (`findMounts(tree)`) and `:60-61` opens on the first seated one, ignored or not. `runMotorGuide` puts each candidate there (`state/motorGuideSlice.ts:78`), and `assemble` drops it (`services/design/buildRocket.ts:40`), so every row is the same flight of the other mounts under a different motor's name, or every row is refused for having no motor. A mount in a grounded stage behaves the same. **Fix:** offer only `flyingNodes` mounts, or refuse an ignored or grounded mount with a note. Test: the guide's mounts for a design with an ignored mount equal those of the design with it deleted.

**Status: fixed 2026-11-30.** The guide offers `flyingMounts(tree, config)` and opens on `primaryMountId`, the mount `primaryMotor` already chose; the two dialogs share `useSimPick`. Pinned by `web/tests/components/sim/MotorGuideDialog.test.tsx` ("offers the mounts of the design without it, even when a flyable motor is seated there"; opened on the ignored 24 mm mount on the old code).

### F80 | LOW | The printed parts list weighs an ignored part at 0 | VERIFIED (bridge read)

`web/src/services/report/reportModel.ts:280` runs `stageParts` on the whole tree, and `:136-141` reads each row's mass with `componentInfo`, which throws for a part outside the build (`OpenRocketEngine.java:723-726`); the catch leaves 0. An ignored part, and everything in it, prints with its dimensions and 0 g, unmarked, in the report and in the `.ork` design info. **Fix:** leave ignored subtrees out of the rows (as the charges and bays now are), or mark them ignored and print no mass. Test: the report's rows of a design with an ignored part equal those of the design with it deleted, or carry the mark.

**Status: fixed 2026-11-30.** `stageParts` skips an ignored part and its contents, as the charges and bays do. Pinned by `web/tests/services/flight/ignoredParts.kernel.test.ts` ("lists the parts of the design without the ignored mount, and none of its contents"; fails on the old code).

### F81 | LOW | An unnamed configuration's label is not desktop's motor list | VERIFIED (against the Java)

`web/src/services/flight/flightConfigs.ts:267-277` (`loadoutLabel`, `configLabel`) joins the designation of every seated motor with " + ". Desktop's default name (`{motors}`, `core/.../formatting/MotorConfigurationSubstitutor.java`) skips an inactive stage (`:128-131`, `:246-251`), writes one entry per stage joined with "; " (`:113`), and counts copies, "3× A3-4" (`:208-211`, `:277-279`). So a configuration that grounds a booster is labeled with the booster's motor, and a cluster reads as one motor. The flight configuration comment (`:33`) says the label is desktop's motor list. **Fix:** port the substitutor's walk (per stage, active stages, copies) for the label. Test: labels for a grounded booster and a clustered mount, expected from the Java's rules written out with file and line.

**Status: fixed 2026-11-30.** `loadoutLabel` follows the substitutor: an entry per flying stage with parts, in tree order, joined with "; "; a stage's own mounts only, each motor once per cluster and pod copy (`seatedMotors` now records the stage); a stage's motors sorted and a repeat written "3× name". Four choices differ from desktop on purpose, each stated in the code comment, the test and `website/docs/flight-configurations.md`: desktop keeps an empty entry for a grounded stage or one with no parts (`:128-131`, so a grounded booster reads "A3; ") where the app gives none; desktop wraps the label in brackets (`FlightConfiguration.java:41`, `DEFAULT_CONFIG_NAME = "[{motors}]"`) and the app does not; a flying stage with no motor shows the no-value dash where desktop writes "None", so the service stays free of translation; a motor reads as manufacturer and designation without the delay, as before. A stage whose parts are all ignored counts as one with no parts, as the kernel's copy of it has none. `website/docs/flight-configurations.md` describes the label. Pinned by `web/tests/services/flight/loadoutLabel.test.ts` (seven of nine fail on the old code).

### F82 | LOW | The landing panel, the Ground track and the drift and forecast sweeps take a flight cut off by the time limit as landed | VERIFIED

`web/src/components/canvas/environment/EnvironmentLanding.tsx:123-137` ("Lands", with distance and bearing), `components/canvas/flight3d/FlightTerrainParts.tsx:113`, `services/flight/groundTrack.ts:72-86` `groundTrackLine` (the Ground track's landing marker, distance and bearing), `state/driftSweepSlice.ts:87-91` (the cell counted as landed and its point put in the hull) and `services/flight/forecastHours.ts:93` (each hour's landing, and the spread at `EnvironmentLanding.tsx:116-117`) all read `landingPoint`, the last track point, with no ground-hit check. The D8 fix gates the results tile and the simulations table on `summary.groundHitVelocity` (`components/sim/simColumns.ts:63`). So when Max sim time cuts off the descent, Results shows no downrange, but the Environment tab says where the rocket lands and the drift sweep plots a point in the air. The optimizer's landing distance (`services/flight/optimizer/optGoals.ts:67`) also reads the last point, which is what desktop's `LandingDistanceParameter.getResultValue` does (`getLast(TYPE_POSITION_XY)`), so it is right. **Fix:** a `landedPoint(branch)` that requires the branch's own `GROUND_HIT` event, used at those five sites. Test: a kernel flight cut off by max time shows no landing at each, as `simDownrange.kernel.test.tsx` does for the table.
**Status: fixed 2026-11-29.** `landedPoint(branch)` in `services/flight/groundTrack.ts` returns the last finite point only for a branch with its own `GROUND_HIT`; the five sites and `flightFigures` (the tile and table) use it, so one gate serves all, per branch. A branch that did not land shows "Did not land within Max sim time" (`flight.notLanded`, all locales) and no distance, bearing or point; the drift sweep counts only landed cells. `optGoals.ts` keeps the last point, as desktop's `LandingDistanceParameter.getResultValue` does. Summary-only sweep runs carry every branch's events, so the gate needs nothing added. Pinned by `web/tests/services/flight/landedPoint.kernel.test.tsx` (a kernel flight cut off at 3 s, the same landed, and a two-stage flight whose booster lands and sustainer does not; 11 of 17 failed on the old code). Left: a branch that meets higher terrain before the cut-off ends on the terrain in 3D while its readout shows the note, and the forecast map hides when the main flight did not land even if some hours did. **Change audit: complete** for the sites it names; the two items left are F83 and F84.

### F83 | LOW | The terrain readout says a flight did not land while the 3D path shows it on the terrain | VERIFIED

`web/src/components/canvas/flight3d/FlightTerrainParts.tsx:124-125` (`const engine = landedPoint(branches[i]); if (!engine) return [{ i, landed: null }];`) drops the whole row to "Did not land within Max sim time" when the kernel has no `GROUND_HIT`. But `rowsOnTerrain` (`components/canvas/flight3d/terrainTrack.ts:48-54`) cuts the track where it first meets the terrain whether or not the branch landed (`landed` is read only at `:57`, for carrying a landed flight down past the kernel's end). So with terrain above the pad, a descent that reaches the hill inside Max sim time but would reach the pad's level only after it is drawn ending on the ground, at a point the panel knows (`end`, `:122`), while the panel says it never landed. Before the F82 fix the row showed that terrain point (beside a wrong engine landing). **Fix:** keep the terrain point when the drawn track ends on the terrain, and put the note in place of the engine's landing only. Test: a kernel flight cut off by max time over a `heightAt` that rises above its last altitude shows the terrain point and the note.
**Status: fixed 2026-11-29.** `rowsOnTerrain` (`canvas/flight3d/terrainTrack.ts`) reports `metTerrain`, carried by `flightScene` as the 3D path's own cut, and the readout shows that point for a branch that met the terrain, with the note only in place of the engine's landing. Pinned by `landedPoint.kernel.test.tsx` ("puts a cut-off flight whose descent meets a hill ..."; the point was missing before). **Change audit: complete.**

### F84 | LOW | The forecast landing map is hidden when the flown flight did not land, even when hours did | VERIFIED

`web/src/components/canvas/environment/EnvironmentLanding.tsx:161` (`{landing && (<LandingMap ...`) with `landing = landedPoint(branches[0])` (`:66`). When the result being viewed was cut off by Max sim time, "Fly the hours" still runs and the table lists the hours that landed, but the map of their landings and the drift ellipse (`spread`, `:116`, drawn only by `LandingMap`) never show, though `hourLandings` (`:115`) holds them. Reaching it needs a descent near the time limit, where a change of air between hours moves the landing time across it. **Fix:** draw the map whenever `hourLandings` is not empty, with the flown flight's landing ring only when it landed (`LandingMap`'s required `landing`, `common/map/LandingMap.tsx:24`, drawn as the ring at `:63` and named in the label at `:52`, becomes optional). Test: a flown flight cut off and hours that land show the map with the hour samples.
**Status: fixed 2026-11-29** as proposed; the map's label without a landing is `landing.mapLabelSamples` (all locales). Pinned by `landedPoint.kernel.test.tsx` ("maps the hours that landed though the flown flight did not"; no map before). **Change audit: complete.**

### F85 | LOW | The Configurations views number a stage by a branch the kernel never flies | VERIFIED (against the Java)

`web/src/services/flight/stageBranches.ts:20-27` gives stage `k` a branch when it flies, the stage numbered above it flies, and its separation event is not `never`. The kernel needs more on two counts.

- **The event has to fire.** A separation is queued only when `isSeparationEvent` matches an event in the branch (`BasicEventSimulationEngine.java:430-441`). Ignition, burnout and ejection match only an event from a motor whose mount is in that stage itself (`StageSeparationConfiguration.java:24-58`, `mount == ignition`), ejection only from a motor with a charge (`BasicEventSimulationEngine.java:543-547`), and upper-stage ignition only a motor in the stage numbered above (`:60-70`). So a booster with no motor seated in the configuration, on the default ejection separation (`KERNEL_SEPARATION`, `tree/kernelDefaults.ts:117`), or with a plugged motor, never separates and flies with the stage above, but reads "Stage 2" in the table header, on its separation card and over its bays, and every stage below it reads one higher than the chart, events table, CSV, flight card, 3D path and KML. `unnamedPartLabel.test.tsx:131-146` pins exactly that case (a motorless unnamed booster as "Stage 2"). An altitude or apogee separation the flight never reaches cannot be told before the run.
- **Grounding a stage grounds its parallel stages.** The bridge grounds with `_setStageActive(n, false)` (`OpenRocketEngine.java:537`), which also clears every stage inside it (`FlightConfiguration.java:254-279`), but `stageFlies` (`flightConfigs.ts:284-286`) still says a pod in a grounded stage flies. With the top stage grounded, `flies.indexOf(true)` (`stageBranches.ts:22`) picks its pod as branch 0 where the kernel starts from the first active axial stage (`Rocket.java:319-329`); with a middle stage grounded, the stage below its pod is given a branch the kernel refuses (`:564`, the pod is inactive). Reaching it needs a grounded stage that carries a pod with a stage flying below it.

The rule is new kernel knowledge in the app held by one kernel case (`stageBranchLabel.kernel.test.tsx`: three axial stages, the middle set never to separate), with no motorless, parallel or grounded case. **Fix:** require, for ignition, burnout and ejection, a seated motor in a mount whose own stage is `k` (and a charge for ejection), and for upper-stage ignition one in stage `k - 1`; treat a stage inside a grounded stage as grounded. Or read the branches from the configuration's flown result where there is one, as `flightBodies` does (D172). Test: kernel flights of a two-stage design with the booster mount empty, and of a grounded sustainer with a pod above a flying booster, labels expected from the flown branches' `STAGE_SEPARATION` sources as `stageBranchLabel.kernel.test.tsx` does.
**Status: fixed 2026-11-29** by following desktop instead of predicting branches: the Configurations table, the separation card and the bays pane head a stage by its name, else its type, the same for every configuration, as `FlightConfigurableTableModel.getColumnName` does (the stage's `toString()`). `services/flight/stageBranches.ts` and its kernel test are removed, so no app-side copy of the kernel's separation rules is left. Pinned by `unnamedPartLabel.test.tsx` ("an unnamed stage ... reads as its type ... whatever the configuration"). Two unnamed stages read alike there, as on desktop; the flight views still number branches.

### F86 | LOW | The stage headers follow the configuration being edited, on rows and a pane that show others | VERIFIED

`web/src/components/config/ConfigsPane.tsx:35` passes the edited configuration to `separationColumns`, which heads each stage column with that configuration's branch number (`configColumns.tsx:90-93`). The table lists every configuration, one per row, so in a design whose configurations differ in grounding or separation (the case the per-configuration grounding exists for), the header names a stage by a number the other rows' flights do not use: with a middle stage set never to separate in the edited row, the third stage's column reads "Stage 2" over a row whose flights call it "Stage 3". Selecting another row renames the columns. The Bays sub-tab (`RecoveryBaysPane.tsx:67-69, :78`) heads design-level bays by the edited configuration too, with the toolbar that shows which one it is hidden (`ConfigsPane.tsx:62`), so a stage grounded in a configuration chosen on another sub-tab reads by its type there. Desktop's header is the stage's name, else its type, for every row (`FlightConfigurableTableModel.java:109`). **Fix:** head the columns and the bays by a label that does not depend on the selection (the design's own branches: every stage flying, the design's separations), and keep the configuration's number on its separation cards; or number each row's cell. Test: a table of two configurations that differ in a never-separating middle stage keeps the same headers whichever row is selected, and each matches the flown branches of the configuration without overrides.
**Status: fixed 2026-11-29** with F85: the headers no longer depend on any configuration.

### F87 | LOW | A rail-exit margin over 6 cal reads "Stable" in the ok tone | VERIFIED

`web/src/services/flight/simReport.ts:20-21` `railBand` has three bands, so `stabilityTone` and `railVerdictKey` (`:34-40`, commented "no over-stable band") give a rail-exit margin over 6 cal "Stable" in `text-ok-400`. The Simulations tile reads them (`components/sim/SimSummary.tsx:67-68`), and the motor guide raises no issue for it (`components/sim/motorGuideIssues.ts:23-25`). The same figure on the pad reads over-stable in the warning tone (`stabilityState`, `:10`; `stabilityVerdictKey`, `:43`). The owner's bands put over 6 in the over-stable warning band on the pad and at rail exit alike, and D7's Status says so. The rail-exit margin differs from the pad figure (a partly burned motor, the real speed), so a long, thin design near 6 cal can read over-stable on the pad and "Stable" at rail exit, or the reverse. The test pins the gap: `web/tests/services/flight/simReport.test.ts:120` (`[7, 'stability.stable', 'text-ok-400']`), and the "same word in the same tone" loop (`:65`) stops at 6. **Fix:** give `RailBand` an `overStable` band above `STABILITY.overStable` with the warning tone and `schematic.overStable`, so `stabilityVerdictKey` is `railVerdictKey` and `stabilityToneOf(stabilityState(cal))` is `stabilityTone(cal)` for every finite margin; decide whether the motor guide flags it (a new `guide.issue` key in each locale) or only colors it. Test: the loop in `simReport.test.ts:65` over values past 6, and `:120` expecting the over-stable key and tone at 7.
**Status: fixed 2026-11-29** as proposed: `railBand` has an `overStable` band, `railVerdictKey` is removed and `stabilityVerdictKey`, `stabilityTone` and `stabilityState` all read `railBand`; the motor guide flags it (`guide.issue.railOverStable`, all locales). Pinned by `simReport.test.ts` (the loop now runs to 12 cal, and "names the band its tone colors" expects the over-stable key in the warning tone at 6.01 and 7) and `motorGuideIssues.test.ts` (`railOverStable` at 7, none at 6). **Change audit: complete.**

### F88 | LOW | Both browser engines round `Math.rint` ties up, not to even | VERIFIED (generated code read; JVM run)

TeaVM's `Math.rint` is `return round(a)` (`TMath.java:118-120` in teavm-classlib 0.15.0), and `JvmSemanticsPlugin` sends that call to `JvmCasts.round` (`jl_Math_rint` in `openrocket-engine.mjs` is `Long_toNumber(j_JvmCasts_round(x))`). So in both targets `rint` rounds a tie toward positive infinity, gives 0 for NaN and plus or minus 2^63 for an infinity or anything past it, and loses the sign of a negative zero; the JVM's rounds a tie to even and returns NaN, infinities and large values unchanged. The change moved it: before, TeaVM's `round` rounded ties away from zero, so `rint(-2.5)` went from -3 to -2 (right) and `rint(-1.5)` from -2 to -1 (wrong). Readers: `MathUtil.reducePi` (the radial direction of a mass object, ring or inner tube, an inner tube's rotation, a pod set's angle, a fin set's base angle, a world coordinate's longitude) and the kernel's unit rounding and delay strings (`Unit`, `DegreeUnit`, `RadianUnit`, `InchUnit`, `FractionalUnit`, `GeneralUnit`, `ThrustCurveMotor.getDelayString`). Demonstrated through `getComponentFields` on a mass object's `radialDirection`: the JVM reads back π for π and π for -3π; the new JS engine reads -π for both (the old one read -π and π). The angles feed only sines and cosines, so no flight or mass figure moves, and parity and the golden are unchanged; what differs is the angle the kernel reports and a last digit of kernel-formatted text at an exact tie. **Fix:** send `Math.rint` and `StrictMath.rint` to a `JvmCasts.rint` (ties to even; NaN, infinities and values of 2^52 or more returned unchanged; the sign of zero kept), with a test taking its values from the JVM (`radialDirection` π and -3π read back, and a `rint` tie through a kernel reader).

**Status: fixed 2026-12-05.** `JvmSemanticsPlugin` sends each call to `Math.rint` or `StrictMath.rint` to `JvmCasts.rint`, which rounds a tie to even, returns NaN, the infinities and values of 2^52 or more unchanged, and keeps the sign of a zero. Pinned by `web/tests/engine/jvmSemantics.kernel.test.ts` ("rounds a tie to even in Math.rint"), on both targets: a mass object's `radialDirection` of π, -π and -3π reads back π, -π and π, the JVM's values. `npm run audit` passes all five steps with parity and the golden unchanged.

## 🟢 Dead code

### F41 | LOW | Test-only exports and store actions | VERIFIED

- `web/src/services/design/treeEdit.ts:786` `export function isFirstStage`: imported only by `tests/services/design/treeEdit.test.ts:20`; `components/design/useSelectedComponent.ts:39` repeats it inline (`stages[0]?.id === node.id`). Previous F25.
- `web/src/state/store.ts:36` re-exports `selectRunIds`, which only `tests/state/store.test.ts:14` imports through the store. Previous F25.
- `web/src/state/simSlice.ts:194` `duplicateSim` and `:219` `deleteSim`: called only by tests; the UI calls `duplicateSims` and `deleteSims`.
  All pass the export-reach gate (F6). **Fix:** call `isFirstStage` from `useSelectedComponent` (or delete it), drop `selectRunIds` from the re-export, and have the tests call the plural actions.

### F42 | LOW | Five value exports used only in their own file | VERIFIED (grep of src, tests, e2e, scripts and `vite.config.ts`)

`services/app/capabilities.ts:13` `CAPABILITIES`, `services/app/device.ts:57` `isAndroid` and `:75` `deviceClass`, `services/app/remoteData.ts:74` `manifestEntries`, `i18n/index.ts:70` `LANGUAGE_WAIT_MS`. No gate reports them (F5). **Fix:** drop the `export` keywords.

---

## What the desktop steps do not compare

Read from `check-desktop-fields.mjs`, `ork-check/OrkFields.java`, `ork-check/OrkCheck.java`, `check-ork-opens.mjs` and `orkDesktopSamples.test.ts`. None of these steps ran today (F2).

- Part names: `OrkFields.java:83` writes `name`, but `check-desktop-fields.mjs:489-505` compares only `fields`, so the previous F11 fix has no gate.
- The rocket itself (`OrkFields.java:75`): designer, comment, revision, kit name, design type, reference type and custom reference.
- `ComponentFields` has no key for: shear modulus and material group, appearance (paint, shine, decal, inside appearance), color and line style, the preset link and the document materials, freeform point coordinates (only `planformArea`, so two outlines of equal area pass), `lineLengthAuto` and `cordLengthAuto`.
- Simulations: base humidity (so the previous F9 fix has no gate), stepper, random seed, the speed warnings (F24), forecast levels, lookup tables, weather source, flight summary and status.
- The sample generator builds no fairing, preset part, decal, custom expression, photo studio setting, document material, lookup-table simulation, three-stage design or app-extension element (airfoil diamonds, `finleradius`, `spillholediameter`, `caseairframe`, `nozzleexitdiameter`, `maxmotorlength`, `ejectionbays`, `ismain`, `deployjoint`, `isignored`, `designnotes`, `launchguide`, `weathersource`), so the `desktop` step never sees the warnings those raise.
- The `rkt:` entries that accept desktop's default also apply to the RockSim source fixture, so they can hide importer disagreements (F23).
- The `desktop` step's `KNOWN`: two RockSim notes (parachute area, ring tail), each tied to `source/rocksim.rkt`, with reasons that match desktop's warnings.

## Upkeep

Not counted above. Grouped by rule.

**A comment, doc or test title that states something untrue or out of date**

- `docs/CODE_QUALITY.md`, against `npm run metrics` and today's run: `:42` 7,169 functions (8,832), 108 over 100 lines (129); `:43` and `:134` 120 over complexity 15 (128); `:44` and `:144` 152 catch blocks (161); `:45` and `:161` 429 and 408 non-null assertions (607); `:46` and `:165` 29 `as unknown as` (31); `:66-68` `defaultNode` 224 (222), `TreeSchematic` 231 (213), `createPainter` 206 (205); `:134` `writeCommon` 42 (43), `rowGeometry` 36 (37), settings 34 (36), `importOrk` 33 (42); `:119` "2 components over 500 lines" (1, `SettingsTabs.tsx` 516); `:166-167` 36 disables (34); `:133` `MotorGuideDialog` 35 imports (38); `:114-117` `rktImport` 844 (849), `openRocketEngine` 840 (926), `treeEdit` 807 (820), `autoRadius` 735 (742); `:100-104` `store` 318 (326), `editSlice` 172 (191), `configSlice` 246 (257), `simSlice` 200 (282); `:169` `workspaceStore` 352 (373); `:39` and `:149` 651 files, 8,286 tests, 8 repo checks (744, 9,045, 12 files in `tests/repo`); `:40` coverage (F2); `:152` "All 368 values" against `engine-java/audit.mjs:63` `--expect-lines 407`; `:174` "digests are still synced from the 24.12 release", while `engineBuild()` (`scripts/lib/openrocketJava.mjs:170-187`) refuses any build but the `UPSTREAM` ref.
- `docs/CODE_QUALITY.md` "Where the app differs from desktop on purpose" lists neither `services/design/finTabAuto.ts:27` ("Deliberately differs from desktop") nor the 18 rows `scripts/lib/presetCorrections.mjs` changes (FlisKits streamers, Giant Leap TAC chutes, BMS NB nose blocks, Quest couplers).
- `docs/DEVELOPER.md:99`: knip "values stay strict" (F5); "Coverage floors sit about 2 points below actual" (F2).
- `docs/ARCHITECTURE.md:212`: every RockSim `CantAngle` converted from degrees "at all six sites"; the code keeps it in radians both ways (`rktImport.ts:389`, `rktExport.ts:309-310`).
- `.github/workflows/sync-catalogs.yml:3-4`: "components from the OpenRocket-Components database"; the source is `openrocket/openrocket-database` at the build's submodule pin plus `internal`.
- `web/scripts/check-offline-data.mjs:26`, `check-update-flow.mjs:17`, `check-offline-help.mjs:12`: "Must match services/storage/settings.ts" sits above unrelated constants; the key is at `scripts/lib/previewCheck.mjs:8`, with no note.
- `web/src/services/flight/simulations.ts:262` and `bearing.ts:144-145`: "as SimulationOptions.getLaunchRodDirection does" (F16).
- `web/src/services/parts/componentFilter.ts:21`: "or the part ahead of a flipped nose cone" does not say which end (F28).
- `web/tests/services/flight/optPoint.kernel.test.ts:23` title "reads the stability the design panel shows", and `web/src/engine/openRocketEngine.ts:876` "The aerodynamics every design built from now on reports" (main thread only) (F12).
- `web/src/components/design/PropertyPane.tsx:9-10`: keying the panel does not stop a pending await from patching the new selection (F31).
- `web/src/components/sim/simOptionFields.ts:26`: "the bridge always builds a BarrowmanCalculator"; it swaps in the lookup calculators when a simulation carries tables (`OpenRocketEngine.java:577-585`).
- `web/src/components/canvas/schematic/schematicParts.tsx:352`: "its 85% cap"; `internalExtent` (`tree/partExtent.ts:7-13`) has none.
- `web/src/components/canvas/charts/ChartPanelFrame.tsx:51`: `/** Goes in <defs>. */` sits above `PanelReading`; it describes `PanelClip` (`:62`).
- `web/src/tree/nodeProps.ts:5`: "Rejects non-finite values" sits above `innerTubeRadius`; it describes `num`/`numOpt`.
- `web/src/tree/position.ts:13`: an orphan JSDoc ("start" is a child's leading edge...) documents no declaration.
- `web/src/tree/finPlanform.ts:261`: cites `TrapezoidFinSet.java:90`'s clamp, which the bridge's constructor path never reaches (it refuses a negative chord, `ComponentFactory.java:86-89`).
- `web/src/tree/tubefins.ts:278-279`: "unless `outerRadiusAuto` is set" reads as if `tubeFinRadius` honors the flag; it ignores it.
- `web/src/state/simSlice.ts:125`: "Names are never reused, even after deletions"; `addSim` starts at `s.sims.length + 1` (`:189`).
- `web/src/state/editSlice.ts:180`: "OK on an unedited dialog records nothing"; no dialog with an OK button calls `updateDesignMeta`.
- `web/src/services/files/ork/exportParts.ts:108`: "Passthrough goes last"; it is last only within `header()`.
- `web/src/services/exports/flightPathExport.ts:1`, `flightPath/colors.ts:3`, `flightPath/options.ts:4`: cite `info.openrocket.core.file.flightpath`, which does not exist at the pinned commit.
- `web/src/services/storage/keyValueStore.ts:9`: `update` "Atomic across tabs"; the localStorage store is atomic within one tab only.

**A comment or test title that narrates history (the comment-history gate misses these)**

- `web/tests/tree/podLayout.kernel.test.ts:61`: "(D58)" in a test title; the gate (`commentsStateTheConstraint.test.ts:12-13`) needs the word audit or finding beside the ID.
- `web/src/components/sim/simColumns.ts:156`: "before the chooser existed".
- Files the gate does not read (no history found in them today): `web/compatibility.html`, `web/public/capability.js`, the root `push`, `pushversion` and `version` scripts, `.gitignore`, `.gitattributes`, `engine-java/*.bat`, `gradle.properties`.

**A duplicated helper, formula or list that has drifted**

- The solid-at-wall-equals-radius rule: `exports/solidMesh.ts:353` against `tree/discGeometry.ts:232-233` (F26).
- XML escaping: `exports/videoMarkers.ts:217` against `files/xmlUtil.escapeXml` (F25, now fixed).
- The fairing drawing: side, aft and 3D views (F37).
- The first-stage test: `useSelectedComponent.ts:39` against `treeEdit.isFirstStage` (F41).
- Shear modulus entry: `tools/FlutterFields.tsx:45-58` (`kind="pressure"`) against `design/ShearModulusInput.tsx` (the `shearModulus` quantity). No number is wrong today.
- Roving focus: `design/TreeContextMenu.tsx:40-50` against `common/useMenuPopover.ts:60-88`; ArrowUp with no item focused goes to `n-2` in the copy.
- `web/tests/services/files/orkDesktopSamples.test.ts:163-164`: `l.latitudeDeg ?? 0`, `l.longitudeDeg ?? -80.6` against the writer's `KERNEL_LAUNCH_SITE` (28.61, -80.6).

**User docs that state something the app does not do:** `docs/ARCHITECTURE.md:212` above; none found in the user docs the slices read.

### Upkeep added by the change audit

Citations that moved since the full audit: the `tubefins.ts:278-279` comment is now at `tubefins.ts:8-9`; the F16 comment at `bearing.ts:144-145` is now `bearing.ts:27-28`, and the one at `simulations.ts:262` is now the `rodHeadingDeg` comment at `windLevels.ts:96-99` ("as `SimulationOptions.getLaunchRodDirection`", which with AGL wind levels it is not); F25's escaper was at `videoMarkers.ts:83` (fixed).

**A comment, doc or test title that states something untrue or out of date**

- `web/src/services/files/ork/importConfigs.ts:130` ("An unreadable one keeps the mount's, as desktop ignores it"), the `orkDesktopReaders.test.ts:102` describe title and the CHANGELOG 0.5.7 ignition delay sentence: desktop's `IgnitionConfigurationHandler` leaves the delay `null` and `MotorMountHandler.java:95` unboxes it, so desktop fails to load such a file.
- `web/tests/services/files/designFile.test.ts:50-51` ("as GeneralRocketLoader does", zipped behind another file): `GeneralRocketLoader.loadStep1` (`:163-176`) reads only the first entry, and `loadRocket` (`:217-221`) requires `<RockSimDoc` in the first bytes, which the fixture's `<?xml` header fails.
- `web/src/services/files/decodeText.ts:39`: "falls back to windows-1252, as desktop reads RASP"; desktop decodes every `.eng` as ISO-8859-1 (`RASPMotorLoader.java:23`) with no UTF-8 attempt.
- `web/src/services/design/engineTree.ts:116`: "Neither sees an ignored part" (F43).
- `web/src/components/design/FreeformFinActions.tsx:50`: "Resized before any canvas" (F47).
- `web/scripts/lib/presetCorrections.mjs:12-13`: desktop's lookup is case-sensitive only within the file (`BaseComponentDTO.java:192`), then falls back case-insensitively to its built-in Kraft phenolic (`Databases.java:82, :302`); `:6` "(1.9 oz/yd²)" is 1.97. `engine-java/extract/MMROCKET-SIM` states 958.7 kg/m³ and 3.3 g where the code uses 943.49 and the CHANGELOG 3.2 g; `engine-java/ATTRIBUTION.md:99` "corrects nine catalog parts" (18 rows).
- `SECURITY.md:91` (SEC-4): "`npm run gate:e2e:core` ... a policy that blocks the app fails it"; only a block on the boot path does (no spec listens for `securitypolicyviolation`, `e2e/base.ts:155-158` fails on no console error, and that build has no `VITE_DATA_BASE`).
- `docs/DEVELOPER.md:319`: every `gates.yml` job restores `node_modules` from a lockfile cache; `engine` has none and `website` caches its own. `:108`: `noEmDash.test.ts` "header lists what it scans"; the scope is the `files` array (`:65-79`).
- `docs/ARCHITECTURE.md:339`: the CSP is written into `index.html`; it is written into every built page, `compatibility.html` included (`vite.config.ts:112-115`).
- `CHANGELOG.md` 0.5.7: "A **Columns** menu offers every figure the results show" and the `simColumns.test.ts:28` title; CP at launcher exit (`SimSummary.tsx:48, :68-72`) is not offered. Lines 34-35 describe an **Ejection charge…** button and **Save to design** in a parachute or streamer editor that the app does not have (sizing is on Configurations ▸ Bays).

**A comment or test title that narrates history (the comment-history gate misses these)**

- `web/src/components/sim/simColumns.ts:173-174`: "a list saved before the name could move".
- `website/docs/glossary.md:179` "(once called the stats strip)" and its Spanish twin `:167`.

**A duplicated helper, formula or list that has drifted**

- `tree/tubefins.ts:24-30` (`tubeFinWall`) against `services/design/autoRadius.ts:644-647` and `BodyTube.java:595-596`: on a filled parent it uses the tube radius where the kernel uses the body radius clamped to it; reached only by the 3D view's fallback for unsynced trees (`rocketPieces.ts:404`), and `tubeFinWall.kernel.test.ts` uses a tube radius below the body radius, so it cannot see the case.
- The downrange gate: `simColumns.ts:71` against `SimSummary.tsx:193` (F67, now fixed; the views left were F82, now fixed with one `landedPoint`).
- Unit entry: `components/common/FieldUnitInput.tsx:31` (`onChange(fu.toSi(ui))`) repeats `prefs/entryValue.ts:51-65` (`onSi`) with a different refusal rule: a value `toSi` refuses (non-finite after conversion, past about 1e305) clears the stored value instead of being skipped. No realistic entry reaches it; `onSi(fu, onChange)` is the same call without the drift. (Second fix batch.)

**From the landing and stage label batch (F83, F84)** (all three resolved by the terrain, forecast map and stage branch batch)

- A comment that states something untrue: `web/src/components/config/configColumns.tsx:87` ("Numbered as the flight views number branches, by stage order") holds only while every stage ahead flies a branch of its own (D171).
- A test title its fixture no longer isolates: `web/tests/services/flight/groundTrack.test.ts:66` ("has no landing point at all when there is no track") passes `{}`, which now has no `GROUND_HIT` either, so it passes on the event gate alone and no test covers a landed branch with no track.
- UI text that names a label the app shows differently: `web/src/i18n/locales/es.json:1245` (`flight.notLanded` spells out the Max sim time setting in full) against the label at `:610`, which abbreviates it; the other nine locales use their label's words.

**User docs that state something the app does not do (English, `website/docs/`)**

- Scaling: `designing-a-rocket.md:190` and `features.md:17` say rail buttons (and in `features.md`, lug bores) keep their size; `services/design/scaleRocket.ts:69, :71` scales both, as desktop's scalers do. The two pages also contradict each other.
- A drogue speed warning: `designing-a-rocket.md:61`, `safety.md:23`, `running-a-simulation.md:171`. The kernel's check is commented out (`BasicEventSimulationEngine.java:675-682`) and the app has no drogue threshold; `settings.md:172` is right.
- The launcher card: `running-a-simulation.md:27`, `glossary.md:201, :289` and `safety.md:45` name it after the design's guides; it is always "Launcher" with a Rod/Rail choice (`LaunchRodSection.tsx:35-47`), which no page documents. The rod and wind fields are "Leans toward" and "From", not "Direction" (`glossary.md:285, :287`, `running-a-simulation.md:27`).
- `optimization.md:12`: "Stability is the on-pad figure the design panel shows" (F12).
- `settings.md:204-208` omits **Header summary** and **Information**; the header summary is documented nowhere in either language.
- `getting-started.md:36-42, :59` ("five tabs", no Benchtop; a "rail exit check" tool that does not exist, four tools missing), `comparison-mmrocket-sim.md:41, :59` ("Custom X-Y plots: Not available"; the app has **Y against X…**), `overview.md:31-34` (five pages missing from the outline).
- The 0.5.7 design warnings (recovery density, a motor that cannot be loaded, a motor too wide for its mount) are on no page.

**From the stability band batch (F87)** (resolved by the stability band fix batch)

- User docs that state something the app does not do: `website/docs/views-and-analysis.md:259` ("under 1 caliber is under-stable, over 6 is over-stable, and anything between is shown as fine") and its Spanish twin `views-and-analysis.md:193` give the old two-band reading; the tile now reads "Marginal" in the warning tone from 0.8 to 1 and "Unstable" in the danger tone under 0.8, and no page states those bands for the pad or for rail exit (`running-a-simulation.md:165` names the three words without their edges).

**From the browser engine JVM semantics batch**

- Comments and a test that described the `BigInt` crash the plugin removes. **Fixed 2026-12-05**: `openRocketEngine.ts` (`assertFiniteCurve`), `services/motors/motorCurve.ts` (`curveProblem`) and `services/motors/motorSpec.ts` (the weights check) now say why the app checks before the bridge; `tests/services/motors/motorSpec.test.ts` titles the weights case by its behavior; `tests/services/design/buildRocket.test.ts` fakes OpenRocket's NaN error instead of the `BigInt` message.
- Docs that left out the `Math.round` rewrite. **Fixed 2026-12-05**: `engine-java/README.md` lists three rewrites and says what `rint` does (F88); `JvmSemanticsPlugin`'s comment says three and states the assert case in the present tense; the `src/teavm/` row of `docs/AUDIT_PROMPT_ENGINE.md` names the rounding and the line count. The history in `jvmSemantics.kernel.test.ts`'s NaN comment is in the present tense.

**From the stability band fix batch**

- UI text that names a stability word the app shows differently: the Polish Benchtop keys mixed two words for stability on one result card. **Fixed 2026-11-29**: every Polish Benchtop stability key (`railStability`, `lowStability`, `overStability`, `stabilityNote`, `colStability`) uses the one word the Benchtop keys already used; the other nine locales used one word each already.
- UI text with the wrong number after the new edge: `simpleTool.lowStability` prints 0.8, and the English and Spanish strings kept the singular written for 1. **Fixed 2026-11-29**: both read the plural, as their `marginalStability` strings do.

**Spanish twins (`website/i18n/es/docusaurus-plugin-content-docs/current/`) that disagree with English**

- Wrong values: `settings.md:111`, `glossary.md:197, :307` and `features.md:6` give RK4 as the default (the code and English say RK6, `settings.ts:254`); `settings.md:151` and `features.md:18` give speeds 0.25x to 4x (0.1x to 16x); `views-and-analysis.md:154` says a 1x flight plays in 8 seconds and names a follow-camera button (its Spanish label) that is gone; `settings.md:170-176` lists a pilot opening speed threshold the app does not have; `settings.md:112` omits the custom aerodynamic data exception.
- Sections in English and missing in Spanish: `running-a-simulation` (Columns, Custom aerodynamic data); `settings` (Playback Effects and Event labels, RASAero fin interference, Flyer); `views-and-analysis` (3D light and pan, 3D path attitude, motors, recovery, smoke and pad, event labels, video, Effects, Director cameras, Flight card); `designing-a-rocket` (Ignoring a part, Opens at, Fin flutter, ejection charge sizing and saving, Base drag hack); `tools` (Ejection charge, Fin flutter, Motor Dashboard, Exhaust styles); `glossary` (Base drag hack, Fin interference, RK6); `features` (Ignore a part, Base drag hack, Columns); `comparison-openrocket` (Ignore and Base drag hack rows).
- English pages changed with an unchanged twin: `comparison-mmrocket-sim.md`, `files-and-exports.md` (26.11 thumbnail, `<isignored>`, the hack cone, the designer in exports), `overview.md` and `safety.md` (RK6), `offline-and-installing.md` (the multi-tab update paragraph, `:50`), and `flight-configurations.md` (no Bays section in Spanish; outside the change set).

## Not checked

- `npm run audit` in `web/` stopped at coverage, so the `repo`, `samples`, `desktop`, `fields` and `helpers` steps were not run. The engine audit (`npm run audit` in `engine-java/`) was not run in this audit. No Vitest, Playwright (axe included), `check:fields`, `check:ork`, parity or build was run.
- Desktop's Swing sources are not in `engine-java/.openrocket-src` (core only), so `FinSetConfig.calculateAutoTab`, `ComponentPresetChooserDialog` (F28) and desktop's UI fields were not compared.
- `PresetDump` and `MotorDump` were not run; the per-type preset counts are inferred from the scripts' write-time refusals and a green publish run. The app's stated-mass densities were not compared with `PresetDump`'s.
- The flutter constant and aspect-ratio convention in `services/flight/finFlutter.ts` were not settled against one authoritative source.
- Skimmed only: `services/files/rasaero/sustainer.ts:138-155`; `services/design/{appearance,decal,finImage,photoSettings}.ts` and the coefficient rows of `services/map/magneticDeclination.ts`; the compare sections of `geometryParity.kernel.test.ts` and most of `geometryParityEdges.kernel.test.ts`; `check-update-flow.mjs` beyond its first 60 lines; the repo tests `docsMatchTheProject`, `scriptsReferenced`, `e2eSections`, `gradleVerification`, `openMeteoPrivacy`, `userFileReads`, `websiteFooter`; `channel-deploy.yml` and `dependency-audit.yml`.
- D7, D8 and the engine (E) items of the previous run were not rechecked. Memoization and render cost were not profiled. Locale prose was not read (keys and character checks only).
- Change audit: no gate was run (see its section), and no fix test was run on the code before its fix, so "fails without the fix" was judged by reading. With no diff, the change inside each file was not visible. The 338 changed `engine-java/` files outside `src/api/` were left to the engine audit. Read only in part or not read: in `components/canvas`, about 45 of the changed files (charts, terrain, ground map, pad, smoke, launch guide, photo render and skies); in `components/{config,design,layout,tools}`, `ConfigEditor`, `DeploymentSection`, `SeparationSection`, `AppearanceSection`, `DecalFields`, `useCustomMaterialForm`, `FileMenu`, the header dialogs, `PhotoFields`, `PhotoTool` and `LandingParts`; in `components/sim`, `MotorGuideDialog` and most test bodies; in `services`, `myMaterials`, `materials`, `motorPicker`, `exhaust`, `graphics`, `flightVideo`, `reportPdf`, `pdfPage`, `optSearch` against desktop's optimizers, and most of `weather/openMeteo.ts`; the changed e2e specs other than the a11y and surface files (titles only); `JsonLite.java` was read by one agent only. Whether a thrust over the limit is refused on paths other than `.eng` and `.rse` import was not traced. Desktop's Swing sources (3D fin sides and decals, F72; spinner limits) are not in the checkout.
- Fix batch audit (F73 to F76): full Playwright and the `engine-java` audit were not run; no repo test was run on the code before its fix. Realistic fin images were judged from synthetic shapes (triangle, half disc, jagged edge, combs under the cap) timed on a scratch copy, not from photographs. The locale strings for `freeform.imageTooComplex` were checked for presence only. The 3D view's use of the stage names and the video name was read, not rendered.
- Second fix batch audit (F77 to F81): no gate or test was run; full Playwright, a full `test:quick` after the `DensityInput`/`FieldUnitInput` refactor and the `engine-java` audit were not run. "Fails without the fix" was judged by reading. Not traced: the 3D flight replay's name matching of file results (`flightSources.ts`) when an ignored part shares a flown part's name; the build checks (`motorBlocked.ts`, `motorWidth.ts`), which read the whole tree on purpose as a physical-fit check; the drawn design and its image exports, which show an ignored part beside the build's length, mass and CG (a view choice, not a file a tool reads); `recoverySizing.descentMass`'s subtracting booster propellant from the whole rocket's mass, which predates the batch. The F77 throw was read in the bridge, not run.
- Duplication fix batch audit (F82): no gate or test was run; full Playwright and the `engine-java` audit were not run. "Fails without the fix" was judged by reading, and "before" was read from the coverage report's copies of the sources, not from git. The fairing views were read, not rendered; the German note figures were reasoned from `Intl.NumberFormat`, not shown. Not traced: whether `series: 'summary'` runs (drift and forecast sweeps) carry each branch's events, which the F82 fix needs.
- Landing and stage label batch audit (F83, F84): no gate or test was run; full Playwright, the web audit's `samples`, `desktop` and `fields` steps and the `engine-java` audit were not run. "Fails without the fix" was judged by reading. The summary-only sweep runs were traced in the bridge, not run (the kernel test mocks the worker with full-series flights). The terrain panel, the forecast map and the 3D path were read, not rendered. The branch order of parallel and never-separating stages was reasoned from the engine's source, not flown. Locale strings were checked against each language's Max sim time label only; the rest of their prose was not read.
- Terrain, forecast map and stage branch batch audit (F85, F86): no gate or test was run; full Playwright, the web audit's `samples`, `desktop` and `fields` steps and the `engine-java` audit were not run. "Fails without the fix" was judged by reading. The branch order of parallel stages, of a grounded stage carrying a pod and of a separation that never fires was reasoned from the engine's source, not flown. The terrain readout with heights drawn taller, the forecast map and the Configurations table were read, not rendered. Desktop's Swing configuration table was taken from its earlier citation; the Swing sources are not in the checkout. The `landing.mapLabelSamples` strings were compared with each locale's `landing.mapLabel`; the rest of the locale prose was not read.
- Stability band batch audit (F87): no gate or test was run; full Playwright, `dupes`, the repo checks, `npm run audit` in `web/` and the `engine-java` audit were not run. "Fails without the fix" was judged by reading. The badge, summary, schematic, 3D callout and rail-exit tile were read, not rendered (no screenshot pass of the new tones). The sweep for other thresholds was a grep of comparisons against numbers near a margin, caliber or stability name, plus the readers named in the section; a threshold held under another name and compared elsewhere would be missed. Locale strings were read for the verdict, guide and Benchtop keys only. The CHANGELOG was not checked for an entry on the new bands.
- Stability band fix batch audit: no gate or test was run; full Playwright, `npm run audit` in `web/` and the `engine-java` audit were not run. "Fails without the fix" was judged by reading. The rail-exit tile, the pad badge, the schematic, the 3D callout, the Benchtop card and both guides were read, not rendered (no screenshot pass of the tones). The threshold sweep was a grep of comparisons against numbers beside a stability, margin or caliber name and of the band literals; a threshold held under another name would be missed. Locale prose was read for the stability, guide and Benchtop stability keys only. The CHANGELOG has no entry on the new bands (searched, not a finding under the bar).
- Browser engine JVM semantics batch audit (F88): Playwright, coverage and `npm run check -- desktop` were not run. The JVM values came from a scratch harness calling the bridge on the classes `npm run audit` built, not from desktop OpenRocket. "Fails without the fix" was run against the pre-change engine left in `web/dist` (no `JvmCasts` and no coast message in it), not against a build of the previous source. Not every int cast in the generated JavaScript was traced (a `| 0` is also TeaVM's int arithmetic); the long casts and `Math.round` were. The stats panel and Run notice for the zero-length tube fin set were read and their text produced through the app's own functions, not rendered.

## Recommended order of attack

0. **The ignore feature's gaps, from the change audit.** F43 and F44 are fixed in part; finish them with F77 (stage ids from the flown tree), F78, F79 and F80, each with a test against the same design with the part deleted, then F62, F63 and F64 beside them, and F81 with the label. Then the cheap security items F45, F46, F47 and F49, and the missing fix tests F53, F54 and F55.
1. **The two MED correctness fixes.** F13 and F12, both fixed and judged complete by the second fix batch audit.
2. **F2, then the steps it blocked.** Raise coverage or record a lowered floor, then run `repo`, `samples`, `desktop` and `fields` and report what they find.
3. **Small verified fixes:** F14, F17, F21, F22, F25, F29, F30, F32, F33, F34, F35, F36, F24, F26.
4. **Gate gaps:** F3 (per-file failures in `OrkCheck`), F4 (narrow the six entries, with F23), F11, F5 with F6, F41 and F42, F7, F9, F10, then F8 (readers, generator cases, seeds), adding F27 with its case.
5. **The rest:** F15 (per-configuration dry mass needs a bridge figure), F16 (follow desktop or record the choice), F18, F19, F20, F28, F31, F37, F38, F1, F39; from the change audit, F56 to F61, F65 to F72, and the gate gaps F48, F50, F51 and F52; from the fix batch, F73 (cap the points the fin trace pushes), the missing tests F74 and F75, and F76; from the duplication fix batch, the 3D half of F37 (F82 is fixed); from the landing batch, F84 (an optional landing ring) and F83 (keep the terrain point), each with a kernel flight cut off by max time (both now fixed); from the stage branch batch, F85 (a separation that cannot fire, and grounding's reach into pods) and F86 (headers that do not follow the selection), each tested against flown branches; from the stability band batch, F87 (the over-stable band at rail exit) with D173 (Benchtop's own threshold) and the views page's band sentence (all three now fixed); from the stability band fix batch, D174 (Benchtop's unstable tone and guide word) and D175 (the over-stable verdict's case) in `docs/AUDIT_DUPLICATION.md`; from the JVM semantics batch, F88 (`Math.rint` to a half-even `JvmCasts.rint`).
6. **Upkeep**, with `docs/CODE_QUALITY.md` refreshed from `npm run metrics`. F40 waits for the next preset data change.
