// @vitest-environment jsdom
import { SavedPlotStore, getSavedPlotStore, setSavedPlotStore } from '../../../src/services/flight/savedPlotStore';
import { beforeEach, describe, expect, it } from 'vitest';
import { LocalStorageKeyValueStore } from '../../../src/services/storage/keyValueStore';
import {
  KeyValueMaterialStore,
  setMaterialStore,
  getMaterialStore,
} from '../../../src/services/materials/materialStore';
import {
  KeyValuePresetStore,
  setPresetStore,
  getPresetStore,
  type CustomPart,
} from '../../../src/services/parts/presetStore';
import {
  KeyValueLaunchLocationStore,
  setLaunchLocationStore,
  getLaunchLocationStore,
} from '../../../src/services/storage/launchLocationStore';
import {
  KeyValueMotorStore,
  setMotorStore,
  getMotorStore,
  type CustomMotor,
} from '../../../src/services/motors/motorStore';
import { KeyValueTemplateStore, setTemplateStore, getTemplateStore } from '../../../src/services/exports/templateStore';
import { DEFAULT_SETTINGS, type Settings } from '../../../src/services/storage/settings';
import { __setDecalStoreForTests, getDecalImage, putDecalImage } from '../../../src/services/storage/decalStore';
import {
  BACKUP_LIBRARIES,
  makeBackup,
  readBackup,
  restoreBackup,
  type BackupLibrary,
} from '../../../src/services/storage/backup';

const ALL = new Set<BackupLibrary>(BACKUP_LIBRARIES);

const part = (partNo: string, id = `custom:${partNo}`): CustomPart => ({
  id,
  type: 'bodytube',
  mfr: 'Mine',
  partNo,
  desc: '',
  node: { length: 0.2, outerRadius: 0.013, thickness: 0.0005, density: 680, materialName: 'Cardboard' },
});

const motor: CustomMotor = {
  id: 'custom:Acme:C6',
  designation: 'C6',
  manufacturer: 'Acme',
  class: 'C',
  diameter: 18,
  length: 70,
  totalWeightG: 24,
  propWeightG: 12,
  samples: [
    { time: 0, thrust: 0 },
    { time: 0.5, thrust: 10 },
    { time: 1.5, thrust: 0 },
  ],
  source: 'eng',
};

const plot = { name: 'Drag check', x: 'mach', rows: [{ key: 'Cd', axis: 'left' as const }], events: [], icons: false };

function freshStores() {
  localStorage.clear();
  const kv = new LocalStorageKeyValueStore();
  setMaterialStore(new KeyValueMaterialStore(undefined, kv));
  setPresetStore(new KeyValuePresetStore(undefined, kv));
  setLaunchLocationStore(new KeyValueLaunchLocationStore(undefined, kv));
  setMotorStore(new KeyValueMotorStore(kv));
  setTemplateStore(new KeyValueTemplateStore(undefined, kv));
  setSavedPlotStore(new SavedPlotStore(kv));
}

async function fillStores() {
  await getMaterialStore().add({ name: 'G10', type: 'bulk', density: 1800, group: 'Composites' });
  await getPresetStore().add(part('BT-1'));
  await getLaunchLocationStore().save({
    id: 'loc-1',
    name: 'Club field',
    latitudeDeg: 42,
    longitudeDeg: -71,
    launchAltitudeM: 50,
  });
  await getMotorStore().addCustomMotors([motor]);
  await getTemplateStore().add({ id: 'w.kml.mustache', name: 'w', ext: 'kml', source: '{{x}}' });
  await getSavedPlotStore().save([plot]);
}

const custom: Settings = { ...structuredClone(DEFAULT_SETTINGS), askWhereToSave: !DEFAULT_SETTINGS.askWhereToSave };

beforeEach(freshStores);

describe('a backup file', () => {
  it('carries every library and restores into an empty browser, settings included', async () => {
    await fillStores();
    const text = await makeBackup(ALL, custom);

    freshStores();
    let applied: Settings | null = null;
    const result = await restoreBackup(readBackup(text), ALL, (s) => (applied = s));

    expect(result).toEqual({
      materials: { added: 1, replaced: 0, refused: 0 },
      parts: { added: 1, replaced: 0, refused: 0 },
      locations: { added: 1, replaced: 0, refused: 0 },
      motors: { added: 1, replaced: 0, refused: 0 },
      templates: { added: 1, replaced: 0, refused: 0 },
      plots: { added: 1, replaced: 0, refused: 0 },
      settings: { added: 0, replaced: 1, refused: 0 },
    });
    expect((await getMaterialStore().list()).map((m) => m.name)).toEqual(['G10']);
    expect((await getPresetStore().list()).map((p) => p.partNo)).toEqual(['BT-1']);
    expect((await getLaunchLocationStore().list()).map((p) => p.name)).toEqual(['Club field']);
    expect(await getMotorStore().listCustomMotors()).toEqual([motor]);
    expect((await getTemplateStore().list()).map((t) => t.id)).toEqual(['w.kml.mustache']);
    expect(await getSavedPlotStore().list()).toEqual([plot]);
    expect(applied!.askWhereToSave).toBe(custom.askWhereToSave);
  });

  it('restores no flight CSV separator or comment character the dialog could not set', async () => {
    const planted = {
      ...custom,
      flightCsv: { ...custom.flightCsv, separator: ',=HYPERLINK("http://evil/"),', commentChar: '=1+1' },
    };
    let applied: Settings | null = null;
    await restoreBackup(readBackup(await makeBackup(new Set(['settings']), planted)), ALL, (s) => (applied = s));
    expect(applied!.flightCsv.separator).toBe(',');
    expect(applied!.flightCsv.commentChar).toBe('#');
  });

  it('holds only the libraries chosen', async () => {
    await fillStores();
    const read = readBackup(await makeBackup(new Set(['parts', 'locations']), custom));
    expect(Object.keys(read.entries).sort()).toEqual(['locations', 'parts']);
  });

  it('merges by each library’s identity: a saved part by its type, maker and part number', async () => {
    await fillStores();
    const text = await makeBackup(ALL, custom);
    freshStores();
    await getPresetStore().add(part('BT-1', 'custom:here'));
    await getPresetStore().add(part('BT-2'));
    const result = await restoreBackup(readBackup(text), new Set(['parts']), () => {});
    expect(result.parts).toEqual({ added: 0, replaced: 1, refused: 0 });
    const stored = await getPresetStore().list();
    expect(stored.map((p) => [p.partNo, p.id]).sort()).toEqual([
      ['BT-1', 'custom:here'],
      ['BT-2', 'custom:BT-2'],
    ]);
  });

  it('refuses the entries its store would refuse, and keeps the rest', async () => {
    const text = JSON.stringify({
      format: 'astrarocket-backup',
      version: 1,
      app: '0.0.0',
      created: '2026-10-18T00:00:00.000Z',
      materials: [
        { name: 'Good', type: 'bulk', density: 500, group: 'Woods' },
        { name: 'Weightless', type: 'bulk', density: 0, group: 'Woods' },
      ],
      parts: [part('BT-1'), { ...part('BT-9'), node: {} }],
      locations: [{ id: 'x', name: 'Off the map', latitudeDeg: 95, longitudeDeg: 0, launchAltitudeM: null }],
      settings: 'not settings',
    });
    const result = await restoreBackup(readBackup(text), ALL, () => {});
    expect(result.materials).toEqual({ added: 1, replaced: 0, refused: 1 });
    expect(result.parts).toEqual({ added: 1, replaced: 0, refused: 1 });
    expect(result.locations).toEqual({ added: 0, replaced: 0, refused: 1 });
    expect(await getLaunchLocationStore().list()).toEqual([]);
  });

  it('carries the decal image a saved part wears, which lives outside the part', async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 4, 2]);
    __setDecalStoreForTests(new LocalStorageKeyValueStore());
    const { hash } = putDecalImage(png, 'image/png');
    const decal = {
      name: 'decals/logo.png',
      hash,
      offset: [0, 0],
      center: [0, 0],
      scale: [1, 1],
      rotation: 0,
      edgeMode: 'REPEAT',
    };
    await getPresetStore().add({
      ...part('BT-1'),
      node: { ...part('BT-1').node, appearance: { paint: '#ffffff', alpha: 255, shine: 0.3, decal } },
    });
    const text = await makeBackup(new Set(['parts']), custom);

    freshStores();
    __setDecalStoreForTests(new LocalStorageKeyValueStore());
    expect(await getDecalImage(hash)).toBeNull();
    const result = await restoreBackup(readBackup(text), new Set(['parts']), () => {});
    expect((await getDecalImage(hash))?.bytes).toEqual(png);
    expect(result.parts?.decalsNotStored).toBeUndefined();
  });

  it('reports the decal images storage refused, which would be gone after a reload', async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 4, 3]);
    __setDecalStoreForTests(new LocalStorageKeyValueStore());
    const { hash } = putDecalImage(png, 'image/png');
    const decal = { name: 'decals/logo.png', hash, offset: [0, 0], center: [0, 0], scale: [1, 1], rotation: 0 };
    await getPresetStore().add({
      ...part('BT-1'),
      node: { ...part('BT-1').node, appearance: { paint: '#ffffff', alpha: 255, shine: 0.3, decal } },
    });
    const text = await makeBackup(new Set(['parts']), custom);

    freshStores();
    const full = new LocalStorageKeyValueStore();
    full.set = () => Promise.resolve(false);
    __setDecalStoreForTests(full);
    const result = await restoreBackup(readBackup(text), new Set(['parts']), () => {});
    expect(result.parts).toEqual({ added: 1, replaced: 0, refused: 0, decalsNotStored: 1 });

    __setDecalStoreForTests(new LocalStorageKeyValueStore()); // the reload
    expect(await getDecalImage(hash)).toBeNull();
  });

  it('refuses a file that is not a backup of this app, and one from a newer layout', () => {
    expect(() => readBackup('not json')).toThrow(expect.objectContaining({ key: 'errors.backup.notBackup' }));
    expect(() => readBackup('{"format":"something-else","version":1}')).toThrow(
      expect.objectContaining({ key: 'errors.backup.notBackup' }),
    );
    expect(() => readBackup('{"format":"astrarocket-backup","version":2,"app":"9.0.0"}')).toThrow(
      expect.objectContaining({ key: 'errors.backup.newer', values: { app: '9.0.0' } }),
    );
  });
});
