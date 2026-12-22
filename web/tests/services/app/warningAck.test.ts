import { describe, expect, it } from 'vitest';
import { ackOf, engineAckItem, isAcknowledged, type AckItem } from '../../../src/services/app/warningAck';

const item = (o: Partial<AckItem>): AckItem => ({ id: 'a', level: 1, value: null, margin: 0, text: 'x', ...o });

describe('isAcknowledged', () => {
  it('is false until the warning is acknowledged', () => {
    expect(isAcknowledged({}, item({}))).toBe(false);
  });

  it('keeps a warning folded while its figure is the same, better, or worse within the margin', () => {
    const acks = { a: ackOf(item({ value: 30, margin: 0.05 })) };
    for (const value of [30, 12, 30.05])
      expect(isAcknowledged(acks, item({ value, margin: 0.05 })), `${value}`).toBe(true);
    expect(isAcknowledged(acks, item({ value: 30.06, margin: 0.05 }))).toBe(false);
  });

  it('brings a warning back when it turns more serious, whatever its figure', () => {
    const acks = { a: ackOf(item({ level: 1, value: 30 })) };
    expect(isAcknowledged(acks, item({ level: 2, value: 10 }))).toBe(false);
    expect(isAcknowledged(acks, item({ level: 0, value: 30 }))).toBe(true);
  });

  it('keeps a warning with no figure folded only while it reads the same', () => {
    const acks = { a: ackOf(item({ text: 'Gap: "Tube"' })) };
    expect(isAcknowledged(acks, item({ text: 'Gap: "Tube"' }))).toBe(true);
    expect(isAcknowledged(acks, item({ text: 'Gap: "Tube", "Cone"' }))).toBe(false);
  });

  it('does not cover another part', () => {
    const acks = { a: ackOf(item({})) };
    expect(isAcknowledged(acks, item({ id: 'b' }))).toBe(false);
  });
});

describe('engineAckItem', () => {
  const fast = (speed: number, sourceIds = ['chute']) =>
    engineAckItem('flight:1', {
      message: `[Warning.RECOVERY_HIGH_SPEED] (${speed} m/s):  "Parachute"`,
      priority: 'NORMAL',
      sourceIds,
    })!;

  it('reads a deployment speed as the figure, with the part and the simulation as what it is about', () => {
    expect(fast(24.6)).toMatchObject({ id: 'flight:1:RECOVERY_HIGH_SPEED:chute', level: 1, value: 24.6, margin: 0.05 });
    expect(fast(24.6).id).toBe(fast(31).id);
    expect(fast(24.6).id).not.toBe(fast(24.6, ['drogue']).id);
  });

  it('returns a faster deployment and keeps a slower one folded', () => {
    const acks = { [fast(24.6).id]: ackOf(fast(24.6)) };
    expect(isAcknowledged(acks, fast(24.6))).toBe(true);
    expect(isAcknowledged(acks, fast(20))).toBe(true);
    expect(isAcknowledged(acks, fast(24.7))).toBe(false);
  });

  it('counts a slower main as the worse one for a low speed warning', () => {
    const slow = (speed: number) =>
      engineAckItem('flight:1', { message: `[Warning.RECOVERY_MAIN_LOW_SPEED] (${speed} m/s):  "Main"` })!;
    const acks = { [slow(10).id]: ackOf(slow(10)) };
    expect(isAcknowledged(acks, slow(12))).toBe(true);
    expect(isAcknowledged(acks, slow(9))).toBe(false);
  });

  it('names a warning with no source ids by its words without the figure', () => {
    const a = engineAckItem('design', { message: '[Warning.DISCONTINUITY]:  "Nose cone", "Body tube"' })!;
    expect(a).toMatchObject({
      id: 'design:DISCONTINUITY:[Warning.DISCONTINUITY]: "Nose cone", "Body tube"',
      value: null,
    });
    const b = engineAckItem('design', { message: '[Warning.LargeAOA.str1] (24.0°)' })!;
    expect(b).toMatchObject({ id: 'design:LargeAOA:[Warning.LargeAOA.str1]', value: 24, margin: 0.5 });
  });

  it('never folds a serious warning or a kind that needs the reader every time', () => {
    expect(engineAckItem('flight:1', { message: '[Warning.DISCONTINUITY]', priority: 'HIGH' })).toBeNull();
    for (const key of ['NO_RECOVERY_DEVICE', 'TUMBLE_UNDER_THRUST', 'RECOVERY_LAUNCH_ROD', 'EARLY_SEPARATION']) {
      expect(engineAckItem('flight:1', { message: `[Warning.${key}]`, priority: 'NORMAL' }), key).toBeNull();
    }
  });
});
