import { describe, it, expect } from 'vitest';
import { C6 } from '../../../src/engine/api';
import { newFlightConfig, type FlightConfig } from '../../../src/services/flight/flightConfigs';
import { stageNozzleMotors } from '../../../src/services/motors/stageNozzleMotors';
import type { ComponentNode, MotorSpec, RocketTree } from '../../../src/engine/types';

const node = (o: object) => o as unknown as ComponentNode;
const mount = (id: string, o: object = {}) => node({ type: 'innertube', id, name: id, motorMount: true, ...o });
const a: MotorSpec = { ...C6, designation: 'A' };
const b: MotorSpec = { ...C6, designation: 'B' };
const empty: MotorSpec = { ...C6, designation: 'E', times: [], thrusts: [] };

// The sustainer holds two mounts, one ignored, and a booster pod of its own; the booster stage holds one.
const sustainer = node({
  type: 'stage',
  id: 'sustainer',
  children: [
    node({
      type: 'bodytube',
      id: 'sb',
      children: [
        mount('core'),
        mount('side', { ignored: true }),
        node({ type: 'parallelstage', id: 'pod', children: [mount('pod-motor')] }),
      ],
    }),
  ],
});
const booster = node({
  type: 'stage',
  id: 'booster',
  children: [node({ type: 'bodytube', id: 'bb', children: [mount('bottom')] })],
});
const tree = { components: [sustainer, booster] } as unknown as RocketTree;

const config = (o: Partial<FlightConfig> = {}, core: MotorSpec = a): FlightConfig => ({
  ...newFlightConfig({ core: { spec: core }, side: { spec: b }, 'pod-motor': { spec: b }, bottom: { spec: b } }),
  ...o,
});

describe('stageNozzleMotors', () => {
  it("lists the stage's own flying motors, not an ignored mount's or a booster pod's", () => {
    expect(stageNozzleMotors(tree, config(), sustainer)).toEqual([a]);
    expect(stageNozzleMotors(tree, config(), booster)).toEqual([b]);
  });

  it('drops a motor with no usable curve', () => {
    expect(stageNozzleMotors(tree, config({}, empty), sustainer)).toEqual([]);
  });

  it('drops every motor of a grounded stage', () => {
    expect(stageNozzleMotors(tree, config({ grounded: ['booster'] }), booster)).toEqual([]);
    expect(stageNozzleMotors(tree, config({ grounded: ['booster'] }), sustainer)).toEqual([a]);
  });
});
