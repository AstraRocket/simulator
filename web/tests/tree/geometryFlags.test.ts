import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { ComponentNode, RocketTree } from '../../src/engine/types';
import { buildSchematicShapes } from '../../src/components/canvas/schematic/schematicShapes';
import { buildPieces } from '../../src/components/canvas/rocket3d/rocketPieces';
import { buildAftScene } from '../../src/components/canvas/schematic/aftScene';
import type { TFunction } from 'i18next';
import { solidForNode } from '../../src/services/exports/solidMesh';
import { rocketSideView } from '../../src/services/report/reportGeometry';
import { writeTemplatesSection } from '../../src/services/report/templatesSection';
import type { PdfPage } from '../../src/services/report/pdfPage';
import { stationRadius } from '../../src/tree/shapeProfile';
import { finCutContour, finMountOf } from '../../src/tree/finPlanform';
import { parentRadiusOf } from '../testing/parentRadius';
import { boreAt, tubeRadii } from '../../src/tree/discGeometry';
import { autoFinTab } from '../../src/services/design/finTabAuto';
import { finSetPositions, stageParts } from '../../src/services/report/reportModel';
import { solidFor } from '../../src/services/exports/rocketPrintExport';
import { componentToDxf } from '../../src/services/exports/dxfExport';
import { exportRkt } from '../../src/services/files/rktExport';
import { syncDerived } from '../../src/services/design/treeEdit';
import { exportOnshape } from '../../src/services/files/onshapeExport';
import { exportCdx1 } from '../../src/services/files/rasaeroExport';
import { fitContextFor } from '../../src/services/parts/componentFit';
import { flutterFin } from '../../src/services/flight/finFlutter';
import { ejectionBay } from '../../src/services/flight/ejectionBay';
import { markingGuides } from '../../src/services/report/markingGuide';
import { motorRooms } from '../../src/services/design/motorBlocked';
import { ENGLISH_LABELS } from '../testing/schematicLabels';

type Reader = (tree: RocketTree, node: ComponentNode) => unknown;

const round = (v: unknown): unknown =>
  typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : Array.isArray(v) ? v.map(round) : v;

function svgProps(nodes: ReactNode[]): unknown[] {
  const out: unknown[] = [];
  const visit = (n: ReactNode) => {
    if (Array.isArray(n)) return n.forEach(visit);
    if (!isValidElement(n)) return;
    const props = n.props as Record<string, unknown>;
    for (const key of ['d', 'x', 'y', 'width', 'height', 'points', 'transform']) {
      if (key in props) out.push([key, props[key]]);
    }
    visit(props['children'] as ReactNode);
  };
  nodes.forEach(visit);
  return out;
}

const positions = (geo: THREE.BufferGeometry | null | undefined): unknown =>
  geo ? round(Array.from(geo.getAttribute('position').array)) : null;

function recordingPage(): { page: PdfPage; calls: unknown[] } {
  const calls: unknown[] = [];
  const doc: unknown = new Proxy(
    {},
    {
      get: (_t, key) => {
        if (key === 'internal') return { pageSize: { getWidth: () => 210, getHeight: () => 297 } };
        if (key === 'splitTextToSize') return (s: string) => [s];
        if (key === 'getTextWidth') return () => 10;
        if (key === 'getFontSize') return () => 10;
        if (key === 'getLineHeightFactor') return () => 1.15;
        if (key === 'getNumberOfPages') return () => 1;
        return (...args: unknown[]) => {
          if (key !== 'text') calls.push([key, round(args)]);
          return doc;
        };
      },
    },
  );
  const page = {
    doc,
    t: (k: string) => k,
    units: {},
    opts: {},
    fonts: {},
    PW: 210,
    PH: 297,
    M: 10,
    CW: 190,
    BOTTOM: 280,
    y: 10,
    started: false,
  } as unknown as PdfPage;
  return { page, calls };
}

const walkIds = (nodes: ComponentNode[]): string[] =>
  nodes.flatMap((n) => [String(n.id), ...walkIds(n.children ?? [])]);

/**
 * A parachute in the tube the part is, or the one its shoulder plugs (behind a nose cone, behind a
 * transition). A shoulder is given where the part has none, so turning the part round has one to move.
 */
function bayFor(tree: RocketTree, partId = 'part'): [RocketTree, string] {
  const chute = { type: 'parachute', id: 'bay-chute', length: 0.03, position: { method: 'top', offset: 0.05 } };
  const shouldered = (n: ComponentNode): ComponentNode =>
    n.type === 'nosecone' && !(Number(n['shoulderLength']) > 0)
      ? ({ ...n, shoulderLength: 0.03, shoulderRadius: 0.014 } as ComponentNode)
      : n.type === 'transition' && !(Number(n['aftShoulderLength']) > 0)
        ? ({ ...n, aftShoulderLength: 0.03, aftShoulderRadius: 0.024 } as ComponentNode)
        : n;
  const visit = (nodes: ComponentNode[]): ComponentNode[] => {
    const at = nodes.findIndex((n) => n.id === partId);
    return nodes.map((n, i) => {
      const kids = n.children ? { children: visit(n.children) } : {};
      const holds = at >= 0 && n.type === 'bodytube' && (i === at || i === at + 1);
      const out = { ...(i === at ? shouldered(n) : n), ...kids } as ComponentNode;
      return holds ? ({ ...out, children: [...(out.children ?? []), chute] } as ComponentNode) : out;
    });
  };
  return [{ ...tree, components: visit(tree.components) }, chute.id];
}

/**
 * A motor mount at the aft end of the last body tube beside the part (or the part itself), wide enough that a
 * narrowing shell or a ring ahead of it stops a motor its bore holds.
 */
function mounted(tree: RocketTree, partId = 'part'): RocketTree {
  const mount = {
    type: 'innertube',
    id: 'mount',
    motorMount: true,
    length: 0.07,
    outerRadius: 0.02,
    thickness: 0.0005,
    position: { method: 'bottom', offset: 0 },
  };
  const visit = (nodes: ComponentNode[]): ComponentNode[] => {
    const tubes = nodes.flatMap((n, i) => (n.type === 'bodytube' ? [i] : []));
    const holder = nodes.some((n) => n.id === partId) ? (tubes.at(-1) ?? -1) : -1;
    return nodes.map((n, i) => {
      const kids = n.children ? visit(n.children) : undefined;
      const out = (kids ? { ...n, children: kids } : n) as ComponentNode;
      return i === holder ? ({ ...out, children: [...(out.children ?? []), mount] } as ComponentNode) : out;
    });
  };
  return { ...tree, components: visit(tree.components) };
}

const READERS: Record<string, Reader> = {
  'station radius': (_tree, node) =>
    [0, 0.25, 0.5, 0.75, 1].map((f) => round(stationRadius(node, f * (node['length'] as number)))),
  schematic: (tree) => {
    const chain = tree.components[0]!.children ?? [];
    const { shapes, overlay } = buildSchematicShapes({
      chain,
      ctx: { scale: 1000, cy: 200, x0: 0 },
      scale: 1000,
      w: 800,
      h: 400,
      roll: 0,
      uid: 't',
      setHoverId: () => {},
      ...ENGLISH_LABELS,
    });
    return round(svgProps([...shapes, ...overlay]));
  },
  'report side view': (tree) => {
    const { body, pods } = rocketSideView(tree);
    return round([body, pods]);
  },
  'report template': (tree, node) => {
    const { page, calls } = recordingPage();
    writeTemplatesSection(
      page,
      tree,
      [],
      node.type === 'nosecone' ? [node] : [],
      node.type === 'transition' ? [node] : [],
    );
    return calls;
  },
  'printable solid': (_tree, node) => positions(solidForNode(node)),
  'print export solid': (tree, node) => positions(solidFor(tree, node)),
  '3D view': (tree, node) =>
    buildPieces(tree)
      .pieces.filter((p) => p.id === node.id)
      .map((p) => positions(p.geometry)),
  'disc geometry': (_tree, node) => round([tubeRadii(node), boreAt(node, 'fore'), boreAt(node, 'aft')]),
  'PDF parts table': (tree, node) =>
    round(stageParts(tree.components[0]!, { componentInfo: () => ({ mass: 0 }) }).filter((r) => r.type === node.type)),
  'aft view': (tree) => round(buildAftScene(tree.components, undefined, ((k: string) => k) as unknown as TFunction)),
  DXF: (tree) => walkIds(tree.components).map((id) => componentToDxf(tree, id)),
  'RockSim export': (tree) => exportRkt('t', tree).xml,
  'Onshape export': (tree) => exportOnshape({ name: 't', tree }),
  'RASAero export': (tree) => {
    try {
      return exportCdx1({ name: 't', tree });
    } catch (e) {
      return `refused: ${(e as { key?: string }).key ?? String(e)}`;
    }
  },
  'part fitting': (tree, node) => round(fitContextFor(tree, node.id ?? null)),
  'ejection bay': (tree) => round(ejectionBay(...bayFor(tree))),
  // `motorBlocked.ts`: a nose cone or transition's shell (`shellOf`), its shoulders and the rings ahead of the mount.
  'motor room': (tree) =>
    round([...motorRooms(mounted(tree)).values()].map((r) => [r.lengthM, r.limitedBy?.id ?? null])),
};

interface Flag {
  name: string;
  part: ComponentNode;
  on: Record<string, unknown>;
  like?: string;
  reads?: string;
  inPod?: true;
  inParallel?: true;
}

const NOSE: ComponentNode = {
  type: 'nosecone',
  id: 'part',
  shape: 'ogive',
  length: 0.12,
  aftRadius: 0.025,
  thickness: 0.002,
} as unknown as ComponentNode;
const TRANSITION: ComponentNode = {
  type: 'transition',
  id: 'part',
  shape: 'ellipsoid',
  length: 0.06,
  foreRadius: 0.015,
  aftRadius: 0.025,
  thickness: 0.002,
} as unknown as ComponentNode;
const TUBE: ComponentNode = {
  type: 'bodytube',
  id: 'part',
  length: 0.3,
  outerRadius: 0.025,
  thickness: 0.001,
} as unknown as ComponentNode;

const RING: ComponentNode = {
  type: 'centeringring',
  id: 'ring',
  length: 0.003,
  outerRadiusAuto: true,
  innerRadius: 0.009,
  innerRadiusAuto: false,
  position: { method: 'top', offset: 0.1 },
} as unknown as ComponentNode;

// `filled` keeps the wall thickness, as the Filled checkbox does.
const FLAGS: Flag[] = [
  { name: 'flipped nose cone', part: NOSE, on: { flipped: true } },
  {
    name: 'capped nose cone shoulder',
    part: { ...NOSE, shoulderLength: 0.03, shoulderRadius: 0.023, shoulderThickness: 0.002 } as ComponentNode,
    on: { shoulderCapped: true },
  },
  {
    name: 'capped transition fore shoulder',
    part: {
      ...TRANSITION,
      foreShoulderLength: 0.02,
      foreShoulderRadius: 0.013,
      foreShoulderThickness: 0.002,
    } as ComponentNode,
    on: { foreShoulderCapped: true },
  },
  {
    name: 'capped transition aft shoulder',
    part: {
      ...TRANSITION,
      aftShoulderLength: 0.02,
      aftShoulderRadius: 0.023,
      aftShoulderThickness: 0.002,
    } as ComponentNode,
    on: { aftShoulderCapped: true },
  },
  { name: 'filled nose cone', part: NOSE, on: { filled: true } },
  { name: 'filled transition', part: TRANSITION, on: { filled: true } },
  { name: 'filled body tube', part: TUBE, on: { filled: true } },
  { name: 'unclipped transition', part: TRANSITION, on: { clipped: false } },
  // `RadiusRingComponent.getOuterRadius` reads the parent's bore, which a filled tube lacks.
  {
    name: 'filled body tube holding a ring',
    part: { ...TUBE, children: [RING] } as ComponentNode,
    on: { filled: true },
    reads: 'ring',
  },
  { name: 'shape parameter on a nose cone', part: NOSE, on: { shapeParameter: 0.5 } },
  {
    name: 'shape parameter on a transition',
    part: { ...TRANSITION, shape: 'power', shapeParameter: 0.5 } as ComponentNode,
    on: { shapeParameter: 0.25 },
  },
  {
    name: 'flipped conical nose cone',
    part: { ...NOSE, shape: 'conical' } as ComponentNode,
    on: { flipped: true },
    like: 'flipped nose cone',
  },
  {
    name: 'unclipped haack transition',
    part: { ...TRANSITION, shape: 'haack' } as ComponentNode,
    on: { clipped: false },
    like: 'unclipped transition',
  },
  { name: 'flipped nose cone in a pod', part: NOSE, on: { flipped: true }, like: 'flipped nose cone', inPod: true },
  {
    name: 'flipped nose cone in a parallel stage',
    part: NOSE,
    on: { flipped: true },
    like: 'flipped nose cone',
    inParallel: true,
  },
  {
    name: 'flipped shouldered nose cone',
    part: { ...NOSE, shoulderLength: 0.03, shoulderRadius: 0.023, shoulderThickness: 0.002 } as ComponentNode,
    on: { flipped: true },
    like: 'flipped nose cone',
  },
  {
    name: 'unclipped power transition',
    part: { ...TRANSITION, shape: 'power', shapeParameter: 0.5 } as ComponentNode,
    on: { clipped: false },
    like: 'unclipped transition',
  },
  {
    name: 'flipped filled nose cone',
    part: { ...NOSE, filled: true } as ComponentNode,
    on: { flipped: true },
    like: 'flipped nose cone',
  },
  {
    name: 'filled flipped nose cone',
    part: { ...NOSE, flipped: true } as ComponentNode,
    on: { filled: true },
    like: 'filled nose cone',
  },
  {
    name: 'unclipped filled transition',
    part: { ...TRANSITION, filled: true } as ComponentNode,
    on: { clipped: false },
    like: 'unclipped transition',
  },
  {
    name: 'filled unclipped transition',
    part: { ...TRANSITION, clipped: false } as ComponentNode,
    on: { filled: true },
    like: 'filled transition',
  },
];

const UNAFFECTED: Record<string, string> = {
  'filled nose cone / station radius': 'outer radius only',
  'filled nose cone / report side view': 'outline only',
  'filled nose cone / report template': 'a wrap template is the outside surface',
  'filled nose cone / schematic': 'side outline only; walls are not drawn',
  'filled transition / station radius': 'outer radius only',
  'filled transition / report side view': 'outline only',
  'filled transition / report template': 'a wrap template is the outside surface',
  'filled transition / schematic': 'side outline only; walls are not drawn',
  'filled body tube / station radius': 'outer radius only',
  'filled body tube / report side view': 'outline only',
  'filled body tube / report template': 'the template section draws no body tubes',
  'filled body tube / schematic': 'side outline only; walls are not drawn',
  'filled body tube holding a ring / printable solid': 'the per-part mesh lathes airframe parts and fins, not rings',
  'filled body tube holding a ring / disc geometry': "reads a tube's radii and bore, and a ring is not a tube",
  'filled body tube holding a ring / report side view': 'outline only',
  'filled body tube holding a ring / report template': 'the template section draws no rings',
  'filled nose cone / printable solid': 'printed as a solid of revolution, wall or not',
  'filled nose cone / print export solid': 'printed as a solid of revolution, wall or not',
  'flipped nose cone / print export solid': 'the same part turned round; the printed file is the part itself',
  'filled transition / print export solid': 'printed as a solid of revolution, wall or not',
  // Desktop's RockSim reader (TransitionHandler) has no clip flag. A filled body tube is written as ID 0.
  'unclipped transition / RockSim export': 'RockSim has no clip flag',
  ...Object.fromEntries(
    ['shape parameter on a nose cone', 'shape parameter on a transition'].flatMap((flag) => [
      [`${flag} / disc geometry`, 'the ends and the wall, which the shape parameter does not change'],
      [`${flag} / PDF parts table`, 'lists the ends and the length, which the shape parameter does not change'],
      [
        `${flag} / aft view`,
        'drawn end on as an opaque disc at its largest radius, which the parameter does not change',
      ],
      [`${flag} / DXF`, 'a DXF cuts flat plate parts only (fins, rings, bulkheads), and this part is not one'],
    ]),
  ),
  'flipped nose cone / printable solid': 'the same part turned round; the printed file is the part itself',
  'flipped nose cone / report template': 'the same part turned round; its wrap template does not change',
  'filled transition / printable solid': 'printed as a solid of revolution, wall or not',
  'flipped nose cone / PDF parts table': 'lists the base radius and the length, which turning the part round keeps',
  'unclipped transition / disc geometry': 'the ends and the wall, which clipping does not change',
  'unclipped transition / PDF parts table': 'lists the ends and the length, which clipping does not change',
  'flipped filled nose cone / disc geometry': 'a filled part has no bore at either end',
  // The bay runs from shoulder to shoulder inside the tube, which none of these move.
  'filled nose cone / ejection bay': 'a filled cone still has the same shoulder',
  'filled transition / ejection bay': 'a filled transition still has the same shoulder',
  'unclipped transition / ejection bay': 'the outside shape only',
  'shape parameter on a nose cone / ejection bay': 'the outside shape only',
  'shape parameter on a transition / ejection bay': 'the outside shape only',
  // A cap only adds the disc's mass (`Transition.calculateProperties`); nothing is sized to it.
  ...Object.fromEntries(
    ['capped nose cone shoulder', 'capped transition fore shoulder', 'capped transition aft shoulder'].flatMap(
      (flag) => [
        [`${flag} / station radius`, 'outer radius only'],
        [`${flag} / schematic`, 'side outline only; the cap is inside the shoulder'],
        [`${flag} / report side view`, 'outline only'],
        [`${flag} / report template`, 'a wrap template is the outside surface'],
        [`${flag} / printable solid`, 'printed as a solid of revolution, so the shoulder is solid capped or not'],
        [`${flag} / print export solid`, 'printed as a solid of revolution, so the shoulder is solid capped or not'],
        [`${flag} / disc geometry`, 'the kernel sizes inner parts to the open bore, capped or not'],
        [
          `${flag} / PDF parts table`,
          'lists sizes; a cap changes only the mass, which the table takes from the kernel',
        ],
        [`${flag} / aft view`, 'drawn end on as an opaque disc at its largest radius, which the cap does not change'],
        [`${flag} / DXF`, 'a DXF cuts the plate parts in the tree, and a cap is not one'],
        [`${flag} / RockSim export`, "desktop's RockSim writer has no shoulder cap"],
        [`${flag} / RASAero export`, 'RASAero describes the outside shape only'],
        [`${flag} / part fitting`, 'matches the end diameters, which the cap does not move'],
        [`${flag} / ejection bay`, 'a shoulder closes the bay, capped or not'],
      ],
    ),
  ),
  // Desktop's TransitionDTO refuses any non-conical transition.
  ...Object.fromEntries(
    ['filled nose cone', 'filled transition', 'filled body tube', 'filled body tube holding a ring'].map((flag) => [
      `${flag} / RASAero export`,
      'RASAero describes the outside shape only, which a filled part keeps',
    ]),
  ),
  ...Object.fromEntries(
    [
      'unclipped transition',
      'shape parameter on a transition',
      'unclipped haack transition',
      'unclipped power transition',
    ].map((flag) => [`${flag} / RASAero export`, 'a transition that is not conical is refused, clipped or not']),
  ),
  ...Object.fromEntries(
    ['flipped nose cone in a pod', 'flipped nose cone in a parallel stage'].map((flag) => [
      `${flag} / RASAero export`,
      'a pod set or parallel stage is refused whatever it holds',
    ]),
  ),
  // As desktop's ComponentPresetChooserDialog, the picker matches end diameters only.
  ...Object.fromEntries(
    [
      'filled nose cone',
      'filled transition',
      'filled body tube',
      'unclipped transition',
      'shape parameter on a nose cone',
      'shape parameter on a transition',
    ].map((flag) => [`${flag} / part fitting`, 'matches the end diameters, which the flag does not move']),
  ),
  ...Object.fromEntries(
    ['flipped nose cone', 'filled nose cone', 'filled transition', 'filled body tube', 'unclipped transition'].flatMap(
      (flag) => [
        [`${flag} / aft view`, 'drawn end on as an opaque disc at its largest radius, which the flag does not change'],
        [`${flag} / DXF`, 'a DXF cuts flat plate parts only (fins, rings, bulkheads), and this part is not one'],
      ],
    ),
  ),
  // `motorBlocked.ts` reads a body tube's wall nowhere: the motor rides in its mount, which is the passage.
  'filled body tube / motor room': 'a body tube is no obstacle to a motor in its mount, filled or not',
  'capped transition fore shoulder / motor room':
    "the fore shoulder's own wall already stops a motor this wide ahead of the cap, and the shell deeper still",
  // Solid throughout: the motor stops at the aft end whichever way the cone faces or whatever its outline.
  'flipped filled nose cone / motor room': 'a filled cone stops a motor at its aft end, whichever way it faces',
  'filled flipped nose cone / motor room': "a flipped cone's tip is already its aft end, where a motor stops",
  'unclipped filled transition / motor room': 'a filled transition stops a motor at its aft end, whatever its outline',
};

const KNOWN: Record<string, string> = {};

function chainFor(part: ComponentNode, tag = ''): ComponentNode[] {
  const nose = part.type === 'nosecone' ? part : ({ ...NOSE, id: `nose${tag}` } as ComponentNode);
  return part.type === 'nosecone'
    ? [nose, { ...TUBE, id: `tube${tag}` } as ComponentNode]
    : part.type === 'transition'
      ? [
          nose,
          { ...TUBE, id: `tube${tag}`, outerRadius: 0.015 } as ComponentNode,
          part,
          { ...TUBE, id: `tail${tag}` } as ComponentNode,
        ]
      : [nose, part];
}

function design(part: ComponentNode, inPod = false, inParallel = false): RocketTree {
  const chain =
    inPod || inParallel
      ? [
          { ...NOSE, id: 'nose' },
          {
            ...TUBE,
            id: 'tube',
            children: [
              {
                type: inParallel ? 'parallelstage' : 'podset',
                id: 'pod',
                instanceCount: 2,
                radiusOffset: 0.06,
                position: { method: 'top', offset: 0.05 },
                children: chainFor(part, '-pod'),
              },
            ],
          },
        ]
      : chainFor(part);
  return syncDerived({ components: [{ type: 'stage', id: 'stage', children: chain }] } as unknown as RocketTree);
}

const measured = (tree: RocketTree, flag: Flag, part: ComponentNode): ComponentNode =>
  flag.reads ? findIn(tree.components, flag.reads)! : part;

const findIn = (nodes: ComponentNode[], id: string): ComponentNode | undefined => {
  for (const n of nodes) {
    if (n.id === id) return n;
    const hit = findIn(n.children ?? [], id);
    if (hit) return hit;
  }
  return undefined;
};

describe('every shape flag reaches every reader', () => {
  for (const flag of FLAGS) {
    const off = flag.part;
    const on = { ...flag.part, ...flag.on } as ComponentNode;
    for (const [reader, read] of Object.entries(READERS)) {
      const pair = `${flag.name} / ${reader}`;
      const reason = UNAFFECTED[pair] ?? (flag.like ? UNAFFECTED[`${flag.like} / ${reader}`] : undefined);
      const expected = reason === undefined && !(pair in KNOWN);
      it(`${pair}: ${expected ? 'reacts' : (reason ?? `ignored, ${KNOWN[pair]}`)}`, () => {
        const read2 = (part: ComponentNode) => {
          const tree = design(part, flag.inPod, flag.inParallel);
          return JSON.stringify(read(tree, measured(tree, flag, part)));
        };
        expect(read2(off) !== read2(on)).toBe(expected);
      });
    }
  }
});

const FIN: ComponentNode = {
  type: 'freeformfinset',
  id: 'fins',
  finCount: 3,
  thickness: 0.003,
  points: [
    [0, 0],
    [0.015, 0.02],
    [0.04, 0],
  ],
  tabHeight: 0.004,
  tabLength: 0.02,
  tabOffsetMethod: 'middle',
  tabOffset: 0,
  position: { method: 'top', offset: 0.01 },
} as unknown as ComponentNode;

const finIn = (tree: RocketTree): ComponentNode => {
  const walk = (nodes: ComponentNode[]): ComponentNode | undefined => {
    for (const n of nodes) {
      if (n.id === FIN.id) return n;
      const hit = walk(n.children ?? []);
      if (hit) return hit;
    }
    return undefined;
  };
  return walk(tree.components)!;
};

/** 1 px per mm. */
const schematicOf = (tree: RocketTree) =>
  buildSchematicShapes({
    chain: tree.components[0]!.children ?? [],
    ctx: { scale: 1000, cy: 200, x0: 0 },
    scale: 1000,
    w: 800,
    h: 400,
    roll: 0,
    uid: 't',
    setHoverId: () => {},
    ...ENGLISH_LABELS,
  });

const polygonPoints = (nodes: ReactNode[]): unknown[] =>
  nodes
    .filter((n): n is ReactElement<{ points: unknown }> => isValidElement(n) && n.type === 'polygon')
    .map((n) => n.props.points);

const FIN_READERS: Record<string, Reader> = {
  'schematic fins': (tree) => {
    const { shapes, overlay, extents } = schematicOf(tree);
    return round([polygonPoints([...shapes, ...overlay]), extents.get(String(FIN.id))?.box]);
  },
  '3D view fins': (tree) =>
    buildPieces(tree)
      .pieces.filter((p) => p.id === FIN.id)
      .map((p) => positions(p.geometry)),
  'aft view fins': (tree) =>
    round(
      buildAftScene(tree.components, undefined, ((k: string) => k) as unknown as TFunction)
        .outer.filter((s) => s.key.startsWith(`${String(FIN.id)}:`))
        .map((s) =>
          s.kind === 'fin' ? [s.angle, s.from, s.to] : s.kind === 'poly' ? s.points : [s.y, s.z, s.r, s.fill],
        ),
    ),
  'fin cut contour': (tree) => round(finCutContour(finIn(tree), finMountOf(tree, String(FIN.id)))),
  'fin printable solid': (tree) => positions(solidFor(tree, finIn(tree))),
  'fin DXF': (tree) => componentToDxf(tree, String(FIN.id)),
  'fin template': (tree) => {
    const { page, calls } = recordingPage();
    writeTemplatesSection(page, tree, [finIn(tree)], [], []);
    return calls;
  },
  'report side view fins': (tree) => round(rocketSideView(tree).fins),
  'fin tab limit': (tree) => round(parentRadiusOf(tree, String(FIN.id))),
  'fin tab auto': (tree) => round(autoFinTab(tree, String(FIN.id))),
  'fin parts table': (tree) =>
    round(
      stageParts(tree.components[0]!, { componentInfo: () => ({ mass: 0 }) }).filter(
        (r) => r.type === finIn(tree).type,
      ),
    ),
  'fin flutter': (tree) => round(flutterFin(finIn(tree), finMountOf(tree, String(FIN.id)))),
  // Each file reader keeps only the fin's own entry: the parent's flag is in the file too.
  'fin RockSim export': (tree) =>
    exportRkt('t', tree).xml.match(/<(Custom|Tube)?FinSet>[\s\S]*?<\/(Custom|Tube)?FinSet>/g),
  'fin Onshape export': (tree) => round(onshapeEntry(exportOnshape({ name: 't', tree }).payload, String(FIN.id))),
  'fin RASAero export': (tree, node) => {
    const xml = READERS['RASAero export']!(tree, node) as string;
    // RASAero carries fins on body tubes only, so a fin on a cone is left out.
    return xml.startsWith('refused') ? xml : (xml.match(/<Fin>[\s\S]*?<\/Fin>/g) ?? 'no fin');
  },
  // `markingGuide.ts` `finSlot`: no slot for a canted fin or on a filled tube; the tab span from the tube's radius.
  'fin marking guide': (tree) => round(markingGuides(tree)),
  // The kernel's place for the set, fixed here, less `cantFrontShift`: what the table moves itself.
  'fin position table': (tree) =>
    round(finSetPositions(tree.components[0]!, { componentInfo: () => ({ positionX: 0.1 }) })),
};

function onshapeEntry(v: unknown, id: string): unknown {
  if (Array.isArray(v)) {
    for (const x of v) {
      const hit = onshapeEntry(x, id);
      if (hit) return hit;
    }
  } else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (o['id'] === id) return o;
    for (const x of Object.values(o)) {
      const hit = onshapeEntry(x, id);
      if (hit) return hit;
    }
  }
  return null;
}

const FIN_SHAPE = {
  id: FIN.id,
  finCount: 3,
  thickness: 0.003,
  rootChord: 0.04,
  height: 0.02,
  tabHeight: 0.004,
  tabLength: 0.02,
  tabOffsetMethod: 'middle',
  tabOffset: 0,
  position: { method: 'top', offset: 0.01 },
};
const TRAPEZOID = { ...FIN_SHAPE, type: 'trapezoidfinset', tipChord: 0.02, sweep: 0.015 } as unknown as ComponentNode;
const ELLIPSE = { ...FIN_SHAPE, type: 'ellipticalfinset' } as unknown as ComponentNode;
// No wall of its own: it takes the body tube's, held 0.1 mm short of its radius (`tubeFinWall`). Eight auto-size under
// the body radius.
const TUBE_FINS = {
  type: 'tubefinset',
  id: FIN.id,
  finCount: 8,
  length: 0.04,
  outerRadiusAuto: true,
  position: { method: 'top', offset: 0.01 },
} as unknown as ComponentNode;

const FIN_FLAGS: Flag[] = [
  {
    name: 'canted trapezoidal fins on a body tube',
    part: { ...TUBE, children: [TRAPEZOID] } as ComponentNode,
    on: { children: [{ ...TRAPEZOID, cant: 0.1 }] },
    like: 'canted fins on a body tube',
  },
  {
    name: 'canted elliptical fins on a body tube',
    part: { ...TUBE, children: [ELLIPSE] } as ComponentNode,
    on: { children: [{ ...ELLIPSE, cant: 0.1 }] },
    like: 'canted fins on a body tube',
  },
  { name: 'fins on a flipped nose cone', part: { ...NOSE, children: [FIN] } as ComponentNode, on: { flipped: true } },
  {
    name: 'fins on an unclipped transition',
    part: { ...TRANSITION, children: [FIN] } as ComponentNode,
    on: { clipped: false },
  },
  { name: 'fins on a filled nose cone', part: { ...NOSE, children: [FIN] } as ComponentNode, on: { filled: true } },
  {
    name: 'fins on a filled transition',
    part: { ...TRANSITION, children: [FIN] } as ComponentNode,
    on: { filled: true },
  },
  { name: 'fins on a filled body tube', part: { ...TUBE, children: [FIN] } as ComponentNode, on: { filled: true } },
  // The cant turns each fin about its root midpoint (`FinSet.getCantRotation`).
  {
    name: 'canted fins on a body tube',
    part: { ...TUBE, children: [FIN] } as ComponentNode,
    on: { children: [{ ...FIN, cant: 0.1 }] },
  },
  {
    name: 'canted fins on a nose cone',
    part: { ...NOSE, children: [FIN] } as ComponentNode,
    on: { children: [{ ...FIN, cant: -0.1 }] },
    like: 'canted fins on a body tube',
  },
  {
    name: 'fins on a flipped filled nose cone',
    part: { ...NOSE, filled: true, children: [FIN] } as ComponentNode,
    on: { flipped: true },
    like: 'fins on a flipped nose cone',
  },
  {
    name: 'fins on a filled flipped nose cone',
    part: { ...NOSE, flipped: true, children: [FIN] } as ComponentNode,
    on: { filled: true },
    like: 'fins on a filled nose cone',
  },
  {
    name: 'fins on an unclipped filled transition',
    part: { ...TRANSITION, filled: true, children: [FIN] } as ComponentNode,
    on: { clipped: false },
    like: 'fins on an unclipped transition',
  },
  {
    name: 'fins on a filled unclipped transition',
    part: { ...TRANSITION, clipped: false, children: [FIN] } as ComponentNode,
    on: { filled: true },
    like: 'fins on a filled transition',
  },
  // Tube fins with no wall of their own take the parent's, held 0.1 mm short of their radius (`tubeFinWall`).
  {
    name: 'tube fins on a filled body tube',
    part: { ...TUBE, children: [TUBE_FINS] } as ComponentNode,
    on: { filled: true },
  },
];

// `FinSet.getRootPoints` and `getMaxTabHeight` read only the parent's outer radius. Planar fins only: a tube fin's
// derived wall follows its parent's, so filling moves it.
const FILL_REASON = 'a fin stands on the outer surface, which filling does not move';

const FIN_UNAFFECTED: Record<string, string> = {
  ...Object.fromEntries(
    ['fins on a filled nose cone', 'fins on a filled transition', 'fins on a filled body tube'].flatMap((flag) =>
      Object.keys(FIN_READERS)
        // A filled tube has no wall to cut a slot through, so the guide marks none.
        .filter((reader) => !(flag === 'fins on a filled body tube' && reader === 'fin marking guide'))
        .map((reader) => [`${flag} / ${reader}`, FILL_REASON]),
    ),
  ),
  // A guide wraps a body tube; a set on a nose cone or transition is listed as left out, whatever its parent's shape.
  ...Object.fromEntries(
    ['fins on a flipped nose cone', 'fins on an unclipped transition', 'canted fins on a nose cone'].map((flag) => [
      `${flag} / fin marking guide`,
      'a marking guide wraps body tubes only, and lists a set on a cone or transition as left out',
    ]),
  ),
  // `componentInfo` is the kernel's place, which the parent's shape moves there; the table shifts only a canted set.
  ...Object.fromEntries(
    ['fins on a flipped nose cone', 'fins on an unclipped transition'].map((flag) => [
      `${flag} / fin position table`,
      "the set's place comes from the kernel; the table itself moves only a canted set's front",
    ]),
  ),
  // `FreeformFinSet.getSpan` subtracts only a trailing point below the root.
  'fins on an unclipped transition / fin parts table':
    'the trailing point stays above the root on a widening transition',
  'canted fins on a body tube / fin tab limit': "the parent's radius at the tab ends, which the cant does not move",
  'canted fins on a body tube / fin tab auto': 'sized from the mount and its rings, which the cant does not move',
  'canted fins on a body tube / fin parts table': "lists the fin's dimensions, which the cant does not change",
  'canted fins on a body tube / fin flutter': 'reads the planform and thickness, which the cant does not change',
  'canted fins on a body tube / fin RASAero export': "RASAero's fin has no cant (`FinDTO`)",
  'fins on an unclipped transition / fin flutter': 'the trailing point stays above the root on a widening transition',
  // Both store the fin's own points and its place from the parent's front.
  'fins on a flipped nose cone / fin RockSim export': 'turning the parent round moves neither the points nor the place',
  'fins on an unclipped transition / fin RockSim export':
    'RockSim has no clip flag, and the points are stored as drawn',
  'fins on an unclipped transition / fin RASAero export': 'a transition that is not conical is refused, clipped or not',
  // Each reads the tube fins' outer radius and place, which the derived wall does not move.
  'tube fins on a filled body tube / schematic fins': 'drawn side on at their outer radius; walls are not drawn',
  'tube fins on a filled body tube / aft view fins': 'drawn end on as open circles at their outer radius',
  'tube fins on a filled body tube / fin template': 'templates are drawn for planar fins only',
  'tube fins on a filled body tube / report side view fins': 'outline only',
  'tube fins on a filled body tube / fin tab limit': "reads the parent's outer radius, which filling does not move",
  'tube fins on a filled body tube / fin RASAero export': 'RASAero has no tube fins, so none is written',
  'tube fins on a filled body tube / fin marking guide':
    'marks the angle each tube stands at, which the wall does not move',
  'tube fins on a filled body tube / fin position table': "the set's place comes from the kernel",
};

const FIN_KNOWN: Record<string, string> = {};

/** Readers with nothing to show for the flag's fin set: each must give nothing with the flag off and on. */
const FIN_NOT_READ: Record<string, string> = {
  ...Object.fromEntries(
    (
      [
        ['fin cut contour', 'a tube fin has no planform to cut'],
        ['fin DXF', 'a DXF cuts flat plate parts only, and a tube fin is not one'],
        ['fin tab auto', 'a tube fin has no tab'],
        ['fin flutter', 'the flutter check reads planar fins only'],
      ] as const
    ).map(([reader, reason]) => [`tube fins on a filled body tube / ${reader}`, reason]),
  ),
};

const isEmpty = (v: unknown): boolean => v == null || (Array.isArray(v) && v.every(isEmpty));

describe('every shape flag on the part a fin set stands on reaches every fin reader', () => {
  for (const flag of FIN_FLAGS) {
    const off = flag.part;
    const on = { ...flag.part, ...flag.on } as ComponentNode;
    for (const [reader, read] of Object.entries(FIN_READERS)) {
      const pair = `${flag.name} / ${reader}`;
      const notRead = FIN_NOT_READ[pair];
      if (notRead !== undefined) {
        it(`${pair}: not read, ${notRead}`, () => {
          expect(isEmpty(read(design(off), off))).toBe(true);
          expect(isEmpty(read(design(on), on))).toBe(true);
        });
        continue;
      }
      const reason = FIN_UNAFFECTED[pair] ?? (flag.like ? FIN_UNAFFECTED[`${flag.like} / ${reader}`] : undefined);
      const known = FIN_KNOWN[pair] ?? (flag.like ? FIN_KNOWN[`${flag.like} / ${reader}`] : undefined);
      const expected = reason === undefined && known === undefined;
      it(`${pair}: ${expected ? 'reacts' : (reason ?? `ignored, ${known}`)}`, () => {
        const before = read(design(off), off);
        expect(before).not.toBeNull();
        expect(before).not.toEqual([]);
        const changed = JSON.stringify(before) !== JSON.stringify(read(design(on), on));
        expect(changed).toBe(expected);
      });
    }
  }
});

describe('a filled body tube has no bore', () => {
  /** Smallest vertex distance from the rocket axis (+X). */
  const minRadius = (geo: THREE.BufferGeometry | null | undefined): number => {
    const p = geo!.getAttribute('position');
    let min = Infinity;
    for (let i = 0; i < p.count; i++) min = Math.min(min, Math.hypot(p.getY(i), p.getZ(i)));
    return min;
  };
  const filled = { ...TUBE, filled: true } as ComponentNode;
  const bore = (TUBE['outerRadius'] as number) - (TUBE['thickness'] as number);
  const view = (part: ComponentNode) => buildPieces(design(part)).pieces.find((p) => p.id === part.id)?.geometry;

  it('prints as a solid rod, with the wall thickness still on the part', () => {
    expect(minRadius(solidForNode(TUBE))).toBeCloseTo(bore, 7);
    expect(minRadius(solidForNode(filled))).toBeCloseTo(0, 7);
  });

  it('draws in the 3D view as a solid rod', () => {
    expect(minRadius(view(TUBE))).toBeCloseTo(bore, 7);
    expect(minRadius(view(filled))).toBeCloseTo(0, 7);
  });

  // Its wall is the tube's radius, which the tube fins take held 0.1 mm short of their own, so they stay tubes.
  it('prints the tube fins on it as hollow tubes, not skipped', () => {
    const tree = design({ ...filled, children: [TUBE_FINS] } as ComponentNode);
    const fins = finIn(tree);
    expect(fins['thickness']).toBeCloseTo((fins['outerRadius'] as number) - 0.0001, 12);
    expect(minRadius(solidFor(tree, fins))).toBeCloseTo(0.0001, 7);
  });
});
