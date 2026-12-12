// The differences `check:fields` expects between what the app flies and what desktop reads back, each with its reason.

/** `MassObject()`'s radius (MassObject.java), which a RockSim mass object keeps: `MassObjectHandler` never reads `Dia`. */
const MASS_OBJECT_RADIUS = 0.0125;

const near = (a, b, rel = 1e-9) =>
  typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-12 + rel * Math.max(Math.abs(a), Math.abs(b));
// As `TOLERANCE.rkt`: a `.rkt` carries grams and millimeters to a few places.
const nearWritten = (a, b) => near(a, b, 1e-3);

/**
 * What `RockSimHandler.applyStageOverrides` sets on stage `index` from the figures the writer was given: its mass, and
 * its CG from the stacked CGs, relative to the stage's front at `stageX`. Null where desktop sets none.
 */
function rktStageOverride(figures, index, stageX) {
  let stackMass = 0;
  let stackMoment = 0;
  let cgKnown = true;
  for (let i = 0; i <= index && i < figures.length; i++) {
    const { mass, stackCg } = figures[i];
    if (!(mass > 0)) {
      cgKnown = false;
      continue;
    }
    cgKnown &&= stackCg > 0;
    if (i === index) {
      return { mass, cgX: cgKnown ? (stackCg * (stackMass + mass) - stackMoment) / mass - stageX : null };
    }
    stackMass += mass;
    stackMoment = stackCg * stackMass;
  }
  return null;
}

/** Desktop's stage override is the one the writer's figures give. `ctx.stage` is `{ index, figures }` from the samples' JSON. */
function stageAsWritten(df, ctx, what) {
  const expected = ctx.stage ? rktStageOverride(ctx.stage.figures, ctx.stage.index, df.positionX) : null;
  if (!expected) return false;
  return what === 'mass' ? nearWritten(df.overrideMass, expected.mass) : nearWritten(df.overrideCGX, expected.cgX);
}

/** A coaxial parent's bore (`Coaxial.getInnerRadius`), or null for a parent that is not one. */
function boreOf(parent) {
  if (!parent) return null;
  const f = parent.fields;
  if (parent.type === 'bodytube') return f.filled === true ? 0 : Math.max(f.outerRadius - f.thickness, 0);
  if (parent.type === 'launchlug') return f.outerRadius - f.thickness;
  return typeof f.innerRadius === 'number' ? f.innerRadius : null;
}

/** The packed size `ParachuteHandler` gives a RockSim canopy, from the parent it sits in. */
function rktPackedChute(parent, chute) {
  if (parent?.type === 'bodytube') return parent.fields.outerRadius * 0.9;
  if (parent?.type === 'innertube') return parent.fields.innerRadius * 0.9;
  return chute.diameter * 0.025;
}

/** The radius `MassObjectHandler` gives a RockSim shock cord: the bore of a coaxial parent, else `MassObject()`'s. */
const rktCordRadius = (parent) => boreOf(parent) ?? MASS_OBJECT_RADIUS;

const tapered = (parent) =>
  parent?.type === 'nosecone' ||
  (parent?.type === 'transition' && !near(parent.fields.foreRadius, parent.fields.aftRadius));

/** Half of each `<Dia>` (millimeters) a RockSim file states for a `<MassObject>` named `name`, in meters. */
function rktMassObjectRadii(xml, name) {
  const out = [];
  for (const block of xml.match(/<MassObject>[\s\S]*?<\/MassObject>/g) ?? []) {
    if (block.match(/<Name>([^<]*)<\/Name>/)?.[1]?.trim() !== name) continue;
    const dia = Number(block.match(/<Dia>([^<]*)<\/Dia>/)?.[1]);
    if (Number.isFinite(dia)) out.push(dia / 2000);
  }
  return out;
}

const fromSource = (file) => typeof file === 'string' && file.startsWith('source/');

/**
 * `when(app, desktop, appFields, desktopFields, ctx)` must confirm this is the difference the entry names. `ctx` holds
 * `file` (as `files` names it), `part` (its name), `parent` (`{ type, fields }`, desktop's fields of the part it sits
 * in), `stage` (a stage's `{ index, figures }` the writer was given) and `xml` (a `.rkt` file's text).
 */
export const KNOWN = [
  {
    rule: 'rkt:*.instanceCount',
    why: "RockSim has no repeat count (desktop's own export drops it too), so the writer names the part in its skipped list",
    when: (a, d) => a > 1 && d === 1,
  },
  {
    rule: 'rkt:launchlug.instanceSeparation',
    why: 'RockSim has no spacing element (LaunchLugDTO writes none), so LaunchLugHandler keeps the constructor spacing',
    when: (a, d) => d === 0.06,
  },
  {
    rule: 'rkt:*.massOverridden',
    why: 'RockSim has no airfoil section, so an airfoil fin set goes out as its kernel mass and CG (CalcMass, CalcCG)',
    when: (a, d, af) => af.crossSection === 'airfoil' && d === true,
  },
  {
    rule: 'rkt:*.cgOverridden',
    why: 'an airfoil fin set goes out as its kernel mass and CG',
    when: (a, d, af) => af.crossSection === 'airfoil' && d === true,
  },
  {
    rule: 'rkt:*.cgOverridden',
    why: "RockSim overrides mass and CG together, so a mass-only override goes out with the part's own CG, as desktop's own export writes it",
    when: (a, d, af) => af.massOverridden === true && !af.cgOverridden && d === true,
  },
  {
    rule: 'rkt:masscomponent.massOverridden',
    why: "RockSim overrides mass and CG together, so a CG-only override goes out with the part's own mass, as desktop's own export writes it",
    when: (a, d, af) => af.cgOverridden === true && !af.massOverridden && d === true,
  },
  {
    rule: 'rkt:masscomponent.overrideCGX',
    why: "MassObjectHandler puts a mass object's CG at its front: a RockSim mass object is a point",
    when: (a, d) => d === 0,
  },
  {
    rule: 'rkt:*.finish',
    why: "RockSim's finish codes have no rough; it goes out as the nearest, unfinished",
    when: (a, d) => a === 'rough' && d === 'unfinished',
  },
  ...['massOverridden', 'overrideMass', 'overrideSubcomponentsMass'].map((key) => ({
    rule: `rkt:stage.${key}`,
    why: "RockSim's stage overrides are all or nothing (`RockSimSaver.setStageOverrides`), so one override states every stage's weighed mass",
    when: (a, d, af, df, ctx) =>
      af.massOverridden !== true && df.massOverridden === true && stageAsWritten(df, ctx, 'mass'),
  })),
  ...['cgOverridden', 'overrideCGX', 'overrideSubcomponentsCG'].map((key) => ({
    rule: `rkt:stage.${key}`,
    why: "RockSim's stage overrides are all or nothing (`RockSimSaver.setStageOverrides`), so one override states every stack's weighed CG",
    when: (a, d, af, df, ctx) => af.cgOverridden !== true && df.cgOverridden === true && stageAsWritten(df, ctx, 'cg'),
  })),
  ...['nosecone.shoulderCapped', 'transition.foreShoulderCapped', 'transition.aftShoulderCapped'].map((key) => ({
    rule: `rkt:${key}`,
    why: 'RockSim has no capped shoulder; `Transition.setForeShoulderLength` and its aft twin cap a shoulder as they give it a length',
    when: (a, d) => a === false && d === true,
  })),
  {
    rule: 'rkt:launchlug.thickness',
    why: 'no element sets a lug wall; LaunchLugHandler keeps the 1 mm default',
    when: (a, d) => d === 0.001,
  },
  {
    rule: 'rkt:*.ignitionEvent',
    why: "RockSim has no mount ignition, and desktop's RockSim importer reads none, so the mount keeps the automatic default",
    when: (a, d) => d === 'automatic',
  },
  {
    rule: 'rkt:*.ignitionDelay',
    why: "RockSim has no mount ignition, and desktop's RockSim importer reads none, so the mount keeps no delay",
    when: (a, d) => d === 0,
  },
  {
    rule: 'rkt:masscomponent.massComponentType',
    why: 'RockSim has no mass component type',
    when: (a, d) => d === 'masscomponent',
  },
  {
    rule: 'rkt:masscomponent.radius',
    why: 'the writer states the diameter in Dia, which MassObjectHandler does not read (docs/CODE_QUALITY.md, "A RockSim mass object keeps its diameter")',
    when: (a, d, af, df, ctx) => !fromSource(ctx.file) && d === MASS_OBJECT_RADIUS,
  },
  {
    rule: 'rkt:masscomponent.radius',
    files: ['source/rocksim.rkt'],
    why: 'the app reads Dia on purpose; MassObjectHandler does not (docs/CODE_QUALITY.md, "A RockSim mass object keeps its diameter")',
    when: (a, d, af, df, ctx) =>
      d === MASS_OBJECT_RADIUS && rktMassObjectRadii(ctx.xml ?? '', ctx.part).some((r) => nearWritten(a, r)),
  },
  {
    rule: 'rkt:*.cdOverridden',
    why: 'RockSim has no drag coefficient override, so the writer names the part in its skipped list',
    when: (a, d) => a === true && d === false,
  },
  {
    rule: 'rkt:*.overrideCD',
    why: "RockSim has no drag coefficient override; desktop reports the part's own computed drag",
    when: (a, d, af, df) => af.cdOverridden === true && df.cdOverridden !== true,
  },
  {
    rule: 'rkt:*.deployDelay',
    why: "deployment is only in RockSim's simulation events, which desktop does not import",
    when: (a, d) => d === 0,
  },
  {
    rule: 'rkt:stage.separationDelay',
    why: "separation is only in RockSim's simulation results, which desktop does not import",
    when: (a, d) => d === 0,
  },
  {
    rule: 'rkt:transition.clipped',
    why: "RockSim has no clip flag; TransitionHandler keeps Transition()'s clipped shape",
    when: (a, d) => d === true,
  },
  {
    rule: 'rkt:*.filletRadius',
    why: 'RockSim has no fin fillet',
    when: (a, d) => d === 0,
  },
  {
    rule: 'rkt:freeformfinset.planformArea',
    why: 'a freeform outline on a tapered parent: FreeformFinSet.setPoints snaps the outline desktop reads from the point list to the root it computes, which moves the area by under 2 %',
    when: (a, d, af, df, ctx) => tapered(ctx.parent) && Math.abs(a - d) < 0.02 * Math.max(a, d),
  },
  {
    rule: 'rkt:*.outerRadiusAuto',
    why: 'RockSim carries the diameter, not the automatic setting; desktop reads a fixed one',
    when: (a, d) => a === true && d === false,
  },
  {
    rule: 'rkt:*.innerRadiusAuto',
    why: 'RockSim carries the diameter, not the automatic setting; desktop reads a fixed one',
    when: (a, d) => a === true && d === false,
  },
  {
    rule: 'rkt:*.radiusAuto',
    why: 'RockSim carries the packed diameter, not the automatic setting; desktop reads a fixed one',
    when: (a, d) => a === true && d === false,
  },
  {
    rule: 'rkt:*.cdAuto',
    why: 'RockSim carries the drag coefficient, not the automatic setting; desktop reads a fixed one',
    when: (a, d) => a === true && d === false,
  },
  { rule: 'rkt:*.comment', why: 'RockSim has no component comment', when: (a, d) => d === '' },
  {
    rule: 'rkt:*.filletDensity',
    why: "RockSim has no fin fillet, so desktop's fin set keeps the constructor's fillet material",
    when: (a, d) => d === 680,
  },
  {
    rule: 'rkt:*.filletMaterialName',
    why: "RockSim has no fin fillet, so desktop's fin set keeps the constructor's fillet material",
    when: (a, d) => d === 'Cardboard',
  },
  {
    rule: 'rkt:*.deployEvent',
    why: "deployment is only in RockSim's simulation events, which desktop does not import",
    when: (a, d) => d === 'ejection',
  },
  {
    rule: 'rkt:*.deployAltitude',
    why: "deployment is only in RockSim's simulation events, which desktop does not import",
    when: (a, d) => d === 200,
  },
  {
    rule: 'rkt:stage.separationEvent',
    why: "separation is only in RockSim's simulation results, which desktop does not import",
    when: (a, d) => d === 'ejection',
  },
  {
    rule: 'rkt:streamer.length',
    why: 'StreamerHandler reads no packed size; desktop keeps its default',
    when: (a, d) => d === 0.025,
  },
  {
    rule: 'rkt:streamer.radius',
    why: 'StreamerHandler reads no packed size; desktop keeps its default',
    when: (a, d) => d === 0.0125,
  },
  {
    rule: 'ork:config',
    files: ['source/rocksim.rkt'],
    why: "desktop's RockSim import creates no flight configuration; the app mints one so the mounts have an id to key by",
  },
  {
    rule: 'ork:sims',
    files: ['source/rocksim.rkt'],
    why: "desktop's RockSim import creates no simulation; the app adds its default one",
  },
  {
    rule: 'ork:shockcord.materialName',
    why: "a RockSim cord's line has no name (MassObjectHandler), and desktop refuses a .ork material without one, so the writer names it custom",
    when: (a, d) => a === '' && d === 'custom',
  },
  {
    rule: 'rkt:nosecone.shoulderThickness',
    why: 'NoseConeHandler takes the wall, or the shoulder radius when solid',
    when: (a, d, af, df) => d === df.thickness || d === df.shoulderRadius,
  },
  {
    rule: 'rkt:transition.foreShoulderThickness',
    why: 'TransitionHandler takes the wall, or the shoulder radius when solid',
    when: (a, d, af, df) => Math.abs(d - df.thickness) < 1e-9 || d === df.foreShoulderRadius,
  },
  {
    rule: 'rkt:transition.aftShoulderThickness',
    why: 'TransitionHandler takes the wall, or the shoulder radius when solid',
    when: (a, d, af, df) => Math.abs(d - df.thickness) < 1e-9 || d === df.aftShoulderRadius,
  },
  ...['length', 'radius'].map((key) => ({
    rule: `rkt:parachute.${key}`,
    why: 'ParachuteHandler sizes the pack from the airframe it sits in',
    when: (a, d, af, df, ctx) => near(d, rktPackedChute(ctx.parent, df)),
  })),
  {
    rule: 'rkt:shockcord.length',
    why: 'MassObjectHandler packs a cord at its length / 100',
    when: (a, d, af, df) => Math.abs(d - df.cordLength / 100) < 1e-9,
  },
  {
    rule: 'rkt:shockcord.radius',
    why: "MassObjectHandler sets a cord's radius to a coaxial parent's bore, and keeps MassObject()'s in any other",
    when: (a, d, af, df, ctx) => near(d, rktCordRadius(ctx.parent)),
  },
];

/** The first entry that names `miss`, or undefined: a new difference. */
export function knownEntry(miss, known = KNOWN) {
  return known.find(
    (e) =>
      (e.rule === miss.rule || e.rule === miss.anyType) &&
      (!e.files || e.files.includes(miss.file)) &&
      (!e.when || e.when(miss.app, miss.desktop, miss.appFields ?? {}, miss.desktopFields ?? {}, miss.context ?? {})),
  );
}
