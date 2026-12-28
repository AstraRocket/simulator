import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { findMounts, findRecoveryDevices, findSeparators, findStages } from '../../tree/findParts';
import { useWorkspaceStore, selectEditedConfig } from '../../state/store';
import { MotorRow } from '../sim/MotorRow';
import { DeploymentSection } from './DeploymentSection';
import { SeparationSection } from './SeparationSection';
import { partLabel } from '../../i18n/format';
import { mountFit } from '../../services/motors/motorPicker';
import { motorRooms } from '../../services/design/motorBlocked';
import { mountIgnition, sameIgnition } from '../../services/flight/flightConfigs';
import { OtherMountsOffer, type PendingOffer } from './OtherMountsOffer';
import { pluggedDependents } from '../../services/flight/pluggedCharges';
import { stagingFindings } from '../../services/flight/stagingTriggers';
import { stagingText } from '../sim/useStagingFindings';

export function ConfigEditor() {
  const { t } = useTranslation();
  const tree = useWorkspaceStore((s) => s.tree);
  const config = useWorkspaceStore(selectEditedConfig);
  const configs = useWorkspaceStore((s) => s.configs);
  const setMountMotor = useWorkspaceStore((s) => s.setMountMotor);
  const setMountIgnition = useWorkspaceStore((s) => s.setMountIgnition);
  const renameConfig = useWorkspaceStore((s) => s.renameConfig);
  const commitConfigName = useWorkspaceStore((s) => s.commitConfigName);
  const onCommit = useWorkspaceStore((s) => s.commitEdit);
  const onError = useWorkspaceStore((s) => s.setErr);
  const flights = useWorkspaceStore((s) => s.sims.filter((x) => x.configId === config.id).length);

  const sub = useWorkspaceStore((s) => s.configsTab);
  const mounts = useMemo(() => findMounts(tree), [tree]);
  const rooms = useMemo(() => new Map([...motorRooms(tree)].map(([id, r]) => [id, r.lengthM])), [tree]);
  const devices = useMemo(() => findRecoveryDevices(tree), [tree]);
  const stages = useMemo(() => findStages(tree), [tree]);
  const dependents = useMemo(() => pluggedDependents(tree, config), [tree, config]);
  const staging = useMemo(() => stagingFindings(tree, config), [tree, config]);
  const separates = useMemo(() => new Set(findSeparators(tree).map((n) => n.id as string)), [tree]);
  // Keyed by pick, so a fresh pick drops an Undo left over from the last one.
  const [pending, setPending] = useState<(PendingOffer & { pick: number }) | null>(null);

  return (
    <div className="space-y-4 p-3">
      <section className="rounded-xl bg-surface p-3 ring-1 ring-line/10">
        <div className="mb-1 text-[10px] uppercase tracking-wide text-ink-muted">{t('configs.name')}</div>
        <input
          value={config.name ?? ''}
          // Trimmed on commit, so a trailing space survives until the next word.
          onChange={(e) => renameConfig(config.id, e.target.value)}
          onBlur={() => commitConfigName(config.id)}
          onKeyDown={(e) => e.key === 'Enter' && commitConfigName(config.id)}
          placeholder={t('configs.namePlaceholder')}
          aria-label={t('configs.rename')}
          className="w-full rounded-md bg-raised px-2 py-1.5 text-sm font-medium text-ink-strong ring-1 ring-line/10 placeholder:font-normal placeholder:text-ink-faint focus:outline-none focus:ring-accent-500"
        />
        <p className="mt-2 text-[11px] leading-snug text-ink-faint">{t('configs.flownBy', { count: flights })}</p>
      </section>

      {sub === 'recovery' &&
        (devices.length ? (
          devices.map((d) => <DeploymentSection key={d.id as string} config={config} device={d} />)
        ) : (
          <p className="text-xs text-ink-faint">{t('configs.noRecovery')}</p>
        ))}

      {sub === 'separation' &&
        (stages.length ? (
          stages.map((st) => (
            <SeparationSection
              key={st.id as string}
              config={config}
              stage={st}
              separates={separates.has(st.id as string)}
              stagingNote={staging.flatMap((f) => (f.part.id === st.id ? [stagingText(f, t)] : []))[0] ?? null}
            />
          ))
        ) : (
          <p className="text-xs text-ink-faint">{t('configs.noSeparation')}</p>
        ))}

      {sub === 'motors' &&
        mounts.map((mt) => {
          const id = mt.id as string;
          const seated = config.motors[id];
          const mount = mountFit(mt, rooms.get(id));
          const ignition = { event: seated?.ignitionEvent ?? 'automatic', delay: seated?.ignitionDelay ?? 0 };
          const target = { ignitionEvent: ignition.event, ignitionDelay: ignition.delay };
          const waiting = dependents.filter((d) => d.plugged.includes(mt)).map((d) => partLabel(t, d.part));
          return (
            // Keyed per configuration: a card's ignition scope belongs to it.
            <div key={`${config.id}:${id}`}>
              <MotorRow
                title={mounts.length > 1 ? `${t('sims.motor')} - ${partLabel(t, mt)}` : undefined}
                motor={seated?.spec ?? null}
                onChange={(m) => {
                  setMountMotor(config.id, id, m);
                  if (mounts.length > 1)
                    setPending({ configId: config.id, fromId: id, spec: m, pick: (pending?.pick ?? 0) + 1 });
                }}
                liftoff={{ configId: config.id, mountId: id }}
                onError={onError}
                mount={mount}
                notes={[
                  ...(waiting.length ? [t('sims.pluggedWaiting', { parts: waiting.join(', ') })] : []),
                  ...staging.flatMap((f) => (f.part.id === mt.id ? [stagingText(f, t)] : [])),
                ]}
                ignition={ignition}
                onIgnitionChange={(e, d, scope) => setMountIgnition(config.id, id, e, d, scope)}
                ignitionEverywhere={
                  sameIgnition(mountIgnition(mt), target) &&
                  configs.every((c) => !c.motors[id] || sameIgnition(c.motors[id], target))
                }
                onCommit={onCommit}
                used={configs.flatMap((c) => (c.id !== config.id && c.motors[id]?.spec ? [c.motors[id].spec] : []))}
              />
              {/* Mounted before the offer: most screen readers skip a live region created with its text. */}
              <div role="status" aria-live="polite" className="not-empty:mt-4">
                {pending?.fromId === id && (
                  <OtherMountsOffer key={pending.pick} pending={pending} onDone={() => setPending(null)} />
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}
