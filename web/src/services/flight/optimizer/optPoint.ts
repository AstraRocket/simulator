import { buildConfiguredRocket } from '../../design/buildRocket';
import type { SimPayload } from '../../../engine/simProtocol';
import { domainDistance, flightFigures, type OptPoint, type StabilityLimits } from './optGoals';

export interface OptPointPayload extends SimPayload {
  limits: StabilityLimits | null;
  /** False for a stability goal: desktop's `StabilityParameter` flies nothing. */
  fly: boolean;
}

/** Desktop checks the limits before flying, so a point outside them costs no flight. */
export function evaluateOptPoint(p: OptPointPayload): OptPoint {
  // The design panel's readout: a static build (base drag hack cone included) with the run's Rogers setting.
  // The kernel default is the worker's own, never the main thread's, so the setting comes from the options.
  const hack = p.tree.baseDragHack === true;
  const read = buildConfiguredRocket(p.tree, p.config, hack ? 'static' : 'flight');
  // Omitted follows the kernel default, as `simulate` does.
  if (p.options.rogersKbf !== undefined) read.setRogersKbf(p.options.rogersKbf);
  if (p.options.supersonicAero !== undefined) read.setSupersonicAero(p.options.supersonicAero);
  if (p.options.stubbyNoseFloor !== undefined) read.setStubbyNoseFloor(p.options.stubbyNoseFloor);
  const info = read.staticInfo();
  const st = { cp: info.cp, cg: info.cg, calibers: info.stabilityCalibers };
  const distance = domainDistance(p.limits, st);
  if (!p.fly || !(distance <= 0)) return { static: st, distance, figures: null };
  // A flight never carries the cone; building again voids `read`.
  const design = hack ? buildConfiguredRocket(p.tree, p.config, 'flight') : read;
  return { static: st, distance, figures: flightFigures(design.simulate(p.options)) };
}
