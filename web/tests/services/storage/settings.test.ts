import { nsKey } from '../../../src/services/storage/storageKeys';
// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadSettings,
  saveSettings,
  DEFAULT_SETTINGS,
  SIM_BOUNDS,
  PLAYBACK_SPEEDS,
  settingsFrom,
  orderedStabilityBands,
} from '../../../src/services/storage/settings';
import { CSV_SEPARATORS } from '../../../src/services/flight/flightColumns';
import {
  MATERIAL_SLOTS,
  defaultMaterialKey,
  parseDefaultMaterialKey,
} from '../../../src/services/design/materialSlots';
import { isMaterialFields } from '../../../src/services/materials/materialTypes';
import { importOrk } from '../../../src/services/files/orkFile';
import { walkNodes } from '../../../src/tree/treeWalk';

const KEY = nsKey('settings:v1');

beforeEach(() => localStorage.clear());

describe('loadSettings', () => {
  it('returns the defaults when nothing is stored', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('deep-merges partial simulation prefs over the defaults', () => {
    localStorage.setItem(KEY, JSON.stringify({ simulation: { timeStep: 0.1 } }));
    const s = loadSettings();
    expect(s.simulation.timeStep).toBe(0.1);
    expect(s.simulation.maxTime).toBe(DEFAULT_SETTINGS.simulation.maxTime);
    expect(s.simulation.confirmDelete).toBe(DEFAULT_SETTINGS.simulation.confirmDelete);
  });

  it('clamps the solver settings into the range the Settings fields accept', () => {
    localStorage.setItem(KEY, JSON.stringify({ simulation: { timeStep: 1e-9, maxTime: 0.5, maxAngleStep: 3 } }));
    const s = loadSettings().simulation;
    expect(s.timeStep).toBe(SIM_BOUNDS.timeStep.min);
    expect(s.maxTime).toBe(SIM_BOUNDS.maxTime.min);
    expect(s.maxAngleStep).toBe(SIM_BOUNDS.maxAngleStep.max);
  });

  it('keeps a max time past 2400 s, as desktop does', () => {
    localStorage.setItem(KEY, JSON.stringify({ simulation: { maxTime: 3600 } }));
    expect(loadSettings().simulation.maxTime).toBe(3600);
  });

  it("keeps a positive drogue low-speed warning and falls back to desktop's 3.048 m/s for any other", () => {
    const drogue = (v: unknown) => {
      localStorage.setItem(KEY, JSON.stringify({ simulation: { drogueLowSpeedWarn: v } }));
      return loadSettings().simulation.drogueLowSpeedWarn;
    };
    expect(DEFAULT_SETTINGS.simulation.drogueLowSpeedWarn).toBe(3.048);
    expect(drogue(5)).toBe(5);
    expect(drogue(0)).toBe(3.048);
    expect(drogue('fast')).toBe(3.048);
  });

  it('keeps a known stepper and falls back for any other', () => {
    const stepper = (v: unknown) => {
      localStorage.setItem(KEY, JSON.stringify({ simulation: { stepper: v } }));
      return loadSettings().simulation.stepper;
    };
    expect(stepper('rk6')).toBe('rk6');
    expect(stepper('RK6')).toBe('rk6');
    expect(stepper('rk4')).toBe('rk4');
    expect(stepper('euler')).toBe('rk6');
    expect(stepper(6)).toBe('rk6');
  });

  it('falls back for a seed or a flag of the wrong type, and keeps a usable one', () => {
    const sim = (simulation: unknown) => {
      localStorage.setItem(KEY, JSON.stringify({ simulation }));
      return loadSettings().simulation;
    };
    const bad = sim({ randomSeed: 'abc', confirmDelete: 'no', confirmDuplicate: 0, autoRunOutdated: 1 });
    expect(bad.randomSeed).toBeNull();
    expect(bad.confirmDelete).toBe(DEFAULT_SETTINGS.simulation.confirmDelete);
    expect(bad.confirmDuplicate).toBe(DEFAULT_SETTINGS.simulation.confirmDuplicate);
    expect(bad.autoRunOutdated).toBe(DEFAULT_SETTINGS.simulation.autoRunOutdated);
    expect(sim({ randomSeed: 1.7 }).randomSeed).toBe(1);
    expect(sim({ randomSeed: 2 ** 40 }).randomSeed).toBe(2 ** 31 - 1);
    const good = sim({ randomSeed: 42, confirmDelete: false, confirmDuplicate: false, autoRunOutdated: true });
    expect(good).toMatchObject({
      randomSeed: 42,
      confirmDelete: false,
      confirmDuplicate: false,
      autoRunOutdated: true,
    });
  });

  it('deep-merges partial phase colors', () => {
    localStorage.setItem(KEY, JSON.stringify({ phaseColors: { boost: '#000000' } }));
    const s = loadSettings();
    expect(s.phaseColors.boost).toBe('#000000');
    expect(s.phaseColors.coast).toBe(DEFAULT_SETTINGS.phaseColors.coast);
  });

  it('keeps a stored voice, and falls back for anything malformed', () => {
    localStorage.setItem(KEY, JSON.stringify({ flightVoice: { on: true, name: 'Hazel', rate: 1.5 } }));
    expect(loadSettings().flightVoice).toEqual({ on: true, name: 'Hazel', rate: 1.5 });
    for (const flightVoice of [true, null, 'loud', { on: 'yes', name: 7, rate: 3 }]) {
      localStorage.setItem(KEY, JSON.stringify({ flightVoice }));
      expect(loadSettings().flightVoice, JSON.stringify(flightVoice)).toEqual(DEFAULT_SETTINGS.flightVoice);
    }
  });

  it('guards replaySpeed against a non-number', () => {
    localStorage.setItem(KEY, JSON.stringify({ replaySpeed: 'fast' }));
    expect(loadSettings().replaySpeed).toBe(DEFAULT_SETTINGS.replaySpeed);
  });

  it('guards replaySpeed against the non-numbers that ARE numbers', () => {
    for (const raw of ['{"replaySpeed":null}', '{"replaySpeed":0}', '{"replaySpeed":-2}']) {
      localStorage.setItem(KEY, raw);
      expect(loadSettings().replaySpeed, raw).toBe(DEFAULT_SETTINGS.replaySpeed);
    }
    // Infinity stringifies as null, so the largest finite number stands in for it.
    localStorage.setItem(KEY, JSON.stringify({ replaySpeed: Number.MAX_VALUE }));
    expect(loadSettings().replaySpeed).toBe(16);
  });

  it('snaps replaySpeed to a speed the pickers offer', () => {
    localStorage.setItem(KEY, JSON.stringify({ replaySpeed: 1000 }));
    expect(loadSettings().replaySpeed).toBe(16);
    localStorage.setItem(KEY, JSON.stringify({ replaySpeed: 0.0001 }));
    expect(loadSettings().replaySpeed).toBe(0.1);
    localStorage.setItem(KEY, JSON.stringify({ replaySpeed: 3 }));
    expect(loadSettings().replaySpeed).toBe(4); // nearer 4 than 2 as a ratio
    localStorage.setItem(KEY, JSON.stringify({ replaySpeed: 2 }));
    expect(loadSettings().replaySpeed).toBe(2);
    for (const v of [0.3, 0.7, 1.2, 9]) {
      localStorage.setItem(KEY, JSON.stringify({ replaySpeed: v }));
      expect(PLAYBACK_SPEEDS, String(v)).toContain(loadSettings().replaySpeed);
    }
  });

  it('drops a partColors value that is not a hex string', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        partColors: {
          fins: '#123456',
          nose: 'red; background: url(http://evil/x)',
          body: { toString: 'nope' },
          tubes: ['#fff'],
          rings: 42,
          lugs: null,
          chutes: '#abc',
        },
      }),
    );
    const c = loadSettings().partColors as Record<string, unknown>;
    expect(c.fins).toBe('#123456');
    expect(c.chutes).toBe('#abc');
    for (const k of ['nose', 'body', 'tubes', 'rings', 'lugs']) expect(c[k]).toBeUndefined();
  });

  it('falls back to defaults on corrupt JSON', () => {
    localStorage.setItem(KEY, '{not valid');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('defaults wipAcknowledged to false and round-trips a stored true', () => {
    expect(loadSettings().wipAcknowledged).toBe(false);
    localStorage.setItem(KEY, JSON.stringify({ wipAcknowledged: true }));
    expect(loadSettings().wipAcknowledged).toBe(true);
  });

  it('keeps a report unit choice, and falls back rather than trusting an unknown one', () => {
    expect(loadSettings().report.units).toBe('current');
    localStorage.setItem(KEY, JSON.stringify({ report: { units: 'imperial' } }));
    expect(loadSettings().report.units).toBe('imperial');
    localStorage.setItem(KEY, JSON.stringify({ report: { units: 'furlongs' } }));
    expect(loadSettings().report.units).toBe('current');
  });

  it('defaults the CG/CP markers on and the info card off, and round-trips the opposite of each', () => {
    expect(loadSettings().showMarkers).toBe(true);
    expect(loadSettings().showInfoCard).toBe(false);
    localStorage.setItem(KEY, JSON.stringify({ showMarkers: false, showInfoCard: true }));
    expect(loadSettings().showMarkers).toBe(false);
    expect(loadSettings().showInfoCard).toBe(true);
  });

  it('clamps a stored tree-pane width into the usable range', () => {
    expect(loadSettings().treePaneWidth).toBe(360);
    localStorage.setItem(KEY, JSON.stringify({ treePaneWidth: 500 }));
    expect(loadSettings().treePaneWidth).toBe(500);
    localStorage.setItem(KEY, JSON.stringify({ treePaneWidth: 0 }));
    expect(loadSettings().treePaneWidth).toBe(300);
    localStorage.setItem(KEY, JSON.stringify({ treePaneWidth: 90_000 }));
    expect(loadSettings().treePaneWidth).toBe(640);
    localStorage.setItem(KEY, JSON.stringify({ treePaneWidth: 'wide' }));
    expect(loadSettings().treePaneWidth).toBe(360);
    localStorage.setItem(KEY, JSON.stringify({ treePaneWidth: Number.NaN }));
    expect(loadSettings().treePaneWidth).toBe(360);
  });

  it('clamps a stored side-pane width, and shares one value across the three columns', () => {
    expect(loadSettings().sidePaneWidth).toBe(380);
    localStorage.setItem(KEY, JSON.stringify({ sidePaneWidth: 420 }));
    expect(loadSettings().sidePaneWidth).toBe(420);
    localStorage.setItem(KEY, JSON.stringify({ sidePaneWidth: 10 }));
    expect(loadSettings().sidePaneWidth).toBe(300);
    localStorage.setItem(KEY, JSON.stringify({ sidePaneWidth: 5000 }));
    expect(loadSettings().sidePaneWidth).toBe(640);
    localStorage.setItem(KEY, JSON.stringify({ sidePaneWidth: null }));
    expect(loadSettings().sidePaneWidth).toBe(380);
  });

  it('defaults maximizeCenter to off and round-trips a stored true', () => {
    expect(loadSettings().maximizeCenter).toBe(false);
    localStorage.setItem(KEY, JSON.stringify({ maximizeCenter: true }));
    expect(loadSettings().maximizeCenter).toBe(true);
    localStorage.setItem(KEY, JSON.stringify({ maximizeCenter: 'yes' }));
    expect(loadSettings().maximizeCenter).toBe(false);
  });

  it('defaults the import notes to expanded and round-trips a stored false', () => {
    expect(loadSettings().showImportNotes).toBe(true);
    localStorage.setItem(KEY, JSON.stringify({ showImportNotes: false }));
    expect(loadSettings().showImportNotes).toBe(false);
    localStorage.setItem(KEY, JSON.stringify({ showImportNotes: 'no' }));
    expect(loadSettings().showImportNotes).toBe(true);
  });

  it('defaults the theme to dark, keeps a stored choice and drops an unknown one', () => {
    expect(loadSettings().theme).toBe('dark');
    for (const theme of ['light', 'system', 'daylight'] as const) {
      localStorage.setItem(KEY, JSON.stringify({ theme }));
      expect(loadSettings().theme).toBe(theme);
    }
    localStorage.setItem(KEY, JSON.stringify({ theme: 'solarized' }));
    expect(loadSettings().theme).toBe('dark');
    localStorage.setItem(KEY, JSON.stringify({ themeBeforeDaylight: 'daylight' }));
    expect(loadSettings().themeBeforeDaylight).toBe('dark');
    localStorage.setItem(KEY, JSON.stringify({ themeBeforeDaylight: 'system' }));
    expect(loadSettings().themeBeforeDaylight).toBe('system');
  });
});

describe('saveSettings', () => {
  it('round-trips through localStorage', () => {
    const custom = { ...DEFAULT_SETTINGS, replaySpeed: 2, partColors: { fins: '#123456' } };
    saveSettings(custom);
    const s = loadSettings();
    expect(s.replaySpeed).toBe(2);
    expect(s.partColors.fins).toBe('#123456');
  });
});

describe('launchDefaults is validated per field', () => {
  const load = (launchDefaults: unknown) => {
    localStorage.setItem(KEY, JSON.stringify({ launchDefaults }));
    return loadSettings().launchDefaults;
  };

  it('falls back for a required number that is a string, null or NaN', () => {
    expect(load({ launchRodLengthM: null }).launchRodLengthM).toBe(DEFAULT_SETTINGS.launchDefaults.launchRodLengthM);
    expect(load({ windAverage: '5' }).windAverage).toBe(DEFAULT_SETTINGS.launchDefaults.windAverage);
    expect(load({ latitudeDeg: {} }).latitudeDeg).toBe(DEFAULT_SETTINGS.launchDefaults.latitudeDeg);
  });

  it('keeps a legitimate value, including zero', () => {
    expect(load({ launchRodAngleDeg: 0 }).launchRodAngleDeg).toBe(0);
    expect(load({ windAverage: 7.5 }).windAverage).toBe(7.5);
  });

  it('leaves an absent optional field absent rather than inventing one', () => {
    expect(load({}).longitudeDeg).toBe(DEFAULT_SETTINGS.launchDefaults.longitudeDeg);
    expect(load({ longitudeDeg: 12 }).longitudeDeg).toBe(12);
    expect(load({ longitudeDeg: 'east' }).longitudeDeg).toBe(DEFAULT_SETTINGS.launchDefaults.longitudeDeg);
  });

  it('keeps null temperature and pressure, which MEAN the ISA standard atmosphere', () => {
    // Here null is an answer, not a missing value.
    expect(load({ temperatureC: null, pressureHPa: null }).temperatureC).toBeNull();
    expect(load({ temperatureC: null, pressureHPa: null }).pressureHPa).toBeNull();
    expect(load({ temperatureC: 'warm' }).temperatureC).toBe(DEFAULT_SETTINGS.launchDefaults.temperatureC);
  });

  it('rejects a geodetic model and a wind profile of the wrong shape', () => {
    expect(load({ geodetic: 'toroidal' }).geodetic).toBe(DEFAULT_SETTINGS.launchDefaults.geodetic);
    expect(load({ geodetic: 'wgs84' }).geodetic).toBe('wgs84');
    expect(load({ windLevels: 'lots' }).windLevels).toBe(DEFAULT_SETTINGS.launchDefaults.windLevels);
  });

  it('drops a gravity, humidity or wind reference the bridge cannot read', () => {
    const bad = load({
      gravityModel: 'lunar',
      constantGravity: 0,
      relativeHumidity: '50',
      windAltitudeReference: 'sea',
    });
    for (const key of ['gravityModel', 'constantGravity', 'relativeHumidity', 'windAltitudeReference'])
      expect(bad, key).not.toHaveProperty(key);
    expect(load({ relativeHumidity: 1.5 })).not.toHaveProperty('relativeHumidity');
    expect(load({ constantGravity: -9.8 })).not.toHaveProperty('constantGravity');
  });

  it('keeps a usable gravity, humidity and wind reference', () => {
    const good = load({
      gravityModel: 'constant',
      constantGravity: 9.7,
      relativeHumidity: 0.5,
      windAltitudeReference: 'agl',
    });
    expect(good).toMatchObject({
      gravityModel: 'constant',
      constantGravity: 9.7,
      relativeHumidity: 0.5,
      windAltitudeReference: 'agl',
    });
    expect(load({ relativeHumidity: null }).relativeHumidity).toBeNull();
  });

  it('keeps a profile held under the Average model, held to the same rule as a flown one', () => {
    const kept = [
      { altitudeM: 0, speed: 3, directionDeg: 90, stddev: 0.3 },
      { altitudeM: 500, speed: 6, directionDeg: 120, stddev: 1.2 },
    ];
    expect(load({ keptWindLevels: kept }).keptWindLevels).toEqual(kept);
    expect(load({ keptWindLevels: [...kept, { ...kept[0], speed: 9 }] }).keptWindLevels).toEqual(kept);
    expect(load({ keptWindLevels: 'lots' })).not.toHaveProperty('keptWindLevels');
    expect(load({ keptWindLevels: [] })).not.toHaveProperty('keptWindLevels');
  });
});

describe('loadSettings validates what reaches styles, jsPDF and the CSV writer', () => {
  it('returns a COPY of the defaults, so a caller patching it cannot rewrite them', () => {
    const a = loadSettings();
    expect(a).not.toBe(DEFAULT_SETTINGS);
    expect(a.simulation).not.toBe(DEFAULT_SETTINGS.simulation);
    a.simulation.timeStep = 99;
    expect(loadSettings().simulation.timeStep).toBe(DEFAULT_SETTINGS.simulation.timeStep);
    localStorage.setItem(KEY, '{not json');
    const b = loadSettings();
    expect(b).toEqual(DEFAULT_SETTINGS);
    expect(b).not.toBe(DEFAULT_SETTINGS);
  });

  it('keeps only colors the color reader can read', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        partColors: { fins: '#12345', nose: '#1234567', body: '123456', tubes: '#1234', rings: '#AbCdEf' },
        phaseColors: { boost: '#12345', coast: '#1234567' },
      }),
    );
    const s = loadSettings();
    const c = s.partColors as Record<string, unknown>;
    for (const k of ['fins', 'nose', 'body', 'tubes']) expect(c[k], k).toBeUndefined();
    expect(c.rings).toBe('#AbCdEf');
    expect(s.phaseColors.boost).toBe(DEFAULT_SETTINGS.phaseColors.boost);
    expect(s.phaseColors.coast).toBe(DEFAULT_SETTINGS.phaseColors.coast);
  });

  it('applies the hex filter to phaseColors', () => {
    localStorage.setItem(KEY, JSON.stringify({ phaseColors: { boost: 'url(evil)', coast: '#abc', descent: 7 } }));
    const s = loadSettings();
    expect(s.phaseColors.boost).toBe(DEFAULT_SETTINGS.phaseColors.boost);
    expect(s.phaseColors.coast).toBe('#abc');
    expect(s.phaseColors.descent).toBe(DEFAULT_SETTINGS.phaseColors.descent);
  });

  it('falls back on an unknown paper size or orientation', () => {
    localStorage.setItem(KEY, JSON.stringify({ report: { paper: 'legal', orientation: 'sideways' } }));
    expect(loadSettings().report.paper).toBe('letter');
    expect(loadSettings().report.orientation).toBe('portrait');
    localStorage.setItem(KEY, JSON.stringify({ report: { paper: 'a4', orientation: 'landscape' } }));
    expect(loadSettings().report.paper).toBe('a4');
    expect(loadSettings().report.orientation).toBe('landscape');
  });

  it('forces the flight CSV flags to booleans', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        flightCsv: { exponential: 'false', simDescription: 1, fieldDescriptions: null, flightEvents: false },
      }),
    );
    const c = loadSettings().flightCsv;
    expect(c.exponential).toBe(DEFAULT_SETTINGS.flightCsv.exponential);
    expect(c.simDescription).toBe(DEFAULT_SETTINGS.flightCsv.simDescription);
    expect(c.fieldDescriptions).toBe(DEFAULT_SETTINGS.flightCsv.fieldDescriptions);
    expect(c.flightEvents).toBe(false);
  });

  it('reads a stored backslash-t separator as the tab character', () => {
    localStorage.setItem(KEY, JSON.stringify({ flightCsv: { separator: '\\t' } }));
    expect(loadSettings().flightCsv.separator).toBe('\t');
    localStorage.setItem(KEY, JSON.stringify({ flightCsv: { separator: ';' } }));
    expect(loadSettings().flightCsv.separator).toBe(';');
  });

  it('keeps only the flight CSV separators the dialog offers', () => {
    for (const sep of CSV_SEPARATORS)
      expect(settingsFrom({ flightCsv: { separator: sep } }).flightCsv.separator).toBe(sep);
    for (const sep of [',=HYPERLINK("http://evil/"),', '|', ',,', 7]) {
      expect(settingsFrom({ flightCsv: { separator: sep } }).flightCsv.separator, String(sep)).toBe(',');
    }
  });

  it('keeps a single comment character that cannot start a formula, else #', () => {
    for (const c of ['%', '/', ';', '!'])
      expect(settingsFrom({ flightCsv: { commentChar: c } }).flightCsv.commentChar).toBe(c);
    for (const c of ['=', '+', '-', '@', '\t', '\r', '//', '=HYPERLINK("http://evil/")', '', 3]) {
      expect(settingsFrom({ flightCsv: { commentChar: c } }).flightCsv.commentChar, JSON.stringify(c)).toBe('#');
    }
  });

  it('falls back for an unusable railExitVelocityMin like the other simulation thresholds', () => {
    for (const raw of ['"fast"', '0', '-3', 'null']) {
      localStorage.setItem(KEY, `{"simulation":{"railExitVelocityMin":${raw}}}`);
      expect(loadSettings().simulation.railExitVelocityMin, raw).toBe(DEFAULT_SETTINGS.simulation.railExitVelocityMin);
    }
    localStorage.setItem(KEY, '{"simulation":{"railExitVelocityMin":12}}');
    expect(loadSettings().simulation.railExitVelocityMin).toBe(12);
  });
});

describe('the landing, thrust to weight and stability limits', () => {
  const sim = (o: object) => settingsFrom({ simulation: o }).simulation;
  const D = DEFAULT_SETTINGS.simulation;

  it('start at 20 ft/s, 5 and the 0.8, 1 and 6 caliber bands', () => {
    expect(D.landingSpeedMax).toBeCloseTo(20 * 0.3048, 12);
    expect(D.railExitTwrMin).toBe(5);
    expect([D.stabilityMarginalMin, D.stabilityStableMin, D.stabilityOverStableMax]).toEqual([0.8, 1, 6]);
  });

  it('keep a positive number and fall back for anything else', () => {
    expect(sim({ landingSpeedMax: 7.5, railExitTwrMin: 3 })).toMatchObject({ landingSpeedMax: 7.5, railExitTwrMin: 3 });
    for (const bad of ['fast', 0, -1, null]) {
      expect(sim({ landingSpeedMax: bad }).landingSpeedMax).toBe(D.landingSpeedMax);
      expect(sim({ railExitTwrMin: bad }).railExitTwrMin).toBe(D.railExitTwrMin);
      expect(sim({ stabilityStableMin: bad }).stabilityStableMin).toBe(D.stabilityStableMin);
    }
  });

  it('keep stored bands that are in order, and take the defaults for bands that are not', () => {
    const own = { stabilityMarginalMin: 1.2, stabilityStableMin: 1.5, stabilityOverStableMax: 3 };
    expect(sim(own)).toMatchObject(own);
    expect(sim({ stabilityMarginalMin: 2, stabilityStableMin: 1.5 })).toMatchObject({
      stabilityMarginalMin: D.stabilityMarginalMin,
      stabilityStableMin: D.stabilityStableMin,
      stabilityOverStableMax: D.stabilityOverStableMax,
    });
  });

  it('move a neighboring edge with an edit that crosses it', () => {
    const bands = { stabilityMarginalMin: 0.8, stabilityStableMin: 1, stabilityOverStableMax: 6 };
    expect(orderedStabilityBands({ ...bands, stabilityStableMin: 7 }, 'stabilityStableMin')).toEqual({
      stabilityMarginalMin: 0.8,
      stabilityStableMin: 7,
      stabilityOverStableMax: 7,
    });
    expect(orderedStabilityBands({ ...bands, stabilityStableMin: 0.5 }, 'stabilityStableMin')).toEqual({
      stabilityMarginalMin: 0.5,
      stabilityStableMin: 0.5,
      stabilityOverStableMax: 6,
    });
    expect(orderedStabilityBands({ ...bands, stabilityOverStableMax: 0.6 }, 'stabilityOverStableMax')).toEqual({
      stabilityMarginalMin: 0.6,
      stabilityStableMin: 0.6,
      stabilityOverStableMax: 0.6,
    });
    expect(orderedStabilityBands({ ...bands, stabilityMarginalMin: 2 }, 'stabilityMarginalMin')).toEqual({
      stabilityMarginalMin: 2,
      stabilityStableMin: 2,
      stabilityOverStableMax: 6,
    });
  });
});

describe('default materials across a reload', () => {
  it('keeps one for every material slot', () => {
    const stored = Object.fromEntries(
      MATERIAL_SLOTS.map((s) => [defaultMaterialKey(s.part, s.material), { name: 'Custom', density: 500 }]),
    );
    localStorage.setItem(KEY, JSON.stringify({ defaultMaterials: stored }));
    expect(Object.keys(loadSettings().defaultMaterials).sort()).toEqual(Object.keys(stored).sort());
  });

  it('keeps a positive shear modulus and drops a bad one', () => {
    const ply = { name: 'Plywood (birch)', density: 630 };
    localStorage.setItem(
      KEY,
      JSON.stringify({
        defaultMaterials: {
          'bodytube:bulk': { ...ply, shearModulus: 0.6e9 },
          'nosecone:bulk': { ...ply, shearModulus: 'stiff' },
        },
      }),
    );
    const d = loadSettings().defaultMaterials;
    expect(d['bodytube:bulk']).toEqual({ ...ply, shearModulus: 0.6e9 });
    expect(d['nosecone:bulk']).toEqual(ply);
  });

  it('reads a shear modulus of 0 or below as the material check and the .ork reader do', () => {
    const ply = { name: 'Plywood (birch)', density: 630 };
    const orkRead = (v: number) => {
      const xml =
        `<?xml version="1.0"?><openrocket version="1.8"><rocket><name>T</name><subcomponents><stage><name>S</name>` +
        `<subcomponents><bodytube><name>Body</name><length>0.3</length><radius>0.012</radius>` +
        `<thickness>0.001</thickness><material type="bulk" density="630" shearModulus="${v}">Plywood (birch)</material>` +
        `</bodytube></subcomponents></stage></subcomponents></rocket></openrocket>`;
      const body = [...walkNodes(importOrk(xml).tree.components)].find((n) => n.type === 'bodytube')!;
      return body['shearModulus'];
    };
    for (const v of [0, -1]) {
      localStorage.setItem(KEY, JSON.stringify({ defaultMaterials: { 'bodytube:bulk': { ...ply, shearModulus: v } } }));
      const stored = loadSettings().defaultMaterials['bodytube:bulk']!.shearModulus;
      const usable = isMaterialFields({ ...ply, type: 'bulk', shearModulus: v });
      expect(stored).toBe(orkRead(v));
      expect(stored !== undefined).toBe(usable);
    }
  });

  it('reads a key back into its part and material type, and refuses anything else', () => {
    expect(parseDefaultMaterialKey('parachute:surface')).toEqual({ part: 'parachute', material: 'surface' });
    expect(parseDefaultMaterialKey('parachute:plastic')).toBeNull();
    expect(parseDefaultMaterialKey('surface')).toBeNull();
  });
});

describe('the compared figures turned off', () => {
  it('are kept, without what is not an id', () => {
    expect(settingsFrom({ hiddenFigures: ['apogee', 3] }).hiddenFigures).toEqual(['apogee']);
    expect(settingsFrom({ hiddenFigures: 'apogee' }).hiddenFigures).toEqual([]);
  });
});
