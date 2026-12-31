import type { ComponentNode, FlightSummary, MotorSpec, RocketTree, StaticInfo } from '../../engine/types';
import { stageNodes } from '../../tree/treeWalk';
import { effectiveDeployment, flyingNodes, type FlightConfig } from './flightConfigs';
import { seatedMotors } from './powerClass';
import { chargeRows, deviceRoles, type ChargeRole, type ChargeRow } from './recoveryCharges';
import { isRecoveryDevice } from '../../tree/componentKinds';
import { specStats } from '../motors/specStats';
import { impulseClass } from '../motors/motorCombine';
import { PLUGGED_DELAY } from '../../engine/types';
import type { LaunchConditions } from '../design/orkTree';
import { str } from '../../tree/nodeProps';
import { engineTree } from '../design/engineTree';

export interface LaunchMotor {
  stageIndex: number;
  stageName: string;
  mount: { name: string; type: string };
  spec: MotorSpec;
  count: number;
  /** One motor's, N·s. */
  impulseNs: number;
  impulseClass: string;
  delayS: number | null;
}

export interface LaunchDevice {
  stageIndex: number;
  stageName: string;
  node: ComponentNode;
  role: ChargeRole;
  deployEvent: string;
  deployAltitudeM: number;
  deployDelayS: number;
  diameterM: number | null;
}

export type CertLevel = 0 | 1 | 2 | 3;

export interface LaunchDocs {
  designName: string;
  simName: string;
  configName: string;
  outdated: boolean;
  /** Null when the simulation flies a configuration other than the one built. */
  info: StaticInfo | null;
  motors: LaunchMotor[];
  /** N·s, counting copies. */
  installedImpulseNs: number;
  installedClass: string;
  certLevel: CertLevel;
  flight: FlightSummary | null;
  /** The flight stopped while still climbing: its altitude is only the highest point recorded. */
  highestRecorded: boolean;
  launch: Pick<LaunchConditions, 'launchRodLengthM' | 'launchRodAngleDeg' | 'windAverage'>;
  devices: LaunchDevice[];
  charges: ChargeRow[];
}

// NAR and Tripoli rate clusters and staged rockets by total installed impulse, not per motor.
export function certLevel(installedNs: number): CertLevel {
  if (installedNs <= 160) return 0;
  if (installedNs <= 640) return 1;
  if (installedNs <= 5120) return 2;
  return 3;
}

export interface LaunchDocsInput {
  designName: string;
  simName: string;
  configName: string;
  outdated: boolean;
  tree: RocketTree;
  config: FlightConfig;
  info: StaticInfo | null;
  flight: FlightSummary | null;
  highestRecorded?: boolean;
  launch: LaunchConditions;
}

export function launchDocs(input: LaunchDocsInput): LaunchDocs {
  const { config } = input;
  // What flies: an ignored part and its motors, devices and charges are not in the build.
  const tree = engineTree(input.tree, 'flight');
  const grounded = new Set(config.grounded ?? []);
  const flying = stageNodes(tree)
    .map((stage, stageIndex) => ({ stage, stageIndex }))
    .filter(({ stage }) => !grounded.has(stage.id as string));

  // By mount: mounts flying the same motor can share one spec object.
  const copies = new Map(seatedMotors(tree, config).map((s) => [s.mountId, s.count]));

  const motors: LaunchMotor[] = [];
  for (const { stage, stageIndex } of flying) {
    for (const mount of flyingNodes([stage], config, (n) => n.motorMount === true)) {
      const seated = config.motors[mount.id as string];
      if (!seated) continue;
      const impulseNs = specStats(seated.spec).impulse;
      motors.push({
        stageIndex,
        stageName: str(stage, 'name'),
        mount: { name: str(mount, 'name'), type: mount.type },
        spec: seated.spec,
        count: copies.get(mount.id as string) ?? 1,
        impulseNs,
        impulseClass: impulseClass(impulseNs),
        delayS: seated.spec.ejectionDelay >= PLUGGED_DELAY ? null : seated.spec.ejectionDelay,
      });
    }
  }
  const installedImpulseNs = motors.reduce((sum, m) => sum + m.impulseNs * m.count, 0);

  const roles = deviceRoles(tree);
  const devices: LaunchDevice[] = [];
  for (const { stage, stageIndex } of flying) {
    for (const node of flyingNodes([stage], config, (n) => isRecoveryDevice(n.type))) {
      const d = effectiveDeployment(config, node);
      const diameter = node['diameter'];
      devices.push({
        stageIndex,
        stageName: str(stage, 'name'),
        node,
        role: roles.get(node.id as string) ?? 'main',
        deployEvent: d.deployEvent,
        deployAltitudeM: d.deployAltitude,
        deployDelayS: d.deployDelay,
        diameterM: node.type === 'parachute' && typeof diameter === 'number' ? diameter : null,
      });
    }
  }

  // A grounded booster's bays stay on the pad.
  const flyingTubes = new Set(flyingNodes(tree.components, config, (n) => n.type === 'bodytube').map((n) => n.id));

  return {
    designName: input.designName,
    simName: input.simName,
    configName: input.configName,
    outdated: input.outdated,
    info: input.info,
    motors,
    installedImpulseNs,
    installedClass: impulseClass(installedImpulseNs),
    certLevel: certLevel(installedImpulseNs),
    flight: input.flight,
    highestRecorded: input.highestRecorded === true,
    launch: {
      launchRodLengthM: input.launch.launchRodLengthM,
      launchRodAngleDeg: input.launch.launchRodAngleDeg,
      windAverage: input.launch.windAverage,
    },
    devices,
    charges: chargeRows(tree).filter((r) => flyingTubes.has(r.tubeId)),
  };
}
