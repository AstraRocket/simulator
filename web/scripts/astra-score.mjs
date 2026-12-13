// astra's validation scorecard (docs/ENGINE.md, slice 3c).
//   npm run score:astra   score engine-java/validation's anchors on astra, classic and the MMRocket model, gated by its
//                         floors.json, and write the scorecards to engine-astra/validation/
// Needs both checkouts: ENGINE_JAVA and ENGINE_ASTRA, or the repos beside the simulator.
import { spawnSync } from 'node:child_process';
import process from 'node:process';
import { requireEngineAstra, requireEngineJava } from './lib/engineCheckouts.mjs';

const ENGINE_JAVA = requireEngineJava();
const ENGINE_ASTRA = requireEngineAstra();

const res = spawnSync('npx', ['vitest', 'run', 'tests/engine/astraScorecard.kernel.test.ts'], {
  stdio: 'inherit',
  env: { ...process.env, ASTRA_SCORE_WRITE: '1', ENGINE_JAVA, ENGINE_ASTRA },
  shell: process.platform === 'win32',
});
process.exit(res.status ?? 1);
