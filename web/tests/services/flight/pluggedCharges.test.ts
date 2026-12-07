import { describe, it, expect } from 'vitest';
import { C6 } from '../../../src/engine/api';
import { newFlightConfig, type FlightConfig } from '../../../src/services/flight/flightConfigs';
import { pluggedDependents, pluggedFindings } from '../../../src/services/flight/pluggedCharges';
import {
  PLUGGED_DELAY,
  type ComponentNode,
  type FlightEvent,
  type FlightResult,
  type MotorSpec,
  type RocketTree,
} from '../../../src/engine/types';

const node = (o: object) => o as unknown as ComponentNode;
const plugged: MotorSpec = { ...C6, ejectionDelay: PLUGGED_DELAY };
const delayed: MotorSpec = { ...C6, ejectionDelay: 5 };
const mount = (id: string) => node({ type: 'innertube', id, name: id, motorMount: true });
const chute = (id: string, o: object = {}) => node({ type: 'parachute', id, name: id, ...o });

// Two core stages: the sustainer's chute and motor, the booster's chute and motor.
const tree = {
  components: [
    node({
      type: 'stage',
      id: 'sustainer',
      children: [node({ type: 'bodytube', id: 'sb', children: [mount('top'), chute('main')] })],
    }),
    node({
      type: 'stage',
      id: 'booster',
      children: [node({ type: 'bodytube', id: 'bb', children: [mount('bottom'), chute('drogue')] })],
    }),
  ],
} as unknown as RocketTree;

const config = (top: MotorSpec, bottom: MotorSpec, o: Partial<FlightConfig> = {}): FlightConfig => ({
  ...newFlightConfig({ top: { spec: top }, bottom: { spec: bottom } }),
  ...o,
});

const kinds = (deps: ReturnType<typeof pluggedDependents>) => deps.map((d) => `${d.kind}:${d.part.id}`);

const result = (events: FlightEvent[]): FlightResult =>
  ({ events, series: { time: [] }, summary: {} }) as unknown as FlightResult;

describe('pluggedDependents', () => {
  it('finds nothing when every motor has a charge', () => {
    expect(pluggedDependents(tree, config(delayed, delayed))).toEqual([]);
  });

  it('names a chute on the ejection charge of a plugged motor in its own stage', () => {
    expect(kinds(pluggedDependents(tree, config(plugged, delayed)))).toEqual(['device:main']);
  });

  it('names the upper stage that lights on a plugged lower stage, and the lower chute', () => {
    const deps = pluggedDependents(tree, config(delayed, plugged));
    expect(kinds(deps)).toEqual(['device:drogue', 'ignition:top']);
    expect(deps[1]!.plugged.map((m) => m.id)).toEqual(['bottom']);
  });

  it('leaves out a chute set to apogee and an upper motor set to burnout', () => {
    const cfg = config(delayed, plugged, {
      deployments: { drogue: { deployEvent: 'apogee' } },
      motors: { top: { spec: delayed, ignitionEvent: 'burnout' }, bottom: { spec: plugged } },
    });
    expect(pluggedDependents(tree, cfg)).toEqual([]);
  });

  it('counts a stage as plugged only when every motor in it is', () => {
    const cluster = {
      components: [
        node({
          type: 'stage',
          id: 's',
          children: [node({ type: 'bodytube', id: 'b', children: [mount('a'), mount('c'), chute('main')] })],
        }),
      ],
    } as unknown as RocketTree;
    const one = newFlightConfig({ a: { spec: plugged }, c: { spec: delayed } });
    const both = newFlightConfig({ a: { spec: plugged }, c: { spec: plugged } });
    expect(pluggedDependents(cluster, one)).toEqual([]);
    expect(kinds(pluggedDependents(cluster, both))).toEqual(['device:main']);
  });

  it('keeps a pod chute to the pod motors, as an ejection charge pressurizes its own assembly only', () => {
    const pods = {
      components: [
        node({
          type: 'stage',
          id: 's',
          children: [
            node({
              type: 'bodytube',
              id: 'b',
              children: [
                mount('core'),
                chute('main'),
                node({
                  type: 'podset',
                  id: 'pod',
                  children: [node({ type: 'bodytube', id: 'pb', children: [mount('side'), chute('pod-chute')] })],
                }),
              ],
            }),
          ],
        }),
      ],
    } as unknown as RocketTree;
    const cfg = newFlightConfig({ core: { spec: delayed }, side: { spec: plugged } });
    expect(kinds(pluggedDependents(pods, cfg))).toEqual(['device:pod-chute']);
  });
});

describe('pluggedFindings', () => {
  const cfg = config(delayed, plugged);

  it('reports only what the flight shows did not fire', () => {
    const deps = pluggedFindings(tree, cfg, result([{ type: 'IGNITION', time: 0, sourceId: 'bottom' }]));
    expect(kinds(deps)).toEqual(['device:drogue', 'ignition:top']);
    const fired = pluggedFindings(
      tree,
      cfg,
      result([
        { type: 'IGNITION', time: 0, sourceId: 'bottom' },
        { type: 'IGNITION', time: 3, sourceId: 'top' },
        { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 9, sourceId: 'drogue' },
      ]),
    );
    expect(fired).toEqual([]);
  });

  it('reports nothing for a result from a file, whose events have no ids', () => {
    expect(pluggedFindings(tree, cfg, result([{ type: 'IGNITION', time: 0, source: 'bottom' }]))).toEqual([]);
  });
});
