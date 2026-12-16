// astra's performance budgets (docs/ENGINE.md, "Performance").
//   npm run bench:astra                     time one flight and batches of 100 and 1000 on astra against the budgets
//   npm run bench:astra -- --or             time engine-java, WASM and JS, on the same work beside it (prints only)
// Alone, not in the unit suite: timings taken while other test files share the machine are not a budget's.
// The test writes its timings to a file; this prints them as one table once vitest is done. Each flight is also split
// at the kernel's boundary: JSON and copies on the JS side, and, when cargo is here, the kernel's own time split natively
// (engine-astra/kernel/src/api.rs, boundary_cost) over the same requests.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { engineAstraDir } from './lib/engineCheckouts.mjs';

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
const pct = (part, whole) => `${Math.round((100 * part) / whole)}%`;
const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;
// The kernel of the engine-astra checkout (ENGINE_ASTRA, or the repo beside the simulator), when it has one.
const ASTRA = engineAstraDir();
const KERNEL = ASTRA && existsSync(join(ASTRA, 'kernel', 'Cargo.toml')) ? join(ASTRA, 'kernel') : null;

/** The kernel's own time per flight, split natively over the requests the test captured; null without cargo. */
function nativeSplit(rows) {
  if (!KERNEL) {
    console.log(
      "\nThe kernel's native split did not run: no engine-astra kernel found (set ENGINE_ASTRA to an engine-astra checkout).",
    );
    return null;
  }
  const requests = join(tmpdir(), `astra-boundary-requests-${process.pid}.json`);
  const phases = join(tmpdir(), `astra-boundary-${process.pid}.json`);
  writeFileSync(requests, JSON.stringify(rows.map((r) => ({ id: r.id, requests: r.requests }))));
  try {
    const cargo = spawnSync(
      'cargo',
      ['test', '--release', '--lib', 'api::tests::boundary_cost', '--', '--ignored', '--exact'],
      {
        cwd: KERNEL,
        stdio: ['ignore', 'ignore', 'pipe'],
        env: { ...process.env, ASTRA_BOUNDARY_REQUESTS: requests, ASTRA_BOUNDARY_OUT: phases },
        shell: process.platform === 'win32',
      },
    );
    if (cargo.status !== 0 || !existsSync(phases)) {
      console.log(`
The kernel's native split did not run (cargo ${cargo.error ? 'not found' : 'failed'}).`);
      return null;
    }
    return JSON.parse(readFileSync(phases, 'utf8'));
  } finally {
    rmSync(requests, { force: true });
    rmSync(phases, { force: true });
  }
}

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
        for (const or of [r.orWasm, r.orJs]) {
          cells.push(or ? fmt(or[key]) : '-', or ? `~${Math.round(or[key] / r.astra[key])}x` : '-');
        }
      } else {
        cells.push(fmt(r.budget[key]));
      }
      body.push(cells);
    });
    exprs.push([name, flight(r.expressions.flight), batch(r.expressions.batch100)]);
  }
  print(
    withOr
      ? ['Design', 'Test', 'astra', 'engine-java WASM', 'astra is faster by', 'engine-java JS', 'astra is faster by']
      : ['Design', 'Test', 'astra', 'budget'],
    body,
  );
  print(['astra with 39 expressions', 'one flight', 'batch of 100'], exprs);

  const split = rows.filter((r) => r.boundary);
  if (split.length) {
    // JS side: what the loader and adapter add to the kernel's call; the rest of it is the revive and column copy.
    const js = [];
    for (const r of split) {
      for (const series of ['summary', 'full']) {
        const b = r.boundary[series];
        const outside = Math.max(0, b.total - b.kernel);
        const rest = Math.max(0, outside - b.stringify - b.parse);
        js.push([
          NAMES[r.id] ?? r.id,
          series,
          flight(b.total),
          `${flight(b.kernel)} (${pct(b.kernel, b.total)})`,
          `${flight(b.stringify)} (${pct(b.stringify, b.total)})`,
          `${flight(b.parse)} (${pct(b.parse, b.total)})`,
          `${flight(rest)} (${pct(rest, b.total)})`,
          kb(b.answerBytes),
        ]);
      }
    }
    console.log('One flight at the boundary, WASM (design.simulate end to end):');
    print(['Design', 'Series', 'flight', 'in kernel', 'JSON.stringify', 'JSON.parse', 'rest of JS', 'answer'], js);

    const native = nativeSplit(split);
    if (native) {
      const body = native.map(({ id, series, phases: p }) => [
        NAMES[id] ?? id,
        series,
        flight(p.total),
        ...['parse', 'compile', 'hot', 'shape', 'encode'].map((k) => `${flight(p[k])} (${pct(p[k], p.total)})`),
      ]);
      console.log('Inside the kernel, native (shares carry over to the WASM build; times do not):');
      print(
        [
          'Design',
          'Series',
          'in kernel',
          'request parse',
          'compile',
          'hot path',
          'shape as JSON values',
          'answer encode',
        ],
        body,
      );
    }
  }
}
process.exit(res.status ?? 1);
