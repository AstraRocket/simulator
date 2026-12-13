import type { ComponentNode, RocketTree } from '../../engine/types';
import { withFairingEnds } from '../../tree/fairingEnds';
import { COMPONENT_DEFAULTS } from '../../tree/componentDefaults';
import { FIN_SET_TYPES, PLANAR_FIN_TYPES } from '../../tree/componentKinds';
import { kernelDefault } from '../../tree/kernelDefaults';
import {
  MAX_CANT,
  MAX_FIN_COUNT,
  MAX_INSTANCE_COUNT,
  MAX_LINE_COUNT,
  noseConeAftRadius,
  num,
  numOpt,
  transitionRadii,
} from '../../tree/nodeProps';
import { axialLength } from '../../tree/position';
import { nodeShape, shapeParamMax } from '../../tree/shapeProfile';
import { WALL_CLAMPED, wallLeavesNoBore } from '../../tree/tubeWall';
import { finTabLimit } from '../../tree/finPlanform';
import { parentStartOf } from '../../tree/axialRebase';
import { findWithParent, mapTreePreserving } from '../../tree/treeWalk';
import { keyedNote, notePartName, type ImportNote, type KeyedNote, type NoteValues } from '../files/importNote';
import { SHOULDERS, builtShoulderSeed, shoulderEnd, syncAutoShoulders } from './autoShoulder';
import { syncAutoRadii } from './autoRadius';

/**
 * Every size limited by another size, and what happens when it is broken. "Typed" is what the panel does with a
 * value typed past the limit; "otherwise" is what `settleSizes` does when anything else breaks it.
 */
export type SizeRuleId = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8' | 'R9' | 'R10' | 'R11' | 'R12';
export type TypedAction = 'refuse' | 'clamp' | 'warn';
export type OtherwiseAction = 'clamp' | 'raise' | 'shrink' | 'seed' | 'settle' | 'warn';

/** A part's place in the design: the parent as already settled, and the design it belongs to. */
export interface SizeContext {
  parent: ComponentNode | null;
  tree: RocketTree;
}

/** The context of the part with this id in the design, or null when the design does not hold it. */
export function sizeContextOf(tree: RocketTree, id: string): SizeContext | null {
  for (const stage of tree.components) {
    const hit = findWithParent(stage.children ?? [], id, stage);
    if (hit) return { parent: hit.parent, tree };
  }
  return null;
}

export interface SizeLimit {
  min?: number;
  max?: number;
}

export interface SizeRule {
  id: SizeRuleId;
  /** The node keys the rule limits, per part type. */
  fields: (type: string) => readonly string[];
  types: ReadonlySet<string>;
  typed: TypedAction;
  otherwise: OtherwiseAction;
  /** The limit on one field, in node units; a rule that needs the design reads nothing without `ctx`. */
  limit?: (node: ComponentNode, field: string, ctx: SizeContext | null) => SizeLimit;
  /** The cleanup's fix for a part breaking the rule, or null when it holds. */
  settle?: (node: ComponentNode, ctx: SizeContext) => Partial<ComponentNode> | null;
}

/** A value the cleanup changed: one per part and rule. */
export interface SizeNote extends KeyedNote {
  id: string | undefined;
  rule: SizeRuleId;
}

export interface SettledSizes {
  tree: RocketTree;
  notes: SizeNote[];
}

const set = (...types: string[]): ReadonlySet<string> => new Set(types);

// The kernel's `setThickness` clamps a tube's wall to its outer radius: as thick as the radius is a solid part.
const tubeRadius = (n: ComponentNode): number => num(n, 'outerRadius', kernelDefault(n.type, 'outerRadius') ?? NaN);

const tubeWallRule: SizeRule = {
  id: 'R1',
  fields: () => ['thickness'],
  types: WALL_CLAMPED,
  typed: 'refuse',
  otherwise: 'clamp',
  limit: (n) => {
    const r = numOpt(n, 'outerRadius');
    return r === undefined ? {} : { max: r };
  },
  settle: (n) => {
    // A filled body tube is solid on purpose; its wall is not read.
    if (n.type === 'bodytube' && n['filled'] === true) return null;
    // A wall left out flies the kernel's default, held to the radius the same way.
    const wall = numOpt(n, 'thickness') ?? kernelDefault(n.type, 'thickness');
    const radius = tubeRadius(n);
    if (wall === undefined || !Number.isFinite(radius) || !(wall > radius)) return null;
    return { thickness: Math.max(radius, 0) };
  },
};

/** `SymmetricComponent.setThickness` clamps to `getMaxRadius`, the widest end. */
const widestEnd = (n: ComponentNode): number => {
  if (n.type === 'nosecone') return noseConeAftRadius(n);
  const { fore, aft } = transitionRadii(n);
  return Math.max(fore, aft);
};

const shellWallRule: SizeRule = {
  id: 'R2',
  fields: () => ['thickness'],
  types: set('nosecone', 'transition'),
  typed: 'clamp',
  otherwise: 'clamp',
  limit: (n) => ({ max: widestEnd(n) }),
  settle: (n) => {
    if (n['filled'] === true) return null;
    const wall = numOpt(n, 'thickness');
    const widest = widestEnd(n);
    return wall !== undefined && wall > widest ? { thickness: Math.max(widest, 0) } : null;
  },
};

const ringOuterRule: SizeRule = {
  id: 'R3',
  fields: () => ['outerRadius', 'innerRadius'],
  types: set('centeringring'),
  typed: 'clamp',
  otherwise: 'raise',
  // The outer radius is floored at the bore, never the bore pushed: the panel writes per keystroke.
  limit: (n, field) =>
    field === 'outerRadius' ? { min: Math.max(0, num(n, 'innerRadius')) } : { max: num(n, 'outerRadius') },
  settle: (n) => {
    const outer = numOpt(n, 'outerRadius');
    const inner = numOpt(n, 'innerRadius');
    if (outer === undefined || inner === undefined || !(inner > outer)) return null;
    // An automatic outer radius is read from the part around it, so the bore gives way; Auto stays on.
    return n['outerRadiusAuto'] === true ? { innerRadius: Math.max(outer, 0) } : { outerRadius: inner };
  },
};

const ringBoreRule: SizeRule = {
  id: 'R4',
  fields: () => ['innerRadius'],
  types: set('centeringring'),
  typed: 'warn',
  otherwise: 'warn',
};

const RB = COMPONENT_DEFAULTS.railbutton;

export const RAIL_BUTTON_FALLBACK = {
  outerDiameter: RB.outerDiameter,
  innerDiameter: RB.innerDiameter,
  height: RB.height,
  baseHeight: RB.baseHeight,
  flangeHeight: RB.flangeHeight,
  screwHeight: RB.screwHeight,
} as const;

type RailKey = keyof typeof RAIL_BUTTON_FALLBACK;

const rail = (node: ComponentNode, key: RailKey): number => num(node, key, RAIL_BUTTON_FALLBACK[key]);

const RAIL_LIMITS: Partial<Record<string, (n: ComponentNode) => SizeLimit>> = {
  outerDiameter: (n) => ({ min: Math.max(0, rail(n, 'innerDiameter')) }),
  innerDiameter: (n) => ({ max: rail(n, 'outerDiameter') }),
  height: (n) => ({ min: rail(n, 'baseHeight') + rail(n, 'flangeHeight') }),
  baseHeight: (n) => ({ max: Math.max(0, rail(n, 'height') - rail(n, 'flangeHeight')) }),
  flangeHeight: (n) => ({ max: Math.max(0, rail(n, 'height') - rail(n, 'baseHeight')) }),
};

/** Desktop loader order (`RailButtonSaver`): outer, inner, total, base, flange; do not reorder. */
export function settleRailButtonLoad(read: Partial<Record<RailKey, number>>): Record<RailKey, number> {
  let od: number = RB.outerDiameter;
  let id: number = RB.innerDiameter;
  let total: number = RB.height;
  let base: number = RB.baseHeight;
  let flange: number = RB.flangeHeight;
  if (read.outerDiameter !== undefined) {
    od = read.outerDiameter;
    id = Math.min(id, od);
  }
  if (read.innerDiameter !== undefined) id = Math.min(read.innerDiameter, od);
  if (read.height !== undefined) total = Math.max(read.height, base + flange);
  if (read.baseHeight !== undefined) base = Math.min(Math.max(read.baseHeight, 0), total - flange);
  if (read.flangeHeight !== undefined) flange = Math.min(Math.max(read.flangeHeight, 0), total - base);
  return {
    outerDiameter: od,
    innerDiameter: id,
    height: total,
    baseHeight: base,
    flangeHeight: flange,
    screwHeight: read.screwHeight ?? RB.screwHeight,
  };
}

/** The desktop loader's `RadiusRingComponent.setInnerRadius`, which raises the outer radius to a wider bore. */
export const settleRingOuterLoad = (outer: number, inner: number): number => Math.max(outer, inner);

/** `ComponentFactory`'s order, which differs from the load order above. */
function settleRailButton(node: ComponentNode): Partial<ComponentNode> | null {
  const od = rail(node, 'outerDiameter');
  const id = Math.min(rail(node, 'innerDiameter'), od);
  const total = Math.max(rail(node, 'height'), 0);
  const base = Math.min(Math.max(rail(node, 'baseHeight'), 0), total);
  const flange = Math.min(Math.max(rail(node, 'flangeHeight'), 0), total - base);
  const settled = { innerDiameter: id, height: total, baseHeight: base, flangeHeight: flange };
  const patch: Partial<Record<RailKey, number>> = {};
  for (const [k, v] of Object.entries(settled) as [RailKey, number][]) if (v !== rail(node, k)) patch[k] = v;
  return Object.keys(patch).length ? patch : null;
}

const railButtonRule: SizeRule = {
  id: 'R5',
  fields: () => Object.keys(RAIL_LIMITS),
  types: set('railbutton'),
  typed: 'clamp',
  otherwise: 'settle',
  limit: (n, field) => RAIL_LIMITS[field]?.(n) ?? {},
  settle: settleRailButton,
};

const shoulderSides = (n: ComponentNode) => SHOULDERS[n.type] ?? [];
const sideOfRadius = (n: ComponentNode, field: string) => shoulderSides(n).find((s) => s.radius === field);
const sideOfThickness = (n: ComponentNode, field: string) => shoulderSides(n).find((s) => s.thickness === field);
const hasLength = (n: ComponentNode, lengthKey: string): boolean => num(n, lengthKey, 0) > 0;

const SHOULDER_TYPES = set('nosecone', 'transition');

type ShoulderSide = ReturnType<typeof shoulderSides>[number];

/** One patch over the shoulders that have a length; a shoulder with no length is not built. */
function patchShoulders(n: ComponentNode, pick: (s: ShoulderSide) => [string, number] | null) {
  const patch: Record<string, number> = {};
  for (const s of shoulderSides(n)) {
    if (!hasLength(n, s.length)) continue;
    const entry = pick(s);
    if (entry) patch[entry[0]] = entry[1];
  }
  return Object.keys(patch).length ? patch : null;
}
const shoulderRadiusKeys = (type: string) => (SHOULDERS[type] ?? []).map((s) => s.radius);
const shoulderThicknessKeys = (type: string) => (SHOULDERS[type] ?? []).map((s) => s.thickness);

/** `Transition.setForeShoulderRadius` / `setAftShoulderRadius` hold a shoulder to its end, automatic or not. */
const shoulderEndRule: SizeRule = {
  id: 'R6',
  fields: shoulderRadiusKeys,
  types: SHOULDER_TYPES,
  typed: 'clamp',
  otherwise: 'clamp',
  limit: (n, field) => {
    const s = sideOfRadius(n, field);
    const end = s ? shoulderEnd(n, s.side) : null;
    return end === null ? {} : { max: end };
  },
  settle: (n) =>
    patchShoulders(n, (s) => {
      const radius = numOpt(n, s.radius);
      const end = shoulderEnd(n, s.side);
      return radius === undefined || end === null || !(radius > end) ? null : [s.radius, Math.max(end, 0)];
    }),
};

/** `Transition.setForeShoulderLength` seeds a shoulder with no radius, so a stored 0 flies the seed. */
const shoulderSeedRule: SizeRule = {
  id: 'R7',
  fields: shoulderRadiusKeys,
  types: SHOULDER_TYPES,
  typed: 'refuse',
  otherwise: 'seed',
  settle: (n) =>
    patchShoulders(n, (s) => {
      if (n[s.radius] !== 0) return null;
      const seed = builtShoulderSeed(n, s.side);
      return seed > 0 ? [s.radius, seed] : null;
    }),
};

const shoulderWallRule: SizeRule = {
  id: 'R8',
  fields: shoulderThicknessKeys,
  types: SHOULDER_TYPES,
  typed: 'clamp',
  otherwise: 'clamp',
  limit: (n, field) => {
    const s = sideOfThickness(n, field);
    return s ? { max: Math.max(0, num(n, s.radius, 0)) } : {};
  },
  settle: (n) =>
    patchShoulders(n, (s) => {
      const wall = numOpt(n, s.thickness);
      const radius = Math.max(0, num(n, s.radius, 0));
      return wall === undefined || !(wall > radius) ? null : [s.thickness, radius];
    }),
};

const hasTab = (n: ComponentNode) => num(n, 'tabHeight') > 0 && num(n, 'tabLength') > 0;

/** `FinSet.getMaxTabHeight`: the body's radius at both ends of the tab. */
export function tabDepthLimit(node: ComponentNode, ctx: SizeContext): number | null {
  if (!ctx.parent || !PLANAR_FIN_TYPES.has(node.type as never)) return null;
  const limit = finTabLimit(node, ctx.parent, parentStartOf(ctx.tree, ctx.parent));
  return limit !== null && Number.isFinite(limit) ? limit : null;
}

const finTabRule: SizeRule = {
  id: 'R9',
  fields: () => ['tabHeight'],
  types: PLANAR_FIN_TYPES,
  typed: 'clamp',
  otherwise: 'clamp',
  limit: (n, _field, ctx) => {
    const depth = ctx ? tabDepthLimit(n, ctx) : null;
    return depth === null ? {} : { max: depth };
  },
  settle: (n, ctx) => {
    if (!hasTab(n)) return null;
    const depth = tabDepthLimit(n, ctx);
    return depth !== null && num(n, 'tabHeight') > depth ? { tabHeight: Math.max(depth, 0) } : null;
  },
};

const tubeFinFitRule: SizeRule = {
  id: 'R10',
  fields: () => ['outerRadius', 'finCount'],
  types: set('tubefinset'),
  typed: 'warn',
  otherwise: 'warn',
};

const shapeRange = (n: ComponentNode): SizeLimit => ({ min: 0, max: shapeParamMax(nodeShape(n)) });

/** `Transition.setShapeParameter` clamps to the shape's range, which is 0 to 1 but for Haack's 1/3. */
const shapeParameterRule: SizeRule = {
  id: 'R11',
  fields: () => ['shapeParameter'],
  types: SHOULDER_TYPES,
  typed: 'clamp',
  otherwise: 'clamp',
  limit: (n) => shapeRange(n),
  settle: (n) => {
    const v = numOpt(n, 'shapeParameter');
    if (v === undefined) return null;
    const { min = 0, max = 1 } = shapeRange(n);
    const clamped = Math.min(max, Math.max(min, v));
    return clamped === v ? null : { shapeParameter: clamped };
  },
};

const INSTANCE_COUNT_TYPES = set('centeringring', 'bulkhead', 'launchlug', 'railbutton', 'podset', 'parallelstage');

/** The count a part type holds, and its range: `FinSet.setFinCount`, `ComponentFactory.MAX_LINE_COUNT`. */
function countRange(type: string, field: string): SizeLimit | null {
  if (field === 'finCount' && FIN_SET_TYPES.has(type as never)) return { min: 1, max: MAX_FIN_COUNT };
  if (field === 'lineCount' && type === 'parachute') return { min: 0, max: MAX_LINE_COUNT };
  if (field === 'instanceCount' && INSTANCE_COUNT_TYPES.has(type)) return { min: 1, max: MAX_INSTANCE_COUNT };
  if (field === 'count' && type === 'protuberance') return { min: 1, max: MAX_INSTANCE_COUNT };
  return null;
}

const COUNT_KEYS = ['finCount', 'lineCount', 'instanceCount', 'count'];

/** The fields the range rule covers for a type: its counts, a planar fin's cant and tab offset. */
const rangeFields = (type: string): string[] => [
  ...COUNT_KEYS.filter((k) => countRange(type, k) !== null),
  ...(PLANAR_FIN_TYPES.has(type as never) ? ['cant', 'tabOffset'] : []),
];

function rangeLimit(n: ComponentNode, field: string): SizeLimit {
  if (field === 'cant') return { min: -MAX_CANT, max: MAX_CANT };
  if (field === 'tabOffset') {
    const span = axialLength(n);
    return { min: -span, max: span };
  }
  return countRange(n.type, field) ?? {};
}

/** The panel's label for a field the range rule names in its note. */
const RANGE_LABELS: Record<string, string> = {
  finCount: 'finCount',
  lineCount: 'lineCount',
  instanceCount: 'instanceCount',
  count: 'bumpCount',
  cant: 'cant',
  tabOffset: 'tabOffset',
};
const rangeLabel = (type: string, field: string): string =>
  type === 'tubefinset' && field === 'finCount' ? 'tubeCount' : (RANGE_LABELS[field] ?? field);

const rangeRule: SizeRule = {
  id: 'R12',
  fields: rangeFields,
  types: new Set([...FIN_SET_TYPES, 'parachute', ...INSTANCE_COUNT_TYPES, 'protuberance']),
  typed: 'clamp',
  otherwise: 'clamp',
  limit: (n, field) => rangeLimit(n, field),
  settle: (n) => {
    const patch: Record<string, number> = {};
    for (const field of rangeFields(n.type)) {
      const v = numOpt(n, field);
      if (v === undefined) continue;
      const count = COUNT_KEYS.includes(field);
      const { min = -Infinity, max = Infinity } = rangeLimit(n, field);
      const clamped = Math.min(max, Math.max(min, count ? Math.round(v) : v));
      if (clamped !== v) patch[field] = clamped;
    }
    return Object.keys(patch).length ? patch : null;
  },
};

/** Applied in this order on each part: a shoulder is seeded, then held to its end, then its wall to it. */
export const SIZE_RULES: readonly SizeRule[] = [
  tubeWallRule,
  shellWallRule,
  ringOuterRule,
  ringBoreRule,
  railButtonRule,
  shoulderSeedRule,
  shoulderEndRule,
  shoulderWallRule,
  finTabRule,
  tubeFinFitRule,
  shapeParameterRule,
  rangeRule,
];

const rulesFor = (type: string, field: string): SizeRule[] =>
  SIZE_RULES.filter((r) => r.types.has(type) && r.fields(type).includes(field));

/** The panel's limit on a field: the tightest of the rules that clamp or refuse it. */
export function sizeLimit(node: ComponentNode, field: string, ctx: SizeContext | null = null): SizeLimit {
  let min: number | undefined;
  let max: number | undefined;
  for (const r of rulesFor(node.type, field)) {
    if (!r.limit || r.typed === 'warn') continue;
    const l = r.limit(node, field, ctx);
    if (l.min !== undefined && Number.isFinite(l.min)) min = min === undefined ? l.min : Math.max(min, l.min);
    if (l.max !== undefined && Number.isFinite(l.max)) max = max === undefined ? l.max : Math.min(max, l.max);
  }
  return { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) };
}

/** Whether any rule bounds the field in the panel. */
const hasSizeLimit = (type: string, field: string): boolean =>
  rulesFor(type, field).some((r) => r.limit !== undefined && r.typed !== 'warn');

/** A field's limits as functions of the part, for a panel row. */
export interface DimensionBounds {
  min?: (node: ComponentNode) => number;
  max?: (node: ComponentNode) => number;
}

/** The list's limits on a field as bounds; a side the rules leave open reads as infinite. */
export function sizeBounds(type: string, field: string, ctx: SizeContext | null = null): DimensionBounds | undefined {
  if (!hasSizeLimit(type, field)) return undefined;
  return {
    min: (n) => sizeLimit(n, field, ctx).min ?? -Infinity,
    max: (n) => sizeLimit(n, field, ctx).max ?? Infinity,
  };
}

/** Lower bound first, as the kernel's setters do. */
export function clampToBounds(node: ComponentNode, bounds: DimensionBounds | undefined, v: number): number {
  if (!bounds) return v;
  return clampToLimit({ min: bounds.min?.(node), max: bounds.max?.(node) }, v);
}

/** Lower bound first, as the kernel's setters do. */
export function clampToLimit(limit: SizeLimit, v: number): number {
  let out = v;
  if (limit.min !== undefined) out = Math.max(out, limit.min);
  if (limit.max !== undefined) out = Math.min(out, limit.max);
  return out;
}

/** The message key for a typed value the panel refuses, keeping the old one; null when it is taken. */
export function typedRefusal(node: ComponentNode, field: string, value: unknown, radius?: number): string | null {
  if (typeof value !== 'number') return null;
  for (const r of rulesFor(node.type, field)) {
    if (r.typed !== 'refuse') continue;
    // A wall that leaves less than the least bore would fly as a rod.
    if (r.id === 'R1' && wallLeavesNoBore(node, radius ?? tubeRadius(node), value)) return 'prop.wallLeavesNoBore';
    // The kernel ignores a 0 shoulder diameter beside a length and flies its own.
    if (
      r.id === 'R7' &&
      value === 0 &&
      shoulderSides(node).some((s) => s.radius === field && hasLength(node, s.length))
    )
      return 'prop.shoulderNeedsDiameter';
  }
  return null;
}

const NOTE_KEYS: Record<SizeRuleId, string> = {
  R1: 'sizeNote.tubeWall',
  R2: 'sizeNote.shellWall',
  R3: 'sizeNote.ringOuter',
  R4: '',
  R5: 'sizeNote.railButton',
  R6: 'sizeNote.shoulderEnd',
  R7: 'sizeNote.shoulderSeed',
  R8: 'sizeNote.shoulderWall',
  R9: 'sizeNote.finTab',
  R10: '',
  R11: 'sizeNote.shapeParameter',
  R12: 'sizeNote.range',
};

function noteOf(rule: SizeRule, node: ComponentNode, patch: Partial<ComponentNode>): SizeNote {
  const values: NoteValues = { part: notePartName(node) };
  let key = NOTE_KEYS[rule.id];
  if (rule.id === 'R3' && 'innerRadius' in patch) key = 'sizeNote.ringBore';
  if (rule.id === 'R12') {
    const field = Object.keys(patch)[0] ?? '';
    values['field'] = { key: `prop.${rangeLabel(node.type, field)}` };
  }
  return { id: typeof node.id === 'string' ? node.id : undefined, rule: rule.id, key, values };
}

/** One pass of every rule over the design, parents before children. */
function settlePass(tree: RocketTree): SettledSizes {
  const notes: SizeNote[] = [];
  const components = mapTreePreserving(
    tree.components,
    (n, { parent }) => {
      let node = n;
      for (const rule of SIZE_RULES) {
        if (!rule.settle || !rule.types.has(node.type)) continue;
        const patch = rule.settle(node, { parent, tree });
        if (!patch) continue;
        notes.push(noteOf(rule, node, patch));
        node = { ...node, ...patch };
        // A part resized off its catalog row no longer is that row.
        if (node['preset'] !== undefined) {
          node = { ...node };
          delete node['preset'];
        }
      }
      return node;
    },
    'pre',
  );
  return { tree: components === tree.components ? tree : { ...tree, components }, notes };
}

// A wall made solid can close the bore a part inside reads its automatic radius from, so the radii resolve again.
const MAX_PASSES = 4;

const noteKey = (n: SizeNote) => `${n.id ?? ''}|${n.key}|${JSON.stringify(n.values ?? {})}`;

/** `settleSizes` on a design just read from a file, its notes added to the file's. */
export function settleImported(tree: RocketTree, notes: ImportNote[]): RocketTree {
  const settled = settleSizes(tree);
  for (const n of settled.notes) notes.push(keyedNote(n.key, n.values));
  return settled.tree;
}

/** Notes still shown, then the new ones: a new note on the same part and value replaces the old. */
export function withSizeNotes(shown: readonly SizeNote[], added: readonly SizeNote[]): SizeNote[] {
  if (!added.length) return shown as SizeNote[];
  const replaced = new Set(added.map(noteKey));
  return [...shown.filter((n) => !replaced.has(noteKey(n))), ...added];
}

/**
 * Applies every rule to a design whose automatic radii are resolved, and returns it with a note per value changed.
 * Returns the same tree when every size already holds.
 */
export function settleSizes(tree: RocketTree): SettledSizes {
  let current = withFairingEnds(tree);
  const notes: SizeNote[] = [];
  const seen = new Set<string>();
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const settled = settlePass(current);
    if (settled.tree === current) break;
    for (const n of settled.notes) {
      const k = noteKey(n);
      if (seen.has(k)) continue;
      seen.add(k);
      notes.push(n);
    }
    current = syncAutoShoulders(syncAutoRadii(settled.tree));
  }
  return { tree: current, notes };
}
