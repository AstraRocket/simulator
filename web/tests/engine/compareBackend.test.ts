import { describe, expect, it, vi } from 'vitest';
import { AstraKernelUnavailable, AstraNotImplemented } from '../../src/engine/vendor/astra/design';
import { compareBackend } from '../../src/engine/backends/compare';
import type { EngineBackend, EngineDesign } from '../../src/engine/contract';
import type { Difference } from '../../src/engine/compareResults';
import type { RocketTree } from '../../src/engine/types';
import type { ExpressionFault } from '../../src/services/flight/customExpressions';

function backend(reads: Partial<Record<keyof EngineDesign, () => unknown>>, loaded = 'or-wasm'): EngineBackend {
  return {
    load: () => Promise.resolve(loaded),
    build: () => reads as unknown as EngineDesign,
  } as Partial<EngineBackend> as EngineBackend;
}

/** A backend whose loads and settings are recorded. */
function spied(loaded: string) {
  const spies = {
    load: vi.fn(() => Promise.resolve(loaded)),
    setLengthUnit: vi.fn(),
    setAeroModelDefault: vi.fn(),
    reset: vi.fn(),
  };
  return { spies, backend: { ...backend({}), ...spies } as unknown as EngineBackend };
}

const tree = { components: [] } as RocketTree;

describe('compareBackend', () => {
  it("answers with the reference and reports the candidate's differences beyond the bands", () => {
    const reports: [string, Difference[]][] = [];
    const ref = backend({ staticInfo: () => ({ cg: 0.5, cp: 0.7 }) });
    const other = backend({ staticInfo: () => ({ cg: 0.5000001, cp: 0.8 }) });
    const d = compareBackend(ref, other, [['*', { abs: 1e-6 }]], (m, diffs) => reports.push([m, diffs])).build(tree);
    expect(d.staticInfo()).toEqual({ cg: 0.5, cp: 0.7 });
    expect(reports).toEqual([['staticInfo', [{ path: 'cp', golden: 0.7, actual: 0.8 }]]]);
  });

  it('ignores kernel part keys, which differ between any two builds', () => {
    const reports: unknown[] = [];
    const ref = backend({ componentMasses: () => [{ key: 'a', name: 'Nose', mass: 1 }] });
    const other = backend({ componentMasses: () => [{ key: 'b', name: 'Nose', mass: 1 }] });
    compareBackend(ref, other, [], (...r) => reports.push(r))
      .build(tree)
      .componentMasses();
    expect(reports).toEqual([]);
  });

  it('reports a candidate that throws, and still answers', () => {
    const reports: [string, Difference[]][] = [];
    const ref = backend({ worstThetaDeg: () => 30 });
    const other = backend({
      worstThetaDeg: () => {
        throw new Error('not modeled');
      },
    });
    const d = compareBackend(ref, other, [], (m, diffs) => reports.push([m, diffs])).build(tree);
    expect(d.worstThetaDeg()).toBe(30);
    expect(reports[0]![1]).toEqual([{ path: '', golden: 30, actual: { error: 'not modeled' } }]);
  });

  it('skips a read the candidate does not implement yet, without a report', () => {
    const reports: unknown[] = [];
    const ref = backend({ aeroSweep: () => ({ rows: [] }) });
    const other = backend({
      aeroSweep: () => {
        throw new AstraNotImplemented('aeroSweep');
      },
    });
    expect(
      compareBackend(ref, other, [], (...r) => reports.push(r))
        .build(tree)
        .aeroSweep(),
    ).toEqual({ rows: [] });
    expect(reports).toEqual([]);
  });

  it('reports a read the candidate cannot answer while its kernel is not loaded, unlike one it does not implement', () => {
    const reports: [string, Difference[]][] = [];
    const ref = backend({ staticInfo: () => ({ cg: 0.5 }) });
    const unavailable = new AstraKernelUnavailable('staticInfo');
    const other = backend({
      staticInfo: () => {
        throw unavailable;
      },
    });
    const d = compareBackend(ref, other, [], (m, diffs) => reports.push([m, diffs])).build(tree);
    expect(d.staticInfo()).toEqual({ cg: 0.5 });
    expect(reports.map(([m]) => m)).toEqual(['staticInfo']);
    expect(reports[0]![1]).toContainEqual({ path: 'error', golden: undefined, actual: unavailable.message });
  });

  it('tells a listener when either backend is lost, until it unsubscribes', () => {
    const listeners: (() => void)[] = [];
    const losing = () =>
      ({
        ...backend({}),
        onLost: (l: () => void) => {
          listeners.push(l);
          return () => listeners.splice(listeners.indexOf(l), 1);
        },
      }) as EngineBackend;
    const lost = vi.fn();
    const off = compareBackend(losing(), losing(), [], () => {}).onLost(lost);
    expect(listeners).toHaveLength(2);
    listeners[1]!();
    expect(lost).toHaveBeenCalledOnce();
    off();
    expect(listeners).toHaveLength(0);
  });

  it("checks expressions on both, answering with the reference's faults", () => {
    const reports: [string, Difference[]][] = [];
    const faults = (expression: ExpressionFault['expression']) => () => [{ symbol: null, expression }];
    const ref = { ...backend({}), checkExpressions: faults(null) } as EngineBackend;
    const other = { ...backend({}), checkExpressions: faults('formula') } as EngineBackend;
    const c = compareBackend(ref, other, [], (m, diffs) => reports.push([m, diffs]));
    expect(c.checkExpressions([])).toEqual([{ symbol: null, expression: null }]);
    expect(reports.map(([m]) => m)).toEqual(['checkExpressions']);
    expect(reports[0]![1]).toMatchObject([{ golden: null, actual: 'formula' }]);
  });

  it("checks the motor statistics and similarity on both, answering with the reference's", () => {
    const reports: [string, Difference[]][] = [];
    const stats = (burnTime: number) => () => ({ burnTime, averageThrust: 1, maxThrust: 2, totalImpulse: 3 });
    const ref = { ...backend({}), motorStatistics: stats(1), motorSimilarity: () => 0.9 } as EngineBackend;
    const other = { ...backend({}), motorStatistics: stats(1.5), motorSimilarity: () => 0.9 } as EngineBackend;
    const c = compareBackend(ref, other, [], (m, diffs) => reports.push([m, diffs]));
    expect(c.motorStatistics([])).toMatchObject({ burnTime: 1 });
    expect(c.motorSimilarity([], [])).toBe(0.9);
    expect(reports).toEqual([['motorStatistics', [{ path: 'burnTime', golden: 1, actual: 1.5 }]]]);
  });

  it('loads both, reports the reference, and sends settings to both', async () => {
    const ref = spied('or-wasm');
    const other = spied('astra');
    const c = compareBackend(ref.backend, other.backend, [], () => {});
    await expect(c.load()).resolves.toBe('or-wasm');
    c.setLengthUnit('in');
    c.setAeroModelDefault('mmrocket');
    c.reset();
    for (const { spies } of [ref, other]) {
      expect(spies.load).toHaveBeenCalledOnce();
      expect(spies.setLengthUnit).toHaveBeenCalledWith('in');
      expect(spies.setAeroModelDefault).toHaveBeenCalledWith('mmrocket');
      expect(spies.reset).toHaveBeenCalledOnce();
    }
  });
});
