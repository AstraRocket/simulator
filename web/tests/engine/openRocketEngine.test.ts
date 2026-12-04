import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { STORAGE_PREFIX, nsKey } from '../../src/services/storage/storageKeys';
import {
  OpenRocketDesign,
  __setEngineForTests,
  sanitizeSeries,
} from '../../src/engine/backends/openrocket/openRocketEngine';
import {
  ENGINE_PREF_KEY,
  SELECTABLE_BACKENDS,
  backendPref,
  engine,
  parseBackendPref,
  storeBackendPref,
} from '../../src/engine/backend';
import { astraBackend } from '../../src/engine/backends/astra';
import { PLUGGED_DELAY, type FlightSeries, type MotorSpec, type RocketTree } from '../../src/engine/types';

function stub() {
  const calls: Record<string, unknown[][]> = {};
  const rec =
    (name: string, ret: unknown) =>
    (...args: unknown[]): never => {
      (calls[name] ??= []).push(args);
      return ret as never;
    };
  const empty = JSON.stringify({ machs: [], hasNozzle: false, components: [] });
  return {
    calls,
    api: {
      buildRocket: rec('buildRocket', 1),
      reset: rec('reset', undefined),
      setMotorById: rec('setMotorById', undefined),
      getAeroSweep: rec('getAeroSweep', empty),
      simulateJson: rec('simulateJson', JSON.stringify({ summary: {}, branches: [] })),
      getStaticInfo: rec('getStaticInfo', JSON.stringify({ length: 1 })),
      getComponentMasses: rec('getComponentMasses', '[]'),
    },
  };
}

const motor = (over: Partial<MotorSpec> = {}): MotorSpec =>
  ({
    designation: 'C6',
    diameter: 0.018,
    length: 0.07,
    cgX: 0.035,
    ejectionDelay: 5,
    times: [0, 1, 2],
    thrusts: [0, 6, 0],
    masses: [0.024, 0.018, 0.012],
    ...over,
  }) as MotorSpec;

let s: ReturnType<typeof stub>;
beforeEach(() => {
  s = stub();
  __setEngineForTests(s.api);
});
afterEach(() => __setEngineForTests(null));

const design = () => OpenRocketDesign.buildTree({ components: [] } as unknown as RocketTree);

describe('assertFiniteCurve: the motor curve', () => {
  it('names the motor when a sample is non-finite', () => {
    for (const bad of [{ masses: [0.024, NaN, 0.012] }, { thrusts: [0, NaN, 0] }, { times: [0, NaN, 2] }]) {
      expect(() => design().setMotorById('mount', motor(bad))).toThrow(/C6/);
    }
  });

  it('rejects a curve that ends at a negative mass', () => {
    expect(() => design().setMotorById('mount', motor({ masses: [0.024, 0.01, -0.001] }))).toThrow(/C6/);
  });
});

describe('assertFiniteCurve: the scalars', () => {
  it.each([
    ['diameter', 'errors.motorCurve.whatDiameter'],
    ['length', 'errors.motorCurve.whatLength'],
    ['cgX', 'errors.motorCurve.whatCg'],
  ] as const)('rejects a non-finite %s', (field, what) => {
    expect(() => design().setMotorById('mount', motor({ [field]: NaN }))).toThrow(
      expect.objectContaining({ key: 'errors.motorCurve.notFinite', values: { motor: 'C6', what: { key: what } } }),
    );
  });

  it('rejects a non-positive diameter or length', () => {
    expect(() => design().setMotorById('mount', motor({ diameter: 0 }))).toThrow(/C6/);
    expect(() => design().setMotorById('mount', motor({ length: -1 }))).toThrow(/C6/);
  });

  it('rejects a NaN ejection delay', () => {
    expect(() => design().setMotorById('mount', motor({ ejectionDelay: NaN }))).toThrow(/C6/);
  });

  it('accepts a good motor and passes it straight through', () => {
    design().setMotorById('mount', motor());
    expect(s.calls.setMotorById).toHaveLength(1);
  });
});

describe('toKernelDelay', () => {
  it('maps the stored plugged sentinel to the kernel Infinity', () => {
    // Infinity does not survive JSON, so the app stores a finite sentinel.
    design().setMotorById('mount', motor({ ejectionDelay: PLUGGED_DELAY }));
    const args = s.calls.setMotorById![0]!;
    expect(args[args.length - 1]).toBe(Infinity);
  });

  it('leaves an ordinary delay alone', () => {
    design().setMotorById('mount', motor({ ejectionDelay: 5 }));
    const args = s.calls.setMotorById![0]!;
    expect(args[args.length - 1]).toBe(5);
  });
});

describe('aeroSweep options', () => {
  it('sends the documented defaults when the caller passes nothing', () => {
    design().aeroSweep();
    const sent = JSON.parse(s.calls.getAeroSweep![0]![1] as string);
    expect(sent).toMatchObject({
      machMin: 0.05,
      machMax: 3.0,
      machStep: 0.05,
      aoaDeg: 0,
      thetaDeg: 0,
      rollRate: 0,
    });
  });

  it('passes a zero through instead of substituting the default', () => {
    // `??`, not `||`.
    design().aeroSweep({ machMin: 0, aoaDeg: 0, machMax: 1 });
    const sent = JSON.parse(s.calls.getAeroSweep![0]![1] as string);
    expect(sent.machMin).toBe(0);
    expect(sent.machMax).toBe(1);
  });
});

describe('error envelopes', () => {
  it('throws the kernel message rather than casting past it', () => {
    __setEngineForTests({ ...s.api, getStaticInfo: () => JSON.stringify({ error: 'bad geometry' }) });
    expect(() => design().staticInfo()).toThrow(/bad geometry/);
  });

  it('throws the kernel message from a failed sweep', () => {
    __setEngineForTests({ ...s.api, getAeroSweep: () => JSON.stringify({ error: 'no fins' }) });
    expect(() => design().aeroSweep()).toThrow(/no fins/);
  });

  it('throws rather than handing back an error object shaped like a mass list', () => {
    __setEngineForTests({
      ...s.api,
      getComponentMasses: () => JSON.stringify({ error: 'no configuration selected' }),
    });
    expect(() => design().componentMasses()).toThrow(/no configuration selected/);
  });

  it('returns the mass rows when the kernel succeeds', () => {
    __setEngineForTests({ ...s.api, getComponentMasses: () => JSON.stringify([{ key: 'a', name: 'Nose' }]) });
    expect(design().componentMasses()).toHaveLength(1);
  });
});

describe('the engine must be initialized', () => {
  it('says so instead of throwing on null', () => {
    __setEngineForTests(null);
    expect(() => design()).toThrow(expect.objectContaining({ key: 'errors.engine.notReady' }));
    vi.restoreAllMocks();
  });
});

describe('assertFiniteCurve: the curve is read in lockstep', () => {
  it('rejects arrays of differing length before the kernel indexes off the end', () => {
    expect(() => design().setMotorById('mount', motor({ masses: [0.024, 0.018] }))).toThrow(/C6.*length/i);
    expect(() => design().setMotorById('mount', motor({ thrusts: [0, 6] }))).toThrow(/C6.*length/i);
    expect(() => design().setMotorById('mount', motor({ times: [0, 1, 2, 3] }))).toThrow(/C6.*length/i);
  });

  it('rejects times that run backwards, which would subtract impulse', () => {
    expect(() => design().setMotorById('mount', motor({ times: [0, 2, 1] }))).toThrow(/C6.*backwards/i);
  });

  it('allows a repeated time, which is a legitimate step change in thrust', () => {
    expect(() => design().setMotorById('mount', motor({ times: [0, 1, 1] }))).not.toThrow();
  });
});

describe('a design does not outlive the engine that built it', () => {
  it('refuses every accessor by name once the engine has been reset', async () => {
    const d = design();
    expect(() => d.staticInfo()).not.toThrow();

    const { resetEngine, StaleDesignError } = await import('../../src/engine/backends/openrocket/openRocketEngine');
    resetEngine();

    expect(() => d.staticInfo()).toThrow(StaleDesignError);
    expect(() => d.componentMasses()).toThrow(/reset/i);
    expect(() => d.aeroSweep()).toThrow(/reset/i);
    expect(() => d.setMotorById('mount', motor())).toThrow(/reset/i);
  });

  it('leaves a design built AFTER the reset working', async () => {
    const { resetEngine } = await import('../../src/engine/backends/openrocket/openRocketEngine');
    resetEngine();
    expect(() => design().staticInfo()).not.toThrow();
  });

  it('treats swapping the engine as a reset, since the handles mean nothing to it', () => {
    const d = design();
    __setEngineForTests({ ...s.api });
    expect(() => d.staticInfo()).toThrow(/reset/i);
  });
});

describe('simulate() sanitizes the named series at the boundary', () => {
  it("turns the wire's nulls (NaN / Infinity on the Java side) into NaN in the number[] series", () => {
    const s = stub();
    const simulateJson = () =>
      JSON.stringify({
        summary: {},
        events: [],
        series: { time: [0, 1, 2], altitude: [0, null, 5], stability: [null, 1.2, 1.3], Pl: [null, 2] },
        branches: [{ name: 'Booster', events: [], series: { time: [0], velocity: [null] } }],
      });
    __setEngineForTests({ ...s.api, simulateJson } as never);
    const r = OpenRocketDesign.buildTree({ components: [] } as unknown as RocketTree).simulate();
    // NaN, not null, so number[] consumers stay safe and `Number.isFinite` filters it.
    expect(r.series.altitude).toEqual([0, NaN, 5]);
    expect(r.series.stability).toEqual([NaN, 1.2, 1.3]);
    expect(r.series.time).toEqual([0, 1, 2]);
    expect(r.series['Pl']).toEqual([null, 2]);
    expect(r.branches![0]!.series.velocity).toEqual([NaN]);
  });

  it('leaves a series the kernel did not send absent', () => {
    const out = sanitizeSeries({ time: [1] } as unknown as FlightSeries);
    expect(out.altitude).toBeUndefined();
    expect(out.time).toEqual([1]);
  });
});

describe('backendPref', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is auto with no page location or storage (a worker, SSR, tests)', () => {
    expect(backendPref()).toBe('auto');
  });

  it('reads the namespaced key only; the address never picks the engine', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null });
    vi.stubGlobal('location', { search: '?engine=astra' });
    expect(backendPref()).toBe('auto');
    store.set(ENGINE_PREF_KEY, 'or-js');
    expect(backendPref()).toBe('or-js');
    expect(ENGINE_PREF_KEY).toBe(nsKey('engine'));
    expect(ENGINE_PREF_KEY.startsWith(`${STORAGE_PREFIX}:`)).toBe(true);
    vi.stubGlobal('location', { search: '?engine=or-wasm' });
    expect(backendPref()).toBe('or-js');
  });

  it('reads the names from before astra as aliases', () => {
    const store = new Map<string, string>([[ENGINE_PREF_KEY, 'js']]);
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null });
    expect(backendPref()).toBe('or-js');
    store.set(ENGINE_PREF_KEY, 'wasm');
    expect(backendPref()).toBe('or-wasm');
  });

  it('refuses a name it does not know', () => {
    expect(parseBackendPref('bogus')).toBeNull();
    expect(parseBackendPref('')).toBeNull();
    expect(parseBackendPref(null)).toBeNull();
    expect(parseBackendPref('auto')).toBe('auto');
  });

  it('reads astra, and compare only in a development build', () => {
    expect(parseBackendPref('astra')).toBe('astra');
    expect(import.meta.env.DEV).toBe(true);
    expect(parseBackendPref('compare')).toBe('compare');
  });

  it('offers auto, both OpenRocket builds and astra in Settings, never compare, with auto first', () => {
    expect(SELECTABLE_BACKENDS).toEqual(['auto', 'or-wasm', 'or-js', 'astra']);
  });

  it('stores the Settings choice under the key backendPref reads', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    expect(storeBackendPref('astra')).toBe(true);
    expect(store.get(ENGINE_PREF_KEY)).toBe('astra');
    expect(backendPref()).toBe('astra');
  });

  it('reports a blocked store as not stored', () => {
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(storeBackendPref('astra')).toBe(false);
  });
});

describe('engine() selection', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('hands every call to astra for the astra preference', async () => {
    const astraLoad = vi.spyOn(astraBackend, 'load').mockResolvedValue('astra');
    const astraReady = vi.spyOn(astraBackend, 'ready').mockReturnValue(true);
    try {
      await expect(engine().load(undefined, 'astra')).resolves.toBe('astra');
      expect(astraLoad).toHaveBeenCalledTimes(1);
      expect(engine().ready()).toBe(true);
      expect(astraReady).toHaveBeenCalled();
    } finally {
      astraLoad.mockRestore();
      astraReady.mockRestore();
    }
  });
});
