// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { ChartCard } from '../../../../src/components/canvas/aero/AeroCharts';
import { FlightChart, type ChartFlight } from '../../../../src/components/canvas/charts/FlightChart';
import { FlightChartPanel } from '../../../../src/components/canvas/charts/FlightChartPanel';
import { FlightXYPanel } from '../../../../src/components/canvas/charts/FlightXYPanel';
import { SERIES, type Branch } from '../../../../src/components/canvas/charts/flightChartTraces';
import { renderWithProviders, seedSettings } from '../../../testing/renderWithProviders';
import type { FlightSeries } from '../../../../src/engine/types';
import { NO_VALUE } from '../../../../src/i18n/noValue';

const STACKED = { flightPlot: { layout: 'stacked' } };

afterEach(() => localStorage.clear());

const flight = {
  id: 'sim-1',
  name: 'Simulation 1',
  result: {
    summary: { flightTime: 4 },
    events: [],
    series: {
      time: [0, 1, 2, 3, 4],
      altitude: [0, 100, 150, 100, 0],
      velocity: [0, 80, 0, -30, -5],
      acceleration: [50, 10, -9.8, -9.8, 0],
    },
  },
} as unknown as ChartFlight;

const meta = (key: string) => SERIES.find((m) => m.key === key)!;
const branch = (key: string, series: Partial<FlightSeries>): Branch =>
  ({ key, name: key, color: '#000', events: [], series }) as unknown as Branch;

describe('the live region', () => {
  it('reads a value to the decimals its panel header shows', () => {
    seedSettings({ ...STACKED, flightSeries: ['velocity'] });
    renderWithProviders(<FlightChart flight={flight} />);
    fireEvent.keyDown(screen.getByRole('group', { name: /Flight charts/ }), { key: 'End' });
    const text = screen.getByRole('status').textContent ?? '';
    // The crosshair value takes the header's decimals (none at a 110 m/s span), not its own.
    expect(text).toMatch(/Velocity \S*5 m\/s/);
    expect(text).not.toContain('5.00');
  });
});

describe('the live region past the primary stage’s data', () => {
  it('reads no value where the panel header shows none', () => {
    seedSettings({ ...STACKED, flightSeries: ['velocity', 'altitude'] });
    const ended = {
      ...flight,
      result: {
        ...flight.result,
        series: { ...flight.result.series, velocity: [0, 80, 0, -30, null] },
      },
    } as unknown as ChartFlight;
    renderWithProviders(<FlightChart flight={ended} />);
    fireEvent.keyDown(screen.getByRole('group', { name: /Flight charts/ }), { key: 'End' });
    const text = screen.getByRole('status').textContent ?? '';
    expect(text).toMatch(/Altitude/);
    expect(text).not.toMatch(/Velocity/);
  });
});

describe('a stage reports only inside its own flight', () => {
  const branches = [
    branch('sustainer', { time: [0, 1, 2], altitude: [0, 10, 5], velocity: [0, 8, 4] }),
    branch('booster', { time: [0, 1, 2, 3, 4], altitude: [0, 4, 6, 3, 0], velocity: [0, 2, 1, 0, 0] }),
  ];

  const panel = (hoverT: number | null) =>
    renderWithProviders(
      <FlightChartPanel
        meta={meta('altitude')}
        branches={branches}
        w={400}
        X={(t) => t * 100}
        hoverT={hoverT}
        clipT={4}
        events={[]}
      />,
    ).container;

  it('the panel header shows no value past the primary stage’s landing', () => {
    const head = panel(3).querySelector('.text-ink-strong')!.textContent ?? '';
    expect(head).toBe(NO_VALUE);
    expect(screen.queryByText('peak')).toBeNull();
  });

  it('the panel header names the peak when there is no crosshair', () => {
    const head = panel(null).querySelector('.text-ink-strong')!.textContent ?? '';
    expect(head).toMatch(/^10/);
    expect(screen.getByText('peak')).toBeTruthy();
  });

  it('the velocity-altitude panel draws no dot for a stage already down', () => {
    const { container } = renderWithProviders(
      <FlightXYPanel
        meta={meta('velocityAltitude')}
        branches={branches}
        w={400}
        height={200}
        hoverT={3}
        expanded={false}
        onToggleExpand={() => {}}
      />,
    );
    expect(container.querySelectorAll('circle')).toHaveLength(1);
  });

  const xyPanel = (hoverT: number | null) =>
    renderWithProviders(
      <FlightXYPanel
        meta={meta('velocityAltitude')}
        branches={branches}
        w={400}
        height={200}
        hoverT={hoverT}
        expanded={false}
        onToggleExpand={() => {}}
      />,
    ).container;

  it('the velocity-altitude header names the peak when there is no crosshair', () => {
    const head = xyPanel(null).querySelector('.text-ink-strong')!.textContent ?? '';
    expect(head).toMatch(/^8/);
    expect(screen.getByText('peak')).toBeTruthy();
  });

  it('the velocity-altitude header names a descent faster than the climb', () => {
    const descending = [branch('only', { time: [0, 1, 2, 3], altitude: [0, 10, 8, 2], velocity: [0, 5, -3, -12] })];
    const { container } = renderWithProviders(
      <FlightXYPanel
        meta={meta('velocityAltitude')}
        branches={descending}
        w={400}
        height={200}
        hoverT={null}
        expanded={false}
        onToggleExpand={() => {}}
      />,
    );
    const head = container.querySelector('.text-ink-strong')!.textContent ?? '';
    expect(head).toMatch(/12/);
  });

  it('the velocity-altitude header names the fastest stage, not only the primary', () => {
    const faster = [
      branch('sustainer', { time: [0, 1, 2], altitude: [0, 10, 5], velocity: [0, 8, 4] }),
      branch('booster', { time: [0, 1, 2], altitude: [0, 4, 6], velocity: [0, 30, 1] }),
    ];
    const { container } = renderWithProviders(
      <FlightXYPanel
        meta={meta('velocityAltitude')}
        branches={faster}
        w={400}
        height={200}
        hoverT={null}
        expanded={false}
        onToggleExpand={() => {}}
      />,
    );
    expect(container.querySelector('.text-ink-strong')!.textContent).toMatch(/^30/);
  });

  it('the velocity-altitude header shows no value past the primary stage’s landing', () => {
    const head = xyPanel(3).querySelector('.text-ink-strong')!.textContent ?? '';
    expect(head).toBe(NO_VALUE);
    expect(screen.queryByText('peak')).toBeNull();
  });
});

describe('the zoom-in button', () => {
  it('disables at the narrowest window', () => {
    seedSettings({ ...STACKED, flightSeries: ['altitude'] });
    renderWithProviders(<FlightChart flight={flight} />);
    const zoomIn = screen.getByRole('button', { name: 'Zoom in' }) as HTMLButtonElement;
    expect(zoomIn.disabled).toBe(false);
    for (let i = 0; i < 30 && !zoomIn.disabled; i++) fireEvent.click(zoomIn);
    expect(zoomIn.disabled).toBe(true);
  });
});

describe('Escape on the crosshair', () => {
  it('is spent dropping a crosshair, and left alone when there is none', () => {
    seedSettings({ ...STACKED, flightSeries: ['altitude'] });
    renderWithProviders(<FlightChart flight={flight} />);
    const host = screen.getByRole('group', { name: /Flight charts/ });
    fireEvent.focus(host);
    // fireEvent returns false once a handler called preventDefault.
    expect(fireEvent.keyDown(host, { key: 'Escape' })).toBe(false);
    expect(fireEvent.keyDown(host, { key: 'Escape' })).toBe(true);
  });
});

describe('Escape on the aero crosshair', () => {
  function Card() {
    const [hoverM, setHoverM] = useState<number | null>(null);
    return (
      <ChartCard
        title="Cd vs Mach"
        machs={[0.1, 0.2, 0.3]}
        machMin={0.1}
        machMax={0.3}
        series={[{ name: 'Power-off', color: '#000', values: [0.4, 0.5, 0.6] }]}
        unit=""
        digits={3}
        hoverM={hoverM}
        setHoverM={setHoverM}
      />
    );
  }

  it('is spent dropping a crosshair, and left alone when there is none', () => {
    renderWithProviders(<Card />);
    const host = screen.getByRole('group', { name: /arrow keys/ });
    fireEvent.keyDown(host, { key: 'End' });
    expect(fireEvent.keyDown(host, { key: 'Escape' })).toBe(false);
    expect(fireEvent.keyDown(host, { key: 'Escape' })).toBe(true);
  });
});

describe('the stage chips', () => {
  const series = { time: [0, 1, 2], altitude: [0, 10, 0], velocity: [0, 5, 0], acceleration: [9, 0, -9] };
  const twoStage = {
    id: 'sim-2',
    name: 'Simulation 2',
    result: {
      summary: { flightTime: 2 },
      events: [],
      series,
      branches: [
        { name: 'Sustainer', events: [], series },
        { name: 'Booster', events: [], series },
      ],
    },
  } as unknown as ChartFlight;
  const chip = (name: string) => screen.getByRole('button', { name });

  it('marks the only stage still shown as unavailable, with the reason', () => {
    renderWithProviders(<FlightChart flight={twoStage} />);
    expect(chip('Sustainer').getAttribute('aria-disabled')).toBeNull();

    fireEvent.click(chip('Booster'));
    expect(chip('Booster').getAttribute('aria-pressed')).toBe('false');
    const last = chip('Sustainer');
    expect(last.getAttribute('aria-disabled')).toBe('true');
    expect(last.getAttribute('title')).toBe('At least one stage stays on the chart.');

    fireEvent.click(last);
    expect(chip('Sustainer').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chip('Booster'));
    expect(chip('Sustainer').getAttribute('aria-disabled')).toBeNull();
  });
});

describe('the aero window', () => {
  const charged = {
    id: 'sim-3',
    name: 'Simulation 3',
    result: {
      summary: { flightTime: 4 },
      events: [
        { type: 'EJECTION_CHARGE', time: 1 },
        { type: 'APOGEE', time: 3 },
      ],
      series: {
        time: [0, 1, 2, 3, 4],
        altitude: [0, 100, 150, 160, 100],
        stability: [2, 2, 2, 2, 2],
      },
    },
  } as unknown as ChartFlight;

  it('does not end at an ejection charge with no deployment', () => {
    seedSettings({ ...STACKED, flightSeries: ['altitude', 'stability'] });
    renderWithProviders(<FlightChart flight={charged} />);
    const group = screen.getByRole('group', { name: /Flight charts/ });
    fireEvent.keyDown(group, { key: 'End' });
    for (let i = 0; i < 4; i++) fireEvent.keyDown(group, { key: 'ArrowLeft', shiftKey: true });
    const text = screen.getByRole('status').textContent ?? '';
    expect(text).toMatch(/2\.40/);
    expect(text).toMatch(/Stability/);
  });
});

describe('adding a panel for another recorded series', () => {
  const recorded = {
    ...flight,
    result: { ...flight.result, series: { ...flight.result.series, Cd: [0.4, 0.5, 0.6, 0.5, 0.4] } },
  } as unknown as ChartFlight;

  it('opens it from the picker, and its chip closes it again', () => {
    seedSettings({ ...STACKED, flightSeries: ['altitude'] });
    renderWithProviders(<FlightChart flight={recorded} />);
    const picker = screen.getByRole('combobox', { name: 'Add a series…' });
    expect(screen.queryByRole('button', { name: 'Drag coefficient (CD)' })).toBeNull();

    fireEvent.change(picker, { target: { value: 'Cd' } });
    const chip = screen.getByRole('button', { name: 'Drag coefficient (CD)' });
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('option', { name: 'Drag coefficient (CD)' })).toBeNull();

    fireEvent.click(chip);
    expect(screen.queryByRole('button', { name: 'Drag coefficient (CD)' })).toBeNull();
    expect(screen.getAllByRole('option', { name: 'Drag coefficient (CD)' })).toHaveLength(1);
  });
});

describe('plotting one series against another', () => {
  it('adds a pair from the picker, and its chip removes it', () => {
    seedSettings({ ...STACKED, flightSeries: ['altitude'] });
    renderWithProviders(<FlightChart flight={flight} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Add a series…' }), { target: { value: '__pair' } });
    const add = screen.getByRole('button', { name: 'Add chart' });
    expect((add as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByRole('combobox', { name: 'Y axis' }), { target: { value: 'acceleration' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'X axis' }), { target: { value: 'altitude' } });
    fireEvent.click(add);

    const chip = screen.getByRole('button', { name: 'Acceleration vs Altitude' });
    expect(screen.queryByRole('button', { name: 'Add chart' })).toBeNull();
    expect(screen.getAllByText('Acceleration vs Altitude').length).toBeGreaterThanOrEqual(2);
    fireEvent.click(chip);
    expect(screen.queryByRole('button', { name: 'Acceleration vs Altitude' })).toBeNull();
  });

  it('draws two distances to one scale', () => {
    const north = { key: 'Py', label: 'flightVar.Py', unit: '', digits: 0, quantity: 'distance' as const, level: true };
    const east = { key: 'Px', label: 'flightVar.Px', unit: '', digits: 0, quantity: 'distance' as const, level: true };
    const pair = { key: 'xy:Py:Px', label: '', unit: '', digits: 0, xy: { x: east, y: north } };
    const { container } = renderWithProviders(
      <FlightXYPanel
        meta={pair}
        branches={[branch('only', { time: [0, 1, 2], Px: [0, 100, 200], Py: [0, 10, 20] } as never)]}
        w={400}
        height={200}
        hoverT={null}
        expanded={false}
        onToggleExpand={() => {}}
      />,
    );
    const d = container.querySelector('path')!.getAttribute('d')!;
    const pts = d
      .replace(/[ML]/g, ' ')
      .trim()
      .split(/\s+/)
      .map((p) => p.split(',').map(Number));
    const [x0, y0] = pts[0]!;
    const [x1, y1] = pts[pts.length - 1]!;
    expect(Math.abs(x1! - x0!) / Math.abs(y1! - y0!)).toBeCloseTo(10, 1);
  });

  it('draws an aero series on to the ground', () => {
    const stab = meta('stability');
    const pair = { key: 'xy:stability:mach', label: '', unit: '', digits: 0, xy: { x: meta('mach'), y: stab } };
    const { container } = renderWithProviders(
      <FlightXYPanel
        meta={pair}
        branches={[branch('only', { time: [0, 1, 2, 3], mach: [0, 0.3, 0.2, 0.1], stability: [2, 2.1, 2.2, 9] })]}
        w={400}
        height={200}
        hoverT={null}
        expanded={false}
        onToggleExpand={() => {}}
      />,
    );
    expect(container.querySelector('.text-ink-strong')!.textContent).toMatch(/^9/);
  });
});
