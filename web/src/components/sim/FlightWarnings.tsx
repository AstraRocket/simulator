import { useWarningAcks } from '../../state/useWarningAcks';
import { useLauncherT } from '../common/useLauncher';
import { useUnits } from '../../prefs/useUnits';
import type { FlightResult } from '../../engine/api';
import { warningText, warningHelp } from '../../services/app/warningText';
import { WARNING_ROW, WARNING_TONE } from './warningTone';
import { CardGroup } from '../common/CardGroup';
import { useWorkspaceStore, selectShownFlight } from '../../state/store';
import { useFlutterFindings } from './useFlutterFindings';
import { FlutterWarningRows } from './FlutterWarningRows';
import { useAeroRangeFindings } from './useAeroRangeFindings';
import { AeroRangeWarningRows } from './AeroRangeWarningRows';
import { PluggedWarningRows } from './PluggedWarningRows';
import { usePluggedFindings } from './usePluggedFindings';
import { StagingWarningRows } from './StagingWarningRows';
import { useStagingFindings } from './useStagingFindings';
import { aeroRangeWarningText } from './aeroRangeWarningText';
import { engineAckItem, isAcknowledged, type AckItem } from '../../services/app/warningAck';
import { AckButton, AcknowledgedFold } from '../common/WarningAck';
import type { AeroRangeFinding } from '../../services/flight/aeroTables';
import { flightBranches } from '../../services/flight/flightColumns';

export function FlightWarnings({ sim }: { sim: FlightResult | null }) {
  const t = useLauncherT('shown');
  const u = useUnits();
  const warnings = sim?.warnings ?? [];
  const shown = useWorkspaceStore(selectShownFlight);
  const flutter = useFlutterFindings(shown.result === sim ? shown : null);
  const aeroRange = useAeroRangeFindings(shown.result === sim ? shown : null);
  const plugged = usePluggedFindings(shown.result === sim ? shown : null);
  const staging = useStagingFindings(shown.result === sim ? shown : null);
  const { acks, acknowledge, unacknowledge } = useWarningAcks();
  const count = warnings.length + flutter.length + aeroRange.length + plugged.length + staging.length;
  if (!sim || !count) return null;
  // Acknowledged for one simulation of this design. A flight that is not the shown simulation's shows everything.
  const scope = shown.result === sim ? `flight:${shown.id}` : null;
  const fmt = (q: 'velocity' | 'angle', si: number) => u.fmtSym(q, si);
  const tumbled = (flightBranches(sim)[0]?.events ?? sim.events).some((e) => e.type === 'TUMBLE');
  const rangeAck = (f: AeroRangeFinding): AckItem | null => {
    if (!scope) return null;
    const text = aeroRangeWarningText(f, t);
    return { id: `${scope}:aeroRange:${f.kind}:${f.quantity}`, level: 1, value: null, margin: 0, text };
  };
  const rows = warnings.map((w) => ({ w, ack: scope ? engineAckItem(scope, w) : null }));
  const isFolded = (ack: AckItem | null): ack is AckItem => !!ack && isAcknowledged(acks, ack);
  const folded = [
    ...aeroRange.flatMap((f) => {
      const ack = rangeAck(f);
      return isFolded(ack) ? [{ id: ack.id, text: ack.text }] : [];
    }),
    ...rows.flatMap(({ w, ack }) => (isFolded(ack) ? [{ id: ack.id, text: warningText(w.message, t, fmt) }] : [])),
  ];

  return (
    <CardGroup title={t('sim.warnings', { count })}>
      <ul className="space-y-1.5">
        <PluggedWarningRows findings={plugged} />
        <StagingWarningRows findings={staging} />
        <FlutterWarningRows findings={flutter} />
        <AeroRangeWarningRows
          findings={aeroRange.filter((f) => !isFolded(rangeAck(f)))}
          action={(f) => {
            const ack = rangeAck(f);
            return ack && <AckButton onClick={() => acknowledge(ack)} />;
          }}
        />
        {rows.map(({ w, ack }, i) => {
          if (isFolded(ack)) return null;
          const help = warningHelp(w.message, t, { tumbled });
          return (
            <li
              key={`${w.key}-${i}`}
              className={`${WARNING_ROW} ${WARNING_TONE[w.priority ?? 'NORMAL'] ?? WARNING_TONE.NORMAL}`}
            >
              <span aria-hidden>⚠</span>
              <span className="min-w-0 flex-1">
                {w.priority === 'HIGH' && <span className="font-semibold">{`${t('sim.warningHigh')} `}</span>}
                <span className="font-medium">{warningText(w.message, t, fmt)}</span>
                {help && <span className="mt-1 block font-normal leading-snug">{help}</span>}
              </span>
              {ack && <AckButton onClick={() => acknowledge(ack)} />}
            </li>
          );
        })}
        <AcknowledgedFold className="px-2.5 text-ink-soft" items={folded} onRestore={unacknowledge} />
      </ul>
    </CardGroup>
  );
}
