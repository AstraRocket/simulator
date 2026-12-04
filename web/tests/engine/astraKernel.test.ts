import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  KERNEL_IMPORTS,
  loadKernel,
  KernelLayoutMismatch,
  writeStruct,
  type AstraKernel,
  type ModelHeaderValues,
} from '../../../engine-astra/ts/kernel';
import {
  LAYOUT_VERSION,
  MODEL_MAGIC,
  ModelHeader,
  STATUS_OK,
  STATUS_TOO_SHORT,
} from '../../../engine-astra/ts/layout.generated';

// The committed build (engine-astra: `npm run build`), the bytes the app will serve.
const bytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));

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
