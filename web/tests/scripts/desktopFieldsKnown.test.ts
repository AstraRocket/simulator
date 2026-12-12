import { describe, it, expect } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { KNOWN, knownEntry } from '../../scripts/lib/desktopFieldsKnown.mjs';

type Fields = Record<string, unknown>;
type Miss = {
  rule: string;
  anyType: string;
  file: string;
  app: unknown;
  desktop: unknown;
  appFields: Fields;
  desktopFields: Fields;
  context: Record<string, unknown>;
};
const entry = knownEntry as (m: Miss) => { rule: string; why: string } | undefined;

/** A difference as `check-desktop-fields.mjs` records it for `type.key` in an app-saved `.rkt`. */
function miss(type: string, key: string, a: unknown, df: Fields, over: Partial<Miss> = {}): Miss {
  return {
    rule: `rkt:${type}.${key}`,
    anyType: `rkt:*.${key}`,
    file: 'every-part.rkt',
    app: a,
    desktop: df[key],
    appFields: {},
    desktopFields: df,
    context: {},
    ...over,
  };
}

// The stage figures the samples test recorded for every-part.rkt, and what desktop read back from that file.
const FIGURES = [
  { mass: 0.8181036053199306, stackCg: 0.6340885110266177 },
  { mass: 0.3, stackCg: 0.7872706006622261 },
];
const SUSTAINER = {
  positionX: 0,
  massOverridden: true,
  overrideMass: 0.818103605,
  cgOverridden: true,
  overrideCGX: 0.634088511,
};
const BOOSTER = {
  positionX: 1.085,
  massOverridden: true,
  overrideMass: 0.3,
  cgOverridden: true,
  overrideCGX: 0.12000000116811482,
};
const stage = (index: number) => ({ stage: { index, figures: FIGURES } });

describe('the stage override entries', () => {
  it('accept the figures the writer was given, as desktop reads them back', () => {
    for (const key of ['massOverridden', 'overrideMass', 'overrideSubcomponentsMass']) {
      expect(entry(miss('stage', key, 0, SUSTAINER, { context: stage(0) })), key).toBeDefined();
    }
    for (const key of ['cgOverridden', 'overrideCGX', 'overrideSubcomponentsCG']) {
      expect(entry(miss('stage', key, 0, SUSTAINER, { context: stage(0) })), key).toBeDefined();
      // A booster's CG comes from the stacked CGs, relative to its own front.
      expect(entry(miss('stage', key, 0, BOOSTER, { context: stage(1) })), key).toBeDefined();
    }
  });

  it('refuse a stage mass or CG the figures do not give', () => {
    const heavier = { ...SUSTAINER, overrideMass: 0.9 };
    expect(entry(miss('stage', 'overrideMass', 0, heavier, { context: stage(0) }))).toBeUndefined();
    expect(entry(miss('stage', 'massOverridden', false, heavier, { context: stage(0) }))).toBeUndefined();
    const moved = { ...BOOSTER, overrideCGX: 0.13 };
    expect(entry(miss('stage', 'overrideCGX', 0, moved, { context: stage(1) }))).toBeUndefined();
  });

  it('refuse a stage override in a file whose writer was given no figures', () => {
    expect(entry(miss('stage', 'overrideMass', 0, SUSTAINER))).toBeUndefined();
  });
});

describe('the parachute pack entries', () => {
  // As desktop read back a-simple-model-rocket.rkt: the canopy in a 25 mm body tube.
  const tube = { type: 'bodytube', fields: { outerRadius: 0.0125, thickness: 0.001 } };
  const read = { length: 0.01125, radius: 0.01125, diameter: 0.3 };

  it('accept the pack ParachuteHandler sizes from the parent', () => {
    expect(entry(miss('parachute', 'length', 0.042, read, { context: { parent: tube } }))).toBeDefined();
    expect(entry(miss('parachute', 'radius', 0.009, read, { context: { parent: tube } }))).toBeDefined();
  });

  it('refuse a pack the parent does not give, even with length and radius alike', () => {
    const wider = { type: 'bodytube', fields: { outerRadius: 0.02, thickness: 0.001 } };
    expect(entry(miss('parachute', 'length', 0.042, read, { context: { parent: wider } }))).toBeUndefined();
    expect(entry(miss('parachute', 'radius', 0.009, read, { context: { parent: wider } }))).toBeUndefined();
  });

  it('take the canopy size outside a tube', () => {
    const nose = { type: 'nosecone', fields: {} };
    const free = { length: 0.0075, radius: 0.0075, diameter: 0.3 };
    expect(entry(miss('parachute', 'radius', 0.009, free, { context: { parent: nose } }))).toBeDefined();
  });
});

describe('the shock cord radius entry', () => {
  const tube = { type: 'bodytube', fields: { outerRadius: 0.0125, thickness: 0.001 } };

  it("accepts the parent's bore", () => {
    expect(entry(miss('shockcord', 'radius', 0.006, { radius: 0.0115 }, { context: { parent: tube } }))).toBeDefined();
  });

  it('refuses any other radius', () => {
    expect(
      entry(miss('shockcord', 'radius', 0.006, { radius: 0.0125 }, { context: { parent: tube } })),
    ).toBeUndefined();
  });

  it("keeps MassObject's radius in a parent that is not a tube", () => {
    const nose = { type: 'nosecone', fields: { aftRadius: 0.0125 } };
    expect(entry(miss('shockcord', 'radius', 0.006, { radius: 0.0125 }, { context: { parent: nose } }))).toBeDefined();
    expect(
      entry(miss('shockcord', 'radius', 0.006, { radius: 0.0115 }, { context: { parent: nose } })),
    ).toBeUndefined();
  });
});

describe('the freeform planform entry', () => {
  const read = { planformArea: 0.0027926839 };

  it('accepts the snap on a tapered parent', () => {
    const transition = { type: 'transition', fields: { foreRadius: 0.05, aftRadius: 0.04 } };
    expect(
      entry(miss('freeformfinset', 'planformArea', 0.002746813, read, { context: { parent: transition } })),
    ).toBeDefined();
  });

  it('refuses the same gap on a straight tube', () => {
    const tube = { type: 'bodytube', fields: { outerRadius: 0.05, thickness: 0.002 } };
    expect(
      entry(miss('freeformfinset', 'planformArea', 0.002746813, read, { context: { parent: tube } })),
    ).toBeUndefined();
  });
});

describe('the drag override entry', () => {
  it("accepts desktop's own computed drag for a part RockSim cannot override", () => {
    const m = miss(
      'bodytube',
      'overrideCD',
      0.4,
      { cdOverridden: false, overrideCD: 0.042 },
      { appFields: { cdOverridden: true } },
    );
    expect(entry(m)).toBeDefined();
  });

  it('refuses a wrong value desktop read back as an override (a single stage FixedCd)', () => {
    const m = miss(
      'stage',
      'overrideCD',
      0.4,
      { cdOverridden: true, overrideCD: 0.5 },
      { appFields: { cdOverridden: true } },
    );
    expect(entry(m)).toBeUndefined();
  });
});

describe('the mass component radius entries', () => {
  const read = { radius: 0.0125 };

  it("accept desktop's default where the app saved the file", () => {
    const m = entry(miss('masscomponent', 'radius', 0.048, read));
    expect(m?.why).toMatch(/CODE_QUALITY\.md/);
  });

  it('refuse any radius but the default desktop keeps', () => {
    expect(entry(miss('masscomponent', 'radius', 0.048, { radius: 0.01 }))).toBeUndefined();
  });

  describe('in the RockSim file the app opened', () => {
    const xml =
      '<MassObject><Name>Altimeter</Name><Dia>20</Dia></MassObject><MassObject><Name>Ballast</Name><Dia>8</Dia></MassObject>';
    const opened = (a: number) =>
      miss('masscomponent', 'radius', a, read, {
        file: 'source/rocksim.rkt',
        context: { file: 'source/rocksim.rkt', part: 'Altimeter', xml },
      });

    it('accept the app reading half the stated Dia', () => {
      expect(entry(opened(0.01))?.why).toMatch(/CODE_QUALITY\.md/);
    });

    it('refuse any other reading of it', () => {
      expect(entry(opened(0.02))).toBeUndefined();
      expect(entry(opened(0.004))).toBeUndefined();
    });
  });
});

it('keeps every entry reasoned', () => {
  for (const e of KNOWN as { rule: string; why: string }[]) expect(e.why.length, e.rule).toBeGreaterThan(10);
});
