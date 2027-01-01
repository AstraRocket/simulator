import type { PlotContent, PlotRow } from '../../engine/types';
import { isRecord } from '../app/numbers';
import { hexOf, parseHexColor } from '../design/colorHex';
import { EVENT_NAME, MAX_Q } from './eventNames';

export type { PlotContent, PlotRow };

export const PLOT_LAYOUTS = ['combined', 'stacked'] as const;
export const PLOT_AXES = ['auto', 'left', 'right'] as const;
export const PLOT_LINES = ['solid', 'dashed', 'dotted', 'dashdot'] as const;
export type PlotLayout = (typeof PLOT_LAYOUTS)[number];
export type PlotAxis = (typeof PLOT_AXES)[number];
export type PlotLineStyle = (typeof PLOT_LINES)[number];

/** Desktop `PlotPanel` allows no more; the automatic axes try every combination. */
export const MAX_PLOT_ROWS = 15;

/** Where a plot is saved: with the design, or in this browser for every design. */
export const PLOT_PLACES = ['design', 'browser'] as const;
export type PlotPlace = (typeof PLOT_PLACES)[number];

/** The saved plot being shown. `base` is what was saved, to tell a change here from a change there. */
export interface SavedPlotRef {
  place: PlotPlace;
  name: string;
  base: PlotContent;
}

export interface FlightPlot extends PlotContent {
  layout: PlotLayout;
  /** The setup panel is open. */
  setup: boolean;
  saved?: SavedPlotRef | undefined;
  /** The unsaved plot last left for another. */
  custom?: PlotContent | undefined;
  showEvents: boolean;
  showPoints: boolean;
}

/** The event types the plot can mark. Max-Q is worked out by the events table, not recorded. */
export const PLOT_EVENTS: readonly string[] = Object.keys(EVENT_NAME).filter((k) => k !== MAX_Q);

const MOTION_EVENTS = [
  'IGNITION',
  'BURNOUT',
  'APOGEE',
  'RECOVERY_DEVICE_DEPLOYMENT',
  'STAGE_SEPARATION',
  'GROUND_HIT',
  'TUMBLE',
];

export interface PlotPreset {
  id: string;
  labelKey: string;
  x: string;
  rows: PlotRow[];
  events: string[];
}

const row = (key: string, axis: PlotAxis = 'auto'): PlotRow => ({ key, axis });

const VERTICAL: PlotPreset = {
  id: 'vertical',
  labelKey: 'flightPlot.preset.vertical',
  x: 'time',
  rows: [row('altitude', 'left'), row('Vz'), row('Az')],
  events: MOTION_EVENTS,
};

/** Desktop's own (`SimulationPlotConfiguration`), less the computation time, which the kernel does not send. */
export const PLOT_PRESETS: readonly PlotPreset[] = [
  VERTICAL,
  {
    id: 'total',
    labelKey: 'flightPlot.preset.total',
    x: 'time',
    rows: [row('altitude', 'left'), row('velocity'), row('acceleration')],
    events: MOTION_EVENTS,
  },
  {
    id: 'side',
    labelKey: 'flightPlot.preset.side',
    x: 'Px',
    rows: [row('altitude')],
    events: MOTION_EVENTS,
  },
  {
    id: 'ground',
    labelKey: 'flightPlot.preset.ground',
    x: 'Px',
    rows: [row('Py', 'left'), row('altitude', 'right')],
    events: ['IGNITION', 'BURNOUT', 'APOGEE', 'RECOVERY_DEVICE_DEPLOYMENT', 'GROUND_HIT'],
  },
  {
    id: 'stability',
    labelKey: 'flightPlot.preset.stability',
    x: 'time',
    rows: [row('stability', 'left'), row('cpLocation', 'right'), row('cgLocation', 'right')],
    events: MOTION_EVENTS,
  },
  {
    id: 'drag',
    labelKey: 'flightPlot.preset.drag',
    x: 'mach',
    rows: [row('Cd', 'left'), row('Cdf', 'left'), row('Cdb', 'left'), row('Cdp', 'left')],
    events: [],
  },
  {
    id: 'roll',
    labelKey: 'flightPlot.preset.roll',
    x: 'time',
    rows: [row('rollRate', 'left'), row('CτΦ', 'right'), row('CfΦ', 'right'), row('CζΦ', 'right')],
    events: [...MOTION_EVENTS, 'LAUNCHROD'],
  },
  {
    id: 'aoa',
    labelKey: 'flightPlot.preset.aoa',
    x: 'time',
    rows: [row('aoa', 'left'), row('Φ'), row('Θ')],
    events: MOTION_EVENTS,
  },
  {
    id: 'timeStep',
    labelKey: 'flightPlot.preset.timeStep',
    x: 'time',
    rows: [row('dt')],
    events: MOTION_EVENTS,
  },
];

/** The preset these variables and axes are, whatever their colors and events; undefined once changed. */
export function presetOf(plot: Pick<FlightPlot, 'x' | 'rows'>): PlotPreset | undefined {
  return PLOT_PRESETS.find(
    (p) =>
      p.x === plot.x &&
      p.rows.length === plot.rows.length &&
      p.rows.every((r, i) => r.key === plot.rows[i]?.key && r.axis === plot.rows[i]?.axis),
  );
}

export const presetPlot = ({ x, rows, events }: PlotPreset): Pick<FlightPlot, 'x' | 'rows' | 'events'> => ({
  x,
  rows: rows.map((r) => ({ ...r })),
  events: [...events],
});

export const defaultFlightPlot = (): FlightPlot => ({
  layout: 'combined',
  setup: false,
  ...presetPlot(VERTICAL),
  icons: false,
  showEvents: true,
  showPoints: false,
});

const oneOf = <T extends string>(all: readonly T[], v: unknown): T | undefined => all.find((x) => x === v);

function rowFrom(v: unknown): PlotRow[] {
  if (!isRecord(v) || typeof v.key !== 'string') return [];
  const rgb = parseHexColor(v.color);
  const color = rgb == null ? undefined : hexOf(rgb);
  const line = oneOf(PLOT_LINES, v.line);
  return [{ key: v.key, axis: oneOf(PLOT_AXES, v.axis) ?? 'auto', ...(color && { color }), ...(line && { line }) }];
}

/** In one key order, so equal plots make equal JSON. */
export const plotContent = ({ x, rows, events, icons }: PlotContent): PlotContent => ({
  x,
  rows: rows.flatMap(rowFrom),
  events: PLOT_EVENTS.filter((e) => events.includes(e)),
  icons,
});

/** Undefined when `v` names no X axis or no rows. */
export function plotContentFrom(v: unknown): PlotContent | undefined {
  if (!isRecord(v) || typeof v.x !== 'string' || !Array.isArray(v.rows)) return undefined;
  const events: unknown[] = Array.isArray(v.events) ? v.events : [];
  return {
    x: v.x,
    rows: v.rows.flatMap(rowFrom).slice(0, MAX_PLOT_ROWS),
    events: PLOT_EVENTS.filter((e) => events.includes(e)),
    icons: v.icons === true,
  };
}

function refFrom(v: unknown): SavedPlotRef | undefined {
  if (!isRecord(v) || typeof v.name !== 'string') return undefined;
  const place = oneOf(PLOT_PLACES, v.place);
  const base = plotContentFrom(v.base);
  return place && base && { place, name: v.name, base };
}

export function flightPlotFrom(v: unknown): FlightPlot {
  const d = defaultFlightPlot();
  if (!isRecord(v)) return d;
  const bool = (x: unknown, or: boolean) => (typeof x === 'boolean' ? x : or);
  const saved = refFrom(v.saved);
  const custom = plotContentFrom(v.custom);
  return {
    layout: oneOf(PLOT_LAYOUTS, v.layout) ?? d.layout,
    setup: bool(v.setup, d.setup),
    x: typeof v.x === 'string' ? v.x : d.x,
    rows: Array.isArray(v.rows) ? v.rows.flatMap(rowFrom).slice(0, MAX_PLOT_ROWS) : d.rows,
    events: Array.isArray(v.events) ? PLOT_EVENTS.filter((e) => (v.events as unknown[]).includes(e)) : d.events,
    icons: bool(v.icons, d.icons),
    showEvents: bool(v.showEvents, d.showEvents),
    showPoints: bool(v.showPoints, d.showPoints),
    ...(saved && { saved }),
    ...(custom && { custom }),
  };
}
