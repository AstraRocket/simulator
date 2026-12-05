// astra's validation scorecard (docs/ENGINE_PROPOSAL.md, slice 3c).
//   npm run score:astra   score engine-java/validation's anchors on astra, classic and supersonic, gated by its
//                         floors.json, and write the scorecards to engine-astra/validation/
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const res = spawnSync('npx', ['vitest', 'run', 'tests/engine/astraScorecard.kernel.test.ts'], {
  stdio: 'inherit',
  env: { ...process.env, ASTRA_SCORE_WRITE: '1' },
  shell: process.platform === 'win32',
});
process.exit(res.status ?? 1);
