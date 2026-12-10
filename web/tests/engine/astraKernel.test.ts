// The astra loader (engine-astra/ts/kernel.ts, vendored): what it requires of a kernel, how it moves JSON and answers
// across kernel memory, frees what it allocates, and handles a kernel that could not allocate or trapped.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  KERNEL_IMPORTS,
  KernelOutOfMemory,
  KernelTrapped,
  loadKernel,
  type AstraKernel,
} from '../../src/engine/vendor/astra/kernel';
import type { RocketTree } from '../../src/engine/types';
import { astraKernelBytes } from '../testing/astraKernel';

// The committed build (engine-astra: `npm run build`), the bytes the app will serve.
const bytes = astraKernelBytes();

const ROCKET: RocketTree = {
  name: 'Test',
  components: [
    {
      type: 'stage',
      id: 'stage',
      name: 'Sustainer',
      children: [
        { type: 'nosecone', id: 'nose', length: 0.1, aftRadius: 0.0125, thickness: 0.002 },
        { type: 'bodytube', id: 'tube', length: 0.3, outerRadius: 0.0125, thickness: 0.001 },
      ],
    },
  ],
};

let kernel: AstraKernel;
beforeAll(async () => {
  kernel = await loadKernel(bytes);
});

afterEach(() => vi.restoreAllMocks());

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

describe('astra kernel', () => {
  it('loads from a compiled module as well as from bytes', async () => {
    const fromModule = await loadKernel(new WebAssembly.Module(bytes));
    expect(fromModule.call('isLengthUnit', ['cm'])).toBe(true);
    expect(fromModule.standardPressure(0)).toBe(101325);
  });

  it("answers a design's reads, and refuses with the kernel's message", () => {
    const d = kernel.designNew(ROCKET, 'cm');
    try {
      expect(typeof kernel.designCall(d, 'worstThetaDeg', [0.3, 0])).toBe('number');
      expect(() => kernel.designCall(d, 'noSuchRead', [])).toThrow('noSuchRead');
      expect(() => kernel.call('noSuchHelper', [])).toThrow('noSuchHelper');
    } finally {
      kernel.designFree(d);
    }
  });

  it('holds a design until it is freed, and frees what each call allocates', () => {
    const before = kernel.designCount();
    const d = kernel.designNew(ROCKET, 'cm');
    expect(kernel.designCount()).toBe(before + 1);
    kernel.designCall(d, 'componentMasses', []);
    const memory = kernel.memoryBytes();
    for (let i = 0; i < 2000; i++) {
      kernel.designCall(d, 'componentMasses', []);
      expect(() => kernel.designCall(d, 'noSuchRead', [])).toThrow();
    }
    for (let i = 0; i < 2000; i++) kernel.designFree(kernel.designNew(ROCKET, 'cm'));
    expect(kernel.memoryBytes()).toBe(memory);
    kernel.designFree(d);
    expect(kernel.designCount()).toBe(before);
  });
});

describe('astra kernel failures', () => {
  it('answers a size no allocation can have with a null pointer, not a trap', async () => {
    const { real } = await instrumented();
    expect(real.astra_alloc!(0xffff_fff0)).toBe(0);
  });

  it('throws on memory the kernel could not hand out, freeing nothing and calling nothing', async () => {
    const { module, calls } = await instrumented(() => ({ astra_alloc: () => 0 }));
    const k = await loadKernel(module);
    expect(() => k.call('isLengthUnit', ['cm'])).toThrow(KernelOutOfMemory);
    expect(calls.astra_free).toBeUndefined();
    expect(calls.astra_call).toBeUndefined();
  });

  it('marks a kernel that trapped dead: that call and every later one throw, and nothing is freed into it', async () => {
    // A real trap in the committed build: astra_call told to read its request past the end of memory.
    const { module, calls } = await instrumented((real) => ({
      astra_call: () => real.astra_call!(0xffff_fff0, 64),
    }));
    const onTrap = vi.fn();
    const k = await loadKernel(module, { onTrap });
    const trapped = (() => {
      try {
        k.call('isLengthUnit', ['cm']);
      } catch (e) {
        return e;
      }
      return null;
    })();
    expect(trapped).toBeInstanceOf(KernelTrapped);
    expect((trapped as KernelTrapped).trap).toBeInstanceOf(WebAssembly.RuntimeError);
    expect(onTrap).toHaveBeenCalledExactlyOnceWith(trapped);
    expect(k.dead()).toBe(true);
    const entered = { ...calls };
    expect(entered.astra_free).toBeUndefined();
    expect(() => k.designNew(ROCKET, 'cm')).toThrow(KernelTrapped);
    expect(() => k.standardPressure(0)).toThrow(KernelTrapped);
    expect(calls).toEqual(entered);
    expect(onTrap).toHaveBeenCalledOnce();
    // A fresh kernel is whole.
    vi.restoreAllMocks();
    const fresh = await loadKernel(bytes);
    expect(fresh.call('isLengthUnit', ['cm'])).toBe(true);
  });

  it('refuses a kernel that predates the loader', async () => {
    const module = new WebAssembly.Module(bytes);
    const real = await WebAssembly.instantiate(module, KERNEL_IMPORTS);
    const exports = { ...real.exports, astra_design_call: undefined };
    vi.spyOn(WebAssembly, 'instantiate').mockResolvedValue({ exports } as unknown as WebAssembly.Instance);
    await expect(loadKernel(module)).rejects.toThrow('astra_design_call');
  });
});
