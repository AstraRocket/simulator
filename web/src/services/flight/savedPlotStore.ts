import { IndexedDbKeyValueStore } from '../storage/idbKeyValueStore';
import { JsonListStore } from '../storage/jsonListStore';
import type { KeyValueStore } from '../storage/keyValueStore';
import { nsKey } from '../storage/storageKeys';
import { sameName } from '../app/names';
import { savedPlotFrom, type SavedPlot } from './savedPlots';

const KEY = nsKey('plots:saved');

export const plotId = (plot: Pick<SavedPlot, 'name'>): string => plot.name.trim().toLowerCase();
export const isSavedPlot = (v: unknown): v is SavedPlot => savedPlotFrom(v) !== undefined;

/** The plots saved in this browser. `subscribe` and `snapshot` let every chart on screen follow them. */
export class SavedPlotStore {
  private readonly items: JsonListStore<SavedPlot>;
  private readonly listeners = new Set<() => void>();
  private shown: readonly SavedPlot[] = [];

  constructor(kv: KeyValueStore = new IndexedDbKeyValueStore()) {
    this.items = new JsonListStore(KEY, isSavedPlot, plotId, kv, (p) => savedPlotFrom(p) ?? p);
  }

  list(): Promise<SavedPlot[]> {
    return this.items.list();
  }

  async save(plots: readonly SavedPlot[]): Promise<void> {
    await this.items.upsert(plots);
    await this.refresh();
  }

  async remove(name: string): Promise<void> {
    await this.items.remove(plotId({ name }));
    await this.refresh();
  }

  /** Saved under the new name before the old one goes, so a refused write loses nothing. */
  async rename(from: string, plot: SavedPlot): Promise<void> {
    await this.items.upsert([plot]);
    if (!sameName(from, plot.name)) await this.items.remove(plotId({ name: from }));
    await this.refresh();
  }

  private async refresh(): Promise<void> {
    this.shown = await this.items.list();
    for (const tell of this.listeners) tell();
  }

  readonly subscribe = (tell: () => void): (() => void) => {
    this.listeners.add(tell);
    void this.refresh();
    return () => this.listeners.delete(tell);
  };

  readonly snapshot = (): readonly SavedPlot[] => this.shown;
}

let store = new SavedPlotStore();

export function getSavedPlotStore(): SavedPlotStore {
  return store;
}

export function setSavedPlotStore(next: SavedPlotStore): void {
  store = next;
}
