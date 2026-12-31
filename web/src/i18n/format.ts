import { NO_VALUE } from './noValue';
import { uiLanguage } from './uiText';
import { isDefaultComponentName } from '../services/app/warningText';

const cache = new Map<string, Intl.NumberFormat>();

export function fmtNum(n: number, digits = 0): string {
  if (!Number.isFinite(n)) return NO_VALUE;
  const lng = uiLanguage();
  const key = `${lng}:${digits}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(lng, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    cache.set(key, f);
  }
  return f.format(n);
}

const percentCache = new Map<string, Intl.NumberFormat>();

/** `pct` is in percent points (12 for 12%). */
export function fmtPercent(pct: number, digits = 0): string {
  if (!Number.isFinite(pct)) return NO_VALUE;
  const lng = uiLanguage();
  const key = `${lng}:${digits}`;
  let f = percentCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(lng, { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits });
    percentCache.set(key, f);
  }
  return f.format(pct / 100);
}

export function fmtSig(n: number, sig: number): string {
  if (!Number.isFinite(n)) return NO_VALUE;
  if (n === 0) return '0';
  const lng = uiLanguage();
  const tiny = Math.abs(n) < 1e-4;
  return new Intl.NumberFormat(lng, {
    maximumSignificantDigits: sig,
    ...(tiny ? { notation: 'scientific', minimumSignificantDigits: sig } : {}),
  }).format(n);
}

// Lives in prefs/units, which cannot import this file (import cycle via the warning texts).
export { ladderDigits } from '../prefs/units';

export const shortDigits = (v: number): number => (Math.abs(v) < 10 ? 1 : 0);

export function tickDigits(value: number, axisDigits = 0, maxDigits = 2): number {
  const text = String(Number(value.toFixed(maxDigits)));
  const dot = text.indexOf('.');
  return Math.max(axisDigits, dot < 0 ? 0 : text.length - dot - 1);
}

export function fmtUpTo(v: number, digits: number): string {
  if (!Number.isFinite(v)) return NO_VALUE;
  const rounded = Number(v.toFixed(digits));
  return fmtNum(rounded, (String(rounded).split('.')[1] ?? '').length);
}

// Intl's unit names: the voice says "meters" where the screen says "m".
const SPOKEN_UNIT: Readonly<Record<string, string>> = {
  m: 'meter',
  km: 'kilometer',
  ft: 'foot',
  yd: 'yard',
  mi: 'mile',
};

/** An amount as speech reads it, the unit's name in full and in the language's plural ("275 meters"). */
export function fmtSpoken(n: number, sym: string): string {
  const unit = SPOKEN_UNIT[sym];
  const digits = shortDigits(n);
  if (!unit || !Number.isFinite(n)) return withUnit(fmtNum(n, digits), sym);
  const lng = uiLanguage();
  return new Intl.NumberFormat(lng, { style: 'unit', unit, unitDisplay: 'long', maximumFractionDigits: digits }).format(
    n,
  );
}

export function withUnit(text: string, sym: string): string {
  return sym === '°' ? `${text}${sym}` : `${text} ${sym}`;
}

/** A stability margin in calibers, the kernel's figure. A non-finite one is the dash and the unit, as any readout. */
export function fmtCalibers(cal: number, t: (key: string) => string, digits = 2): string {
  return withUnit(fmtNum(cal, digits), t('stability.caliber'));
}

/** A table column's heading with its unit, as every sortable table writes it. */
export function colWithUnit(label: string, sym: string): string {
  return `${label} (${sym})`;
}

/** Pass the translated symbol. */
export const withFixedUnit = (v: number | null | undefined, unit: string, digits = 1): string =>
  v == null || !Number.isFinite(v) ? NO_VALUE : withUnit(fmtNum(v, digits), unit);

/** `index` is zero-based. The kernel's default name (`[Stage.Stage]`) is an untranslated key, so it counts as none. */
export function stageLabel(
  t: (key: string, opts?: Record<string, unknown>) => string,
  index: number,
  name?: unknown,
): string {
  const own = typeof name === 'string' ? name.trim() : '';
  return (isDefaultComponentName(own) ? '' : own) || t('flight.stageN', { n: index + 1 });
}

type Role = 'drogue' | 'main';

/**
 * A name with its recovery marks after it, as "Quantum (backup)", "Charge (drogue)" or "Charge (main, backup)"; the
 * name alone with neither mark.
 */
export function backupNamed(
  t: (key: string, opts?: Record<string, unknown>) => string,
  name: string,
  backup: boolean | undefined,
  role?: Role | null,
): string {
  if (role) return t(backup ? `prop.suffix_${role}Backup` : `prop.suffix_${role}`, { name });
  return backup ? t('prop.backupSuffix', { name }) : name;
}

// The marks of `recoveryCharges.ts`, read here by key so the label needs nothing from the services.
function partMarks(part: { type: string }): { backup: boolean; role: Role | null } {
  const node = part as Record<string, unknown>;
  const kind = part.type === 'masscomponent' ? node['massComponentType'] : null;
  const charge = kind === 'deploymentcharge';
  if (!charge && kind !== 'altimeter' && kind !== 'flightcomputer') return { backup: false, role: null };
  const role = node[charge ? 'chargeRole' : 'unitRole'];
  return {
    backup: charge ? node['chargeOrder'] === 'backup' : node['backupUnit'] === true,
    role: role === 'drogue' || role === 'main' ? role : null,
  };
}

/**
 * An altimeter, flight computer or charge is shown with its backup mark and its drogue or main tag after its name; the
 * name is not changed.
 */
export function partLabel(
  t: (key: string, opts?: Record<string, unknown>) => string,
  node: { name?: unknown; type: string },
): string {
  const own = typeof node.name === 'string' ? node.name.trim() : '';
  const { backup, role } = partMarks(node);
  return backupNamed(t, own || t(`part.${node.type}`, { defaultValue: node.type }), backup, role);
}

/** `stageName` is '' for an unnamed stage and undefined for a part outside any stage. */
export function stagePrefixed(
  t: (key: string, opts?: Record<string, unknown>) => string,
  stageName: string | undefined,
  text: string,
): string {
  return stageName === undefined ? text : `${partLabel(t, { name: stageName, type: 'stage' })} · ${text}`;
}

/** A stamp in the app's language; a stamp that is not a date reads as the no-value dash, not a thrown RangeError. */
export function fmtDateTime(
  ms: number,
  opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
): string {
  const at = new Date(ms);
  if (Number.isNaN(at.getTime())) return NO_VALUE;
  return new Intl.DateTimeFormat(uiLanguage(), opts).format(at);
}

/** "just now", then minutes, then hours ago. */
export function fmtRelativeAge(ms: number, justNow: string): string {
  const mins = Math.floor(Math.max(0, ms) / 60_000);
  if (mins < 1) return justNow;
  const rtf = new Intl.RelativeTimeFormat(uiLanguage(), { numeric: 'auto' });
  return mins < 60 ? rtf.format(-mins, 'minute') : rtf.format(-Math.floor(mins / 60), 'hour');
}

export function fmtSiteTime(
  at: string | number | Date,
  timeZone: string | undefined,
  opts: { year?: boolean; timeOnly?: boolean } = {},
): string {
  const lng = uiLanguage();
  const fields: Intl.DateTimeFormatOptions = opts.timeOnly
    ? { hour: '2-digit', minute: '2-digit' }
    : {
        ...(opts.year === false ? {} : { year: 'numeric' }),
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        // Not dateStyle/timeStyle: Intl refuses a timeZoneName beside them.
        timeZoneName: 'short',
      };
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return NO_VALUE;
  try {
    return new Intl.DateTimeFormat(lng, { ...fields, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat(lng, fields).format(date);
  }
}

const MB = 1024 * 1024;

export function fmtMb(bytes: number): string {
  return fmtNum(bytes / MB, 1);
}

export function fmtList(items: readonly string[]): string {
  return new Intl.ListFormat(uiLanguage(), { type: 'conjunction' }).format(items);
}
