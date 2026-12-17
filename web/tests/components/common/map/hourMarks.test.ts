import { describe, expect, it } from 'vitest';
import { hourMarks, hourSpread, spreadApart } from '../../../../src/components/common/map/hourMarks';

const at = (east: number, north: number) => ({ east, north });

describe('hourMarks', () => {
  it("takes the stage's landings, leaving out hours that were not flown or did not land", () => {
    const noon = Date.UTC(2026, 9, 10, 12);
    const hours = [
      { offset: -1, validMs: noon - 3_600_000, landings: [] },
      { offset: 0, validMs: noon, landings: [null, at(1, 2)] },
      { offset: 1, validMs: noon + 3_600_000, landings: [at(5, 5), at(3, 4)] },
    ];
    expect(hourMarks(hours, 1, 'UTC')).toEqual([
      { label: '12:00 PM', at: at(1, 2), flown: true },
      { label: '01:00 PM', at: at(3, 4), flown: false },
    ]);
  });

  it('outlines three landings or more', () => {
    const mark = (east: number) => ({ label: String(east), at: at(east, east * east), flown: false });
    expect(hourSpread([mark(1), mark(2)])).toEqual([]);
    expect(hourSpread([mark(1), mark(2), mark(3)]).length).toBeGreaterThan(10);
  });
});

describe('spreadApart', () => {
  it('leaves places that are far enough apart', () => {
    expect(spreadApart([40, 0, 20], 12)).toEqual([40, 0, 20]);
  });

  it('opens the gap between close ones, keeping their order and their middle', () => {
    expect(spreadApart([11, 10, 12], 12)).toEqual([11, -1, 23]);
  });
});
