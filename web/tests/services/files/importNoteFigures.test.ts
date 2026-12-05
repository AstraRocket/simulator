// @vitest-environment jsdom
// cspell:ignore statt Durchmesser
import { describe, it, expect, vi, afterEach } from 'vitest';
import i18n from '../../../src/i18n';
import { importNoteText, keyedNote, type ImportNote } from '../../../src/services/files/importNote';
import { importRkt } from '../../../src/services/files/rktImport';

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

// The .ork side: a motor wider than its mount, so the motor-fit note names the motor's diameter.
const orkTree = {
  name: 'Fits',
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
              outerRadius: 0.0095,
              thickness: 0.0005,
            },
          ],
        },
      ],
    },
  ],
};
vi.mock('../../../src/services/files/designFile', () => ({
  parseDesignFile: () => ({
    tree: orkTree,
    motors: { mount1: { designation: 'J360SK', manufacturer: 'Cesaroni', delay: 0, diameter: 0.038, length: 0.3 } },
    notes: [],
    ignored: [],
  }),
}));
const motorMeters: { value: number } = { value: 0.025 };
vi.mock('../../../src/services/motors/motorSpec', () => ({
  catalogMotorSpec: () =>
    Promise.resolve({
      designation: 'J360',
      manufacturer: 'Cesaroni',
      diameter: motorMeters.value,
      length: 0.3,
      times: [0, 1, 3],
      thrusts: [0, 600, 0],
      masses: [1.2, 0.9, 0.5],
      cgX: 0.205,
      ejectionDelay: 0,
    }),
}));
vi.mock('../../../src/services/motors/motorDb', () => ({
  loadCatalog: () => Promise.resolve([]),
  matchCatalogMotor: () => ({ motor: { designation: 'J360', manufacturer: 'Cesaroni', diameter: 38, digests: [] } }),
}));

const { loadOrk } = await import('../../../src/services/files/loadOrk');

const t = i18n.t.bind(i18n) as unknown as Parameters<typeof importNoteText>[1];

/** The .ork motor-fit note for a motor `mm` across. */
async function orkNote(mm: number): Promise<string> {
  motorMeters.value = mm / 1000;
  const notes = (await loadOrk(new ArrayBuffer(0))).notes ?? [];
  const note = notes.find((n) => typeof n === 'object' && n.key === 'importNote.motorTooWide');
  expect(note).toBeDefined();
  return importNoteText(note!, t);
}

/** The .rkt parachute note for a hexagonal canopy `mm` across, the figure it reads as "instead of". */
function rktNote(mm: number): string {
  const rkt = `<?xml version="1.0" encoding="UTF-8"?>
<RockSimDocument>
  <FileVersion>4</FileVersion>
  <DesignInformation>
    <RocketDesign>
      <Name>Figures</Name>
      <StageCount>1</StageCount>
      <Stage3Parts>
        <BodyTube>
          <Name>Body</Name>
          <Len>500</Len>
          <OD>80</OD>
          <ID>78</ID>
          <AttachedParts>
            <Parachute>
              <Name>Chute</Name>
              <Dia>${String(mm)}</Dia>
            </Parachute>
          </AttachedParts>
        </BodyTube>
      </Stage3Parts>
    </RocketDesign>
  </DesignInformation>
</RockSimDocument>`;
  const note = importRkt(rkt).notes.find((n) => typeof n === 'object' && n.key === 'importNote.rktParachuteArea');
  expect(note).toBeDefined();
  return importNoteText(note!, t);
}

// The figure as the reader's locale writes it, from the platform, not the app.
const localeMm = (lng: string, mm: number) => `${new Intl.NumberFormat(lng).format(mm)} mm`;

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('a millimeter figure in an import note', () => {
  it('reads the same in an .ork note and an .rkt note', async () => {
    await i18n.changeLanguage('en');
    const figure = localeMm('en', 25);
    expect(figure).toBe('25 mm');
    expect(await orkNote(25)).toContain(`is ${figure} and`);
    expect(rktNote(25)).toContain(`instead of ${figure}.`);
  });

  it('uses the locale decimal separator in German, in both notes', async () => {
    await i18n.changeLanguage('de');
    const figure = localeMm('de', 25.4);
    expect(figure).toBe('25,4 mm');
    expect(await orkNote(25.4)).toContain(`hat ${figure} und`);
    expect(rktNote(25.4)).toContain(`statt ${figure} Durchmesser`);
  });

  it('renders a note stored by an older build, whose figures are text, as it was', () => {
    const stored: ImportNote = 'Chute: imported as a single round parachute, 361.6 mm across instead of 400.0 mm.';
    expect(importNoteText(stored, t)).toBe(stored);
    const keyed = keyedNote('importNote.rktParachuteArea', { part: 'Chute', diameter: '361.6', original: '400.0' });
    expect(importNoteText(keyed, t)).toBe(
      'Chute: imported as a single round parachute with the same drag area, 361.6 mm across instead of 400.0 mm.',
    );
  });
});
