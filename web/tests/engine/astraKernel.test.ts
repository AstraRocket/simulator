import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  KERNEL_IMPORTS,
  loadKernel,
  KernelLayoutMismatch,
  KernelOutOfMemory,
  KernelRefused,
  KernelTrapped,
  writeStruct,
  type AstraKernel,
  type ModelHeaderValues,
  type ReplayRow,
} from '../../../engine-astra/ts/kernel';
import {
  FlightRow,
  LAYOUT_VERSION,
  MODEL_MAGIC,
  ModelHeader,
  STATUS_OK,
  STATUS_TOO_SHORT,
} from '../../../engine-astra/ts/layout.generated';

// The committed build (engine-astra: `npm run build`), the bytes the app will serve.
const bytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));
/** A flight's buffers the kernel's native golden flies (engine-astra/kernel/tests/flights). */
const recorded = (name: string) =>
  new Uint8Array(
    readFileSync(fileURLToPath(new URL(`../../../engine-astra/kernel/tests/flights/${name}`, import.meta.url))),
  );

let kernel: AstraKernel;
beforeAll(async () => {
  kernel = await loadKernel(bytes);
});

afterEach(() => vi.restoreAllMocks());

const header = (over: Partial<ModelHeaderValues> = {}): ModelHeaderValues => ({
  componentCount: 0,
  stageCount: 1,
  referenceLength: 1,
  referenceArea: 1,
  instanceCount: 0,
  bodyCount: 0,
  finCount: 0,
  tubeFinCount: 0,
  modelCount: 0,
  perfectFinish: 0,
  partCount: 0,
  lugCount: 0,
  buttonCount: 0,
  poolCount: 0,
  lengthAerodynamic: 1,
  bodyFrictionCorrection: 1,
  stageEntryCount: 0,
  motorCount: 0,
  placementCount: 0,
  massBodyCount: 0,
  recoveryCount: 0,
  dampingFinCount: 0,
  dampingLength: 0,
  dampingDiameter: 0,
  dampingForeX: 0,
  dampingAftX: 0,
  tumbleFinArea: 0,
  tumbleBodyArea: 0,
  stageSetCount: 0,
  warningCount: 0,
  launchCgX: 0,
  flags: 0,
  topStage: 0,
  guideOverhang: 0,
  controlFinRow: 0xffffffff,
  reserved: 0,
  ...over,
});

/** A model buffer holding only its header. */
function emptyModel(over: Partial<ModelHeaderValues> = {}): Uint8Array {
  const model = new Uint8Array(ModelHeader.size);
  writeStruct(new DataView(model.buffer), 0, ModelHeader, {
    ...header(over),
    magic: MODEL_MAGIC,
    layoutVersion: LAYOUT_VERSION,
  });
  return model;
}

describe('astra kernel', () => {
  it('was built for the layout the front end was generated from', () => {
    expect(kernel.layoutVersion()).toBe(LAYOUT_VERSION);
  });

  it('reads back a model header exactly as written, through kernel memory', () => {
    const written = header({
      componentCount: 12,
      stageCount: 3,
      referenceLength: 0.0762,
      referenceArea: Math.PI * 0.0381 ** 2,
      instanceCount: 30,
      bodyCount: 4,
      finCount: 2,
      tubeFinCount: 1,
    });
    const {
      componentCount,
      stageCount,
      referenceLength,
      referenceArea,
      instanceCount,
      bodyCount,
      finCount,
      tubeFinCount,
    } = written;
    const readBack = {
      componentCount,
      stageCount,
      referenceLength,
      referenceArea,
      instanceCount,
      bodyCount,
      finCount,
      tubeFinCount,
    };
    expect(kernel.checkModel(written)).toEqual({ status: STATUS_OK, layoutVersion: LAYOUT_VERSION, ...readBack });
  });

  it('loads from a compiled module as well as from bytes', async () => {
    const fromModule = await loadKernel(new WebAssembly.Module(bytes));
    expect(fromModule.checkModel(header({ componentCount: 1, referenceLength: 2, referenceArea: 3 })).status).toBe(
      STATUS_OK,
    );
  });

  it('frees what each call allocates', () => {
    kernel.checkModel(header());
    kernel.aeroForces(emptyModel(), 0.3, 0, 0);
    const before = kernel.memoryBytes();
    // 64 bytes a call leaked 100k times would be 6 MB, far past the pages the kernel starts with.
    for (let i = 0; i < 100_000; i++) kernel.checkModel(header({ componentCount: i }));
    for (let i = 0; i < 100_000; i++) kernel.aeroForces(emptyModel(), 0.3, 0, 0);
    expect(kernel.memoryBytes()).toBe(before);
  });

  it('evaluates an empty model to no CP, and refuses one shorter than its counts', () => {
    expect(kernel.aeroForces(emptyModel(), 0.3, 0, 0)).toEqual({
      status: STATUS_OK,
      instanceCount: 0,
      cp: 0,
      cna: 0,
      cn: 0,
    });
    expect(kernel.aeroForces(emptyModel({ instanceCount: 1 }), 0.3, 0, 0).status).toBe(STATUS_TOO_SHORT);
  });

  it('refuses a kernel built for another layout', async () => {
    const module = new WebAssembly.Module(bytes);
    const real = await WebAssembly.instantiate(module, KERNEL_IMPORTS);
    const exports = { ...real.exports, astra_layout_version: () => LAYOUT_VERSION + 1 };
    vi.spyOn(WebAssembly, 'instantiate').mockResolvedValue({ exports } as unknown as WebAssembly.Instance);
    await expect(loadKernel(module)).rejects.toBeInstanceOf(KernelLayoutMismatch);
  });
});

type Exported = Record<string, (...args: number[]) => number> & { memory: WebAssembly.Memory };

/** The committed kernel's own exports, with `override` in place of some; every call counted by name. */
async function instrumented(override: (real: Exported) => Partial<Exported> = () => ({})) {
  const module = new WebAssembly.Module(bytes);
  const real = (await WebAssembly.instantiate(module, KERNEL_IMPORTS)).exports as unknown as Exported;
  const calls: Record<string, number> = {};
  const counted: Record<string, unknown> = { memory: real.memory };
  for (const [name, f] of Object.entries({ ...real, ...override(real) })) {
    if (typeof f !== 'function') continue;
    counted[name] = (...args: number[]) => {
      calls[name] = (calls[name] ?? 0) + 1;
      return (f as (...a: number[]) => number)(...args);
    };
  }
  vi.spyOn(WebAssembly, 'instantiate').mockResolvedValue({ exports: counted } as unknown as WebAssembly.Instance);
  return { module, real, calls };
}

describe('astra kernel answers and failures', () => {
  it('frees each flight answer by the size the kernel stored with it, refused or flown', () => {
    const model = recorded('a-simple-model-rocket.model.bin');
    const options = recorded('a-simple-model-rocket.options.bin');
    const first = kernel.flight(model, options);
    expect(first.header.status).toBe(STATUS_OK);
    expect(() => kernel.flight(model, options.slice(0, 8))).toThrow(KernelRefused);
    const before = kernel.memoryBytes();
    for (let i = 0; i < 20; i++) expect(kernel.flight(model, options).bytes).toEqual(first.bytes);
    for (let i = 0; i < 2000; i++) expect(() => kernel.flight(model, options.slice(0, 8))).toThrow(KernelRefused);
    expect(kernel.memoryBytes()).toBe(before);
  });

  it('frees each replay answer by the size the kernel stored with it', () => {
    const options = recorded('custom-expressions-dual-parachute-deployment.options.bin');
    const row = Object.fromEntries(Object.keys(FlightRow.fields).map((f) => [f, 0])) as ReplayRow['row'];
    const rows: ReplayRow[] = Array.from({ length: 50 }, (_v, i) => ({
      row: { ...row, time: i * 0.01 },
      stored: 0xffff,
      posted: true,
      timeStep: 0.01,
    }));
    const first = kernel.replayExpressions(options, rows);
    expect(first).not.toBeNull();
    expect(first!.expressions.length).toBeGreaterThan(0);
    expect(first!.expressions.every((e) => e.length === rows.length)).toBe(true);
    const before = kernel.memoryBytes();
    for (let i = 0; i < 2000; i++) kernel.replayExpressions(options, rows);
    expect(kernel.memoryBytes()).toBe(before);
  });

  it('answers a size no allocation can have with a null pointer, not a trap', async () => {
    const { real } = await instrumented();
    expect(real.astra_alloc!(0xffff_fff0)).toBe(0);
  });

  it('throws on memory the kernel could not hand out, writing nothing and freeing nothing', async () => {
    const { module, real, calls } = await instrumented(() => ({ astra_alloc: () => 0 }));
    const k = await loadKernel(module);
    const front = new Uint8Array(real.memory.buffer, 0, ModelHeader.size).slice();
    expect(() => k.checkModel(header({ componentCount: 3 }))).toThrow(KernelOutOfMemory);
    expect(new Uint8Array(real.memory.buffer, 0, ModelHeader.size)).toEqual(front);
    expect(calls.astra_free).toBeUndefined();
    expect(calls.astra_check_model).toBeUndefined();
  });

  it('marks a kernel that trapped dead: that call and every later one throw, and nothing is freed into it', async () => {
    // A real trap in the committed build: astra_check_model told to write its answer past the end of memory.
    const { module, calls } = await instrumented((real) => ({
      astra_check_model: (model, len) => real.astra_check_model!(model, len, 0xffff_fff0),
    }));
    const onTrap = vi.fn();
    const k = await loadKernel(module, { onTrap });
    const trapped = (() => {
      try {
        k.checkModel(header());
      } catch (e) {
        return e;
      }
      return null;
    })();
    expect(trapped).toBeInstanceOf(KernelTrapped);
    expect((trapped as KernelTrapped).trap).toBeInstanceOf(WebAssembly.RuntimeError);
    expect(onTrap).toHaveBeenCalledExactlyOnceWith(trapped);
    const entered = { ...calls };
    expect(entered.astra_free).toBeUndefined();
    expect(() => k.aeroForces(emptyModel(), 0.3, 0, 0)).toThrow(KernelTrapped);
    expect(() => k.standardPressure(0)).toThrow(KernelTrapped);
    expect(calls).toEqual(entered);
    expect(onTrap).toHaveBeenCalledOnce();
    // A fresh kernel is whole.
    vi.restoreAllMocks();
    const fresh = await loadKernel(bytes);
    expect(fresh.checkModel(header({ componentCount: 2 })).componentCount).toBe(2);
  });

  it('refuses a kernel that predates the answer exports', async () => {
    const module = new WebAssembly.Module(bytes);
    const real = await WebAssembly.instantiate(module, KERNEL_IMPORTS);
    const exports = { ...real.exports, astra_free_answer: undefined };
    vi.spyOn(WebAssembly, 'instantiate').mockResolvedValue({ exports } as unknown as WebAssembly.Instance);
    await expect(loadKernel(module)).rejects.toThrow('astra_free_answer');
  });
});
