import { describe, it, expect, vi, beforeEach } from 'vitest';
import { noteTexts } from '../../testing/importNotes';

const design = {
  setMotorById: vi.fn(),
  setMotorIgnitionById: vi.fn(),
  staticInfo: vi.fn(() => ({ mass: 1, cgX: 0.5 })),
};

vi.mock('../../../src/engine/backends/openrocket/openRocketEngine', () => ({
  engineActive: () => true,
  OpenRocketDesign: { buildTree: () => design },
  resetEngine: () => {},
}));

const tree = {
  name: 'Nozzle',
  components: [
    {
      type: 'stage',
      id: 's1',
      children: [
        {
          type: 'bodytube',
          id: 'body',
          length: 0.5,
          outerRadius: 0.04,
          thickness: 0.001,
          children: [
            {
              type: 'innertube',
              id: 'mount1',
              name: 'Motor tube',
              motorMount: true,
              length: 0.3,
              outerRadius: 0.0195,
              thickness: 0.0005,
            },
          ],
        },
      ],
    },
  ],
};

const fileExit: { value: number | undefined } = { value: undefined };

vi.mock('../../../src/services/files/designFile', () => ({
  parseDesignFile: () => ({
    tree,
    motors: {
      mount1: {
        designation: 'J360SK',
        manufacturer: 'Cesaroni',
        delay: 0,
        diameter: 0.038,
        length: 0.3,
        ...(fileExit.value !== undefined ? { nozzleExitDiameter: fileExit.value } : {}),
      },
    },
    notes: [],
    ignored: [],
  }),
}));

const catalogMotorSpec = vi.fn();
vi.mock('../../../src/services/motors/motorSpec', () => ({
  catalogMotorSpec: (...a: unknown[]) => catalogMotorSpec(...a),
}));

const row = { designation: 'J360', manufacturer: 'Cesaroni', diameter: 38, digests: [{ digest: 'cat-j360' }] };

vi.mock('../../../src/services/motors/motorDb', () => ({
  loadCatalog: () => Promise.resolve([]),
  matchCatalogMotor: () => ({ motor: row }),
}));

const { loadOrk } = await import('../../../src/services/files/loadOrk');

const spec = {
  designation: 'J360',
  manufacturer: 'Cesaroni',
  diameter: 0.038,
  length: 0.3,
  times: [0, 1, 3],
  thrusts: [0, 600, 0],
  masses: [1.2, 0.9, 0.5],
  cgX: 0.205,
  ejectionDelay: 0,
};

// Desktop keeps the exit on the motor's configuration and refuses one wider than the motor.
describe("a motor's own nozzle exit from the file", () => {
  beforeEach(() => {
    catalogMotorSpec.mockReset();
    catalogMotorSpec.mockResolvedValue(spec);
    design.setMotorById.mockReset();
    fileExit.value = undefined;
  });

  it('seats the motor with its exit and flies it', async () => {
    fileExit.value = 0.02;
    const loaded = await loadOrk(new ArrayBuffer(0));
    expect(loaded.configs[0]!.motors['mount1']!.spec.nozzleExitDiameter).toBe(0.02);
    expect(design.setMotorById).toHaveBeenCalledWith('mount1', expect.objectContaining({ nozzleExitDiameter: 0.02 }));
  });

  it('leaves the shared catalog spec alone', async () => {
    fileExit.value = 0.02;
    await loadOrk(new ArrayBuffer(0));
    expect(spec).not.toHaveProperty('nozzleExitDiameter');
  });

  it('takes an exit as wide as the motor', async () => {
    fileExit.value = 0.038;
    const loaded = await loadOrk(new ArrayBuffer(0));
    expect(loaded.configs[0]!.motors['mount1']!.spec.nozzleExitDiameter).toBe(0.038);
    expect(noteTexts(loaded.notes).join(' ')).not.toMatch(/nozzle/i);
  });

  it('drops an exit wider than the motor and says so with both sizes', async () => {
    fileExit.value = 0.05;
    const loaded = await loadOrk(new ArrayBuffer(0));
    expect(loaded.configs[0]!.motors['mount1']!.spec.nozzleExitDiameter).toBeUndefined();
    const notes = noteTexts(loaded.notes).filter((n) => /nozzle/i.test(n));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/50 mm/);
    expect(notes[0]).toMatch(/38 mm/);
    expect(notes[0]).toMatch(/J360/);
  });

  it('says nothing about a motor without one', async () => {
    const loaded = await loadOrk(new ArrayBuffer(0));
    expect(loaded.configs[0]!.motors['mount1']!.spec.nozzleExitDiameter).toBeUndefined();
    expect(noteTexts(loaded.notes).join(' ')).not.toMatch(/nozzle/i);
  });
});
