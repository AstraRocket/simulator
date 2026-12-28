import { describe, it, expect } from 'vitest';
import { C6 } from '../../../src/engine/api';
import type { MotorSpec } from '../../../src/engine/types';
import { publishedExit, withPublishedExit } from '../../../src/services/motors/nozzleExits';
import table from '../../../src/services/motors/nozzleExits.generated.json';

// The table's first row, as a seated motor would carry it.
const row = table.motors[0]!;
const seated = (o: Partial<MotorSpec> = {}): MotorSpec => ({
  ...C6,
  manufacturer: row.manufacturer,
  designation: 'X',
  code: row.code,
  diameter: row.diameter / 1000,
  ...o,
});

describe('publishedExit', () => {
  it('finds a catalog motor by maker, full designation and casing', () => {
    expect(publishedExit(seated())?.exit).toBe(row.exit);
  });

  it('finds one seated under its full designation as its name', () => {
    expect(publishedExit(seated({ code: undefined, designation: row.code }))?.exit).toBe(row.exit);
  });

  it('refuses another maker, another casing and an imported motor', () => {
    expect(publishedExit(seated({ manufacturer: 'Estes' }))).toBeNull();
    expect(publishedExit(seated({ diameter: row.diameter / 1000 + 0.002 }))).toBeNull();
    expect(publishedExit(seated({ imported: true }))).toBeNull();
  });

  it('puts the exit on the spec the engine gets, and leaves a motor with none as it was', () => {
    expect(withPublishedExit(seated()).publishedNozzleExit).toBe(row.exit);
    expect(withPublishedExit(seated()).publishedNozzleThroat).toBe(row.throat);
    const plain = seated({ manufacturer: 'Estes' });
    expect(withPublishedExit(plain)).toBe(plain);
  });

  it('holds every exit inside its casing', () => {
    for (const r of table.motors) {
      expect(r.exit).toBeGreaterThan(0);
      expect(r.exit * 1000).toBeLessThan(r.diameter);
    }
  });

  // Not always narrower: mmrocket-sim gives AeroTech's G69N a throat as wide as its exit, which the tail-off leaves
  // unfaded.
  it('holds every throat no wider than its exit', () => {
    for (const r of table.motors) {
      if (r.throat === undefined) continue;
      expect(r.throat).toBeGreaterThan(0);
      expect(r.throat).toBeLessThanOrEqual(r.exit);
    }
  });
});
