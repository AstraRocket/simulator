// @vitest-environment jsdom
// cspell:ignore extensionid
import { describe, expect, it } from 'vitest';
import {
  AIR_START_DEFAULT,
  ROLL_CONTROL_DEFAULT,
  STOP_SIMULATION_DEFAULT,
  flightExtensionsOf,
  withFlightExtension,
} from '../../../src/services/flight/flightExtensions';
import { newRule, sanitizeRules } from '../../../src/services/flight/flightRules';
import { astraFlightOf, simConditions } from '../../../src/services/flight/simulations';

const AIR = (body: string) =>
  `<extension extensionid="info.openrocket.core.simulation.extension.example.AirStart">${body}</extension>`;
const ROLL =
  '<extension extensionid="info.openrocket.core.simulation.extension.example.RollControl"><entry key="controlFinName" type="string">CONTROL</entry></extension>';

describe("desktop's extensions in a simulation's passthrough", () => {
  it("reads an empty AirStart with desktop's defaults, and an older id by its class name", () => {
    expect(flightExtensionsOf([AIR('')]).airStart).toEqual(AIR_START_DEFAULT);
    const old =
      '<extension extensionid="net.sf.openrocket.simulation.extension.example.StopSimulation"><entry key="stopTime" type="number">7.9</entry></extension>';
    // StopSimulation reads its numbers with getInt: toward zero.
    expect(flightExtensionsOf([old]).stopSimulation).toEqual({ time: 7, step: STOP_SIMULATION_DEFAULT.step });
  });

  it('reads the entries desktop wrote', () => {
    const xml = AIR(
      '<entry key="launchAltitude" type="number">250.5</entry><entry key="launchVelocity" type="number">30.0</entry>',
    );
    expect(flightExtensionsOf([ROLL, xml]).airStart).toEqual({ altitude: 250.5, velocity: 30 });
  });

  it("writes an edit as desktop's saver writes it, in the extension's place, and reads it back", () => {
    const edited = withFlightExtension([AIR(''), ROLL], 'airStart', { altitude: 120, velocity: 12.5 })!;
    expect(edited[1]).toBe(ROLL);
    expect(edited[0]).toBe(
      AIR(
        '<entry key="launchAltitude" type="number">120.0</entry><entry key="launchVelocity" type="number">12.5</entry>',
      ),
    );
    expect(flightExtensionsOf(edited).airStart).toEqual({ altitude: 120, velocity: 12.5 });
    // A new one goes last; removing it leaves the rest.
    const stop = withFlightExtension(edited, 'stopSimulation', { time: 4, step: 100 })!;
    expect(flightExtensionsOf(stop).stopSimulation).toEqual({ time: 4, step: 100 });
    expect(withFlightExtension(stop, 'stopSimulation', null)).toEqual(edited);
    expect(withFlightExtension([AIR('')], 'airStart', null)).toBeUndefined();
  });
});

describe("desktop's RollControl in a simulation's passthrough", () => {
  it("reads desktop's entries, its defaults where one is missing or of the wrong type, and writes them back", () => {
    const read = flightExtensionsOf([ROLL]).rollControl!;
    expect(read).toEqual({ ...ROLL_CONTROL_DEFAULT, controlFinName: 'CONTROL' });
    const odd = ROLL.replace('type="string">CONTROL', 'type="number">3');
    expect(flightExtensionsOf([odd]).rollControl!.controlFinName).toBe('CONTROL');
    const edited = withFlightExtension([ROLL], 'rollControl', { ...read, controlFinName: 'Fins', kp: 0.01 })!;
    expect(flightExtensionsOf(edited).rollControl).toEqual({ ...read, controlFinName: 'Fins', kp: 0.01 });
    expect(edited[0]).toContain('<entry key="controlFinName" type="string">Fins</entry>');
  });
});

describe("a simulation's event rules", () => {
  it('keeps the rules it can fly and drops the rest', () => {
    const good = newRule('deploy', null, 'dev');
    expect(
      sanitizeRules([
        good,
        { action: 'stop', event: 'APOGEE' },
        { action: 'stop', event: 'NOPE' },
        { action: 'ignite', stageId: 's', when: { quantity: 'mass', comparison: 'above', value: 1 } },
        { action: 'deploy', deviceId: 'd', when: { quantity: 'speed', comparison: 'below', value: 5 }, delay: -1 },
        null,
      ]),
    ).toEqual([good, { action: 'stop', event: 'APOGEE' }]);
    expect(sanitizeRules([])).toBeUndefined();
    expect(sanitizeRules('rules')).toBeUndefined();
  });
});

describe("what only astra flies, in a run's options", () => {
  const launch = {
    launchRodLengthM: 1,
    launchRodAngleDeg: 0,
    windAverage: 0,
    windStdDev: 0,
    launchAltitudeM: 0,
  } as unknown as Parameters<typeof simConditions>[0];
  const sim = { xmlExtra: [AIR('')], rules: [newRule('stop', null, null)] };

  it('goes to astra and nowhere else', () => {
    const astra = astraFlightOf(sim);
    expect(astra).toEqual({ airStart: AIR_START_DEFAULT, rules: [{ action: 'stop', event: 'APOGEE' }] });
    const prefs = { engine: 'astra' } as Parameters<typeof simConditions>[1];
    expect(simConditions(launch, prefs, {}, astra)).toMatchObject(astra);
    const onOpenRocket = simConditions(launch, {} as Parameters<typeof simConditions>[1], {}, astra);
    expect('airStart' in onOpenRocket || 'rules' in onOpenRocket).toBe(false);
    expect(astraFlightOf({ xmlExtra: [ROLL] }).rollControl?.controlFinName).toBe('CONTROL');
  });
});
