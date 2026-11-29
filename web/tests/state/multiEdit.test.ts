import { describe, it, expect, beforeEach } from 'vitest';
import { useWorkspaceStore, selectActive, configOf } from '../../src/state/store';
import { pickedSims } from '../../src/state/simSlice';
import { asFlown, isStale } from '../testing/flown';
import { C6 } from '../../src/engine/api';
import { findMounts } from '../../src/services/design/treeEdit';
import { primaryMotor } from '../../src/services/flight/flightConfigs';

const st = () => useWorkspaceStore.getState();
const byName = (n: string) => st().sims.find((x) => x.name === n)!;
const mountId = () => findMounts(st().tree)[0]!.id as string;
const motorOf = (n: string) => primaryMotor(st().tree, configOf(st().configs, byName(n)))!;
const configIdOf = (n: string) => byName(n).configId;
const ignitionOf = (n: string) => configOf(st().configs, byName(n)).motors[mountId()]?.ignitionEvent;

describe('editing across a selection', () => {
  beforeEach(() => {
    st().resetWorkspace();
    const s = st();
    s.setSimsSelected([]);
    while (st().sims.length > 1) st().deleteSim(st().sims[st().sims.length - 1]!.id);
    const first = st().sims[0]!.id;
    st().renameSim(first, 'A');
    st().setActiveId(first);
    st().patchLaunch({ windAverage: 1, launchRodLengthM: 1 });

    st().addSim();
    st().renameSim(st().sims[1]!.id, 'B');
    st().setActiveId(st().sims[1]!.id);
    st().patchLaunch({ windAverage: 2, launchRodLengthM: 2 });

    st().addSim();
    st().renameSim(st().sims[2]!.id, 'C');
    st().setActiveId(st().sims[2]!.id);
    st().patchLaunch({ windAverage: 3, launchRodLengthM: 3 });

    st().setActiveId(first);
    st().setSimsSelected([]);
    st().commitEdit();
    useWorkspaceStore.setState((s) => ({
      sims: s.sims.map((x) => asFlown(s, { ...x, result: { summary: {} } as never })),
    }));
  });

  it('writes to the active simulation alone when nothing is ticked', () => {
    st().patchLaunch({ windAverage: 42 });
    expect(byName('A').launch.windAverage).toBe(42);
    expect(byName('B').launch.windAverage).toBe(2);
    expect(byName('C').launch.windAverage).toBe(3);
  });

  it('writes to every ticked row', () => {
    st().setSimsSelected([byName('A').id, byName('C').id]);
    st().patchLaunch({ windAverage: 42 });
    expect(byName('A').launch.windAverage).toBe(42);
    expect(byName('C').launch.windAverage).toBe(42);
    expect(byName('B').launch.windAverage).toBe(2);
  });

  it('moves ONLY the edited key, leaving each row its own other values', () => {
    st().setSimsSelected([byName('A').id, byName('B').id, byName('C').id]);
    st().patchLaunch({ windAverage: 42 });
    expect(byName('A').launch.launchRodLengthM).toBe(1);
    expect(byName('B').launch.launchRodLengthM).toBe(2);
    expect(byName('C').launch.launchRodLengthM).toBe(3);
  });

  it('ages every row it touched, so their cached results read as stale', () => {
    st().setSimsSelected([byName('A').id, byName('B').id]);
    st().patchLaunch({ windAverage: 7 });
    expect(isStale(byName('A'))).toBe(true);
    expect(isStale(byName('B'))).toBe(true);
    expect(isStale(byName('C'))).toBe(false);
  });

  it('keeps the name single-target, because three rows of one name is no naming', () => {
    st().setSimsSelected([byName('A').id, byName('B').id, byName('C').id]);
    const id = selectActive(st()).id;
    st().renameSim(id, 'Renamed');
    expect(
      st()
        .sims.map((x) => x.name)
        .sort(),
    ).toEqual(['B', 'C', 'Renamed']);
  });

  it('changes the motor for every row flying that configuration, tick or no tick', () => {
    st().setSimsSelected([byName('A').id]);
    const D12 = { ...C6, designation: 'D12' };
    st().setMountMotor(configIdOf('A'), mountId(), D12);
    expect(motorOf('A').designation).toBe('D12');
    expect(motorOf('B').designation).toBe('D12');
    expect(motorOf('C').designation).toBe('D12');
  });

  it('leaves a row flying a different configuration alone', () => {
    st().addConfig();
    const own = st().selectedConfigId!;
    st().setSimConfig(byName('B').id, own);
    st().setMountMotor(own, mountId(), { ...C6, designation: 'D12' });
    expect(motorOf('B').designation).toBe('D12');
    expect(motorOf('A').designation).toBe(C6.designation);
  });

  it('carries ignition with the motor, for the same rows', () => {
    st().setSimsSelected([byName('A').id, byName('B').id]);
    st().setMountIgnition(configIdOf('A'), mountId(), 'burnout', 2);
    expect(ignitionOf('A')).toBe('burnout');
    expect(ignitionOf('B')).toBe('burnout');
  });

  it('ages every row flown on the configuration that changed', () => {
    st().setSimsSelected([byName('A').id]);
    st().setMountMotor(configIdOf('A'), mountId(), { ...C6, designation: 'E9' });
    expect(isStale(byName('A'))).toBe(true);
    expect(isStale(byName('B'))).toBe(true);
  });

  it('merges run-option overrides per row', () => {
    st().setSimsSelected([byName('A').id, byName('B').id]);
    st().setSimPref('timeStep', 0.01);
    expect(byName('A').prefs?.timeStep).toBe(0.01);
    expect(byName('B').prefs?.timeStep).toBe(0.01);
    expect(byName('C').prefs?.timeStep).toBeUndefined();

    st().setSimPref('maxTime', 300);
    expect(byName('A').prefs).toEqual({ timeStep: 0.01, maxTime: 300 });
    expect(byName('B').prefs).toEqual({ timeStep: 0.01, maxTime: 300 });
  });

  it('clears overrides across the selection, and is a no-op when there are none', () => {
    st().setSimsSelected([byName('A').id, byName('B').id]);
    st().setSimPref('timeStep', 0.01);
    st().clearSimPrefs();
    expect(byName('A').prefs).toBeUndefined();
    expect(byName('B').prefs).toBeUndefined();

    const before = st().sims;
    st().clearSimPrefs();
    expect(st().sims).toBe(before);
  });

  it('undoes a bulk edit in one step', () => {
    st().setSimsSelected([byName('A').id, byName('B').id, byName('C').id]);
    st().patchLaunch({ windAverage: 42 });
    st().commitEdit();
    st().undo();
    expect([byName('A'), byName('B'), byName('C')].map((x) => x.launch.windAverage)).toEqual([1, 2, 3]);
  });
});

describe('duplicate, delete and configuration across a selection', () => {
  const names = () => st().sims.map((x) => x.name);
  const id = (n: string) => byName(n).id;

  beforeEach(() => {
    st().resetWorkspace();
    st().setSimsSelected([]);
    while (st().sims.length > 1) st().deleteSim(st().sims[st().sims.length - 1]!.id);
    st().renameSim(st().sims[0]!.id, 'A');
    for (const n of ['B', 'C']) {
      st().addSim();
      st().renameSim(st().sims[st().sims.length - 1]!.id, n);
    }
    st().setActiveId(id('A'));
    st().commitEdit();
  });

  it('copies each ticked row right after its source, and ticks the copies', () => {
    st().setSimsSelected([id('A'), id('C')]);
    st().duplicateSims([id('A'), id('C')]);
    expect(names()).toEqual(['A', 'A copy', 'B', 'C', 'C copy']);
    expect(st().selectedSimIds).toEqual([id('A copy'), id('C copy')]);
    expect(selectActive(st()).name).toBe('A copy');
  });

  it('gives copies of one name distinct names', () => {
    st().renameSim(id('B'), 'A');
    st().duplicateSims(
      st()
        .sims.filter((x) => x.name === 'A')
        .map((x) => x.id),
    );
    const copies = names().filter((n) => n.startsWith('A copy'));
    expect(copies).toHaveLength(2);
    expect(new Set(copies).size).toBe(2);
  });

  it('deletes every ticked row in one undo step, and moves the active row off them', () => {
    st().setSimsSelected([id('A'), id('B')]);
    st().deleteSims([id('A'), id('B')]);
    expect(names()).toEqual(['C']);
    expect(st().selectedSimIds).toEqual([]);
    expect(selectActive(st()).name).toBe('C');
    st().undo();
    expect(names()).toEqual(['A', 'B', 'C']);
  });

  it('refuses to delete every simulation', () => {
    const before = st().sims;
    st().deleteSims(before.map((x) => x.id));
    expect(st().sims).toBe(before);
  });

  it('sets the configuration on every row given, leaving the others', () => {
    const shared = byName('A').configId;
    st().addConfig();
    const own = st().selectedConfigId!;
    st().setSimsConfig([id('A'), id('C')], own);
    expect([byName('A'), byName('B'), byName('C')].map((x) => x.configId)).toEqual([own, shared, own]);
    st().undo();
    expect(byName('C').configId).toBe(shared);
  });
});

describe('picking rows with the mouse', () => {
  const sims = ['a', 'b', 'c', 'd'].map((id) => ({ id })) as never[];
  const pick = (active: string, selected: string[], id: string, how: 'only' | 'toggle' | 'range') =>
    pickedSims(sims, active, selected, id, how);

  it('picks one row alone on a plain click, clearing the ticks', () => {
    expect(pick('a', ['a', 'c'], 'b', 'only')).toEqual({ activeId: 'b', selectedSimIds: [] });
  });

  it('adds the active row and the clicked one on a first Ctrl-click', () => {
    expect(pick('a', [], 'c', 'toggle')).toEqual({ activeId: 'c', selectedSimIds: ['a', 'c'] });
  });

  it('drops a ticked row on Ctrl-click, moving the active row off it', () => {
    expect(pick('c', ['a', 'b', 'c'], 'c', 'toggle')).toEqual({ activeId: 'b', selectedSimIds: ['a', 'b'] });
  });

  it('falls back to one active row when Ctrl-click leaves one', () => {
    expect(pick('c', ['a', 'c'], 'c', 'toggle')).toEqual({ activeId: 'a', selectedSimIds: [] });
  });

  it('never empties the selection', () => {
    expect(pick('a', [], 'a', 'toggle')).toEqual({ activeId: 'a', selectedSimIds: [] });
  });

  it('spans from the active row on Shift-click, either way, keeping it active', () => {
    expect(pick('b', [], 'd', 'range')).toEqual({ activeId: 'b', selectedSimIds: ['b', 'c', 'd'] });
    expect(pick('c', [], 'a', 'range')).toEqual({ activeId: 'c', selectedSimIds: ['a', 'b', 'c'] });
  });
});
