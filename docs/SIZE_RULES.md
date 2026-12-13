# Size rules: one list, one cleanup step

Built. See Status at the end.

## The problem

Many sizes are limited by another size: a wall by its radius, a ring's outer edge by its bore, a shoulder by its cone, a fin tab by the tube under it. Today each rule is handled separately at each place a value comes in or goes out. The tube wall rule alone is handled in more than twenty places, in five different ways:

- **refuse:** the panel keeps the old wall;
- **thin:** `.ork` open leaves 0.1 mm of bore;
- **keep solid:** `.rkt` open and catalog rows with an ID of 0;
- **skip the part:** the coupler and engine block in the 3D view and the print export;
- **draw a solid rod:** every other tube.

Most edits never check at all. A coupler wall can end up past its radius in many ways:

- shrinking the body tube around it;
- scaling the rocket;
- pasting it into a narrower tube;
- picking a catalog part;
- undo;
- opening a RockSim file.

## The fix

1. **One rule list** (`web/src/services/design/sizeRules.ts`). Each entry names:
   - the field;
   - the part types it covers;
   - the limit, worked out from the part and its parent;
   - what happens when you type past the limit (refuse or clamp);
   - what happens when anything else breaks it (thin, clamp, raise, or warn only).
2. **One cleanup step** (`settleSizes(tree)`). It runs after the automatic radii are worked out and applies every entry in the list. Then it writes the fixed values into the design and returns a note for each value it changed. It runs after:
   - every edit, which covers scaling, paste, move, drag and catalog pick;
   - opening `.ork` and `.rkt` files;
   - loading a saved workspace.

   Undo restores a design that was cleaned when it was saved, so it needs no extra step.

3. **The panel reads the list** for its limits and refusals, instead of `atMostRadius`, `RING_BOUNDS`, `RAIL_BUTTON_BOUNDS`, `patchWall`, the shoulder refusal and the tab depth limit.
4. **Outputs stop checking.** The 3D view, schematics, print export, Onshape export, DXF, `.ork` and `.rkt` export and both engines read the stored values as they are. A broken size can no longer reach them, so their separate clamps and skips are removed. They are listed at the end.

A size changed by the cleanup step shows a short note. Undo brings back the old value.

## The rules

"Typed" is what the panel does with a value typed past the limit. "Otherwise" is what the cleanup step does when anything else breaks the rule.

| #   | Rule                                                                  | Parts                                                                            | Typed  | Otherwise                                                                 | Today                                                                                                 |
| --- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| R1  | Wall at most the radius; a typed wall leaves at least 0.1 mm of bore  | body tube (not filled), inner tube, coupler, engine block, launch lug, tube fins | refuse | clamp to the radius: the part becomes solid, as desktop and the engine do | 5 different behaviors (above)                                                                         |
| R2  | Wall at most the widest end radius                                    | nose cone, transition (not filled)                                               | clamp  | clamp                                                                     | 3D draws a 0.1 mm bore; print and Onshape make it solid; no warning                                   |
| R3  | Ring outer radius at least its bore                                   | centering ring                                                                   | clamp  | raise a fixed outer radius; shrink the bore under an automatic one        | an automatic outer radius is left smaller than the bore; print skips the ring; DXF draws a solid disc |
| R4  | Ring bore fits the inner tubes through it                             | centering ring                                                                   | warn   | warn                                                                      | warning only (kept)                                                                                   |
| R5  | Rail button parts fit: ID at most OD; base plus flange at most height | rail button                                                                      | clamp  | settle in factory order                                                   | settled only at sim time; `.ork` and Onshape write the unsettled values                               |
| R6  | Shoulder radius at most its end radius                                | nose cone, transition                                                            | clamp  | clamp                                                                     | skipped when the end is automatic; `.ork` open and Onshape do not clamp                               |
| R7  | Shoulder with a length needs a radius above 0                         | nose cone, transition                                                            | refuse | seed 25 mm less the wall, capped at the end                               | a 0 loaded from a file stays (`ZERO_SHOULDER`)                                                        |
| R8  | Shoulder wall at most the shoulder radius                             | nose cone, transition                                                            | clamp  | clamp                                                                     | no limit at all                                                                                       |
| R9  | Fin tab depth at most the tube radius at both tab ends                | fin sets                                                                         | clamp  | clamp                                                                     | never rechecked when the tab or the tube changes                                                      |
| R10 | Tube fins fit around the body for their count                         | tube fins                                                                        | warn   | warn                                                                      | warning only (kept)                                                                                   |
| R11 | Shape parameter in range: 0 to 1, Haack 0 to 1/3                      | nose cone, transition                                                            | clamp  | clamp                                                                     | `.ork` open stores a Haack value above 1/3                                                            |
| R12 | Counts, cant and tab offset in range                                  | fins, parachutes, clusters                                                       | clamp  | clamp                                                                     | already clamped where read; moves into the list                                                       |

With R7 in the cleanup step, a 0 loaded from a file is seeded the same way the engine does it, so `ZERO_SHOULDER` and its test exception go away.

## Decided

- **A wall that becomes thicker than its part** (R1), for example when the tube around it shrinks, is set equal to the radius, so the part is solid. This matches desktop and the engine, so the app does not differ from desktop here.
- **Solid parts from the catalog and files** (R1): a catalog row or RockSim file with an ID of 0 stays solid. Opening an `.ork` with a wall past the radius makes the part solid, with a note, instead of thinning it to 0.1 mm of bore (`importWalls.ts`). Only a typed wall is refused.
- **Nose cone and transition walls** (R2): clamped to the radius, so the shell is solid, as the engine does. The 3D view stops drawing a 0.1 mm bore.
- **A ring with an automatic outer radius smaller than its stated bore** (R3): the bore shrinks to the outer radius; Auto stays on.
- **The cleanup note** shows as a line under Design warnings until dismissed.
- **A count of 0 or less** where one is needed (fins, rings, lugs, pods) is raised to the least allowed by the cleanup, not left for the pre-run check.
- **Shoulder limits** (R6, R8) are applied by the cleanup only to a shoulder with a length; the panel still holds a typed value to the limit.
- **A fin tab** may end exactly at the fin's end.
- **A catalog part the cleanup resizes** loses its catalog link, since it no longer matches the row.

## Checks that go away

Once the cleanup step owns a rule, these stop being separate code:

- **Tube wall (R1):**
  - `componentFields.ts` `atMostRadius`;
  - `DimensionFields.tsx` `patchWall` and `boreProps` (now read from the list);
  - `importWalls.ts`;
  - `requiredComponent.ts` `wallsPastRadius` and its warning;
  - `discGeometry.ts` `discDims` null return and `boreAt`;
  - `tubefins.ts` `tubeFinWall` clamp;
  - `rocketPieces.ts` `annulusGeometry` solid fallback and `addDisc` skip;
  - `solidMesh.ts` tube fin default wall;
  - `rocketPrintExport.ts` skipped list for walls;
  - `onshapeExport.ts` zero radius coupler;
  - `rktExport.ts` ID clamp;
  - `motorBlocked.ts` and `motorPicker.ts` clamps.
- **Nose cone and transition wall (R2):**
  - `rocketPieces.ts` `shellGeometry` 0.1 mm floor;
  - `treeEdit.ts` `hollowWall` check, moved into the list.
- **Ring (R3):**
  - `RING_BOUNDS`, `settleRingBuild` and `settleRingOuterLoad`, folded into the list;
  - `ringOuterWithBore`;
  - `solidMesh.ts` null ring;
  - `dxfExport.ts` solid disc fallback;
  - `aftScene.ts` inside-out ring.
- **Rail button (R5):**
  - `RAIL_BUTTON_BOUNDS`, `settleRailButtonLoad` and `settleRailButtonBuild`, folded into the list;
  - `settleLinkedDimensions` and its two callers.
- **Shoulder (R6 to R8):**
  - `endShoulderClamp`;
  - the panel's shoulder refusal;
  - draw clamps in `rocketPieces.ts`, `schematicShapes.tsx` and `solidMesh.ts`;
  - `meridian.ts`, which gains the clamp it lacks today by reading clean values.
- **Fin tab (R9):**
  - `liveBounds` tab depth, moved into the list;
  - `finTabSpan` and `markingGuide.ts` clamps.
- **Shape parameter (R11):**
  - `rktImport.ts` clamp, now done by the cleanup step;
  - `outerProfile` clamp.

## Order of work

1. Build the list and `settleSizes` with tests, one rule at a time. Each rule gets a test that breaks it through every path above and checks the cleaned result.
2. Run `settleSizes` after edits, imports and workspace load. Run the full suite and the kernel parity tests: the engines must fly exactly the stored values.
3. Point the panel at the list.
4. Remove the output checks listed above, one group at a time, with the print, 3D and Onshape tests passing after each.

## Status

All four steps are built.

- **List and cleanup:** `web/src/services/design/sizeRules.ts` holds R1 to R12 and `settleSizes`. Tests per rule and path are in `web/tests/services/design/sizeRules.test.ts` and `web/tests/state/sizeNotes.test.ts`.
- **Where it runs:** after every edit commit (`syncDerived` in `treeEdit.ts`), after `.ork` and `.rkt` open (`settleImported`), on a new design and on workspace load (`hydrate`). Panel keystrokes edit an unsettled draft, so a value on the way to another (typing 5 on the way to 54) does not clamp other parts; the cleanup runs when the edit is committed.
- **Notes:** shown under Design warnings with a dismiss button, in all 10 locales. Undo and redo clear them.
- **Panel:** limits come from `sizeLimit` and `sizeBounds`, refusals from `typedRefusal`, the tab depth from `tabDepthLimit`. `linkedDimensions.ts`, `importWalls.ts`, `endShoulderClamp` and the `ZERO_SHOULDER` exception are gone.
- **R1** also writes the radius as the wall when a left-out wall's kernel default is past it.
- **Outputs:** the clamps listed above are removed from the 3D view, schematics, print, Onshape, `.rkt` export, the motor fit and block checks, the marking guide and the shape profile. The wall warning (`wallsPastRadius`) is removed.

Kept on purpose:

- `ringOuterWithBore` and `boreAt`: they run while automatic radii and shoulders are resolved, before the cleanup sees the tree.
- The `.ork` reader keeps the desktop loader order for rail buttons and rings (`settleRailButtonLoad`, `settleRingOuterLoad`), so a file the desktop would load cleanly opens without notes.
- Comparisons against a bore equal to the outer radius in `annulusGeometry`, `discSolid` and the DXF writer: R3 allows a ring with no material, and there is nothing to draw or cut.
- Read-site range clamps for counts and cant (`countOf`, `finCant`), which also guard trees in tests and previews that never pass the cleanup.
- The tube fin wall taken from the parent stays capped short of the tube radius in `syncAutoRadii`.

Open questions:

- Should undo and redo keep the notes instead of clearing them?
- Should a count of 0 or less where one is needed be clamped by R12? It is left for the pre-run check, which names the part.
- Should R6 and R8 apply only when the shoulder has a length? Today they apply to any stored shoulder radius and wall.
- R12 can clamp a tab offset so the tab ends exactly at the fin's end. Is that acceptable, or should the limit leave room?
- Should a catalog preset link be cleared when the cleanup changes a part other than the one picked?
