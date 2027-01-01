import { useMemo, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PLOT_PRESETS,
  plotContent,
  presetOf,
  presetPlot,
  type FlightPlot,
  type PlotPlace,
} from '../../../services/flight/flightPlot';
import { getSavedPlotStore } from '../../../services/flight/savedPlotStore';
import {
  plotNamed,
  samePlot,
  savedPlotsOf,
  shownPlot,
  withPlot,
  withSavedPlots,
  withoutPlot,
  type SavedPlot,
} from '../../../services/flight/savedPlots';
import { confirm, confirmDelete } from '../../../state/confirmStore';
import { useWorkspaceStore } from '../../../state/store';

/** The list's value for the plot that is neither a preset nor saved. */
export const CUSTOM_PLOT = '__custom';
export const savedValue = (place: PlotPlace, name: string): string => `${place}:${name}`;

/** The plots to pick from, which one is on screen, and keeping it under a name. */
export function useSavedPlots(plot: FlightPlot, set: (patch: Partial<FlightPlot>) => void) {
  const { t } = useTranslation();
  const store = getSavedPlotStore();
  const browser = useSyncExternalStore(store.subscribe, store.snapshot);
  const tree = useWorkspaceStore((s) => s.tree);
  const applyTreeAction = useWorkspaceStore((s) => s.applyTreeAction);
  const lists = useMemo(() => ({ design: savedPlotsOf(tree), browser }), [tree, browser]);

  const shown = shownPlot(plot, lists);
  const preset = shown ? undefined : presetOf(plot);
  const isCustom = !shown && !preset;

  const show = (place: PlotPlace, saved: SavedPlot, more: Partial<FlightPlot> = {}) => {
    const base = plotContent(saved);
    set({ ...base, saved: { place, name: saved.name, base }, ...more });
  };
  const inDesign = (change: (list: SavedPlot[]) => SavedPlot[]) =>
    applyTreeAction((tr) => withSavedPlots(tr, change(savedPlotsOf(tr))));

  /** True once another plot is on screen. */
  const pick = async (value: string): Promise<boolean> => {
    if (shown?.changed) {
      const yes = await confirm({
        message: t('flightPlot.discardConfirm', { name: shown.plot.name }),
        confirmLabel: t('common.discard'),
        danger: true,
      });
      if (!yes) return false;
    }
    // Only one unsaved plot is kept, and it comes back from the list.
    const left: Partial<FlightPlot> = isCustom ? { custom: plotContent(plot) } : {};
    const found = PLOT_PRESETS.find((p) => p.id === value);
    if (found) set({ ...presetPlot(found), saved: undefined, ...left });
    else if (value === CUSTOM_PLOT) {
      if (!plot.custom) return false;
      set({ ...plot.custom, saved: undefined });
    } else {
      const [place, name] = value.startsWith('design:')
        ? (['design', value.slice('design:'.length)] as const)
        : (['browser', value.slice('browser:'.length)] as const);
      const saved = plotNamed(lists[place], name);
      if (!saved) return false;
      show(place, saved, left);
    }
    return true;
  };

  /** Replaces the plot already there under that name. */
  const save = async (name: string, place: PlotPlace) => {
    const saved: SavedPlot = { name: name.trim(), ...plotContent(plot) };
    if (place === 'browser') await store.save([saved]);
    else inDesign((list) => withPlot(list, saved));
    show(place, saved, plot.custom && samePlot(plot.custom, plot) ? { custom: undefined } : {});
  };

  const rename = async (name: string) => {
    if (!shown) return;
    const { place, plot: old } = shown;
    const saved: SavedPlot = { ...old, name: name.trim() };
    if (place === 'browser') await store.rename(old.name, saved);
    else inDesign((list) => withPlot(withoutPlot(list, old.name), saved));
    set({ saved: { place, name: saved.name, base: plotContent(saved) } });
  };

  /** What is on screen stays, as an unsaved plot. */
  const remove = async () => {
    if (!shown || !(await confirmDelete(t('flightPlot.deleteConfirm', { name: shown.plot.name })))) return;
    if (shown.place === 'browser') await store.remove(shown.plot.name);
    else inDesign((list) => withoutPlot(list, shown.plot.name));
    set({ saved: undefined });
  };

  /** An edit: it belongs to the saved plot on screen, however that was found. */
  const edit = (patch: Partial<FlightPlot>) =>
    set(
      shown ? { ...patch, saved: { place: shown.place, name: shown.plot.name, base: plotContent(shown.plot) } } : patch,
    );

  return {
    lists,
    shown,
    value: shown ? savedValue(shown.place, shown.plot.name) : (preset?.id ?? CUSTOM_PLOT),
    name: shown ? shown.plot.name : preset ? t(preset.labelKey) : t('flightPlot.custom'),
    hasCustom: isCustom || !!plot.custom,
    pick,
    save,
    rename,
    remove,
    edit,
  };
}

export type SavedPlots = ReturnType<typeof useSavedPlots>;
