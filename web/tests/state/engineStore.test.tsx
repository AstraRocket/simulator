// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { KERNEL_IMPORTS } from '../../../engine-astra/ts/kernel';
import type { RocketTree } from '../../src/engine/types';
import { renderWithProviders } from '../testing/renderWithProviders';
import i18n from '../../src/i18n';

// From the path, not a URL: jsdom's URL is not Node's, and fileURLToPath refuses it.
const bytes = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'engine', 'astra-kernel.wasm'),
);
const wasmResponse = () => new Response(bytes, { headers: { 'content-type': 'application/wasm' } });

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
          children: [{ type: 'trapezoidfinset', id: 'fins' }],
        },
      ],
    },
  ],
} as RocketTree;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
  localStorage.clear();
});

describe('the engine store, when the astra kernel traps on the main thread', () => {
  it('waits for the reload, fails with Retry when it fails, and recovers on Retry; reads in between say why', async () => {
    // Three fetches: the kernel that traps, a reload that fails, and Retry's load.
    const fetchSpy = vi
      .fn()
      .mockImplementationOnce(() => Promise.resolve(wasmResponse()))
      .mockImplementationOnce(() => Promise.resolve(new Response('gone', { status: 404 })))
      .mockImplementationOnce(() => Promise.resolve(wasmResponse()));
    vi.stubGlobal('fetch', fetchSpy);
    // The first kernel traps for real on its standard pressure: astra_check_model told to write past memory's end.
    const module = new WebAssembly.Module(bytes);
    const real = (await WebAssembly.instantiate(module, KERNEL_IMPORTS)).exports as Record<string, unknown>;
    const checkModel = real.astra_check_model as (model: number, len: number, out: number) => number;
    const exports = { ...real, astra_standard_pressure: () => checkModel(0, 0, 0xffff_fff0) };
    vi.spyOn(WebAssembly, 'instantiateStreaming').mockResolvedValueOnce({
      module,
      instance: { exports } as unknown as WebAssembly.Instance,
    });
    // The page's engine choice is read once per module load, so the modules load after it is stored.
    localStorage.setItem((await import('../../src/engine/backend')).ENGINE_PREF_KEY, 'astra');
    vi.resetModules();
    const { engine } = await import('../../src/engine/backend');
    const { AstraKernelUnavailable } = await import('../../src/engine/backends/astra');
    const { useEngineStore } = await import('../../src/state/engineStore');
    const { EngineNotice } = await import('../../src/components/layout/EngineNotice');

    useEngineStore.getState().start();
    await vi.waitFor(() => expect(useEngineStore.getState().phase).toBe('ready'));
    expect(useEngineStore.getState().backend).toBe('astra');
    const design = engine().build(tree);
    const cna = design.staticInfo().cna;

    expect(() => engine().standardPressurePa(0)).toThrow(/trapped/);
    // A read while the kernel is gone names that, not a read astra does not implement.
    let thrown: unknown = null;
    try {
      design.staticInfo();
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(AstraKernelUnavailable);
    expect((thrown as Error).message).not.toMatch(/does not implement/);
    expect((thrown as Error).message).toMatch(/kernel is not loaded/);

    // The store follows the reload the trap started, and its failure ends it `failed`, with the reason and Retry.
    await vi.waitFor(() => expect(useEngineStore.getState().phase).toBe('failed'));
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(useEngineStore.getState().error).toMatch(/404/);
    expect(useEngineStore.getState().needsReload).toBe(false);
    expect(() => design.staticInfo()).toThrow(AstraKernelUnavailable);

    renderWithProviders(<EngineNotice />);
    expect(screen.getByText(/404/)).toBeTruthy();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: i18n.t('engine.retry') }));
    });
    await vi.waitFor(() => expect(useEngineStore.getState().phase).toBe('ready'));
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole('button')).toBeNull();
    expect(engine().standardPressurePa(0)).toBeCloseTo(101_325, 6);
    // The design built before the trap reads the fresh kernel.
    expect(design.staticInfo().cna).toBe(cna);
  });
});
