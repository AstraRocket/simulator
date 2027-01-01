// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { FlightChart, type ChartFlight } from '../../../../src/components/canvas/charts/FlightChart';
import { clampSpan, pinchSpan, wheelFactor } from '../../../../src/components/canvas/charts/useFlightPlotView';
import { packLabels } from '../../../../src/components/canvas/charts/useFlightPlotFrame';
import { plotEvents, pointAt } from '../../../../src/components/canvas/charts/flightPlotLines';
import { readSettings, renderWithProviders, seedSettings } from '../../../testing/renderWithProviders';

afterEach(() => localStorage.clear());

const series = {
  time: [0, 1, 2, 3, 4],
  altitude: [0, 100, 150, 100, 0],
  velocity: [0, 80, 0, -30, -5],
  acceleration: [50, 10, -9.8, -9.8, 0],
  Vz: [0, 79, 0, -30, -5],
  Az: [49, 10, -9.8, -9.8, 0],
  mach: [0, 0.24, 0, 0.1, 0.02],
  Cd: [0.5, 0.45, 0.6, 0.55, 0.5],
  stability: [null, 2, 2.1, 9, 9],
};
const events = [
  { type: 'BURNOUT', time: 1 },
  { type: 'APOGEE', time: 2 },
  { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 2.01 },
  { type: 'GROUND_HIT', time: 4 },
];
const flight = {
  id: 'sim-1',
  name: 'Simulation 1',
  result: { summary: { flightTime: 4 }, events, series },
} as unknown as ChartFlight;
const staged = {
  ...flight,
  result: {
    ...flight.result,
    branches: [
      { name: 'Sustainer', events, series },
      { name: 'Booster', events: [], series: { ...series, altitude: [0, 40, 30, 10, 0] } },
    ],
  },
} as unknown as ChartFlight;

const show = (f = flight, plot: Record<string, unknown> = {}) => {
  seedSettings({ flightPlot: plot });
  return renderWithProviders(<FlightChart flight={f} />).container;
};
const lines = (c: HTMLElement) => [...c.querySelectorAll('[data-plot-line]')];
const row = (key: string, more = {}) => ({ key, axis: 'auto', ...more });

describe('the combined plot', () => {
  it('opens on vertical motion: three lines in one plot, each with its own look', () => {
    const c = show();
    expect(lines(c)).toHaveLength(3);
    expect(new Set(lines(c).map((l) => l.parentElement!.getAttribute('stroke'))).size).toBe(3);
    expect((screen.getByRole('combobox', { name: 'Plot preset' }) as HTMLSelectElement).value).toBe('vertical');
    expect(screen.getByRole('img', { name: /Altitude: .*Vertical velocity: .*Vertical acceleration: / })).toBeTruthy();
  });

  it('draws a line for each stage of each variable, no two alike', () => {
    const c = show(staged);
    const looks = lines(c).map(
      (l) => `${l.parentElement!.getAttribute('stroke')} ${l.getAttribute('stroke-dasharray')}`,
    );
    expect(looks).toHaveLength(6);
    expect(new Set(looks).size).toBe(6);
    expect(screen.getByText('Booster: Altitude')).toBeTruthy();
  });

  it('keeps a line’s look when another stage is hidden', () => {
    const c = show(staged);
    const before = lines(c)[1]!.parentElement!.getAttribute('stroke');
    fireEvent.click(screen.getByRole('button', { name: 'Sustainer' }));
    expect(lines(c)).toHaveLength(3);
    expect(lines(c)[0]!.parentElement!.getAttribute('stroke')).toBe(before);
  });

  it('draws stability to the ground and leaves a gap where it has no value', () => {
    const c = show(flight, { rows: [row('stability')] });
    const d = lines(c)[0]!.getAttribute('d')!;
    expect(d.match(/[ML]/g)).toHaveLength(4);
  });

  it('lists the presets by name and plots the one picked', () => {
    const c = show();
    const picker = screen.getByRole('combobox', { name: 'Plot preset' });
    const names = within(picker)
      .getAllByRole('option')
      .map((o) => o.textContent!);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    fireEvent.change(picker, { target: { value: 'total' } });
    expect(lines(c)).toHaveLength(3);
    expect(readSettings().flightPlot).toMatchObject({
      x: 'time',
      rows: [{ key: 'altitude' }, { key: 'velocity' }, {}],
    });
  });

  it('says so when the flight recorded none of it', () => {
    const c = show(flight, { rows: [row('CfΦ')] });
    expect(lines(c)).toHaveLength(0);
    expect(screen.getByText('This flight did not record it.')).toBeTruthy();
  });

  it('marks events by upright lines against time, and by symbols on the lines otherwise', () => {
    const c = show(flight, { rows: [row('altitude')] });
    expect(screen.getByText('Apogee, Recovery deployment')).toBeTruthy();
    expect(c.querySelectorAll('path > title')).toHaveLength(0);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show events' }));
    expect(screen.queryByText('Apogee, Recovery deployment')).toBeNull();
  });

  it('puts a symbol on the line for each event when X is not time', () => {
    const c = show(flight, { x: 'mach', rows: [row('Cd')], events: ['APOGEE', 'BURNOUT'] });
    expect([...c.querySelectorAll('path > title')].map((x) => x.textContent)).toEqual(['Burnout', 'Apogee']);
  });

  it('shows a dot for each sample when asked', () => {
    const c = show(flight, { rows: [row('altitude')] });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show data points' }));
    expect(c.querySelector('[data-plot-points]')!.getAttribute('d')!.match(/M/g)).toHaveLength(5);
  });

  it('reads every line at the crosshair, in the key and aloud', () => {
    show();
    const host = screen.getByRole('group', { name: /Flight charts/ });
    fireEvent.keyDown(host, { key: 'End' });
    expect(screen.getByRole('status').textContent).toMatch(/^Time 4\.00 s: Altitude 0/);
    fireEvent.keyDown(host, { key: 'Escape' });
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('zooms with the buttons and back', () => {
    const c = show();
    const before = lines(c)[0]!.getAttribute('d');
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(lines(c)[0]!.getAttribute('d')).not.toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }));
    expect(lines(c)[0]!.getAttribute('d')).toBe(before);
  });
});

describe('the plot setup', () => {
  const open = (plot = {}) => show(flight, { setup: true, ...plot });
  const saved = () => readSettings().flightPlot as { x: string; rows: Record<string, unknown>[]; events: string[] };

  it('adds, changes and removes a variable', () => {
    const c = open({ rows: [row('altitude')] });
    fireEvent.change(screen.getByRole('combobox', { name: 'Add a series…' }), { target: { value: 'Cd' } });
    expect(lines(c)).toHaveLength(2);
    fireEvent.change(screen.getByRole('combobox', { name: 'Axis for Altitude' }), { target: { value: 'right' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Line style for Altitude' }), {
      target: { value: 'dotted' },
    });
    expect(saved().rows[0]).toEqual({ key: 'altitude', axis: 'right', line: 'dotted' });
    expect(lines(c)[0]!.getAttribute('stroke-dasharray')).toBe('2 3');
    fireEvent.change(screen.getByRole('combobox', { name: 'Line style for Altitude' }), { target: { value: '' } });
    expect(saved().rows[0]).toEqual({ key: 'altitude', axis: 'right' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Altitude' }));
    expect(saved().rows).toEqual([{ key: 'Cd', axis: 'auto' }]);
  });

  it('draws against any variable, and the preset then reads Custom', () => {
    open();
    fireEvent.change(screen.getByRole('combobox', { name: 'X axis' }), { target: { value: 'mach' } });
    expect(saved().x).toBe('mach');
    expect(screen.getByRole('option', { name: 'Custom' })).toBeTruthy();
  });

  it('chooses the events', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'None' }));
    expect(saved().events).toEqual([]);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Burnout' }));
    expect(saved().events).toEqual(['BURNOUT']);
  });
});

describe('the two layouts', () => {
  it('switch, and the choice is kept', () => {
    const c = show();
    fireEvent.click(screen.getByRole('button', { name: 'Stacked' }));
    expect(lines(c)).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Thrust' })).toBeTruthy();
    expect(readSettings().flightPlot).toMatchObject({ layout: 'stacked' });
    fireEvent.click(screen.getByRole('button', { name: 'Combined' }));
    expect(lines(c)).toHaveLength(3);
  });
});

describe('the plot’s parts', () => {
  it('keeps a span inside the axis and above the smallest', () => {
    expect(clampSpan(-0.2, 0.3)).toEqual([0, 0.5]);
    expect(clampSpan(0.8, 1.2)[1]).toBeCloseTo(1);
    const [a, b] = clampSpan(0.5, 0.5);
    expect(b - a).toBeCloseTo(1 / 500);
  });

  it('zooms a notch of the wheel by 1.2, and a touchpad by less', () => {
    const wheel = (deltaY: number, more = {}) => wheelFactor({ deltaY, deltaMode: 0, ctrlKey: false, ...more });
    expect(wheel(100)).toBeCloseTo(1.2);
    expect(wheel(-100)).toBeCloseTo(1 / 1.2);
    expect(wheel(-900)).toBeCloseTo(1 / 1.2);
    expect(wheel(-10)).toBeCloseTo(1.2 ** -0.1);
    expect(wheel(-10, { ctrlKey: true })).toBeCloseTo(1.2 ** -0.5);
    expect(wheel(3, { deltaMode: 1 })).toBeCloseTo(1.2, 2);
  });

  it('keeps what is between two fingers between them', () => {
    const [a, b] = pinchSpan([0.2, 0.8], 0.5, 0.5, 0.25);
    expect(b - a).toBeCloseTo(0.3);
    expect(a + (b - a) * 0.25).toBeCloseTo(0.5);
    expect(pinchSpan([0.2, 0.8], 9, 0.5, 0.5)).toEqual([0, 1]);
  });

  it('merges events within 0.05 s and orders them', () => {
    expect(plotEvents([...events].reverse(), new Set(['APOGEE', 'RECOVERY_DEVICE_DEPLOYMENT', 'BURNOUT']))).toEqual([
      { time: 1, types: ['BURNOUT'] },
      { time: 2, types: ['APOGEE', 'RECOVERY_DEVICE_DEPLOYMENT'] },
    ]);
  });

  it('has no point outside the stage’s own flight', () => {
    const l = { time: [1, 2], xs: [1, 2], ys: [10, 20] };
    expect(pointAt(l, 0.5)).toBeNull();
    expect(pointAt(l, 1.5)).toEqual({ x: 1.5, y: 15 });
  });
});

describe('the event names', () => {
  const long = 'Burnout, Stage separation, Ignition';
  const pack = (events: { x: number; text: string }[]) =>
    packLabels(events, 50, 750, 800).map(({ hold, row }) => ({ hold, row }));

  it('are held at an edge they would run past', () => {
    expect(
      pack([
        { x: 80, text: long },
        { x: 400, text: long },
        { x: 740, text: long },
      ]),
    ).toEqual([
      { hold: 'start', row: 0 },
      { hold: undefined, row: 0 },
      { hold: 'end', row: 0 },
    ]);
  });

  it('take another row where a held one is in the way', () => {
    expect(
      pack([
        { x: 80, text: long },
        { x: 210, text: 'Burnout' },
      ]),
    ).toEqual([
      { hold: 'start', row: 0 },
      { hold: undefined, row: 1 },
    ]);
  });
});

describe('filling the window', () => {
  const open = () => fireEvent.click(screen.getByRole('button', { name: 'Fill the window' }));
  const filled = () => screen.queryByRole('dialog', { name: 'Flight Plots' });

  it.each(['combined', 'stacked'])('covers the window with the %s charts, and Escape puts them back', (layout) => {
    show(flight, { layout });
    open();
    expect(filled()).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(filled()).toBeNull();
    expect(screen.getByRole('button', { name: 'Fill the window' })).toBeTruthy();
  });

  it('leaves the first Escape to a dialog opened over it', () => {
    show();
    open();
    fireEvent.click(screen.getByRole('button', { name: /CSV/ }));
    expect(screen.getAllByRole('dialog')).toHaveLength(2);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(filled()).toBeTruthy();
  });
});
