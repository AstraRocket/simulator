import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { Piece } from '../../../../src/components/canvas/rocket3d/rocketPieces';
import type { OrkImageSource } from '../../../../src/services/files/saveOrk';

// A saved `.ork`'s preview and thumbnail, drawn by a stand-in renderer: what the drawing asks of it and what it
// makes of the pixels handed back.

const h = vi.hoisted(() => ({
  makeRenderer: (): unknown => {
    throw new Error('no renderer set');
  },
  pieces: [] as unknown[],
  motors: {} as Record<string, unknown>,
}));

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  return {
    ...actual,
    WebGLRenderer: function WebGLRenderer() {
      return h.makeRenderer();
    },
  };
});

vi.mock('../../../../src/components/canvas/rocket3d/rocketPieces', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/components/canvas/rocket3d/rocketPieces')>()),
  buildPieces: vi.fn(() => ({ pieces: h.pieces, nozzles: [], totalLen: 1, maxR: 0.05 })),
}));

vi.mock('../../../../src/state/configSlice', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/state/configSlice')>()),
  selectMotorDims: vi.fn(() => h.motors),
}));

vi.mock('../../../../src/services/design/figureStyle', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/services/design/figureStyle')>()),
  withFigureDefaults: vi.fn((tree: unknown) => tree),
}));

vi.mock('../../../../src/components/canvas/schematic/aftScene', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/components/canvas/schematic/aftScene')>()),
  rocketSpanM: vi.fn(() => 0.25),
}));

vi.mock('../../../../src/components/canvas/rocket3d/finishedScene', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/components/canvas/rocket3d/finishedScene')>()),
  decalsFor: vi.fn(async () => new Map()),
}));

vi.mock('../../../../src/components/canvas/rocket3d/offscreenCapture', () => ({
  captureSceneOffscreen: vi.fn(() => ({ tag: 'shot' })),
}));

vi.mock('../../../../src/services/exports/schematicExport', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/services/exports/schematicExport')>()),
  snapshotWithHeader: vi.fn(),
  encodeCanvas: vi.fn(),
}));

vi.mock('../../../../src/services/exports/offscreenRaster', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/services/exports/offscreenRaster')>()),
  canvas2d: vi.fn(),
}));

vi.mock('../../../../src/components/canvas/photo/thumbnailCompose', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../src/components/canvas/photo/thumbnailCompose')>();
  return { ...actual, composeThumbnail: vi.fn(actual.composeThumbnail) };
});

const { renderOrkImages } = await import('../../../../src/components/canvas/photo/orkImages');
const { decalsFor } = await import('../../../../src/components/canvas/rocket3d/finishedScene');
const { captureSceneOffscreen } = await import('../../../../src/components/canvas/rocket3d/offscreenCapture');
const { snapshotWithHeader, encodeCanvas } = await import('../../../../src/services/exports/schematicExport');
const { canvas2d } = await import('../../../../src/services/exports/offscreenRaster');
const { composeThumbnail } = await import('../../../../src/components/canvas/photo/thumbnailCompose');

const blobOf = (bytes: number[]) => ({ arrayBuffer: async () => new Uint8Array(bytes).buffer }) as unknown as Blob;

/** Fills each read-back with the first mesh's color, premultiplied as a blend onto transparent black leaves it. */
function fakeRenderer(opts: { maxTextureSize?: number; blank?: boolean } = {}) {
  let last: THREE.Scene | null = null;
  const r = {
    capabilities: { maxTextureSize: opts.maxTextureSize ?? 64 },
    coordinateSystem: THREE.WebGLCoordinateSystem,
    isWebGLRenderer: false,
    reversedDepthBuffer: false,
    autoClear: true,
    xr: { enabled: false },
    toneMapping: THREE.NoToneMapping as THREE.ToneMapping,
    getRenderTarget: vi.fn(() => null),
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    setRenderTarget: vi.fn(),
    setClearColor: vi.fn(),
    clear: vi.fn(),
    render: vi.fn((scene: THREE.Scene) => {
      last = scene;
    }),
    readRenderTargetPixels: vi.fn((_t: unknown, _x: number, _y: number, w: number, hh: number, px: Uint8Array) => {
      if (opts.blank || !last) return;
      let mesh: THREE.Mesh | undefined;
      last.traverse((o) => {
        if (!mesh && o instanceof THREE.Mesh) mesh = o;
      });
      if (!mesh) return;
      const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material;
      let rgba: number[];
      if (m instanceof THREE.ShaderMaterial) rgba = [0x12, 0x34, 0, 255];
      else {
        const c = (m as THREE.MeshBasicMaterial).color;
        const a = m.transparent ? m.opacity : 1;
        rgba = [Math.round(c.r * 255 * a), Math.round(c.g * 255 * a), Math.round(c.b * 255 * a), Math.round(a * 255)];
      }
      for (let i = 0; i < w * hh; i++) px.set(rgba, i * 4);
    }),
    dispose: vi.fn(),
    forceContextLoss: vi.fn(),
  };
  return r;
}

const look = (color: string, opacity = 1) => ({ color, shine: 0.3, opacity });
const piece = (key: string, color: string, opacity = 1): Piece => {
  const l = { outside: look(color, opacity), inside: look(color, opacity), edges: look(color, opacity) };
  return { key, geometry: new THREE.BoxGeometry(1, 0.1, 0.1), looks: { finished: l, figure: l } };
};

const source = (): OrkImageSource =>
  ({
    tree: { components: [] },
    config: {},
    info: null,
    name: 'Test Rocket',
  }) as unknown as OrkImageSource;

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
  vi.stubGlobal('document', { createElement: () => ({}) });
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  h.pieces = [piece('body', '#804020', 0.5)];
  h.motors = {};
  vi.mocked(snapshotWithHeader).mockResolvedValue(blobOf([1, 2, 3]));
  vi.mocked(encodeCanvas).mockResolvedValue(blobOf([4, 5]));
  vi.mocked(canvas2d).mockImplementation((w, hh) => ({
    canvas: { tag: 'thumb' } as unknown as HTMLCanvasElement,
    ctx: {
      createImageData: (iw: number, ih: number) => ({ data: new Uint8ClampedArray(iw * ih * 4), width: w, height: hh }),
      putImageData: vi.fn(),
    } as unknown as CanvasRenderingContext2D,
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  warn.mockRestore();
});

describe('renderOrkImages', () => {
  it('draws nothing where the browser has no WebGL', async () => {
    vi.stubGlobal('WebGLRenderingContext', undefined);
    h.makeRenderer = () => fakeRenderer();
    expect(await renderOrkImages(source())).toEqual({});
  });

  it('draws nothing, with a warning, when the renderer cannot start', async () => {
    h.makeRenderer = () => {
      throw new Error('context refused');
    };
    expect(await renderOrkImages(source())).toEqual({});
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no WebGL'), expect.any(Error));
  });

  it('draws nothing for a rocket with no extent, and still releases the renderer', async () => {
    const r = fakeRenderer();
    h.makeRenderer = () => r;
    h.pieces = [];
    expect(await renderOrkImages(source())).toEqual({});
    expect(r.dispose).toHaveBeenCalledTimes(1);
    expect(r.forceContextLoss).toHaveBeenCalledTimes(1);
    expect(r.render).not.toHaveBeenCalled();
  });

  it('returns the preview and the thumbnail as PNG bytes', async () => {
    h.makeRenderer = () => fakeRenderer();
    const images = await renderOrkImages(source());
    expect(Array.from(images.preview!)).toEqual([1, 2, 3]);
    expect(Array.from(images.thumbnail!)).toEqual([4, 5]);
    expect(encodeCanvas).toHaveBeenCalledWith({ tag: 'thumb' }, 'png');
    expect(warn).not.toHaveBeenCalled();
  });

  it("heads the preview with the design's name, span and motors", async () => {
    h.makeRenderer = () => fakeRenderer();
    h.motors = { m1: { length: 0.1, diameter: 0.029, label: 'F50' } };
    await renderOrkImages(source());
    const [shot, header, format] = vi.mocked(snapshotWithHeader).mock.calls[0]!;
    expect(shot).toEqual({ tag: 'shot' });
    expect(format).toBe('png');
    expect(header).toMatchObject({ name: 'Test Rocket', info: null, spanM: 0.25, withMotors: true });
    expect(typeof header.t).toBe('function');
    expect(typeof header.appVersion).toBe('string');
  });

  it('says the preview has no motors when the configuration flies none', async () => {
    h.makeRenderer = () => fakeRenderer();
    await renderOrkImages(source());
    expect(vi.mocked(snapshotWithHeader).mock.calls[0]![1].withMotors).toBe(false);
  });

  it('lights the preview as the design view, reflecting the studio room, in a wider than tall frame', async () => {
    const r = fakeRenderer();
    h.makeRenderer = () => r;
    const disposed = vi.spyOn(THREE.Material.prototype, 'dispose');
    try {
      await renderOrkImages(source());
      expect(r.toneMapping).toBe(THREE.NeutralToneMapping);
      const [, scene, camera, w, hh] = vi.mocked(captureSceneOffscreen).mock.calls[0]!;
      expect(w).toBeGreaterThan(hh);
      expect((camera as THREE.PerspectiveCamera).aspect).toBeCloseTo(w / hh, 9);
      const lights = scene.children.filter((c) => c instanceof THREE.Light);
      expect(lights.filter((l) => l instanceof THREE.AmbientLight)).toHaveLength(1);
      expect(lights.filter((l) => l instanceof THREE.DirectionalLight)).toHaveLength(3);
      const mesh = scene.children.find((c): c is THREE.Mesh => c instanceof THREE.Mesh)!;
      const mat = mesh.material as THREE.MeshPhongMaterial;
      expect(mat).toBeInstanceOf(THREE.MeshPhongMaterial);
      expect(mat.envMap).toBeInstanceOf(THREE.CubeTexture);
      const turn = new THREE.Euler().setFromQuaternion(camera.quaternion);
      expect(mat.envMapRotation.toArray()).toEqual(turn.toArray());
      expect(disposed.mock.contexts).toContain(mat);
    } finally {
      disposed.mockRestore();
    }
  });

  it('keeps the thumbnail when the preview fails', async () => {
    h.makeRenderer = () => fakeRenderer();
    vi.mocked(snapshotWithHeader).mockRejectedValue(new Error('encode failed'));
    const images = await renderOrkImages(source());
    expect(images.preview).toBeUndefined();
    expect(Array.from(images.thumbnail!)).toEqual([4, 5]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('preview.png'), expect.any(Error));
  });

  it('keeps the preview when the thumbnail comes back blank', async () => {
    h.makeRenderer = () => fakeRenderer({ blank: true });
    const images = await renderOrkImages(source());
    expect(Array.from(images.preview!)).toEqual([1, 2, 3]);
    expect(images.thumbnail).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('thumbnail.png'), expect.any(Error));
  });

  it('disposes the geometry, the decal textures and the renderer once done', async () => {
    const r = fakeRenderer();
    h.makeRenderer = () => r;
    const texture = new THREE.Texture();
    const onTexture = vi.fn();
    texture.addEventListener('dispose', onTexture);
    vi.mocked(decalsFor).mockImplementationOnce(async (_p, made) => {
      made.push(texture);
      return new Map();
    });
    const onGeometry = vi.fn();
    (h.pieces[0] as Piece).geometry.addEventListener('dispose', onGeometry);
    await renderOrkImages(source());
    expect(onTexture).toHaveBeenCalledTimes(1);
    expect(onGeometry).toHaveBeenCalledTimes(1);
    expect(r.dispose).toHaveBeenCalledTimes(1);
    expect(r.forceContextLoss).toHaveBeenCalledTimes(1);
  });
});

describe('the thumbnail', () => {
  it('is drawn at half the largest even texture the renderer takes', async () => {
    h.makeRenderer = () => fakeRenderer({ maxTextureSize: 67 });
    await renderOrkImages(source());
    expect(canvas2d).toHaveBeenCalledWith(33, 33);
    const [, , , n] = vi.mocked(composeThumbnail).mock.calls[0]!;
    expect(n).toBe(66);
  });

  it('composes straight-alpha color, a color per part and the depth layer', async () => {
    h.makeRenderer = () => fakeRenderer();
    h.pieces = [piece('body', '#804020', 0.5), piece('fin', '#ffffff')];
    await renderOrkImages(source());
    const [color, ids, depth, n] = vi.mocked(composeThumbnail).mock.calls[0]!;
    expect(n).toBe(64);
    // The half-transparent body color, premultiplied to (64, 32, 16, 128), un-premultiplied back.
    expect(Array.from(color.slice(0, 4))).toEqual([128, 64, 32, 128]);
    // The first part is numbered one.
    expect(Array.from(ids.slice(0, 4))).toEqual([0, 0, 1, 255]);
    expect(depth).toHaveLength(n * n);
    expect(depth[0]).toBeGreaterThan(0);
    expect(new Set(depth).size).toBe(1);
  });

  it('leaves opaque pixels as drawn', async () => {
    h.makeRenderer = () => fakeRenderer();
    h.pieces = [piece('body', '#804020')];
    await renderOrkImages(source());
    const [color] = vi.mocked(composeThumbnail).mock.calls[0]!;
    expect(Array.from(color.slice(0, 4))).toEqual([128, 64, 32, 255]);
  });

  it('restores the render target it found', async () => {
    const r = fakeRenderer();
    const prior = { tag: 'prior' };
    r.getRenderTarget.mockReturnValue(prior as never);
    h.makeRenderer = () => r;
    await renderOrkImages(source());
    expect(r.setRenderTarget.mock.lastCall?.[0]).toBe(prior);
  });

  it('writes the composed pixels into the image it encodes', async () => {
    h.makeRenderer = () => fakeRenderer();
    let put: ImageData | undefined;
    vi.mocked(canvas2d).mockImplementationOnce((w, hh) => ({
      canvas: {} as HTMLCanvasElement,
      ctx: {
        createImageData: () => ({ data: new Uint8ClampedArray(w * hh * 4) }),
        putImageData: (img: ImageData) => {
          put = img;
        },
      } as unknown as CanvasRenderingContext2D,
    }));
    await renderOrkImages(source());
    const composed = vi.mocked(composeThumbnail).mock.results[0]!.value as Uint8ClampedArray;
    expect(Array.from(put!.data)).toEqual(Array.from(composed));
  });
});
