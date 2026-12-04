// astra's performance budgets (docs/ENGINE_PROPOSAL.md, slice 4g).
//   npm run bench:astra                     time one flight and batches of 100 and 1000 on astra against the budgets
//   npm run bench:astra -- --or             time or-wasm on the same work beside it (prints only)
// Alone, not in the unit suite: timings taken while other test files share the machine are not a budget's.
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const res = spawnSync('npx', ['vitest', 'run', 'tests/engine/astraBench.kernel.test.ts', '--silent=false'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    ASTRA_BENCH: '1',
    ...(process.argv.includes('--or') ? { ASTRA_BENCH_OR: '1' } : {}),
  },
  shell: process.platform === 'win32',
});
process.exit(res.status ?? 1);
