// astra's aero tables against direct evaluation on every contract scenario, classic and with the supersonic model:
// exact at the nodes, and between them within the bounds kernel/src/aero/table.rs states for the default grid
// (CP, CNa and CN within 5e-4, drag within 2e-3, of the coefficient's largest magnitude in the table). The worst
// measured error per coefficient is printed for the record.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildAstraDesign } from '../../../engine-astra/ts/design';
import { loadKernel, type AstraKernel, type TableRowValues } from '../../../engine-astra/ts/kernel';
import { machGrid } from '../../../engine-astra/ts/aero/table';
import type { Scenario } from '../contract/scenario';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS * 4 });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const scenarios: Scenario[] = readdirSync(scenarioDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(scenarioDir, f), 'utf8')) as Scenario);

const FORCE_BOUND = 5e-4;
const DRAG_BOUND = 2e-3;
const MAX_MACH = 2.5;
const MAX_AOA_DEG = 15;
const SAMPLES = 400;

const FIELDS: [keyof TableRowValues, number][] = [
  ['cp', FORCE_BOUND],
  ['cna', FORCE_BOUND],
  ['cn', FORCE_BOUND],
  ['cdOff', DRAG_BOUND],
  ['cdOn', DRAG_BOUND],
];

let kernel: AstraKernel;
const worst = new Map<string, { rel: number; where: string }>();

beforeAll(async () => {
  const bytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));
  kernel = await loadKernel(bytes);
});

afterAll(() => {
  // The measured agreement, for the record.
  console.info(
    'aero table against direct evaluation, largest error over the table magnitude:\n' +
      [...worst].map(([k, w]) => `  ${k}: ${w.rel.toExponential(2)} (${w.where})`).join('\n'),
  );
});

/** A deterministic spread of points over the table. */
function* points(n: number): Generator<[number, number]> {
  let state = 0x9e3779b97f4a7c15n;
  const next = () => {
    state ^= (state << 13n) & 0xffffffffffffffffn;
    state ^= state >> 7n;
    state ^= (state << 17n) & 0xffffffffffffffffn;
    return Number(state >> 11n) / 2 ** 53;
  };
  for (let i = 0; i < n; i++) yield [0.02 + next() * (MAX_MACH - 0.04), next() * MAX_AOA_DEG * 0.017453292519943295];
}

describe.each([
  ['classic', false],
  ['supersonic aero', true],
] as const)('astra aero table, %s', (label, supersonic) => {
  it.each(scenarios.map((s) => [s.id, s] as const))('%s', (_id, s) => {
    const d = buildAstraDesign(s.tree, { kernel, lengthUnit: () => 'cm' });
    for (const { mountId, motor } of s.setup.motors) d.setMotorById(mountId, motor);
    for (const id of s.setup.groundedStages) d.setStageActiveById(id, false);
    if (supersonic) d.setSupersonicAero(true);
    const table = d.aeroTable(MAX_MACH, MAX_AOA_DEG);

    // Exact at a node.
    const node = machGrid(MAX_MACH)[37]!;
    expect(table.lookup(node, 0)).toEqual(table.direct(node, 0));

    const pairs = [...points(SAMPLES)].map(
      ([mach, aoa]) => [table.lookup(mach, aoa), table.direct(mach, aoa)] as const,
    );
    const failures: string[] = [];
    for (const [field, bound] of FIELDS) {
      const scale = Math.max(...pairs.map(([, want]) => Math.abs(want[field])));
      pairs.forEach(([got, want], i) => {
        const rel = Math.abs(got[field] - want[field]) / scale;
        const key = `${field}`;
        const w = worst.get(key) ?? { rel: 0, where: '' };
        if (rel > w.rel) worst.set(key, { rel, where: `${label} ${s.id} point ${i}` });
        if (!(rel <= bound)) failures.push(`${field} at point ${i}: ${rel.toExponential(2)}`);
      });
    }
    expect(failures.slice(0, 8)).toEqual([]);
  });
});
