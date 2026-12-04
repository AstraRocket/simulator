// @vitest-environment jsdom
// Writes tests/contract/scenarios/ from the bundled example designs. Runs only on purpose: `npm run contract:gen`.
// Each scenario is what the app sends for the example's chosen configuration, so the contract tests fly real designs.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import { loadOrk } from '../../src/services/files/loadOrk';
import { configuredTree } from '../../src/services/flight/flightConfigs';
import { designSetup } from '../../src/services/design/buildRocket';
import { engineTree } from '../../src/services/design/engineTree';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { serveData } from '../testing/serveData';
import { DATA_DIR } from '../testing/dataDir';
import type { Scenario } from './scenario';

// Not import.meta.url: under jsdom it is an http URL.
const web = dirname(dirname(DATA_DIR));
const examplesDir = join(web, 'public', 'examples');
const outDir = join(web, 'tests', 'contract', 'scenarios');

const examples = (
  JSON.parse(readFileSync(join(examplesDir, 'examples.generated.json'), 'utf8')) as {
    examples: { id: string; file: string }[];
  }
).examples;

// Fixed and calm, so a difference is the engine's and not the weather's.
const FLIGHT = {
  launchRodLength: 1,
  launchRodAngle: 0,
  windAverage: 2,
  windStdDeviation: 0,
  randomSeed: 42,
  timeStep: 0.05,
};

describe.runIf(process.env.CONTRACT_GEN === '1')('generate contract scenarios', () => {
  vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS * 4 });

  it('writes one scenario per example design', async () => {
    serveData();
    __setEngineForTests(await loadEngine());
    mkdirSync(outDir, { recursive: true });
    for (const ex of examples) {
      const bytes = readFileSync(join(examplesDir, ex.file));
      const loaded = await loadOrk(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
      const config = loaded.configs.find((c) => c.id === loaded.chosenConfigId) ?? loaded.configs[0]!;
      const sent = engineTree(configuredTree(loaded.tree, config), 'flight');
      const scenario: Scenario = {
        id: ex.id,
        source: `public/examples/${ex.file}, configuration ${config.name ?? config.id}`,
        tree: sent,
        setup: designSetup(loaded.tree, config, sent),
        sweep: { machMin: 0.1, machMax: 2.0, machStep: 0.1 },
        flight: FLIGHT,
        batch: {
          base: FLIGHT,
          samples: [{ windAverage: 0 }, { windAverage: 4 }, { windAverage: 8, launchRodAngle: 0.05 }],
          metrics: ['maxAltitude', 'maxVelocity', 'timeToApogee', 'flightTime', 'groundHitVelocity'],
        },
      };
      writeFileSync(join(outDir, `${ex.id}.json`), `${JSON.stringify(scenario, null, 2)}\n`);
    }
    expect(examples.length).toBeGreaterThan(0);
  });
});
