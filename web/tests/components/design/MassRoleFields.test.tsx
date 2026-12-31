// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { MassRoleFields } from '../../../src/components/design/MassRoleFields';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import { findNode } from '../../../src/tree/findParts';
import { recoveryCharges } from '../../../src/services/flight/recoveryCharges';
import type { RocketTree } from '../../../src/engine/types';

const at = (offset: number) => ({ method: 'top', offset });

const tree = (): RocketTree =>
  ({
    name: 'R',
    components: [
      {
        id: 'st',
        type: 'stage',
        children: [
          {
            id: 'tube',
            type: 'bodytube',
            name: 'Tube',
            length: 0.6,
            outerRadius: 0.04,
            thickness: 0.001,
            children: [
              { id: 'main', type: 'parachute', name: 'Main', length: 0.05, position: at(0.1) },
              { id: 'fc', type: 'masscomponent', name: 'Quantum', mass: 0.03, massComponentType: 'flightcomputer' },
              { id: 'ch', type: 'masscomponent', name: 'Charge', mass: 0.001, massComponentType: 'deploymentcharge' },
              { id: 'w', type: 'masscomponent', name: 'Weight', mass: 0.1 },
              { id: 'pin', type: 'masscomponent', name: 'Pins', mass: 0.001, massComponentType: 'shearpin' },
            ],
          },
        ],
      },
    ],
  }) as unknown as RocketTree;

const state = () => useWorkspaceStore.getState().tree;
const show = (id: string) => renderWithProviders(<MassRoleFields node={findNode(state(), id)!} />);

// The unit chip carries the field's label too, so the box is asked for by its role.
const box = (name: string) => screen.getByRole('spinbutton', { name: new RegExp(name) }) as HTMLInputElement;

describe("a mass object's recovery marks", () => {
  beforeEach(() => useWorkspaceStore.setState({ tree: tree() }));

  it('marks a flight computer as the backup unit', () => {
    show('fc');
    fireEvent.click(screen.getByLabelText(/Backup unit/));
    expect(findNode(state(), 'fc')!['backupUnit']).toBe(true);
  });

  it('gives a shear pin object its count, size, strength and ring, the ring starting at the airframe', () => {
    show('pin');
    const count = screen.getByLabelText('Pin count') as HTMLInputElement;
    expect(count.value).toBe('1');
    fireEvent.change(count, { target: { value: '3' } });
    fireEvent.blur(count);
    fireEvent.change(screen.getByLabelText('Pin size'), { target: { value: '4-40' } });
    expect(findNode(state(), 'pin')).toMatchObject({ pinCount: 3, pinSize: '4-40' });
    // 8 cm: the tube's own outside diameter, until a ring is typed.
    const ring = box('Pin ring diameter');
    expect(ring.value).toBe('');
    expect(Number(ring.placeholder)).toBeCloseTo(8, 6);
    fireEvent.change(ring, { target: { value: '7.6' } });
    fireEvent.blur(ring);
    expect(findNode(state(), 'pin')!['pinRingDiameter']).toBeCloseTo(0.076, 9);
    const strength = box('Shear strength per pin');
    expect(strength.value).toBe('');
    fireEvent.change(strength, { target: { value: '200' } });
    fireEvent.blur(strength);
    expect(findNode(state(), 'pin')!['pinForce']).toBeGreaterThan(0);
  });

  it('marks a charge as the backup and gives it its device and its unit, with no name read', () => {
    show('ch');
    fireEvent.click(screen.getByLabelText('Backup charge'));
    const deploys = screen.getByLabelText('Deploys') as HTMLSelectElement;
    expect([...deploys.options].map((o) => o.textContent)).toEqual(['None', 'Main']);
    fireEvent.change(deploys, { target: { value: 'main' } });
    fireEvent.change(screen.getByLabelText('Wired to'), { target: { value: 'fc' } });
    expect(recoveryCharges(state()).map((c) => [c.nodeId, c.role, c.backup, c.altimeterName])).toEqual([
      ['ch', 'main', true, 'Quantum'],
    ]);
  });

  it('shows nothing for any other mass object', () => {
    const { container } = show('w');
    expect(container.textContent).toBe('');
  });
});
