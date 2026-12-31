// @vitest-environment jsdom
// The recovery wiring is one set of links on the charges: the stage, the parachute, the unit and the charge all edit it.
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { DeviceWiringSection, StageWiringSection } from '../../../src/components/design/RecoveryWiring';
import { MassRoleFields } from '../../../src/components/design/MassRoleFields';
import { RecoveryBaysPane } from '../../../src/components/config/RecoveryBaysPane';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import { findNode } from '../../../src/tree/findParts';
import { updateNode } from '../../../src/services/design/treeEdit';
import { chargeRows, deviceWiring, MOTOR_CHOICE, recoveryCharges } from '../../../src/services/flight/recoveryCharges';
import { flightKey } from '../../../src/services/flight/simulations';
import { bayRecord } from '../../../src/services/flight/recoveryBays';
import type { RocketTree } from '../../../src/engine/types';
import { partLabel } from '../../../src/i18n/format';
import i18n from '../../../src/i18n';

const at = (offset: number) => ({ method: 'top', offset });
const charge = (id: string, name: string, kg: number) => ({
  id,
  type: 'masscomponent',
  name,
  mass: kg,
  massComponentType: 'deploymentcharge',
});

const tree = (): RocketTree =>
  ({
    name: 'R',
    components: [
      {
        id: 'st',
        type: 'stage',
        name: 'Sustainer',
        children: [
          {
            id: 'tube',
            type: 'bodytube',
            name: 'Tube',
            length: 0.6,
            outerRadius: 0.04,
            thickness: 0.001,
            children: [
              { id: 'dr', type: 'parachute', name: 'Drogue chute', drogue: true, length: 0.05, position: at(0.1) },
              { id: 'mn', type: 'parachute', name: 'Main chute', length: 0.05, position: at(0.3) },
              { id: 'fc', type: 'masscomponent', name: 'Quantum', mass: 0.03, massComponentType: 'flightcomputer' },
              { id: 'al', type: 'masscomponent', name: 'Second', mass: 0.03, massComponentType: 'altimeter' },
              charge('c1', 'Charge A', 0.001),
              charge('c2', 'Charge B', 0.002),
            ],
          },
        ],
      },
    ],
  }) as unknown as RocketTree;

const state = () => useWorkspaceStore.getState().tree;
/** The design with Charge B marked as the backup charge, as a backup slot only lists those. */
const withBackupCharge = (): RocketTree => {
  const t = tree();
  Object.assign(
    t.components[0]!.children![0]!.children!.find((p) => p.id === 'c2')!,
    { chargeOrder: 'backup' },
  );
  return t;
};
const links = () => recoveryCharges(state()).map((c) => [c.nodeId, c.deviceId, c.backup, c.altimeterId]);

describe('the recovery wiring, edited from any of its parts', () => {
  beforeEach(() => useWorkspaceStore.setState({ tree: tree() }));

  it('is set from the parachute: its charges and the unit that fires each', () => {
    useWorkspaceStore.setState({ tree: withBackupCharge() });
    renderWithProviders(<DeviceWiringSection deviceId="mn" />);
    const firedBy = () => screen.getAllByLabelText('Fired by') as HTMLSelectElement[];
    expect(firedBy()[0]!.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Primary charge'), { target: { value: 'c1' } });
    fireEvent.change(firedBy()[0]!, { target: { value: 'al' } });
    fireEvent.change(screen.getByLabelText('Backup charge'), { target: { value: 'c2' } });
    expect(links()).toEqual([
      ['c1', 'mn', false, 'al'],
      ['c2', 'mn', true, null],
    ]);
    // The bay's figure follows the charge.
    expect(bayRecord(state(), 'tube', 'main')).toMatchObject({ primaryKg: 0.001, backupKg: 0.002 });
  });

  it('is set from the stage, a heading for each device of its plan', () => {
    renderWithProviders(<StageWiringSection stageId="st" />);
    expect(screen.getByText('Drogue · Drogue chute')).toBeTruthy();
    expect(screen.getByText('Main · Main chute')).toBeTruthy();
    // Drogue first, as the tree has it.
    fireEvent.change(screen.getAllByLabelText('Primary charge')[0]!, { target: { value: 'c2' } });
    expect(links()).toEqual([['c2', 'dr', false, null]]);
    // Picking the same charge for the main moves it there.
    fireEvent.change(screen.getAllByLabelText('Primary charge')[1]!, { target: { value: 'c2' } });
    expect(links()).toEqual([['c2', 'mn', false, null]]);
    expect(bayRecord(state(), 'tube', 'drogue').primaryKg).toBeUndefined();
  });

  it('shows one change in every place: the charge, the parachute and the bay', () => {
    renderWithProviders(<MassRoleFields node={findNode(state(), 'c1')!} />);
    fireEvent.change(screen.getByLabelText('Deploys'), { target: { value: 'mn' } });
    fireEvent.change(screen.getByLabelText('Wired to'), { target: { value: 'fc' } });
    expect(deviceWiring(state()).map((w) => [w.deviceId, w.primary?.nodeId ?? null])).toEqual([
      ['dr', null],
      ['mn', 'c1'],
    ]);
    const device = renderWithProviders(<DeviceWiringSection deviceId="mn" />);
    const shown = within(device.container);
    expect((shown.getByLabelText('Primary charge') as HTMLSelectElement).value).toBe('c1');
    expect((shown.getAllByLabelText('Fired by')[0] as HTMLSelectElement).value).toBe('fc');
    const bays = renderWithProviders(<RecoveryBaysPane />);
    const bay = within(within(bays.container).getByRole('region', { name: 'Main bay: Tube' }));
    expect((bay.getByLabelText('Primary charge') as HTMLSelectElement).value).toBe('c1');
    expect((bay.getByLabelText('Primary wired to') as HTMLSelectElement).value).toBe('fc');
  });

  it('shows a backup unit and a backup charge with "(backup)" after the name, wherever they are listed', () => {
    const t = tree();
    const parts = t.components[0]!.children![0]!.children!;
    Object.assign(
      parts.find((p) => p.id === 'al')!,
      { backupUnit: true },
    );
    Object.assign(
      parts.find((p) => p.id === 'c2')!,
      { chargeOrder: 'backup' },
    );
    useWorkspaceStore.setState({ tree: t });
    expect(partLabel(i18n.t.bind(i18n), findNode(state(), 'al')!)).toBe('Second (backup)');
    expect(partLabel(i18n.t.bind(i18n), findNode(state(), 'c2')!)).toBe('Charge B (backup)');
    expect(partLabel(i18n.t.bind(i18n), findNode(state(), 'c1')!)).toBe('Charge A');
    renderWithProviders(<DeviceWiringSection deviceId="mn" />);
    const options = (label: string, i = 0) =>
      [...(screen.getAllByLabelText(label)[i] as HTMLSelectElement).options].map((o) => o.textContent);
    expect(options('Primary charge')).toEqual(['None', 'Charge A', 'Charge B (backup)', 'Motor ejection charge']);
    expect(options('Fired by')).toEqual(['None', 'Quantum', 'Second (backup)']);
    // A backup slot offers the parts marked as backup and no others. The motor's charge is this device's primary here.
    expect(options('Backup charge')).toEqual(['None', 'Charge B (backup)']);
    expect(options('Fired by', 1)).toEqual(['None', 'Second (backup)']);
    // The stored name is untouched.
    expect(findNode(state(), 'al')!.name).toBe('Second');
  });

  it("tags a parachute as the drogue or the main from its own properties, the stage's choice from the other end", () => {
    const t = tree();
    t.components[0]!.children![0]!.children!.push({
      id: 'x',
      type: 'streamer',
      name: 'Spare',
      length: 0.05,
      position: at(0.4),
    } as never);
    useWorkspaceStore.setState({ tree: t });
    const roles = () => deviceWiring(state()).map((w) => [w.deviceId, w.role]);
    // A third device has no role, and only the role choice.
    const spare = renderWithProviders(<DeviceWiringSection deviceId="x" />);
    const role = within(spare.container).getByLabelText('Recovery role') as HTMLSelectElement;
    expect([...role.options].map((o) => o.textContent)).toEqual(['None', 'Drogue', 'Main']);
    expect(within(spare.container).queryByLabelText('Primary charge')).toBeNull();
    fireEvent.change(role, { target: { value: 'main' } });
    expect(roles()).toEqual([
      ['dr', 'drogue'],
      ['x', 'main'],
    ]);
    // Drogue moves the stage's drogue to it.
    fireEvent.change(within(spare.container).getByLabelText('Recovery role'), { target: { value: 'drogue' } });
    expect(findNode(state(), 'x')!['drogue']).toBe(true);
    expect(findNode(state(), 'dr')!['drogue']).toBeUndefined();
    // The drogue changed to Main leaves no drogue: single deployment, every device a main.
    fireEvent.change(within(spare.container).getByLabelText('Recovery role'), { target: { value: 'main' } });
    expect(roles().map((r) => r[1])).toEqual(['main', 'main', 'main']);
  });

  it('tags a unit for the drogue or the main, and wires a newly linked charge to the unit tagged for its device', () => {
    renderWithProviders(<MassRoleFields node={findNode(state(), 'al')!} />);
    const deployment = screen.getByLabelText('Deployment') as HTMLSelectElement;
    expect([...deployment.options].map((o) => o.textContent)).toEqual(['Drogue and main', 'Drogue', 'Main']);
    fireEvent.change(deployment, { target: { value: 'drogue' } });
    expect(findNode(state(), 'al')!['unitRole']).toBe('drogue');
    renderWithProviders(<StageWiringSection stageId="st" />);
    // The drogue's charge goes to the unit tagged drogue; the main's to the one untagged unit, never the drogue's.
    fireEvent.change(screen.getAllByLabelText('Primary charge')[0]!, { target: { value: 'c1' } });
    fireEvent.change(screen.getAllByLabelText('Primary charge')[1]!, { target: { value: 'c2' } });
    expect(links()).toEqual([
      ['c1', 'dr', false, 'al'],
      ['c2', 'mn', false, 'fc'],
    ]);
  });

  it('tags a charge as a drogue or a main charge, which links it to the device of that role', () => {
    renderWithProviders(<MassRoleFields node={findNode(state(), 'c1')!} />);
    const deployment = () => screen.getByLabelText('Deployment') as HTMLSelectElement;
    expect([...deployment().options].map((o) => o.textContent)).toEqual(['None', 'Drogue', 'Main']);
    fireEvent.change(deployment(), { target: { value: 'drogue' } });
    expect(links()).toEqual([['c1', 'dr', false, null]]);
    fireEvent.change(deployment(), { target: { value: 'main' } });
    expect(links()).toEqual([['c1', 'mn', false, null]]);
    fireEvent.change(deployment(), { target: { value: '' } });
    expect(links()).toEqual([]);
  });

  it('shows the drogue or main tag after the name, with the backup mark, and keeps it in step with the device', () => {
    const label = (id: string) => partLabel(i18n.t.bind(i18n), findNode(state(), id)!);
    renderWithProviders(<StageWiringSection stageId="st" />);
    fireEvent.change(screen.getAllByLabelText('Primary charge')[0]!, { target: { value: 'c1' } });
    expect(label('c1')).toBe('Charge A (drogue)');
    useWorkspaceStore.getState().applyTreeAction((tr) => updateNode(tr, 'c1', { chargeOrder: 'backup' }));
    expect(label('c1')).toBe('Charge A (drogue, backup)');
    // The stage's drogue made a main: the charge's tag follows its device.
    useWorkspaceStore.getState().setStageDrogue('st', null);
    expect(label('c1')).toBe('Charge A (main, backup)');
    useWorkspaceStore.getState().applyTreeAction((tr) => updateNode(tr, 'al', { unitRole: 'main' }));
    expect(label('al')).toBe('Second (main)');
    expect(findNode(state(), 'c1')!.name).toBe('Charge A');
  });

  it("offers the motor's ejection charge as the primary, which is the device's deployment event", () => {
    const t = tree();
    for (const d of t.components[0]!.children![0]!.children!) if (d.type === 'parachute') d['deployEvent'] = 'apogee';
    useWorkspaceStore.setState({ tree: t });
    renderWithProviders(<DeviceWiringSection deviceId="mn" />);
    const primary = () => screen.getByLabelText('Primary charge') as HTMLSelectElement;
    expect([...primary().options].map((o) => o.textContent)).toEqual([
      'None',
      'Charge A',
      'Charge B',
      'Motor ejection charge',
    ]);
    fireEvent.change(primary(), { target: { value: 'c1' } });
    fireEvent.change(primary(), { target: { value: MOTOR_CHOICE } });
    expect(findNode(state(), 'mn')!['deployEvent']).toBe('ejection');
    expect(primary().value).toBe(MOTOR_CHOICE);
    // The charge part is off the device, still in the design, and there is no unit to pick for a motor's charge.
    expect(links()).toEqual([]);
    expect((screen.getAllByLabelText('Fired by')[0] as HTMLSelectElement).disabled).toBe(true);
    // With the motor's charge as the primary it is not offered as the backup too.
    const backup = screen.getByLabelText('Backup charge') as HTMLSelectElement;
    expect([...backup.options].map((o) => o.textContent)).toEqual(['None']);
    // A charge part instead: the main of a dual deployment goes back to its altitude.
    fireEvent.change(primary(), { target: { value: 'c2' } });
    expect(findNode(state(), 'mn')!['deployEvent']).toBe('altitude');
    expect(links()).toEqual([['c2', 'mn', false, null]]);
  });

  it("marks the motor's ejection charge as the backup, a record that changes no flight", () => {
    const t = withBackupCharge();
    for (const d of t.components[0]!.children![0]!.children!) if (d.type === 'parachute') d['deployEvent'] = 'apogee';
    useWorkspaceStore.setState({ tree: t });
    const before = flightKey(state());
    renderWithProviders(<StageWiringSection stageId="st" />);
    fireEvent.change(screen.getAllByLabelText('Primary charge')[0]!, { target: { value: 'c1' } });
    fireEvent.change(screen.getAllByLabelText('Backup charge')[0]!, { target: { value: MOTOR_CHOICE } });
    expect(findNode(state(), 'dr')!['motorBackup']).toBe(true);
    expect(findNode(state(), 'dr')!['deployEvent']).toBe('apogee');
    expect(flightKey(state())).toBe(before);
    expect(chargeRows(state())).toMatchObject([
      { role: 'drogue', primaryKg: 0.001, backupKg: null, backupMotor: true },
    ]);
    // The bay shows the same, and a charge part in its place clears the mark.
    const bays = renderWithProviders(<RecoveryBaysPane />);
    const bay = within(within(bays.container).getByRole('region', { name: 'Drogue bay: Tube' }));
    expect((bay.getByLabelText('Backup charge') as HTMLSelectElement).value).toBe(MOTOR_CHOICE);
    fireEvent.change(bay.getByLabelText('Backup charge'), { target: { value: 'c2' } });
    expect(findNode(state(), 'dr')!['motorBackup']).toBeUndefined();
    expect(links()).toEqual([
      ['c1', 'dr', false, null],
      ['c2', 'dr', true, null],
    ]);
  });
});
