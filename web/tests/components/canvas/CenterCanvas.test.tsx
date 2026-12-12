// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import type { MotorDims } from '../../../src/tree/partExtent';
import type { FlightConfig } from '../../../src/services/flight/flightConfigs';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';

// The 3D path needs WebGL; the mocks record what CenterCanvas hands it.
const paneMotors = vi.hoisted(() => [] as unknown[]);
vi.mock('../../../src/components/canvas/flight3d/FlightPathPane', () => ({
  FlightPathPane: ({ motors }: { motors: unknown }) => {
    paneMotors.push(motors);
    return null;
  },
}));
const exhaustConfigs = vi.hoisted(() => [] as unknown[]);
vi.mock('../../../src/components/canvas/useMountExhausts', () => ({
  useMountExhausts: (_tree: unknown, config: unknown) => {
    exhaustConfigs.push(config);
    return undefined;
  },
}));

const { CenterCanvas } = await import('../../../src/components/canvas/CenterCanvas');

const st = () => useWorkspaceStore.getState();

describe('the 3D flight path', () => {
  it('shows the motors the shown flight flew with, not those of the configuration being edited', () => {
    st().resetWorkspace();
    const edited = st().configs[0]!;
    const [mount, seated] = Object.entries(edited.motors)[0]!;
    const flownConfig: FlightConfig = {
      ...edited,
      id: 'flown-config',
      name: 'Flown',
      motors: { [mount]: { ...seated, spec: { ...seated.spec, designation: 'Z99', length: seated.spec.length * 2 } } },
    };
    const active = st().sims[0]!;
    const flown = { ...active, id: 'flown-sim', configId: flownConfig.id, result: {} as never };
    useWorkspaceStore.setState({
      view: 'path',
      configs: [edited, flownConfig],
      sims: [active, flown],
      activeId: active.id,
      resultSimId: flown.id,
    });
    expect(seated.spec.designation).not.toBe('Z99');

    renderWithProviders(<CenterCanvas flight={null} pathResult={null} ctrlSlot={null} presetSlot={null} />);

    expect((paneMotors.at(-1) as MotorDims)[mount]).toEqual({
      length: seated.spec.length * 2,
      diameter: seated.spec.diameter,
      label: 'Z99',
    });
    expect(exhaustConfigs.at(-1)).toBe(flownConfig);
  });
});
