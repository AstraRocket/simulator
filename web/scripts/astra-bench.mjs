// astra's performance budgets (docs/ENGINE.md, "Performance").
//   npm run bench:astra                     time one flight and batches of 100 and 1000 on astra against the budgets
//   npm run bench:astra -- --or             time engine-java (or-wasm) on the same work beside it (prints only)
// Alone, not in the unit suite: timings taken while other test files share the machine are not a budget's.
// The test writes its timings to a file; this prints them as one table once vitest is done.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

const withOr = process.argv.includes('--or');
const out = join(tmpdir(), `astra-bench-${process.pid}.json`);

const res = spawnSync('npx', ['vitest', 'run', 'tests/engine/astraBench.kernel.test.ts', '--silent'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    ASTRA_BENCH: '1',
    ASTRA_BENCH_OUT: out,
    ...(withOr ? { ASTRA_BENCH_OR: '1' } : {}),
  },
  shell: process.platform === 'win32',
});

const NAMES = {
  'a-simple-model-rocket': 'Simple model rocket',
  'dual-parachute-deployment': 'Dual deploy',
  'two-stage-high-power-rocket': 'Two-stage high power',
};

const flight = (ms) => `${ms < 10 ? ms.toFixed(1) : ms.toFixed(0)} ms`;
const batch = (ms) => {
  const s = ms / 1000;
  return `${s < 1 ? s.toFixed(2) : s < 100 ? s.toFixed(1) : s.toFixed(0)} s`;
};

function print(header, body) {
  const all = [header, ...body];
  const widths = header.map((_, c) => Math.max(...all.map((r) => r[c].length)));
  const line = (r) =>
    r
      .map((cell, c) => cell.padEnd(widths[c]))
      .join('  ')
      .trimEnd();
  console.log(['', line(header), widths.map((w) => '-'.repeat(w)).join('  '), ...body.map(line), ''].join('\n'));
}

if (existsSync(out)) {
  const rows = JSON.parse(readFileSync(out, 'utf8'));
  rmSync(out);
  const tests = [
    ['one flight', 'flight', flight],
    ['batch of 100', 'batch100', batch],
    ['batch of 1000', 'batch1000', batch],
  ];
  const body = [];
  const exprs = [];
  for (const r of rows) {
    const name = NAMES[r.id] ?? r.id;
    tests.forEach(([label, key, fmt], i) => {
      const cells = [i === 0 ? name : '', label, fmt(r.astra[key])];
      if (withOr) {
        cells.push(r.or ? fmt(r.or[key]) : '-', r.or ? `~${Math.round(r.or[key] / r.astra[key])}x` : '-');
      } else {
        cells.push(fmt(r.budget[key]));
      }
      body.push(cells);
    });
    exprs.push([name, flight(r.expressions.flight), batch(r.expressions.batch100)]);
  }
  print(
    withOr ? ['Design', 'Test', 'astra', 'engine-java', 'astra is faster by'] : ['Design', 'Test', 'astra', 'budget'],
    body,
  );
  print(['astra with 39 expressions', 'one flight', 'batch of 100'], exprs);
}
process.exit(res.status ?? 1);
