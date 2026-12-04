// The engine contract scenarios (tests/contract/, docs/ENGINE_PROPOSAL.md).
//   npm run contract             every scenario on or-js against the golden files
//   npm run contract -- --wasm   or-wasm too
//   npm run contract:gen         rewrite tests/contract/scenarios/ from public/examples/
//   npm run contract:bless       rewrite tests/contract/golden/ from or-js (a deliberate change only)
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

const res = spawnSync('npx', ['vitest', 'run', ...files], {
  stdio: 'inherit',
  env,
  shell: process.platform === 'win32',
});
process.exit(res.status ?? 1);
