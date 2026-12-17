import type { ComponentNode } from '../../engine/types';
import { numOpt, str } from '../../tree/nodeProps';
import { KERNEL_FINISHES } from '../../tree/kernelDefaults';

/** On an external part: a typed surface roughness, m, which only the Astra engine flies. `finish` stays the nearest one. */
export const ROUGHNESS_KEY = 'roughness';

/** µm, of `ExternalComponent.Finish`. */
const FINISH_ROUGHNESS: Readonly<Record<string, number>> = {
  rough: 500,
  roughunfinished: 250,
  unfinished: 150,
  normal: 60,
  smooth: 20,
  optimum: 5,
  polished: 2,
  finishpolished: 0.5,
  mirror: 0,
};

/** µm: the roughest finish's, and the kernel's limit. */
export const MAX_ROUGHNESS_UM = 500;

const UM_PER_M = 1e6;

/** The typed roughness in m, when the part has one the kernel takes. */
export function roughnessOf(node: ComponentNode): number | undefined {
  const v = numOpt(node, ROUGHNESS_KEY);
  return v !== undefined && v >= 0 && v <= MAX_ROUGHNESS_UM / UM_PER_M ? v : undefined;
}

/** The surface's roughness in µm, typed or its finish's. */
export function roughnessUm(node: ComponentNode): number {
  const typed = roughnessOf(node);
  if (typed !== undefined) return Number((typed * UM_PER_M).toPrecision(12));
  return FINISH_ROUGHNESS[str(node, 'finish', 'normal')] ?? FINISH_ROUGHNESS['normal']!;
}

/** The finish closest in roughness; the rougher of two as close. */
export function nearestFinish(um: number): string {
  const gap = (f: string) => Math.abs(FINISH_ROUGHNESS[f]! - um);
  return KERNEL_FINISHES.reduce((best, f) => (gap(f) < gap(best) ? f : best));
}

/** Types a roughness in µm. The finish follows, for OpenRocket's engine and every file that holds only a finish. */
export function roughnessPatch(um: number): Partial<ComponentNode> {
  const held = Math.min(MAX_ROUGHNESS_UM, Math.max(0, um));
  return { [ROUGHNESS_KEY]: held / UM_PER_M, finish: nearestFinish(held) };
}

/** Picks a finish, which a typed roughness gives way to. */
export const finishPatch = (finish: string): Partial<ComponentNode> => ({ finish, [ROUGHNESS_KEY]: undefined });
