import { describe, expect, it } from 'vitest';
import {
  MAX_PLOT_ROWS,
  PLOT_EVENTS,
  PLOT_PRESETS,
  defaultFlightPlot,
  flightPlotFrom,
  presetOf,
  presetPlot,
} from '../../../src/services/flight/flightPlot';
import { seriesColumn } from '../../../src/services/flight/flightColumns';

describe('the plot presets', () => {
  it('start with vertical motion, as on desktop', () => {
    expect(presetOf(defaultFlightPlot())?.id).toBe('vertical');
  });

  it('name only variables and events the app knows', () => {
    for (const p of PLOT_PRESETS) {
      for (const key of [p.x, ...p.rows.map((r) => r.key)]) {
        expect(key === 'rollRate' || !!seriesColumn(key), `${p.id}: ${key}`).toBe(true);
      }
      for (const e of p.events) expect(PLOT_EVENTS, p.id).toContain(e);
    }
  });

  it('are each found again, and lost once an axis changes', () => {
    for (const p of PLOT_PRESETS) expect(presetOf(presetPlot(p))?.id).toBe(p.id);
    const plot = defaultFlightPlot();
    plot.rows[1]!.axis = 'right';
    expect(presetOf(plot)).toBeUndefined();
  });

  it('keep their name when only a color changes', () => {
    const plot = defaultFlightPlot();
    plot.rows[0]!.color = '#123456';
    expect(presetOf(plot)?.id).toBe('vertical');
  });
});

describe('a saved plot', () => {
  it('falls back to the default where it is unusable', () => {
    expect(flightPlotFrom(undefined)).toEqual(defaultFlightPlot());
    expect(flightPlotFrom({ layout: 'sideways', x: 4, rows: 'none', events: null })).toEqual(defaultFlightPlot());
  });

  it('keeps what is usable of each row', () => {
    const { rows } = flightPlotFrom({
      rows: [
        { key: 'Cd', axis: 'up', color: '#000000', line: 'wavy' },
        { axis: 'left' },
        { key: 'mach', line: 'dotted' },
      ],
    });
    expect(rows).toEqual([
      { key: 'Cd', axis: 'auto', color: '#000000' },
      { key: 'mach', axis: 'auto', line: 'dotted' },
    ]);
  });

  it('keeps an empty plot, drops unknown events and caps the rows', () => {
    expect(flightPlotFrom({ rows: [], events: ['APOGEE', 'PARTY'] })).toMatchObject({ rows: [], events: ['APOGEE'] });
    const many = Array.from({ length: 40 }, () => ({ key: 'Cd' }));
    expect(flightPlotFrom({ rows: many }).rows).toHaveLength(MAX_PLOT_ROWS);
  });
});
