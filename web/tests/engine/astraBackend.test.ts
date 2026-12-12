import { afterEach, describe, expect, it, vi } from 'vitest';
import { KERNEL_IMPORTS } from '../../src/engine/vendor/astra/kernel';
import type { RocketTree, SimulationOptions } from '../../src/engine/types';
import { astraKernelBytes } from '../testing/astraKernel';

const bytes = astraKernelBytes();
const wasmResponse = () => new Response(bytes, { headers: { 'content-type': 'application/wasm' } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const tree = {
  components: [
    {
      type: 'stage',
      id: 's',
      children: [
        { type: 'nosecone', id: 'n', length: 0.1, aftRadius: 0.02 },
        {
          type: 'bodytube',
          id: 't',
          length: 0.3,
          outerRadius: 0.02,
          children: [
            { type: 'fairing', id: 'f' },
            { type: 'trapezoidfinset', id: 'fins' },
          ],
        },
      ],
    },
  ],
} as RocketTree;

async function loadedBackend() {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(wasmResponse())),
  );
  const mod = await import('../../src/engine/backends/astra');
  await mod.astraBackend.load();
  return mod;
}

describe('astra backend', () => {
  it('fetches the kernel once per page or worker, streamed from the served file', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(wasmResponse()));
    vi.stubGlobal('fetch', fetchSpy);
    const { loadAstraKernel, astraBackend } = await import('../../src/engine/backends/astra');
    expect(astraBackend.ready()).toBe(false);
    const [a, b] = await Promise.all([loadAstraKernel(), astraBackend.load()]);
    expect(b).toBe('astra');
    expect(await loadAstraKernel()).toBe(a);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String((fetchSpy.mock.calls[0] as unknown[])[0])).toMatch(/engine\/astra-kernel\.wasm$/);
    expect(astraBackend.ready()).toBe(true);
  });

  it('forgets a failed load so the next one tries again', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(new Response('gone', { status: 404 }))
      .mockResolvedValueOnce(wasmResponse());
    vi.stubGlobal('fetch', fetchSpy);
    const { loadAstraKernel } = await import('../../src/engine/backends/astra');
    await expect(loadAstraKernel()).rejects.toThrow('404');
    await expect(loadAstraKernel()).resolves.toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('drops a kernel that trapped and loads a fresh one, which designs built before the trap fly on', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(wasmResponse()));
    vi.stubGlobal('fetch', fetchSpy);
    // The first kernel traps for real on its standard pressure: astra_design_call told to read past memory's end.
    const module = new WebAssembly.Module(bytes);
    const real = (await WebAssembly.instantiate(module, KERNEL_IMPORTS)).exports as Record<string, unknown>;
    const call = real.astra_design_call as (handle: number, ptr: number, len: number) => number;
    const exports = { ...real, astra_standard_pressure: () => call(0, 0xffff_fff0, 64) };
    vi.spyOn(WebAssembly, 'instantiateStreaming').mockResolvedValueOnce({
      module,
      instance: { exports } as unknown as WebAssembly.Instance,
    });
    const { astraBackend, loadAstraKernel } = await import('../../src/engine/backends/astra');
    await astraBackend.load();
    const design = astraBackend.build(tree);
    expect(() => astraBackend.standardPressurePa(0)).toThrow(/trapped/);
    expect(astraBackend.ready()).toBe(false);
    // The fresh load started when the kernel trapped.
    await loadAstraKernel();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(astraBackend.ready()).toBe(true);
    expect(astraBackend.standardPressurePa(0)).toBeCloseTo(101_325, 6);
    expect(design.staticInfo().cna).toBeGreaterThan(2);
    vi.restoreAllMocks();
  });

  it('answers the static and aerodynamic reads from astra alone, the fairing included', async () => {
    const { astraBackend } = await loadedBackend();
    const d = astraBackend.build(tree);
    expect(d.componentInfo('f').mass).toBeGreaterThan(0);
    expect(d.componentMasses().length).toBeGreaterThan(0);
    const info = d.staticInfo();
    expect(info.cp).toBeGreaterThan(info.cg);
    expect(info.cna).toBeGreaterThan(2);
    const sweep = d.aeroSweep({ machMin: 0.25, machMax: 2, machStep: 0.25 });
    expect(sweep.machs).toHaveLength(8);
    expect(sweep.powerOff.total.every((cd) => cd > 0)).toBe(true);
    expect(sweep.components.map((c) => c.key)).toContain('fins');
    expect(d.worstThetaDeg()).toBeGreaterThanOrEqual(0);
  });

  it("answers simulate with OpenRocket's FlightResult, astra's own stop reasons left out", async () => {
    const { astraBackend } = await loadedBackend();
    const d = astraBackend.build(tree);
    // No motor: the flight aborts at once, as OpenRocket's does.
    const r = d.simulate({ railExitMinSpeed: 10 });
    expect(Object.keys(r)).toEqual(['summary', 'warnings', 'warningTexts', 'events', 'series']);
    expect(r.events.map((e) => e.type)).toContain('SIM_ABORT');
    expect(r.summary.railLengthNeeded).toBeNull();
    // The abort's point is stored after the last step's listeners, so an expression records nothing, as OpenRocket's.
    const withExpression = d.simulate({ expressions: [{ symbol: 'x', name: 'x', unit: '', expression: 't' }] });
    expect(withExpression.expressions).toEqual([]);
    expect(Object.keys(withExpression.series).filter((k) => k.startsWith('$'))).toEqual([]);
  });

  it('answers every contract read itself, throwing AstraNotImplemented for none', async () => {
    const { astraBackend } = await loadedBackend();
    // From the module graph the backend just loaded, so `instanceof` compares the class it throws.
    const { AstraNotImplemented } = await import('../../src/engine/vendor/astra/design');
    const d = astraBackend.build(tree);
    const curve: [number, number][] = [
      [0, 0],
      [0.1, 20],
      [0.5, 15],
      [1, 10],
      [1.2, 0],
    ];
    const reads: Record<string, () => unknown> = {
      staticInfo: () => d.staticInfo(),
      componentInfo: () => d.componentInfo('t'),
      componentMasses: () => d.componentMasses(),
      stageFigures: () => d.stageFigures(),
      aeroSweep: () => d.aeroSweep({ machMin: 0.5, machMax: 1, machStep: 0.5 }),
      worstThetaDeg: () => d.worstThetaDeg(),
      simulate: () => d.simulate(),
      runBatch: () => astraBackend.runBatch(d, { samples: [{}], metrics: ['maxAltitude'] }),
      checkExpressions: () => astraBackend.checkExpressions([]),
      standardPressurePa: () => astraBackend.standardPressurePa(0),
      motorSimilarity: () => astraBackend.motorSimilarity(curve, curve),
      motorStatistics: () => astraBackend.motorStatistics(curve),
    };
    for (const [name, read] of Object.entries(reads)) {
      let thrown: unknown = null;
      try {
        read();
      } catch (e) {
        thrown = e;
      }
      expect(thrown instanceof AstraNotImplemented, name).toBe(false);
    }
    expect(astraBackend.motorSimilarity(curve, curve)).toBe(1);
    // A curve OpenRocket cannot read: similarity fails with its message, statistics has no answer.
    expect(() => astraBackend.motorSimilarity([[0, 1]], curve)).toThrow(
      'motor curve a: times/thrusts must be the same length and at least 2',
    );
    expect(astraBackend.motorStatistics([[0, 1]])).toBeNull();
  });

  it('answers the motor reads with null before the kernel loads, as OpenRocket does before it is ready', async () => {
    const { astraBackend } = await import('../../src/engine/backends/astra');
    expect(
      astraBackend.motorStatistics([
        [0, 0],
        [1, 1],
      ]),
    ).toBeNull();
    expect(
      astraBackend.motorSimilarity(
        [
          [0, 0],
          [1, 1],
        ],
        [
          [0, 0],
          [1, 1],
        ],
      ),
    ).toBeNull();
  });

  it('runs a batch in the kernel, each sample its own flight, and fails a voided design per sample', async () => {
    const { astraBackend } = await loadedBackend();
    const d = astraBackend.build(tree);
    const request = {
      samples: [{ windAverage: 2 }, { stepper: 'rk9' as never }, { railExitMinSpeed: 10 }],
      metrics: ['maxAltitude', 'flightTime'] as const,
    };
    const out = astraBackend.runBatch(d, request);
    const flown = (options: SimulationOptions) => {
      const { maxAltitude, flightTime } = d.simulate(options).summary;
      return { figures: { maxAltitude, flightTime } };
    };
    // The bad stepper fails as simulate does, and the rest still fly.
    expect(out).toEqual([
      flown({ windAverage: 2 }),
      { error: 'Unknown stepper: rk9 (expected rk4 or rk6)' },
      flown({ railExitMinSpeed: 10 }),
    ]);
    expect(() => astraBackend.runBatch({} as never, request)).toThrow(/only on a design astra built/);
    astraBackend.reset();
    expect(astraBackend.runBatch(d, request)).toEqual(
      request.samples.map(() => ({ error: 'This astra design was built before the last reset' })),
    );
  });

  it('keeps a known length unit and ignores one OpenRocket does not know', async () => {
    const { astraBackend } = await loadedBackend();
    astraBackend.setLengthUnit('in');
    astraBackend.setLengthUnit('furlong');
    expect(astraBackend.lengthUnit()).toBe('in');
    astraBackend.setLengthUnit('cm');
  });

  it('applies the aerodynamic model default to designs built after it, and voids designs on reset', async () => {
    const { astraBackend } = await loadedBackend();
    const plain = astraBackend.build(tree).staticInfo();
    astraBackend.setAeroModelDefault('mmrocket');
    const kbf = astraBackend.build(tree);
    astraBackend.setAeroModelDefault('openrocket');
    const set = astraBackend.build(tree);
    set.setAeroModel('mmrocket');
    expect(kbf.staticInfo()).toEqual(set.staticInfo());
    expect(kbf.staticInfo().cna).not.toBe(plain.cna);
    // Back to OpenRocket's model: every replacement off again.
    set.setAeroModel('openrocket');
    expect(set.staticInfo()).toEqual(plain);
    astraBackend.reset();
    expect(() => kbf.staticInfo()).toThrow('before the last reset');
  });
});
