import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWorkspaceStore, selectActive } from '../../state/store';
import { useEngineStore } from '../../state/engineStore';
import { useUnits } from '../../prefs/useUnits';
import { onSi } from '../../prefs/entryValue';
import type { ComponentNode, FlightRule, RollControl, RuleCondition } from '../../engine/types';
import {
  AIR_START_DEFAULT,
  ROLL_CONTROL_DEFAULT,
  STOP_SIMULATION_DEFAULT,
  flightExtensionsOf,
} from '../../services/flight/flightExtensions';
import { RULE_ACTIONS, RULE_EVENTS, newRule, type RuleAction } from '../../services/flight/flightRules';
import { collectNodes } from '../../tree/treeWalk';
import { isRecoveryDevice } from '../../tree/componentKinds';
import { NumberRow } from '../common/NumberRow';
import { CardGroup } from '../common/CardGroup';
import { smallButton } from '../common/smallButton';

const SELECT =
  'min-w-0 flex-1 rounded-md bg-raised px-2 py-1 text-xs text-ink-strong ring-1 ring-line/10 focus:outline-none focus:ring-accent-500 disabled:opacity-50';

/**
 * What only the Astra engine flies of a simulation: desktop's AirStart, StopSimulation and RollControl extensions (kept in the .ork
 * as desktop writes them) and the app's own event rules (kept with the simulation only). Shown on the Astra engine
 * only: OpenRocket flights ignore all of it.
 */
export function FlightRulesCard({ multi }: { multi: boolean }) {
  const { t } = useTranslation();
  const onAstra = useEngineStore((s) => s.backend) === 'astra';
  const tree = useWorkspaceStore((s) => s.tree);
  const rules = useWorkspaceStore((s) => selectActive(s).rules);
  const setRules = useWorkspaceStore((s) => s.setSimRules);
  const onCommit = useWorkspaceStore((s) => s.commitEdit);
  const list = rules ?? [];

  // Every stage but the bottom one, which lifts off on its own motors before a rule could act.
  const stages = useMemo(() => collectNodes(tree.components, (n) => n.type === 'stage').slice(0, -1), [tree]);
  const devices = useMemo(() => collectNodes(tree.components, (n) => isRecoveryDevice(n.type)), [tree]);
  const fresh = (a: RuleAction) => newRule(a, stages[0]?.id ?? null, devices[0]?.id ?? null);
  const commitRules = (next: FlightRule[]) => {
    setRules(next);
    onCommit();
  };

  if (!onAstra) return null;
  return (
    <CardGroup title={t('rules.title')}>
      <p className="mb-3 text-[11px] text-ink-faint">{t('rules.astraHint')}</p>
      {multi && <p className="mb-2 text-[11px] text-ink-faint">{t('sims.thisOneOnly')}</p>}

      <fieldset className="space-y-4">
        <ExtensionRows />
        <div className="space-y-2">
          <div className="border-t border-line/10 pt-2 text-[10px] uppercase tracking-wide text-ink-muted">
            {t('rules.eventRules')}
          </div>
          <p className="text-[11px] text-ink-faint">{t('rules.eventRulesHint')}</p>
          {list.length === 0 && <p className="text-xs text-ink-muted">{t('rules.noRules')}</p>}
          {list.map((r, i) => (
            <RuleRow
              key={i}
              rule={r}
              stages={stages}
              devices={devices}
              onChange={(next, commit) => {
                const updated = list.map((x, j) => (j === i ? next : x));
                if (commit) commitRules(updated);
                else setRules(updated);
              }}
              onAction={(a) => commitRules(list.map((x, j) => (j === i ? fresh(a) : x)))}
              onRemove={() => commitRules(list.filter((_, j) => j !== i))}
              onCommit={onCommit}
            />
          ))}
          <div className="flex gap-2">
            {RULE_ACTIONS.filter((a) => a !== 'ignite' || stages.length > 0).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => commitRules([...list, fresh(a)])}
                className={smallButton('row', 'soft', 'flex-1')}
              >
                {t(`rules.add.${a}`)}
              </button>
            ))}
          </div>
        </div>
      </fieldset>
    </CardGroup>
  );
}

/** Desktop's RollControl, AirStart and StopSimulation extensions, each on or off, with its figures. */
function ExtensionRows() {
  const { t } = useTranslation();
  const u = useUnits();
  const xmlExtra = useWorkspaceStore((s) => selectActive(s).xmlExtra);
  const setExtension = useWorkspaceStore((s) => s.setFlightExtension);
  const onCommit = useWorkspaceStore((s) => s.commitEdit);
  const { airStart, stopSimulation, rollControl } = flightExtensionsOf(xmlExtra);
  const dist = u.plain('distance');
  const vel = u.plain('velocity');

  const toggle = (label: string, hint: string, on: boolean, flip: (on: boolean) => void) => (
    <>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            flip(e.target.checked);
            onCommit();
          }}
          className="accent-accent-500"
        />
        {label}
      </label>
      <p className="text-[11px] text-ink-faint">{hint}</p>
    </>
  );

  return (
    <>
      <RollControlRows value={rollControl} toggle={toggle} />
      <div className="space-y-2">
        {toggle(t('rules.airStart'), t('rules.airStartHint'), airStart !== undefined, (on) =>
          setExtension('airStart', on ? AIR_START_DEFAULT : null),
        )}
        {airStart && (
          <>
            <NumberRow
              label={t('rules.airStartAltitude')}
              unit={dist.sym}
              value={dist.toUi(airStart.altitude)}
              step={u.step('distance', 1)}
              onChange={onSi(dist, (si) => setExtension('airStart', { ...airStart, altitude: si ?? 0 }))}
              onCommit={onCommit}
            />
            <NumberRow
              label={t('rules.airStartVelocity')}
              unit={vel.sym}
              value={vel.toUi(airStart.velocity)}
              step={u.step('velocity', 1)}
              onChange={onSi(vel, (si) => setExtension('airStart', { ...airStart, velocity: si ?? 0 }))}
              onCommit={onCommit}
            />
          </>
        )}
      </div>
      <div className="space-y-2">
        {toggle(t('rules.stop'), t('rules.stopHint'), stopSimulation !== undefined, (on) =>
          setExtension('stopSimulation', on ? STOP_SIMULATION_DEFAULT : null),
        )}
        {stopSimulation && (
          <>
            <NumberRow
              label={t('rules.stopTime')}
              unit={t('units.second')}
              value={stopSimulation.time}
              step={1}
              min={0}
              onChange={(v) => setExtension('stopSimulation', { ...stopSimulation, time: Math.trunc(v ?? 0) })}
              onCommit={onCommit}
            />
            <NumberRow
              label={t('rules.stopStep')}
              value={stopSimulation.step}
              step={1}
              min={0}
              onChange={(v) =>
                setExtension('stopSimulation', { ...stopSimulation, step: Math.max(0, Math.trunc(v ?? 0)) })
              }
              onCommit={onCommit}
            />
          </>
        )}
      </div>
    </>
  );
}

interface RuleRowProps {
  rule: FlightRule;
  stages: readonly ComponentNode[];
  devices: readonly ComponentNode[];
  /** `commit` closes the undo step at once (a pick); typing closes it on blur. */
  onChange: (next: FlightRule, commit: boolean) => void;
  onAction: (action: RuleAction) => void;
  onRemove: () => void;
  onCommit: () => void;
}

/** One event rule: what it does and to which event or part, and for a stage or device, when and how long after. */
function RuleRow({ rule: r, stages, devices, onChange, onAction, onRemove, onCommit }: RuleRowProps) {
  const { t } = useTranslation();
  const u = useUnits();
  const parts = r.action === 'ignite' ? stages : r.action === 'deploy' ? devices : [];
  const partId = r.action === 'ignite' ? r.stageId : r.action === 'deploy' ? r.deviceId : '';
  const missing = r.action !== 'stop' && !parts.some((p) => p.id === partId);

  return (
    <div className="space-y-2 rounded-lg bg-raised/40 p-2 ring-1 ring-line/10">
      <div className="flex items-center gap-2">
        <select
          aria-label={t('rules.actionLabel')}
          value={r.action}
          onChange={(e) => onAction(e.target.value as RuleAction)}
          className={SELECT}
        >
          {RULE_ACTIONS.filter((a) => a !== 'ignite' || stages.length > 0 || r.action === 'ignite').map((a) => (
            <option key={a} value={a}>
              {t(`rules.action.${a}`)}
            </option>
          ))}
        </select>
        {r.action === 'stop' ? (
          <select
            aria-label={t('rules.eventLabel')}
            value={r.event}
            onChange={(e) => onChange({ ...r, event: e.target.value as typeof r.event }, true)}
            className={SELECT}
          >
            {RULE_EVENTS.map((ev) => (
              <option key={ev} value={ev}>
                {t(`rules.event.${ev}`)}
              </option>
            ))}
          </select>
        ) : (
          <select
            aria-label={t(r.action === 'ignite' ? 'rules.stageLabel' : 'rules.deviceLabel')}
            value={partId}
            onChange={(e) =>
              onChange(
                r.action === 'ignite' ? { ...r, stageId: e.target.value } : { ...r, deviceId: e.target.value },
                true,
              )
            }
            className={SELECT}
          >
            {missing && <option value={partId}>{t('rules.missingOption')}</option>}
            {parts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          aria-label={t('rules.remove')}
          title={t('rules.remove')}
          onClick={onRemove}
          className={smallButton('row', 'soft')}
        >
          ×
        </button>
      </div>
      {missing && <p className="text-[11px] text-warn-300">{t('rules.missingPart')}</p>}
      {r.action !== 'stop' && <ConditionRows rule={r} onChange={onChange} onCommit={onCommit} u={u} />}
    </div>
  );
}

/** An ignite or deploy rule's condition and delay. */
function ConditionRows({
  rule: r,
  onChange,
  onCommit,
  u,
}: {
  rule: Exclude<FlightRule, { action: 'stop' }>;
  onChange: (next: FlightRule, commit: boolean) => void;
  onCommit: () => void;
  u: ReturnType<typeof useUnits>;
}) {
  const { t } = useTranslation();
  const fu = u.plain(r.when.quantity === 'altitude' ? 'distance' : 'velocity');
  const when = (w: Partial<RuleCondition>, commit: boolean) => onChange({ ...r, when: { ...r.when, ...w } }, commit);
  return (
    <>
      <div className="flex items-center gap-2 text-xs text-ink-muted">
        <span>{t('rules.when')}</span>
        <select
          aria-label={t('rules.quantityLabel')}
          value={r.when.quantity}
          onChange={(e) => when({ quantity: e.target.value as RuleCondition['quantity'] }, true)}
          className={SELECT}
        >
          <option value="altitude">{t('rules.quantity.altitude')}</option>
          <option value="speed">{t('rules.quantity.speed')}</option>
        </select>
        <select
          aria-label={t('rules.comparisonLabel')}
          value={r.when.comparison}
          onChange={(e) => when({ comparison: e.target.value as RuleCondition['comparison'] }, true)}
          className={SELECT}
        >
          <option value="above">{t('rules.comparison.above')}</option>
          <option value="below">{t('rules.comparison.below')}</option>
        </select>
      </div>
      <NumberRow
        label={t('rules.value')}
        unit={fu.sym}
        value={fu.toUi(r.when.value)}
        onChange={onSi(fu, (si) => when({ value: si ?? 0 }, false))}
        onCommit={onCommit}
      />
      <NumberRow
        label={t('rules.delay')}
        unit={t('units.second')}
        value={r.delay ?? 0}
        min={0}
        step={0.1}
        onChange={(v) => onChange({ ...r, delay: Math.max(0, v ?? 0) }, false)}
        onCommit={onCommit}
      />
    </>
  );
}

const CONTROL_FIN_TYPES = new Set(['trapezoidfinset', 'ellipticalfinset', 'freeformfinset']);

/** Desktop's RollControl extension: on or off, the fin set it turns by name, and its controller's figures. */
function RollControlRows({
  value: r,
  toggle,
}: {
  value: RollControl | undefined;
  toggle: (label: string, hint: string, on: boolean, flip: (on: boolean) => void) => ReactNode;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const tree = useWorkspaceStore((s) => s.tree);
  const setExtension = useWorkspaceStore((s) => s.setFlightExtension);
  const onCommit = useWorkspaceStore((s) => s.commitEdit);
  const names = useMemo(
    () => [...new Set(collectNodes(tree.components, (n) => CONTROL_FIN_TYPES.has(n.type)).map((n) => n.name ?? ''))],
    [tree],
  );
  const rate = u.plain('rollRate');
  const angle = u.plain('angle');
  const set = (patch: Partial<RollControl>) => {
    if (r) setExtension('rollControl', { ...r, ...patch });
  };
  const known = r !== undefined && names.includes(r.controlFinName);
  return (
    <div className="space-y-2">
      {toggle(t('rules.rollControl'), t('rules.rollControlHint'), r !== undefined, (on) =>
        setExtension('rollControl', on ? ROLL_CONTROL_DEFAULT : null),
      )}
      {r && (
        <>
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="w-28 shrink-0">{t('rules.controlFin')}</span>
            <select
              value={r.controlFinName}
              onChange={(e) => {
                set({ controlFinName: e.target.value });
                onCommit();
              }}
              className={SELECT}
            >
              {!known && <option value={r.controlFinName}>{t('rules.missingFin', { name: r.controlFinName })}</option>}
              {names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          {!known && <p className="text-[11px] text-warn-300">{t('rules.missingFinNote')}</p>}
          <NumberRow
            label={t('rules.rollStart')}
            unit={t('units.second')}
            value={r.startTime}
            min={0}
            step={0.1}
            onChange={(v) => set({ startTime: v ?? 0 })}
            onCommit={onCommit}
          />
          <NumberRow
            label={t('rules.rollSetPoint')}
            unit={rate.sym}
            value={rate.toUi(r.setPoint)}
            onChange={onSi(rate, (v) => set({ setPoint: v ?? 0 }))}
            onCommit={onCommit}
          />
          <NumberRow
            label={t('rules.finRate')}
            unit={rate.sym}
            value={rate.toUi(r.finRate)}
            min={0}
            onChange={onSi(rate, (v) => set({ finRate: v ?? 0 }))}
            onCommit={onCommit}
          />
          <NumberRow
            label={t('rules.maxFinAngle')}
            unit={angle.sym}
            value={angle.toUi(r.maxFinAngle)}
            min={0}
            onChange={onSi(angle, (v) => set({ maxFinAngle: v ?? 0 }))}
            onCommit={onCommit}
          />
          <NumberRow
            label={t('rules.kp')}
            value={r.kp}
            step={0.001}
            onChange={(v) => set({ kp: v ?? 0 })}
            onCommit={onCommit}
          />
          <NumberRow
            label={t('rules.ki')}
            value={r.ki}
            step={0.01}
            onChange={(v) => set({ ki: v ?? 0 })}
            onCommit={onCommit}
          />
        </>
      )}
    </div>
  );
}
