import type { ComponentType } from '../engine/types';

export type ComponentKind =
  | 'stage'
  | 'chain'
  /** OpenRocket's `instanceof FinSet`. */
  | 'planarfin'
  /** `TubeFinSet extends Tube`: no planform. */
  | 'tubefin'
  | 'internal'
  | 'external'
  | 'recovery'
  | 'mass'
  | 'assembly';

export const COMPONENT_KIND = {
  stage: 'stage',
  nosecone: 'chain',
  transition: 'chain',
  bodytube: 'chain',
  trapezoidfinset: 'planarfin',
  ellipticalfinset: 'planarfin',
  freeformfinset: 'planarfin',
  tubefinset: 'tubefin',
  innertube: 'internal',
  tubecoupler: 'internal',
  centeringring: 'internal',
  bulkhead: 'internal',
  engineblock: 'internal',
  launchlug: 'external',
  railbutton: 'external',
  // The kernel models it as a mass component, but it rides on the surface.
  fairing: 'external',
  // mmrocket-sim's drag bump (a raceway, a camera, a launch shoe): drag and mass only.
  protuberance: 'external',
  parachute: 'recovery',
  streamer: 'recovery',
  shockcord: 'recovery',
  masscomponent: 'mass',
  podset: 'assembly',
  parallelstage: 'assembly',
} as const satisfies Record<ComponentType, ComponentKind>;

export type TypesOfKind<K extends ComponentKind> = {
  [T in ComponentType]: (typeof COMPONENT_KIND)[T] extends K ? T : never;
}[ComponentType];

export type ChainType = TypesOfKind<'chain'>;
export type AssemblyType = TypesOfKind<'assembly'>;
export type PlanarFinSetType = TypesOfKind<'planarfin'>;
export type FinSetType = TypesOfKind<'planarfin' | 'tubefin'>;

export function typesOfKind<K extends ComponentKind>(...kinds: K[]): ReadonlySet<TypesOfKind<K>> {
  const wanted = new Set<ComponentKind>(kinds);
  const out = new Set<TypesOfKind<K>>();
  for (const [type, kind] of Object.entries(COMPONENT_KIND) as [ComponentType, ComponentKind][]) {
    if (wanted.has(kind)) out.add(type as TypesOfKind<K>);
  }
  return out;
}

/** Their own `position` is not used for layout. */
export const CHAIN_TYPES: ReadonlySet<ChainType> = typesOfKind('chain');

export const ASSEMBLY_TYPES: ReadonlySet<AssemblyType> = typesOfKind('assembly');

export const PLANAR_FIN_TYPES: ReadonlySet<PlanarFinSetType> = typesOfKind('planarfin');

export const FIN_SET_TYPES: ReadonlySet<FinSetType> = typesOfKind('planarfin', 'tubefin');

export const MASS_OBJECT_TYPES: ReadonlySet<TypesOfKind<'recovery' | 'mass'>> = typesOfKind('recovery', 'mass');

/** The kernel's `ExternalComponent`s. A fairing is not one: it is built as a mass component. */
export const EXTERNAL_COMPONENT_TYPES: ReadonlySet<ComponentType> = new Set<ComponentType>([
  ...CHAIN_TYPES,
  ...FIN_SET_TYPES,
  'launchlug',
  'railbutton',
]);

export const isChainType = (type: string): type is ChainType => (CHAIN_TYPES as ReadonlySet<string>).has(type);

/** Roll is in radians. */
export function rollAngleKey(type: string): 'rotation' | 'angleOffset' | undefined {
  if ((FIN_SET_TYPES as ReadonlySet<string>).has(type)) return 'rotation';
  if (type === 'launchlug' || type === 'railbutton' || (ASSEMBLY_TYPES as ReadonlySet<string>).has(type)) {
    return 'angleOffset';
  }
  return undefined;
}

/** Defaults as `ComponentFactory`: pi for lugs and rail buttons, else 0. Unclamped. */
export function rollAngleOf(node: { type: string; [key: string]: unknown }): number | undefined {
  const key = rollAngleKey(node.type);
  if (!key) return undefined;
  const v = node[key];
  if (typeof v === 'number') return v;
  return node.type === 'launchlug' || node.type === 'railbutton' ? Math.PI : 0;
}

export function isAxial(type: string): boolean {
  return isChainType(type);
}

/** Kernel `isCompatible` rules: looser fails to build, tighter rejects desktop files. A `fairing` is built as a mass component. */
const INTERNAL: ReadonlySet<string> = new Set([
  'innertube',
  'tubecoupler',
  'centeringring',
  'bulkhead',
  'engineblock',
  'parachute',
  'streamer',
  'shockcord',
  'masscomponent',
  'fairing',
  'protuberance',
]);
const BODY: ReadonlySet<string> = new Set(['nosecone', 'bodytube', 'transition'] satisfies ChainType[]);
const ON_BODY: ReadonlySet<string> = new Set([...EXTERNAL_COMPONENT_TYPES].filter((t) => !BODY.has(t)));
const ALL_TYPES: readonly ComponentType[] = [
  'stage',
  ...BODY,
  ...ON_BODY,
  ...INTERNAL,
  'podset',
  'parallelstage',
] as ComponentType[];

export function canHost(parentType: string, childType: string): boolean {
  switch (parentType) {
    case 'rocket':
      return childType === 'stage';
    case 'stage':
    case 'parallelstage':
    case 'podset':
      return BODY.has(childType);
    case 'bodytube':
      return (
        childType === 'podset' || childType === 'parallelstage' || INTERNAL.has(childType) || ON_BODY.has(childType)
      );
    // Transition.isCompatible (inherited by NoseCone).
    case 'transition':
    case 'nosecone':
      return INTERNAL.has(childType) || childType === 'freeformfinset';
    case 'innertube':
    case 'tubecoupler':
    case 'masscomponent':
      return INTERNAL.has(childType);
    default:
      return false;
  }
}

export function allowedChildren(parentType: string | undefined): ComponentType[] {
  const parent = parentType ?? 'stage';
  return ALL_TYPES.filter((type) => canHost(parent, type));
}

const CATALOG_TYPES: ReadonlySet<string> = new Set([
  'nosecone',
  'bodytube',
  'transition',
  'innertube',
  'tubecoupler',
  'centeringring',
  'bulkhead',
  'engineblock',
  'launchlug',
  'parachute',
  'streamer',
  'railbutton',
]);
export function hasCatalog(type: string): boolean {
  return CATALOG_TYPES.has(type);
}

const MATERIAL_TYPES: ReadonlySet<string> = new Set([
  'nosecone',
  'bodytube',
  'transition',
  // Not 'fairing': `writeFairing` has no <material>, so a material would be lost.
  'trapezoidfinset',
  'ellipticalfinset',
  'freeformfinset',
  'tubefinset',
  'innertube',
  'tubecoupler',
  'centeringring',
  'bulkhead',
  'engineblock',
  'launchlug',
  'railbutton',
]);
export function hasMaterial(type: string): boolean {
  return MATERIAL_TYPES.has(type);
}

export function isRecoveryDevice(type: string): boolean {
  return type === 'parachute' || type === 'streamer';
}
