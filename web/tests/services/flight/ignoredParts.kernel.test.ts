import { beforeAll, describe, expect, it, vi } from 'vitest';
import { __setEngineForTests } from '../../../src/engine/backends/openrocket/openRocketEngine';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';
import { C6 } from '../../../src/engine/api';
import { addChild, removeNode, updateNode } from '../../../src/services/design/treeEdit';
import { buildConfiguredRocket, computeStaticInfo } from '../../../src/services/design/buildRocket';
import { newFlightConfig, primaryMotor } from '../../../src/services/flight/flightConfigs';
import { configPowerClass, seatedMotors } from '../../../src/services/flight/powerClass';
import { launchDocs } from '../../../src/services/flight/launchDocs';
import { designBlocker, unflyable } from '../../../src/services/flight/runnability';
import { mountExhausts, exhaustFor } from '../../../src/services/motors/exhaust';
import { optimizableParams } from '../../../src/services/flight/optimizer/optParams';
import { DEFAULT_BAY_PRESSURE_PA } from '../../../src/services/flight/ejectionCharge';
import { updateBay } from '../../../src/services/flight/recoveryBays';
import { assembleReport, configMotors } from '../../../src/services/report/reportModel';
import { firstSim } from '../../../src/state/workspaceSelectors';
import type { LaunchConditions } from '../../../src/services/design/orkTree';
import { loadEngine } from '../../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';
import { base, config, flownTree, SIDE, withSide } from '../../testing/ignoredMount';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

beforeAll(async () => {
  __setEngineForTests(await loadEngine());
});

const LAUNCH = { launchRodLengthM: 1, launchRodAngleDeg: 0, windAverage: 0 } as LaunchConditions;

const loadedMotorMass = (tree: RocketTree) =>
  seatedMotors(tree, config).reduce((sum, m) => sum + (m.spec.masses[0] ?? 0) * m.count, 0);

describe('an ignored mount holding an H motor', () => {
  it('builds in the kernel the same as the design with the mount taken out', () => {
    const ignored = buildConfiguredRocket(withSide, config).staticInfo();
    const removed = buildConfiguredRocket(flownTree, config).staticInfo();
    expect(ignored.mass).toBeCloseTo(removed.mass, 9);
    expect(ignored.massEmpty).toBeCloseTo(removed.massEmpty, 9);
  });

  it('counts only the motors the kernel holds as installed mass', () => {
    const info = buildConfiguredRocket(withSide, config).staticInfo();
    expect(loadedMotorMass(withSide)).toBeCloseTo(info.mass - info.massEmpty, 6);
  });

  it('takes the power class of the motors the kernel flies', () => {
    const { massEmpty } = buildConfiguredRocket(withSide, config).staticInfo();
    const unignored = updateNode(withSide, SIDE, { ignored: undefined });
    // The H motor alone makes the design high power, so leaving it in shows here.
    expect(configPowerClass(unignored, config, massEmpty)).not.toBe(configPowerClass(flownTree, config, massEmpty));
    expect(configPowerClass(withSide, config, massEmpty)).toBe(configPowerClass(flownTree, config, massEmpty));
  });

  it('leaves the mount, its chute and its charge off the flight card', () => {
    const doc = (tree: RocketTree) =>
      launchDocs({
        designName: 'R',
        simName: 'S',
        configName: 'C',
        outdated: false,
        tree,
        config,
        info: null,
        flight: null,
        launch: LAUNCH,
      });
    const ignored = doc(withSide);
    const removed = doc(flownTree);
    expect(ignored.motors).toEqual(removed.motors);
    expect(ignored.installedImpulseNs).toBe(removed.installedImpulseNs);
    expect(ignored.certLevel).toBe(removed.certLevel);
    expect(ignored.devices.map((d) => d.node.id)).toEqual(removed.devices.map((d) => d.node.id));
    expect(ignored.charges).toEqual(removed.charges);
  });

  it('draws no flame at the ignored mount', () => {
    const find = () => undefined;
    expect(mountExhausts(withSide, config, [], find)).toEqual(mountExhausts(flownTree, config, [], find));
    expect(mountExhausts(withSide, config, [], find)).toEqual({ mount: exhaustFor(undefined) });
  });

  it('offers no optimizer parameter on the ignored mount or its contents', () => {
    expect(optimizableParams(withSide, config)).toEqual(optimizableParams(flownTree, config));
  });
});

describe('a design whose only mount is ignored', () => {
  const only = updateNode(base, 'mount', { ignored: true });
  const onlyConfig = newFlightConfig({ mount: { spec: C6 } });

  it('flies no motor in the kernel', () => {
    const info = buildConfiguredRocket(only, onlyConfig).staticInfo();
    expect(info.mass).toBeCloseTo(info.massEmpty, 9);
  });

  it('is refused for having no mount and no motor', () => {
    const gone = removeNode(base, 'mount');
    expect(designBlocker(only)).toEqual(designBlocker(gone));
    const sim = firstSim(onlyConfig.id);
    expect(unflyable(sim, primaryMotor(only, onlyConfig), 'model')).toEqual(
      unflyable(sim, primaryMotor(gone, onlyConfig), 'model'),
    );
  });
});

describe('a bad dimension on an ignored part', () => {
  const lug: ComponentNode = {
    type: 'tubefinset',
    id: 'bad-lug',
    name: 'Tube fins',
    outerRadius: 0.003,
    thickness: 0.0005,
    finCount: 3,
    // The size rules raise a count of 0, so the bad dimension is one they do not own.
    length: 0,
    ignored: true,
  };
  const tree = addChild(base, 'body', lug);
  const lugConfig = newFlightConfig({ mount: { spec: C6 } });

  it('builds in the kernel', () => {
    const info = buildConfiguredRocket(tree, lugConfig).staticInfo();
    expect(info.mass).toBeCloseTo(buildConfiguredRocket(base, lugConfig).staticInfo().mass, 9);
  });

  it('blocks no run', () => {
    expect(designBlocker(updateNode(tree, 'bad-lug', { ignored: undefined }))).not.toBeNull();
    expect(designBlocker(tree)).toEqual(designBlocker(removeNode(tree, 'bad-lug')));
  });

  it('is not named as the cause when the build fails for another reason', () => {
    const fail = (): never => {
      throw new Error('refused');
    };
    const shown = updateNode(tree, 'bad-lug', { ignored: undefined });
    expect(computeStaticInfo(shown, lugConfig, fail)).toHaveProperty('bad');
    expect(computeStaticInfo(tree, lugConfig, fail)).toEqual(
      computeStaticInfo(removeNode(tree, 'bad-lug'), lugConfig, fail),
    );
  });
});

describe('the print report of a design with an ignored mount', () => {
  // A record on the body's main bay, so the report prints the bay; the ignored chute shares it.
  const recorded = (tree: RocketTree) => updateBay(tree, 'body', 'main', { pressurePa: DEFAULT_BAY_PRESSURE_PA });
  const report = (tree: RocketTree) => {
    const built = buildConfiguredRocket(tree, config);
    return assembleReport(
      {
        tree,
        info: built.staticInfo(),
        rocket: built,
        loadedMeta: null,
        sims: [],
        flownConfig: () => config,
        configOf: () => config,
        isOutdated: () => false,
        applyBuild: () => {},
        setErr: () => {},
      },
      () => {},
    )!;
  };

  it('lists only the motors the kernel holds, at the loaded mass of the build', () => {
    const build = buildConfiguredRocket;
    const ignored = configMotors(withSide, config, build);
    const removed = configMotors(flownTree, config, build);
    expect(ignored.map((m) => m.designation)).toEqual(removed.map((m) => m.designation));
    ignored.forEach((m, i) => expect(m.loadedMass).toBeCloseTo(removed[i]!.loadedMass, 9));
  });

  it('lists the parts of the design without the ignored mount, and none of its contents', () => {
    const ignored = report(withSide).partsByStage;
    expect(ignored).toEqual(report(flownTree).partsByStage);
    expect(ignored.flatMap((s) => s.rows.map((r) => r.name))).not.toContain('Side chute');
  });

  it('prints no charge or bay device from the ignored mount', () => {
    const ignored = report(recorded(withSide));
    const removed = report(recorded(flownTree));
    expect(ignored.charges).toEqual(removed.charges);
    expect(ignored.bays).toEqual(removed.bays);
    expect(removed.bays?.length).toBeGreaterThan(0);
  });
});
