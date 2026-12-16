// astra's compare run (docs/ENGINE.md, Phase 6).
//   npm run compare:astra                     astra against desktop OpenRocket over the sample designs and every .ork in the repo
//   npm run compare:astra -- examples         one or more groups: examples, fixtures, engine-java
// Desktop OpenRocket is engine-java on the JVM, so every group needs the engine-java and engine-astra checkouts.
// The engine-java group reads the .ork files of an engine-java checkout: ENGINE_JAVA, or the repo beside the simulator.
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const groups = process.argv.slice(2).join(',');
const res = spawnSync('npx', ['vitest', 'run', 'tests/engine/astraCompareRun.kernel.test.ts', '--silent=false'], {
  stdio: 'inherit',
  env: { ...process.env, ASTRA_COMPARE_RUN: '1', ...(groups ? { ASTRA_COMPARE_GROUPS: groups } : {}) },
  shell: process.platform === 'win32',
});
process.exit(res.status ?? 1);
