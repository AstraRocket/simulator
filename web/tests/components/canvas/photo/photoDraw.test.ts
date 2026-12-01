import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { PHOTO_DEFAULTS, type PhotoSettings } from '../../../../src/services/design/photoSettings';
import { disposePhotoRenderer, drawPhoto, type PhotoInput } from '../../../../src/components/canvas/photo/photoRender';
import type { Piece } from '../../../../src/components/canvas/rocket3d/rocketPieces';

// `drawPhoto` against a stand-in renderer: the scene it builds and the draws it makes, without a GL context.

interface Shot {
  background: THREE.Scene['background'];
  bodyVisible: boolean;
  bodyX: number;
  camera: THREE.Camera;
}

interface FakeCtx {
  clearRect: ReturnType<typeof vi.fn>;
  drawImage: ReturnType<typeof vi.fn>;
  fillRect: ReturnType<typeof vi.fn>;
  createLinearGradient: ReturnType<typeof vi.fn>;
  stops: [number, string][];
  globalAlpha: number;
  globalCompositeOperation: string;
  fillStyle: unknown;
}

function fakeCtx(): FakeCtx {
  const stops: [number, string][] = [];
  return {
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    createLinearGradient: vi.fn(() => ({ addColorStop: (at: number, c: string) => stops.push([at, c]) })),
    stops,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: null,
  };
}

/** The rocket's own group: the one the pose group holds. */
const bodyOf = (scene: THREE.Scene): THREE.Object3D | undefined =>
  scene.children.find((c) => c instanceof THREE.Group && !c.matrixAutoUpdate)?.children[0];

function fakeRenderer() {
  const shots: Shot[] = [];
  let scene: THREE.Scene | null = null;
  const r = {
    domElement: { tag: 'gl-canvas' },
    coordinateSystem: THREE.WebGLCoordinateSystem,
    isWebGLRenderer: false,
    reversedDepthBuffer: false,
    autoClear: true,
    xr: { enabled: false },
    shadowMap: { enabled: false, type: THREE.BasicShadowMap as THREE.ShadowMapType },
    toneMapping: THREE.NoToneMapping as THREE.ToneMapping,
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    setClearColor: vi.fn(),
    dispose: vi.fn(),
    getRenderTarget: vi.fn(() => null),
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    setRenderTarget: vi.fn(),
    render: vi.fn((s: THREE.Scene, camera: THREE.Camera) => {
      const body = bodyOf(s);
      if (!body) return;
      scene = s;
      shots.push({ background: s.background, bodyVisible: body.visible, bodyX: body.position.x, camera });
    }),
  };
  return { r, renderer: r as unknown as THREE.WebGLRenderer, shots, scene: () => scene! };
}

const look = (color: string, opacity = 1) => ({ color, shine: 0.5, opacity });
const looks = (color: string, opacity = 1) => {
  const l = { outside: look(color, opacity), inside: look(color, opacity), edges: look(color, opacity) };
  return { finished: l, figure: l };
};

/** A 1 m body from x = 0 to 1, and a motor whose aft end is at x = 1.1 with a 0.02 m radius. */
function rocket(): Piece[] {
  const body = new THREE.BoxGeometry(1, 0.1, 0.1).translate(0.5, 0, 0);
  const motor = new THREE.BoxGeometry(0.2, 0.04, 0.04).translate(1, 0, 0);
  return [
    { key: 'body', geometry: body, looks: looks('#336699') },
    { key: 'motor-1', geometry: motor, looks: looks('#222222') },
  ];
}

function input(settings: Partial<PhotoSettings>, more: Partial<PhotoInput> = {}): PhotoInput {
  return {
    pieces: rocket(),
    settings: { ...PHOTO_DEFAULTS, backgroundType: 'NONE' as PhotoSettings['backgroundType'], ...settings },
    hasMotors: true,
    sky: null,
    decals: new Map(),
    ...more,
  };
}

const outCanvas = (w = 40, h = 20, ctx: FakeCtx | null = fakeCtx()) =>
  ({ width: w, height: h, getContext: () => ctx }) as unknown as HTMLCanvasElement & { ctx: FakeCtx };

let made: { canvas: { width: number; height: number; getContext: () => FakeCtx | null }; ctx: FakeCtx | null }[];
let nextCtx: () => FakeCtx | null;

beforeEach(() => {
  made = [];
  nextCtx = fakeCtx;
  vi.stubGlobal('document', {
    createElement: () => {
      const ctx = nextCtx();
      const canvas = { width: 0, height: 0, getContext: () => ctx };
      made.push({ canvas, ctx });
      return canvas;
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const meshes = (o: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  o.traverse((c) => {
    if (c instanceof THREE.Mesh) out.push(c);
  });
  return out;
};

describe('drawPhoto', () => {
  it('draws nothing onto a canvas with no 2D context or no area', () => {
    const { renderer, r } = fakeRenderer();
    drawPhoto(renderer, input({}), outCanvas(40, 20, null));
    drawPhoto(renderer, input({}), outCanvas(0, 20));
    drawPhoto(renderer, input({}), outCanvas(40, 0));
    expect(r.render).not.toHaveBeenCalled();
    expect(r.setSize).not.toHaveBeenCalled();
  });

  it('renders once at the canvas size over the sky color, then copies the frame onto the canvas', () => {
    const { renderer, r, shots, scene } = fakeRenderer();
    const ctx = fakeCtx();
    drawPhoto(renderer, input({ skyColor: [51, 102, 153, 128] }), outCanvas(40, 20, ctx));
    expect(r.setPixelRatio).toHaveBeenCalledWith(1);
    expect(r.setSize).toHaveBeenCalledWith(40, 20, false);
    expect(r.toneMapping).toBe(THREE.NeutralToneMapping);
    expect(r.shadowMap.enabled).toBe(true);
    expect(shots).toHaveLength(1);
    expect(shots[0]!.background).toBeNull();
    const [color, alpha] = r.setClearColor.mock.lastCall as [THREE.Color, number];
    expect(color.getHexString(THREE.SRGBColorSpace)).toBe('336699');
    expect(alpha).toBeCloseTo(128 / 255, 9);
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 40, 20);
    expect(ctx.drawImage).toHaveBeenCalledWith(r.domElement, 0, 0);
    expect((shots[0]!.camera as THREE.PerspectiveCamera).aspect).toBe(2);
    expect(meshes(bodyOf(scene())!).every((m) => m.castShadow && m.receiveShadow)).toBe(true);
  });

  it('disposes the materials and the sun it made once the frame is drawn', () => {
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose');
    const lightDispose = vi.spyOn(THREE.DirectionalLight.prototype, 'dispose');
    try {
      const { renderer, scene } = fakeRenderer();
      drawPhoto(renderer, input({ flame: true, smoke: true, sparks: true }), outCanvas());
      const s = scene();
      const sun = s.children.find((c) => c instanceof THREE.DirectionalLight);
      expect(lightDispose.mock.contexts).toContain(sun);
      const used = new Set<THREE.Material>();
      s.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (m) for (const one of Array.isArray(m) ? m : [m]) used.add(one);
      });
      expect(used.size).toBeGreaterThan(3);
      for (const m of used) expect(materialDispose.mock.contexts).toContain(m);
    } finally {
      materialDispose.mockRestore();
      lightDispose.mockRestore();
    }
  });

  it('reflects the studio room, turned with the camera, when the sky has nothing to reflect', () => {
    const { renderer, r, scene, shots } = fakeRenderer();
    drawPhoto(renderer, input({}), outCanvas());
    // The room is drawn once to each of a cube's six faces.
    expect(r.setRenderTarget.mock.calls.filter((c) => c[0] !== null)).toHaveLength(6);
    const mat = meshes(bodyOf(scene())!)[0]!.material as THREE.MeshPhongMaterial;
    expect(mat.envMap).toBeInstanceOf(THREE.CubeTexture);
    const turn = new THREE.Euler().setFromQuaternion(shots[0]!.camera.quaternion);
    expect(mat.envMapRotation.toArray()).toEqual(turn.toArray());
  });

  it('draws the room once per renderer, and again after the renderer is disposed', () => {
    const { renderer, r } = fakeRenderer();
    drawPhoto(renderer, input({}), outCanvas());
    drawPhoto(renderer, input({}), outCanvas());
    const faces = () => r.setRenderTarget.mock.calls.filter((c) => c[0] !== null).length;
    expect(faces()).toBe(6);
    disposePhotoRenderer(renderer);
    expect(r.dispose).toHaveBeenCalledTimes(1);
    drawPhoto(renderer, input({}), outCanvas());
    expect(faces()).toBe(12);
  });

  it('disposes a renderer that never drew a room', () => {
    const { renderer, r } = fakeRenderer();
    expect(() => disposePhotoRenderer(renderer)).not.toThrow();
    expect(r.dispose).toHaveBeenCalledTimes(1);
  });

  it('shows a wrapping sky behind the rocket and reflects it unturned', () => {
    const { renderer, r, scene, shots } = fakeRenderer();
    const sky = new THREE.Texture();
    sky.mapping = THREE.EquirectangularReflectionMapping;
    drawPhoto(renderer, input({ backgroundType: 'TEXTURE' }, { sky }), outCanvas());
    expect(shots[0]!.background).toBe(sky);
    const mat = meshes(bodyOf(scene())!)[0]!.material as THREE.MeshPhongMaterial;
    expect(mat.envMap).toBe(sky);
    expect(mat.envMapRotation.toArray().slice(0, 3)).toEqual([0, 0, 0]);
    expect(r.setRenderTarget).not.toHaveBeenCalled();
    expect(r.setClearColor.mock.lastCall?.[1]).toBe(0);
  });

  it('shows a flat sky behind the rocket but reflects the room', () => {
    const { renderer, scene, shots } = fakeRenderer();
    const sky = new THREE.Texture();
    drawPhoto(renderer, input({ backgroundType: 'TEXTURE' }, { sky }), outCanvas());
    expect(shots[0]!.background).toBe(sky);
    const mat = meshes(bodyOf(scene())!)[0]!.material as THREE.MeshPhongMaterial;
    expect(mat.envMap).toBeInstanceOf(THREE.CubeTexture);
  });

  it('draws the sky color when the chosen sky has not loaded', () => {
    const { renderer, r, shots } = fakeRenderer();
    drawPhoto(renderer, input({ backgroundType: 'TEXTURE', skyColor: [0, 0, 255, 255] }), outCanvas());
    expect(shots[0]!.background).toBeNull();
    expect((r.setClearColor.mock.lastCall?.[0] as THREE.Color).getHexString(THREE.SRGBColorSpace)).toBe('0000ff');
  });

  it("shows the user's own picture, fitted to cover, in place of the sky", () => {
    const { renderer, scene, shots } = fakeRenderer();
    const sky = new THREE.Texture();
    sky.mapping = THREE.EquirectangularReflectionMapping;
    const custom = new THREE.Texture({ width: 100, height: 100 });
    drawPhoto(renderer, input({ backgroundType: 'TEXTURE' }, { sky, custom }), outCanvas(40, 20));
    expect(shots[0]!.background).toBe(custom);
    // A square picture on a 2:1 canvas keeps its full width and half its height.
    expect(custom.repeat.toArray()).toEqual([1, 0.5]);
    const mat = meshes(bodyOf(scene())!)[0]!.material as THREE.MeshPhongMaterial;
    expect(mat.envMap).not.toBe(sky);
  });

  it('paints a top-to-bottom gradient from the two colors, and disposes it after', () => {
    const { renderer, shots } = fakeRenderer();
    drawPhoto(
      renderer,
      input({ backgroundType: 'GRADIENT', gradientTopColor: [1, 2, 3, 255], gradientBottomColor: [4, 5, 6, 255] }),
      outCanvas(),
    );
    const bg = shots[0]!.background as THREE.CanvasTexture;
    expect(bg).toBeInstanceOf(THREE.CanvasTexture);
    expect(bg.colorSpace).toBe(THREE.SRGBColorSpace);
    const { ctx } = made[0]!;
    expect(ctx!.createLinearGradient).toHaveBeenCalledWith(0, 0, 0, 256);
    expect(ctx!.stops).toEqual([
      [0, 'rgb(1,2,3)'],
      [1, 'rgb(4,5,6)'],
    ]);
    expect(ctx!.fillRect).toHaveBeenCalled();
    const onDispose = vi.fn();
    bg.addEventListener('dispose', onDispose);
    bg.dispose();
    expect(onDispose).toHaveBeenCalledTimes(1);
  });

  it('still makes a gradient texture when the canvas gives no 2D context', () => {
    const { renderer, shots } = fakeRenderer();
    nextCtx = () => null;
    drawPhoto(renderer, input({ backgroundType: 'GRADIENT' }), outCanvas());
    expect(shots[0]!.background).toBeInstanceOf(THREE.CanvasTexture);
  });

  it('frames an empty rocket at a default span', () => {
    const { renderer, shots } = fakeRenderer();
    drawPhoto(renderer, input({ viewDistance: 1 }, { pieces: [] }), outCanvas());
    // The far plane is the distance plus twenty spans plus one.
    expect((shots[0]!.camera as THREE.PerspectiveCamera).far).toBeCloseTo(1 + 0.3 * 20 + 1, 9);
  });
});

describe('the motor effects', () => {
  const effects = { flame: true, smoke: true, sparks: true, sparkConcentration: 0.5 };

  const extras = (scene: THREE.Scene) => bodyOf(scene)!.children.filter((c) => !(c instanceof THREE.Mesh));

  it('add smoke, a flame and sparks at each motor', () => {
    const { renderer, scene } = fakeRenderer();
    drawPhoto(renderer, input(effects), outCanvas(40, 20));
    const added = extras(scene());
    const points = added.filter((c): c is THREE.Points => c instanceof THREE.Points);
    const groups = added.filter((c) => c instanceof THREE.Group);
    expect(points).toHaveLength(2);
    expect(groups).toHaveLength(1);
    // The flame starts at the motor's aft end.
    expect(groups[0]!.position.toArray()).toEqual([expect.closeTo(1.1, 6), 0, 0]);
    expect(groups[0]!.children).toHaveLength(2);
    const smokePuffs = points.find((p) => p.material instanceof THREE.ShaderMaterial)!;
    const sparkPoints = points.find((p) => p.material instanceof THREE.PointsMaterial)!;
    expect(smokePuffs.frustumCulled).toBe(false);
    expect((smokePuffs.material as THREE.ShaderMaterial).uniforms['uScale']!.value).toBeGreaterThan(1);
    expect(smokePuffs.geometry.getAttribute('position').count).toBe(90);
    expect(sparkPoints.geometry.getAttribute('position').count).toBe(300);
  });

  it('thin the smoke aft, and hold its puffs still between draws', () => {
    const a = fakeRenderer();
    const b = fakeRenderer();
    drawPhoto(a.renderer, input({ smoke: true }), outCanvas());
    drawPhoto(b.renderer, input({ smoke: true }), outCanvas());
    const puffs = (s: THREE.Scene) => extras(s)[0] as THREE.Points;
    const pa = puffs(a.scene()).geometry;
    const pb = puffs(b.scene()).geometry;
    expect(Array.from(pa.getAttribute('position').array)).toEqual(Array.from(pb.getAttribute('position').array));
    const alpha = pa.getAttribute('aAlpha');
    expect(alpha.getX(0)).toBeGreaterThan(alpha.getX(45));
    expect(alpha.getX(89)).toBe(0);
    const size = pa.getAttribute('aSize');
    expect(size.getX(89)).toBeGreaterThan(size.getX(0));
  });

  it('burn hot white at the flame root, fading to dark aft', () => {
    const { renderer, scene } = fakeRenderer();
    drawPhoto(renderer, input({ flame: true }), outCanvas());
    const outer = (extras(scene())[0] as THREE.Group).children[0] as THREE.Mesh;
    const geo = outer.geometry;
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    let root = -1;
    let tip = -1;
    for (let i = 0; i < pos.count; i++) {
      if (root < 0 && pos.getX(i) < 1e-6) root = i;
      if (tip < 0 && pos.getX(i) > 0.2 - 1e-6) tip = i;
    }
    expect(col.getX(root)).toBeGreaterThan(0.9);
    expect(col.getZ(root)).toBeGreaterThan(0.5);
    expect(col.getX(tip)).toBeCloseTo(0, 6);
  });

  it('let heavier sparks fall toward the ground', () => {
    const light = fakeRenderer();
    const heavy = fakeRenderer();
    const s = { sparks: true, sparkConcentration: 0.2, pitch: 0, yaw: 0, roll: 0 };
    drawPhoto(light.renderer, input({ ...s, sparkWeight: 0 }), outCanvas());
    drawPhoto(heavy.renderer, input({ ...s, sparkWeight: 1 }), outCanvas());
    const ys = (sc: THREE.Scene) => {
      const p = (extras(sc)[0] as THREE.Points).geometry.getAttribute('position');
      let sum = 0;
      for (let i = 0; i < p.count; i++) sum += p.getY(i);
      return sum;
    };
    expect(ys(heavy.scene())).toBeLessThan(ys(light.scene()));
  });

  it('are left out when the configuration flies no motor', () => {
    const { renderer, scene } = fakeRenderer();
    drawPhoto(renderer, input(effects, { hasMotors: false }), outCanvas());
    expect(extras(scene())).toHaveLength(0);
  });

  it('skip a motor with no radius', () => {
    const { renderer, scene } = fakeRenderer();
    const flat: Piece = {
      key: 'motor-flat',
      geometry: new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.Float32BufferAttribute([0.9, 0, -0.02, 1.1, 0, -0.02, 1.1, 0, 0.02], 3),
      ),
      looks: looks('#222222'),
    };
    drawPhoto(renderer, input(effects, { pieces: [rocket()[0]!, flat] }), outCanvas());
    expect(extras(scene())).toHaveLength(0);
  });
});

describe('motion blur', () => {
  it('draws the background alone, then averages sixteen rocket draws trailing along its axis', () => {
    const { renderer, r, shots } = fakeRenderer();
    const ctx = fakeCtx();
    const sky = new THREE.Texture();
    drawPhoto(
      renderer,
      input({ backgroundType: 'TEXTURE', motionBlurred: true, motionBlurAmount: 5 }, { sky }),
      outCanvas(40, 20, ctx),
    );
    expect(shots).toHaveLength(17);
    expect(shots[0]!.bodyVisible).toBe(false);
    expect(shots[0]!.background).toBe(sky);
    const samples = shots.slice(1);
    expect(samples.every((s) => s.bodyVisible && s.background === null)).toBe(true);
    expect(samples[0]!.bodyX).toBe(0);
    // Five units of blur at 2% of the 1.1 m rocket each.
    expect(samples[15]!.bodyX).toBeCloseTo(5 * 0.02 * 1.1, 6);
    for (let i = 1; i < samples.length; i++) expect(samples[i]!.bodyX).toBeGreaterThan(samples[i - 1]!.bodyX);
    expect(r.setClearColor.mock.lastCall).toEqual([0x000000, 0]);
    const acc = made.at(-1)!;
    expect(acc.canvas.width).toBe(40);
    expect(acc.canvas.height).toBe(20);
    expect(acc.ctx!.globalCompositeOperation).toBe('lighter');
    expect(acc.ctx!.globalAlpha).toBeCloseTo(1 / 16, 9);
    expect(acc.ctx!.drawImage).toHaveBeenCalledTimes(16);
    expect(ctx.drawImage).toHaveBeenNthCalledWith(1, r.domElement, 0, 0);
    expect(ctx.drawImage).toHaveBeenNthCalledWith(2, acc.canvas, 0, 0);
  });

  it('stops after the background when the blur canvas gives no 2D context', () => {
    const { renderer, shots } = fakeRenderer();
    const ctx = fakeCtx();
    nextCtx = () => null;
    drawPhoto(renderer, input({ motionBlurred: true, motionBlurAmount: 5 }), outCanvas(40, 20, ctx));
    expect(shots).toHaveLength(1);
    expect(ctx.drawImage).toHaveBeenCalledTimes(1);
  });

  it('draws once when the blur amount is zero', () => {
    const { renderer, shots } = fakeRenderer();
    drawPhoto(renderer, input({ motionBlurred: true, motionBlurAmount: 0 }), outCanvas());
    expect(shots).toHaveLength(1);
    expect(shots[0]!.bodyVisible).toBe(true);
  });
});
