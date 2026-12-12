// @vitest-environment jsdom
// cspell:ignore randomseed recoveryspeedwarning Lowspeedwarning recoverydroguemainhighspeedwarning recoverydroguemainlowspeedwarning draglookup stabilitylookup stabilitylookupcsv Allumage -- OpenRocket .ork element names, and a French extension name
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { unzipSync } from 'fflate';
import { exportOrk, importOrk } from '../../../src/services/files/orkFile';
import { wireLoadedOrk } from '../../../src/services/files/wireLoadedOrk';
import { defaultRocketTree } from '../../../src/services/design/defaultRocket';
import { isOutdated, simStatus, type SimPrefs } from '../../../src/services/flight/simulations';
import { aeroTablesOf } from '../../../src/services/flight/aeroTables';
import type { FlightSummary } from '../../../src/engine/types';
import type { LaunchConditions } from '../../../src/services/design/orkTree';
import type { LoadedOrk } from '../../../src/services/files/loadOrk';
import type { OrkExportSimulation } from '../../../src/services/files/orkTypes';
import { noteTexts } from '../../testing/importNotes';
import i18n from '../../../src/i18n';
import { importNoteText } from '../../../src/services/files/importNote';
import en from '../../../src/i18n/locales/en.json';
import fr from '../../../src/i18n/locales/fr.json';

const tree = defaultRocketTree();
const configs = [
  { id: 'cfg-c6', name: 'C6', motors: {} },
  { id: 'cfg-d12', name: 'D12', motors: {} },
];
const launch = { launchRodLengthM: 1, launchRodAngleDeg: 0, windAverage: 2, launchAltitudeM: 1400 } as LaunchConditions;
const summary: FlightSummary = {
  maxAltitude: 333.5,
  maxVelocity: 114,
  maxAcceleration: 229,
  maxMachNumber: 0.34,
  timeToApogee: 6.9,
  flightTime: 101.2,
  groundHitVelocity: 3.5,
  launchRodVelocity: 18.1,
  deploymentVelocity: 0.4,
  optimumDelay: null,
};

const write = (simulations: OrkExportSimulation[]) =>
  exportOrk({ name: 'Sims', tree, configs, activeConfigId: 'cfg-c6', launch, simulations });

describe('writing every simulation', () => {
  const xml = write([
    { name: 'Calm day', configId: 'cfg-c6', launch, summary, status: 'uptodate' },
    { name: 'Old run', configId: 'cfg-d12', launch: { ...launch, windAverage: 6 }, summary, status: 'outdated' },
    { name: 'Not flown', configId: 'cfg-d12', launch, status: 'notsimulated' },
  ]);

  it('writes one <simulation> each, in order, with its own configuration', () => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const sims = [...doc.querySelectorAll('simulations > simulation')];
    expect(sims.map((s) => s.querySelector('name')!.textContent)).toEqual(['Calm day', 'Old run', 'Not flown']);
    expect(sims.map((s) => s.querySelector('conditions > configid')!.textContent)).toEqual([
      'cfg-c6',
      'cfg-d12',
      'cfg-d12',
    ]);
    expect(sims.map((s) => s.getAttribute('status'))).toEqual(['uptodate', 'outdated', 'notsimulated']);
  });

  it('writes the summary as the desktop does, leaving out a figure it does not have', () => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const [first, , last] = [...doc.querySelectorAll('simulations > simulation')];
    const fd = first!.querySelector(':scope > flightdata')!;
    expect(fd.getAttribute('maxaltitude')).toBe('333.5');
    expect(fd.getAttribute('launchrodvelocity')).toBe('18.1');
    expect(fd.hasAttribute('optimumdelay')).toBe(false);
    expect(last!.querySelector(':scope > flightdata')).toBeNull();
  });

  it('points a simulation at the default configuration when its own is not in the file', () => {
    const doc = new DOMParser().parseFromString(
      write([{ name: 'Orphan', configId: 'gone', launch, status: 'notsimulated' }]),
      'application/xml',
    );
    expect(doc.querySelector('simulation > conditions > configid')!.textContent).toBe('cfg-c6');
  });
});

describe('reading them back', () => {
  it('keeps each name, configuration, launch and summary', () => {
    const res = importOrk(
      write([
        { name: 'Calm day', configId: 'cfg-c6', launch, summary, status: 'uptodate' },
        { name: 'Windy', configId: 'cfg-d12', launch: { ...launch, windAverage: 6 }, summary, status: 'outdated' },
        { name: 'Not flown', configId: 'cfg-d12', launch, status: 'notsimulated' },
      ]),
    );
    const sims = res.simulations!;
    expect(sims.map((s) => [s.name, s.configId, s.outdated])).toEqual([
      ['Calm day', 'cfg-c6', false],
      ['Windy', 'cfg-d12', true],
      ['Not flown', 'cfg-d12', false],
    ]);
    expect(sims[1]!.launch?.windAverage).toBe(6);
    expect(sims[0]!.summary).toEqual(summary);
    expect(sims[2]!.summary).toBeUndefined();
  });

  it('reads an empty summary attribute as missing, not as zero', () => {
    const xml = write([{ name: 'Calm day', configId: 'cfg-c6', launch, summary, status: 'uptodate' }]).replace(
      'maxaltitude="333.5"',
      'maxaltitude=""',
    );
    expect(xml).toContain('maxaltitude=""');
    expect(importOrk(xml).simulations![0]!.summary!.maxAltitude).toBeNaN();
  });
});

describe('opening a file with simulations', () => {
  const prefs = { timeStep: 0.05 } as SimPrefs;
  const fileSims = importOrk(
    write([
      { name: 'Calm day', configId: 'cfg-c6', launch, summary, status: 'uptodate' },
      { name: 'Windy', configId: 'cfg-d12', launch, summary, status: 'outdated' },
    ]),
  ).simulations;
  const loaded = {
    name: 'Sims',
    notes: [],
    tree,
    motors: {},
    configs: configs.map((c) => ({ ...c, motors: {} })),
    chosenConfigId: 'cfg-d12',
    simulations: fileSims,
  } as unknown as LoadedOrk;

  it('makes one simulation per file simulation, opening on the default configuration', () => {
    const w = wireLoadedOrk(loaded, launch, prefs);
    expect(w.sims.map((s) => [s.name, s.configId])).toEqual([
      ['Calm day', 'cfg-c6'],
      ['Windy', 'cfg-d12'],
    ]);
    expect(w.activeId).toBe(w.sims[1]!.id);
  });

  it('shows a current summary as from the file, and ages it like a result', () => {
    const w = wireLoadedOrk(loaded, launch, prefs);
    const [calm, windy] = w.sims;
    const cfg = (id: string) => w.configs.find((c) => c.id === id)!;
    const status = (s: typeof calm) => simStatus(s!, {}, w.tree, isOutdated(s!, w.tree, cfg(s!.configId), prefs));
    expect(calm!.fileSummary?.summary.maxAltitude).toBe(333.5);
    expect(status(calm)).toBe('fromFile');
    expect(status(windy)).toBe('outdated');
    expect(status({ ...calm!, launch: { ...calm!.launch, windAverage: 9 } })).toBe('outdated');
  });

  it('keys the summaries as OpenRocket flew them, so they read outdated under astra and current back on OpenRocket', () => {
    const astra: SimPrefs = { ...prefs, engine: 'astra' };
    const w = wireLoadedOrk(loaded, launch, astra);
    const calm = w.sims[0]!;
    const cfg = w.configs.find((c) => c.id === calm.configId)!;
    expect(isOutdated(calm, w.tree, cfg, astra)).toBe(true);
    expect(isOutdated(calm, w.tree, cfg, prefs)).toBe(false);
  });

  it('falls back to one simulation per configuration for a file with none', () => {
    const w = wireLoadedOrk({ ...loaded, simulations: undefined }, launch, prefs);
    expect(w.sims.map((s) => s.configId)).toEqual(['cfg-c6', 'cfg-d12']);
    expect(w.sims.every((s) => !s.fileSummary)).toBe(true);
  });
});

describe('desktop simulation extensions', () => {
  const example = readFileSync(resolve(__dirname, '../../../public/examples/simulation-extensions.ork'));
  const res = importOrk(example.buffer.slice(example.byteOffset, example.byteOffset + example.byteLength));
  const carried = res.simulations!.flatMap((s) => s.xmlExtra ?? []);

  it('reads every extension as raw XML, and says they run only on Astra', () => {
    expect(carried.filter((x) => x.startsWith('<extension ')).length).toBe(3);
    // Air start and roll control: both run on Astra, so nothing is noted as not run.
    expect(noteTexts(res.notes).some((n) => /Simulation extensions do not run in this app/.test(n))).toBe(false);
    expect(noteTexts(res.notes).some((n) => /run only on the Astra engine/.test(n))).toBe(true);
  });

  it('names them as desktop does, and an unknown id as it stands', () => {
    const astra = noteTexts(res.notes).find((n) => /run only on the Astra engine/.test(n))!;
    expect(astra).toContain('Air-start');
    expect(astra).toContain('Roll Control');
    expect(astra).not.toMatch(/AirStart|RollControl/);
    // An Object.prototype member name as the id reads as itself.
    const odd = importOrk(
      new TextDecoder()
        .decode(Object.values(unzipSync(new Uint8Array(example)))[0])
        .replace(/extensionid="[^"]*"/, 'extensionid="constructor"'),
    );
    expect(noteTexts(odd.notes).join(' ')).toContain('constructor');
    expect(noteTexts(odd.notes).join(' ')).not.toContain('native code');
  });

  it('translates the names desktop translates in the language the note is read in, and names a script by its language', async () => {
    const xml = new TextDecoder()
      .decode(Object.values(unzipSync(new Uint8Array(example)))[0])
      .replace(
        /<extension extensionid="[^"]*RollControl">[\s\S]*?<\/extension>/,
        '<extension extensionid="info.openrocket.core.simulation.extension.impl.ScriptingExtension"><entry key="language" type="string">Python</entry></extension>',
      );
    const notes = importOrk(xml).notes;
    await i18n.changeLanguage('fr');
    try {
      const note = notes.map((n) => importNoteText(n, i18n.t)).join(' ');
      expect(note).toContain(fr.importNote.extensionName.airStart);
      expect(note).toContain(fr.importNote.extensionName.script.replace('{{language}}', 'Python'));
      expect(note).not.toContain(en.importNote.extensionName.airStart);
    } finally {
      await i18n.changeLanguage('en');
    }
  });

  it('keeps them on the simulations it opens, with or without a saved result', () => {
    const loaded = {
      ...res,
      motors: {},
      configs: configs.map((c) => ({ ...c, motors: {} })),
      chosenConfigId: 'cfg-c6',
    } as unknown as LoadedOrk;
    const w = wireLoadedOrk(loaded, launch, { timeStep: 0.05 } as SimPrefs);
    expect(w.sims.flatMap((s) => s.xmlExtra ?? [])).toEqual(carried);
  });

  it('writes them back unchanged, after the conditions and before the flight data', () => {
    const xml = write([
      { name: 'With extension', configId: 'cfg-c6', launch, summary, status: 'uptodate', xmlExtra: carried },
    ]);
    for (const raw of carried) expect(xml).toContain(raw);
    const at = xml.indexOf(carried[0]!);
    expect(at).toBeGreaterThan(xml.indexOf('</conditions>'));
    expect(at).toBeLessThan(xml.indexOf('<flightdata'));
    expect(importOrk(xml).simulations![0]!.xmlExtra).toEqual(carried);
  });
});

describe('simulation options in the conditions', () => {
  const prefs = {
    timeStep: 0.01,
    maxTime: 600,
    stepper: 'rk6' as const,
    randomSeed: 42,
    deploymentSpeedWarn: 18,
    drogueLowSpeedWarn: 4,
    mainHighSpeedWarn: 25,
    mainLowSpeedWarn: 12,
  };
  const cond = (xml: string, tag: string) =>
    new DOMParser().parseFromString(xml, 'application/xml').querySelector(`simulation > conditions > ${tag}`)
      ?.textContent;

  it('writes the preferences the run used', () => {
    const xml = exportOrk({
      name: 'Sims',
      tree,
      configs,
      activeConfigId: 'cfg-c6',
      launch,
      simulations: [{ name: 'Calm day', configId: 'cfg-c6', launch, summary, status: 'uptodate' }],
      simPrefs: prefs,
    });
    expect(cond(xml, 'timestep')).toBe('0.01');
    expect(cond(xml, 'maxtime')).toBe('600');
    expect(cond(xml, 'simulationsteppermethod')).toBe('rk6');
    expect(cond(xml, 'randomseed')).toBe('42');
    expect(cond(xml, 'recoveryspeedwarning')).toBe('18');
    expect(cond(xml, 'recoverydroguemainhighspeedwarning')).toBe('25');
    expect(cond(xml, 'recoverydroguemainlowspeedwarning')).toBe('12');
    // Desktop's own spelling, which it reads case for case.
    expect(cond(xml, 'drogueLowspeedwarning')).toBe('4');
  });

  it("keeps desktop's drogue low-speed warning through a round trip", () => {
    const file = write([{ name: 'Calm day', configId: 'cfg-c6', launch, summary, status: 'uptodate' }]).replace(
      /<drogueLowspeedwarning>[^<]*</,
      '<drogueLowspeedwarning>5.5<',
    );
    const sim = importOrk(file).simulations![0]!;
    expect(sim.prefs?.drogueLowSpeedWarn).toBe(5.5);
    expect(sim.xmlExtra?.join('') ?? '').not.toMatch(/drogueLowspeedwarning/i);
    const xml = write([
      { name: sim.name, configId: 'cfg-c6', launch, summary, status: 'uptodate', prefs: { ...prefs, ...sim.prefs } },
    ]);
    expect(xml.match(/<drogueLowspeedwarning>/g)).toHaveLength(1);
    expect(cond(xml, 'drogueLowspeedwarning')).toBe('5.5');
  });

  it('keeps a max time past 2400 s, as desktop does', () => {
    const file = write([{ name: 'Long', configId: 'cfg-c6', launch, summary, status: 'uptodate' }]).replace(
      /<maxtime>[^<]*</,
      '<maxtime>3600<',
    );
    const sim = importOrk(file).simulations![0]!;
    expect(sim.prefs?.maxTime).toBe(3600);
    const xml = write([
      { name: sim.name, configId: 'cfg-c6', launch, summary, status: 'uptodate', prefs: { ...prefs, ...sim.prefs } },
    ]);
    expect(cond(xml, 'maxtime')).toBe('3600');
  });

  const desktopFile = write([{ name: 'Calm day', configId: 'cfg-c6', launch, summary, status: 'uptodate' }]).replace(
    '<timestep>',
    '<draglookupcsv>drag.csv</draglookupcsv><randomseed>1234</randomseed><timestep>',
  );

  it('carries the conditions children it does not model back inside the conditions', () => {
    const sim = importOrk(desktopFile).simulations![0]!;
    const xml = exportOrk({
      name: 'Sims',
      tree,
      configs,
      activeConfigId: 'cfg-c6',
      launch,
      simulations: [
        { name: sim.name, configId: 'cfg-c6', launch, summary, status: 'uptodate', xmlExtra: sim.xmlExtra },
      ],
    });
    expect(cond(xml, 'draglookupcsv')).toBe('drag.csv');
    expect(cond(xml, 'randomseed')).toBe('1234');
    expect(xml.match(/<timestep>/g)).toHaveLength(1);
    expect(xml).not.toMatch(/<\/conditions>\s*<conditions>/);
  });

  it('writes a fixed seed of its own in place of the file one', () => {
    const sim = importOrk(desktopFile).simulations![0]!;
    const xml = exportOrk({
      name: 'Sims',
      tree,
      configs,
      activeConfigId: 'cfg-c6',
      launch,
      simulations: [
        { name: sim.name, configId: 'cfg-c6', launch, summary, status: 'uptodate', xmlExtra: sim.xmlExtra },
      ],
      simPrefs: prefs,
    });
    expect(xml.match(/<randomseed>/g)).toHaveLength(1);
    expect(cond(xml, 'randomseed')).toBe('42');
  });

  it("reads the stepper as the simulation's own, not as a carried child", () => {
    const file = desktopFile.replace(/<simulationsteppermethod>[^<]*</, '<simulationsteppermethod>RK6<');
    const sim = importOrk(file).simulations![0]!;
    expect(sim.prefs?.stepper).toBe('rk6');
    expect(sim.xmlExtra?.join('') ?? '').not.toMatch(/simulationsteppermethod/);
  });

  it('flies a stepper this kernel does not have on RK4, as desktop does', () => {
    const file = desktopFile.replace(/<simulationsteppermethod>[^<]*</, '<simulationsteppermethod>euler<');
    expect(importOrk(file).simulations![0]!.prefs?.stepper).toBe('rk4');
  });

  it('keeps a file that names no stepper on RK4, the only one desktop had then, whatever the default here', () => {
    const file = write([{ name: 'Old', configId: 'cfg-c6', launch, summary, status: 'uptodate' }]).replace(
      /<simulationsteppermethod>[^<]*<\/simulationsteppermethod>/,
      '',
    );
    const loaded = { name: 'Sims', notes: [], tree, motors: {}, configs, chosenConfigId: 'cfg-c6' };
    const rk6 = { ...prefs, stepper: 'rk6' } as SimPrefs;
    const w = wireLoadedOrk(
      { ...loaded, simulations: importOrk(file).simulations } as unknown as LoadedOrk,
      launch,
      rk6,
    );
    const sim = w.sims[0]!;
    expect(sim.prefs?.stepper).toBe('rk4');
    const config = w.configs.find((c) => c.id === sim.configId)!;
    expect(simStatus(sim, {}, w.tree, isOutdated(sim, w.tree, config, rk6))).toBe('fromFile');
  });

  it('writes the stepper once, the one the run used', () => {
    const file = desktopFile.replace('<simulationsteppermethod>rk4<', '<simulationsteppermethod>rk6<');
    const sim = importOrk(file).simulations![0]!;
    const xml = exportOrk({
      name: 'Sims',
      tree,
      configs,
      activeConfigId: 'cfg-c6',
      launch,
      simulations: [
        { name: sim.name, configId: 'cfg-c6', launch, summary, status: 'uptodate', xmlExtra: sim.xmlExtra },
      ],
      simPrefs: { ...prefs, stepper: 'rk4' },
    });
    expect(xml.match(/<simulationsteppermethod>/g)).toHaveLength(1);
    expect(cond(xml, 'simulationsteppermethod')).toBe('rk4');
  });
});

describe("each simulation's own run settings", () => {
  const globals = {
    timeStep: 0.05,
    maxTime: 1200,
    stepper: 'rk4',
    deploymentSpeedWarn: 20,
    drogueLowSpeedWarn: 3.048,
    mainHighSpeedWarn: 30.48,
    mainLowSpeedWarn: 15.24,
  } as SimPrefs;
  const fine = { ...globals, timeStep: 0.01, stepper: 'rk6' as const };
  const xml = write([
    { name: 'Fine', configId: 'cfg-c6', launch, status: 'notsimulated', prefs: fine },
    { name: 'Plain', configId: 'cfg-d12', launch, status: 'notsimulated', prefs: globals },
  ]);
  const steps = [...new DOMParser().parseFromString(xml, 'application/xml').querySelectorAll('conditions > timestep')];

  it('are written into that simulation', () => {
    expect(steps.map((e) => e.textContent)).toEqual(['0.01', '0.05']);
  });

  it('come back as overrides where they differ from the globals', () => {
    const fileSims = importOrk(xml).simulations;
    const w = wireLoadedOrk(
      {
        name: 'Sims',
        notes: [],
        tree,
        motors: {},
        configs: configs.map((c) => ({ ...c, motors: {} })),
        chosenConfigId: 'cfg-c6',
        simulations: fileSims,
      } as unknown as LoadedOrk,
      launch,
      globals,
    );
    expect(w.sims[0]!.prefs).toEqual({ timeStep: 0.01, stepper: 'rk6' });
    expect(w.sims[1]!.prefs).toBeUndefined();
  });

  it('are refused outside the bounds Settings holds them to', () => {
    const bad = xml.replace('<timestep>0.01</timestep>', '<timestep>1000000</timestep>');
    expect(importOrk(bad).simulations?.[0]?.prefs?.timeStep).toBeUndefined();
  });
});

describe('a simulation that flies a lookup table on desktop', () => {
  // SimulationConditionsHandler / CsvLookupHandler read these in place of Barrowman.
  const withTable = (open: string, body: string, close = open.split(' ')[0]!) =>
    importOrk(
      write([
        { name: 'Tabled', configId: 'cfg-c6', launch, summary, status: 'uptodate' },
        { name: 'Plain', configId: 'cfg-c6', launch, summary, status: 'uptodate' },
      ]).replace('</conditions>', `<${open}>${body}</${close}></conditions>`),
    );
  const lookupNote = (res: ReturnType<typeof importOrk>) =>
    noteTexts(res.notes).find((n) => /CSV file on its own computer/.test(n));

  it.each([
    [
      'draglookup file="C:/cfd/drag.csv"',
      '<row>Mach,CD</row><row> 0.5,0.4 </row><row>  </row>',
      'dragLookup',
      ['Mach,CD', '0.5,0.4'],
    ],
    [
      'stabilitylookup',
      '<row>mach,cn,cm,cp</row><row>0.5,2,0,0.3</row>',
      'stabilityLookup',
      ['mach,cn,cm,cp', '0.5,2,0,0.3'],
    ],
  ])('flies the rows the file embeds, so its summary stands (%s)', (open, body, key, rows) => {
    const res = withTable(open, body);
    const tabled = res.simulations![0]!;
    expect(tabled.outdated).toBe(false);
    expect(lookupNote(res)).toBeUndefined();
    // Said on opening, naming only the simulations that fly a table.
    const aeroNote = noteTexts(res.notes).find((n) => /custom aerodynamic data/.test(n));
    expect(aeroNote).toContain('Tabled');
    expect(aeroNote).not.toContain('Plain');
    // Trimmed and blank rows dropped, as CsvLookupHandler collects them.
    expect(aeroTablesOf(tabled.xmlExtra)).toEqual({ [key]: rows });
  });

  it.each([
    ['draglookup file="C:/cfd/drag.csv"', ''],
    ['stabilitylookup file="C:/cfd/stability.csv"', ''],
    ['draglookupcsv', 'drag.csv'],
    ['stabilitylookupcsv', 'stability.csv'],
  ])('files a table it cannot read as outdated, and says why (%s)', (open, body) => {
    const res = withTable(open, body);
    const [tabled, plain] = res.simulations!;
    expect(tabled!.outdated).toBe(true);
    expect(tabled!.summary).toEqual(summary);
    expect(plain!.outdated).toBe(false);
    const note = lookupNote(res);
    expect(note).toContain('Tabled');
    expect(note).not.toContain('Plain');
  });

  it('keeps the table, so saving the design preserves it', () => {
    const res = withTable('draglookup', '<row>mach,cd</row><row>0.5,0.4</row>');
    expect(res.simulations![0]!.xmlExtra?.join('')).toContain('draglookup');
  });

  it.each([
    ['draglookupcsv', '  '],
    ['draglookup', ''],
  ])('reads an empty element as no table, as desktop does (%s)', (open, body) => {
    const sim = withTable(open, body).simulations![0]!;
    expect(sim.outdated).toBe(false);
    expect(aeroTablesOf(sim.xmlExtra)).toEqual({});
  });
});
