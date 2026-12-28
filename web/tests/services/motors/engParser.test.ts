import { describe, it, expect } from 'vitest';
import { offersPlugged, parseDelays } from '../../../src/services/motors/motorPicker';
import { totalImpulse } from '../../../src/services/motors/motorMath';
import { parseEng } from '../../../src/services/motors/engParser';
import { MAX_CURVE_SAMPLES, MAX_THRUST_N } from '../../../src/services/motors/curveFinalize';

const ENG = `; a comment
; another comment

TC10 24 70 3-5 0.010 0.025 Test Mfr
0 0
0.5 20
1.0 0
`;

describe('totalImpulse', () => {
  it('is 0 for fewer than two samples', () => {
    expect(totalImpulse([])).toBe(0);
    expect(totalImpulse([{ time: 0, thrust: 10 }])).toBe(0);
  });

  it('integrates a curve by the trapezoid rule', () => {
    expect(
      totalImpulse([
        { time: 0, thrust: 0 },
        { time: 0.5, thrust: 20 },
        { time: 1.0, thrust: 0 },
      ]),
    ).toBeCloseTo(10, 6);
  });
});

describe('parseEng', () => {
  it('parses header + samples, converting kg→g', () => {
    const m = parseEng(ENG)[0]!;
    expect(m.designation).toBe('TC10');
    expect(m.diameter).toBe(24);
    expect(m.length).toBe(70);
    expect(m.manufacturer).toBe('Test Mfr');
    expect(m.propWeightG).toBeCloseTo(10, 6);
    expect(m.totalWeightG).toBeCloseTo(25, 6);
    expect(m.delayList).toBe('3,5');
    expect(m.samples).toHaveLength(3);
    expect(m.source).toBe('eng');
    expect(m.id).toBe('custom:Test Mfr:TC10');
  });

  // Notepad writes a BOM; left on, it hides the leading `;` of the comment line.
  it('parses a file that carries a UTF-8 BOM', () => {
    const m = parseEng('﻿' + ENG)[0]!;
    expect(m.designation).toBe('TC10');
    expect(m.diameter).toBe(24);
    expect(m.samples).toHaveLength(3);
  });

  it('derives the NAR impulse class from total impulse (10 Ns → C)', () => {
    expect(parseEng(ENG)[0]!.class).toBe('C');
  });

  it('strips comment and blank lines', () => {
    expect(parseEng(ENG)[0]!.samples[0]).toEqual({ time: 0, thrust: 0 });
  });

  it('returns every motor in a multi-motor file, each with its own curve', () => {
    const threeMotors = `; first
TC10-3 24 70 3-5 0.010 0.025 Test
0 0
0.5 20
1.0 0
; second
TD20 24 90 4-6 0.02 0.05 Other Maker
0 0
0.5 40
1.0 0
TE30 29 100 P 0.03 0.07 Test
0 0
1.0 30
2.0 0`;
    const ms = parseEng(threeMotors);
    expect(ms.map((m) => m.designation)).toEqual(['TC10', 'TD20', 'TE30']);
    expect(ms.map((m) => m.id)).toEqual(['custom:Test:TC10', 'custom:Other Maker:TD20', 'custom:Test:TE30']);
    expect(ms[0]!.samples).toEqual([
      { time: 0, thrust: 0 },
      { time: 0.5, thrust: 20 },
      { time: 1, thrust: 0 },
    ]);
    expect(ms[1]!.samples).toEqual([
      { time: 0, thrust: 0 },
      { time: 0.5, thrust: 40 },
      { time: 1, thrust: 0 },
    ]);
    expect(ms[2]!.samples).toEqual([
      { time: 0, thrust: 0 },
      { time: 1, thrust: 30 },
      { time: 2, thrust: 0 },
    ]);
    expect(ms.map((m) => m.class)).toEqual(['C', 'D', 'E']);
    expect(ms.map((m) => m.diameter)).toEqual([24, 24, 29]);
    expect(ms.map((m) => m.delayList)).toEqual(['3,5', '4,6', 'P']);
    expect(ms[1]!.totalWeightG).toBeCloseTo(50, 9);
  });

  it('refuses the whole file when a later motor is malformed', () => {
    const bad = `TC10 24 70 3-5 0.010 0.025 Test
0 0
0.5 20
1.0 0
; second
TD20 24 90 4-6 0.02 0.05 Test
0 0`;
    expect(() => parseEng(bad)).toThrow(expect.objectContaining({ key: 'errors.motorFile.engNoCurve' }));
  });

  it('keeps a plugged "P" delay field, which is a motor with no ejection charge', () => {
    const plugged = `TP10 24 70 P 0.010 0.025 Test
0 0
0.5 20
1.0 0`;
    expect(parseEng(plugged)[0]!.delayList).toBe('P');
  });

  it('drops a sentinel delay rather than flying it, or calling it plugged', () => {
    // `RASPMotorLoader` discards 99 and over, unlike RockSim's plugged 1000.
    const sentinel = `TS10 24 70 0-1000 0.010 0.025 Test
0 0
0.5 20
1.0 0`;
    expect(parseEng(sentinel)[0]!.delayList).toBe('0');
  });

  it('reads RASP’s own word for a motor that lists none', () => {
    const none = `TN10 24 70 None 0.010 0.025 Test
0 0
0.5 20
1.0 0`;
    expect(parseEng(none)[0]!.delayList).toBeUndefined();
  });

  it('offers plugged to the picker for such a motor', () => {
    const plugged = `TP10 24 70 3-P 0.010 0.025 Test
0 0
0.5 20
1.0 0`;
    expect(offersPlugged({ delays: parseEng(plugged)[0]!.delayList })).toBe(true);
    expect(parseDelays(parseEng(plugged)[0]!.delayList).delays).toEqual([3]);
  });

  it('imports a two-pulse curve whole, coast and all', () => {
    // Neither a zero nor a blank line ends the block, as upstream.
    const twoPulse = `K1000 54 404 P 0.500 1.000 TwoPulse
0.0 0
0.5 1000
1.2 0

3.2 1000
4.5 0`;
    const m = parseEng(twoPulse)[0]!;
    expect(m.samples).toHaveLength(5);
    expect(m.samples[m.samples.length - 1]).toEqual({ time: 4.5, thrust: 0 });
  });

  it('refuses a malformed data line instead of keeping the curve before it', () => {
    const stray = `K1000 54 404 P 0.500 1.000 TwoPulse
0.0 0
0.5 1000
1.2
3.2 1000
4.5 0`;
    expect(() => parseEng(stray)).toThrow(/Malformed \.eng data on line 4/);
  });

  it('throws on too few lines', () => {
    expect(() => parseEng('; only a comment')).toThrow();
    expect(() => parseEng('')).toThrow();
  });

  it('throws on a header with fewer than 6 fields', () => {
    expect(() => parseEng('C6 18 70 0-3\n0 0\n1 0')).toThrow(/header/i);
    expect(() => parseEng('C6 18 70 0-3 0.01\n0 0\n1 0')).toThrow(/header/i);
  });

  it('reads a six-field header with no maker, as OpenMotor writes it, as a Custom motor', () => {
    const [m] = parseEng('H100 38 150 P 0.100 0.250\n0 0\n0.5 100\n1.0 0');
    expect(m).toMatchObject({ designation: 'H100', manufacturer: 'Custom', diameter: 38, length: 150 });
    expect(m!.propWeightG).toBeCloseTo(100, 9);
    expect(m!.totalWeightG).toBeCloseTo(250, 9);
  });

  it('ends a motor at a makerless header, so a file of such motors reads each one', () => {
    const motors = parseEng(
      'H100 38 150 P 0.100 0.250\n0 0\n0.5 100\n1.0 0\nI200 38 250 P 0.200 0.400\n0 0\n1 200\n2 0',
    );
    expect(motors.map((m) => m.designation)).toEqual(['H100', 'I200']);
    expect(motors[1]!.samples.at(-1)!.time).toBe(2);
  });

  it('still refuses a six-field line whose sizes are not numbers, inside a curve', () => {
    expect(() => parseEng('H100 38 150 P 0.100 0.250 Maker\n0 0\n0.5 100\na b c d e f\n1.0 0')).toThrow(
      expect.objectContaining({ key: 'errors.motorFile.engDataLine' }),
    );
  });

  it('throws on non-numeric dimensions', () => {
    expect(() => parseEng('C6 xx 70 0-3 0.01 0.02 Estes\n0 0\n1 0')).toThrow(
      expect.objectContaining({ key: 'errors.motorFile.engHeaderNumbers' }),
    );
  });

  it('throws on hexadecimal header numbers, which Number() would read as 16', () => {
    expect(() => parseEng('C6 0x10 70 0-3 0.01 0.02 Estes\n0 0\n1 5\n2 0')).toThrow(
      expect.objectContaining({ key: 'errors.motorFile.engHeaderNumbers' }),
    );
  });

  it('throws on a hexadecimal or binary data value instead of reading it', () => {
    expect(() => parseEng('C6 18 70 0-3 0.01 0.02 Estes\n0 0\n0.5 0x10\n1 0')).toThrow(
      expect.objectContaining({ key: 'errors.motorFile.engDataLine' }),
    );
    expect(() => parseEng('C6 18 70 0-3 0.01 0.02 Estes\n0 0\n0b1 10\n2 0')).toThrow(
      expect.objectContaining({ key: 'errors.motorFile.engDataLine' }),
    );
  });

  it('throws when there are fewer than two thrust samples', () => {
    expect(() => parseEng('C6 18 70 0-3 0.01 0.02 Estes\n0 0')).toThrow(/thrust-curve/i);
  });
});
describe('a .eng header that is finite but impossible', () => {
  const eng = (prop: string, total = '1.0', dia = '54', len = '400') =>
    `M1500 ${dia} ${len} 0 ${prop} ${total} Maker\n0.05 1500\n1.0 1500\n1.2 0\n`;

  it('accepts a sane header', () => {
    expect(() => parseEng(eng('0.5'))).not.toThrow();
  });

  it('rejects negative propellant mass', () => {
    expect(() => parseEng(eng('-0.5'))).toThrow(/propellant/i);
  });

  it('rejects propellant heavier than the loaded motor', () => {
    expect(() => parseEng(eng('2.0', '1.0'))).toThrow(/propellant/i);
  });

  it('rejects a non-positive diameter or length', () => {
    expect(() => parseEng(eng('0.5', '1.0', '0'))).toThrow(/diameter|length/i);
    expect(() => parseEng(eng('0.5', '1.0', '54', '-10'))).toThrow(/diameter|length/i);
  });

  it('refuses a motor past the size and mass limits, naming it, rather than flying a reduced one', () => {
    const oversize = expect.objectContaining({ key: 'errors.motorFile.oversize', values: { motor: 'M1500' } });
    expect(() => parseEng(eng('0.5', '2e15'))).toThrow(oversize);
    expect(() => parseEng(eng('0.5', '1.0', '2e6'))).toThrow(oversize);
    expect(() => parseEng(eng('0.5', '1.0', '54', '2e6'))).toThrow(oversize);
    expect(() => parseEng(eng('0.5', '1e15'))).not.toThrow();
  });

  it('rejects a weight whose grams are not finite, which would vanish from the store on reload', () => {
    expect(() => parseEng(eng('1e306', '1e306'))).toThrow(
      expect.objectContaining({ key: 'errors.motorFile.engHeaderNumbers' }),
    );
  });
});

describe('parseEng refuses what ThrustCurveMotor.Builder.build() refuses', () => {
  it('a negative thrust, naming the motor and its line in the file', () => {
    expect(() => parseEng(ENG.replace('0.5 20', '0.5 -20'))).toThrow(
      expect.objectContaining({ key: 'errors.motorFile.engNegativeThrust', values: { motor: 'TC10', line: 6 } }),
    );
  });

  it('a thrust above the kernel’s 10,000,000 N MAX_THRUST, naming the motor and its line', () => {
    // Just above, so a lower limit would also refuse it; the limit itself flies (`thrustLimit.kernel.test.ts`).
    expect(() => parseEng(ENG.replace('0.5 20', '0.5 10000000.001'))).toThrow(
      expect.objectContaining({ key: 'errors.motorFile.engThrustTooHigh', values: { motor: 'TC10', line: 6 } }),
    );
    expect(() => parseEng(ENG.replace('0.5 20', `0.5 ${MAX_THRUST_N}`))).not.toThrow();
  });

  it('a curve with no thrust anywhere, naming the motor', () => {
    expect(() => parseEng(ENG.replace('0.5 20', '0.5 0'))).toThrow(
      expect.objectContaining({ key: 'errors.motorFile.engNoThrust', values: { motor: 'TC10' } }),
    );
  });

  it('a negative time, naming the motor and its line in the file', () => {
    // Upstream prepends (0, 0), so the builder sees time run backward.
    expect(() => parseEng(ENG.replace('\n0 0\n', '\n-0.1 0\n'))).toThrow(
      expect.objectContaining({ key: 'errors.motorFile.engNegativeTime', values: { motor: 'TC10', line: 5 } }),
    );
  });
});

describe('parseEng line endings', () => {
  it('reads CR alone as a line break, as BufferedReader.readLine does', () => {
    const m = parseEng(ENG.replace(/\n/g, '\r'))[0]!;
    expect(m.designation).toBe('TC10');
    expect(totalImpulse(m.samples)).toBeCloseTo(10, 6);
  });
});

describe('parseEng designation', () => {
  it('takes the delay off the name, as the .rse reader and upstream do', () => {
    const m = parseEng(ENG.replace('TC10 24', 'C6-5 24'))[0]!;
    expect(m.designation).toBe('C6');
    expect(m.id).toBe('custom:Test Mfr:C6');
    expect(parseEng(ENG.replace('TC10 24', 'C6-P 24'))[0]!.designation).toBe('C6');
    expect(parseEng(ENG.replace('TC10 24', 'G-WIZ 24'))[0]!.designation).toBe('G-WIZ');
  });
});

describe('the sample ceiling', () => {
  const eng = (n: number) =>
    'X1 24 70 0 0.010 0.025 Test\n' + Array.from({ length: n }, (_, i) => `${i * 0.001} 10`).join('\n') + '\n';

  it('refuses a motor with more data points than MAX_CURVE_SAMPLES', () => {
    expect(() => parseEng(eng(MAX_CURVE_SAMPLES + 1))).toThrow(/more than .* data points/i);
  });

  it('accepts a curve at the ceiling', () => {
    expect(parseEng(eng(MAX_CURVE_SAMPLES))[0]!.samples).toHaveLength(MAX_CURVE_SAMPLES);
  });
});

describe('parseEng finalizes the curve before its totals', () => {
  it('adds the opening ramp from t = 0, as RASPMotorLoader does', () => {
    // Finalized: 27 Ns, an E; the raw samples alone give 9 Ns, a C.
    const m = parseEng('X1 18 70 0 0.010 0.030 T\n1.0 36\n1.5 0\n')[0]!;
    expect(m.samples[0]).toEqual({ time: 0, thrust: 0 });
    expect(totalImpulse(m.samples)).toBeCloseTo(27, 9);
    expect(m.class).toBe('E');
  });

  it('sorts samples listed out of order', () => {
    const m = parseEng('X1 18 70 0 0.010 0.030 T\n0 0\n1.5 0\n1.0 36\n')[0]!;
    expect(m.samples.map((p) => p.time)).toEqual([0, 1, 1.5]);
  });
});
