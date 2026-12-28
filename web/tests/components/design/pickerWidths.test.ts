import { describe, it, expect } from 'vitest';
import { fitWidths, remOfWidthClass } from '../../../src/components/design/pickerWidths';

describe('fitWidths', () => {
  const cols = [
    { key: 'mfr', min: 144, cap: 240 },
    { key: 'partNo', min: 128, cap: 128 },
    { key: 'material', min: 144, cap: 192 },
  ];

  it('keeps every column at its resting width when the box has just enough room', () => {
    expect(fitWidths(cols, 416 + 160, 160, 64)).toEqual({ mfr: 144, partNo: 128, material: 144 });
  });

  it('shrinks every column alike in a box too narrow for the resting widths, and no lower than the floor', () => {
    // 192 px are 64 short: the columns can give 80 + 64 + 80 = 224 above the floor, so each gives 2/7 of its share.
    const got = fitWidths(cols, 352 + 160, 160, 64);
    expect(got).toEqual({ mfr: 121, partNo: 109, material: 121 });
    expect(fitWidths(cols, 100, 160, 64)).toEqual({ mfr: 64, partNo: 64, material: 64 });
  });

  it('never widens a column that rests below the floor', () => {
    expect(fitWidths([{ key: 'del', min: 40, cap: 40 }], 0, 0, 64)).toEqual({ del: 40 });
  });

  it('gives each column all it needs once the box is wide enough, and no more', () => {
    expect(fitWidths(cols, 2000, 160, 64)).toEqual({ mfr: 240, partNo: 128, material: 192 });
  });

  it('shares part of the room in proportion to what each column lacks', () => {
    // 72 px past the minimums and the slack: mfr lacks 96, material 48, so 2 to 1.
    expect(fitWidths(cols, 416 + 160 + 72, 160, 64)).toEqual({ mfr: 192, partNo: 128, material: 168 });
  });
});

describe('remOfWidthClass', () => {
  it('reads a Tailwind width class as rem', () => {
    expect(remOfWidthClass('w-36')).toBe(9);
    expect(remOfWidthClass('w-2.5')).toBe(0.625);
    expect(remOfWidthClass(undefined)).toBeNull();
    expect(remOfWidthClass('max-w-36')).toBeNull();
  });
});
