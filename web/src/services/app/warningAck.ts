import { nsKey } from '../storage/storageKeys';
import { readLocalJson, writeLocalJson } from '../storage/localPref';
import type { EngineWarning } from '../../engine/types';
import { warningKeyOf } from './warningText';

/**
 * A warning the reader has acknowledged: it folds away, and comes back by itself when it gets worse. Display only:
 * no check, count, export or report reads these.
 */
export interface WarningAck {
  /** 0 low, 1 normal, 2 serious, when it was acknowledged. */
  level: number;
  /** How bad it was, larger worse, in the warning's own unit; null when the warning has no figure to compare. */
  value: number | null;
  /** The warning as it read, for one with no figure: any change in it brings the warning back. */
  text: string;
}

/** A warning that can be acknowledged, as it stands now. */
export interface AckItem extends WarningAck {
  /** What it is about: the kind of warning and the part, motor or simulation, never its figures. */
  id: string;
  /** How much worse `value` may get before the warning returns. */
  margin: number;
}

export type WarningAcks = Readonly<Record<string, WarningAck>>;

/**
 * Whether the warning stays folded: acknowledged, no more serious than it was, and no worse than it was by more than
 * its margin. A warning with no figure stays folded only while it reads the same.
 */
export function isAcknowledged(acks: WarningAcks, item: AckItem): boolean {
  const ack = acks[item.id];
  if (!ack || item.level > ack.level) return false;
  if (item.value != null && ack.value != null) return item.value <= ack.value + item.margin;
  return item.text === ack.text;
}

export const ackOf = ({ level, value, text }: AckItem): WarningAck => ({ level, value, text });

const SERIOUS = 2;
const LEVEL: Record<string, number> = { LOW: 0, NORMAL: 1, HIGH: SERIOUS };
const ackLevel = (priority: EngineWarning['priority']): number => LEVEL[priority ?? 'NORMAL'] ?? 1;

/** Never folded, whatever priority the engine gives them: a flight with one of these needs the reader every time. */
const ALWAYS_SHOWN = new Set([
  'NO_RECOVERY_DEVICE',
  'TUMBLE_UNDER_THRUST',
  'RECOVERY_LAUNCH_ROD',
  'RECOVERY_DROGUE_NO_MAIN',
  'EARLY_SEPARATION',
  'SEPARATION_ORDER',
  'SEPARATION_UNDER_THRUST',
  'EMPTY_BRANCH',
]);

/** Warnings whose figure says how bad they are: +1 when a larger figure is worse, -1 when a smaller one is. */
const FIGURE: Record<string, { worse: 1 | -1; margin: number }> = {
  // m/s, as the kernel prints them.
  RECOVERY_HIGH_SPEED: { worse: 1, margin: 0.05 },
  HighSpeedDeployment: { worse: 1, margin: 0.05 },
  RECOVERY_MAIN_HIGH_SPEED: { worse: 1, margin: 0.05 },
  RECOVERY_MAIN_LOW_SPEED: { worse: -1, margin: 0.05 },
  // Degrees.
  LargeAOA: { worse: 1, margin: 0.5 },
};

/** The kernel's "(24.6 m/s)" or "(30°)" after the key. */
const VALUE = /\((-?\d+(?:\.\d+)?)\s*(?:m\/s|°)?\)/;

/** The message without its figure: the same warning on the same part reads the same here, whatever its number. */
const subjectOf = (message: string): string => message.replace(VALUE, '').replace(/\s+/g, ' ').trim();

/**
 * An engine warning as something to acknowledge, or null when it never folds: a serious one, or one of the kinds
 * above. `scope` keeps one design's or simulation's acknowledgements from another's.
 */
export function engineAckItem(
  scope: string,
  warning: Pick<EngineWarning, 'message' | 'priority' | 'sourceIds'>,
): AckItem | null {
  const key = warningKeyOf(warning.message) ?? '';
  const base = key.split('.')[0] ?? key;
  const level = ackLevel(warning.priority);
  if (level >= SERIOUS || ALWAYS_SHOWN.has(base)) return null;
  const rule = FIGURE[base];
  const figure = rule ? VALUE.exec(warning.message)?.[1] : undefined;
  const about = warning.sourceIds?.length ? warning.sourceIds.join(',') : subjectOf(warning.message);
  return {
    id: `${scope}:${base}:${about}`,
    level,
    value: rule && figure !== undefined ? rule.worse * Number(figure) : null,
    margin: rule?.margin ?? 0,
    text: warning.message,
  };
}

const STORE_KEY = nsKey('warningAcks:v1');

const isAck = (v: unknown): v is WarningAck => {
  if (!v || typeof v !== 'object') return false;
  const a = v as Record<string, unknown>;
  return (
    typeof a.level === 'number' &&
    typeof a.text === 'string' &&
    (a.value === null || (typeof a.value === 'number' && Number.isFinite(a.value)))
  );
};

const isAcks = (v: unknown): v is Record<string, WarningAck> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(isAck);

/** The open design's, kept in this browser beside the autosave; never written to a design file. */
export const loadWarningAcks = (): Record<string, WarningAck> => readLocalJson(STORE_KEY, isAcks, {});
export const saveWarningAcks = (acks: WarningAcks): boolean => writeLocalJson(STORE_KEY, acks);

const DESIGNS_KEY = nsKey('warningAcks:designs:v1');

const isDesignAcks = (v: unknown): v is Record<string, Record<string, WarningAck>> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(isAcks);

const loadDesignAcks = (): Record<string, Record<string, WarningAck>> => readLocalJson(DESIGNS_KEY, isDesignAcks, {});

/**
 * Each saved design's acknowledgements, by its id in the design library, so switching away and back finds them.
 * `saved`, when given, is every design the library still holds: the rest are dropped with their designs.
 */
export function rememberDesignAcks(id: string, acks: WarningAcks, saved?: readonly string[]): void {
  const all = { ...loadDesignAcks(), [id]: acks };
  const kept = Object.entries(all).filter(
    ([key, own]) => Object.keys(own).length > 0 && (saved?.includes(key) ?? true),
  );
  writeLocalJson(DESIGNS_KEY, Object.fromEntries(kept));
}

/** The acknowledgements of the design now open, made the working set: none for a design with no id or none stored. */
export function openDesignAcks(id: string | null): Record<string, WarningAck> {
  const acks = id == null ? {} : (loadDesignAcks()[id] ?? {});
  saveWarningAcks(acks);
  return acks;
}
