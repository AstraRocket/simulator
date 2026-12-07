import { describe, it, expect } from 'vitest';
import { currentVersionsOf, propellantLetters } from '../../../src/services/motors/currentVersion';
import type { CatalogMotor } from '../../../src/services/motors/motorDb';

const row = (o: Partial<CatalogMotor>): CatalogMotor => ({
  designation: 'G75',
  manufacturer: 'AeroTech',
  class: 'G',
  diameter: 29,
  impulse: 100,
  burn: 1.3,
  mass: 120,
  type: 'reload',
  propInfo: 'Metalstorm',
  delays: '6,10,14',
  length: 150,
  ...o,
});
const old = row({ code: 'HP-G75M', oop: true });
const found = (catalog: CatalogMotor[], loaded = old) =>
  currentVersionsOf(catalog, loaded).map((v) => [v.motor.code, v.differences]);

describe('propellantLetters', () => {
  it('reads the letters after the common name, past a prefix and before a delay', () => {
    expect(propellantLetters(row({ code: 'HP-G75M' }))).toBe('M');
    expect(propellantLetters(row({ designation: 'B4', code: 'B4-4' }))).toBe('');
    expect(propellantLetters(row({ designation: 'I6', code: 'I65W' }))).toBeNull();
    expect(propellantLetters(row({ designation: '1/8A0.3', code: 'MICRO_X' }))).toBeNull();
  });
});

describe('currentVersionsOf', () => {
  it('finds the current motor with the same name, letters, type and casing, and says how it differs', () => {
    const same = row({ code: 'G75M' });
    const longer = row({ code: 'G75M', length: 160, impulse: 105, delays: '6,10' });
    expect(found([old, same])).toEqual([['G75M', []]]);
    expect(found([old, longer])).toEqual([['G75M', ['length', 'impulse', 'delays']]]);
  });

  it('counts mass only past both a gram and five percent', () => {
    expect(found([old, row({ code: 'G75M', mass: 125 })])).toEqual([['G75M', []]]);
    expect(found([old, row({ code: 'G75M', mass: 127 })])).toEqual([['G75M', ['mass']]]);
  });

  it('refuses another maker, propellant, letters, type, casing, impulse class or plugging, and another out-of-production motor', () => {
    expect(
      found([
        old,
        row({ code: 'G75M', manufacturer: 'Cesaroni' }),
        row({ code: 'G75M', propInfo: 'Blue Thunder' }),
        row({ code: 'G75J' }),
        row({ code: 'G75M', type: 'SU' }),
        row({ code: 'G75M', diameter: 32 }),
        row({ code: 'G75M', oop: true }),
        // The same name, but another motor: far more impulse, or sold plugged only.
        row({ code: 'G75M', impulse: 128 }),
        row({ code: 'G75M', delays: 'P' }),
      ]),
    ).toEqual([]);
  });

  it('says nothing for a motor still made, or an imported one', () => {
    const made = row({ code: 'G75M' });
    expect(found([made, row({ code: 'HP-G75M' })], made)).toEqual([]);
    expect(found([old, made], { ...old, custom: true })).toEqual([]);
  });
});
