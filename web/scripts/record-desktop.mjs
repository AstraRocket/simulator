// Records desktop OpenRocket's answers (engine-java on the JVM, scripts/lib/desktopEngine.mjs) for the tests that hold
// an engine to them: the contract suite's golden files and tests/engine/desktopAnswers. Run it after a new OpenRocket,
// or a change to what one of those tests asks. It needs the engine-java and engine-astra checkouts and their Java.
//   npm run record:desktop
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

const web = resolve(import.meta.dirname, '..');

/** @param {string} command @param {string[]} args */
const run = (command, args, env = {}) =>
  spawnSync(command, args, {
    cwd: web,
    stdio: 'inherit',
    env: { ...process.env, ...env },
    shell: process.platform === 'win32',
  }).status ?? 1;

// The contract's first: some flights build a stability table from its figures.
if (run('npm', ['run', 'contract:bless']) !== 0) process.exit(1);

rmSync(resolve(web, 'tests/engine/desktopAnswers'), { recursive: true, force: true });
const tests = [
  'Mass',
  'Static',
  'Aero',
  'Environment',
  'Motor',
  'MotorCurve',
  'Expressions',
  'FlightMessages',
  'Flight',
];
// A test can fail on the answers it has just recorded: the run's status says whether the engines agree with them.
process.exit(
  run('npx', ['vitest', 'run', ...tests.map((t) => `tests/engine/astra${t}.kernel.test.ts`)], {
    ASTRA_WRITE_DESKTOP: '1',
  }),
);
