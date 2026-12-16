// The engine contract scenarios (tests/contract/, docs/ENGINE.md).
//   npm run contract             every scenario on or-js and astra against the golden files
//   npm run contract -- --wasm   or-wasm too
//   npm run contract:gen         rewrite tests/contract/scenarios/ from public/examples/
//   npm run contract:bless       record tests/contract/golden/ again from desktop OpenRocket (engine-java on the JVM;
//                                needs the engine-java and engine-astra checkouts)
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const args = process.argv.slice(2);
const gen = args.includes('--gen');
const env = {
  ...process.env,
  ...(gen ? { CONTRACT_GEN: '1' } : {}),
  ...(args.includes('--bless') ? { CONTRACT_BLESS: '1' } : {}),
  ...(args.includes('--wasm') ? { CONTRACT_WASM: '1' } : {}),
};
const files = gen ? ['tests/contract/generate.test.ts'] : ['tests/contract/'];

/** @param {string[]} command */
const run = (command) =>
  spawnSync('npx', command, { stdio: 'inherit', env, shell: process.platform === 'win32' }).status ?? 1;

let status = run(['vitest', 'run', ...files]);
if (status === 0 && args.includes('--bless')) {
  status = run(['prettier', '--write', '--log-level', 'warn', 'tests/contract/golden']);
}
process.exit(status);
