import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWorkspaceStore, selectActive, selectOutdated } from '../../state/store';
import { useFlightHeld } from '../common/useFlightHeld';
import { confirm, confirmDelete } from '../../state/confirmStore';
import { useSettings } from '../../state/useSettings';
import { SimulationsTable } from './SimulationsTable';
import { SimEditor } from './SimEditor';
import { RunButton } from './RunButton';
import { useIsDesktop } from '../common/useMediaQuery';
import { ToolBtn } from '../common/ToolBtn';
import { isOutdated, simStatus, simStatusLabel } from '../../services/flight/simulations';
import { loadoutLabel } from '../../services/flight/flightConfigs';
import { configOf, selectDesignName } from '../../state/store';
import { useUnits } from '../../prefs/useUnits';
import { runTableCsv, CSV_MIME } from '../../services/exports/csvExport';
import { download, exportFilename } from '../../services/files/saveFile';
import { sharedLauncher } from '../../services/design/launcher';
import { MotorGuideDialog } from './MotorGuideDialog';
import { OptimizerDialog } from './OptimizerDialog';
import { CheckMenu } from '../common/CheckMenu';
import { NAME_COL, SIM_COLUMN_IDS, simColumnLabel, useSimColumns } from './simColumns';

export function SimulationsPane() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const desktop = useIsDesktop();
  const sims = useWorkspaceStore((s) => s.sims);
  const activeId = useWorkspaceStore((s) => selectActive(s).id);
  const tree = useWorkspaceStore((s) => s.tree);
  const configs = useWorkspaceStore((s) => s.configs);
  const simPrefs = useWorkspaceStore((s) => s.simPrefs);
  const simRuns = useWorkspaceStore((s) => s.simRuns);
  const selectedIds = useWorkspaceStore((s) => s.selectedSimIds);

  const onSelect = useWorkspaceStore((s) => s.setActiveId);
  const setTab = useWorkspaceStore((s) => s.setTab);
  const setResultSimId = useWorkspaceStore((s) => s.setResultSimId);
  const onToggle = useWorkspaceStore((s) => s.toggleSimSelected);
  const onPick = useWorkspaceStore((s) => s.pickSim);
  const setSelected = useWorkspaceStore((s) => s.setSimsSelected);
  const onAdd = useWorkspaceStore((s) => s.addSim);
  const duplicateSims = useWorkspaceStore((s) => s.duplicateSims);
  const deleteSims = useWorkspaceStore((s) => s.deleteSims);
  const runOutdated = useWorkspaceStore((s) => s.runOutdated);
  const busy = useWorkspaceStore((s) => s.simBusy);
  const held = useFlightHeld('sims');
  const staleCount = useWorkspaceStore((s) => s.sims.filter((x) => !x.result || selectOutdated(s, x)).length);
  const designName = useWorkspaceStore(selectDesignName);
  const u = useUnits();
  const [guideOpen, setGuideOpen] = useState(false);
  const [optimizeOpen, setOptimizeOpen] = useState(false);
  const { order, toggleCol, moveCol, moveColTo } = useSimColumns();

  const exportRunTable = () => {
    const rows = sims.map((s) => {
      const cfg = configOf(configs, s);
      const motors = loadoutLabel(tree, cfg);
      return {
        name: s.name,
        configuration: cfg.name || motors || t('configs.noMotors'),
        motors,
        status: simStatusLabel(simStatus(s, simRuns, tree, isOutdated(s, tree, cfg, simPrefs)), t),
        result: s.result,
        fileSummary: s.fileSummary?.summary,
      };
    });
    download(
      exportFilename([designName, 'run-table'], 'csv'),
      runTableCsv(
        rows,
        u.all,
        t,
        sharedLauncher(
          sims.map((x) => x.launch),
          tree,
        ),
      ),
      CSV_MIME,
    );
  };

  // The ticked rows, or the active one when none is ticked, as the editor targets.
  const targetIds = selectedIds.length ? selectedIds : [activeId];
  const deletesEvery = sims.every((x) => targetIds.includes(x.id));
  const onDuplicate = async () => {
    const ask = targetIds.length > 1 ? t('sims.duplicateTickedConfirm') : t('sims.duplicateConfirm');
    if (!settings.simulation.confirmDuplicate || (await confirm({ message: ask, confirmLabel: t('tree.duplicate') })))
      duplicateSims(targetIds);
  };
  const onDelete = async () => {
    const ask = targetIds.length > 1 ? t('sims.deleteTickedConfirm') : t('sims.deleteConfirm');
    if (!settings.simulation.confirmDelete || (await confirmDelete(ask))) deleteSims(targetIds);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line/10 p-3">
        <ToolBtn onClick={onAdd}>{t('sims.new')}</ToolBtn>
        <ToolBtn onClick={onDuplicate}>{t('sims.duplicate')}</ToolBtn>
        <ToolBtn
          onClick={onDelete}
          disabled={deletesEvery}
          title={sims.length <= 1 ? t('sims.deleteLast') : deletesEvery ? t('sims.deleteEvery') : t('sims.delete')}
          danger
        >
          {t('sims.delete')}
        </ToolBtn>
        {/* Independent of the tick boxes on purpose. */}
        <ToolBtn
          onClick={() => runOutdated()}
          disabled={busy || !!held || staleCount === 0}
          title={(held ?? staleCount === 0) ? t('sims.runOutdatedNone') : t('sims.runOutdated', { count: staleCount })}
        >
          {t('sims.runOutdated', { count: staleCount })}
        </ToolBtn>
        <ToolBtn
          onClick={exportRunTable}
          disabled={!sims.some((s) => s.result || s.fileSummary)}
          title={t('sims.exportRunTable')}
        >
          <span aria-hidden>⬇ CSV</span>
          <span className="sr-only">{t('sims.exportRunTable')}</span>
        </ToolBtn>
        <ToolBtn onClick={() => setGuideOpen(true)} title={t('guide.openHint')}>
          {t('guide.open')}
        </ToolBtn>
        <ToolBtn onClick={() => setOptimizeOpen(true)} title={t('optimize.openHint')}>
          {t('optimize.open')}
        </ToolBtn>
        <CheckMenu
          summary={t('dash.columns')}
          // Shown columns first, in table order, each with move buttons; hidden ones after.
          items={[...order, ...SIM_COLUMN_IDS.filter((id) => !order.includes(id))].map((id) => {
            const label = simColumnLabel(id, t, u);
            const at = order.indexOf(id);
            return {
              key: id,
              label,
              checked: at >= 0,
              disabled: id === NAME_COL,
              extra:
                at >= 0 ? (
                  <MoveButtons
                    label={label}
                    first={at === 0}
                    last={at === order.length - 1}
                    onMove={(dir) => moveCol(id, dir)}
                  />
                ) : null,
            };
          })}
          onToggle={toggleCol}
          width="w-72"
          align="right"
          className="ml-auto"
        />
        {!desktop && <RunButton className="w-full" />}
      </div>

      {/* `relative` contains the rows' absolute `sr-only` text, which would otherwise scroll the app. */}
      <div className="relative min-h-0 flex-1 overflow-y-auto px-3 pt-2">
        {/* Its own sideways scroll, so the editor below stays put while a wide table pans. */}
        <div className="overflow-x-auto">
          <SimulationsTable
            order={order}
            onMoveColumn={moveColTo}
            sims={sims}
            activeId={activeId}
            selectedIds={selectedIds}
            runs={simRuns}
            tree={tree}
            configs={configs}
            simPrefs={simPrefs}
            onPick={onPick}
            onToggle={onToggle}
            onToggleAll={(all) => setSelected(all ? sims.map((x) => x.id) : [])}
            onOpenResults={(id) => {
              // Both: the results views follow their own picker, not the active sim.
              onSelect(id);
              setResultSimId(id);
              setTab('results');
            }}
          />
        </div>

        {!desktop && <SimEditor />}
      </div>
      {guideOpen && <MotorGuideDialog simId={activeId} onClose={() => setGuideOpen(false)} />}
      {optimizeOpen && <OptimizerDialog simId={activeId} onClose={() => setOptimizeOpen(false)} />}
    </div>
  );
}

function MoveButtons({
  label,
  first,
  last,
  onMove,
}: {
  label: string;
  first: boolean;
  last: boolean;
  onMove: (dir: -1 | 1) => void;
}) {
  const { t } = useTranslation();
  const left = useRef<HTMLButtonElement>(null);
  const right = useRef<HTMLButtonElement>(null);
  const refocus = useRef<-1 | 1 | null>(null);
  // The move reorders the rows and can disable the pressed button; focus stays with it, or its twin at the end.
  useLayoutEffect(() => {
    const dir = refocus.current;
    refocus.current = null;
    if (dir === null) return;
    const [same, other] = dir === 1 ? [right, left] : [left, right];
    ((dir === 1 ? last : first) ? other : same).current?.focus();
  });
  const move = (dir: -1 | 1, pressed: HTMLButtonElement) => {
    if (document.activeElement === pressed) refocus.current = dir;
    onMove(dir);
  };
  const btn =
    'rounded px-1.5 py-0.5 text-xs text-ink-soft hover:bg-elevated disabled:opacity-30 focus:outline-none focus:ring-1 focus:ring-accent-500';
  return (
    <span className="flex shrink-0 pr-1">
      <button
        ref={left}
        type="button"
        className={btn}
        disabled={first}
        onClick={(e) => move(-1, e.currentTarget)}
        aria-label={t('sims.moveColumnLeft', { name: label })}
      >
        <span aria-hidden>◀</span>
      </button>
      <button
        ref={right}
        type="button"
        className={btn}
        disabled={last}
        onClick={(e) => move(1, e.currentTarget)}
        aria-label={t('sims.moveColumnRight', { name: label })}
      >
        <span aria-hidden>▶</span>
      </button>
    </span>
  );
}
