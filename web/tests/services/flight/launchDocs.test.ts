import { describe, it, expect } from 'vitest';
import { linkNamedCharges } from '../../../src/services/flight/chargeLegacy';
import { certLevel, launchDocs, type LaunchDocs } from '../../../src/services/flight/launchDocs';
import type { FlightConfig } from '../../../src/services/flight/flightConfigs';
import type { LaunchConditions } from '../../../src/services/design/orkTree';
import { PLUGGED_DELAY } from '../../../src/engine/types';
import type { FlightSummary, MotorSpec, RocketTree, StaticInfo } from '../../../src/engine/types';

const motor = (thrust: number, ejectionDelay: number): MotorSpec =>
  ({
    designation: 'H128',
    code: 'H128W',
    manufacturer: 'AeroTech',
    diameter: 0.029,
    length: 0.194,
    times: [0, 0.01, 1, 1.01],
    thrusts: [0, thrust, thrust, 0],
    masses: [0.2, 0.2, 0.1, 0.1],
    cgX: 0.1,
    ejectionDelay,
  }) as MotorSpec;

const tree = {
  name: 'R',
  components: [
    {
      id: 'sus',
      type: 'stage',
      name: 'Sustainer',
      children: [
        {
          id: 'body',
          type: 'bodytube',
          name: 'Body',
          length: 0.6,
          outerRadius: 0.03,
          thickness: 0.001,
          motorMount: true,
          children: [
            {
              id: 'chute',
              type: 'parachute',
              name: 'Main chute',
              diameter: 0.9,
              deployEvent: 'altitude',
              deployAltitude: 150,
              length: 0.05,
            },
          ],
        },
      ],
    },
  ],
} as unknown as RocketTree;

const info = { length: 0.9, refDiameter: 0.06, mass: 1.2, cg: 0.5, cp: 0.62, stabilityCalibers: 2 } as StaticInfo;
const launch = { launchRodLengthM: 1.8, launchRodAngleDeg: 5, windAverage: 3 } as LaunchConditions;
const flight = {
  maxAltitude: 410,
  maxVelocity: 95,
  maxMachNumber: 0.28,
  timeToApogee: 9.5,
  flightTime: 60,
  groundHitVelocity: 5,
  launchRodVelocity: 17,
  deploymentVelocity: 12,
  optimumDelay: 7.6,
} as FlightSummary;

const docsFor = (spec: MotorSpec, over: Partial<FlightConfig> = {}): LaunchDocs =>
  launchDocs({
    designName: 'Rocket',
    simName: 'Sim 1',
    configName: 'H128W-8',
    outdated: false,
    tree,
    config: { id: 'c', motors: { body: { spec } }, ...over } as unknown as FlightConfig,
    info,
    flight,
    launch,
  });

describe('the certification a flight needs', () => {
  it('follows the total impulse on the pad', () => {
    expect([100, 160, 161, 640, 641, 5120, 5121].map(certLevel)).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });
});

describe('the launch documents', () => {
  it('reads the motor, its delay and its class, and the certification it needs', () => {
    const docs = docsFor(motor(300, 8));
    expect(docs.motors.map((m) => [m.stageName, m.delayS, m.impulseClass, m.count])).toEqual([
      ['Sustainer', 8, 'H', 1],
    ]);
    expect(docs.certLevel).toBe(1);
  });

  it('calls a motor flown plugged plugged', () => {
    expect(docsFor(motor(300, PLUGGED_DELAY)).motors[0]!.delayS).toBeNull();
  });

  it('reads when each device opens on this flight, the configuration over the design', () => {
    expect(docsFor(motor(300, 8)).devices.map((d) => [d.deployEvent, d.deployAltitudeM, d.diameterM])).toEqual([
      ['altitude', 150, 0.9],
    ]);
    const over = docsFor(motor(300, 8), { deployments: { chute: { deployAltitude: 200 } } } as Partial<FlightConfig>);
    expect(over.devices[0]!.deployAltitudeM).toBe(200);
  });

  it('counts each mount once when two mounts share one motor object', () => {
    // A loaded `.ork` hands one cached spec to every mount flying the same motor.
    const spec = motor(300, 8);
    const tube = (id: string) => ({ id, type: 'innertube', name: id, motorMount: true });
    const twin = {
      name: 'R',
      components: [{ id: 'sus', type: 'stage', name: 'Sustainer', children: [tube('a'), tube('b')] }],
    } as unknown as RocketTree;
    const docs = launchDocs({
      designName: 'Rocket',
      simName: 'Sim 1',
      configName: 'Twin',
      outdated: false,
      tree: twin,
      config: { id: 'c', motors: { a: { spec }, b: { spec } } } as unknown as FlightConfig,
      info,
      flight,
      launch,
    });
    expect(docs.motors.map((m) => m.count)).toEqual([1, 1]);
    // 300 N·s each: the thrust curve's area.
    expect(docs.motors[0]!.impulseNs).toBeCloseTo(300, 6);
    expect(docs.installedImpulseNs).toBeCloseTo(600, 6);
    expect(docs.installedClass).toBe('I');
    expect(docs.certLevel).toBe(1);
  });

  it('leaves out a stage the configuration grounds', () => {
    const docs = docsFor(motor(300, 8), { grounded: ['sus'] });
    expect(docs.motors).toEqual([]);
    expect(docs.devices).toEqual([]);
  });

  it('leaves out a booster the configuration grounds, its motors and its recovery gear', () => {
    const booster = {
      id: 'pods',
      type: 'parallelstage',
      name: 'Boosters',
      instanceCount: 2,
      children: [
        {
          id: 'pod',
          type: 'bodytube',
          name: 'Pod',
          motorMount: true,
          children: [{ id: 'streamer', type: 'streamer', name: 'Pod streamer' }],
        },
      ],
    };
    const sus = tree.components[0]!;
    const withBooster = {
      name: 'R',
      components: [{ ...sus, children: [...(sus.children ?? []), booster] }],
    } as unknown as RocketTree;
    const docs = launchDocs({
      designName: 'Rocket',
      simName: 'Sim 1',
      configName: 'Sustainer only',
      outdated: false,
      tree: withBooster,
      config: {
        id: 'c',
        motors: { body: { spec: motor(300, 8) }, pod: { spec: motor(300, 8) } },
        grounded: ['pods'],
      } as unknown as FlightConfig,
      info,
      flight,
      launch,
    });
    expect(docs.motors.map((m) => m.mount.name)).toEqual(['Body']);
    // The sustainer's curve alone: 300 N·s.
    expect(docs.installedImpulseNs).toBeCloseTo(300, 6);
    expect(docs.certLevel).toBe(1);
    expect(docs.devices.map((d) => d.node.name)).toEqual(['Main chute']);
  });

  it("leaves out a grounded booster's ejection charges", () => {
    const charge = (id: string) => ({ id, type: 'masscomponent', name: 'Main charge', mass: 0.001 });
    const sus = tree.components[0]!;
    const body = sus.children![0]!;
    const booster = {
      id: 'pods',
      type: 'parallelstage',
      name: 'Boosters',
      children: [
        {
          id: 'pod',
          type: 'bodytube',
          name: 'Pod',
          length: 0.3,
          outerRadius: 0.02,
          thickness: 0.001,
          children: [
            {
              id: 'podChute',
              type: 'parachute',
              name: 'Pod chute',
              length: 0.05,
              position: { method: 'top', offset: 0.05 },
            },
            charge('podCharge'),
          ],
        },
      ],
    };
    const withBooster = {
      name: 'R',
      components: [
        { ...sus, children: [{ ...body, children: [...(body.children ?? []), charge('bodyCharge')] }, booster] },
      ],
    } as unknown as RocketTree;
    const linked = linkNamedCharges(withBooster);
    const docsWith = (grounded: string[]) =>
      launchDocs({
        designName: 'Rocket',
        simName: 'Sim 1',
        configName: 'Sustainer only',
        outdated: false,
        tree: linked,
        config: { id: 'c', motors: { body: { spec: motor(300, 8) } }, grounded } as unknown as FlightConfig,
        info,
        flight,
        launch,
      });
    expect(docsWith([]).charges.map((c) => c.tubeName)).toEqual(['Body', 'Pod']);
    expect(docsWith(['pods']).charges.map((c) => c.tubeName)).toEqual(['Body']);
  });
});
