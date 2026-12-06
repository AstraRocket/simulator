// A simulation's event rules, which only the Astra engine flies (engine-astra/kernel/src/sim/flight/rules.rs). They
// are the app's own: no .ork holds them, so they live with the simulation in the design library.
import type { FlightRule, FlightRuleEvent, RuleCondition } from '../../engine/types';

export const RULE_EVENTS: readonly FlightRuleEvent[] = [
  'LAUNCHROD',
  'BURNOUT',
  'STAGE_SEPARATION',
  'APOGEE',
  'RECOVERY_DEVICE_DEPLOYMENT',
];

export type RuleAction = FlightRule['action'];
export const RULE_ACTIONS: readonly RuleAction[] = ['stop', 'ignite', 'deploy'];

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function conditionOf(v: unknown): RuleCondition | null {
  if (!isObject(v)) return null;
  const { quantity, comparison, value } = v;
  if ((quantity !== 'altitude' && quantity !== 'speed') || (comparison !== 'above' && comparison !== 'below'))
    return null;
  return finite(value) ? { quantity, comparison, value } : null;
}

/** One stored rule, checked: a rule saved by a later version, or damaged, is dropped rather than flown wrong. */
function ruleOf(v: unknown): FlightRule | null {
  if (!isObject(v)) return null;
  if (v.action === 'stop')
    return RULE_EVENTS.includes(v.event as FlightRuleEvent)
      ? { action: 'stop', event: v.event as FlightRuleEvent }
      : null;
  const when = conditionOf(v.when);
  const delay = v.delay === undefined ? 0 : v.delay;
  if (!when || !finite(delay) || delay < 0) return null;
  if (v.action === 'ignite' && typeof v.stageId === 'string')
    return { action: 'ignite', stageId: v.stageId, when, delay };
  if (v.action === 'deploy' && typeof v.deviceId === 'string')
    return { action: 'deploy', deviceId: v.deviceId, when, delay };
  return null;
}

/** A simulation's stored rules, checked; none for an empty or unreadable list. */
export function sanitizeRules(v: unknown): FlightRule[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const rules = v.map(ruleOf).filter((r): r is FlightRule => r !== null);
  return rules.length ? rules : undefined;
}

/** A new rule of this kind, naming the first stage or device the design offers. */
export function newRule(action: RuleAction, firstStageId: string | null, firstDeviceId: string | null): FlightRule {
  if (action === 'stop') return { action: 'stop', event: 'APOGEE' };
  if (action === 'ignite')
    return {
      action: 'ignite',
      stageId: firstStageId ?? '',
      when: { quantity: 'speed', comparison: 'below', value: 50 },
      delay: 0,
    };
  return {
    action: 'deploy',
    deviceId: firstDeviceId ?? '',
    when: { quantity: 'altitude', comparison: 'below', value: 150 },
    delay: 0,
  };
}
