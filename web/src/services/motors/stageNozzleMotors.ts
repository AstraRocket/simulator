import type { ComponentNode, MotorSpec, RocketTree } from '../../engine/types';
import { flyingMounts, type FlightConfig } from '../flight/flightConfigs';
import { hasUsableCurve } from './motorCurve';

/** The mounts a stage's own nozzle exit covers: a booster or nested stage inside it has its own. */
function stageMounts(stage: ComponentNode): ComponentNode[] {
  const out: ComponentNode[] = [];
  const walk = (nodes: readonly ComponentNode[] | undefined) => {
    for (const n of nodes ?? []) {
      if (n.type === 'stage' || n.type === 'parallelstage') continue;
      if (n.motorMount === true) out.push(n);
      walk(n.children);
    }
  };
  walk(stage.children);
  return out;
}

/**
 * The motors a stage's nozzle exit applies to in this configuration, as `designSetup` sends them to the engine: a
 * grounded or ignored mount, an empty one, or a motor with no usable curve does not fly.
 */
export function stageNozzleMotors(tree: RocketTree, config: FlightConfig, stage: ComponentNode): MotorSpec[] {
  const flying = new Set(flyingMounts(tree, config).map((m) => m.id));
  return stageMounts(stage).flatMap((m) => {
    const spec = config.motors[m.id as string]?.spec;
    return spec && flying.has(m.id) && hasUsableCurve(spec) ? [spec] : [];
  });
}
