import { describe, it, expect, vi, beforeEach } from 'vitest';
import { noteTexts } from '../../testing/importNotes';
import type { CatalogMotor } from '../../../src/services/motors/motorDb';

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

const ref = (designation: string, delay: number) => ({
  designation,
  manufacturer: 'AeroTech',
  delay,
  diameter: 0.038,
  length: 0.25,
});

// The same out-of-production motor in two mounts at two delays: one note, not two.
vi.mock('../../../src/services/files/designFile', () => ({
  parseDesignFile: () => ({
    name: 'Old motor',
    tree: {
      name: 'Old motor',
      components: [
        {
          type: 'stage',
          id: 's',
          children: [
            { type: 'bodytube', id: 'a', motorMount: true, outerRadius: 0.0195, name: 'A' },
            { type: 'bodytube', id: 'b', motorMount: true, outerRadius: 0.0195, name: 'B' },
          ],
        },
      ],
    },
    motors: { a: ref(state.name, 6), b: ref(state.name, 10) },
    notes: [],
    ignored: [],
  }),
}));

const row = (o: Partial<CatalogMotor>): CatalogMotor => ({
  designation: 'I65',
  manufacturer: 'AeroTech',
  class: 'I',
  diameter: 38,
  impulse: 400,
  burn: 6,
  mass: 400,
  type: 'reload',
  propInfo: 'White Lightning',
  delays: '6,10',
  ...o,
});
const old = row({ code: 'I65W', oop: true, length: 250 });
const current = row({ code: 'HP-I65W', length: 260 });
// What the next open finds: the catalog, and the row the file's name matched, with any doubt.
const state: { name: string; catalog: CatalogMotor[]; match: { motor: CatalogMotor; doubt?: string } } = {
  name: 'I65W',
  catalog: [old, current],
  match: { motor: old },
};

vi.mock('../../../src/services/motors/motorSpec', () => ({
  catalogMotorSpec: () =>
    Promise.resolve({ designation: 'I65W', times: [0, 1], thrusts: [0, 5], diameter: 0.038, length: 0.25 }),
  customMotorToSpec: vi.fn(),
}));
vi.mock('../../../src/services/motors/motorDb', () => ({
  loadCatalog: () => Promise.resolve(state.catalog),
  matchCatalogMotor: () => state.match,
}));

const { loadOrk } = await import('../../../src/services/files/loadOrk');

const versionNotes = async () =>
  noteTexts((await loadOrk(new ArrayBuffer(0))).notes).filter((n) => /out of production/.test(n));

describe('loadOrk with an out-of-production motor', () => {
  beforeEach(() => {
    state.name = 'I65W';
    state.catalog = [old, current];
    state.match = { motor: old };
  });

  it('names the current version and how it differs, once, and keeps the file motor', async () => {
    const loaded = await loadOrk(new ArrayBuffer(0));
    const notes = noteTexts(loaded.notes).filter((n) => /out of production/.test(n));
    expect(notes).toEqual([
      'Motor "I65W" is out of production. AeroTech sells a current version, HP-I65W, which differs in length. ' +
        "If that is the motor you fly, pick it on the motor card; the file's motor stays loaded.",
    ]);
    expect(loaded.configs[0]!.motors.a!.spec.designation).toBe('I65W');
  });

  it('says so when the current version matches the catalog figures', async () => {
    state.catalog = [old, row({ code: 'HP-I65W', length: 250 })];
    expect(await versionNotes()).toEqual([
      'Motor "I65W" is out of production. AeroTech sells a current version, HP-I65W, with the same length, mass, impulse ' +
        "and delays as far as the catalog says. If that is the motor you fly, pick it on the motor card; the file's motor stays loaded.",
    ]);
  });

  // A file naming only the common name ties the old row and the current one; the note names the row that loaded.
  it('names the catalog row that loaded, not the name the file gave', async () => {
    state.name = 'I65';
    state.match = { motor: old, doubt: 'several' };
    const notes = noteTexts((await loadOrk(new ArrayBuffer(0))).notes);
    expect(notes.some((n) => n.includes('AeroTech I65W'))).toBe(true);
    expect(notes.filter((n) => /out of production/.test(n))[0]).toMatch(/^Motor "I65W" is out of production/);
  });
});
