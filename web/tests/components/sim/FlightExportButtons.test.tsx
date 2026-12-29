import { STABILITY } from '../../../src/services/flight/simReport';
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as saveFile from '../../../src/services/files/saveFile';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { useWorkspaceStore } from '../../../src/state/store';
import { SimSummary } from '../../../src/components/sim/SimSummary';
import { flightSheet } from '../../../src/components/sim/flightSheet';
import { renderWithProviders, seedSettings } from '../../testing/renderWithProviders';
import type { FlightResult } from '../../../src/engine/types';
import { useUnits, type Units } from '../../../src/prefs/useUnits';
import { useLauncherT } from '../../../src/components/common/useLauncher';

const texts: string[] = [];
const docs: unknown[] = [];
class FakeDoc {
  internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } };
  fontSize = 16;
  constructor(opts: unknown) {
    docs.push(opts);
  }
  splitTextToSize(text: string): string[] {
    return [text];
  }
  getTextWidth(text: string): number {
    return text.length * 0.5 * this.fontSize * (25.4 / 72);
  }
  text(run: string | string[]): this {
    texts.push(...(Array.isArray(run) ? run : [run]));
    return this;
  }
  output(): Blob {
    return new Blob(['%PDF']);
  }
  getFont() {
    return {};
  }
}
for (const m of [
  'setFont',
  'setFontSize',
  'setTextColor',
  'setDrawColor',
  'setLineWidth',
  'line',
  'addPage',
  'setProperties',
]) {
  Object.defineProperty(FakeDoc.prototype, m, {
    value: function (this: FakeDoc, ...args: unknown[]) {
      if (m === 'setFontSize') this.fontSize = args[0] as number;
      return this;
    },
  });
}
vi.mock('jspdf', () => ({ jsPDF: FakeDoc }));
vi.mock('../../../src/services/report/reportFonts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/report/reportFonts')>()),
  loadReportFonts: () => Promise.resolve({}),
}));
const saved: string[] = [];
vi.mock('../../../src/services/files/saveFile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/files/saveFile')>()),
  saveBlob: (_blob: Blob, name: string) => {
    saved.push(name);
    return Promise.resolve();
  },
}));

const flight = (): FlightResult =>
  ({
    summary: {
      maxAltitude: 504,
      maxVelocity: 102,
      maxAcceleration: 94.1,
      maxMachNumber: 0.31,
      timeToApogee: 10.3,
      flightTime: 45.3,
      groundHitVelocity: 6.26,
      launchRodVelocity: 17.8,
      deploymentVelocity: 26.7,
      optimumDelay: 8.5,
    },
    events: [
      { type: 'LAUNCH', time: 0, source: 'Joker' },
      { type: 'BURNOUT', time: 1.8, source: '54mm Motor tube' },
      { type: 'APOGEE', time: 10.33 },
      { type: 'EJECTION_CHARGE', time: 15.8 },
      { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 28.3, source: 'Main' },
      { type: 'GROUND_HIT', time: 45.34 },
    ],
    series: {
      time: [0, 1.8, 10.33, 28.3, 45.34],
      altitude: [0, 119, 504, 90.3, 0],
      velocity: [0, 98.8, 4.7, 26.7, 6.3],
      mach: [0, 0.3, 0.01, 0.08, 0.02],
      Vz: [0, 98, 0, -26, -6],
      Vl: [0, 3, 4.7, 2, 1.5],
      Px: [0, 10, 50, 120, 150],
      Py: [0, 5, 30, 60, 90],
    },
  }) as unknown as FlightResult;

beforeEach(() => {
  texts.length = 0;
  docs.length = 0;
  saved.length = 0;
});

describe('FlightExportButtons', () => {
  it('saves the summary figures, the events and the safety note in one PDF', async () => {
    renderWithProviders(<SimSummary sim={flight()} simName="Sim 1" designName="Joker" />);
    fireEvent.click(screen.getByRole('button', { name: 'Download flight summary (.pdf)' }));
    await waitFor(() => expect(saved).toEqual(['Joker-Sim_1-flight-summary.pdf']));
    const all = texts.join('\n');
    expect(all).toContain('Flight summary');
    expect(all).toContain('Optimum delay');
    expect(all).toContain('Downrange');
    expect(all).toContain('Flight events');
    expect(all).toContain('Burnout 54mm Motor tube');
    expect(all).toContain('These are modeled estimates, not a flight card.');
    expect(all).toContain('Delay used 14.0 s');
    expect(all).toContain('6.26 m/s · Landed');
    // The landing's parts share the next line: vertical on the left, horizontal on the right.
    const vert = texts.indexOf('Landing vert.');
    expect(texts[vert + 1]).toMatch(/^[-−]6\.00 m\/s$/);
    expect(texts[vert + 2]).toBe('Landing horiz.');
    expect(texts[vert + 3]).toBe('1.50 m/s');
    expect(all).toContain('RANGE (M)');
    expect(all).toMatch(/VERTICAL\s+VELOCITY/);
    expect(all).toMatch(/HORIZONTAL\s+VELOCITY/);
    expect(all).toContain('Delay 14.0 s');
    expect(docs).toEqual([{ unit: 'mm', format: 'letter', orientation: 'portrait' }]);
  });
});

describe('the CSV export', () => {
  it('writes the summary figures between the title line and the column header', () => {
    const spy = vi.spyOn(saveFile, 'download').mockImplementation(() => {});
    renderWithProviders(<SimSummary sim={flight()} simName="C6 flight" designName="Big Bertha" />);
    fireEvent.click(screen.getByRole('button', { name: 'Download flight summary and events (.csv)' }));
    expect(spy).toHaveBeenCalledOnce();
    const [file, body] = spy.mock.calls[0]!;
    spy.mockRestore();
    expect(file).toBe('Big_Bertha-C6_flight-flight-events.csv');
    const lines = (body as string).split('\r\n');
    expect(lines[0]).toBe('# Simulation: C6 flight');
    expect(lines[1]).toBe('');
    expect(lines[2]).toMatch(/^# Rod exit,"17\.8 m\/s","[^"]+","[^"]+"$/);
    const head = lines.findIndex((l) => l.startsWith('Time (s),'));
    expect(lines[head - 1]).toBe('');
    const pairs = lines.slice(2, head - 1);
    expect(pairs.every((l) => l.startsWith('# '))).toBe(true);
    expect(pairs.some((l) => l.includes('"Apogee","504 m"') || l.startsWith('# Apogee,"504 m"'))).toBe(true);
    expect(lines[head + 1]).toContain('"Launch"');
  });
});

describe('after every aerodynamic model has flown', () => {
  const before = useWorkspaceStore.getState();
  afterEach(() =>
    act(() =>
      useWorkspaceStore.setState({
        sims: before.sims,
        activeId: before.activeId,
        modelComparison: null,
        hiddenModels: [],
      }),
    ),
  );

  const shown = (hiddenModels: string[] = []) => {
    const own = flight();
    const other = { ...flight(), summary: { ...flight().summary, maxAltitude: 487 } };
    act(() =>
      useWorkspaceStore.setState({
        sims: [{ id: 'x', name: 'X', configId: 'c', launch: {}, result: own }],
        activeId: 'x',
        resultSimId: null,
        hiddenModels,
        modelComparison: {
          simId: 'x',
          own: 'openrocket',
          flights: [
            { model: 'openrocket', result: own },
            { model: 'mmrocket', result: other },
          ],
        },
      } as never),
    );
    renderWithProviders(
      <SimSummary sim={hiddenModels.includes('openrocket') ? other : own} simName="X" designName="Joker" />,
    );
  };

  it('saves each model’s figures and one events table with a Model column as CSV', () => {
    const spy = vi.spyOn(saveFile, 'download').mockImplementation(() => {});
    shown();
    fireEvent.click(screen.getByRole('button', { name: 'Download flight summary and events (.csv)' }));
    const lines = (spy.mock.calls[0]![1] as string).split('\r\n');
    spy.mockRestore();
    const own = lines.indexOf('# OpenRocket');
    const other = lines.indexOf('# MMRocket');
    const head = lines.findIndex((l) => l.startsWith('Model,Time (s),'));
    expect(own).toBeGreaterThan(0);
    expect(other).toBeGreaterThan(own);
    expect(head).toBeGreaterThan(other);
    expect(lines.slice(own, other).join()).toContain('"504 m"');
    expect(lines.slice(other, head).join()).toContain('"487 m"');
    const rows = lines.slice(head + 1).filter(Boolean);
    const count = (name: string) => rows.filter((l) => l.startsWith(`"${name}",`)).length;
    expect(count('MMRocket')).toBeGreaterThan(0);
    expect(count('OpenRocket')).toBe(count('MMRocket'));
    expect(rows).toHaveLength(2 * count('MMRocket'));
    for (const row of rows) expect(row.split(',')).toHaveLength(lines[head]!.split(',').length);
  });

  it.each([
    ['mmrocket', 'OpenRocket', 'MMRocket', '504 m', '487 m'],
    ['openrocket', 'MMRocket', 'OpenRocket', '487 m', '504 m'],
  ])('with %s turned off, saves only the model shown', async (off, on, gone, apogee, goneApogee) => {
    const spy = vi.spyOn(saveFile, 'download').mockImplementation(() => {});
    shown([off]);
    fireEvent.click(screen.getByRole('button', { name: 'Download flight summary and events (.csv)' }));
    const csv = spy.mock.calls[0]![1] as string;
    spy.mockRestore();
    expect(csv).toContain(`# ${on}`);
    expect(csv).toContain(`"${apogee}"`);
    expect(csv).not.toContain(gone);
    expect(csv).not.toContain(`"${goneApogee}"`);
    fireEvent.click(screen.getByRole('button', { name: 'Download flight summary (.pdf)' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(texts.join('\n')).toContain(on);
    expect(texts).not.toContain(gone);
    expect(texts).not.toContain('Aerodynamic models');
    expect(texts).not.toContain('Flight events compared');
    expect(texts.filter((s) => s === 'Flight events')).toHaveLength(1);
  });

  it('saves the comparison table and a section for each model in the PDF', async () => {
    shown();
    fireEvent.click(screen.getByRole('button', { name: 'Download flight summary (.pdf)' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(texts).toContain('Aerodynamic models');
    expect(texts.join('\n')).toMatch(/487 m \([-−]17\.0\)/);
    expect(texts).toContain('Flight events compared');
    expect(texts).toContain('OpenRocket');
    expect(texts).toContain('MMRocket');
    expect(texts.filter((s) => s === 'Flight events')).toHaveLength(2);
    expect(texts.filter((s) => s.includes('These are modeled estimates'))).toHaveLength(1);
  });

  it('leaves the figures turned off out of the PDF’s comparison', async () => {
    seedSettings({ hiddenFigures: ['apogee'] });
    shown();
    fireEvent.click(screen.getByRole('button', { name: 'Download flight summary (.pdf)' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    localStorage.clear();
    expect(texts).toContain('Aerodynamic models');
    expect(texts.join('\n')).not.toMatch(/487 m \([-−]17\.0\)/);
  });
});

describe('flightSheet matches the summary cards', () => {
  it('has every card, in order, with the value the card shows', () => {
    const base = flight();
    const sim = {
      ...base,
      events: [{ type: 'LAUNCHROD', time: 0.2 }, ...base.events],
      series: {
        ...base.series,
        stability: [1.5, 2.5, 3, 3, 3],
        aoa: [0, 0.1, 0.1, 0.1, 0.1],
        Cd: [0.6, 0.512, 0.5, 0.5, 0.5],
        ρ: [1.2, 1.2, 1.2, 1.2, 1.2],
        Vs: [340, 340, 340, 340, 340],
      },
    } as unknown as FlightResult;
    renderWithProviders(<SimSummary sim={sim} />);
    const cards = [...document.querySelectorAll('section[aria-label="Simulation results"] > *')].map((el) => ({
      label: el.firstElementChild?.textContent ?? '',
      value: el.firstElementChild?.nextElementSibling?.firstChild?.textContent ?? '',
    }));
    let units: Units | null = null;
    let t: ((key: string, opts?: Record<string, unknown>) => string) | null = null;
    renderWithProviders(<Capture onUnits={(u, tt) => ((units = u), (t = tt))} />);
    const sheet = flightSheet(sim, t!, units!, {
      railExitVelocityMin: 15,
      railExitTwrMin: 5,
      landingSpeedMax: 6.096,
      stabilityBands: STABILITY,
      rodLengthM: null,
      deploymentSpeedWarn: 30,
      sharedNames: new Set(),
    });
    // The Landing card's second line is two figures of its own in the sheet.
    const own = sheet.stats.filter((s) => s.label !== 'Landing vert.' && s.label !== 'Landing horiz.');
    expect(sheet.stats.length - own.length).toBe(2);
    expect(own.map((s) => s.label)).toEqual(cards.map((c) => c.label));
    own.forEach((s, i) => expect(s.value.startsWith(cards[i]!.value)).toBe(true));
    const value = (label: string) => own.find((s) => s.label === label)?.value;
    expect(value('Cd at Max-Q')).toBe('0.512');
    expect(value('Min margin in boost')).toMatch(/^1\.61 cal/);
    expect(value('Max margin in boost')).toMatch(/^2\.50 cal/);
  });
});

function Capture({
  onUnits,
}: {
  onUnits: (u: Units, t: (key: string, opts?: Record<string, unknown>) => string) => void;
}) {
  onUnits(useUnits(), useLauncherT('shown'));
  return null;
}
