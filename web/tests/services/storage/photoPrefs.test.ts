// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PHOTO_DEFAULTS, photoSettingsMap, readPhotoSettings } from '../../../src/services/design/photoSettings';
import { nsKey } from '../../../src/services/storage/storageKeys';

// Read the same way the store reads an empty slot, angle wrapping included.
const DEFAULTS = readPhotoSettings({});

const load = async () => import('../../../src/services/storage/photoPrefs');

describe('photoPrefs', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it("starts at desktop's defaults", async () => {
    const { photoPrefs } = await load();
    expect(photoPrefs()).toEqual(DEFAULTS);
  });

  it('keeps a change across a reload and tells listeners', async () => {
    const first = await load();
    const heard = vi.fn();
    first.subscribePhotoPrefs(heard);
    first.setPhotoPrefs({ ...PHOTO_DEFAULTS, smoke: !PHOTO_DEFAULTS.smoke });
    expect(heard).toHaveBeenCalledTimes(1);

    vi.resetModules();
    const second = await load();
    expect(second.photoPrefs().smoke).toBe(!PHOTO_DEFAULTS.smoke);
  });

  it('ignores stored junk', async () => {
    localStorage.setItem(nsKey('photoStudio'), '[1,2]');
    const { photoPrefs } = await load();
    expect(photoPrefs()).toEqual(DEFAULTS);
  });

  it("keeps the settings under the build's own namespace, apart from other channels", async () => {
    const { setPhotoPrefs } = await load();
    setPhotoPrefs({ ...PHOTO_DEFAULTS, smoke: !PHOTO_DEFAULTS.smoke });
    expect(Object.keys(localStorage)).toEqual([nsKey('photoStudio')]);
  });

  it('moves the settings production saved under its old key, once', async () => {
    const saved = photoSettingsMap({ ...PHOTO_DEFAULTS, smoke: !PHOTO_DEFAULTS.smoke });
    localStorage.setItem('astra.photoStudio', JSON.stringify(saved));
    const { photoPrefs } = await load();
    expect(photoPrefs().smoke).toBe(!PHOTO_DEFAULTS.smoke);
    expect(localStorage.getItem('astra.photoStudio')).toBeNull();
    expect(JSON.parse(localStorage.getItem(nsKey('photoStudio'))!)).toEqual(saved);
  });

  it('takes what a tab still on the previous build saved after the move', async () => {
    const moved = photoSettingsMap({ ...PHOTO_DEFAULTS, smoke: !PHOTO_DEFAULTS.smoke });
    const later = photoSettingsMap({ ...PHOTO_DEFAULTS, flame: !PHOTO_DEFAULTS.flame });
    localStorage.setItem(nsKey('photoStudio'), JSON.stringify(moved));
    localStorage.setItem('astra.photoStudio', JSON.stringify(later));
    const { photoPrefs } = await load();
    expect(photoPrefs().flame).toBe(!PHOTO_DEFAULTS.flame);
    expect(localStorage.getItem('astra.photoStudio')).toBeNull();
    expect(JSON.parse(localStorage.getItem(nsKey('photoStudio'))!)).toEqual(later);
  });

  it('keeps a change made here over what an older tab saved before it', async () => {
    const first = await load();
    first.photoPrefs();
    localStorage.setItem('astra.photoStudio', JSON.stringify(photoSettingsMap(PHOTO_DEFAULTS)));
    first.setPhotoPrefs({ ...PHOTO_DEFAULTS, smoke: !PHOTO_DEFAULTS.smoke });
    vi.resetModules();
    const second = await load();
    expect(second.photoPrefs().smoke).toBe(!PHOTO_DEFAULTS.smoke);
  });

  it("leaves production's old key alone on a channel build, which shares the origin", async () => {
    vi.doMock('../../../src/services/storage/storageKeys', () => ({
      ON_CHANNEL: true,
      nsKey: (suffix: string) => `astrarocket-beta:${suffix}`,
    }));
    try {
      const saved = JSON.stringify(photoSettingsMap({ ...PHOTO_DEFAULTS, smoke: !PHOTO_DEFAULTS.smoke }));
      localStorage.setItem('astra.photoStudio', saved);
      const { photoPrefs, setPhotoPrefs } = await load();
      expect(photoPrefs()).toEqual(DEFAULTS);
      setPhotoPrefs({ ...PHOTO_DEFAULTS, flame: !PHOTO_DEFAULTS.flame });
      expect(localStorage.getItem('astra.photoStudio')).toBe(saved);
      expect(localStorage.getItem('astrarocket-beta:photoStudio')).not.toBeNull();
    } finally {
      vi.doUnmock('../../../src/services/storage/storageKeys');
    }
  });
});
