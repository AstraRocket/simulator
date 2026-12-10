// The differential fuzz's cases (astraFuzz.kernel.test.ts): a seeded design, its motors, and the options every
// contract read flies, drawn at random from what the engine tree accepts (kernel/src/front/factory.rs and the
// OpenRocket facade's ComponentFactory read the same keys). A case is plain data, so a failing one is saved and
// replayed as it was drawn.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  AeroSweepOptions,
  BatchExpression,
  BatchRequest,
  ComponentNode,
  ExpressionReduction,
  IgnitionEvent,
  MotorSpec,
  RocketTree,
  SimulationOptions,
} from '../../../src/engine/types';
import type { DesignSetup } from '../../../src/services/design/buildRocket';
import type { CustomExpression } from '../../../src/services/flight/customExpressions';
import type { CatalogMotor } from '../../../src/services/motors/motorDb';
import { samplesToMotorSpec } from '../../../src/services/motors/motorSpec';
import { CLUSTER_OPTIONS } from '../../../src/tree/cluster';
import { DATA_DIR } from '../../testing/dataDir';

/** The alternative aerodynamic models a case selects, each OpenRocket's flag of the same name. */
export interface Models {
  rogersKbf?: boolean;
  supersonicAero?: boolean;
  stubbyNoseFloor?: boolean;
}

export interface FuzzCase {
  /** `seed:index`, the case's draw. */
  id: string;
  tree: RocketTree;
  setup: DesignSetup;
  models: Models;
  sweep: AeroSweepOptions;
  flight: SimulationOptions;
  batch: BatchRequest;
  /** Checked by checkExpressions only: valid formulas, and some with faults drawn on purpose. */
  checks: CustomExpression[];
}

/** mulberry32: small, fast and reproducible on every platform. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Draw {
  constructor(readonly next: () => number) {}
  num(lo: number, hi: number): number {
    return lo + (hi - lo) * this.next();
  }
  int(lo: number, hi: number): number {
    return Math.floor(this.num(lo, hi + 1));
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)]!;
  }
  /** A value drawn with the weight beside it. */
  weighted<T>(list: readonly (readonly [T, number])[]): T {
    const total = list.reduce((s, [, w]) => s + w, 0);
    let r = this.next() * total;
    for (const [v, w] of list) {
      r -= w;
      if (r < 0) return v;
    }
    return list[list.length - 1]![0];
  }
}

// ---- Motors: the bundled catalog, made into specs as the app makes them (catalogMotorSpec) ----

interface Motor {
  spec: MotorSpec;
  cls: string;
}

let catalog: Motor[] | null = null;

function motors(): Motor[] {
  if (catalog) return catalog;
  const rows = JSON.parse(readFileSync(join(DATA_DIR, 'motors.generated.json'), 'utf8')) as CatalogMotor[];
  const out: Motor[] = [];
  for (const cat of rows) {
    const curve = cat.curves?.[0];
    if (!curve || curve.samples.length < 2 || cat.length == null || cat.propWeightG == null) continue;
    try {
      const delays = (cat.delays ?? '')
        .split(',')
        .map(Number)
        .filter((d) => Number.isFinite(d));
      const spec = samplesToMotorSpec(
        {
          designation: cat.designation,
          manufacturerAbbrev: cat.manufacturer,
          diameter: cat.diameter,
          length: cat.length,
          totalWeightG: cat.mass,
          propWeightG: cat.propWeightG,
        },
        curve.samples.map(([time, thrust]) => ({ time, thrust })),
        delays[0] ?? 5,
        cat.cg,
      );
      out.push({ spec, cls: cat.class });
    } catch {
      // A row the app cannot make into a motor is not offered to a flight either.
    }
  }
  return (catalog = out);
}

/** Low power mostly: a flight on an M motor flies for minutes, and OpenRocket's JS build takes its time. */
const CLASS_WEIGHTS: [string, number][] = [
  ['A', 3],
  ['B', 4],
  ['C', 5],
  ['D', 5],
  ['E', 5],
  ['F', 5],
  ['G', 5],
  ['H', 3],
  ['I', 2],
  ['J', 1],
  ['K', 0.5],
];

function drawMotor(d: Draw, maxDiameter = Infinity): MotorSpec {
  const all = motors();
  for (let tries = 0; tries < 20; tries++) {
    const cls = d.weighted(CLASS_WEIGHTS);
    const fits = all.filter((m) => m.cls === cls && m.spec.diameter <= maxDiameter);
    if (fits.length) return d.pick(fits).spec;
  }
  return d.pick(all).spec;
}

// ---- The design ----

const SHAPES = ['ogive', 'conical', 'ellipsoid', 'power', 'parabolic', 'haack'] as const;
const FINISHES = ['rough', 'unfinished', 'normal', 'smooth', 'polished', 'optimum', 'mirror'];
const DENSITIES: [string, number][] = [
  ['Cardboard', 680],
  ['Balsa', 170],
  ['Plywood (birch)', 630],
  ['Fiberglass', 1850],
  ['Polystyrene, cast, bulk', 1050],
  ['Aluminum', 2700],
];
const IGNITIONS: IgnitionEvent[] = ['automatic', 'launch', 'ejectioncharge', 'burnout', 'never'];
const AIRFOILS = ['hexagonal', 'naca', 'doublewedge', 'biconvex', 'hexbluntbase', 'singlewedge'];

class DesignDraw {
  private n = 0;
  readonly motors: DesignSetup['motors'] = [];
  constructor(readonly d: Draw) {}

  id(prefix: string): string {
    return `${prefix}-${++this.n}`;
  }

  material(node: ComponentNode): ComponentNode {
    if (this.d.chance(0.6)) {
      const [materialName, density] = this.d.pick(DENSITIES);
      node.materialName = materialName;
      node.density = density;
    }
    if (this.d.chance(0.3)) node.finish = this.d.pick(FINISHES);
    return node;
  }

  overrides(node: ComponentNode): ComponentNode {
    const d = this.d;
    if (d.chance(0.06)) node.overrideMass = d.num(0.001, 0.4);
    if (d.chance(0.06)) node.overrideCGX = d.num(0, 0.3);
    if (d.chance(0.05)) node.overrideCD = d.num(0.05, 1.2);
    if (d.chance(0.03)) node.overrideSubcomponentsMass = true;
    if (d.chance(0.03)) node.overrideSubcomponentsCG = true;
    if (d.chance(0.03)) node.overrideSubcomponentsCD = true;
    return node;
  }

  position(length: number): ComponentNode['position'] {
    const d = this.d;
    const method = d.weighted([
      ['top', 4],
      ['middle', 1],
      ['bottom', 3],
      ['absolute', 0.5],
      ['after', 0.5],
    ] as const);
    const offset = method === 'after' ? 0 : d.chance(0.4) ? 0 : d.num(-0.3, 1) * length;
    return { method, offset };
  }

  nose(radius: number): ComponentNode {
    const d = this.d;
    const shape = d.pick(SHAPES);
    const node: ComponentNode = {
      type: 'nosecone',
      id: this.id('nose'),
      name: 'Nose',
      shape,
      length: radius * d.num(1.5, 8),
      aftRadius: radius,
      thickness: d.num(0.0005, Math.min(0.004, radius * 0.5)),
    };
    if ((shape === 'power' || shape === 'haack' || shape === 'parabolic') && d.chance(0.7)) {
      node.shapeParameter = shape === 'haack' ? d.num(0, 0.333) : d.num(0, 1);
    }
    if (d.chance(0.15)) node.filled = true;
    if (d.chance(0.5)) {
      node.shoulderLength = radius * d.num(0.5, 2);
      node.shoulderRadius = radius * d.num(0.85, 0.98);
      node.shoulderThickness = d.num(0.0005, 0.002);
      if (d.chance(0.3)) node.shoulderCapped = true;
    }
    if (d.chance(0.1)) node.aftRadiusAuto = true;
    if (d.chance(0.25)) node.children = [this.massComponent(Number(node.length))];
    return this.overrides(this.material(node));
  }

  transition(fore: number, aft: number): ComponentNode {
    const d = this.d;
    const shape = d.pick(SHAPES);
    const node: ComponentNode = {
      type: 'transition',
      id: this.id('transition'),
      name: 'Transition',
      shape,
      length: Math.max(fore, aft) * d.num(0.5, 3),
      foreRadius: fore,
      aftRadius: aft,
      thickness: d.num(0.0005, Math.min(0.003, Math.min(fore, aft) * 0.5)),
    };
    if ((shape === 'power' || shape === 'haack' || shape === 'parabolic') && d.chance(0.6)) {
      node.shapeParameter = shape === 'haack' ? d.num(0, 0.333) : d.num(0, 1);
    }
    if (d.chance(0.3)) node.clipped = d.chance(0.5);
    if (d.chance(0.1)) node.filled = true;
    if (d.chance(0.3)) {
      node.foreShoulderLength = fore * d.num(0.3, 1.5);
      node.foreShoulderRadius = fore * d.num(0.85, 0.98);
      node.foreShoulderThickness = d.num(0.0005, 0.002);
      if (d.chance(0.3)) node.foreShoulderCapped = true;
    }
    if (d.chance(0.3)) {
      node.aftShoulderLength = aft * d.num(0.3, 1.5);
      node.aftShoulderRadius = aft * d.num(0.85, 0.98);
      node.aftShoulderThickness = d.num(0.0005, 0.002);
      if (d.chance(0.3)) node.aftShoulderCapped = true;
    }
    if (d.chance(0.08)) node.foreRadiusAuto = true;
    if (d.chance(0.08)) node.aftRadiusAuto = true;
    return this.overrides(this.material(node));
  }

  massComponent(within: number): ComponentNode {
    const d = this.d;
    return this.overrides({
      type: 'masscomponent',
      id: this.id('mass'),
      name: 'Mass',
      mass: d.num(0.001, 0.3),
      length: within * d.num(0.05, 0.4),
      radius: d.num(0.003, 0.015),
      massComponentType: d.pick(['masscomponent', 'altimeter', 'payload', 'battery', 'tracker']),
      position: this.position(within),
      ...(d.chance(0.2) ? { radialPosition: d.num(0, 0.005), radialDirection: d.num(0, 6.28) } : {}),
      ...(d.chance(0.15) ? { radiusAuto: true } : {}),
    });
  }

  recovery(within: number, radius: number): ComponentNode {
    const d = this.d;
    const event = d.weighted([
      ['apogee', 4],
      ['ejection', 3],
      ['altitude', 2],
      ['lower_stage_separation', 1],
      ['never', 0.5],
      ['launch', 0.2],
    ] as const);
    const deploy = {
      deployEvent: event,
      ...(event === 'altitude' || d.chance(0.2) ? { deployAltitude: d.num(30, 400) } : {}),
      ...(d.chance(0.35)
        ? {
            deployDelay: d.weighted([
              [0, 1],
              [d.num(0, 4), 2],
            ] as const),
          }
        : {}),
    };
    const packed = {
      length: within * d.num(0.1, 0.4),
      ...(d.chance(0.5) ? { radius: radius * d.num(0.4, 0.9) } : { radiusAuto: true }),
      position: this.position(within),
    };
    if (d.chance(0.7)) {
      return this.overrides({
        type: 'parachute',
        id: this.id('chute'),
        name: 'Parachute',
        diameter: d.num(0.2, 1.5),
        ...(d.chance(0.5) ? { cdAuto: true } : { cd: d.num(0.5, 1.5) }),
        lineCount: d.int(0, 12),
        lineLength: d.num(0.2, 1),
        ...(d.chance(0.2) ? { lineLengthAuto: true } : {}),
        ...(d.chance(0.5) ? { surfaceDensity: d.num(0.01, 0.07), lineDensity: d.num(0.0003, 0.002) } : {}),
        ...(d.chance(0.2) ? { drogue: true } : {}),
        ...packed,
        ...deploy,
      });
    }
    return this.overrides({
      type: 'streamer',
      id: this.id('streamer'),
      name: 'Streamer',
      stripLength: d.num(0.3, 2),
      stripWidth: d.num(0.02, 0.15),
      ...(d.chance(0.5) ? { cdAuto: true } : { cd: d.num(0.3, 1) }),
      ...(d.chance(0.5) ? { surfaceDensity: d.num(0.01, 0.07) } : {}),
      ...packed,
      ...deploy,
    });
  }

  fins(length: number, radius: number): ComponentNode {
    const d = this.d;
    const kind = d.weighted([
      ['trapezoidfinset', 5],
      ['ellipticalfinset', 2],
      ['freeformfinset', 2],
      ['tubefinset', 1],
    ] as const);
    const root = Math.min(length, radius * d.num(1, 6));
    const span = radius * d.num(0.6, 3);
    const common = {
      id: this.id('fins'),
      name: 'Fins',
      position: d.chance(0.6)
        ? { method: 'bottom' as const, offset: d.chance(0.6) ? 0 : d.num(-0.2, 0.2) * length }
        : this.position(length),
    };
    if (kind === 'tubefinset') {
      const r = radius * d.num(0.2, 0.7);
      return this.overrides(
        this.material({
          type: 'tubefinset',
          ...common,
          finCount: d.int(3, 8),
          length: Math.min(length, radius * d.num(1, 5)),
          ...(d.chance(0.2) ? { outerRadiusAuto: true } : { outerRadius: r }),
          thickness: r * d.num(0.03, 0.2),
          ...(d.chance(0.3) ? { rotation: d.num(0, 6.28) } : {}),
        }),
      );
    }
    const node: ComponentNode = {
      type: kind,
      ...common,
      finCount: d.weighted([
        [1, 0.3],
        [2, 0.7],
        [3, 4],
        [4, 3],
        [5, 0.5],
        [6, 0.5],
        [8, 0.2],
      ] as const),
      thickness: d.num(0.001, 0.006),
      crossSection: d.pick(['square', 'rounded', 'airfoil']),
    };
    if (kind === 'trapezoidfinset') {
      node.rootChord = root;
      node.tipChord = root * d.num(0, 1);
      node.sweep = root * d.num(-0.3, 1.5);
      node.height = span;
    } else if (kind === 'ellipticalfinset') {
      node.rootChord = root;
      node.height = span;
    } else {
      node.points = this.outline(root, span);
    }
    if (d.chance(0.25)) node.cant = d.num(-0.06, 0.06);
    if (d.chance(0.3)) node.rotation = d.num(0, 6.28);
    if (d.chance(0.25)) {
      node.filletRadius = d.num(0.001, 0.01);
      node.filletDensity = d.pick(DENSITIES)[1];
    }
    if (d.chance(0.3)) {
      node.tabLength = root * d.num(0.2, 0.9);
      node.tabHeight = radius * d.num(0.05, 0.5);
      node.tabOffset = d.num(-0.2, 0.2) * root;
      node.tabOffsetMethod = d.pick(['top', 'middle', 'bottom']);
    }
    if (d.chance(0.12)) {
      node.airfoilSection = d.pick(AIRFOILS);
      if (d.chance(0.5)) node.airfoilLeDiamond = d.num(0, 0.02);
      if (d.chance(0.3)) node.airfoilTeDiamond = d.num(0, 0.02);
    }
    if (d.chance(0.08)) node.finLeRadius = d.num(0, 0.001);
    return this.overrides(this.material(node));
  }

  /** A freeform outline that does not cross itself: x rises along the root, up over the span and back down. */
  outline(root: number, span: number): [number, number][] {
    const d = this.d;
    const n = d.int(1, 4);
    const pts: [number, number][] = [[0, 0]];
    const xs = Array.from({ length: n }, () => d.num(0.05, 1.3) * root).sort((a, b) => a - b);
    for (const x of xs) pts.push([x, span * d.num(0.3, 1)]);
    pts.push([Math.max(root, xs[xs.length - 1]! + root * 0.05), 0]);
    return pts;
  }

  /** The tube a motor sits in: the body tube itself, or an inner tube with rings and a block. */
  mount(stageIndex: number, tube: ComponentNode, radius: number, kids: ComponentNode[]): void {
    const d = this.d;
    const inner = radius - Number(tube.thickness);
    const useInner = d.chance(0.6);
    const motor = drawMotor(d, useInner ? inner * 2 * 0.9 : inner * 2);
    const length = Number(tube.length);
    let mountId: string;
    if (useInner && motor.diameter / 2 + 0.0008 < inner) {
      const r = motor.diameter / 2 + d.num(0.0003, 0.0015);
      const cluster = d.chance(0.12) ? d.pick(CLUSTER_OPTIONS) : undefined;
      const innerTube: ComponentNode = {
        type: 'innertube',
        id: this.id('mount'),
        name: 'Motor mount',
        length: Math.min(length, motor.length * d.num(0.8, 1.3)),
        outerRadius: r,
        thickness: d.num(0.0003, 0.0012),
        motorMount: true,
        position: { method: 'bottom', offset: 0 },
        ...(d.chance(0.3) ? { motorOverhang: d.num(-0.01, 0.03) } : {}),
        ...(cluster ? { cluster, clusterScale: d.num(1, 1.4), clusterRotation: d.num(0, 1) } : {}),
      };
      mountId = String(innerTube.id);
      kids.push(innerTube);
      for (let i = d.int(0, 2); i > 0; i--) {
        kids.push(
          this.overrides({
            type: 'centeringring',
            id: this.id('ring'),
            name: 'Ring',
            length: d.num(0.002, 0.008),
            ...(d.chance(0.7) ? { outerRadiusAuto: true, innerRadiusAuto: true } : {}),
            position: { method: 'bottom', offset: -d.num(0, Number(innerTube.length)) },
            ...(d.chance(0.15) ? { instanceCount: d.int(2, 3), instanceSeparation: d.num(0.01, 0.05) } : {}),
          }),
        );
      }
      if (d.chance(0.3)) {
        kids.push({
          type: 'engineblock',
          id: this.id('block'),
          name: 'Engine block',
          length: d.num(0.003, 0.01),
          outerRadius: r - 0.0004,
          thickness: d.num(0.001, 0.003),
          position: { method: 'top', offset: 0 },
        });
      }
    } else {
      tube.motorMount = true;
      if (d.chance(0.3)) tube.motorOverhang = d.num(-0.01, 0.03);
      mountId = String(tube.id);
    }
    const ignition = d.chance(stageIndex > 0 ? 0.3 : 0.15)
      ? { event: d.pick(IGNITIONS), delay: d.chance(0.5) ? 0 : d.num(0, 3) }
      : undefined;
    const delay = d.weighted([
      [motor.ejectionDelay, 4],
      [d.int(0, 12), 2],
      [1e9, 0.5],
    ] as const);
    this.motors.push({ mountId, motor: { ...motor, ejectionDelay: delay }, ...(ignition ? { ignition } : {}) });
  }

  bodyTube(radius: number, opts: { mount?: number; fins?: boolean; recovery?: boolean }): ComponentNode {
    const d = this.d;
    const length = radius * d.num(4, 20);
    const tube: ComponentNode = {
      type: 'bodytube',
      id: this.id('tube'),
      name: 'Body tube',
      length,
      outerRadius: radius,
      thickness: d.num(0.0003, Math.min(0.003, radius * 0.2)),
    };
    if (d.chance(0.05)) tube.filled = true;
    if (d.chance(0.05)) tube.outerRadiusAuto = true;
    const kids: ComponentNode[] = [];
    if (opts.mount !== undefined) this.mount(opts.mount, tube, radius, kids);
    if (opts.fins) {
      kids.push(this.fins(length, radius));
      if (d.chance(0.1)) kids.push(this.fins(length, radius));
    }
    if (opts.recovery) {
      kids.push(this.recovery(length, radius - Number(tube.thickness)));
      if (d.chance(0.25)) kids.push(this.recovery(length, radius - Number(tube.thickness)));
      if (d.chance(0.3)) {
        kids.push({
          type: 'shockcord',
          id: this.id('cord'),
          name: 'Shock cord',
          length: length * d.num(0.05, 0.2),
          cordLength: d.num(0.3, 3),
          ...(d.chance(0.5) ? { lineDensity: d.num(0.0005, 0.003) } : {}),
          position: this.position(length),
        });
      }
    }
    for (
      let i = d.weighted([
        [0, 3],
        [1, 3],
        [2, 2],
        [3, 1],
      ] as const);
      i > 0;
      i--
    )
      kids.push(this.inner(length, radius));
    if (d.chance(0.25)) kids.push(this.lug(length, radius));
    if (d.chance(0.06)) kids.push(this.pods(length, radius));
    tube.children = kids;
    return this.overrides(this.material(tube));
  }

  inner(length: number, radius: number): ComponentNode {
    const d = this.d;
    const kind = d.weighted([
      ['masscomponent', 3],
      ['bulkhead', 2],
      ['centeringring', 1],
      ['tubecoupler', 2],
    ] as const);
    if (kind === 'masscomponent') return this.massComponent(length);
    const common = { id: this.id(kind), name: kind, position: this.position(length) };
    if (kind === 'tubecoupler') {
      return this.overrides(
        this.material({
          type: 'tubecoupler',
          ...common,
          length: length * d.num(0.05, 0.4),
          ...(d.chance(0.6) ? {} : { outerRadius: radius * d.num(0.8, 0.97) }),
          thickness: d.num(0.0005, 0.002),
        }),
      );
    }
    return this.overrides(
      this.material({
        type: kind,
        ...common,
        length: d.num(0.002, 0.01),
        ...(d.chance(0.6) ? { outerRadiusAuto: true } : { outerRadius: radius * d.num(0.8, 0.97) }),
        ...(kind === 'centeringring' ? { innerRadius: radius * d.num(0.2, 0.6) } : {}),
        ...(d.chance(0.15) ? { instanceCount: d.int(2, 3), instanceSeparation: d.num(0.005, 0.05) } : {}),
      }),
    );
  }

  lug(length: number, radius: number): ComponentNode {
    const d = this.d;
    if (d.chance(0.5)) {
      return this.material({
        type: 'launchlug',
        id: this.id('lug'),
        name: 'Launch lug',
        length: length * d.num(0.05, 0.3),
        outerRadius: radius * d.num(0.08, 0.25),
        thickness: d.num(0.0002, 0.0008),
        angleOffset: d.num(0, 6.28),
        position: this.position(length),
        ...(d.chance(0.2) ? { instanceCount: 2, instanceSeparation: d.num(0, 0.1) } : {}),
      });
    }
    return this.material({
      type: 'railbutton',
      id: this.id('button'),
      name: 'Rail button',
      ...(d.chance(0.5) ? { outerDiameter: d.num(0.008, 0.012) } : {}),
      angleOffset: d.num(0, 6.28),
      position: this.position(length),
      instanceCount: d.int(1, 2),
      instanceSeparation: d.num(0.05, 0.4),
    });
  }

  pods(length: number, radius: number): ComponentNode {
    const d = this.d;
    const r = radius * d.num(0.25, 0.6);
    const tube = this.bodyTube(r, { fins: d.chance(0.3) });
    tube.children = (tube.children ?? []).filter((k) => k.type !== 'podset');
    return {
      type: 'podset',
      id: this.id('pods'),
      name: 'Pods',
      instanceCount: d.int(1, 4),
      radiusOffset: d.num(0, radius),
      radiusMethod: d.pick(['relative', 'free']),
      angleOffset: d.num(0, 6.28),
      position: { method: d.pick(['top', 'bottom', 'middle']), offset: d.num(-0.3, 0.3) * length },
      children: [this.nose(r), tube],
    };
  }

  boosters(radius: number): ComponentNode {
    const d = this.d;
    const r = radius * d.num(0.5, 1);
    const tube = this.bodyTube(r, { fins: d.chance(0.7) });
    const kids: ComponentNode[] = [];
    this.mount(1, tube, r, kids);
    tube.children = [...(tube.children ?? []).filter((k) => k.type !== 'podset'), ...kids];
    return {
      type: 'parallelstage',
      id: this.id('boosters'),
      name: 'Boosters',
      instanceCount: d.int(2, 4),
      radiusOffset: d.num(0, radius * 0.5),
      radiusMethod: 'relative',
      angleOffset: d.num(0, 6.28),
      position: { method: 'bottom', offset: d.num(-0.1, 0.05) },
      separationEvent: d.pick(['burnout', 'ejection', 'apogee', 'launch', 'never']),
      ...(d.chance(0.4) ? { separationDelay: d.num(0, 2) } : {}),
      children: [this.nose(r), tube],
    };
  }
}

function drawDesign(d: Draw): { tree: RocketTree; setup: DesignSetup } {
  const g = new DesignDraw(d);
  const stages = d.weighted([
    [1, 6],
    [2, 2.5],
    [3, 1],
  ] as const);
  let radius = d.num(0.009, 0.05);
  const components: ComponentNode[] = [];
  for (let s = 0; s < stages; s++) {
    const kids: ComponentNode[] = [];
    const last = s === stages - 1;
    if (s === 0) {
      kids.push(g.nose(radius));
      if (d.chance(0.3)) kids.push(g.bodyTube(radius, { recovery: true }));
      if (d.chance(0.2)) {
        const next = radius * d.num(0.7, 1.4);
        kids.push(g.transition(radius, next));
        radius = next;
      }
    } else if (d.chance(0.4)) {
      const next = radius * d.num(0.9, 1.3);
      kids.push(g.transition(radius, next));
      radius = next;
    }
    const main = g.bodyTube(radius, { mount: s, fins: !d.chance(0.08), recovery: s === 0 || d.chance(0.5) });
    kids.push(main);
    if (last && d.chance(0.1)) main.children = [...(main.children ?? []), g.boosters(radius)];
    if (d.chance(0.12)) kids.push(g.transition(radius, radius * d.num(0.5, 0.95)));
    const stage: ComponentNode = { type: 'stage', id: g.id('stage'), name: `Stage ${s + 1}`, children: kids };
    if (s > 0) {
      stage.separationEvent = d.weighted([
        ['ejection', 3],
        ['burnout', 3],
        ['ignition', 1],
        ['upperignition', 1],
        ['apogee', 1],
        ['launch', 0.3],
        ['altitudeascending', 0.5],
        ['altitudedescending', 0.3],
        ['never', 0.3],
      ] as const);
      if (d.chance(0.4)) stage.separationDelay = d.num(0, 3);
      if (String(stage.separationEvent).startsWith('altitude')) stage.separationAltitude = d.num(20, 400);
    }
    if (d.chance(0.1)) stage.nozzleExitDiameter = d.num(0.005, 0.03);
    components.push(g.overrides(stage));
  }
  const groundedStages = stages > 1 && d.chance(0.05) ? [String(components[stages - 1]!.id)] : [];
  return { tree: { name: 'Fuzzed', components }, setup: { motors: g.motors, groundedStages } };
}

// ---- Custom expressions ----

/** The built-in symbols an expression draws from, astra's clock aside: set by drawCase from the kernel's list. */
let SYMBOLS: readonly string[] = [];
/** Variables with a value at every point, safe to round (a NaN rounded is a known difference, DIVERGENCE.md). */
const ALWAYS = ['t', 'h', 'Vt', 'm', 'Vz', 'Az'];
const UNARY = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sqrt', 'abs', 'floor', 'ceil', 'log', 'log10', 'cbrt'];
/** Bounded arguments only: tanh of a large value is a known difference, and exp overflows on both. */
const BOUNDED = ['exp', 'expm1', 'sinh', 'cosh', 'tanh'];
const RANGE_FNS = ['mean', 'max', 'min', 'var', 'stdev', 'rms', 'trapz'];

function drawFormula(d: Draw, earlier: readonly string[], depth = 0): string {
  const leaf = (): string => {
    const r = d.next();
    if (r < 0.2) return String(d.pick([0, 1, 2, 0.5, 10, 7, 3.5, 100]));
    if (r < 0.3 && earlier.length) return d.pick(earlier);
    return d.pick(SYMBOLS);
  };
  if (depth > 2 || d.chance(0.3)) return leaf();
  const sub = () => drawFormula(d, earlier, depth + 1);
  const kind = d.weighted([
    ['binary', 4],
    ['unary', 2],
    ['bounded', 1],
    ['index', 1],
    ['range', 1.5],
    ['clip', 0.5],
    ['round', 0.3],
    ['neg', 0.3],
  ] as const);
  switch (kind) {
    case 'binary':
      return `(${sub()}${d.pick(['+', '-', '*', '/', '^', '%'])}${sub()})`;
    case 'unary':
      return `${d.pick(UNARY)}(${sub()})`;
    case 'bounded':
      return `${d.pick(BOUNDED)}(sin(${sub()}))`;
    case 'index':
      return `${d.pick(ALWAYS)}[${d.pick(['t-1', '0.5', 't-0.2', 't/2', '0', 't'])}]`;
    case 'range': {
      const v = d.pick([...ALWAYS, ...earlier]);
      const range = d.pick(['0:t', 't-1:t', ':', '1:', ':2', 't-2:t', '0.5:t']);
      if (d.chance(0.2)) return `tnear(${v}[${range}],${d.pick([0, 10, 50])})`;
      if (d.chance(0.15)) return `binf(${v}[${range}],${d.pick([0, 1, 5])},${d.pick([10, 50, 200])})`;
      return `${d.pick(RANGE_FNS)}(${v}[${range}])`;
    }
    case 'clip':
      return `${d.pick(['lclip', 'uclip'])}(${sub()},${d.pick([0, 1, 5, 50])})`;
    case 'round':
      return `round(${d.pick(ALWAYS)})`;
    default:
      return `-${sub()}`;
  }
}

function drawExpressions(d: Draw): CustomExpression[] {
  const out: CustomExpression[] = [];
  for (let i = d.int(1, 6); i > 0; i--) {
    const symbol = `X${out.length}${d.pick(['', 'a', 'b'])}`;
    out.push({
      name: symbol,
      symbol,
      unit: '',
      expression: drawFormula(
        d,
        out.map((e) => e.symbol),
      ),
    });
  }
  return out;
}

/** A valid formula, a character dropped, doubled or swapped in, or a symbol made wrong. */
function drawCheck(d: Draw, valid: readonly CustomExpression[]): CustomExpression[] {
  const list = valid.map((e) => ({ ...e }));
  for (const e of list) {
    if (!d.chance(0.3)) continue;
    const s = e.expression;
    const at = d.int(0, Math.max(0, s.length - 1));
    const r = d.next();
    if (r < 0.3) e.expression = s.slice(0, at) + s.slice(at + 1);
    else if (r < 0.6)
      e.expression = s.slice(0, at) + d.pick(['(', ')', '[', ']', ':', ',', '+', ' ', '$', '1']) + s.slice(at);
    else if (r < 0.75) e.symbol = d.pick(['', 'h', 'sin', 'Mean', ' X ', 'a b', 'X0', '$X', '_q']);
    else if (r < 0.9) e.expression = `${s}[${d.pick(['1', 't', '0:t', ':'])}]`;
    else e.expression = d.pick(['', ' ', 'nope', '1 2', '()', 'h[1:2:3]', 'sin()', 'mean(1,2)']);
  }
  return list;
}

// ---- Options ----

function drawSweep(d: Draw): AeroSweepOptions {
  const machMin = d.num(0.01, 0.5);
  const sweep: AeroSweepOptions = {
    machMin,
    machMax: machMin + d.num(0.1, 3),
    machStep: d.pick([0.05, 0.1, 0.2, 0.25]),
  };
  if (d.chance(0.4)) sweep.aoaDeg = d.num(0, 15);
  if (d.chance(0.3)) sweep.thetaDeg = d.num(0, 90);
  if (d.chance(0.3)) sweep.rollRate = d.num(0, 30);
  if (d.chance(0.2)) {
    sweep.machAlt = [
      [d.num(0.1, 0.5), d.num(0, 1000)],
      [d.num(0.6, 1.5), d.num(1000, 8000)],
    ];
  }
  return sweep;
}

const CSV_SEP = [',', ';', '\t'];

function dragTable(d: Draw): string[] {
  const sep = d.pick(CSV_SEP);
  if (d.chance(0.5)) {
    return [`Mach${sep}CD`, ...[0, 0.5, 1, 1.5, 3].map((m) => `${m}${sep}${d.num(0.3, 0.9).toFixed(3)}`)];
  }
  const rows = [`Mach${sep}AoA${sep}CD`];
  for (const m of [0, 1, 3]) for (const a of [0, 10]) rows.push([m, a, d.num(0.3, 1.2).toFixed(3)].join(sep));
  return rows;
}

function stabilityTable(d: Draw, length: number): string[] {
  const rows = ['mach,aoa,cn,cm,cp'];
  const cna = d.num(6, 20);
  const cp = length * d.num(0.55, 0.85);
  for (const mach of [0, 0.5, 1, 2]) {
    for (const aoa of [0, 5, 10, 20]) {
      const cn = cna * (1 + 0.1 * mach) * ((aoa * Math.PI) / 180);
      rows.push([mach, aoa, cn, (cn * cp) / 0.05, cp].join(','));
    }
  }
  return rows;
}

function treeLength(tree: RocketTree): number {
  let sum = 0;
  for (const stage of tree.components) for (const kid of stage.children ?? []) sum += Number(kid.length ?? 0);
  return sum;
}

function drawFlight(d: Draw, tree: RocketTree, expressions: CustomExpression[]): SimulationOptions {
  const o: SimulationOptions = {
    launchRodLength: d.num(0.5, 3),
    launchRodAngle: d.chance(0.5) ? 0 : d.num(0, 0.25),
    windAverage: d.weighted([
      [0, 2],
      [d.num(0, 4), 3],
      [d.num(4, 10), 1],
    ] as const),
    windStdDeviation: d.chance(0.5) ? 0 : d.num(0, 2),
    randomSeed: d.int(0, 1000),
    timeStep: d.pick([0.01, 0.02, 0.05, 0.05, 0.1]),
  };
  if (d.chance(0.5)) o.launchRodDirection = d.num(0, 6.28);
  if (d.chance(0.5)) o.windDirection = d.num(0, 6.28);
  if (d.chance(0.12)) {
    o.windLevels = [0, d.num(50, 300), d.num(400, 2000)].map((altitude) => ({
      altitude,
      speed: d.num(0, 10),
      direction: d.num(0, 6.28),
      stddev: d.num(0, 1.5),
    }));
    if (d.chance(0.5)) o.windAltitudeReference = d.pick(['msl', 'agl']);
  }
  if (d.chance(0.2)) o.geodetic = d.pick(['flat', 'spherical', 'wgs84']);
  if (d.chance(0.15)) {
    o.gravityModel = d.pick(['wgs', 'constant']);
    if (o.gravityModel === 'constant') o.constantGravity = d.num(9.7, 9.9);
  }
  if (d.chance(0.15)) o.maxAngleStep = d.num(0.05, 0.5);
  if (d.chance(0.3)) o.stepper = d.pick(['rk4', 'rk6']);
  if (d.chance(0.3)) o.launchAltitude = d.num(0, 2000);
  if (d.chance(0.3)) o.temperature = d.num(250, 310);
  if (d.chance(0.3)) o.pressure = d.num(80000, 103000);
  if (d.chance(0.2)) o.relativeHumidity = d.num(0, 1);
  if (d.chance(0.08)) {
    const base = o.launchAltitude ?? 0;
    o.atmosphereLevels = [base + d.num(100, 500), base + d.num(1000, 3000)].map((altitude) => ({
      altitude,
      temperature: d.num(250, 300),
      pressure: 101325 * Math.exp(-altitude / 8400),
      relativeHumidity: d.num(0, 0.8),
    }));
  }
  if (d.chance(0.4)) o.launchLatitude = d.num(-60, 60);
  if (d.chance(0.4)) o.launchLongitude = d.num(-180, 180);
  // Always bounded: a separated stage with nothing to slow it, or one left on the pad, flies to the default 1200 s, and
  // at a 0.01 s step OpenRocket's JS build takes minutes over it.
  o.maxTime = d.chance(0.2) ? d.num(3, 60) : d.num(60, 240);
  if (d.chance(0.1)) o.recoverySpeedWarn = d.num(5, 30);
  if (d.chance(0.1)) o.mainHighSpeedWarn = d.num(10, 40);
  if (d.chance(0.1)) o.mainLowSpeedWarn = d.num(1, 10);
  if (d.chance(0.15)) o.guideAwareRodClearance = true;
  if (d.chance(0.15)) o.railExitMinSpeed = d.num(5, 25);
  if (d.chance(0.07)) o.dragLookup = dragTable(d);
  if (d.chance(0.05)) o.stabilityLookup = stabilityTable(d, treeLength(tree));
  if (d.chance(0.5)) o.series = d.pick(['summary', 'full']);
  if (expressions.length) {
    o.expressions = expressions;
    // A range from the start reads every point so far at every point, so a long flight takes minutes on OpenRocket:
    // such a flight is cut short.
    if (expressions.some((e) => /\[(0|0\.5|1)?:(t|2)?\]/.test(e.expression))) {
      o.maxTime = Math.min(o.maxTime ?? Infinity, d.num(3, 20));
    }
  }
  return o;
}

const METRICS = [
  'maxAltitude',
  'maxVelocity',
  'maxAcceleration',
  'maxMachNumber',
  'timeToApogee',
  'flightTime',
  'groundHitVelocity',
  'launchRodVelocity',
  'deploymentVelocity',
  'optimumDelay',
] as const;
const REDUCTIONS: ExpressionReduction[] = ['max', 'min', 'final', 'apogee'];

function drawBatch(d: Draw, flight: SimulationOptions): BatchRequest {
  const { expressions, series: _series, ...base } = flight;
  const samples: SimulationOptions[] = [{}];
  for (let i = d.int(0, 2); i > 0; i--) {
    samples.push({
      windAverage: d.num(0, 8),
      ...(d.chance(0.3) ? { launchRodAngle: d.num(0, 0.1) } : {}),
      ...(d.chance(0.3) ? { randomSeed: d.int(0, 100) } : {}),
    });
  }
  const batchExpressions: BatchExpression[] = (expressions ?? []).map((e) => ({ ...e, reduction: d.pick(REDUCTIONS) }));
  return {
    base,
    samples,
    metrics: METRICS.filter(() => d.chance(0.8)),
    ...(batchExpressions.length ? { expressions: batchExpressions } : {}),
  };
}

/** Values a part's key may not take, each refused by OpenRocket's facade (ComponentFactory's checked readers). */
const BAD_VALUES: [string, unknown][] = [
  ['length', -0.1],
  ['thickness', -0.001],
  ['outerRadius', 2e6],
  ['finCount', 9],
  ['finCount', 2.5],
  ['shape', 'blunt'],
  ['crossSection', 'wedge'],
  ['deployEvent', 'sometime'],
  ['finish', 'glossy'],
  ['cluster', 'seven'],
  ['instanceCount', 0],
  ['lineCount', -1],
  ['filled', 'yes'],
  ['points', [[0, 0]]],
  [
    'points',
    [
      [0, 0],
      [0.05, 0.05],
      [0.05, 0],
      [0, 0.05],
    ],
  ],
  ['airfoilSection', 'flat'],
  ['separationEvent', 'whenever'],
  ['mass', -1],
];
/** Flight options OpenRocket refuses. */
const BAD_OPTIONS: Partial<SimulationOptions>[] = [
  { timeStep: -0.01 },
  { windLevels: [0, 0].map((altitude) => ({ altitude, speed: 3, direction: 1, stddev: 0 })) },
  { dragLookup: ['mach,cn', '0,0.5'] },
  { stabilityLookup: ['mach,aoa,cn', '0,0,0'] },
  { launchRodLength: -1 },
  { relativeHumidity: 2 },
];

/** One key of one part set to a value OpenRocket refuses, or one refused option: both engines must refuse alike. */
function spoil(d: Draw, c: FuzzCase): void {
  if (d.chance(0.5)) {
    Object.assign(c.flight, d.pick(BAD_OPTIONS));
    return;
  }
  const nodes: ComponentNode[] = [];
  const walk = (list: ComponentNode[]) =>
    list.forEach((n) => {
      nodes.push(n);
      walk(n.children ?? []);
    });
  walk(c.tree.components);
  const [key, value] = d.pick(BAD_VALUES);
  const fits = nodes.filter((n) => key in n);
  (fits.length ? d.pick(fits) : d.pick(nodes))[key] = value;
}

/**
 * The case drawn for `index` under `seed`, its expressions drawn from `symbols` (the kernel's expressionSymbols, in its
 * order): the same three always draw the same case.
 */
export function drawCase(seed: number, index: number, symbols: readonly string[]): FuzzCase {
  SYMBOLS = symbols.filter((s) => s !== 'tc');
  const d = new Draw(rng(Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) + index * 0x85ebca6b));
  const { tree, setup } = drawDesign(d);
  const models: Models = {};
  if (d.chance(0.15)) models.rogersKbf = true;
  if (d.chance(0.15)) models.supersonicAero = true;
  if (d.chance(0.15)) models.stubbyNoseFloor = true;
  const expressions = d.chance(0.5) ? drawExpressions(d) : [];
  const flight = drawFlight(d, tree, expressions);
  const c: FuzzCase = {
    id: `${seed}:${index}`,
    tree,
    setup,
    models,
    sweep: drawSweep(d),
    flight,
    batch: drawBatch(d, flight),
    checks: drawCheck(d, expressions.length ? expressions : drawExpressions(d)),
  };
  // A few cases are spoiled on purpose, so refusals are compared too; drawn last, so the rest of the draw is unchanged.
  if (d.chance(0.06)) spoil(d, c);
  return c;
}
