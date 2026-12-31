// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import { RecoveryChargesCard } from '../../../src/components/sim/RecoveryChargesCard';
import { linkNamedCharges } from '../../../src/services/flight/chargeLegacy';
import {
  CHARGE_ALTIMETER_KEY,
  CHARGE_DEVICE_KEY,
  CHARGE_ORDER_KEY,
  CHARGE_TYPE,
} from '../../../src/services/flight/recoveryCharges';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';

const at = (offset: number) => ({ method: 'top', offset });

const chuteOf = (id: string) =>
  ({ id, type: 'parachute', length: 0.05, position: at(0.1) }) as unknown as ComponentNode;
const chute = chuteOf('chute');

/** The fixtures name their charges as an older design did; the store gets them linked, as a load leaves them. */
const setTree = (tree: unknown) => useWorkspaceStore.setState({ tree: linkNamedCharges(tree as RocketTree) });

function seed(inside: ComponentNode[] = []): void {
  setTree({
    components: [
      {
        id: 'st',
        type: 'stage',
        children: [
          {
            id: 'tube',
            type: 'bodytube',
            name: 'Upper',
            length: 0.6,
            outerRadius: 0.04,
            thickness: 0.001,
            children: [chute, ...inside],
          },
        ],
      },
    ],
  });
}

const charge = (id: string, name: string, mass: number) =>
  ({ id, type: 'masscomponent', name, mass, position: at(0) }) as unknown as ComponentNode;

describe('the Results card of recovery charges', () => {
  it('lists the saved charges', () => {
    seed([charge('c1', 'Main charge', 0.0012), charge('c2', 'Main backup charge', 0.0018)]);
    renderWithProviders(<RecoveryChargesCard />);
    const row = screen.getByRole('rowheader', { name: 'Main' }).closest('tr')!;
    expect(row.textContent).toMatch(/Upper.*1\.20.*1\.80/);
  });

  it('counts charges kept in an inner tube for the body tube around it', () => {
    seed([
      {
        id: 'holder',
        type: 'innertube',
        length: 0.2,
        outerRadius: 0.035,
        position: at(0.05),
        children: [charge('c1', 'Main charge', 0.0012), charge('c2', 'Main backup charge', 0.0018)],
      } as unknown as ComponentNode,
    ]);
    renderWithProviders(<RecoveryChargesCard />);
    const row = screen.getByRole('rowheader', { name: 'Main' }).closest('tr')!;
    expect(row.textContent).toMatch(/Upper.*1\.20.*1\.80/);
  });

  it('gives each of two main bays its own row', () => {
    setTree({
      components: [
        {
          id: 'st',
          type: 'stage',
          children: ['Upper', 'Main'].map((name, i) => ({
            id: `t${i}`,
            type: 'bodytube',
            name,
            length: 0.6,
            outerRadius: 0.04,
            thickness: 0.001,
            children: [
              chuteOf(`chute${i}`),
              charge(`p${i}`, 'Main charge', 0.004 + i * 0.001),
              charge(`b${i}`, 'Main backup charge', 0.0045 + i * 0.001),
            ],
          })),
        },
      ],
    });
    renderWithProviders(<RecoveryChargesCard />);
    const rows = screen.getAllByRole('rowheader', { name: 'Main' }).map((h) => h.closest('tr')!.textContent);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatch(/Upper.*4\.00.*4\.50/);
    expect(rows[1]).toMatch(/Main.*5\.00.*5\.50/);
  });

  it('names the stage of each bay when there is more than one stage', () => {
    const stage = (id: string, name: string | undefined, mass: number) => ({
      id,
      type: 'stage',
      ...(name ? { name } : {}),
      children: [
        {
          id: `${id}-tube`,
          type: 'bodytube',
          name: 'Body tube',
          length: 0.6,
          outerRadius: 0.04,
          thickness: 0.001,
          children: [chuteOf(`${id}-chute`), charge(`${id}-c`, 'Main charge', mass)],
        },
      ],
    });
    setTree({ components: [stage('s1', 'Sustainer', 0.004), stage('s2', undefined, 0.005)] });
    renderWithProviders(<RecoveryChargesCard />);
    const rows = screen.getAllByRole('rowheader', { name: 'Main' }).map((h) => h.closest('tr')!.textContent);
    expect(rows[0]).toMatch(/Sustainer · Body tube.*4\.00/);
    expect(rows[1]).toMatch(/Stage · Body tube.*5\.00/);
  });

  it('shows nothing for a design with no charges', () => {
    seed();
    renderWithProviders(<RecoveryChargesCard />);
    expect(screen.queryByText('Recovery charges')).toBeNull();
  });
});

describe('a charge wired to an altimeter', () => {
  it('names the altimeter under the charge', () => {
    seed([
      {
        id: 'alt',
        type: 'masscomponent',
        name: 'RRC3',
        mass: 0.03,
        massComponentType: 'altimeter',
      } as unknown as ComponentNode,
      {
        id: 'c1',
        type: 'masscomponent',
        name: 'no role in this name',
        mass: 0.0012,
        massComponentType: CHARGE_TYPE,
        [CHARGE_ORDER_KEY]: 'primary',
        [CHARGE_DEVICE_KEY]: 'chute',
        [CHARGE_ALTIMETER_KEY]: 'alt',
      } as unknown as ComponentNode,
    ]);
    renderWithProviders(<RecoveryChargesCard />);
    const row = screen.getByRole('rowheader', { name: 'Main' }).closest('tr')!;
    expect(row.textContent).toMatch(/Upper.*1\.20.*RRC3/);
  });
});
