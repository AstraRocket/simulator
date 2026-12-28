import { describe, expect, it } from 'vitest';
import {
  rasaeroManufacturerAbbrev,
  rasaeroMotorName,
  type CatalogRow,
  type MotorToName,
} from '../../../src/services/files/rasaero/motorNames';

// Real rows of the bundled catalog and of RASAero's rasp.eng (from OpenRocket's resources).
const row = (o: CatalogRow): CatalogRow => o;
const E22 = row({
  designation: 'E22',
  code: '24E22-13A',
  manufacturer: 'Cesaroni',
  diameter: 24,
  length: 69,
  propInfo: 'Smoky Sam',
});
const E31 = row({
  designation: 'E31',
  code: '26E31-15A',
  manufacturer: 'Cesaroni',
  diameter: 24,
  length: 69,
  propInfo: 'White Thunder',
});
const J400 = row({
  designation: 'J400',
  code: '977J400-P',
  manufacturer: 'AMW',
  diameter: 54,
  length: 326,
  propInfo: 'Black Bear',
});
const F13 = row({
  designation: 'F13',
  code: 'F13-RCT',
  manufacturer: 'AeroTech',
  diameter: 32,
  length: 107,
  propInfo: 'Blue Thunder',
});
const F36SS = row({
  designation: 'F36',
  code: '41F36-11A',
  manufacturer: 'Cesaroni',
  diameter: 29,
  length: 98,
  propInfo: 'Smoky Sam',
});
const F36BS = row({
  designation: 'F36',
  code: '51F36-14A',
  manufacturer: 'Cesaroni',
  diameter: 29,
  length: 98,
  propInfo: 'Blue Streak',
});
const CATALOG = [E22, E31, J400, F13, F36SS, F36BS];

/** As the save hands a seated motor over: case in m. */
const seated = (r: CatalogRow, o: Partial<MotorToName> = {}): MotorToName => ({
  designation: r.designation,
  ...(r.code ? { code: r.code } : {}),
  manufacturer: r.manufacturer,
  diameter: r.diameter / 1000,
  length: (r.length ?? 0) / 1000,
  ...o,
});

describe('the name RASAero II knows a motor by (desktop OPENROCKET_TO_RASAERO_MOTOR)', () => {
  it('takes the full designation when RASAero lists it', () => {
    expect(rasaeroMotorName({ designation: 'C6', manufacturer: 'Estes', diameter: 0.018, length: 0.07 })).toEqual({
      kind: 'found',
      engine: 'C6  (ES)',
    });
  });

  it('takes the full designation without a delay, and needs no case for it', () => {
    expect(rasaeroMotorName({ designation: 'K550W', manufacturer: 'Aerotech RCS', diameter: 0, length: 0 })).toEqual({
      kind: 'found',
      engine: 'K550W  (AT)',
    });
  });

  it('falls back to the common name in a case of the same size', () => {
    expect(rasaeroMotorName(seated(E22), CATALOG)).toEqual({ kind: 'found', engine: 'E22-SS-13A  (CTI)' });
  });

  it('leaves out a common-name match in a case of another size', () => {
    expect(rasaeroMotorName(seated(E22, { diameter: 0.029 }), CATALOG)).toEqual({ kind: 'missing' });
  });

  it('leaves out a maker RASAero does not list', () => {
    expect(rasaeroMotorName({ designation: 'A2', manufacturer: 'Jambol', diameter: 0.0101, length: 0.044 })).toEqual({
      kind: 'noMaker',
    });
  });

  it('settles a tie by the delay the configuration flies, and leaves it out when the delay does not', () => {
    expect(rasaeroMotorName(seated(F36SS, { delay: 2 }), CATALOG)).toEqual({ kind: 'found', engine: 'F36-SS  (CTI)' });
    expect(rasaeroMotorName(seated(F36BS, { delay: 14 }), CATALOG)).toEqual({ kind: 'found', engine: 'F36-BS  (CTI)' });
    // Both entries list 11 s.
    expect(rasaeroMotorName(seated(F36SS, { delay: 11 }), CATALOG)).toEqual({ kind: 'ambiguous' });
    expect(rasaeroMotorName(seated(F36SS), CATALOG)).toEqual({ kind: 'ambiguous' });
  });
});

describe('a common-name match that could be another propellant is left out', () => {
  it("when RASAero's propellant code names another: CTI WH (White) for White Thunder", () => {
    expect(rasaeroMotorName(seated(E31), CATALOG)).toEqual({ kind: 'propellant' });
  });

  it('when an AMW code names another: RR (Red Rhino) for Black Bear', () => {
    expect(rasaeroMotorName(seated(J400), CATALOG)).toEqual({ kind: 'propellant' });
  });

  it("when AeroTech's letter beside RC names another: RCJ (Blackjack) for Blue Thunder", () => {
    expect(rasaeroMotorName(seated(F13), CATALOG)).toEqual({ kind: 'propellant' });
  });

  // RASAero's L1115 carries no propellant code.
  const L1115 = row({
    designation: 'L1115',
    code: '5015L1115-P',
    manufacturer: 'Cesaroni',
    diameter: 75,
    length: 621,
    propInfo: 'Classic',
  });

  it('when the name has no code and the catalog has the common name in that case with another propellant', () => {
    expect(rasaeroMotorName(seated(L1115), [L1115])).toEqual({ kind: 'found', engine: 'L1115  (CTI)' });
    const twin = row({ ...L1115, code: '4900L1115-P', propInfo: 'White' });
    expect(rasaeroMotorName(seated(L1115), [L1115, twin])).toEqual({ kind: 'propellant' });
  });

  it('not when the code in the name names its own propellant, though a twin of another fits the case', () => {
    const twin = row({ ...E22, code: '24E22-9A', propInfo: 'Classic' });
    expect(rasaeroMotorName(seated(E22), [...CATALOG, twin])).toEqual({ kind: 'found', engine: 'E22-SS-13A  (CTI)' });
  });

  it('not when the motor has no propellant to compare, as desktop', () => {
    expect(rasaeroMotorName(seated(E31), [])).toEqual({ kind: 'found', engine: 'E31-WH-15A  (CTI)' });
  });

  it('not for a full designation RASAero lists, which is that motor', () => {
    const k550 = row({
      designation: 'K550',
      code: 'K550W',
      manufacturer: 'AeroTech',
      diameter: 54,
      length: 410,
      propInfo: 'Blue Thunder',
    });
    expect(rasaeroMotorName(seated(k550), [k550])).toEqual({ kind: 'found', engine: 'K550W  (AT)' });
  });
});

describe('makers', () => {
  it('reads AeroTech under any of its RMS and RCS names', () => {
    expect(rasaeroManufacturerAbbrev('AeroTech/RCS')).toBe('AT');
    expect(rasaeroManufacturerAbbrev('RCS-Apogee')).toBe('AT');
  });
});
