// cspell:ignore extensionid -- OpenRocket .ork attribute name
// Desktop OpenRocket's AirStart, StopSimulation and RollControl extensions, which only the Astra engine flies. A simulation keeps
// an imported `<extension>` as raw XML in `xmlExtra` (files/ork/importSimulations.ts), which export writes back
// unchanged, so a file round-trips with desktop; editing one here rewrites that XML as desktop's OpenRocketSaver
// writes it.
import type { AirStart, RollControl, StopSimulation } from '../../engine/types';
import { escapeXml } from '../files/xmlUtil';

/** The extensions astra flies, by the class name that ends their `extensionid`. */
export type FlightExtensionKind = 'airStart' | 'stopSimulation' | 'rollControl';

const CLASS: Record<FlightExtensionKind, string> = {
  airStart: 'AirStart',
  stopSimulation: 'StopSimulation',
  rollControl: 'RollControl',
};

/** The id desktop writes today (older files have `net.sf.openrocket.` ids, which match by class name alike). */
const ID: Record<FlightExtensionKind, string> = {
  airStart: 'info.openrocket.core.simulation.extension.example.AirStart',
  stopSimulation: 'info.openrocket.core.simulation.extension.example.StopSimulation',
  rollControl: 'info.openrocket.core.simulation.extension.example.RollControl',
};

/** Desktop's defaults for an entry the config does not hold (AirStart.getLaunchAltitude and the rest). */
export const AIR_START_DEFAULT: AirStart = { altitude: 100, velocity: 50 };
export const STOP_SIMULATION_DEFAULT: StopSimulation = { time: 10, step: 5000 };
export const ROLL_CONTROL_DEFAULT: RollControl = {
  controlFinName: 'CONTROL',
  startTime: 0.5,
  setPoint: 0,
  finRate: (10 * Math.PI) / 180,
  maxFinAngle: (15 * Math.PI) / 180,
  kp: 0.007,
  ki: 0.2,
};

export interface FlightExtensions {
  airStart?: AirStart;
  stopSimulation?: StopSimulation;
  rollControl?: RollControl;
}

/** java's `Number.intValue` of a double: toward zero, saturating at the int range. */
const javaInt = (v: number): number =>
  Number.isNaN(v) ? 0 : Math.max(-(2 ** 31), Math.min(2 ** 31 - 1, Math.trunc(v)));

const kindOf = (el: Element): FlightExtensionKind | null => {
  if (el.tagName.toLowerCase() !== 'extension') return null;
  const cls = (el.getAttribute('extensionid') ?? '').trim().split('.').pop();
  return (Object.keys(CLASS) as FlightExtensionKind[]).find((k) => CLASS[k] === cls) ?? null;
};

/** A raw passthrough entry as an element, when it is one. */
function elementOf(raw: string): Element | null {
  const trimmed = raw.trimStart();
  if (!trimmed.startsWith('<extension')) return null;
  const doc = new DOMParser().parseFromString(trimmed, 'application/xml');
  return doc.querySelector('parsererror') ? null : doc.documentElement;
}

/** A config entry's string (`type="string"`), or none: desktop's getString falls back on any other type. */
function entryString(el: Element, key: string): string | undefined {
  const entry = [...el.children].find((c) => c.tagName === 'entry' && c.getAttribute('key') === key);
  return entry && entry.getAttribute('type') === 'string' ? (entry.textContent ?? '') : undefined;
}

/** A config entry's number (`type="number"` and the others desktop reads as Number), or none. */
function entryNumber(el: Element, key: string): number | undefined {
  const entry = [...el.children].find((c) => c.tagName === 'entry' && c.getAttribute('key') === key);
  if (!entry) return undefined;
  const v = Number((entry.textContent ?? '').trim());
  return Number.isFinite(v) ? v : undefined;
}

function read(xmlExtra: readonly string[]): FlightExtensions {
  const out: FlightExtensions = {};
  for (const raw of xmlExtra) {
    const el = elementOf(raw);
    const kind = el && kindOf(el);
    if (!el || !kind || out[kind]) continue;
    if (kind === 'rollControl') {
      const d = ROLL_CONTROL_DEFAULT;
      out.rollControl = {
        controlFinName: entryString(el, 'controlFinName') ?? d.controlFinName,
        startTime: entryNumber(el, 'startTime') ?? d.startTime,
        setPoint: entryNumber(el, 'setPoint') ?? d.setPoint,
        finRate: entryNumber(el, 'finRate') ?? d.finRate,
        maxFinAngle: entryNumber(el, 'maxFinAngle') ?? d.maxFinAngle,
        kp: entryNumber(el, 'KP') ?? d.kp,
        ki: entryNumber(el, 'KI') ?? d.ki,
      };
    } else if (kind === 'airStart') {
      out.airStart = {
        altitude: entryNumber(el, 'launchAltitude') ?? AIR_START_DEFAULT.altitude,
        velocity: entryNumber(el, 'launchVelocity') ?? AIR_START_DEFAULT.velocity,
      };
    } else {
      // StopSimulation reads both with getInt.
      out.stopSimulation = {
        time: javaInt(entryNumber(el, 'stopTime') ?? STOP_SIMULATION_DEFAULT.time),
        step: javaInt(entryNumber(el, 'stopStep') ?? STOP_SIMULATION_DEFAULT.step),
      };
    }
  }
  return out;
}

// Keyed by the array: a simulation's `xmlExtra` is replaced, never mutated.
const cache = new WeakMap<readonly string[], FlightExtensions>();

/** The AirStart, StopSimulation and RollControl extensions a simulation carries (the first of each, as desktop flies them). */
export function flightExtensionsOf(xmlExtra: readonly string[] | undefined): FlightExtensions {
  if (!xmlExtra?.length) return {};
  let hit = cache.get(xmlExtra);
  if (!hit) {
    hit = read(xmlExtra);
    cache.set(xmlExtra, hit);
  }
  return hit;
}

/** desktop's `writeEntry` of a double: Java's `Double.toString` writes a whole number with `.0`. */
const javaNumber = (v: number): string => (Number.isInteger(v) && Math.abs(v) < 1e7 ? `${v}.0` : String(v));

function xmlOf(kind: FlightExtensionKind, value: AirStart | StopSimulation | RollControl): string {
  const num = (k: string, v: number): [string, string, string] => [k, 'number', javaNumber(v)];
  let entries: [string, string, string][];
  if (kind === 'airStart') {
    const a = value as AirStart;
    entries = [num('launchAltitude', a.altitude), num('launchVelocity', a.velocity)];
  } else if (kind === 'stopSimulation') {
    const st = value as StopSimulation;
    // Ints in desktop's config: written as `type="number"` with no decimal point.
    entries = [
      ['stopTime', 'number', String(javaInt(st.time))],
      ['stopStep', 'number', String(javaInt(st.step))],
    ];
  } else {
    const r = value as RollControl;
    entries = [
      ['controlFinName', 'string', r.controlFinName],
      num('startTime', r.startTime),
      num('setPoint', r.setPoint),
      num('finRate', r.finRate),
      num('maxFinAngle', r.maxFinAngle),
      num('KP', r.kp),
      num('KI', r.ki),
    ];
  }
  const body = entries.map(([k, type, v]) => `<entry key="${k}" type="${type}">${escapeXml(v)}</entry>`).join('');
  return `<extension extensionid="${ID[kind]}">${body}</extension>`;
}

/**
 * `xmlExtra` with this extension replaced by `value`, or removed when null. A replaced one keeps its place, so the
 * file's extension order stays as it was; a new one goes last.
 */
export function withFlightExtension(
  xmlExtra: readonly string[] | undefined,
  kind: FlightExtensionKind,
  value: AirStart | StopSimulation | RollControl | null,
): string[] | undefined {
  const out: string[] = [];
  let placed = false;
  for (const raw of xmlExtra ?? []) {
    const el = elementOf(raw);
    if (el && kindOf(el) === kind) {
      if (value && !placed) out.push(xmlOf(kind, value));
      placed = true;
      continue;
    }
    out.push(raw);
  }
  if (value && !placed) out.push(xmlOf(kind, value));
  return out.length ? out : undefined;
}
