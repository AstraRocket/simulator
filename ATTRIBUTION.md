# Attribution

AstraRocket is **GPL-3.0**. Its engine derives from the **OpenRocket** core
(https://openrocket.info, https://github.com/openrocket/openrocket); the engine's own credits and
license lineage are in engine-java's
[`ATTRIBUTION.md`](https://github.com/AstraRocket/engine-java/blob/dev/ATTRIBUTION.md), and the
OpenRocket commit it is built from is named in its `extract/UPSTREAM`. This file credits the work
carried in this repository.

## Example rockets: OpenRocket

`web/public/examples/` holds the sixteen example `.ork` designs OpenRocket ships and opens
from *File → Open Example*. They are **OpenRocket's own work, GPL-3.0**, taken from
`core/src/main/resources/datafiles/examples/` at the commit engine-java's `extract/UPSTREAM` pins,
by `web/scripts/sync-examples.mjs`.

**Modified:** each file's stored `<flightdata>` is stripped. Nothing else is changed.

## Shape descriptions: OpenRocket

`web/src/i18n/locales/*.json` carries a `shapeDesc` block: the paragraph the property panel
shows under the shape picker, explaining what an ogive, power series or clipped ellipsoid
transition actually is. Those strings are **OpenRocket's own work, GPL-3.0**, taken from
`core/src/main/resources/l10n/messages*.properties` at the commit engine-java's `extract/UPSTREAM`
pins (`Shape.<name>.desc1` for a nose cone, `desc2` for a transition), including the translations
for every language this app ships.

**Modified:** HTML entities are resolved to characters, whitespace is collapsed, and one
misspelling in the English parabolic-series string is corrected. The `<b>`, `<i>` and `<sup>`
markup is kept and rendered by `web/src/components/design/ShapeDescription.tsx`.

## Fairing component and published nozzle exits: mmrocket-sim

The **`fairing` component** and its `<fairing>` `.ork` extension element, and the **published
nozzle exit diameters** (`web/src/services/motors/nozzleExits.generated.json`, from their
`nozzles.json`, which they built from AeroTech's and Loki Research's published drawings and
instruction sheets), are the **original work of the mmrocket-sim project**
(<https://github.com/mtnmanak/mmrocket-sim>, by Mountain Man Rockets). They are themselves
derivative of OpenRocket and are incorporated here **under GPL-3.0**, the same license AstraRocket
ships under. The engine's RASAero-style aerodynamics extensions from the same project are
credited in engine-java's `ATTRIBUTION.md`; `docs/rasaero/` holds dated physics notes on them.

engine-java's `extract/MMROCKET-SIM` records the commit these were last reviewed against.

## RASAero II design export: mmrocket-sim

The `.CDX1` design exporter in `web/` was **ported from the mmrocket-sim project's
`services/rasaeroFile.ts`** (<https://github.com/mtnmanak/mmrocket-sim>, by Mountain Man Rockets),
and is incorporated here **under GPL-3.0** like the rest of their work. It is the app-side
writer only: no engine code and no aerodynamics, just the file format.

**Modified:** the single module was split into an orchestrator, `web/src/services/files/rasaeroExport.ts`,
and the per-block writers under `web/src/services/files/rasaero/` (sustainer, booster, recovery, launch
site, engines, simulation, surface, units). The output was checked against real RASAero II on
2026-08-25.

engine-java's `extract/MMROCKET-SIM` records the commit this was last reviewed against.

## Two corrected elastic cord densities: mmrocket-sim

`web/scripts/data/materials.app.json` carries two line materials that are not upstream OpenRocket's:
`Elastic cord, corrected (flat 19 mm, 3/4 in)` at 0.0123 kg/m and
`Elastic cord, corrected (flat 25 mm, 1 in)` at 0.016 kg/m.

Upstream's own figures for those two widths are 0.0012 and 0.0016, which are lighter than its
0.0043 for a 6 mm cord: a dropped digit rather than a measurement. mmrocket-sim spotted it and
published the corrected values; both were adopted here, verified against interpolation of
upstream's adjacent 6 mm and 12 mm entries. The wrong upstream entries are kept as well, so a
design that names one still reads back the density it was saved with.

engine-java's `extract/MMROCKET-SIM` records the commit these were last reviewed against.

## Corrected recovery part densities: mmrocket-sim

`web/scripts/lib/presetCorrections.mjs` corrects nine catalog parts whose source density is off
by a factor of a thousand: three FlisKits paper streamers (STC-2-36, STD-440, STD-660), whose
`Paper` in OpenRocket's `fliskits-legacy.orc` is 90 kg/m², a g/m² paper weight, now 0.09; and six
Giant Leap TAC parachutes, whose `Rip stop nylon` in openrocket-database's `giantleaprocketry.orc`
is labeled g/m² for a kg/m² value, now 0.06685 kg/m². Desktop OpenRocket flies the uncorrected
values. mmrocket-sim found both (their v0.208) and published the corrections; the ranges of the
design warning that screens recovery densities (`web/src/services/design/recoveryDensity.ts`) are
theirs too.

engine-java's `extract/MMROCKET-SIM` records the commit these were last reviewed against.

## Fonts: Noto

Every font the app, its Help pages and the browser compatibility page show or write is Noto,
under the **SIL Open Font License 1.1**, whose text and copyright lines are in
`web/public/fonts/OFL.txt`.

On screen, Noto Sans and Noto Sans JP come unchanged from the npm packages
`@fontsource-variable/noto-sans` and `@fontsource-variable/noto-sans-jp`. Two files are ours, in
`web/src/assets/fonts/`:

- `NotoIcons.woff2`: the symbols and emoji, merged from Noto Sans, Noto Sans Math
  (https://github.com/notofonts/math), Noto Sans Symbols and Noto Sans Symbols 2
  (https://github.com/notofonts/symbols), and Noto Emoji (https://github.com/googlefonts/noto-emoji).
  Subset and merged with fontTools, scaled to one em size, renamed "Noto Icons", and given the
  line height of Noto Sans.
- `NotoSansMono.woff2`: Noto Sans Mono (https://github.com/notofonts/latin-greek-cyrillic) at
  normal width, subset with fontTools to Latin, Greek and Cyrillic. It keeps the slashed zero.

`web/public/fonts/` holds the fonts of the PDF report, fetched when one is saved:

- `NotoSans-Regular.ttf`, `NotoSans-Bold.ttf`: Noto Sans (The Noto Project Authors,
  https://github.com/notofonts/latin-greek-cyrillic), with the arrows and mathematical
  operators of Noto Sans Math (https://github.com/notofonts/math) merged in.
- `NotoSansJP-Regular.ttf`, `NotoSansJP-Bold.ttf`: Noto Sans JP (Adobe, with Reserved Font
  Name "Source"; https://github.com/notofonts/noto-cjk), from the Google Fonts variable font
  instanced at weights 400 and 700, with the Noto Sans glyphs above merged in.

**Modified:** subset with fontTools. Noto Sans keeps Latin (through Latin Extended-B and
Latin Extended Additional), IPA, combining marks, Greek, Cyrillic, general punctuation,
super- and subscripts, currency, letterlike symbols and number forms. Noto Sans JP keeps
JIS X 0208 rows 1 to 47 (symbols, kana, Greek, Cyrillic and the level 1 kanji), CJK
punctuation, kana, halfwidth and fullwidth forms, and every CJK character of the app's locale
files. Layout tables and hinting are dropped. No outline is changed.
