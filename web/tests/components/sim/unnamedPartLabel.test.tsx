// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderHook, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import i18n from '../../../src/i18n';
import { motorColumns, separationColumns } from '../../../src/components/config/configColumns';
import { SeparationSection } from '../../../src/components/config/SeparationSection';
import { useNodeNames } from '../../../src/components/sim/optimizerFigures';
import { FlightCard } from '../../../src/components/sim/FlightCard';
import type { CatalogMotor } from '../../../src/services/motors/motorDb';
import type { FlightConfig } from '../../../src/services/flight/flightConfigs';
import type { ResultFlight } from '../../../src/services/flight/simulations';
import type { FlightResult, MotorSpec, RocketTree, StaticInfo } from '../../../src/engine/openRocketEngine';

const H: CatalogMotor = {
  manufacturer: 'AeroTech',
  designation: 'H128W',
  class: 'H',
  diameter: 29,
  impulse: 200,
  burn: 1.6,
  mass: 200,
  delays: '6,10,14',
  curves: [
    {
      src: 'Certified',
      samples: [
        [0, 0],
        [0.5, 80],
        [1, 0],
      ],
    },
  ],
};
const loadCatalog = vi.hoisted(() => vi.fn());
vi.mock('../../../src/services/motors/motorDb', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  loadCatalog: () => loadCatalog(),
}));
const { MotorGuideDialog } = await import('../../../src/components/sim/MotorGuideDialog');

const spec = {
  designation: 'H128',
  code: 'H128W',
  manufacturer: 'AeroTech',
  diameter: 0.029,
  length: 0.194,
  times: [0, 0.01, 1, 1.01],
  thrusts: [0, 300, 300, 0],
  masses: [0.2, 0.2, 0.1, 0.1],
  cgX: 0.1,
  ejectionDelay: 8,
} as MotorSpec;

// Parts added in the app carry no name: a body tube mount holding an inner tube mount, neither named.
const tree = {
  name: 'Rocket',
  components: [
    {
      id: 'st',
      type: 'stage',
      name: 'Sustainer',
      children: [
        { id: 'nose', type: 'nosecone', length: 0.2, aftRadius: 0.03, thickness: 0.002 },
        {
          id: 'body',
          type: 'bodytube',
          length: 0.6,
          outerRadius: 0.03,
          thickness: 0.001,
          motorMount: true,
          children: [
            {
              id: 'inner',
              type: 'innertube',
              length: 0.2,
              outerRadius: 0.015,
              thickness: 0.0005,
              motorMount: true,
              position: { method: 'bottom', offset: 0 },
            },
          ],
        },
      ],
    },
  ],
} as unknown as RocketTree;

const result = {
  summary: {
    maxAltitude: 410,
    maxVelocity: 95,
    maxMachNumber: 0.28,
    timeToApogee: 9.5,
    flightTime: 60,
    groundHitVelocity: 5,
    launchRodVelocity: 17,
    deploymentVelocity: 12,
    optimumDelay: 7.6,
  },
  events: [],
  series: {},
} as unknown as FlightResult;
const launch = { launchRodLengthM: 1.8, launchRodAngleDeg: 5, windAverage: 3 };

function seed(): ResultFlight {
  useWorkspaceStore.setState({
    tree,
    configs: [{ id: 'c1', motors: { inner: { spec } } } as unknown as FlightConfig],
    sims: [{ id: 's1', name: 'Sim 1', configId: 'c1', launch, result } as never],
    activeId: 's1',
    info: { length: 0.8, refDiameter: 0.06, mass: 1.2, cg: 0.5, cp: 0.62, stabilityCalibers: 2 } as StaticInfo,
    motorGuide: null,
    motorGuideRun: null,
  });
  return { id: 's1', name: 'Sim 1', result, launch } as unknown as ResultFlight;
}

// Desktop OpenRocket labels a part by RocketComponent.toString(): its own name, else
// getComponentName(), the bare type name. The flight configuration table
// (FlightConfigurableTableModel.getColumnName) and the optimizer
// (GeneralOptimizationDialog, getRelatedObject().toString()) both use it, with no number.
const t = i18n.t.bind(i18n);
const bodyLabel = t('part.bodytube');
const innerLabel = t('part.innertube');

describe('an unnamed stage', () => {
  // Desktop heads a stage's configuration column by its toString(): its name, else its type, the same for every
  // configuration (FlightConfigurableTableModel.getColumnName). The flight views name branches, a separate thing.
  const staged = {
    name: 'Rocket',
    components: [
      { id: 'st', type: 'stage', name: 'Sustainer', children: [] },
      { id: 'boost', type: 'stage', children: [] },
    ],
  } as unknown as RocketTree;
  const stageType = t('part.stage');

  it('reads as its type in the configurations table and the separation card, whatever the configuration', () => {
    expect(stageType).not.toMatch(/\d/);
    expect(separationColumns(staged, t, () => ({}) as never).map((c) => c.label)).toEqual(['Sustainer', stageType]);
    useWorkspaceStore.setState({ tree: staged });
    renderWithProviders(
      <SeparationSection
        config={{ id: 'c1', motors: {} } as unknown as FlightConfig}
        stage={staged.components[1]!}
        separates
      />,
    );
    expect(screen.getAllByText(stageType).length).toBeGreaterThan(0);
  });
});

describe('an unnamed part', () => {
  it('reads as its type name alone in the configurations, the optimizer, the motor guide and the flight card', async () => {
    const flight = seed();
    expect(innerLabel).not.toMatch(/\d/);

    expect(motorColumns(tree, t).map((c) => c.label)).toEqual([bodyLabel, innerLabel]);

    const { result: names } = renderHook(() => useNodeNames(tree, t));
    expect(names.current.get('body')).toBe(bodyLabel);
    expect(names.current.get('inner')).toBe(innerLabel);

    loadCatalog.mockReset().mockResolvedValue([H]);
    const guide = renderWithProviders(<MotorGuideDialog simId="s1" onClose={vi.fn()} />);
    await screen.findByText('H128W');
    const picker = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Mount' });
    expect([...picker.options].map((o) => o.textContent)).toEqual([bodyLabel, innerLabel]);
    guide.unmount();

    renderWithProviders(<FlightCard flight={flight} />);
    const card = screen.getAllByRole('article')[0]!;
    const row = within(card).getByRole('cell', { name: 'AeroTech H128W' }).closest('tr')!;
    expect(
      within(row)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toContain(innerLabel);
  });
});
