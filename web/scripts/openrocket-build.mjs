#!/usr/bin/env node
// Runs engine-java's build-openrocket.mjs in the engine-java checkout (ENGINE_JAVA, else beside the simulator): it
// builds desktop OpenRocket at the commit engine-java pins, for the desktop checks and the catalog syncs.
// Arguments pass through, e.g. `npm run openrocket:build -- --write-verification`.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import process from 'node:process';
import { requireEngineJava } from './lib/engineCheckouts.mjs';

const dir = requireEngineJava();
const res = spawnSync(process.execPath, [join(dir, 'build-openrocket.mjs'), ...process.argv.slice(2)], {
  cwd: dir,
  stdio: 'inherit',
});
process.exit(res.status ?? 1);
