// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, renderHook, screen } from '@testing-library/react';
import { __setEngineForTests } from '../../../src/engine/backends/openrocket/openRocketEngine';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';
import { C6 } from '../../../src/engine/api';
import { findNode } from '../../../src/tree/findParts';
import { updateNode } from '../../../src/services/design/treeEdit';
import { buildConfiguredRocket } from '../../../src/services/design/buildRocket';
import { newFlightConfig, type FlightConfig } from '../../../src/services/flight/flightConfigs';
import { airDensity, canopyDiameter, canopyRoundUp, MAIN_BAND } from '../../../src/services/flight/recoverySizing';
import { useRecoveryMass } from '../../../src/components/canvas/useRecoveryMass';
import { RecoverySizingReadout } from '../../../src/components/design/RecoverySizingReadout';
import { RecoveryChargesCard } from '../../../src/components/sim/RecoveryChargesCard';
import { selectActive, useWorkspaceStore } from '../../../src/state/store';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { loadEngine } from '../../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';
import { base, flownTree, H, SIDE, spent, withSide } from '../../testing/ignoredMount';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

beforeAll(async () => {
  __setEngineForTests(await loadEngine());
});

const body = findNode(base, 'body')!;
const booster: ComponentNode = {
  type: 'stage',
  id: 'booster',
  name: 'Booster',
  children: [
    {
      type: 'bodytube',
      id: 'boost-tube',
      name: 'Booster tube',
      length: 0.15,
      outerRadius: body.outerRadius,
      outerRadiusAuto: false,
      thickness: body.thickness,
      motorMount: true,
    },
  ],
};

// Every motor burns to nothing, so the descent mass is the kernel's motorless mass.
const cases: [string, RocketTree, FlightConfig][] = [
  ['an ignored mount', withSide, newFlightConfig({ mount: { spec: spent(C6) }, [SIDE]: { spec: spent(H) } })],
  [
    'a grounded booster',
    { ...base, components: [...base.components, booster] },
    { ...newFlightConfig({ mount: { spec: spent(C6) }, 'boost-tube': { spec: spent(H) } }), grounded: ['booster'] },
  ],
  [
    'a clustered mount',
    updateNode(base, 'mount', { cluster: '3-ring' }),
    newFlightConfig({ mount: { spec: spent(C6) } }),
  ],
];

/** The store as the app holds it after the build: the kernel's static info, no run yet. */
function seat(tree: RocketTree, config: FlightConfig) {
  const built = buildConfiguredRocket(tree, config);
  const info = built.staticInfo();
  const cd = built.componentInfo('chute').cd!;
  const [first] = useWorkspaceStore.getState().sims;
  useWorkspaceStore.setState({
    tree,
    info,
    configs: [config],
    sims: [{ ...first!, configId: config.id, result: null, resultKey: undefined }],
  });
  useWorkspaceStore.setState({ activeId: selectActive(useWorkspaceStore.getState()).id });
  return { info, cd };
}

beforeEach(() => useWorkspaceStore.getState().resetWorkspace());

describe('the estimated descent mass', () => {
  it.each(cases)('takes off only the propellant the kernel holds (%s)', (_label, tree, config) => {
    const { info } = seat(tree, config);
    const { result } = renderHook(() => useRecoveryMass());
    expect(result.current.recoveryEstimated).toBe(true);
    expect(result.current.recoveryWeight).toBeCloseTo(info.massEmpty, 9);
  });

  it.each(cases)('sizes the main for that mass (%s)', (_label, tree, config) => {
    const { info, cd } = seat(tree, config);
    const chute = findNode(tree, 'chute')!;
    const patches: Partial<ComponentNode>[] = [];
    renderWithProviders(<RecoverySizingReadout node={chute} onChange={(p) => patches.push(p)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Descent sizing…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Use the main diameter' }));
    const rho = airDensity(selectActive(useWorkspaceStore.getState()).launch);
    const diameter = (patches[0] as { diameter: number }).diameter;
    expect(diameter).toBeCloseTo(canopyRoundUp(canopyDiameter(info.massEmpty, MAIN_BAND.target, cd, rho), 'cm'), 9);
  });
});

describe('the recovery charges card', () => {
  it('lists no charge from a bay in an ignored part', () => {
    useWorkspaceStore.setState({ tree: flownTree });
    const removed = renderWithProviders(<RecoveryChargesCard />).container.innerHTML;
    useWorkspaceStore.setState({ tree: withSide });
    const ignored = renderWithProviders(<RecoveryChargesCard />).container.innerHTML;
    expect(ignored).toBe(removed);
  });
});
