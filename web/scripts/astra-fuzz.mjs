// astra's differential fuzz (tests/engine/astraFuzz.kernel.test.ts): random designs flown on astra and OpenRocket.
//   npm run fuzz:astra -- --seed 7 --count 200 [--start 0] [--jobs 4] [--budget 150] [--no-shrink]
//   npm run fuzz:astra -- --case tests/engine/fuzz-cases/<file>.json
// --jobs splits the cases over that many Vitest runs side by side, each logged to test-results/fuzz/log-*.txt, and
// prints their summed tally. --budget is each run's seconds: a case not started by then is counted as not reached.
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const WEB = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(WEB, 'test-results', 'fuzz');
const VITEST = join(WEB, 'node_modules/vitest/vitest.mjs');

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: '1' },
    start: { type: 'string', default: '0' },
    count: { type: 'string', default: '20' },
    jobs: { type: 'string', default: '1' },
    budget: { type: 'string', default: '150' },
    case: { type: 'string' },
    'no-shrink': { type: 'boolean', default: false },
  },
});

const env = (start, count) => ({
  ...process.env,
  ASTRA_FUZZ: '1',
  ASTRA_FUZZ_SEED: values.seed,
  ASTRA_FUZZ_START: String(start),
  ASTRA_FUZZ_COUNT: String(count),
  ASTRA_FUZZ_BUDGET: values.budget,
  ASTRA_FUZZ_SHRINK: values['no-shrink'] ? '0' : '1',
  ...(values.case ? { ASTRA_FUZZ_CASE: values.case } : {}),
});

const vitest = (start, count, log) =>
  new Promise((done) => {
    const child = spawn(process.execPath, [VITEST, 'run', 'tests/engine/astraFuzz.kernel.test.ts', '--silent=false'], {
      cwd: WEB,
      env: env(start, count),
      stdio: log ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    });
    if (log) {
      const file = createWriteStream(log);
      child.stdout.pipe(file);
      child.stderr.pipe(file);
    }
    // A case already running when the budget ends still runs to its end; past this the run is stopped, unreported.
    const stop = setTimeout(() => child.kill(), (Number(values.budget) + 25) * 1000);
    child.on('close', (code) => {
      clearTimeout(stop);
      done(code ?? 1);
    });
  });

const jobs = values.case ? 1 : Math.max(1, Number(values.jobs));
if (jobs === 1) process.exit(await vitest(Number(values.start), Number(values.count)));

mkdirSync(OUT, { recursive: true });
const start = Number(values.start);
const count = Number(values.count);
const per = Math.ceil(count / jobs);
const parts = Array.from({ length: jobs }, (_, j) => [start + j * per, Math.min(per, count - j * per)]).filter(
  ([, n]) => n > 0,
);
const tallies = parts.map(([from]) => join(OUT, `tally-${values.seed}-${from}.json`));
for (const t of tallies) if (existsSync(t)) rmSync(t);
const codes = await Promise.all(parts.map(([from, n]) => vitest(from, n, join(OUT, `log-${values.seed}-${from}.txt`))));

let cases = 0;
let notReached = 0;
const ranges = [];
const sum = {};
const found = [];
const slow = [];
for (const t of tallies) {
  if (!existsSync(t)) {
    console.log(`no tally from ${t}: see its log`);
    continue;
  }
  const r = JSON.parse(readFileSync(t, 'utf8'));
  cases += r.cases;
  notReached += r.notReached;
  if (r.cases) ranges.push(`${r.last - r.cases + 1}-${r.last}`);
  found.push(...r.found);
  slow.push(...r.slow);
  for (const [read, verdicts] of Object.entries(r.tally)) {
    sum[read] ??= {};
    for (const [v, n] of Object.entries(verdicts)) sum[read][v] = (sum[read][v] ?? 0) + n;
  }
}
console.log(
  `astra fuzz: ${cases} cases, seed ${values.seed} (${ranges.join(', ')}), ${notReached} not reached, ${parts.length} runs`,
);
for (const [read, verdicts] of Object.entries(sum)) {
  const shown = Object.entries(verdicts).filter(([, n]) => n > 0);
  console.log(`  ${read}: ${shown.map(([v, n]) => `${n} ${v}`).join(', ')}`);
}
if (slow.length) console.log(`  slow cases: ${slow.join(', ')}`);
for (const f of found) console.log(`  ${f}`);
process.exit(codes.some((c) => c !== 0) ? 1 : 0);
