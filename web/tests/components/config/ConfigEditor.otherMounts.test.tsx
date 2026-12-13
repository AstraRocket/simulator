// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { ConfigEditor } from '../../../src/components/config/ConfigEditor';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import { newFlightConfig } from '../../../src/services/flight/flightConfigs';
import type { ComponentNode, MotorSpec, RocketTree } from '../../../src/engine/types';

const spec = (designation: string): MotorSpec =>
  ({ designation, diameter: 0.029, length: 0.124, ejectionDelay: 7 }) as unknown as MotorSpec;

// The picker itself is not under test: a button stands in for a pick.
vi.mock('../../../src/components/sim/MotorRow', () => ({
  MotorRow: ({ title, onChange }: { title?: string; onChange: (m: MotorSpec) => void }) => (
    <button onClick={() => onChange(spec('H128W'))}>{`pick ${title}`}</button>
  ),
}));

const st = () => useWorkspaceStore.getState();
const node = (o: object) => o as unknown as ComponentNode;
const tube = (id: string, name: string) =>
  node({ type: 'innertube', id, name, motorMount: true, outerRadius: 0.0155, thickness: 0.0005, length: 0.2 });
const tree = {
  components: [
    node({
      type: 'stage',
      id: 'st',
      children: [node({ type: 'bodytube', id: 'bt', children: [tube('a', 'MMT A'), tube('b', 'MMT B')] })],
    }),
  ],
} as unknown as RocketTree;

describe('ConfigEditor other mounts offer', () => {
  beforeEach(() => {
    st().resetWorkspace();
    st().setConfigsTab('motors');
    const config = newFlightConfig({});
    useWorkspaceStore.setState({ tree, configs: [config], selectedConfigId: config.id });
  });

  it('announces the offer through a live region that was there before it', () => {
    renderWithProviders(<ConfigEditor />);
    const regions = screen.getAllByRole('status');
    expect(regions).toHaveLength(2);
    expect(regions.every((r) => r.textContent === '')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /pick .*MMT A/ }));
    const now = screen.getAllByRole('status');
    expect(now[0]).toBe(regions[0]);
    expect(regions[0]!.getAttribute('aria-live')).toBe('polite');
    expect(regions[0]!.textContent).toMatch(/MMT B, empty now/);
  });
});
