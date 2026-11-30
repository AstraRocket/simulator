import type { ComponentNode, MotorSpec } from '../../src/engine/openRocketEngine';
import { C6 } from '../../src/engine/api';
import { defaultRocketTree } from '../../src/services/design/defaultRocket';
import { addChild, removeNode } from '../../src/services/design/treeEdit';
import { newFlightConfig, type FlightConfig } from '../../src/services/flight/flightConfigs';
import { CHARGE_TYPE } from '../../src/services/flight/recoveryCharges';

// One motor of 128 N average: high power on its own.
export const H: MotorSpec = {
  designation: 'H128',
  manufacturer: 'AeroTech',
  diameter: 0.029,
  length: 0.194,
  times: [0, 0.01, 1, 1.01],
  thrusts: [0, 128, 128, 0],
  masses: [0.2, 0.2, 0.1, 0.1],
  cgX: 0.1,
  ejectionDelay: 6,
};

export const SIDE = 'side';

/** A second mount in the body, ignored, holding a chute and a charge. */
const sideMount: ComponentNode = {
  type: 'innertube',
  id: SIDE,
  name: 'Side mount',
  motorMount: true,
  length: 0.1,
  outerRadius: 0.008,
  outerRadiusAuto: false,
  thickness: 0.0005,
  position: { method: 'top', offset: 0 },
  ignored: true,
  children: [
    { type: 'parachute', id: 'side-chute', name: 'Side chute', diameter: 0.5, length: 0.02, deployEvent: 'apogee' },
    { type: 'masscomponent', id: 'side-charge', name: 'Main charge', mass: 0.001, massComponentType: CHARGE_TYPE },
  ],
};

export const base = defaultRocketTree();
export const withSide = addChild(base, 'body', sideMount);
export const flownTree = removeNode(withSide, SIDE);
export const config: FlightConfig = newFlightConfig({ mount: { spec: C6 }, [SIDE]: { spec: H } });

/** The motor burned to nothing: all of its loaded mass is propellant. */
export const spent = (spec: MotorSpec): MotorSpec => ({
  ...spec,
  masses: spec.masses.map((m, i, all) => (i === all.length - 1 ? 0 : m)),
});
