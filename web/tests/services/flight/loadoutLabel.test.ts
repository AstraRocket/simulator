import { describe, expect, it } from 'vitest';
import type { ComponentNode, MotorSpec, RocketTree } from '../../../src/engine/openRocketEngine';
import { configLabel, loadoutLabel, newFlightConfig } from '../../../src/services/flight/flightConfigs';
import { NO_VALUE } from '../../../src/i18n/noValue';

// Expected strings follow desktop's `MotorConfigurationSubstitutor` (core/.../formatting), written out by hand:
// stages joined with "; " (:113), a stage's motors sorted and a repeat counted as "3× A3-4" (:186-214), one entry per
// cluster and pod copy (:277), a booster's mounts its own stage's (:260). Two are the app's own, not the Java's: an
// inactive stage has no entry where desktop keeps an empty one (:128-131, so "A3; "), and a flying stage with no motor
// shows the no-value mark where desktop writes "None" (:154-156).

const motor = (designation: string): MotorSpec =>
  ({ designation, manufacturer: '', times: [0, 1], thrusts: [10, 0], masses: [0.02, 0.01] }) as unknown as MotorSpec;
const A = motor('A3');
const B = motor('B6');
const C = motor('C6');

const mount = (id: string, extra: Partial<ComponentNode> = {}): ComponentNode =>
  ({ type: 'innertube', id, name: id, motorMount: true, length: 0.07, outerRadius: 0.009, ...extra }) as ComponentNode;
const tube = (id: string, children: ComponentNode[]): ComponentNode =>
  ({ type: 'bodytube', id, name: id, length: 0.3, outerRadius: 0.02, children }) as ComponentNode;
const stage = (id: string, children: ComponentNode[]): ComponentNode =>
  ({ type: 'stage', id, name: id, children }) as ComponentNode;

const twoStage: RocketTree = {
  name: 'Two',
  components: [stage('sus', [tube('upper', [mount('sm')])]), stage('boost', [tube('lower', [mount('bm')])])],
};

describe('the label of an unnamed configuration', () => {
  it('writes one entry per stage, joined with "; "', () => {
    const config = newFlightConfig({ sm: { spec: A }, bm: { spec: C } });
    expect(loadoutLabel(twoStage, config)).toBe('A3; C6');
  });

  it("leaves out a grounded booster's motor", () => {
    const config = { ...newFlightConfig({ sm: { spec: A }, bm: { spec: C } }), grounded: ['boost'] };
    expect(loadoutLabel(twoStage, config)).toBe('A3');
  });

  it('gives a stage whose only part is ignored no entry, as a stage with no parts', () => {
    const tree: RocketTree = {
      ...twoStage,
      components: [twoStage.components[0]!, stage('boost', [{ ...tube('lower', [mount('bm')]), ignored: true }])],
    };
    expect(loadoutLabel(tree, newFlightConfig({ sm: { spec: A }, bm: { spec: C } }))).toBe('A3');
  });

  it('marks a flying stage with no motor', () => {
    expect(loadoutLabel(twoStage, newFlightConfig({ bm: { spec: C } }))).toBe(`${NO_VALUE}; C6`);
  });

  it('is empty when no stage has a motor, for the caller to localize', () => {
    expect(loadoutLabel(twoStage, newFlightConfig({}))).toBe('');
  });

  it('counts a clustered mount once per tube', () => {
    const tree: RocketTree = { name: 'C', components: [stage('s', [tube('t', [mount('m', { cluster: '3-ring' })])])] };
    expect(loadoutLabel(tree, newFlightConfig({ m: { spec: C } }))).toBe('3× C6');
  });

  it('sorts a stage\'s different motors and joins them with ", "', () => {
    const tree: RocketTree = {
      name: 'M',
      components: [stage('s', [tube('t', [mount('m1'), mount('m2'), mount('m3')])])],
    };
    const config = newFlightConfig({ m1: { spec: C }, m2: { spec: A }, m3: { spec: C } });
    // Sorted by motor, then counted (:205-211).
    expect(loadoutLabel(tree, config)).toBe('A3, 2× C6');
  });

  it('gives a strap-on booster its own entry, after its parent stage, a copy per booster', () => {
    const pod = {
      type: 'parallelstage',
      id: 'strap',
      name: 'strap',
      instanceCount: 2,
      children: [tube('side', [mount('pm')])],
    } as ComponentNode;
    const tree: RocketTree = { name: 'P', components: [stage('core', [tube('t', [pod, mount('cm')])])] };
    const config = newFlightConfig({ cm: { spec: B }, pm: { spec: A } });
    expect(loadoutLabel(tree, config)).toBe('B6; 2× A3');
    expect(loadoutLabel(tree, { ...config, grounded: ['strap'] })).toBe('B6');
  });

  it('leaves out an ignored strap-on, as desktop would the design without it', () => {
    const pod = {
      type: 'parallelstage',
      id: 'strap',
      name: 'strap',
      ignored: true,
      children: [tube('side', [mount('pm')])],
    };
    const tree: RocketTree = {
      name: 'P',
      components: [stage('core', [tube('t', [pod as ComponentNode, mount('cm')])])],
    };
    expect(loadoutLabel(tree, newFlightConfig({ cm: { spec: B }, pm: { spec: A } }))).toBe('B6');
  });

  it('is the name when the configuration has one', () => {
    expect(configLabel(twoStage, { ...newFlightConfig({ sm: { spec: A } }), name: 'Test' })).toBe('Test');
  });
});
