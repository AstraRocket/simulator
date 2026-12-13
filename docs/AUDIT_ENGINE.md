# AUDIT_ENGINE - `engine-java/` audit (AstraRocket)

<!-- cspell:ignore misroute reassociated Descr serieslens unhashed gatehash undercount unkeyed CDATA respaced -->

Date: 2026-11-29. Branch `dev`. Run per `docs/AUDIT_PROMPT_ENGINE.md`, slices 1 to 5. The prompt asks for one review agent per slice; the agent limit was reached, so the coordinator worked every slice in one context, slice 1 (patches) first. Merged here, replacing the 2026-11-13 report (E1 to E48 at 228b0a2, pin `2d76b9733`).

Paths and line numbers are as of this pass. If one does not match, search for the quoted expression.

engine-java is its own repo, [AstraRocket/engine-java](https://github.com/AstraRocket/engine-java): a path here that does not start with `web/`, `docs/` or `.github/` is in it, and the scripts named here (`audit`, `parity`, `parity:golden`, `extract:check`) are its npm scripts, run in an engine-java checkout. See [its README](https://github.com/AstraRocket/engine-java#tests).

## How to read this

- **Pinned upstream was obtained and confirmed.** `engine-java/extract/UPSTREAM` pins `319bc7914bb60c62b0c18e1664de5dc7ff121fc5` (2026-11-17). The extractor's checkout at `engine-java/.openrocket-src/` was used for every diff; nothing was cloned. Confirmed three ways, with no git command run:
  1. `.openrocket-src/.git/HEAD` and `FETCH_HEAD`, read as files, both name exactly that SHA.
  2. All **279 unpatched** manifest files are byte-identical to `src/java` (no CRLF-only differences either), which can only hold if the working tree matches the extracted commit.
  3. All 23 patch sha256 values and all 23 upstream sha256 values in `extract/DIVERGENCE.txt`, the `@manifest` / `@upstream` fingerprints, and all 5 upstream hashes in `extract/SHIMS.txt` were recomputed from the tree (read-only Node) and match.
- Every patch was diffed against the file at the same path (`diff -u --strip-trailing-cr`; upstream is CRLF, patches LF). Every patch finding cites the upstream line.
- **IDs are fresh.** The "Was" field names the 2026-11-13 id, so `docs/AUDIT_PLAN.md` can be mapped across.
- **VERIFIED** means the cited lines were read and the claim confirmed (by recomputation, where named). **REPORTED** means plausible and cited, but not confirmed by a probe; no engine probe was run in this pass.
- Severity markers: 🔴 correctness in shipped physics, 🟠 gates and build integrity, 🟡 API boundary and untrusted input, 🟢 documentation drift and dead weight. **⬆ UPSTREAM** marks a defect in verbatim OpenRocket code: the fix belongs in a patch or upstream, never as an in-place edit to `src/java`.
- `RASAeroDragCalculator` and `RASAeroStabilityCalculator` are out of scope, as the prompt states.

## Status

| Category                               | HIGH  | MED   | LOW    | UPSTREAM | Total  |
| -------------------------------------- | ----- | ----- | ------ | -------- | ------ |
| 🔴 Correctness in shipped physics      | 0     | 0     | 3      | 1        | 4      |
| 🟠 Gates and build integrity           | 0     | 14    | 31     | 0        | 45     |
| 🟡 API boundary and untrusted input    | 0     | 0     | 13     | 1        | 14     |
| 🟢 Documentation drift and dead weight | 0     | 0     | 9      | 0        | 9      |
| **Total**                              | **0** | **14** | **56** | **2**    | **72** |

E5 and E6 stay counted: the change audit of their fixes (2026-11-29, E48 to E52 below) judged both incomplete. E48 to E52 stay counted too: the second-round change audit (E53 to E58) judged each fix incomplete. The third-round change audit (E59 to E63) judged E53, E57 and E58 complete and E54 and E55 incomplete; E56 stays fixed in part. The fourth-round change audit (E64 to E67) judged E61 complete and E59, E60, E62 and E63 incomplete. The fifth-round change audit (E68 to E72) judged E66 and E67 complete and E64 and E65 incomplete. Closed findings stay counted until the next full audit, as before.

No HIGH finding. No unexplained hunk changes physics on the default (flags-off) path. The four new patches since the last audit (`CustomExpression`, `IndexExpression`, `RangeExpression`, `MonitorableSet`) are each explained by the LEDGER, and their behavior changes are the ones the LEDGER names.

### Closed since 2026-11-13

| Old id | Status |
| --- | --- |
| E1 (rail-needed offset) | **Fixed.** `RailSpeedProbe.java:49` now reads `GuideClearanceListener.guideOffset` (`:122-137`), which takes no rod and is not clamped by a short one. |
| E6 (`committed` compares a rebuild with a rebuild) | **Fixed.** `audit.mjs:25` hashes the vendored files before any step runs; `rebuildMatches` (`:27-36`) compares the rebuild with that. |
| E8 (one bless also accepts shims) | **Fixed.** `--bless-shims` is separate (`extract.mjs:37-38, :407-428`); `--bless` never writes `SHIMS.txt`. |
| E9 (upstream trusted by commit name) | **Fixed.** `@upstream` hashes the content of every manifest file in whatever tree was used (`extract.mjs:130-135, :277-282`), so `--src`, `OPENROCKET_SRC` or an edited cache fails unless blessed and quoted. |
| E10 (validation hash leaves out scoring inputs) | **Fixed.** `score.mjs:111-121` hashes the fixture geometry and `refAreaScale`, `aoaDeg`, `machAlt`, `maxMach`. |
| E11 (no CI job checks the engine) | **Fixed.** `gates.yml:259-275` runs `extract:check` and both `--check-floors` on every PR. The remainder is E7. |
| E13 (shadowing through `src/api/java`) | **Mostly fixed.** `extract.mjs:369-376` scans `src/api/java`, `test` and `src/jdkstubs`, and the manifest drop the old demonstration needed now moves `@manifest`. The remainder is E8. |
| E30 (raw manifest duplicates) | **Closed by `@manifest`.** A `/info/...` duplicate changes the sorted list hash, so `--check` fails until blessed and quoted. |
| E31 (radius-run cap bypassed through pod sets) | **Fixed on both sides.** `ComponentFactory.java:142-147` and `importLimits.ts:100-104` save the main-line run before recursing into a pod set or parallel stage and restore it after. |
| E34 (wrong-typed fields default silently) | **Partly fixed.** `JsonLite.dbl/bool/str/objList/strList` now refuse a wrong type (`:260-311`). Three call sites still bypass them: E30. |
| E46, validation part | **Fixed.** "CI ratchet" in `floors.json` and `validation/README.md` is now true. |

All other old ids are still open and carried below under new numbers.

## Gates run in this pass

| Gate | Result |
| --- | --- |
| Pinned upstream diff | 23 patch files diffed hunk by hunk against `319bc79`. |
| `extract --check` invariants, reproduced by hand (read-only Node) | Pass: manifest 302 unique entries against 302 files in `src/java`, exact both ways; every patch in the manifest and equal to `src/java`; 0 leftovers; 23 patch and 23 upstream hashes, `@manifest` `57a6ac369d07...` and `@upstream` `5be4a457704e...` match; each fingerprint's 12-character prefix appears in `LEDGER.md`; 5 shims shadow upstream, all 5 in `SHIMS.txt` with matching hashes; no class in `src/api/java` or `test` declares an upstream name. |
| Validation gated set (recomputed, no engine run) | Pass: 135 gated points (52 informational), gate hash `911e0d8f5ab2...` equals `floors.json`. |
| Golden (static) | `golden.txt` holds 407 values; header sha `a466e71913db...` recomputed and matching; `audit.mjs:62` expects 407. |

**Not run** (per the user's rules: no tests, builds or audits): engine-java's `audit` script and every step in it, `parity` (both targets and the golden compare), the `committed` rebuild, `extract --check` itself (it shells out to git), the `date` step, both `score.mjs --check-floors` runs (their scores were not recomputed; only the gated-set hash was), any Gradle or TeaVM build, vitest, and any probe of the vendored `.mjs` or `.wasm`. Findings that earlier reports measured by probe are carried as REPORTED where this pass could only re-read the code.

### Change audit of the E5 and E6 fixes - 2026-11-29

Run per `docs/AUDIT_PROMPT_CHANGES.md`, judged by slices 4 and 5 of `docs/AUDIT_PROMPT_ENGINE.md`. Files read whole: `extract/extract.mjs`, `extract/ledgerQuote.mjs`, `web/tests/scripts/ledgerQuote.test.ts`, `test/parity/parity.mjs`, `test/parity/lineMatch.mjs`, `web/tests/scripts/parityGolden.test.ts`, the README extract and parity bullets, the LEDGER from 2026-11-14 on. Holes were demonstrated by calling `ledgerExplains` on strings written for the purpose, and by `java -version` with `JAVA_TOOL_OPTIONS` set.

| Gate | Result |
| --- | --- |
| The two new test files and all 13 files in `web/tests/scripts` (run by the fixer) | Pass, 109 tests |
| typecheck, eslint, prettier, spell (run by the fixer) | Pass |
| `node --check` on the four `.mjs` files (run by the fixer) | Pass |
| Current baseline against the new rule (by inspection) | Pass: all 25 fingerprints in `DIVERGENCE.txt` (23 patches, `@manifest`, `@upstream`) sit in a list item that names their file under a dated heading; 17 of them in the bare list at `LEDGER.md:1492-1510`, which carries no reason. |
| Cross-target comparison | Its tolerances in `lineMatch.mjs` (5e-3 flight, 1e-2 gusty, 1e-4 absolute, 5 samples for `serieslens`, 1e-13 otherwise) match this report's E6 description of the old code; not compared with the old file byte for byte (no git). Nothing else imports the removed constants (grep; `engine-java/bin/main/parity/` holds IDE copies of the new files). |

**Not run:** engine-java's `audit` script (its `extract` and `parity` steps are the only real run of these changes), `extract --check`, `parity`, CI.

### Change audit of the E48 to E52 fixes - 2026-11-29 (second round)

Same method and bar. Files read whole: `extract/ledgerQuote.mjs`, `extract/extract.mjs`, `test/parity/golden.mjs`, `test/parity/lineMatch.mjs`, `test/parity/parity.mjs`, `build.gradle`, `gradle.properties`, `web/tests/scripts/ledgerQuote.test.ts`, `web/tests/scripts/parityGolden.test.ts`, the README extract and parity bullets, the LEDGER's last section. Holes were demonstrated by calling `ledgerExplains`, `readGoldenText` and `jvmReference` on strings written for the purpose and on today's `LEDGER.md`, `DIVERGENCE.txt` and `golden.txt`.

| Gate | Result |
| --- | --- |
| All 13 files in `web/tests/scripts` (run by the fixer) | Pass, 130 tests |
| spell, `node --check` on the `.mjs` files (run by the fixer) | Pass |
| `parityJvm` alone (run by the fixer) | Printed `#jvm\|Eclipse Temurin\|21.0.12.1+1-LTS`; 407 lines bit-identical to the v1 golden |
| Today's baseline against the new rule (`ledgerExplains`, here) | Pass: all 25 fingerprints, with the LEDGER read as LF and as CRLF |
| The `--bless` template as printed, filled in (`ledgerExplains`, here) | Pass in a ledger of its own; **fails** appended to today's LEDGER (E53) |
| Golden v2 edits short of a new sha (`readGoldenText`, here) | Header order, trailing whitespace, `lines=`, a second magic line, a `#` line among the data and CRLF change nothing; an edited, respaced, indented or doubled platform line fails. A v1 file still passes (E57) |
| Platform string | `--golden` and the check both take it from `jvmReference` with the same `os`; equal to the on-disk golden's `# recorded on:` value |
| Configuration cache (reasoned, not run) | The `doFirst` closure reads only the task's own `javaLauncher` and calls `println`, both supported with `org.gradle.configuration-cache=true`; Gradle runs tasks from the stored entry and fails the build on a cache problem by default, so the fixer's one `parityJvm` run exercised it |
| Vendored binaries | The `build.gradle` change is confined to the `parityJvm` action; no compile or TeaVM task input changes, so the `committed` comparison is unaffected |

`golden.txt` on disk is already v2 (`generated=2026-11-30T02:21:00.001Z`, recorded on `win32-x64 Eclipse_Temurin_21.0.12.1+1-LTS`, sha and 407 lines verify), although the run record above says only `parityJvm` ran; LEDGER `:1709-1710` and E51's status still call it v1. Its data were not compared with the v1 file (no git).

**Not run:** engine-java's `audit` script (`extract --check`, `parity`, `committed`), engine-java's `parity:golden` script, CI, any Gradle run with the configuration cache reused, and GitHub's rendering of the E54 cases (judged by the CommonMark spec).

### Change audit of the E53 to E58 fixes - 2026-11-29 (third round)

Same method and bar. Files read whole: `extract/ledgerQuote.mjs` (twice: it changed during the review to start a table only at a header row over a delimiter row, and to export `LEDGER_RULE`, which `extract.mjs:455` now prints; the findings are against the second version), `test/parity/golden.mjs`, `test/parity/parity.mjs`, `test/parity/lineMatch.mjs`, `web/tests/scripts/ledgerQuote.test.ts`, `web/tests/scripts/parityGolden.test.ts`, the README extract and parity bullets, the LEDGER's last section, and the `extract.mjs` lines that call the checker. Holes were demonstrated by calling `ledgerExplains`, `readGoldenText` and `jvmReference` on strings written for the purpose and on today's `LEDGER.md`, `DIVERGENCE.txt` and `golden.txt`.

| Gate | Result |
| --- | --- |
| All files in `web/tests/scripts`, `node --check` on the `.mjs` files, spell (run by the fixer) | Pass |
| Every `DIVERGENCE.txt` fingerprint against today's LEDGER (run by the fixer; repeated here) | Pass: all 25, LF and CRLF |
| engine-java's `parity:golden` script (run by the person) | Wrote `golden.txt` v2, recorded on `win32-x64 Eclipse_Temurin_21.0.12.1+1-LTS` |
| The filled `--bless` template appended to today's LEDGER (`ledgerExplains`, here) | Pass for the patch line and `@manifest`, LF and CRLF, with zero, one or two newlines before it, indented two spaces or not. A reason holding `` `List<Foo>` ``, `a < b`, a bare URL or a prose `\|` passes; a bare `List<Foo>` and `x[0] (first)` are refused |
| `golden.txt` on disk (`readGoldenText`, here) | Clean: v2, 407 lines, sha verifies, recorded on the platform above; LF on disk, and a CRLF copy also reads clean |
| Golden v2 edits short of a new sha (`readGoldenText`, here) | The platform line moved to the end, trailing whitespace on it or on a data line, `lines=` edited, a blank line among the data: no effect on what is compared. A commented-out or indented data line, a tab inside the platform line, a second `# golden v2` header and a `# golden v1` line anywhere fail. No edit of the data or the platform passes without a new sha |
| Fail-closed refusals against legitimate entries (`ledgerExplains`, here) | `` `List<Foo>` ``, `a < b`, a bare URL and a prose `\|` (including one on a wrapped line) pass in an entry; a bare `List<Foo>`, `a<b`, `<https://...>`, `[1] (upstream)` and `a[i] (index)` are refused; a code span holding `<` in a dated heading makes the section undated (E62) |

**Not run:** engine-java's `audit` script (`extract --check`, `parity` with the new `#jvm|` refusal, `committed`), CI, and GitHub's rendering of the E59 to E61 and E63 cases (judged by the CommonMark and GFM specs and HTML parsing; E63 depends on GitHub's math support and is REPORTED).

### Change audit of the E59 to E63 fixes - 2026-11-29 (fourth round)

Same method and bar, judged by `docs/AUDIT_PROMPT_ENGINE.md`'s gate rules. The fix rewrote `extract/ledgerQuote.mjs` to fail closed per section. Files read whole: `extract/ledgerQuote.mjs`, `web/tests/scripts/ledgerQuote.test.ts`, the `extract.mjs` lines that call `ledgerExplains` and print `LEDGER_RULE` and the `--bless` template (`:285-313, :452-456`), the README extract `--check` bullet (`:113`, `:119`), and the LEDGER's dated sections from 2026-11-14 on. Holes were demonstrated by calling `ledgerExplains` on strings written for the purpose and on today's `LEDGER.md` and `DIVERGENCE.txt`.

| Gate | Result |
| --- | --- |
| All 13 files in `web/tests/scripts` (run by the fixer) | Pass, 165 tests |
| `node --check` on the `.mjs` files (run by the fixer) | Pass |
| Every `DIVERGENCE.txt` fingerprint against today's LEDGER (run by the fixer; repeated here) | Pass: all 25, LF and CRLF |
| The `--bless` template as printed, filled in, appended to today's LEDGER (`ledgerExplains`, here) | Pass for the patch line (`644 -> 645` and `new -> 645`) and `@manifest`, LF and CRLF, indented two spaces. **Fails** when the reason wraps with `WHY:` at the end of a line (E66) |
| Other shapes tried (`ledgerExplains`, here) | Pass, and shown on the page: an entry in a block quote or an indented code block, emphasis around the spans, `&lt;details&gt;` (an entity, shown as text), a code span over two lines, a `###` heading inside the section, `## ... - 2026-11-29 ##`, CRLF. Refused, failing closed: a dated `##` heading inside a list item or block quote. Passing although the page hides the entry: E64, E67 |

**Not run:** engine-java's `audit` script (`extract --check` itself, `parity`, `committed`), CI, and GitHub's rendering of the E64 and E67 cases (E64 judged by the CommonMark spec and HTML parsing; E67 depends on GitHub's math support and is REPORTED).

### Change audit of the E64 to E67 fixes - 2026-11-29 (fifth round)

Same method and bar, judged by `docs/AUDIT_PROMPT_ENGINE.md`'s gate rules. The fix rewrote `extract/ledgerQuote.mjs` to read each dated section's raw text line by line and fail closed. Files read whole: `extract/ledgerQuote.mjs`, `web/tests/scripts/ledgerQuote.test.ts`, `patches/LEDGER.md` (its dated sections, the last one whole), the README extract `--check` bullet (`:113`), and the `extract.mjs` lines that call `ledgerExplains`, print the `--bless` template and print `LEDGER_RULE` (`:285-313, :452-456`). Holes were demonstrated by calling `ledgerExplains` on strings written for the purpose, appended to today's `LEDGER.md`, and on today's `LEDGER.md` and `DIVERGENCE.txt`.

| Gate | Result |
| --- | --- |
| All 13 files in `web/tests/scripts` (run by the fixer) | Pass, 172 tests |
| Every `DIVERGENCE.txt` fingerprint against today's LEDGER (run by the fixer; repeated here) | Pass: all 25, LF and CRLF |
| The `--bless` template as printed, filled in, appended to today's LEDGER (`ledgerExplains`, here) | Pass, LF and CRLF: the patch line (`644 -> 645` and `new -> 645`), indented two spaces or not, on one line or wrapped; the `@manifest` and `@upstream` lines |
| The E64 to E67 demonstrations (`ledgerExplains`, here) | All refused: a lone, escaped or in-reason backtick before `<!--` or `<details>`; the quoted, list-item and info-string-closed math fences. A wrapped reason after `WHY:` and `WHY: Reason: ...` pass |
| Other shapes tried (`ledgerExplains`, here) | Refused, failing closed: a footnote definition, a `~~~` fence with a no-break space before `math`, a setext underline with a tab or trailing spaces. Passing although the page hides the entry: E68 to E71 |

**Not run:** engine-java's `audit` script (`extract --check` itself, `parity`, `committed`), CI, and GitHub's rendering of the E68 to E71 cases (judged by the CommonMark and GFM specs; not rendered).

## Patch hunk classification

80 hunks across 23 files. All 23 are load-bearing (each `src/java` file differs from upstream) and byte-equal to `src/java`; no leftovers. Markers in `src/java`: 48 `PATCH(` (astrarrocketjs 27, expression-cache 10, offaxis-roll-inertia 3, teavm-uuid 2, teavm-format-g 2, expression-check 2, teavm-mutable-trace 1, "astrarrocketjs, WASM-GC" 1) and 47 `PATCH (` (RASAero 42, stubby-nose floor 5). Every tag resolves to the LEDGER except "stubby-nose floor" (E40). `PATCH(drogue-low-speed)` is gone: the block at ours `BasicEventSimulationEngine.java:662-702` is byte-identical to upstream `:660-700`, comment markers included, as the 2026-11-28 LEDGER entry says.

The 19 files carried over from the last audit have the same patch sha as the fingerprints the LEDGER quotes for the 2026-11-14 bless, and the LEDGER's 2026-11-17 repin entry records that no patched file moved upstream, so their hunks are the ones the last audit classified. The default-path hunks were re-read here (FinSetCalc normal force, SymmetricComponentCalc pressure-drag guard, both `instanceof` chains, MassCalculation, RingComponent, SimulationOptions).

| File | Hunks | TeaVM compat | RASAero / opt-in | Documented deliberate | Unexplained |
| --- | --- | --- | --- | --- | --- |
| FinSetCalc | 12 | 0 | 8 | 1 (header) | 3 (cosmetic, E39) |
| SymmetricComponentCalc | 11 | 0 | 8 | 1 header, 2 stubby-nose floor (E40) | 0 |
| BarrowmanDragCalculator | 7 | 2 | 4 | 1 header | 0 |
| BarrowmanStabilityCalculator | 5 | 3 | 1 | 1 header | 0 |
| MassCalculation | 2 | 0 | 0 | 1 (offaxis-roll-inertia) | 1 (comment, E39) |
| RingComponent | 1 | 0 | 0 | 1 (offaxis-roll-inertia) | 0 |
| FinSet | 3 | 2 | 1 | 0 | 0 |
| FreeformFinSet | 4 | 3 | 0 | 1 (outlineRefused) | 0 |
| FlightConfiguration | 2 | 1 | 0 | 1 (motors LinkedHashMap) | 0 |
| InstanceMap | 2 | 2 | 0 | 0 | 0 |
| FlightConfigurationId | 4 | 4 | 0 | 0 | 1 comment (E47) |
| MotorConfigurationId | 3 | 3 | 0 | 0 | 0 |
| BasicEventSimulationEngine | 1 | 1 | 0 | 0 | 0 |
| SimulationOptions | 9 | 9 | 0 | 0 | 0 |
| BoundingBox | 4 | 4 | 0 | 0 | 0 |
| Unit | 2 | 2 | 0 | 0 | 0 |
| ArrayList | 1 | 1 | 0 | 0 | 0 |
| ComponentAssembly | 1 | 1 | 0 | 0 | 0 |
| Mutable | 2 | 2 | 0 | 0 | 0 |
| CustomExpression (new) | 12 | 9 (slf4j `Markers`) | 0 | 3 (expression-cache, expression-check) | 0 |
| IndexExpression (new) | 5 | 2 | 0 | 3 (expression-cache) | 0 |
| RangeExpression (new) | 8 | 3 | 0 | 5 (expression-cache, expression-check) | 0 |
| MonitorableSet (new) | 1 | 0 | 0 | 1 (LinkedHashSet) | 0 |

The compatibility and deliberate hunks were interrogated and are sound:

- **`instanceof` chain** (ours `BarrowmanDragCalculator.java:556-577`, `BarrowmanStabilityCalculator.java:433-453`; replacing upstream Drag `:507-511`, Stab `:405-409`): upstream's `barrowman` package at this pin still holds exactly ComponentAssemblyCalc, FinSetCalc, LaunchLugCalc, RailButtonCalc, SymmetricComponentCalc, TubeFinSetCalc, plus abstract `TubeCalc` and `RocketComponentCalc`, so the chain is exhaustive. Branches are disjoint (TubeFinSet and LaunchLug are not FinSets) and nothing in `src/java` still calls `Reflection.construct`. The new verbatim `LookupTable*Calculator` classes use no reflection.
- **Flags-off bit identity** (FinSetCalc ours `:280-340` / upstream `:158-233`): with `supersonicAero` and `rogersKbf` off, the `else` branch is upstream's NACA 1307 blend token for token, `cp` is `new Coordinate(x, 0, 0, cna)`, and `setCN`/`setCP`/`setCm` reduce to upstream's three lines. SymmetricComponentCalc ours `:670-683` / upstream `:411-432`: the single guard is the negation of upstream's three early returns for every non-NaN input.
- **`"%g"` to `"%s"`** (ours `BasicEventSimulationEngine.java:607-611`, upstream `:607-608`): reaches `log.info` only. `BoundingBox.toString` (ours `:171-179`) is concatenation.
- **`ConcurrentLinkedQueue` to `LinkedList`** (ours `FlightConfiguration.java:83-86`, upstream `:73`): nothing in `src/java`, `src/api` or `src/shims` starts a thread, executor, timer, `CompletableFuture`, fork-join task or parallel stream (grep).
- **`InstanceMap`, `FlightConfiguration.motors`, `MonitorableSet` order**: upstream's order comes from random UUID hashes, so there is no fixed upstream order to match; each patch gives tree-walk or deployment order. `MonitorableSet.clone()` still casts `super.clone()` (the shape the ArrayList patch had to fix), but nothing calls it: `SimulationStatus` copies with `clear()` plus `addAll()` (`:219-220`), which keeps insertion order.
- **Custom expressions** (`PATCH(expression-cache)`, `PATCH(expression-check)`): `ExpressionCache.at` sets every symbol the formula contains (a substring test, so it can over-set, never under-set) and resets a symbol the branch lacks to a placeholder, as a fresh build would. A sub-expression that returns `Unknown` is set as a placeholder under its hash instead of keeping the last step's value. `BranchSeries` reproduces `LinearInterpolator.getValue` on ascending times (exact key, below first, above last, NaN query, interior formula), overwrites a repeated time as `TreeMap.put` does, refreshes the last point each step, and falls back to a full `LinearInterpolator` on any non-ascending time. `RangeExpression`'s end clamp reads `dataBranch.getLast(TYPE_TIME)` where upstream read `time.get(time.size() - 1)`, the same value. The one behavior change, an index into a missing series returning `Unknown` where upstream throws a `NullPointerException` (ours `IndexExpression.java:45-48`, upstream `:44-46`), is the one the LEDGER names.
- **Rogers Kbf** is now reachable from the app (`SettingsTabs.tsx:418-420`). It is suppressed wherever upstream's NACA model is active (ours `FinSetCalc.java:361`), which the LEDGER (`:185-187`) and the setting's hint both say.

---

## 🔴 Correctness in shipped physics

### E1 | LOW | Constant gravity defaults to 9.80665 where desktop uses 9.807 | VERIFIED | Was E2

`engine-java/src/api/java/api/OpenRocketEngine.java:1478` (`JsonLite.dbl(o, "constantGravity", 9.80665)`); upstream `preferences/ApplicationPreferences.java:807-808` returns `9.807`, and our shim matches it (`ApplicationPreferences.java:92-94`), but the facade never reads the shim. Not recorded as a decision in the LEDGER or README.
**Why it matters:** a design flown with constant gravity and no explicit value differs from desktop by 3.5e-5 relative, with nothing in the UI to show it.
**Fix:** 9.807 on both sides, or record 9.80665 as deliberate in the LEDGER.

### E2 | LOW | Opt-in supersonic OGIVE wave drag steps at the end of upstream's table | VERIFIED (code) | Was E3

Ours `SymmetricComponentCalc.java:556-566` sets `analyticNose` / `analyticMul` after `calculateOgiveNoseInterpolator(param, 1/sqrt(1+4f^2))` (upstream `:324-326`), and the continuation above the table still uses `sinphi`, the joint angle (0 for a tangent ogive). Unchanged since the last audit.
**Why it matters:** opt-in (`setSupersonicAero`, which the app never calls) and above about M4, but discontinuous.
**Fix:** use the equivalent-cone value in the OGIVE `analyticNose` branch, or record the step as accepted.

### E3 | LOW | `FinSet.getPointDescr` still formats with `%g` | VERIFIED (code) | Was E4

Ours `FinSet.java:1716` / upstream `:1641` (`String.format(indent+"      ....[%2d] (%6.4g, %6.4g)\n", ...)`), the last `%g` in `src/java` outside comments. TeaVM's `Formatter` has no `%g`, so on the debug path that reaches it (`RocketComponent.toDebugDetail` when an offset is NaN) the intended `BugException` becomes a format exception, an uncatchable trap on WASM-GC.
**Fix:** concatenate, as `BoundingBox` and `FreeformFinSet` now do, and re-bless.

### E4 | UPSTREAM ⬆ | The thrusting nozzle exit area is summed in a random order | VERIFIED (code) | Was E5

`FlightConditions.java:45, :212-216` sums a `HashMap<ComponentAssembly, Double>` whose key hashes a random UUID, and `AbstractRKSimulationStepper.java:222` uses that sum (both verbatim, so ours and upstream lines are the same). The per-assembly lookup at `:192-193` that `BarrowmanDragCalculator.java:383` uses is order-free; the summed path is not.
**Why it matters:** with three or more assemblies thrusting at once and nozzle diameters set, thrust can differ by an ulp from one build to the next and between JVM and TeaVM. Parity cannot see it: only `flight.mindia` sets a nozzle. The facade's own map (`OpenRocketEngine.java:1138-1152`) is keyed lookup only and is not affected.
**Fix:** a patch using `LinkedHashMap` at `FlightConditions:45, :524`, matching the `InstanceMap` / `motors` / `MonitorableSet` patches.

## 🟠 Gates and build integrity

### E5 | MED | The LEDGER-quote check accepts a fingerprint anywhere, explanation or not | VERIFIED (code; demonstration reasoned) | Was E7 (narrowed)

`extract/extract.mjs:286-292`: a fingerprint counts as explained when `ledger.includes(short(sha))`, a 12-character substring anywhere in `LEDGER.md`. Demonstration: change `cna = cna1 * ...` in `patches/.../FinSetCalc.java` and `src/java` to `0.97 * cna1 * ...`; `--check` fails (1 unblessed, 1 unexplained); `--bless` rewrites `DIVERGENCE.txt`; append `<!-- 1a2b3c4d5e6f -->` (the new prefix, invisible in rendered Markdown) to any line of the LEDGER; `--check` passes. The LEDGER already shows the pattern is accepted: 13 of the 23 patch fingerprints sit in a bare list at `LEDGER.md:1492-1510` under "the patches are unchanged; their reasons are the entries above".
**Why it matters:** the 2026-11-14 entry presents this check as "blessing alone no longer accepts a change", which is true only if review reads the LEDGER diff. A reviewer reading rendered Markdown would not see a comment.
**Fix:** require each fingerprint inside a dated `## ... - YYYY-MM-DD` section, on a line that also names the file, and outside an HTML comment; or have `--check` print the LEDGER section each new fingerprint sits in so the CI log shows the explanation.
**Status: fixed 2026-11-29.** `extract/ledgerQuote.mjs` (`ledgerExplains`), called from `extract.mjs`, requires the fingerprint and the file's name (whole, so `FreeformFinSet.java` does not answer for `FinSet.java`), or `@manifest` / `@upstream`, in one paragraph or list item rather than one line (an existing entry wraps between the two), under a dated `##` heading, with HTML comments removed first (an unclosed one hides the rest). Every fingerprint in today's `DIVERGENCE.txt` meets it. `--bless` prints `@manifest` / `@upstream` in its template, and `--check` states the rule. Pinned by `web/tests/scripts/ledgerQuote.test.ts` (the comment demonstration, an unclosed comment, an undated section and another file's entry each fail with the old substring test; the current baseline is all explained). README and a LEDGER entry say so. `extract --check` itself was not run here.
**Change audit: incomplete.** The comment case is closed, but a link reference definition hides a fingerprint as completely (E48), an entry still needs no reason and no new section (E49), and the block and heading parser is not Markdown's (E50).

### E6 | MED | The golden check uses the cross-platform flight band for a same-JVM comparison | REPORTED (code and arithmetic) | Was E12

`test/parity/parity.mjs:103-124, :190-207`. Non-flight lines are exact (`:119`); `flight.*` lines pass within `5e-3 * 0.6 = 3e-3` relative or `6e-5` absolute, `flight.conditions.*` within 6e-3, `serieslens` within 5 samples. Demonstration (reasoned): a blessed, LEDGER-quoted patch scaling gravity by 1.002 moves only `flight.*` lines by about 0.2% and passes the golden; parity stays green because all three targets agree. `parity.mjs:280-281` already reads the recording platform and only prints it.
**Trade-off:** documented as G8 (headroom over 1.9e-3 cross-OS drift).
**Fix:** exact match when `platform()` equals the recorded platform; keep the band only across platforms.
**Status: fixed 2026-11-29.** The matching moved to `test/parity/lineMatch.mjs`; `goldenLineMatch` is exact when the golden's `# recorded on:` line equals this run's platform and keeps G8's band otherwise, and `parity.mjs` says which applied. Pinned by `web/tests/scripts/parityGolden.test.ts` (a 0.2% apogee change is refused on the recording platform; with the same-platform branch taken out, that test fails). The golden was recorded on `win32-x64` JDK 21.0.12.1, the platform the audit runs on, so the next run of engine-java's `audit` script is the first run under the exact rule; not run here.
**Change audit: incomplete.** The switch that picks exact or band is the golden's `# recorded on:` line, which the golden's sha does not cover (E51), and `platform()` names the launcher's `java -version` first line rather than the JVM that ran `ParityMain` (E52).

### E7 | LOW | CI scores the vendored binary but nothing in CI ties it to the source | VERIFIED (code) | Was E6/E11 remainder

`.github/workflows/gates.yml:259-275` runs `extract:check` (source) and `--check-floors` (the vendored `.mjs`, `score.mjs:12-14`). Demonstration: edit `src/api/java/api/OpenRocketEngine.java` and do not rebuild: CI is green, and deploy ships a binary that is not a build of the merged source. Only the `committed` step of engine-java's `audit` script, run by hand, catches it.
**Assessment:** the trade-off (JDK and minutes) is stated in `gates.yml:9-12, :250-258`. LOW because `audit.mjs` now catches it correctly (E6 old is fixed) and README asks for an audit after any engine change.
**Fix:** none required; optionally a cheap CI check that the vendored files are newer than every engine source, or a hash of the source tree embedded at build time and compared in CI.

### E8 | LOW | The hidden-class scan misses an indented or annotated top-level declaration | VERIFIED (regex reading) | Was E13 remainder

`extract.mjs:350-359` matches top-level types only at column 0, with an optional run of `public|final|abstract|sealed|non-sealed|strictfp`. `  public class ExtendedISAModel` (leading spaces) or `@SuppressWarnings("x") public class ExtendedISAModel` on one line compiles and is not seen. Demonstration: move `models/atmosphere/ExtendedISAModel.java` from the manifest into `src/api/java/info/openrocket/core/models/atmosphere/` with one leading space and `STANDARD_TEMPERATURE = 298.15`; `hidden` stays 0. The manifest drop still moves `@manifest`, so this also needs a bless and a LEDGER quote (E5): the scan was meant to fail regardless of a bless, and here it does not.
**Fix:** match `^\s*(?:@\w+(?:\([^)]*\))?\s+)*(?:modifiers\s+)*(class|interface|enum|record|@interface)\s+(\w+)`, or compare the compiled class list from Gradle against the manifest.

**Status: fixed 2026-12-01.** `declaredTypeNames` in `extract/shimTrack.mjs` blanks comments, strings, text blocks and char literals, then takes every type declared at brace depth 0, so an indented declaration or one behind an annotation or comment on the same line counts and a nested type does not. On the 325 Java files under `src/shims/java`, `src/api/java`, `test`, `src/jdkstubs` and `src/java` it finds the same types as the old regex. Pinned by `web/tests/scripts/shimTrack.test.ts`.

### E9 | LOW | Shim contents are never hashed | VERIFIED (code) | Was E20

`extract.mjs:391-405` and `SHIMS.txt` record only the upstream file's sha. Demonstration: `ApplicationPreferences.getConstantGravityValue()` 9.807 to 9.70, or `Databases.densityFor` Cardboard 680 to 690: `--check` stays green with no bless. The material check (`:490-534`) compares upstream with the app's JSON, not with the shim the kernel uses. Densities match upstream today.
**Fix:** a shim content sha column in `SHIMS.txt`, written by `--bless-shims` and quoted in the LEDGER like patch fingerprints.

**Status: fixed 2026-12-01.** `SHIMS.txt` has a third column, the sha256 of the shim file, written by `--bless` (`--bless-shims` is gone); `extract --check` fails when it moves (`shimChanges` in `extract/shimTrack.mjs`), and the LEDGER has to quote it with the shim's file name, as for each patch. A shim edited without a bless, or blessed without a LEDGER entry, fails the check. Pinned by `web/tests/scripts/shimTrack.test.ts`.

### E10 | LOW | A golden rewrite reports in-band drift as "no values moved" | VERIFIED (code) | Was E15

`parity.mjs:216-222`. In `--golden` mode only out-of-band moves are counted, so each rewrite resets the baseline and in-band flight drift accumulates (three rewrites carrying 0.9 m of apogee each total 2.7 m, each reported as unchanged).
**Fix:** in golden mode, list every non-exact line as moved, banded moves separately.
**Status: partly fixed by the E6 change.** On the recording platform `--golden` now compares exactly (`parity.mjs:187`), so every moved line is counted and listed. On another platform in-band moves are still reported as "no values moved".

### E11 | LOW | `golden-guard.mjs` is run by nothing and keys lines wrongly | VERIFIED (grep, code) | Was E16

No npm script, `audit.mjs` step or workflow references `test/parity/golden-guard.mjs`. It keys by `split('|')[0]` (`:27`), although tags repeat (`roll.forces` and `roll.lateral` 36 lines each, `flight.sample` 28, `expression.fault` 20), so an unchanged golden reports moved values.
**Fix:** key by tag plus ordinal and wire it into review of `golden.txt` changes, or delete it.

### E12 | LOW | `--golden` skips the line-count check | VERIFIED (code) | Was E18

`parity.mjs:216-237` against `:265`; the header's `lines=` is never read. A scenario dropped from `ParityMain` writes a shorter golden that matches its own sha. The next run of engine-java's `audit` script fails on `--expect-lines 407` (`audit.mjs:62`) unless that number is edited in the same change.
**Fix:** enforce `--expect-lines` in golden mode and cross-check `lines=`.

### E13 | LOW | `floors.json` has no shape check, so a renamed key switches its check off | VERIFIED (code) | Was E14

`validation/score.mjs:41-44, :234, :239, :245`. A renamed `gateHash` reads as `undefined` and the `!= null` guard skips it; a renamed `gates` likewise. A missing `min` crashes (fails closed).
**Fix:** under `--check-floors`, require `gates`, `gateHash` and both `min` values with the right types and reject unknown keys.

### E14 | LOW | The validation floor is a pass count, not a set | VERIFIED (code) | Was E17

`score.mjs:245`. A change that fails one gated point and newly passes another holds the count.
**Fix:** record the passing set and require a superset.

### E15 | LOW | The pruned-export guard checks 15 hand-picked names, misses 6 the app calls, and four of its names match literals | VERIFIED (grep) | Was E19

`build-engine.mjs:65-82`. `\bname\b` over the whole artifact matches `free` and `reset` as string literals, and the list is not derived from `@JSExport`. The app calls 17 exports (`web/src/engine/openRocketEngine.ts`); `getMotorSimilarity`, `getMotorStatistics`, `getRockSimStageFigures`, `getStandardPressure`, `getWorstThetaDeg` and `setStageActiveById` are not in the list, so a pruned one vendors and fails at run time in the app.
**Fix:** derive the list from the `@JSExport` methods; match the `export {` clause for JS and the module's export section for WASM.

### E16 | LOW | `UPSTREAM` readers disagree on a duplicated key | VERIFIED (code) | Was E21

Last `ref =` wins in `web/vite.config.ts:55-61` and `website/docusaurus.config.ts:28-35` (a `Map` built line by line); the first wins in `extract.mjs:43-48`, `audit.mjs:38-41`, `reference/provision.mjs:21-28` and `web/scripts/sync-examples.mjs:16-20`. A second `ref =` line makes About and the docs name a different commit than the gate checks.
**Fix:** one shared parser that rejects a duplicate key.

### E17 | LOW | The JDK update is not pinned | REPORTED | Was E22 (narrowed)

`build.gradle:88-101` pins vendor (Adoptium) and major (21) only. The rest of the old finding is fixed: `distributionSha256Sum` (`gradle-wrapper.properties:5`), the wrapper jar and distribution checks on every launch (`gradle-pins.mjs`, `gradle-exec.mjs:17`) and `gradle/verification-metadata.xml`.
**Fix:** record the JDK update the vendored binary was built with, so a `committed` failure caused by a JDK bump is diagnosable.

### E18 | LOW | The JVM reference, the build and the audit steps run with no timeout | VERIFIED (code) | Was E23

`parity.mjs:32-47` (`execFileSync` with no `timeout`) and `audit.mjs:14`. Only the TeaVM targets get the 2-minute kill (`parity.mjs:55, :72`). A hang fails closed but blocks.
**Fix:** a timeout on each call.

### E19 | LOW | Validation scores the JS engine only | VERIFIED (code) | Was E24

`score.mjs:12-14` imports the vendored `.mjs`. The app loads WASM-GC by default; the fixtures' `machAlt` and `aoaDeg` sweeps never run on WASM.
**Fix:** score the WASM target too, or add the fixture sweeps to `ParityMain`.

### E20 | LOW | `anchors.json` has no schema check, and `--record-expect` rewrites pins silently | VERIFIED (code) | Was E25

`score.mjs:91-197`. A series with neither `tol` nor `relTol` crashes at `tol.toFixed` (`:205`, fails closed); points outside `0.05..maxMach` would clamp silently in `interp` (`:73-80`; none exist today, recomputed); `--record-expect` rewrites every fixture's `_expect.aero` with one stderr line each (`:123-133`).
**Fix:** validate keys, types, exactly one tolerance and the Mach range.

### E21 | LOW | `--bless` exits 1 after a successful write | VERIFIED (code) | Was E26

`extract.mjs:550-567`. `problems` is counted from the pre-write state, so a bless that wrote `DIVERGENCE.txt` still exits 1. Half of that is now right (unexplained fingerprints persist until the LEDGER quotes them); the unblessed and fingerprint-drift counts are stale.
**Fix:** recount after the write and fail only on what remains.

### E22 | LOW | The two largest patches carry no `PATCH(` marker | VERIFIED (grep) | Was E27

`FinSetCalc.java` and `SymmetricComponentCalc.java` use only `PATCH (` with a space, which the unpatched scan (`extract.mjs:188`, `/PATCH\(/`) skips. No gate impact today: drift and the hashes catch a revert.
**Fix:** normalize the markers or use `/PATCH\s*\(/`.

### E23 | LOW | Nothing pins `Geo2D` to `java.awt.geom` | VERIFIED (grep) | Was E28

`src/shims/java/info/openrocket/core/util/Geo2D.java`. The 2026-11-09 JDK probe (4.2M cases, 0 mismatches against `Line2D.linesIntersect`) still describes the unchanged code, but no JVM test references `Line2D` or `Geo2D`.
**Fix:** turn the probe into a JVM-only check.

### E24 | LOW | The `Collator` stub's header overstates what parity checks | VERIFIED (code) | Was E29

`src/jdkstubs/java/text/Collator.java:6` says it "must match JDK 21 ... checked by ParityMain.collatorScenarios()"; the corpus is 28 names (`ParityMain.java:104-120`). The earlier probe found punctuation outside `_ / . '` sorts by code point. No shipped output depends on collation order.
**Fix:** reword to "matches on the parity corpus and the shipped motor list".

### E48 | MED | The LEDGER check still accepts a fingerprint the rendered page hides | VERIFIED (`ledgerExplains` on written strings) | New (E5 remainder)

`extract/ledgerQuote.mjs:12` removes HTML comments and nothing else that Markdown hides. Demonstration: E5's edit (`0.97 * cna1` in `FinSetCalc.java`, `--bless`), then, under the 2026-11-29 heading, a paragraph of its own reading `[x]: <> "FinSetCalc.java 1a2b3c4d5e6f"`. That is a link reference definition, which CommonMark renders as nothing; `ledgerExplains` returns true. So do `[the change](FinSetCalc.java#1a2b3c4d5e6f)` (the fingerprint only in a URL), a link title (shown only on hover) and `<details><summary>notes</summary>FinSetCalc.java 1a2b3c4d5e6f</details>` (collapsed). The fingerprint is also matched anywhere inside a longer token (`ledgerQuote.mjs:17`, `block.includes`), so `991a2b3c4d5e6f00aa` in a commit link counts.
**Why it matters:** the same hole E5 named, through a different hiding place; the fix closed the one example, not the class.
**Fix:** match the fingerprint only as a whole token in backticks (`` `1a2b3c4d5e6f` ``), which renders as visible code wherever it sits outside a comment, and drop link reference definition lines and raw HTML before the test; or have `--check` print the block each fingerprint was found in, so the log shows what a reviewer would read.
**Status: fixed 2026-11-29.** `ledgerExplains` reads only what the page shows: HTML comments, `<details>` blocks, other tags, link reference definitions and link targets and titles are removed, fenced code is skipped, and the fingerprint has to be a whole code span. Pinned by `web/tests/scripts/ledgerQuote.test.ts` (one case per hiding place named here, plus a longer token); each fails on the previous checker.
**Change audit (second round): incomplete.** A link reference definition or link title wrapped onto the next line, a link target holding a parenthesis, and raw HTML other than a one-line tag (CDATA, a processing instruction, a declaration, a tag whose attributes wrap) still hide a fingerprint the checker accepts (E54). Reading `<details>` inside a code span as a real element also hides the rest of today's LEDGER from the checker (E53).

### E49 | LOW | A LEDGER entry needs no reason, no new section and no true date | VERIFIED (`ledgerExplains` on written strings) | New (E5 remainder)

`ledgerQuote.mjs:17, :26`. Demonstrations: (1) after a bless, replace `61fddf1ea45b` with the new prefix in the 2026-11-14 bare list (`LEDGER.md:1492`): a one-token edit in a two-week-old section passes. (2) The `--bless` template unfilled (`extract.mjs:304, :308`: `## <what changed> - <today>` and `` - `<path>` `<fp>`: 12 -> 13 lines (patch content changed). WHY: <reason> ``) passes; `<what changed>` and `<reason>` are raw HTML tags, which GitHub drops, so the page shows "WHY:" with nothing after it. (3) `## Fin lift - 2099-99-99` counts as dated.
**Why it matters:** README:119 says the fingerprint is quoted "with the reason" and "A bless alone accepts nothing"; a bless plus a 12-character edit accepts. Visible in the LEDGER diff, which is why LOW.
**Fix:** require the fingerprint in a section dated on or after the bless date `DIVERGENCE.txt` could record, refuse an entry whose only text beyond the name and fingerprint is the template (`WHY:` followed by nothing or `<reason>`), and print placeholders that are not HTML (`WHY: REASON`).
**Status: fixed in part 2026-11-29.** (2) and (3) are closed: an entry holding `<reason>` or ending in an empty `WHY:`, and a heading holding `<what changed>`, count for nothing, and a heading's date has to be a real one no later than tomorrow. Pinned by `ledgerQuote.test.ts`. (1) stays open: telling a swapped fingerprint in an old section from an original needs the bless date recorded in `DIVERGENCE.txt`, which would change its format and re-record every entry; the swap shows in the LEDGER diff.
**Change audit (second round): (2) incomplete.** Only the two literal placeholders are refused: the template with its `WHY: <reason>` deleted, or `WHY: .`, passes (E56).

### E50 | LOW | The LEDGER check's headings and blocks are not Markdown's | VERIFIED (`ledgerExplains` on written strings) | New (E5 remainder)

`ledgerQuote.mjs:22` takes a heading only at column 0 with ATX `#`, and `:30` ends a block only at a blank line or a list marker. Demonstrations, each true: an undated `   ## Notes` (indented 1 to 3 spaces, a heading in CommonMark) or a setext `Notes` / `=====` heading after a dated section, with the entry under it; a `## fake - 2026-11-29` line inside a fenced code block in an undated section, which the checker takes as a dated heading; a table whose row 3 names `FinSetCalc.java` and row 4 pairs `Unit.java` with the fingerprint, since a whole table is one block; one paragraph naming three files and two fingerprints, which explains each fingerprint for each file. The reverse also holds: the `--bless` template as printed, every line indented two spaces (`extract.mjs:304`), is not a heading to the checker, so it passes only because the section before it is dated, and fails after an undated one.
**Why it matters:** "one paragraph or list item that names the file" is the README's (`:113`) and the LEDGER's (`:1694-1696`) stated rule; the checker's notion of both differs from what renders.
**Fix:** parse with a CommonMark parser (or accept up to three leading spaces, treat setext underlines and fences, and split table rows), and print the template without the indent.
**Status: fixed in part 2026-11-29.** Headings indented up to three spaces and setext headings count, fences are skipped (a heading inside one is no heading), and each table row stands alone. The template as printed, indented two spaces, now reads as a heading. Pinned by `ledgerQuote.test.ts`; each case fails on the previous checker. Left as it is: one paragraph naming several files and fingerprints still explains each for each, since today's LEDGER has such entries (`IndexExpression.java` wraps inside one).
**Change audit (second round): incomplete.** A `---` after a list item or quote line, and a `##` line inside an HTML block, are headings to the checker and not on the page, and a table without leading pipes is still one block (E55). The filled template appended at the end of today's LEDGER fails (E53).

### E51 | MED | The golden's `# recorded on:` line switches the exact rule off, and the sha does not cover it | VERIFIED (code) | New (E6 remainder)

`test/parity/parity.mjs:149-153` drops every `#` line before hashing (`:224`), and `:182, :239-241` take `samePlatform` from that unhashed line. Demonstration: E6's blessed, LEDGER-quoted patch scaling gravity by 1.002, then `golden.txt:2` changed to `# recorded on: elsewhere`, or deleted: the sha still matches, `samePlatform` is false, every flight line is within 3e-3, and the run prints "golden ok" plus one line naming the other platform. The header the run writes (`:200-201`) says a hand edit "fails the gate instead of quietly becoming the new truth".
**Why it matters:** E6's demonstration passes again with a one-line edit to a file whose header lines change on every legitimate rewrite (`generated=`, `commit=`), so a review is unlikely to stop on it.
**Fix:** include the `recorded on` value in the hashed text (or the magic line), and fail when it is missing.
**Status: fixed 2026-11-29.** `test/parity/golden.mjs` writes `# golden v2`, whose sha256 covers the `# recorded on:` line with the data; a v2 file with that line edited, deleted or doubled fails its own hash. A v1 file (today's `golden.txt`) still verifies, but never compares exactly, and the run says to re-record it. Pinned by `web/tests/scripts/parityGolden.test.ts` ("fails its own hash when the recording platform line is edited or deleted"). Exact comparison starts once engine-java's `parity:golden` script re-records the golden.
**Change audit (second round): incomplete.** A v2 file cannot be edited past its hash (header order, trailing whitespace, `lines=`, a second magic line and CRLF change nothing; a doubled, indented or respaced platform line fails). But a v1 file is accepted for good, so restoring the previous `golden.txt` turns the exact rule off with no hash to compute (E57).

### E52 | LOW | `platform()` names the launcher's `java -version` line, not the JVM that ran the reference | VERIFIED (code; `java -version` probe) | New (E6 remainder)

`parity.mjs:175-180` runs `javaExe(gradleEnv)` (JAVA_HOME or PATH) and keeps the first line of its output. `parityJvm` (`build.gradle:144-148`) runs on the Gradle toolchain (`:92-107`, Adoptium 21, any update), which is the launcher JVM only when that one matches. Demonstration on this machine: with `JAVA_TOOL_OPTIONS=-Dx=1` set (or `JDK_JAVA_OPTIONS`, `_JAVA_OPTIONS`), the first line is `Picked up JAVA_TOOL_OPTIONS: -Dx=1`, so on the recording machine and JDK the golden gets the band and a 0.2% gravity change passes. A JDK update also returns every run to the band, silently apart from one stdout line, until someone re-records. The reverse (exact across two JDKs) needs a launcher whose first line equals the recording's while Gradle picks another update; it fails closed. README:188 says the line records "OS, architecture and JDK".
**Fix:** have `ParityMain` print `java.vm.vendor`, `java.runtime.version`, `os.name` and `os.arch` as its first line and compare that; refuse a golden whose platform line is missing rather than banding it.
**Status: fixed 2026-11-29.** `ParityMain` compiles into the shipped engine, so the `parityJvm` task (`build.gradle`) prints the toolchain JVM's vendor and runtime version instead (`#jvm|Eclipse Temurin|21.0.12.1+1-LTS` here, confirmed by running that task alone); `jvmReference` in `golden.mjs` takes the platform from it and strips the line before any comparison, and `--golden` refuses to record without it. The run's 407 lines are bit-identical to today's golden. A JDK update still returns runs to the band until a re-record, as a new platform should; the run says so. Pinned by `parityGolden.test.ts` (the identity line, a `JAVA_TOOL_OPTIONS` notice beside it, and its absence).
**Change audit (second round): incomplete.** The identity is the right JVM, and `--golden` and the check build the same string (`jvmReference` with the same `os`; it equals the on-disk golden's `# recorded on:` value). The fix's second half is half done: `--golden` refuses a run with no `#jvm|` line, the check bands it (E58).

### E53 | MED | `<details>` in a code span hides the rest of the LEDGER from the checker, so the next entry is refused | VERIFIED (`ledgerExplains` on today's LEDGER) | New (E48 fix)

`extract/ledgerQuote.mjs:70-71` remove `<!--` and `<details` to their close, or to the end of the file when there is none, without regard to code spans. `patches/LEDGER.md:1704` (the 2026-11-29 entry) writes `` `<details>` `` as code, which the page shows as text, and nothing after it closes it, so the checker sees nothing from that line on. Demonstration: the `--bless` template as `extract.mjs:304, :308, :312` print it, for a `FinSetCalc.java` patch and `@manifest`, filled in (`<what changed>` and `<reason>` replaced) and appended after the last line of today's LEDGER, with or without a blank line before it: `ledgerExplains` is false for both fingerprints. The same three lines under `## Notes` in a ledger of their own: true for both. All 25 fingerprints of today's `DIVERGENCE.txt` still pass (LF and CRLF), because every one sits above line 1704.
**Why it matters:** the LEDGER is chronological, so the next bless's entry goes at the end, where it can never count; `--check` then says the fingerprint has "no entry" with the entry in plain view, and the ways out are a quote in an old section (E49 (1)) or loosening the checker. Fails closed, which is why MED and not HIGH.
**Fix:** blank out code spans (and their content) before the comment and `<details>` removals, or match the tags only outside backticks; add today's LEDGER plus an appended filled template to `ledgerQuote.test.ts`.
**Status: fixed 2026-11-29.** The checker now fails closed rather than stripping (see E54), and sets code spans aside before looking for any tag. Pinned by `ledgerQuote.test.ts` ("takes the --bless template, filled in, appended to the LEDGER as it stands", LF and CRLF, and "is not hidden by a code span that shows an HTML tag"); both failed on the previous checker.
**Change audit (third round): complete.** Today's LEDGER plus the filled template passes for both fingerprints, LF and CRLF, with zero, one or two newlines before the entry and with or without the two-space indent; all 25 baseline fingerprints still pass. The same class survives in one shape the fix did not name: `<details>` in an indented code block (visible text on the page) still hides the rest of the file from the checker (E60).

### E54 | MED | Hiding places the rendered-page reading still misses | VERIFIED (`ledgerExplains` on written strings) | New (E48 remainder)

Each of these sits under the 2026-11-29 heading with `` `FinSetCalc.java` `` and the fingerprint as a code span, renders nothing a reader sees, and returns true:
- a link reference definition whose title or destination is on the next line, `[r]: https://x` then `  "<entry>"`, or `[r]:` then `  https://x "<entry>"` (`ledgerQuote.mjs:73` removes only the definition's first line; CommonMark lets both continue);
- a link target holding a parenthesis, `[x](https://a/(b)<fp span>)`, `[x](https://a/\)<fp span>)` or `[x](<https://a/)<fp span>>)`, and a link title wrapped onto the next line (`:75` stops at the first `)` and at a line end);
- raw HTML that is not a one-line tag: `<![CDATA[<entry>]]>`, `<?x <entry> ?>`, `<!X <entry>>` (CommonMark raw HTML that the HTML parser turns into comments) and `<a` then `title="<fp span>">x</a>` (`:77` requires the tag on one line).
**Why it matters:** E48 again: a bless plus a fingerprint where the page shows nothing passes, and README:113 says it does not.
**Fix:** as E48's first option, parse with a CommonMark renderer and test its text output; failing that, drop continuation lines of a reference definition, balance parentheses in link targets, and remove `<!`, `<?` and multi-line tags.
**Status: fixed 2026-11-29**, by failing closed instead of stripping (engine-java takes no dependencies, so no CommonMark parser): with code spans set aside, a block holding any `<` that opens HTML (a tag, `<!`, `<?`, `</`), any link or image syntax (`](`, `][`) or a reference definition explains nothing, and an HTML block, an open `details` element and fenced code hide everything in them. An entry that needs a link says the same in plain text; every entry in today's LEDGER already does. Pinned by `ledgerQuote.test.ts` (each case named here; all failed on the previous checker).
**Change audit (third round): incomplete.** Every case named here now fails. But the checker ends every HTML block at a blank line, while a comment, `<script>`, `<style>`, `<?`, `<!X` and `<![CDATA[` block runs to its own terminator, so a fingerprint in a paragraph of its own between `<!--` and `-->` passes (E59); and a `</details>` the page does not read as a tag (in a comment or indented code) reopens the checker inside a collapsed `details` (E60).

### E55 | LOW | Headings and table rows the checker reads differently from the page | VERIFIED (`ledgerExplains` on written strings) | New (E50 remainder)

`ledgerQuote.mjs:45` takes any line that is not blank followed by `---` as a setext heading, `:36` takes a `##` line as a heading wherever it sits, and `:53-55` split table rows only when they start with `|`. Demonstrations: under an undated `## Notes`, `- Fin lift - 2026-11-29` then `---` (CommonMark: a list item and a rule, since a setext underline cannot follow a list item or quote line) makes the entry below it count: true. Under `## Notes`, `<div>`, `## Fin - 2026-11-29`, `</div>` (an HTML block, so the page shows the `##` as text): true. A pipe-less table (`File | FP`, `--- | ---`, `FinSetCalc.java | x`, `Foo.java | <fp span>`): true for `FinSetCalc.java`, as E50 showed for a piped one. The reverse: in a dated section, `- something` then `---` ends the section, and an entry after it fails.
**Why it matters:** the rule README:113 and the LEDGER state is not the one applied; visible in the LEDGER diff, which is why LOW.
**Fix:** as E50.
**Status: fixed 2026-11-29.** A setext underline counts only after a plain paragraph line (not a list item, row or quote), so a rule after a list item leaves the section as it was; a `##` line inside an HTML block is not a heading; any line with a cell separator is a row of its own, piped or not. Pinned by `ledgerQuote.test.ts` ("does not read a list item over a rule, or a heading in an HTML block, as a dated heading", "reads a table without outer pipes row by row").
**Change audit (third round): incomplete.** The setext and HTML-block cases are closed, and a prose `|` no longer splits an entry. The table reading changed during this review to start a table only at a header row over a delimiter row; that delimiter test needs two columns, so a one-column table is still one block, and a pipe-less line inside a table (a row in GFM) joins the next one (E61).

### E56 | LOW | The unfilled-template refusal matches two strings, not the template | VERIFIED (`ledgerExplains` on written strings) | New (E49 (2) remainder)

`ledgerQuote.mjs:17` refuses a block holding `<reason>` or ending in `WHY:`. The line `extract.mjs:308` prints, with ` WHY: <reason>` deleted (`` - `info/.../FinSetCalc.java` `<fp>`: 12 -> 13 lines (patch content changed). ``), passes, as do `WHY: .` and `WHY: TODO`.
**Why it matters:** E49 (2) is recorded as closed; deleting the placeholder is the shortest way to make the printed line pass, and it leaves no reason. Visible in the diff: LOW.
**Fix:** refuse an entry whose text, less the name, fingerprint and the template's own words (`N -> M lines (...)`), is empty or a placeholder.
**Status: fixed in part 2026-11-29.** `WHY:` followed by nothing, `<reason>`, `REASON`, `TODO`, `TBD` or bare punctuation is refused (pinned by `ledgerQuote.test.ts`). The printed line with ` WHY: <reason>` deleted still passes: it is the same shape as the 17 bare-list entries in today's LEDGER ("their reasons are the entries above"), so requiring a reason on the line would refuse the current baseline. Like E49 (1), it shows in the LEDGER diff.
**Change audit (third round): still fixed in part, as stated.** `WHY: ...` and `WHY: -` are refused; `WHY: n/a` and an entry with no `WHY:` at all pass, the second by design. `LEDGER_RULE`, which `--check` now prints, says an entry needs "a reason after WHY:", which the code does not require (E62).

### E57 | MED | A v1 golden is accepted for good, so restoring the previous file turns the exact rule off | VERIFIED (`readGoldenText` on written strings) | New (E51 remainder)

`test/parity/golden.mjs:51, :56-62` take a `# golden v1` header as valid whenever its sha covers the data, and `parity.mjs:207, :220-221` then band every flight line. Demonstration: E6's blessed, LEDGER-quoted patch scaling gravity by 1.002, and `golden.txt` replaced by the v1 file it replaced (same 407 data lines, v1 sha over those lines; `readGoldenText` returns no error, `version: 1`): every flight line is within 3e-3, and the run prints "golden ok" plus the line asking for a re-record. No hash is computed by hand; the file is a restore of one that was in the tree.
**Why it matters:** the same switch E51 closed for a v2 file, through the format's own fallback, and a format change in a diff is easy to read as a regeneration.
**Fix:** now that the golden is v2, refuse v1 (or have `audit.mjs` require v2), and pin that in `parityGolden.test.ts`.
**Status: fixed 2026-11-29.** `readGoldenText` refuses a v1 file and a second header. Pinned by `parityGolden.test.ts` ("refuses a v1 file ...", "refuses a second header", and the file on disk read as v2). The golden on disk is v2, re-recorded by engine-java's `parity:golden` script; the 2026-11-29 LEDGER entry now says so.
**Change audit (third round): complete.** `readGoldenText` refuses a `# golden v1` line anywhere and a second `# golden v2` header; the on-disk file reads clean (LF, and as CRLF). No edit of a v2 file's data or platform line passes its hash: what passes (the platform line moved, trailing whitespace, `lines=`, a blank data line) changes nothing that is compared. Forging a new sha with `goldenDigest` remains possible, as it always was for a self-hashed file, and is the same act as a `--golden` rewrite.

### E58 | LOW | The check bands a run whose `parityJvm` printed no `#jvm|` line | VERIFIED (`jvmReference` on written strings) | New (E52 remainder)

`golden.mjs:28` returns a null platform without the line, or with an empty vendor or version (`#jvm||21`); `--golden` refuses that (`parity.mjs:166-169`), but the check (`:205-208`) takes it as another platform and bands. Demonstration: the 1.002 gravity patch plus the `doFirst` at `build.gradle:150-153` deleted: "golden ok", and one line naming "an unidentified JVM".
**Why it matters:** E52's fix asked for exactly this refusal; a reference that cannot say which JVM wrote it is a harness failure. Needs a build-script edit, which is why LOW.
**Fix:** fail the check, as `--golden` does, when `jvmPlatform` is null.
**Status: fixed 2026-11-29.** `parity.mjs` fails both the check and `--golden` when `parityJvm` prints no `#jvm|vendor|version` line or leaves either part empty. `parityGolden.test.ts` pins the null platform; the refusal itself is in `parity.mjs`, which runs only under engine-java's `audit` script.
**Change audit (third round): complete for the demonstration.** With the `doFirst` deleted, `jvmReference` returns a null platform and `parity.mjs:166-169` exits 1 before either branch, check or `--golden`. Two notes, neither a new finding: a whitespace-only part (`#jvm| |21`) is not "empty" to `jvmReference` (`golden.mjs` `vendor && version` tests the untrimmed strings) and yields the platform `win32-x64 _21`; and any `build.gradle` edit that prints another identity (`#jvm|x|y`) still selects the band, which no check can refuse without a second, pinned record of the JVM. The refusal was read, not run (engine-java's `audit` script was not run).

### E59 | MED | The LEDGER check ends a comment, script, style or CDATA block at a blank line; the page runs it to its terminator | VERIFIED (`ledgerExplains` on written strings; page side by the CommonMark spec) | New (E54 fix)

`extract/ledgerQuote.mjs:51-54, :61-66` open an HTML block at any line starting with `<` and close it at the next blank line, as the comment at `:52` says. That is CommonMark's rule for HTML blocks of types 6 and 7 only. A block opened by `<!--` (type 2) runs to the line holding `-->`; `<script`, `<style`, `<pre`, `<textarea` (type 1) to their closing tag; `<?` (3) to `?>`; `<!X` (4) to `>`; `<![CDATA[` (5) to `]]>`. Blank lines do not end them. Demonstration: E5's edit (`0.97 * cna1` in `FinSetCalc.java`, `--bless`), then at the end of today's LEDGER, under the 2026-11-29 heading, five lines: `<!--`, a blank line, `` - `FinSetCalc.java` `1a2b3c4d5e6f`: WHY: a reason. ``, a blank line, `-->`. `ledgerExplains` returns true; the page shows nothing. The same holds with `<script>` / `</script>`, `<style>` / `</style>`, `<?x` / `?>`, `<!X` / `>` and `<![CDATA[` / `]]>` in place of the comment, and with the `<!--` indented up to three spaces. `ledgerQuote.test.ts:81` ("is not hidden by a comment left open to the end of the page") puts the comment and the entry in one block, where `plain()` refuses it, so it never reaches this path.
**Why it matters:** this is E5's original demonstration, an HTML comment around the fingerprint, spread over five lines; README:113 and the LEDGER say a fingerprint inside an HTML block explains nothing.
**Fix:** record which kind of HTML block opened and close it on that kind's end condition (`-->`, `?>`, `>`, `]]>`, `</script>`, `</style>`, `</pre>`, `</textarea>`, case-insensitive, anywhere on a line), or to the end of the file when there is none; one test per kind with the entry in a paragraph of its own.
**Status: fixed 2026-11-29**, by a different route that closes E59 to E63 as a class. Each round of reading Markdown more closely left another hiding place, so the check no longer tracks HTML blocks at all: a dated section that holds, anywhere outside code spans, an HTML tag of any kind, a comment, declaration, CDATA or processing instruction, link or link reference syntax, `$` (math) or an underlined (setext) heading explains nothing. A hiding place then disqualifies its own section. Every section that explains a fingerprint today is plain in that sense. Pinned by `web/tests/scripts/ledgerQuote.test.ts` ("counts nothing in a section holding ..."): the multi-line comment, a `script` block, a `details` closed inside a comment or in indented code, display and inline math.
**Change audit (fourth round): incomplete.** The demonstration named here now fails. But "outside code spans" is decided by a regex that pairs backticks across paragraphs and ignores escapes, so one literal backtick in an earlier paragraph carries the `<!--` into what the checker takes for a code span, and the same five-line comment hides a passing entry again (E64).

### E60 | MED | A `</details>` the page does not read as a tag reopens the checker inside a collapsed `details` | VERIFIED (`ledgerExplains` on written strings; page side by the CommonMark spec and HTML parsing) | New (E53/E54 fix)

`ledgerQuote.mjs:43-50` set `hidden` on any `<details` and clear it on any `</details>` outside code spans, before the HTML-block and fence checks and with no regard for indented code or comments. Demonstrations under the 2026-11-29 heading, each true: `<details>`, a blank line, `<!-- </details> -->`, a blank line, the entry; or `<details>`, a blank line, `    </details>` (four spaces, or a tab: an indented code block, shown as text), a blank line, the entry. On the page the `</details>` is a comment or code text, so the element is still open and everything after it, the entry included, renders collapsed. The reverse fails closed: `Text.`, a blank line, `    <details>` as an indented code block (visible text), then any later entry is refused, which is E53's symptom through indented code instead of a code span.
**Why it matters:** E48's collapsed-`details` hiding place again, through the close rather than the open; the next LEDGER that shows `<details>` as indented code would refuse every entry after it with "no entry".
**Fix:** treat a line indented four or more spaces (or a tab) after a blank line as code, setting it aside like a fence, and look for `<details` / `</details>` only outside HTML comments (after E59's block handling); test both directions.
**Status: fixed 2026-11-29** as part of E59's section rule: any `details` tag outside a code span refuses its section, so neither a stray close nor a stray open can move what the checker reads. The reverse case now refuses that one section rather than the rest of the file.
**Change audit (fourth round): incomplete.** Both demonstrations now fail, and the reverse refuses one section only. A `<details>` that the checker reads as inside a code span while the page reads it as a tag still collapses a passing entry: a literal or escaped backtick in an earlier paragraph, then `<details>` on a line of its own and the entry after it, left open to the end of the file (E64).

### E61 | LOW | A one-column table, and a pipe-less line inside a table, are still read as one block | VERIFIED (`ledgerExplains` on written strings; page side by the GFM spec) | New (E55 fix)

`ledgerQuote.mjs:118` (`isDelimiter`) needs at least two cells (`(?:\|...)+` after the first), so `| --- |` starts no table, and `:36` counts a line as a row only when it holds a `|`. Demonstrations under the 2026-11-29 heading, each true: `| File |`, `| --- |`, `` | `FinSetCalc.java` | ``, `` | `1a2b3c4d5e6f` | `` (GFM: a one-column table, the file and the fingerprint in two rows), and a two-column table followed, with no blank line, by `` `FinSetCalc.java` `` and `` `1a2b3c4d5e6f` `` on two lines (GFM: each is a row of its own, since a table runs to a blank line or another block).
**Why it matters:** the rule `LEDGER_RULE` and README:113 state ("one paragraph, list item or table row") is not the one applied, through the same block reading E50 and E55 named; visible in the LEDGER diff, which is why LOW.
**Fix:** accept a one-cell delimiter row (`| --- |`, or `---|`) under a header line that holds a `|`, and count every non-blank line from the header row to the next blank line as a row.
**Status: fixed 2026-11-29** as proposed. Pinned by `ledgerQuote.test.ts` ("reads a one-column table, and a table row without pipes, row by row").
**Change audit (fourth round): complete.** Both demonstrations fail. `isDelimiter` (`ledgerQuote.mjs:113`) takes `| --- |` and `---|`, and once a table starts every line up to a blank line is a row of its own (`:96-100`); where GFM would not make a table (a header and delimiter with different cell counts) the checker splits more than the page, which fails closed.

### E62 | LOW | `LEDGER_RULE` does not say what the checker refuses, and refuses what it recommends | VERIFIED (`ledgerExplains` on written strings) | New (fix of E53 to E56)

`ledgerQuote.mjs:96-100` is what `--check` prints (`extract.mjs:455`) when an entry does not count. It tells the writer to put a generic in a code span, but `:23` tests the heading text with `plain()` before code spans are set aside, so `` ## `List<Foo>` cache - 2026-11-29 `` is not a dated heading and every entry under it is refused (true for the same entry under `## List cache - 2026-11-29`). It does not mention two refusals a legitimate reason meets: `a<b` or `x<y` with no space (`:113`, `<[A-Za-z]`; CommonMark makes raw HTML of it only when a `>` closes the tag later in the paragraph, so `holds when a<b.` renders as written, and `ledgerQuote.test.ts:165` calls it "a bold tag"), and `]` followed by a space and `(` or `[` (`:113`, `\]\s*[([]`), so `x[0] (first)` and `see [1] (upstream)` are refused though CommonMark makes no link of `] (`. And it says an entry needs "a reason after WHY:", which `explains` (`:102-110`) does not check: an entry with no `WHY:` passes, as do the 17 bare-list entries in today's LEDGER, and so does `WHY: n/a`.
**Why it matters:** each refusal reaches the writer as "no entry" with the entry in plain view and a rule that does not name the cause; fails closed, which is why LOW.
**Fix:** set code spans aside in `datedHeading` as in `explains`; narrow the link test to `](` and `][` with no space between; say in `LEDGER_RULE` that `<` directly before a letter counts as a tag, and either check for a reason or drop "after WHY:" from the rule; retitle the `a<b` test.
**Status: fixed 2026-11-29.** `datedHeading` sets code spans aside, so `` ## `List<Foo>` cache - 2026-11-29 `` counts; a tag is `<` and a name followed by a space, `/`, `>` or the line end, so `a<b.` passes; the link test is `](` / `][` with nothing between; `WHY: n/a` is refused; `LEDGER_RULE` names each refusal and no longer claims a reason is required, and the `a<b` test is retitled and now expects a pass. Pinned by `ledgerQuote.test.ts`.
**Change audit (fourth round): incomplete.** Every item named here is done. The section rule that replaced the checker brings the same gap back in new places: `LEDGER_RULE` (`ledgerQuote.mjs:23-27`) says "outside code spans" and "no math", while the checker also refuses a code-span tag after a literal backtick, a generic in a `~~~` fence or an indented code block (E65), any bare `$` and `m[i][j]`, and a reason wrapped after `WHY:` (E66).

### E63 | LOW | Math the page renders blank is not refused | REPORTED (`ledgerExplains` on written strings; page side not rendered) | New (E54 remainder)

`ledgerQuote.mjs:113` refuses HTML and links but nothing in GitHub's math syntax. Demonstration, true under the 2026-11-29 heading: `$$`, then `` \phantom{`FinSetCalc.java` `1a2b3c4d5e6f` WHY: a reason.} ``, then `$$`; also the list item `` - $\phantom{`FinSetCalc.java` `1a2b3c4d5e6f`}$ WHY: x. ``. GitHub renders `$$ ... $$` and `$...$` as math, and `\phantom` typesets as empty space. Whether GitHub resolves the backtick code spans before the math (which would leave them visible) was not checked by rendering, so this is REPORTED.
**Why it matters:** another place a fingerprint passes with nothing a reader sees, outside the CommonMark spec the checker follows.
**Fix:** treat a `$$` line like a fence, and refuse a block holding `$` followed by a non-space character or `` $` ``.
**Status: fixed 2026-11-29** as part of E59's section rule: a `$` outside code spans refuses its section. Pinned by `ledgerQuote.test.ts` (display and inline math).
**Change audit (fourth round): incomplete.** Both `$` demonstrations fail. GitHub's other math syntax, a fenced block with the info string `math`, holds no `$`, and the checker counts an entry inside one whenever it does not see the fence as one (E67).

### E64 | MED | Code spans are set aside by a regex that pairs backticks across paragraphs, so a literal backtick carries a comment or `details` past the section rule | VERIFIED (`ledgerExplains` on today's LEDGER and on written strings; page side by the CommonMark spec and HTML parsing) | New (E59/E60 fix)

`extract/ledgerQuote.mjs:115` (`withoutCodeSpans`, `` /(`+)[^`]*?\1/g ``) runs over the whole section joined into one string (`:66`). Unlike a CommonMark code span, its match crosses blank lines (a code span never leaves its paragraph), treats `` \` `` as a delimiter (the page shows a literal backtick), and closes a run on a shorter run inside a longer one. So one backtick the page shows as text pairs with the first backtick of a later paragraph, and everything between, a `<!--` or `<details>` line included, is deleted before `hides` (`:72-79`) looks. Demonstration: E5's edit (`0.97 * cna1` in `FinSetCalc.java`, `--bless`), then appended to today's LEDGER: `## Fin lift cut - 2026-11-29`, a blank line, ``The grave key (`) now ends a token.``, a blank line, `<!--`, a blank line, `` - `aerodynamics/barrowman/FinSetCalc.java` `1a2b3c4d5e6f`: 644 -> 645 lines (patch content changed). WHY: a reason. ``, a blank line, `-->`. `ledgerExplains` returns true. On the page the backtick has no partner in its paragraph and shows as itself, and `<!--` opens an HTML block (type 2) that runs to `-->`, so the entry renders as nothing. The same passes with `` \` `` in place of the bare backtick, with the backtick inside the filled `--bless` line's reason (`` WHY: the ` key. ``) and the hidden entry after it, with the `-->` left out (the comment then hides the rest of the page), and with `<details>` in place of `<!--` left open to the end of the file. All 25 baseline fingerprints still pass.
**Why it matters:** E5's demonstration, a fingerprint in an HTML comment, passes again with one extra character the page shows as an ordinary backtick. The section rule's premise, that a hiding place disqualifies its section, holds only if "outside code spans" means what the page means.
**Fix:** set code spans aside per block as `blocks` (`:81-104`) builds them, not over the joined section, skip a backslash-escaped backtick, and close a run only on a run of exactly its length; or fail closed: refuse a section where, after code spans are set aside per block, any backtick is left outside fenced code. Add today's LEDGER plus the demonstration above, and its `` \` `` and `<details>` variants, to `ledgerQuote.test.ts`.
**Status: fixed 2026-11-29** by the fail-closed form: code spans are no longer found by pairing. The section is read line by line in its raw text, and the only thing set aside is a single-backtick span that opens and closes on one line, on a line with no doubled or escaped backtick. A lone or escaped backtick then sets nothing aside, and the `<!--` or `<details>` line refuses the section. Pinned by `ledgerQuote.test.ts` ("is not fooled by a lone backtick / an escaped backtick ... around a comment").
**Change audit (fifth round): incomplete.** Every demonstration named here is refused. But "opens and closes on one line" is the checker's reading only: on the page a code span runs across the lines of its paragraph, so a line with one backtick pairs with the first backtick of the next line, and the `<!--` the checker set aside as code on that next line is raw HTML on the page (E70).

### E65 | LOW | The same code reading refuses legitimate entries that follow `LEDGER_RULE` | VERIFIED (`ledgerExplains` on written strings) | New (E59 fix)

`LEDGER_RULE` (`ledgerQuote.mjs:23-27`) says to write a tag or generic "as code" and refuses only what lies "outside code spans". The pairing at `:115` exposes text the page shows as code, and fenced or indented code is set aside only by accident. Each of these is refused under the 2026-11-29 heading with a plain entry beside it, and renders with nothing hidden: (1) `` WHY: ``a`b`` now keeps a `List<Foo>`. `` (a double-backtick span holding a backtick, the CommonMark way to show one; the regex closes the opening run on the inner single backtick and leaves `List<Foo>` outside); (2) ``The grave key (`) is read.`` in one paragraph and `` keeps a `List<Foo>` `` in a later one, or `` the \` key now keeps a `List<Foo>` `` in one line (the E64 pairing in the other direction); (3) `List<Foo> m;` inside a `~~~` fence or an indented code block (a ```` ``` ```` fence passes only because its two fence lines pair up as one "code span" when nothing inside holds a backtick). Each comes back as "no entry", and the rule printed with it says the entry is already written as the rule asks.
**Why it matters:** fails closed, which is why LOW; but the writer has no way to tell from the rule why a section that uses only code spans and fences is refused, which is the E62 symptom again.
**Fix:** E64's per-block, escape- and length-aware code span reading fixes (1) and (2); set fenced and indented code aside before `hides` runs (as `sections` already marks `fenced`), or say in `LEDGER_RULE` that a tag inside a fenced or indented block also refuses the section.
**Status: accepted as the rule's price 2026-11-29.** Under E64's fix, double-backtick spans, a backtick in prose, and a tag in fenced or indented code are read raw, so `<` there refuses the section; `LEDGER_RULE` now says exactly that (single-backtick spans on one line, nothing else set aside). Each refused case has a plain rewrite (single backticks, or the words), and every section explaining a fingerprint today passes.
**Change audit (fifth round): incomplete.** The cases named here are refused, as accepted. But `LEDGER_RULE` does not say what the status says it does: it omits the condition that a line holding a doubled or escaped backtick sets none of its single-backtick spans aside, and the fence test reads inside spans, so an entry that follows the printed rule to the letter is refused with no cause named (E72).

### E66 | LOW | A reason wrapped after `WHY:` is read as a placeholder, and `LEDGER_RULE` does not name the `$` and `][` refusals | VERIFIED (`ledgerExplains` on written strings and on today's LEDGER) | New (E62 fix)

`ledgerQuote.mjs:109` tests `/WHY:\s*(?:$|...)/im`: with the `m` flag `$` matches at any line end, so an entry whose line ends at `WHY:` and whose reason continues on the next line is refused. Demonstration: the line `extract.mjs:308` prints, filled in, appended to today's LEDGER under `  ## Fin lift cut - 2026-11-29`, wrapped as the LEDGER wraps its entries (it is hard-wrapped near 85 columns and the printed line is about 150): `` - `.../FinSetCalc.java` `1a2b3c4d5e6f`: 644 -> 645 lines (patch content changed). WHY: `` then `    the fin lift now counts the root chord.`: false; the same reason on one line: true. The `i` flag also makes `REASON\b` refuse a reason that starts with the word (`WHY: Reason: upstream moved the chord.`). Separately, `LEDGER_RULE` names "math" and "link or link reference syntax", but `:79` refuses any `$` (`Foo$Bar`, a Java inner class name as a stack trace prints it, is refused bare and passes as `` `Foo$Bar` ``) and `:76` refuses any `][` (`reads m[i][j] now.`), neither of which is math or a link on the page.
**Why it matters:** each comes back as "no entry" beside an entry with a real reason; fails closed, which is why LOW.
**Fix:** test the placeholder on the text after `WHY:` up to the end of the block (`/WHY:\s*(\S[\s\S]*)?$/` without `m`, then the placeholder list against the captured text, case-sensitive for `REASON`, `TODO`, `TBD`); in `LEDGER_RULE`, say "no `$`" and "no `](` or `][`" in those words.
**Status: fixed 2026-11-29.** The placeholder test reads the whole entry without the `m` flag, so a reason wrapped after `WHY:` counts, and is case-sensitive, so `WHY: Reason: ...` counts. `LEDGER_RULE` names `<`, `$`, `](`, `][`, reference definitions, fences with a language and setext headings in those words. Pinned by `ledgerQuote.test.ts` ("takes a reason that wraps onto the next line after WHY:", "a reason that names itself").
**Change audit (fifth round): complete.** The wrapped reason (`WHY:` at a line end, the reason indented on the next line) and `WHY: Reason: ...` pass, appended to today's LEDGER, LF and CRLF; `WHY: TODO`, `TBD`, `REASON`, `n/a` and `.` are refused. `LEDGER_RULE` (`ledgerQuote.mjs:24-29`) names `$`, `](` and `][` in those words.

### E67 | LOW | A fenced `math` block the checker does not see as a fence hides an entry it counts | REPORTED (`ledgerExplains` on written strings; page side not rendered) | New (E63 fix)

`sections` (`ledgerQuote.mjs:35-39`) tracks a fence only at the start of a line with up to three spaces, and closes it on any fence line of the same character and enough length, info string or not. CommonMark also opens a fence inside a block quote (`> ```math`) or a list item (indented to its content), and a line such as ```` ```x ```` cannot close one. GitHub renders a fenced block with the info string `math` as display math. Demonstrations, each true under the 2026-11-29 heading and holding no `$`, tag or link: `> ```math`, `> \phantom{`, `` > - `FinSetCalc.java` `1a2b3c4d5e6f`: WHY: a reason. ``, `> }`, `> ``` `` (a quoted math block); `- note`, a blank line, then the same block indented four spaces (a math block in a list item); and ```` ```math ````, `\phantom{`, ```` ```x ````, the entry, `}`, ```` ``` ```` (the checker closes the fence at ```` ```x ````, the page does not). `\phantom` typesets as blank space. In each, `withoutCodeSpans` pairs the fence backticks with the entry's and leaves no construct for `hides` to see. Whether GitHub's math renderer accepts backticks inside `\phantom{}` without an error (which would show the source) was not checked by rendering, so this is REPORTED. Without `math` the same shapes render as visible code, which is no hiding place.
**Why it matters:** E63's hiding place, math, through the syntax the `$` rule does not cover.
**Fix:** refuse a section holding a fence line, anywhere on a line after `>` or spaces, whose info string is `math`; and close a fence only on a line with no info string, as CommonMark does.
**Status: fixed 2026-11-29**, wider than proposed: a fence marker followed by any info string, anywhere on a line (in a quote or list too), refuses its section. Pinned by `ledgerQuote.test.ts` ("counts nothing in a section with a math fence in a block quote / in a list item").
**Change audit (fifth round): complete.** All three demonstrations are refused, the info-string-closed fence included (its ```` ```math ```` line refuses the section). `ledgerQuote.mjs:70` reads the raw line, so a fence inside a quote, a list item or a code span is seen; a `~~~` fence with a no-break space before `math` (not GitHub's `math`) is refused too, since `sections` marks its lines fenced and `blocks` skips them.

### E68 | MED | A link reference definition is seen only when its label opens and closes at the start of one line | VERIFIED (`ledgerExplains` on written strings appended to today's LEDGER; page side by the CommonMark spec) | New (E54/E59 fix)

`extract/ledgerQuote.mjs:75` refuses a definition only by `` ^ {0,3}\[[^\]]*\]: `` on one line with its code spans set aside (`:68`, `:78`), and `:36` splits lines at `\n` only. CommonMark lets a definition's label span lines, lets a definition open a list item or sit in a block quote (it affects the whole document and renders nothing), ends a label at the first `]` whether or not a backtick is around it (definitions are read at block level, before code spans), and treats a lone carriage return as a line end. Demonstration: E5's edit (`0.97 * cna1` in `FinSetCalc.java`, `--bless`), then appended to today's LEDGER under `## Fin lift cut - 2026-11-29`, two lines: `` [`FinSetCalc.java` `` and `` `1a2b3c4d5e6f`: WHY: a reason.]: https://example.test ``. `ledgerExplains` returns true, LF and CRLF; the page shows nothing (CommonMark's own example `[`, `foo`, `]: /url`, `bar` renders only `bar`). Also true, and rendering nothing but an empty quote or an empty bullet: `` > [`FinSetCalc.java` `1a2b3c4d5e6f`: WHY: a reason.]: https://example.test ``; the same line as a list item (`- [...]: ...`); `> [r]: https://example.test "<entry>"` (the entry in the title); `` [`FinSetCalc.java` `1a2b3c4d5e6f`: WHY: a reason. `` over `` `x]:` https://example.test `` (the `]:` inside what the checker sets aside as a span); and `A.`, a lone CR, a lone CR, then the one-line definition, all on one checker line. None holds `<`, `$`, `](` or `][`.
**Why it matters:** a definition is the hiding place E48 named first; README:113 and `LEDGER_RULE` say a section holding one explains nothing, and these sections count.
**Fix:** refuse `]:` anywhere in the raw text of a section (inside code spans too, since the label ignores them), and split lines at `\r\n`, `\n` and a lone `\r` (or refuse a lone `\r`). Pin the five shapes above in `ledgerQuote.test.ts`, each appended to today's LEDGER.
**Status: fixed 2026-11-29**, wider than proposed: any `[` or `]` outside a one-line single-backtick span refuses its section, so no link label, reference definition or shortcut can be written there, wrapped or not; a lone CR now ends a line. Pinned by `ledgerQuote.test.ts` ("a link reference definition whose label spans lines", "... in a quote", "reads a lone carriage return as a line end").

### E69 | MED | A shortcut reference image shows its entry only as alt text, with the definition outside the dated section | VERIFIED (`ledgerExplains` on written strings appended to today's LEDGER; page side by the CommonMark spec) | New (E54/E59 fix)

`ledgerQuote.mjs:75` refuses an inline image (`](`) and a full or collapsed reference (`][`), but not a shortcut reference, `![label]`, which holds neither. A definition anywhere in the file resolves it, and `ledgerExplains` (`:18-19`) reads only dated sections, so the definition can sit before the first heading, under an undated `## Notes`, or in a section that is itself refused. Demonstration: E5's edit, then appended to today's LEDGER under `## Fin lift cut - 2026-11-29`: `` - ![`FinSetCalc.java` `1a2b3c4d5e6f`: WHY: a reason.] ``, and after it `## Notes` with `` [`FinSetCalc.java` `1a2b3c4d5e6f`: WHY: a reason.]: https://example.test/x.png ``. `ledgerExplains` returns true, LF and CRLF. On the page the bracket text is the image's `alt` attribute: a transparent 1x1 image shows the reader nothing. Also true with the definition in the same section, wrapped as E68 shows.
**Why it matters:** the same outcome as E68 with the definition kept out of the section the checker reads; the section rule assumes what hides a section's text lives in that section.
**Fix:** refuse `![` anywhere outside a one-line span in a dated section (an image explains nothing as text), and refuse any link reference definition anywhere in the file, not only in dated sections (with E68's raw `]:` test). Pin both placements.
**Status: fixed 2026-11-29** by E68's bracket rule: `![` holds a bracket. Pinned by `ledgerQuote.test.ts` ("a shortcut reference image").

### E70 | MED | A backtick alone on one line pairs with the next line's on the page, so a comment the checker reads as code hides the entry | VERIFIED (`ledgerExplains` on written strings appended to today's LEDGER; page side by the CommonMark and GFM specs) | New (E64 fix)

`ledgerQuote.mjs:78` (`shown`) pairs single backticks within one line, and `:68` runs it line by line. On the page a code span is paired left to right across the lines of its paragraph, so when one line holds an odd number of backticks, every span on the next line of the same paragraph shifts by one. Demonstration: E5's edit, then appended to today's LEDGER under `## Fin lift cut - 2026-11-29`, one paragraph of two lines: ``The grave key (`) now ends a token,`` and `` ` and so does this. <!-- `FinSetCalc.java` `1a2b3c4d5e6f`: WHY: a reason. --> ``. The checker sets aside `` ` and so does this. <!-- ` `` as a span on line two, sees no `<`, and `ledgerExplains` returns true, LF and CRLF. On the page the first backtick of line two closes the span opened on line one, and `<!-- ... -->` is an inline HTML comment (no `--` inside it), which GitHub removes; the reader sees "The grave key (", a code span, and " and so does this." Also true as a two-line list item, and with the lone backtick inside the reason of a filled `--bless` line (`` WHY: the grave (`) key `` wrapped onto `` ` now ends a token. <!-- ... --> ``).
**Why it matters:** E64's demonstration, a fingerprint in an HTML comment, passes again with the extra backtick on the line above instead of in the paragraph above. The fix's premise, that a one-line single-backtick span is code on the page, holds only when no earlier line of the same paragraph left a backtick open.
**Fix:** refuse a section in which any line outside fenced code holds an odd number of backticks (then per-line pairing is the page's pairing), and say so in `LEDGER_RULE`; or pair spans over each block from `blocks` (`:81-103`) as the page does. Pin the demonstration and its list-item form.
**Status: fixed 2026-11-29.** A paragraph with any line holding an odd number of backticks sets no span aside on any of its lines, so the page's cross-line pairing cannot carry a comment past the scan. Pinned by `ledgerQuote.test.ts` ("a code span the page pairs across the lines of a paragraph").

### E71 | MED | A table row's cells past the header's count are dropped by the page and read by the checker | VERIFIED (`ledgerExplains` on written strings appended to today's LEDGER; page side by the GFM spec) | New (E61 fix)

`ledgerQuote.mjs:95-99` makes each table line a block of its own and `explains` (`:105-110`) reads the whole line. GFM keeps only as many cells as the header row has: "If greater, the excess is ignored" (the GFM spec's table example with `boo`). Demonstration: E5's edit, then appended to today's LEDGER under `## Fin lift cut - 2026-11-29`: `| Note |`, `| --- |`, `` | see below | `FinSetCalc.java` `1a2b3c4d5e6f`: WHY: a reason. | ``. `ledgerExplains` returns true, LF and CRLF; the page shows a one-column table holding "see below". Also true with a two-column header and the entry in a third cell.
**Why it matters:** a hiding place with no refused character in it, built from the row rule E61 asked for.
**Fix:** count a table's cells per row (unescaped `|`, which splits cells even inside a code span) and refuse a section holding a row with more cells than its header; pin the one- and two-column forms.
**Status: fixed 2026-11-29**, wider than proposed: a section with any table delimiter row explains nothing. Pinned by `ledgerQuote.test.ts` ("counts nothing in a section with a table ...").

### E72 | LOW | `LEDGER_RULE` omits two of the line conditions the checker applies | VERIFIED (`ledgerExplains` on written strings) | New (E65 status)

`LEDGER_RULE` (`ledgerQuote.mjs:24-29`) says `<` and the rest are refused "outside single-backtick code spans that open and close on one line". Two refusals the writer cannot learn from it: (1) `:78` sets no span aside on a line holding a doubled or escaped backtick, so `` - `FinSetCalc.java` `1a2b3c4d5e6f`: keeps a `List<Foo>`, see ``a`b``. `` and the same entry ending `` the \` key. `` are refused, while the entry without the last clause passes; README:113 states the condition, the printed rule does not. (2) `:70` tests the raw line for a fence with an info string, inside spans too, so `` - `FinSetCalc.java` `1a2b3c4d5e6f`: reads a `~~~java` fence now. `` is refused although the rule says only text outside such spans counts. A third, smaller one: `:72` refuses `---` directly under a list item, which the page renders as a rule, not the "underlined (setext) heading" the rule names.
**Why it matters:** each comes back as "no entry" beside an entry written as the printed rule asks; E65's status says the rule now states exactly what is set aside. Fails closed, which is why LOW.
**Fix:** add to `LEDGER_RULE` "on a line with no doubled or escaped backtick", "and no fence marker with text after it anywhere, code spans included", and "no `---` or `===` line directly under text".
**Status: fixed 2026-11-29.** `LEDGER_RULE` names the doubled and escaped backtick condition, the odd-backtick paragraph, brackets, tables and the `===` / `---` line under text; the fence test reads the line with its spans set aside, so `` `~~~java` `` passes. Pinned by `ledgerQuote.test.ts` ("reads a fence written as code as code").

## 🟡 API boundary and untrusted input

### E25 | LOW | The kernel puts no cap on the custom-expression list or formula length, and `checkExpressions` runs on the main thread | REPORTED (code; cost not measured) | New

`Expressions.java:30-48`; `OpenRocketEngine.java:1408-1410, :1430-1434`. Each new `CustomExpression` builds a regex over every document symbol (`CustomExpression.java:96-111, :178-185`) and `symbolFault` walks `doc.getFlightDataTypes()`, which calls `getType()` on every earlier expression (`OpenRocketDocument.java:32-38`), so the list costs about n^2. The app caps the import at 1000 (`web/src/services/files/ork/dataTypes.ts:11`), but the kernel trusts that, and `useExpressionFaults.ts:36` calls `checkExpressions` in a render-time `useMemo` on the main thread. Flights run in a worker with a 30 s kill (`simClient.ts:16`), so only the check path can freeze the tab.
**Why it matters:** the kernel is meant to defend itself (`JsonLite.java:8`). Whether 1000 expressions is slow was not measured.
**Fix:** a kernel-side cap on entries and formula length with a keyed message; measure `checkExpressions` at the app's cap.

### E26 | LOW | `timeStep` has no lower bound, and a range expression samples at it | REPORTED (code) | New

`OpenRocketEngine.java:1447, :1453, :1528` accept any positive `timeStep`; `RangeExpression.java:115-117` builds `ArrayUtils.range(start, end, step)` at every step. A crafted `timeStep` of 1e-9 with `mean(h[0:t])` asks for about 1e9 samples per step at t = 1 s. Bounded by the worker's 30 s kill, but a single allocation of that size can crash the worker first.
**Fix:** refuse a `timeStep` below a floor (desktop's own minimum, or 1e-4 s) with a keyed message.

### E27 | UPSTREAM ⬆ | A lookup-table CSV accepts NaN and Infinity, and the facade passes them into the flight | VERIFIED (code) | New

`aerodynamics/lookup/CsvMachAoALookup.java:146` (verbatim) returns `Double.parseDouble(token)`, which accepts `NaN`, `Infinity` and, under TeaVM, wraps a huge exponent to a small number (the E32 mechanism). `OpenRocketEngine.java:593-600` (`lookupOf`) passes the parsed table straight to `LookupTableDragCalculator` / `LookupTableStabilityCalculator`. A `.ork` row `0.5,NaN` flies NaN drag.
**Why it matters:** a stranger's file turns a table typo into a NaN flight with no message naming the row; JVM and the browser targets can also read the same text differently.
**Fix:** in the facade, walk the parsed table and refuse a non-finite value with the key and row; or a patch to `CsvMachAoALookup.parse`.

### E28 | LOW | The kernel's 8M-character cap counts passthrough the kernel ignores | VERIFIED (code) | Was E32

`JsonLite.java:14`; `web/src/engine/openRocketEngine.ts:684` sends `JSON.stringify(tree)` including `xmlExtra`, `docExtra` and `documentMaterials` (`:477-479`). `MAX_PASSTHROUGH` caps element count, not size, so an `.ork` with one 9 MB unknown element parses in JS, then fails to open with the kernel's size message.
**Fix:** strip passthrough before sending, or add a serialized-size check with a keyed message.

### E29 | LOW | Duplicate ids are accepted and the later part wins | VERIFIED (code) | Was E33

`ComponentFactory.java:848-851` and `OpenRocketEngine.java:235-238` `put` without checking. `setMotorById`, `getComponentInfo` and the settle passes then address only the last part.
**Fix:** refuse a duplicate id.

### E30 | LOW | Three wrong-typed fields still fall back silently | VERIFIED (code) | Was E34 (narrowed)

`ComponentFactory.java:733, :923` read `position` through `JsonLite.obj` (`:314-317`), which returns null for a wrong type, so `"position":"top"` builds at the default; `:251-253` ignores a non-boolean `clipped`; `:346-347` ignores a non-list `points` and builds the default outline. Contradicts the "refused, not defaulted" policy (`JsonLite.java:254`).
**Fix:** throw `wrongType` when the key is present with the wrong type.

### E31 | LOW | `JsonLite` accepts input strict JSON rejects | VERIFIED (code) | Was E35

`JsonLite.java:155-156` (raw control characters and a raw lone surrogate), `:165` (`Character.digit` accepts fullwidth hex digits in `\u` escapes), `:226` (`Character.isWhitespace`, so U+000B and U+001C).
**Fix:** reject characters below 0x20, check surrogates on raw characters, accept JSON whitespace and ASCII hex only.

### E32 | LOW | A huge decimal exponent wraps under TeaVM and parses as an ordinary number | REPORTED (code; earlier probe) | Was E36

`JsonLite.java:186` (`Double.parseDouble`), with no exponent-length limit in `isJsonNumber` (`:215-221`). The 2026-11-13 probe: on both TeaVM targets `1e4294967297` parses as 10, where the JDK gives Infinity (refused). The app's `JSON.stringify` never produces it; only a raw-text caller can.
**Fix:** in `isJsonNumber`, reject an exponent of more than 4 digits.

### E33 | LOW | Second-line guards let Infinity and NaN through | VERIFIED (code) | Was E37

`OpenRocketEngine.java:451` (`!(diameter > 0)` accepts an Infinity diameter or length); `ejectionDelay` reaches `setStandardDelays` and `setEjectionDelay` unchecked (`:471, :481`); `setShoulderLength` (`:773-778`) accepts NaN and negative lengths. The app's `curveProblem` blocks the motor cases; `setShoulderLength` is test-only.
**Fix:** `positiveArg` for sizes, finite or +Infinity for the delay, `nonNegativeArg` for the shoulder.

### E34 | LOW | A null string argument fails differently per target | REPORTED (code; earlier probe) | Was E38

`OpenRocketEngine.java:516` (`name.toLowerCase()` in `ignitionEventOf`) and `:773` (`side.isEmpty()`) dereference without a check. The 2026-11-13 probe: JS throws a `TypeError` naming `$nativeString`, WASM a `JavaError` or `NullPointerException`. `callEngine` (`openRocketEngine.ts:71-78`) wraps both, so a user sees only different wording.
**Fix:** null checks with named messages.

### E35 | LOW | `getComponentMasses` turns a non-finite mass into 0 | VERIFIED (code) | Was E39

`OpenRocketEngine.java:956-973`: `zeroIfNaN` and `num` emit `0` where `getStaticInfo` and the sweep emit `null`. A broken part shows a plausible 0 kg row.
**Fix:** emit null.

### E36 | LOW | Smaller boundary inconsistencies | VERIFIED (code) | Was E40

- `ComponentFactory.java:886, :901`: the settle passes look parts up by id, so a node without an id is never re-settled.
- `OpenRocketEngine.java:508`: `setMotorIgnitionById` accepts a negative delay; a tree's must be non-negative.
- `ComponentFields.java:287` against `OpenRocketEngine.java:1858`: two escapers that treat `\b`, `\f` and other controls differently.
- `OpenRocketEngine.java:1118-1133`: `machAlt` rows are not checked to ascend (wrong interpolation, no out-of-bounds).
- `ComponentFactory.java:183` / `importLimits.ts:54`: `engineblock` `instanceCount` is counted and range-checked although `EngineBlock` is not `LineInstanceable` and the field is never applied.

### E37 | LOW | Unused facade exports | VERIFIED (grep) | Was E41

`web/src` calls 17 exports. Never called by the app: `newRocket` and the `addX` builders (`OpenRocketEngine.java:175-420`, whose handles outlive `free(rocket)`), `setMotor`, `simulate`, `free`, `setSupersonicAero`, `setStubbyNoseDrag`, `getComponentFields`, `getComponentGeometry`, `setShoulderLength`, `setLengthUnit` (plus `runParity`, test-only by design). `setRogersModifiedBarrowman` is now used. Tests and scripts use some of the rest.
**Fix:** drop the `addX` builders and `newRocket`; mark the rest test-only in the README.

### E38 | LOW | `LongUUID.fromString` does not reproduce the JDK | REPORTED (code; earlier probe) | Was E42

`src/shims/java/info/openrocket/core/util/LongUUID.java:35-49` has no field masks or length check, so `"0-10000-0-0-0"` and over-long fields parse differently from `java.util.UUID.fromString`. Dead code: nothing calls `FlightConfigurationId(String)`. The shim header (`:3`, "methods must keep the JDK algorithms") over-claims; `equals`, `hashCode`, `compareTo` and `toString` match the JDK.
**Fix:** port the JDK masks and length check, or delete `fromString` and narrow the header.

## 🟢 Documentation drift and dead weight

### E39 | LOW | Unexplained comment and placement hunks in two physics patches | VERIFIED (diff) | Was E43

- Ours `MassCalculation.java:397-400` / upstream `386-390`: comment reworded, no marker, no LEDGER mention.
- Ours `FinSetCalc.java:261` and `:284-286` (comment text) / upstream `158-164`; `calculateNacaApplicabilityWeight` moved with its Javadoc paragraph dropped (upstream `553-582`); a deleted blank line at ours `:322` / upstream `213`.

No behavior change, but "every hunk is explained" is false here. **Fix:** restore upstream's text and placement, keep only the RASAero hunks, re-bless.

### E40 | LOW | The stubby-nose floor has no LEDGER section | VERIFIED (grep) | Was E44

`SymmetricComponentCalc.java` carries five `PATCH (stubby-nose floor)` markers (ours `:635-683` among them); "stubby-nose floor" has 0 hits in `LEDGER.md`, whose row (`:64`) says only "RASAero #1 Phase 1". The default-path guard is called "the exact negation" (ours `:669`), which fails only under NaN.
**Fix:** a LEDGER section, the row updated, the comment reworded.

### E41 | LOW | 19 of the 23 modified OpenRocket files carry no file-level modification notice | VERIFIED (grep) | New

`BarrowmanDragCalculator`, `BarrowmanStabilityCalculator`, `FinSetCalc` and `SymmetricComponentCalc` open with "MODIFIED for AstraRocket, 2026 ... See engine-java/ATTRIBUTION.md". The other 19 patched files (including the behavior-changing `MassCalculation`, `RingComponent`, `MonitorableSet` and the three expression classes) carry only inline `PATCH(...)` comments, and their dates live only in the LEDGER. GPL-3.0 section 5(a) asks modified files to carry prominent notices that they were modified, with a relevant date; the four headers show the repo's own convention for that.
**Fix:** the same one-paragraph header on every patch file, then one re-bless.

### E42 | LOW | The engine audit prompt describes counts, a CI job and a build variant that do not exist | VERIFIED | Was E45

`docs/AUDIT_PROMPT_ENGINE.md`: `:18` 273 files and 254 verbatim (302 and 279); `:19, :68, :114` 19, 18 and 22 patch files (23); `:111` 36 `PATCH(` markers (48, plus 47 `PATCH (`); `:20, :121-123` 5 `src/api` files, about 3.9k lines (8 files, 4,023 lines, now with `Expressions`, `ComponentFields`, `RailSpeedProbe`); `:21` 11 shim files (13); `:22` the stub at 187 lines (121); `:49` "a green parity job" and `:223-224` "the parity job has a rebuild-and-diff step" (no parity job; the local equivalent is `audit.mjs`'s `committed` step); `:226-228` a `-Pparity` variant (none; `ParityMain` compiles into every build, `build.gradle:57-63`); `:241` 362 golden lines (407); `:150` `web/src/tree/schema.ts` (does not exist).

### E43 | LOW | README, developer guide and build comments describe a variant and counts that are gone | VERIFIED | Was E46 (narrowed)

- `engine-java/README.md:39`: "280 are byte-for-byte upstream; 22 carry overrides" (279 and 23 since `MonitorableSet`); `:188`: the golden "checks every value", silent on the 3e-3 flight band (E6).
- `docs/DEVELOPER.md:356, :370`: a `-Pparity` variant and "the shipped engine carries no test code" (`build.gradle:57-63` says the opposite); `:27` "CI pins 21.0.12" (no CI job builds the engine).
- `engine-java/build.gradle:62` (about 2%) against `README.md:182` (roughly 3%); `gradle-wrapper.properties:8` ("the parity job").
- Ours `SimulationOptions.java:813-815`: "the CSV LookupTable calculators are omitted because TeaVM lacks java.nio.file"; the facade flies them now (LEDGER 2026-11-18).

### E44 | LOW | `docs/rasaero/` is a stale snapshot the prompt still calls the reviewable diffs | VERIFIED (diff) | New

`docs/rasaero/README.md:11-15` describes "7 files, ~705 added lines" against stock 24.12, proven by "362 golden values", and wires the flags through `BarrowmanCalculator.setSupersonicAero` (`:41-49`); today the RASAero hunks live in 5 patches plus two shims, and `docs/rasaero/diffs/` still holds `BarrowmanCalculator`, `FlightConditions`, `AxialStage` and `AbstractSimulationStepper` diffs for files that are no longer patched. The current FinSetCalc patch adds 563 lines against upstream; the snapshot's diff adds 336. Every diff header carries an absolute local scratch path from another machine.
**Fix:** regenerate the diffs from `patches/` against the pin (relative paths), or mark the directory historical and point the prompt and `LEDGER.md:65` at `diff -u` against `.openrocket-src`.

### E45 | LOW | The committed scorecards record the gate hash from before the hash was widened | VERIFIED (recomputed) | New

`validation/scorecard-classic.md` and `scorecard-supersonic.md` both end "Gated set: sha256 1189f0ff..."; `floors.json:8` and a recomputation give `911e0d8f5ab2...` (re-recorded 2026-11-14, `LEDGER.md:1484`). The scores they show (13/135, 61/135) match the floors.
**Fix:** regenerate both scorecards.

### E46 | LOW | `UPSTREAM`'s header and `SHIMS.txt`'s header omit what they describe | VERIFIED | Was E47

`engine-java/extract/UPSTREAM:10-16` lists four readers; `reference/provision.mjs`, `reference/build.gradle`, `web/scripts/lib/openrocketJava.mjs`, `web/scripts/build-openrocket.mjs`, `web/tests/services/app/appInfo.test.ts` and `web/tests/services/storage/exampleLibrary.test.ts` also read it, and `audit.mjs` is named only in prose. `SHIMS.txt:12-13` (written by `extract.mjs:420-421`) lists the non-shadowing shims as LongUUID, Geo2D, the RASAero calculators and the Guice stand-in, leaving out `BranchSeries`, `ExpressionCache` and `ShimRocketDescriptor`.

### E47 | LOW | Small dead weight in shims and patches | VERIFIED (grep, diff) | Was E48

- `Databases.java:37-40`: the `Balsa`, `Plywood (birch)`, `Fiberglass` and `Polystyrene` cases are unreachable, and `densityFor` ignores the material type. Four hand-copied numbers with no consumer and no check (E9).
- Ours `FlightConfigurationId.java:58` fixes upstream's typo "builds he id" (upstream `:52`); a comment-only hunk outside the LEDGER, like E39.

---

## Checked and sound

- **Upstream tree.** At the pinned ref by three independent checks (top of report). No patch is a leftover; no unpatched file differs from upstream.
- **Extraction counters.** Every `--check` counter adds to `problems` and fails the check (`extract.mjs:550-553`): missing, drift, stale, unpatched, unblessed, leftover, missing `DIVERGENCE.txt`, shim moved, missing `SHIMS.txt`, material drift, hidden class, fingerprint drift, unexplained fingerprint. Orphan patches, raw duplicates and unparseable baseline lines die. `--bless` refuses a leftover (`:294-297`). No single bad manifest entry turns it green: a dropped, duplicated or path-variant entry moves `@manifest`; a missing upstream file is `missing`; a file in `src/java` outside the manifest is `stale`.
- **CI ref.** The `engine` job (`gates.yml:259-275`) carries no ref; `extract:check` reads it only from `extract/UPSTREAM` (`extract.mjs:43-62`) and provisions that commit, and `@upstream` then checks the content.
- **Build settings.** JS and WASM-GC both use optimization NONE and fast global analysis, strict off, UTF-8 forced, no FP-relevant flags (`build.gradle:103-136`). No `-Pparity` variant exists; parity runs the vendored artifacts, so the compared variant is the shipped one. Gradle wrapper jar and distribution are pinned and checked on every launch.
- **Parity harness.** A target with no `TARGET_COMPLETE` sentinel (crash, hang, truncation, empty output) fails (`parity.mjs:78-91`); empty JVM output fails (`:97-101`); an `EXCEPTION:` line fails before any golden write (`:169-175`); a missing golden, header or sha mismatch fails (`:238-264`). `stdout-sync` can only truncate, never pass falsely. Golden coverage spans ISA, quaternions, components, mass (including off-axis and pods), aero CP and forces, roll, fins of every kind, staging, clusters, parachutes and dual deploy, the lookup tables (4 lines), custom expressions (35 lines), `MonitorableSet` order, the collator and UUIDs.
- **Validation.** 135 gated points, gate hash recomputed and matching `floors.json`; the CI job runs both models; `score.mjs` checks each fixture's `_expect` length, reference diameter and aero pins at Mach 0.5 and 2.0 in both models.
- **Handle lifecycle.** The counter never wraps (`OpenRocketEngine.java:89-97`) and `reset` does not rewind it (`:163-166`); `get(handle, kind)` checks the type (`:149-157`); a stale handle gives "Unknown handle".
- **`JsonLite`.** Depth 64 enforced before recursion (`:115-120`); duplicate keys, leading zeros, `+`, `.3` and non-finite numbers refused; escaped surrogates paired; unterminated input throws; `dbl/bool/str/objList/strList` refuse wrong types.
- **Size caps.** Kernel and app share the algorithm and constants (1,000 parts, 20,000 instances, run 16), and now agree on pod sets (E31 old).
- **Automatic radii.** A flipped nose cone's `setFlipped` runs before `setBaseRadiusAutomatic` (`ComponentFactory.java:222, :236-238`); a transition end with no radius is automatic (`:257-268`), matching `autoRadius.ts`.
- **`getComponentGeometry`** (`OpenRocketEngine.java:~814-890`) reads each field from the kernel getter it names (`getForeRadius`, `getAftRadius`, `getRadius(x)`, `getInnerRadius(x)`, `getOuterRadius`, `getInnerRadius`, `getMaxTabHeight`).
- **Custom expressions in the facade.** Symbols are letters and `_` only, built-in and function names are refused, braces are refused, and the series key is `$` plus the symbol, so expression output cannot collide with or inject into the facade's own JSON keys.
- **Shims.** All five shadowed upstream classes are unchanged since review (`SHIMS.txt` hashes match). `ApplicationPreferences` returns upstream's defaults for the getters the extracted code calls; `Simulation` carries only the stepper and time step, and the extracted code reads nothing else from it (`BasicEventSimulationEngine.java:71`, `RangeExpression.java:115`); `Injector` has one consumer whose output reaches only `toString`; `OpenRocketDocument` holds the expressions and nothing the physics reads; on the JVM the real `Collator` wins, so parity's JVM leg is a true reference. `ExpressionCache` and `BranchSeries` are package-private originals in an upstream package and shadow nothing.
- **License and attribution.** `ATTRIBUTION.md` states the GPL-3.0 derivation and the separate authorship of the RASAero extensions; the only header gap found is E41.

## Defects a web-app user would see

These belong in the web audit as well: E27 (a `.ork` lookup table with a `NaN` cell flies a NaN flight with no message), E28 (an `.ork` with large unknown elements does not open), E1 (constant gravity differs from desktop by 3.5e-5 relative), E25 (a crafted list of custom expressions is checked on the main thread with no kernel cap; not measured).

## Recommended order of attack

1. **Patch diffs first: done, and they set no new priorities.** Nothing unexplained changes physics; the four new patches match their LEDGER entries. Fold the cosmetic patch items (E39, E40, E41, E3, E47's comment hunk) into one re-bless later (step 8).
2. **Close the LEDGER-quote hole (E5, then E48 to E50, E53 to E56).** It is what every later bless leans on. E53 first: until code spans are respected, no entry appended to today's LEDGER can pass. Then the remaining hiding places (E54), which a CommonMark parser would close together with E55.
3. **Make the golden exact on the recording platform (E6, then E51, E52, E57, E58):** refuse v1 and a missing `#jvm|` line, then fix the rewrite report and line count (E10, E12) and either wire up or delete `golden-guard.mjs` (E11).
4. **Guard the new inputs at the boundary (E27, E26, E25):** finite lookup cells, a `timeStep` floor, a kernel cap on expressions.
5. **Hash shim contents (E9)** and widen the hidden-class regex (E8), so the two remaining ways to change kernel behavior without a bless are gone.
6. **Harden the validation inputs (E13, E14, E20)** and score WASM too (E19).
7. **Derive the export guard from `@JSExport` (E15)**, and add timeouts (E18).
8. **One patch bless (E39, E40, E41, E3, E47),** with a LEDGER entry; record E1 as a decision or change it; regenerate the scorecards (E45).
9. **Boundary LOWs (E28 to E38)** in one pass over `ComponentFactory`, `JsonLite` and the facade; drop dead exports (E37).
10. **Documentation (E42, E43, E44, E46),** starting with `docs/AUDIT_PROMPT_ENGINE.md` so the next audit is briefed on the counts and CI that exist.
11. **Defer:** E2, E4 (upstream patch), E7 (documented trade-off), E16, E17, E21 to E24.
