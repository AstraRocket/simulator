// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, renderHook, screen, waitFor, within } from '@testing-library/react';
import { RecoveryBaysPane } from '../../../src/components/config/RecoveryBaysPane';
import { renderWithProviders, seedSettings } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import { bayRecord, updateBay } from '../../../src/services/flight/recoveryBays';
import { recoveryCharges } from '../../../src/services/flight/recoveryCharges';
import { __setBayStoreForTests, rememberBays, restoreBays, savedBays } from '../../../src/services/storage/bayStore';
import { useBayBackup } from '../../../src/state/useBayBackup';
import type { KeyValueStore } from '../../../src/services/storage/keyValueStore';
import type { RocketTree } from '../../../src/engine/types';
import { separationColumns } from '../../../src/components/config/configColumns';
import i18n from '../../../src/i18n';
import { useConfirmStore } from '../../../src/state/confirmStore';
import { DesignLibrary, getDesignLibrary, setDesignLibrary } from '../../../src/services/storage/designLibrary';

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
            id: 'upper',
            type: 'bodytube',
            name: 'Upper',
            length: 0.6,
            outerRadius: 0.04,
            thickness: 0.001,
            children: [{ id: 'main', type: 'parachute', name: 'Main', length: 0.05, position: at(0.1) }],
          },
        ],
      },
    ],
  }) as unknown as RocketTree;

const bay = () => screen.getByRole('region', { name: 'Main bay: Upper' });
const state = () => useWorkspaceStore.getState().tree;

describe('the Bays view', () => {
  beforeEach(() => useWorkspaceStore.setState({ tree: tree() }));

  it('shows each bay with the design’s size as the placeholder, and no pins assumed', () => {
    renderWithProviders(<RecoveryBaysPane />);
    const card = within(bay());
    expect((card.getByLabelText('Bay length') as HTMLInputElement).placeholder).toBe('60.0');
    expect(bay().textContent).toMatch(/The design has no shear pins for this bay/);
    expect((card.getByLabelText('Pin count') as HTMLInputElement).value).toBe('0');
    expect((card.getByLabelText('Pin size') as HTMLSelectElement).value).toBe('none');
    expect(card.getByRole('option', { name: 'No pins' })).toBeTruthy();
    expect(card.queryByLabelText(/Shear strength per pin/)).toBeNull();
    expect(bay().textContent).toMatch(/No ground tests logged yet/);
  });

  it('writes each placeholder in its own field’s unit', () => {
    seedSettings({ unitOverrides: { 'launch.bayBore': 'mm', 'launch.bayLength': 'm' } });
    try {
      renderWithProviders(<RecoveryBaysPane />);
      const card = within(bay());
      expect((card.getByLabelText('Bay length') as HTMLInputElement).placeholder).toBe('0.600');
      // 78 mm: the 80 mm tube less two 1 mm walls.
      expect((card.getByLabelText('Inside diameter') as HTMLInputElement).placeholder).toBe('78.0');
    } finally {
      localStorage.clear();
    }
  });

  it('sets the pins on the bay, and resets them to the design’s', () => {
    renderWithProviders(<RecoveryBaysPane />);
    fireEvent.change(within(bay()).getByLabelText('Pin count'), { target: { value: '3' } });
    fireEvent.blur(within(bay()).getByLabelText('Pin count'));
    fireEvent.change(within(bay()).getByLabelText('Pin size'), { target: { value: '4-40' } });
    expect(bayRecord(state(), 'upper', 'main').pins).toMatchObject({ count: 3, size: '4-40' });
    expect(bay().textContent).toMatch(/3 × #4-40 shear pins at .* each, set for this bay/);
    fireEvent.click(within(bay()).getByRole('button', { name: 'Use the design’s' }));
    expect(bayRecord(state(), 'upper', 'main').pins).toBeUndefined();
  });

  it('gives a bay with no pins one pin when a size is picked, and none again on No pins', () => {
    renderWithProviders(<RecoveryBaysPane />);
    fireEvent.change(within(bay()).getByLabelText('Pin size'), { target: { value: '4-40' } });
    expect(bayRecord(state(), 'upper', 'main').pins).toMatchObject({ count: 1, size: '4-40' });
    expect(within(bay()).getAllByLabelText(/Shear strength per pin/).length).toBeGreaterThan(0);
    fireEvent.change(within(bay()).getByLabelText('Pin size'), { target: { value: 'none' } });
    expect(bayRecord(state(), 'upper', 'main').pins).toMatchObject({ count: 0 });
    expect(within(bay()).queryByLabelText(/Shear strength per pin/)).toBeNull();
  });

  it('logs a ground test with the pins in, and flies its charge', () => {
    renderWithProviders(<RecoveryBaysPane />);
    const card = within(bay());
    fireEvent.change(card.getByLabelText('Pin count'), { target: { value: '3' } });
    fireEvent.blur(card.getByLabelText('Pin count'));
    fireEvent.click(card.getByRole('button', { name: 'Log a ground test' }));
    const form = within(screen.getByRole('dialog', { name: 'Log a ground test' }));
    fireEvent.change(form.getByLabelText('Date'), { target: { value: '2026-10-30' } });
    fireEvent.change(form.getByLabelText('Charge'), { target: { value: '1.2' } });
    fireEvent.change(form.getByLabelText('Result'), { target: { value: 'violent' } });
    fireEvent.change(form.getByLabelText('Notes'), { target: { value: 'Nose cone flew 10 m' } });
    fireEvent.click(form.getByRole('button', { name: 'Log test' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const [logged] = bayRecord(state(), 'upper', 'main').tests;
    expect(logged).toMatchObject({ date: '2026-10-30', result: 'violent', notes: 'Nose cone flew 10 m' });
    expect(logged!.chargeKg).toBeCloseTo(0.0012, 9);
    expect(logged!.pins).toMatchObject({ count: 3, size: '2-56' });
    expect(bay().textContent).toMatch(/Separated, too violent/);

    fireEvent.click(card.getByRole('button', { name: 'Fly the charge tested on 2026-10-30' }));
    const record = bayRecord(state(), 'upper', 'main');
    expect(record.flownTestId).toBe(logged!.id);
    expect(record.primaryKg).toBeCloseTo(0.0012, 9);
    expect(record.backupKg).toBeCloseTo(0.0018, 9);
    expect(recoveryCharges(state()).map((c) => [c.role, c.backup])).toEqual([
      ['main', false],
      ['main', true],
    ]);
    expect(bay().textContent).toMatch(/Primary taken from the ground test on 2026-10-30/);
    expect(card.getByText('Flying')).toBeTruthy();

    // A logged test is corrected in the same dialog; a changed charge stops it being the one flown.
    fireEvent.click(card.getByRole('button', { name: 'Edit the test on 2026-10-30' }));
    const edit = within(screen.getByRole('dialog', { name: 'Edit ground test' }));
    expect((edit.getByLabelText('Notes') as HTMLInputElement).value).toBe('Nose cone flew 10 m');
    fireEvent.change(edit.getByLabelText('Result'), { target: { value: 'clean' } });
    fireEvent.change(edit.getByLabelText('Charge'), { target: { value: '1.3' } });
    fireEvent.click(edit.getByRole('button', { name: 'Save' }));
    const after = bayRecord(state(), 'upper', 'main');
    expect(after.tests).toHaveLength(1);
    expect(after.tests[0]).toMatchObject({ id: logged!.id, result: 'clean', pins: logged!.pins });
    expect(after.tests[0]!.chargeKg).toBeCloseTo(0.0013, 9);
    expect(after.flownTestId).toBeUndefined();
  });

  it('takes the pins from a shear pin object, and nothing from a name', () => {
    const withMass = (extra: object): RocketTree => {
      const t = tree();
      const upper = (t.components[0]!.children ?? [])[0]!;
      upper.children = [
        ...(upper.children ?? []),
        { id: 'p', type: 'masscomponent', position: at(0), ...extra } as never,
      ];
      return t;
    };
    useWorkspaceStore.setState({
      tree: withMass({ name: 'Nose pins', massComponentType: 'shearpin', pinCount: 4, pinSize: '4-40' }),
    });
    const { unmount } = renderWithProviders(<RecoveryBaysPane />);
    expect(bay().textContent).toMatch(/4 × #4-40 shear pins at .* each, from "Nose pins"/);
    unmount();
    useWorkspaceStore.setState({ tree: withMass({ name: '4x 4-40' }) });
    renderWithProviders(<RecoveryBaysPane />);
    expect(bay().textContent).toMatch(/The design has no shear pins for this bay/);
  });

  it('finds a device kept in an inner tube inside the body tube', () => {
    const t = tree();
    const upper = (t.components[0]!.children ?? [])[0]!;
    upper.children = [
      {
        id: 'holder',
        type: 'innertube',
        name: 'Chute holder',
        length: 0.2,
        outerRadius: 0.035,
        position: at(0.05),
        children: upper.children ?? [],
      } as never,
    ];
    useWorkspaceStore.setState({ tree: t });
    renderWithProviders(<RecoveryBaysPane />);
    expect(bay().textContent).toMatch(/Main/);
    expect((within(bay()).getByLabelText('Bay length') as HTMLInputElement).placeholder).toBe('60.0');
  });

  it('groups the bays by stage when there is more than one', () => {
    const t = tree();
    (t.components[0] as { name?: string }).name = 'Sustainer';
    t.components.push({
      id: 'boost',
      type: 'stage',
      name: 'Booster',
      children: [
        {
          id: 'lower',
          type: 'bodytube',
          name: 'Upper',
          length: 0.5,
          outerRadius: 0.04,
          thickness: 0.001,
          children: [{ id: 'bmain', type: 'parachute', name: 'Booster chute', length: 0.05, position: at(0.1) }],
        },
      ],
    } as never);
    t.components.push({ id: 'empty', type: 'stage', name: 'Empty', children: [] } as never);
    useWorkspaceStore.setState({ tree: t });
    renderWithProviders(<RecoveryBaysPane />);
    const sustainer = screen.getByRole('region', { name: 'Sustainer' });
    const booster = screen.getByRole('region', { name: 'Booster' });
    expect(within(sustainer).getByRole('region', { name: 'Main bay: Upper' }).textContent).toMatch(/Holds Main\./);
    expect(within(booster).getByRole('region', { name: 'Main bay: Upper' }).textContent).toMatch(/Holds Booster chute/);
    // A stage with no device is listed too, saying what it needs.
    expect(screen.getByRole('region', { name: 'Empty' }).textContent).toMatch(/has no parachute or streamer/);
  });

  // The Separation table on the same tab is the reference: desktop has no bays pane.
  const tableLabels = () => separationColumns(state(), i18n.t.bind(i18n), () => ({}) as never).map((c) => c.label);

  it('puts a single-stage design’s bays in a stage card too, an unnamed one named as the Separation table names it', () => {
    renderWithProviders(<RecoveryBaysPane />);
    const [name] = tableLabels();
    const stage = screen.getByRole('region', { name });
    expect(within(stage).getByRole('region', { name: 'Main bay: Upper' })).toBeTruthy();
  });

  it('folds a stage’s bays away and opens them again', () => {
    renderWithProviders(<RecoveryBaysPane />);
    const toggle = screen.getByRole('button', { name: tableLabels()[0] });
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('region', { name: 'Main bay: Upper' })).toBeNull();
    fireEvent.click(toggle);
    expect(bay()).toBeTruthy();
  });

  it('wires a charge to an altimeter in the design, by its id, and offers them by name', () => {
    const t = tree();
    t.components[0]!.children![0]!.children!.push(
      { id: 'b', type: 'masscomponent', name: 'Second altimeter', mass: 0.02, massComponentType: 'altimeter' },
      { id: 'a', type: 'masscomponent', name: 'RRC3', mass: 0.02, massComponentType: 'flightcomputer' },
    );
    useWorkspaceStore.setState({ tree: updateBay(t, 'upper', 'main', { primaryKg: 0.0012 }) });
    renderWithProviders(<RecoveryBaysPane />);
    const card = within(bay());
    const primary = card.getByLabelText('Primary wired to') as HTMLSelectElement;
    expect([...primary.options].map((o) => o.textContent)).toEqual(['None', 'RRC3', 'Second altimeter']);
    // No backup charge in the design yet, so nothing to wire.
    expect((card.getByLabelText('Backup wired to') as HTMLSelectElement).disabled).toBe(true);
    fireEvent.change(primary, { target: { value: 'b' } });
    expect(recoveryCharges(state()).map((c) => [c.backup, c.altimeterId, c.altimeterName])).toEqual([
      [false, 'b', 'Second altimeter'],
    ]);
    fireEvent.change(card.getByLabelText('Primary wired to'), { target: { value: '' } });
    expect(recoveryCharges(state())[0]!.altimeterId).toBeNull();
  });

  it("picks each charge from the design's deployment charge mass objects, by name", () => {
    const t = tree();
    t.components[0]!.children![0]!.children!.push(
      { id: 'z', type: 'masscomponent', name: 'Zebra', mass: 0.002, massComponentType: 'deploymentcharge' },
      {
        id: 'a',
        type: 'masscomponent',
        name: 'Alpha',
        mass: 0.001,
        massComponentType: 'deploymentcharge',
        chargeOrder: 'backup',
      },
      { id: 'w', type: 'masscomponent', name: 'Weight', mass: 0.1 },
    );
    useWorkspaceStore.setState({ tree: t });
    renderWithProviders(<RecoveryBaysPane />);
    const card = within(bay());
    const primary = card.getByLabelText('Primary charge') as HTMLSelectElement;
    expect(primary.disabled).toBe(false);
    expect([...primary.options].map((o) => o.textContent)).toEqual([
      'None',
      'Alpha (backup)',
      'Motor ejection charge',
      'Zebra',
    ]);
    // The backup slot offers the charges marked as backup and no others.
    expect([...(card.getByLabelText('Backup charge') as HTMLSelectElement).options].map((o) => o.textContent)).toEqual([
      'None',
      'Alpha (backup)',
    ]);
    fireEvent.change(primary, { target: { value: 'z' } });
    fireEvent.change(card.getByLabelText('Backup charge'), { target: { value: 'a' } });
    expect(recoveryCharges(state()).map((c) => [c.nodeId, c.backup, c.deviceId])).toEqual([
      ['z', false, 'main'],
      ['a', true, 'main'],
    ]);
    // The bay flies the picked parts' powder.
    expect(bayRecord(state(), 'upper', 'main')).toMatchObject({ primaryKg: 0.002, backupKg: 0.001 });
    fireEvent.change(card.getByLabelText('Primary charge'), { target: { value: '' } });
    expect(recoveryCharges(state()).map((c) => c.nodeId)).toEqual(['a']);
    // The part is still in the design.
    expect(JSON.stringify(state())).toContain('Zebra');
  });

  it('gives a main packed in the nose cone its own bay, with charges picked from anywhere in the rocket', () => {
    const t = tree();
    const stage = t.components[0]!;
    const upper = stage.children![0]!;
    upper.children![0] = { ...upper.children![0]!, drogue: true, name: 'Drogue' };
    upper.children!.push({
      id: 'c',
      type: 'masscomponent',
      name: 'Nose charge',
      mass: 0.002,
      massComponentType: 'deploymentcharge',
    });
    stage.children!.unshift({
      id: 'nose',
      type: 'nosecone',
      name: 'Nose',
      length: 0.3,
      aftRadius: 0.04,
      thickness: 0.002,
      children: [{ id: 'big', type: 'parachute', name: 'Big chute', length: 0.05, position: at(0.2) }],
    } as never);
    useWorkspaceStore.setState({ tree: t });
    renderWithProviders(<RecoveryBaysPane />);
    const card = within(screen.getByRole('region', { name: 'Main bay: Nose' }));
    expect(screen.getByRole('region', { name: 'Drogue bay: Upper' })).toBeTruthy();
    fireEvent.change(card.getByLabelText('Primary charge'), { target: { value: 'c' } });
    expect(recoveryCharges(state()).map((c) => [c.nodeId, c.role, c.tubeId, c.deviceId])).toEqual([
      ['c', 'main', 'nose', 'big'],
    ]);
  });

  it('keeps the backup charge when the primary is picked or its powder typed, on a design with no saved figures', () => {
    const t = tree();
    const link = { massComponentType: 'deploymentcharge', chargeDevice: 'main' };
    t.components[0]!.children![0]!.children!.push(
      { id: 'p', type: 'masscomponent', name: 'P', mass: 0.001, ...link, chargeOrder: 'primary' },
      { id: 'b', type: 'masscomponent', name: 'B', mass: 0.002, ...link, chargeOrder: 'backup' },
      { id: 'x', type: 'masscomponent', name: 'X', mass: 0.003, massComponentType: 'deploymentcharge' },
    );
    useWorkspaceStore.setState({ tree: t });
    renderWithProviders(<RecoveryBaysPane />);
    fireEvent.change(within(bay()).getByLabelText('Primary charge'), { target: { value: 'x' } });
    expect(recoveryCharges(state()).map((c) => [c.nodeId, c.backup])).toEqual([
      ['b', true],
      ['x', false],
    ]);
    // P is off the bay and still in the design.
    expect(JSON.stringify(state())).toContain('"id":"p"');
    expect(bayRecord(state(), 'upper', 'main').primaryKg).toBe(0.003);
  });

  it('says so for a stage with no bay to set up', () => {
    useWorkspaceStore.setState({
      tree: { name: 'R', components: [{ id: 'st', type: 'stage', children: [] }] } as never,
    });
    renderWithProviders(<RecoveryBaysPane />);
    expect(document.body.textContent).toMatch(/This stage has no parachute or streamer/);
  });

  it("reads the stage's recovery plan and says what it still needs", () => {
    const chute = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
      id,
      type: 'parachute',
      name,
      length: 0.05,
      position: at(0.1),
      ...extra,
    });
    const withDevices = (...devices: unknown[]) => {
      const t = tree();
      t.components[0]!.children![0]!.children = devices as never;
      act(() => useWorkspaceStore.setState({ tree: t }));
    };
    // Single deployment with two devices: both are mains.
    withDevices(chute('a', 'A'), chute('b', 'B'));
    renderWithProviders(<RecoveryBaysPane />);
    expect(document.body.textContent).toMatch(/set to single deployment.*Dual deployment.*Drogue device.*Main device/);
    // Dual with only the drogue.
    withDevices(chute('a', 'A', { drogue: true }));
    expect(document.body.textContent).toMatch(/dual deployment but has only its drogue/);
    // Dual with a third device that is neither.
    withDevices(chute('a', 'A', { drogue: true }), chute('b', 'B'), chute('c', 'Spare'));
    expect(document.body.textContent).toMatch(/Neither this stage's drogue nor its main, so no bay: Spare\./);
    // A complete plan says nothing.
    withDevices(chute('a', 'A', { drogue: true }), chute('b', 'B'));
    expect(document.body.textContent).not.toMatch(/Neither|only its drogue|single deployment/);
  });
});

describe("the browser's copy of the records", () => {
  const memory = (): KeyValueStore => {
    const m = new Map<string, string>();
    return {
      get: (k) => Promise.resolve(m.get(k) ?? null),
      set: (k, v) => {
        m.set(k, v);
        return Promise.resolve(true);
      },
      remove: (k) => Promise.resolve(void m.delete(k)),
    } as KeyValueStore;
  };

  it('is kept per design name and read back', async () => {
    __setBayStoreForTests(memory());
    const kept = updateBay(tree(), 'upper', 'main', { pressurePa: 90000 });
    await rememberBays('R', kept);
    expect(await savedBays('R')).toEqual({
      '0:Upper': { size: '80.0x600.0', bays: { main: { pressurePa: 90000, tests: [] } } },
    });
    expect(await savedBays('Other')).toBeNull();
  });

  it('gives a tube the records only at the size they were kept for', async () => {
    __setBayStoreForTests(memory());
    await rememberBays('R', updateBay(tree(), 'upper', 'main', { pressurePa: 90000 }));
    const copy = (await savedBays('R'))!;
    expect(restoreBays(tree(), copy).restored).toBe(1);
    const wider = tree();
    (wider.components[0]!.children![0] as Record<string, unknown>)['outerRadius'] = 0.05;
    expect(restoreBays(wider, copy).restored).toBe(0);
  });

  const loadWithCopy = async () => {
    __setBayStoreForTests(memory());
    await rememberBays('R', updateBay(tree(), 'upper', 'main', { pressurePa: 90000 }));
    useWorkspaceStore.setState({ tree: tree(), past: [], future: [], loadedMeta: null, activeDesignId: null });
    renderHook(() => useBayBackup());
    useWorkspaceStore.setState({ loadedMeta: { notes: [] } as never });
    await waitFor(() => expect(useConfirmStore.getState().request).not.toBeNull());
    expect(useConfirmStore.getState().request?.message).toContain('"R"');
    expect(bayRecord(state(), 'upper', 'main').pressurePa).toBeUndefined();
  };

  it('asks before restoring them on load, and the restore is not an undo step', async () => {
    await loadWithCopy();
    useConfirmStore.getState().settle(true);
    await waitFor(() => expect(bayRecord(state(), 'upper', 'main').pressurePa).toBe(90000));
    expect(useWorkspaceStore.getState().past).toEqual([]);
  });

  it('leaves them off and drops the copy when declined', async () => {
    const previous = getDesignLibrary();
    setDesignLibrary(new DesignLibrary(memory()));
    try {
      await loadWithCopy();
      useConfirmStore.getState().settle(false);
      await waitFor(async () => expect(await savedBays('R')).toBeNull());
      expect(bayRecord(state(), 'upper', 'main').pressurePa).toBeUndefined();
    } finally {
      setDesignLibrary(previous);
    }
  });

  it('moves the copy to the new name when the rocket is renamed', async () => {
    const previous = getDesignLibrary();
    setDesignLibrary(new DesignLibrary(memory()));
    __setBayStoreForTests(memory());
    try {
      const meta = { notes: [] } as never;
      const kept = updateBay(tree(), 'upper', 'main', { pressurePa: 90000 });
      useWorkspaceStore.setState({ tree: kept, loadedMeta: meta, activeDesignId: null });
      renderHook(() => useBayBackup());
      await waitFor(async () => expect(await savedBays('R')).not.toBeNull());
      useWorkspaceStore.setState({ tree: { ...kept, name: 'S' } });
      await waitFor(async () => expect(await savedBays('R')).toBeNull(), { timeout: 4000 });
      expect(await savedBays('S')).not.toBeNull();
    } finally {
      setDesignLibrary(previous);
    }
  });

  it('keeps nothing for a design with no records', async () => {
    __setBayStoreForTests(memory());
    await rememberBays('R', tree());
    expect(await savedBays('R')).toBeNull();
  });
});
