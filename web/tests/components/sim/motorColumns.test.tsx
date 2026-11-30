// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { seedSettings } from '../../testing/renderWithProviders';
import { SettingsProvider } from '../../../src/state/SettingsProvider';
import { ALIGN, COLUMNS, heading, useVisibleColumns } from '../../../src/components/sim/motorColumns';
import { useUnits, type Units } from '../../../src/prefs/useUnits';
import { METRIC_UNITS } from '../../../src/prefs/units';
import { NO_VALUE } from '../../../src/i18n/noValue';
import { nsKey } from '../../../src/services/storage/storageKeys';
import { compareSortKeys } from '../../../src/services/app/sortKeys';
import type { CatalogMotor } from '../../../src/services/motors/motorDb';
import i18n from '../../../src/i18n';

const wrapper = ({ children }: { children: ReactNode }) => <SettingsProvider>{children}</SettingsProvider>;

const curve = {
  src: 'Certified',
  samples: [
    [0, 0],
    [1, 0],
  ] as [number, number][],
};

const FULL: CatalogMotor = {
  manufacturer: 'AeroTech',
  designation: 'H128',
  code: 'H128W',
  class: 'H',
  diameter: 29,
  length: 194,
  impulse: 200,
  burn: 1.6,
  mass: 200,
  propWeightG: 94,
  delays: '6,10,14',
  type: 'reload',
  propInfo: 'White Lightning',
  avgThrust: 125,
  maxThrust: 160,
  sparky: true,
  curves: [curve, curve],
};
const SPARSE: CatalogMotor = {
  manufacturer: 'Estes',
  designation: 'C6',
  class: 'C',
  diameter: 18,
  impulse: 10,
  burn: 2,
  mass: 24,
};
const ODD: CatalogMotor = { ...SPARSE, designation: 'D12', class: 'D', type: 'plugged-kit', impulse: 17 };

let u: Units;
const t = i18n.t;
const col = (id: string) => COLUMNS.find((c) => c.id === id)!;
const cell = (id: string, m: CatalogMotor) => col(id).cell(m, u, t);

beforeEach(() => {
  localStorage.clear();
  seedSettings({ units: METRIC_UNITS });
  u = renderHook(() => useUnits(), { wrapper }).result.current;
});

describe('motor grid cells', () => {
  it('prints every column for a motor with every field', () => {
    const cells = Object.fromEntries(COLUMNS.map((c) => [c.id, c.cell(FULL, u, t)]));
    expect(cells).toMatchObject({
      designation: 'H128W',
      code: 'H128',
      manufacturer: 'AeroTech',
      class: 'H',
      diameter: '29.0',
      impulse: '200',
      avg: '125',
      peak: '160',
      burn: '1.6',
      length: '194',
      mass: '200',
      prop: '94.0',
      delays: '6,10,14',
      type: 'Reload',
      propellant: 'White Lightning',
      // 200 N·s from 94 g of propellant.
      isp: '217',
      massFrac: '47%',
      sparky: 'Yes',
      curves: '2',
    });
  });

  it('shows no value for each field a sparse motor lacks', () => {
    for (const id of ['peak', 'length', 'prop', 'delays', 'type', 'propellant', 'isp', 'massFrac', 'sparky']) {
      expect(cell(id, SPARSE), id).toBe(NO_VALUE);
    }
    expect(cell('curves', SPARSE)).toBe('0');
    // With no listed average, impulse over burn time.
    expect(cell('avg', SPARSE)).toBe('5');
  });

  it('prints an unknown motor type as the catalog spells it', () => {
    expect(cell('type', ODD)).toBe('plugged-kit');
  });

  it('heads a quantity column with its unit and a plain one with the label alone', () => {
    expect(heading(col('diameter'), t, u)).toBe('Ø mm');
    expect(heading(col('impulse'), t, u)).toBe('Impulse N·s');
    expect(heading(col('designation'), t, u)).toBe('Motor');
  });

  it('maps every alignment to a text class', () => {
    for (const c of COLUMNS) expect(ALIGN[c.align]).toMatch(/^text-/);
  });
});

describe('motor grid sorting', () => {
  const order = (id: string, desc = false) =>
    [FULL, SPARSE, ODD]
      .map((m) => ({ m, v: col(id).sortVal!(m) }))
      .sort((a, b) => compareSortKeys(a.v, b.v, desc ? -1 : 1))
      .map(({ m }) => m.designation);

  it('orders by the figure each column shows, unknowns last', () => {
    expect(order('designation')).toEqual(['C6', 'D12', 'H128']);
    expect(order('impulse', true)).toEqual(['H128', 'D12', 'C6']);
    expect(order('diameter')).toEqual(['C6', 'D12', 'H128']);
    expect(order('avg')).toEqual(['C6', 'D12', 'H128']);
    expect(order('burn')).toEqual(['H128', 'C6', 'D12']);
    expect(order('peak', true)[0]).toBe('H128');
    expect(order('length')[0]).toBe('H128');
    expect(order('mass')).toEqual(['C6', 'D12', 'H128']);
    expect(order('prop')[0]).toBe('H128');
    expect(order('isp')[0]).toBe('H128');
    expect(order('massFrac')[0]).toBe('H128');
    expect(order('propellant')[0]).toBe('H128');
    expect(order('type')).toEqual(['D12', 'H128', 'C6']);
    expect(order('sparky', true)[0]).toBe('H128');
    expect(order('curves', true)[0]).toBe('H128');
    expect(order('code')).toEqual(['C6', 'D12', 'H128']);
    expect(order('manufacturer')).toEqual(['H128', 'C6', 'D12']);
    expect(order('class')).toEqual(['C6', 'D12', 'H128']);
  });

  it('leaves the delays column unsortable', () => {
    expect(col('delays').sortVal).toBeUndefined();
  });
});

describe('the motor grid column chooser', () => {
  const ids = (cols: { id: string }[]) => cols.map((c) => c.id);

  it('starts on the default set, toggles a column, and remembers the choice', () => {
    const { result, unmount } = renderHook(() => useVisibleColumns(), { wrapper });
    expect(ids(result.current.cols)).toContain('impulse');
    expect(ids(result.current.cols)).not.toContain('peak');

    act(() => result.current.toggleCol('peak'));
    act(() => result.current.toggleCol('class'));
    expect(ids(result.current.cols)).toContain('peak');
    expect(ids(result.current.cols)).not.toContain('class');
    unmount();

    const again = renderHook(() => useVisibleColumns(), { wrapper });
    expect(again.result.current.visCols).toContain('peak');
    expect(again.result.current.visCols).not.toContain('class');
  });

  it('keeps the motor column even when the saved choice leaves it out', () => {
    localStorage.setItem(nsKey('motorDash:cols'), JSON.stringify(['class']));
    const { result } = renderHook(() => useVisibleColumns(), { wrapper });
    expect(ids(result.current.cols)).toEqual(['designation', 'class']);
  });

  it('falls back to the default set for an empty saved choice', () => {
    localStorage.setItem(nsKey('motorDash:cols'), JSON.stringify([]));
    const { result } = renderHook(() => useVisibleColumns(), { wrapper });
    expect(ids(result.current.cols)).toContain('impulse');
  });
});
