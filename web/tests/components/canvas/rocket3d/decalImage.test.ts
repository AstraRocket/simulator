// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A small, highly compressed image can declare a bitmap of gigabytes. jsdom decodes nothing, so the image is a
// stand-in that reports the size its header declares and records whether the pixels were asked for.

vi.mock('../../../../src/services/storage/decalStore', () => ({
  getDecalImage: () => Promise.resolve({ bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), mime: 'image/png' }),
  onDecalImage: () => () => {},
}));

let declared = { width: 0, height: 0 };
const decoded = vi.fn(() => Promise.resolve());
const revoked = vi.fn();

class HeaderOnlyImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 0;
  naturalHeight = 0;
  decode = decoded;
  set src(_url: string) {
    this.naturalWidth = declared.width;
    this.naturalHeight = declared.height;
    queueMicrotask(() => this.onload?.());
  }
}

let nextHash = 0;
const load = async () => {
  const { decalImage } = await import('../../../../src/components/canvas/rocket3d/decalTexture');
  return decalImage(`hash-${nextHash++}`);
};

beforeEach(() => {
  vi.stubGlobal('Image', HeaderOnlyImage);
  URL.createObjectURL = vi.fn(() => 'blob:decal');
  URL.revokeObjectURL = revoked;
  decoded.mockClear();
  revoked.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a decal image', () => {
  it('is decoded at the 8192 x 8192 cap', async () => {
    declared = { width: 8192, height: 8192 };
    expect(await load()).toBeInstanceOf(HeaderOnlyImage);
    expect(decoded).toHaveBeenCalledTimes(1);
  });

  it.each([
    [30000, 30000],
    [8193, 8192],
    [65536, 1025],
  ])('declaring %i x %i is refused before its pixels are decoded', async (width, height) => {
    declared = { width, height };
    expect(await load()).toBeNull();
    expect(decoded).not.toHaveBeenCalled();
    expect(revoked).toHaveBeenCalledWith('blob:decal');
  });
});
