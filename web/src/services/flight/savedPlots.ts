import type { PlotContent, RocketTree, SavedPlot } from '../../engine/types';
import { isRecord } from '../app/numbers';
import { sameName } from '../app/names';
import { PLOT_PLACES, plotContent, plotContentFrom, presetOf, type FlightPlot, type PlotPlace } from './flightPlot';

export type { SavedPlot };

export type SavedPlotLists = Readonly<Record<PlotPlace, readonly SavedPlot[]>>;

/** Undefined when it has no name or draws nothing that can be read. */
export function savedPlotFrom(v: unknown): SavedPlot | undefined {
  const content = plotContentFrom(v);
  const name = isRecord(v) && typeof v.name === 'string' ? v.name.trim() : '';
  return content && name ? { name, ...content } : undefined;
}

export const samePlot = (a: PlotContent, b: PlotContent): boolean =>
  JSON.stringify(plotContent(a)) === JSON.stringify(plotContent(b));

export const plotNamed = (list: readonly SavedPlot[], name: string): SavedPlot | undefined =>
  list.find((p) => sameName(p.name, name));

export const withoutPlot = (list: readonly SavedPlot[], name: string): SavedPlot[] =>
  list.filter((p) => !sameName(p.name, name));

/** `plot` in place of the one with its name, or added. */
export const withPlot = (list: readonly SavedPlot[], plot: SavedPlot): SavedPlot[] => [
  ...withoutPlot(list, plot.name),
  plot,
];

export function savedPlotsOf(tree: Pick<RocketTree, 'savedPlots'>): SavedPlot[] {
  const list: unknown = tree.savedPlots;
  return Array.isArray(list) ? list.flatMap((v) => savedPlotFrom(v) ?? []) : [];
}

export function withSavedPlots<T extends RocketTree>(tree: T, list: readonly SavedPlot[]): T {
  const { savedPlots: _old, ...rest } = tree;
  return (list.length ? { ...rest, savedPlots: [...list] } : rest) as T;
}

export interface ShownPlot {
  place: PlotPlace;
  plot: SavedPlot;
  /** The plot on screen is no longer as it was saved. */
  changed: boolean;
}

/**
 * The saved plot on screen. One that another design, an undo or another tab has since replaced is not it, so a save
 * cannot overwrite a plot the user never picked; but any saved plot that draws the same is.
 */
export function shownPlot(plot: FlightPlot, lists: SavedPlotLists): ShownPlot | undefined {
  const { saved } = plot;
  const kept = saved && plotNamed(lists[saved.place], saved.name);
  if (kept && samePlot(kept, saved.base)) return { place: saved.place, plot: kept, changed: !samePlot(kept, plot) };
  if (presetOf(plot)) return undefined;
  for (const place of PLOT_PLACES) {
    const same = lists[place].find((p) => samePlot(p, plot));
    if (same) return { place, plot: same, changed: false };
  }
  return undefined;
}
