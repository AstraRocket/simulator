import type { StateCreator } from 'zustand';
import { migrateAeroModel } from '../services/flight/aeroModel';
import i18n from '../i18n';
import {
  launchPatchFor,
  overLaunchDefaults,
  type LaunchConditions,
  type LaunchPatch,
} from '../services/design/orkTree';
import { ensureConfig, type FlightConfig } from '../services/flight/flightConfigs';
import {
  changedPrefKeys,
  copySim,
  isOutdated,
  newSimulation,
  nextFreeName,
  type Simulation,
  type SimPrefs,
} from '../services/flight/simulations';
import { loadSettings } from '../services/storage/settings';
import { withAeroTable, type AeroTableKind } from '../services/flight/aeroTables';
import { withFlightExtension, type FlightExtensionKind } from '../services/flight/flightExtensions';
import { sanitizeRules } from '../services/flight/flightRules';
import { stableJson } from '../services/app/stableJson';
import type { AirStart, FlightRule, RollControl, StopSimulation } from '../engine/types';
import { holdsKey, nonEmpty, withKey } from '../services/app/objectKeys';
import type { WorkspaceState } from './store';
import { configOf, defaultConfig, firstSim, selectActive, simPrefsOf } from './workspaceSelectors';
import { insertAfter, replaceById, type EditSteps } from './sliceShared';

export interface SimSlice {
  sims: Simulation[];
  activeId: string;
  selectedSimIds: string[];
  /** Null follows the active row; an id naming no row falls back rather than being pruned. */
  resultSimId: string | null;
  lastRunIds: string[];
  simPrefs: SimPrefs;

  setSimPrefs: (prefs: SimPrefs) => void;
  setActiveId: (id: string) => void;
  setSimConfig: (simId: string, configId: string) => void;
  /** One undo step for every row given. */
  setSimsConfig: (simIds: readonly string[], configId: string) => void;
  patchLaunch: (p: LaunchPatch) => void;
  patchActiveLaunch: (p: Partial<LaunchConditions>) => void;
  addSim: () => void;
  duplicateSim: (id: string) => void;
  /** Each copy goes right after its source; copies of several rows come back ticked. */
  duplicateSims: (ids: readonly string[]) => void;
  deleteSim: (id: string) => void;
  /** Refused when it would leave no simulation. */
  deleteSims: (ids: readonly string[]) => void;
  renameSim: (id: string, name: string) => void;
  /** The active simulation's drag or stability table, from an uploaded CSV; null removes it. */
  setAeroTable: (kind: AeroTableKind, table: { file: string; rows: string[] } | null) => void;
  /** The active simulation's AirStart, StopSimulation or RollControl extension, or none; one undo step until `commitEdit`. */
  setFlightExtension: (kind: FlightExtensionKind, value: AirStart | StopSimulation | RollControl | null) => void;
  /** The active simulation's event rules, an empty list removing them; one undo step until `commitEdit`. */
  setSimRules: (rules: FlightRule[]) => void;
  setSimPref: <K extends keyof SimPrefs>(key: K, value: SimPrefs[K] | null) => void;
  clearSimPrefs: () => void;
  setResultSimId: (id: string | null) => void;
  toggleSimSelected: (id: string) => void;
  /** A click on a row: `only` picks it alone, `toggle` adds or drops it, `range` spans from the active row. */
  pickSim: (id: string, how: SimPick) => void;
  setSimsSelected: (ids: string[]) => void;
}

export type SimPick = 'only' | 'toggle' | 'range';

/** One row picked is the active row alone, held as no ticks; the active row is the range's anchor. */
export function pickedSims(
  sims: readonly Simulation[],
  activeId: string,
  selected: readonly string[],
  id: string,
  how: SimPick,
): { activeId: string; selectedSimIds: string[] } {
  let ids: string[];
  let active = activeId;
  if (how === 'only') {
    ids = [id];
    active = id;
  } else if (how === 'range') {
    const order = sims.map((x) => x.id);
    const from = order.indexOf(activeId);
    const to = order.indexOf(id);
    ids = from < 0 ? [id] : order.slice(Math.min(from, to), Math.max(from, to) + 1);
    if (from < 0) active = id;
  } else {
    const base = selected.length ? selected : [activeId];
    ids = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    if (!ids.length) ids = [id];
    if (ids.includes(id)) active = id;
    else if (!ids.includes(active)) active = ids[ids.length - 1]!;
  }
  // In table order, so the ticks read top to bottom.
  const picked = sims.map((x) => x.id).filter((x) => ids.includes(x));
  return picked.length > 1
    ? { activeId: active, selectedSimIds: picked }
    : { activeId: picked[0] ?? active, selectedSimIds: [] };
}

// Do not subscribe to this: a fresh array per call makes zustand re-render forever.
export const selectRunIds = (s: WorkspaceState): string[] =>
  s.selectedSimIds.length ? s.selectedSimIds : [selectActive(s).id];

// Same subscription caveat as `selectRunIds`.
const selectEditIds = (s: WorkspaceState): string[] => selectRunIds(s);

export const selectOutdated = (s: WorkspaceState, sim: Simulation = selectActive(s)): boolean =>
  isOutdated(sim, s.tree, configOf(s.configs, sim), s.simPrefs);

export const selectRunFailed = (s: WorkspaceState, sim: Simulation = selectActive(s)): boolean => {
  const run = s.simRuns[sim.id];
  return run?.phase === 'failed' && run.tree === s.tree;
};

export function sanitizeSims(sims: Simulation[], configs: FlightConfig[]): Simulation[] {
  const launchDefaults = loadSettings().launchDefaults;
  const known = new Set(configs.map((c) => c.id));
  const fallback = configs[0]!.id;
  const safe = (Array.isArray(sims) ? sims : []).filter((s) => s && typeof s.id === 'string');
  if (!safe.length) return [firstSim(fallback)];
  return safe.map(({ rules, ...s }) => ({
    ...s,
    ...withPrefsModel(s.prefs),
    ...withRules(sanitizeRules(rules)),
    launch: overLaunchDefaults(launchDefaults, s.launch),
    configId: known.has(s.configId) ? s.configId : fallback,
    // Re-attached by the workspace store before this sees them (workspaceStore.withResults).
    result: s.result ?? null,
  }));
}

/** Own settings saved before the model choice: either RASAero switch on read as MMRocket. */
function withPrefsModel(prefs: Simulation['prefs']): { prefs?: Simulation['prefs'] } {
  if (!prefs || !('rogersKbf' in prefs || 'supersonicAero' in prefs)) return prefs ? { prefs } : {};
  const migrated: Record<string, unknown> = { ...prefs };
  migrateAeroModel(migrated);
  return { prefs: migrated };
}

/** The simulations with one's passthrough XML replaced, the key left out when there is none. */
const withXmlExtra = (sims: Simulation[], id: string, xmlExtra: string[] | undefined): Simulation[] =>
  replaceById(sims, id, ({ xmlExtra: _, ...x }) => ({ ...x, ...(xmlExtra ? { xmlExtra } : {}) }));

/** The rules field as a simulation stores it: absent when there are none. */
const withRules = (rules: FlightRule[] | undefined): { rules?: FlightRule[] } => (rules?.length ? { rules } : {});

/** Names are never reused, even after deletions. */
function uniqueSimName(sims: Simulation[], label: (n: number) => string, start: number): string {
  const taken = new Set(sims.map((x) => x.name));
  let n = start;
  while (taken.has(label(n))) n++;
  return label(n);
}

interface SimSliceShared extends EditSteps {
  seed: Simulation;
}

export const createSimSlice =
  ({ seed, beginEdit, recordStep }: SimSliceShared): StateCreator<WorkspaceState, [], [], SimSlice> =>
  (set, get) => {
    // Per target: merging the active sim's whole block would flatten fields the user never touched.
    const patchTargets = (make: (sim: Simulation) => Partial<Simulation>) => {
      const ids = new Set(selectEditIds(get()));
      set((s) => ({ sims: s.sims.map((x) => (ids.has(x.id) ? { ...x, ...make(x) } : x)) }));
    };

    return {
      sims: [seed],
      activeId: seed.id,
      selectedSimIds: [],
      resultSimId: null,
      lastRunIds: [],
      simPrefs: simPrefsOf(loadSettings()),

      setSimPrefs: (prefs) => set((s) => (changedPrefKeys(s.simPrefs, prefs).length ? { simPrefs: prefs } : {})),
      setActiveId: (activeId) => set({ activeId }),
      setSimConfig: (simId, configId) => get().setSimsConfig([simId], configId),
      setSimsConfig: (simIds, configId) => {
        const s = get();
        const ids = new Set(simIds);
        const moves = (x: Simulation) => ids.has(x.id) && x.configId !== configId;
        if (!s.sims.some(moves) || !s.configs.some((c) => c.id === configId)) return;
        recordStep();
        set({ sims: s.sims.map((x) => (moves(x) ? { ...x, configId } : x)) });
      },
      patchLaunch: (p) => {
        const ids = new Set(selectEditIds(get()));
        const patches = new Map<string, Partial<LaunchConditions>>();
        for (const sim of get().sims) if (ids.has(sim.id)) patches.set(sim.id, launchPatchFor(p, sim.launch, sim.id));
        const changes = (sim: Simulation) => {
          const patch = patches.get(sim.id) ?? {};
          return (Object.keys(patch) as (keyof LaunchConditions)[]).some((k) => patch[k] !== sim.launch[k]);
        };
        if (!get().sims.some(changes)) return;
        beginEdit();
        patchTargets((sim) => ({ launch: { ...sim.launch, ...patches.get(sim.id) } }));
      },
      patchActiveLaunch: (p) => {
        const active = selectActive(get());
        const keys = Object.keys(p) as (keyof LaunchConditions)[];
        if (keys.every((k) => p[k] === active.launch[k])) return;
        recordStep();
        set((s) => ({
          sims: replaceById(s.sims, active.id, (x) => ({ ...x, launch: { ...x.launch, ...p } })),
        }));
      },
      addSim: () => {
        recordStep();
        const s = get();
        const name = uniqueSimName(s.sims, (n) => i18n.t('sims.untitled', { n }), s.sims.length + 1);
        const { configs, id: configId } = ensureConfig(s.configs, defaultConfig(s.tree).motors);
        const s0 = newSimulation(name, configId, loadSettings().launchDefaults);
        set({ sims: [...s.sims, s0], configs, activeId: s0.id });
      },
      duplicateSim: (id) => get().duplicateSims([id]),
      duplicateSims: (ids) => {
        const s = get();
        const wanted = new Set(ids);
        const sources = s.sims.filter((x) => wanted.has(x.id));
        if (!sources.length) return;
        recordStep();
        const taken = s.sims.map((x) => x.name);
        let sims = s.sims;
        const copies: string[] = [];
        for (const src of sources) {
          const name = nextFreeName(i18n.t('sims.copyName', { name: src.name }), taken);
          taken.push(name);
          // Shares the configuration, not a clone, so a motor change applies to both.
          const s0 = copySim(src, name, src.configId);
          sims = insertAfter(sims, src.id, s0);
          copies.push(s0.id);
        }
        set({ sims, activeId: copies[0]!, ...(copies.length > 1 ? { selectedSimIds: copies } : {}) });
      },
      deleteSim: (id) => get().deleteSims([id]),
      deleteSims: (ids) => {
        const s = get();
        const gone = new Set(ids);
        const rest = s.sims.filter((x) => !gone.has(x.id));
        if (!rest.length || rest.length === s.sims.length) return;
        recordStep();
        set({
          sims: rest,
          activeId: gone.has(selectActive(s).id) ? rest[0]!.id : s.activeId,
          selectedSimIds: s.selectedSimIds.filter((x) => !gone.has(x)),
          lastRunIds: s.lastRunIds.filter((x) => !gone.has(x)),
          resultSimId: s.resultSimId && gone.has(s.resultSimId) ? null : s.resultSimId,
        });
      },
      renameSim: (id, name) => {
        const sim = get().sims.find((x) => x.id === id);
        if (!sim || sim.name === name) return;
        beginEdit();
        set((s) => ({ sims: replaceById(s.sims, id, (x) => ({ ...x, name })) }));
      },
      setAeroTable: (kind, table) => {
        const active = selectActive(get());
        const xmlExtra = withAeroTable(active.xmlExtra, kind, table);
        if (!table && (xmlExtra?.length ?? 0) === (active.xmlExtra?.length ?? 0)) return;
        recordStep();
        set((s) => ({ sims: withXmlExtra(s.sims, active.id, xmlExtra) }));
      },
      setFlightExtension: (kind, value) => {
        const active = selectActive(get());
        const xmlExtra = withFlightExtension(active.xmlExtra, kind, value);
        if (stableJson(xmlExtra ?? []) === stableJson(active.xmlExtra ?? [])) return;
        beginEdit();
        set((s) => ({ sims: withXmlExtra(s.sims, active.id, xmlExtra) }));
      },
      setSimRules: (rules) => {
        const active = selectActive(get());
        if (stableJson(rules) === stableJson(active.rules ?? [])) return;
        beginEdit();
        set((s) => ({
          sims: replaceById(s.sims, active.id, ({ rules: _, ...x }) => ({ ...x, ...withRules(rules) })),
        }));
      },
      setSimPref: (key, value) => {
        const ids = new Set(selectEditIds(get()));
        if (get().sims.every((x) => !ids.has(x.id) || holdsKey(x.prefs, key, value))) return;
        beginEdit();
        patchTargets((sim) => {
          // Removed, not set undefined: an explicit undefined would shadow the global when spread.
          return { prefs: nonEmpty(withKey(sim.prefs, key, value)) };
        });
      },
      clearSimPrefs: () => {
        const ids = new Set(selectEditIds(get()));
        if (!get().sims.some((x) => ids.has(x.id) && x.prefs)) return;
        beginEdit();
        // `undefined`, not `{}`: SimEditor reads an empty object as overridden.
        patchTargets(() => ({ prefs: undefined }));
      },
      setResultSimId: (id) => set({ resultSimId: id }),
      toggleSimSelected: (id) =>
        set((st) => ({
          selectedSimIds: st.selectedSimIds.includes(id)
            ? st.selectedSimIds.filter((x) => x !== id)
            : [...st.selectedSimIds, id],
        })),
      setSimsSelected: (ids) => set({ selectedSimIds: ids }),
      pickSim: (id, how) => {
        const s = get();
        if (!s.sims.some((x) => x.id === id)) return;
        set(pickedSims(s.sims, selectActive(s).id, s.selectedSimIds, id, how));
      },
    };
  };
