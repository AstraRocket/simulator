// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { nsKey } from '../../../src/services/storage/storageKeys';

/** A fresh copy of the module, as a reload gives. */
const load = async () => {
  vi.resetModules();
  return import('../../../src/services/map/tileLayer');
};
type Ground = Awaited<ReturnType<typeof load>>;
const all = (g: Ground) => [
  g.tileLayer(),
  g.groundImagery(),
  g.groundTerrain(),
  g.groundTerrainScale(),
  g.landingIn3d(),
];
const NOTHING_ASKED = ['satellite', false, false, 1, false];

beforeEach(() => localStorage.clear());

it('asks for no map and no terrain until someone has', async () => {
  expect(all(await load())).toEqual(NOTHING_ASKED);
});

it('is as it was left after a reload', async () => {
  const g = await load();
  g.rememberLandscape();
  g.rememberTileLayer('street');
  g.rememberGroundTerrainScale(5);
  g.rememberLandingIn3d(true);
  expect(all(await load())).toEqual(['street', true, true, 5, true]);
});

it('keeps a layer that is already on when the landscape is picked', async () => {
  const g = await load();
  g.rememberLandscape();
  g.rememberTileLayer('street');
  g.rememberLandscape();
  expect(g.tileLayer()).toBe('street');
});

it.each(['not json', 'null', '[]', '{"layer":"toString","imagery":"yes","terrain":1,"terrainScale":3}'])(
  'starts over from what it cannot read: %s',
  async (text) => {
    localStorage.setItem(nsKey('ground'), text);
    expect(all(await load())).toEqual(NOTHING_ASKED);
  },
);
