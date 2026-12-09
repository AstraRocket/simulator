// Usage: npm run check, for every test and check in the project, then one table. `npm run check -- <step> ...`
// runs only those steps; `npm run test:<step>` runs one (`typecheck:docs` for docs). Some run only when named: coverage
// repeats the unit suite, and desktop and helpers need a build of desktop OpenRocket and matter only for file and
// catalog changes.
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { astraSteps, cargoProblem, extraSteps, logTo, npmRun, run, WEB } from './lib/checkSteps.mjs';
import { failureDigest } from './lib/checkDigest.mjs';
import { engineBuildProblem } from './lib/openrocketJava.mjs';

const VITE = join(WEB, 'node_modules/vite/bin/vite.js');
const work = mkdtempSync(join(tmpdir(), 'web-check-'));
const extra = Object.fromEntries(extraSteps(work));

// `desktop` saves the sample files it then opens, so those three cannot run apart.
const STEPS = {
  types: [() => npmRun('typecheck')],
  lint: [() => npmRun('lint')],
  build: [() => run(process.execPath, [VITE, 'build'])],
  docs: [() => npmRun('typecheck', join(WEB, '../website'))],
  format: [extra.format],
  spell: [extra.spell],
  knip: [extra.knip],
  dupes: [extra.dupes],
  unit: [() => npmRun('test')],
  coverage: [extra.coverage],
  repo: [extra.repo],
  desktop: [extra.samples, extra.desktop, extra.fields],
  helpers: [extra.helpers],
  // Every e2e spec, and the offline and service worker checks.
  e2e: [() => npmRun('test:e2e:sections')],
  engine: [() => npmRun('audit', join(WEB, '../engine-java'))],
  astra: astraSteps,
};
const openrocket = { problem: engineBuildProblem, fix: 'npm run openrocket:build' };
const rust = { problem: cargoProblem, fix: 'install rustup (https://rustup.rs)' };
// What a step needs that this machine may not have, and how to get it.
const NEEDS = { desktop: openrocket, helpers: openrocket, astra: rust };
const ONLY_WHEN_NAMED = ['coverage', 'desktop', 'helpers'];

const chosen = process.argv.slice(2);
const names = chosen.length ? chosen : Object.keys(STEPS).filter((n) => !ONLY_WHEN_NAMED.includes(n));
const unknown = names.filter((n) => !STEPS[n]);
if (unknown.length) {
  console.error(`No step named ${unknown.join(', ')}. The steps: ${Object.keys(STEPS).join(', ')}.`);
  process.exit(2);
}

// A full run skips a step whose prerequisite is missing and runs the rest; a step named on purpose stops the run.
const missing = new Map();
for (const need of new Set(names.map((n) => NEEDS[n]).filter(Boolean))) {
  const problem = need.problem();
  if (problem) missing.set(need, problem);
}
const blocked = names.filter((n) => missing.has(NEEDS[n]));
if (blocked.length && chosen.length) {
  for (const need of new Set(blocked.map((n) => NEEDS[n]))) {
    console.error(`${missing.get(need)}\nFirst: ${need.fix}`);
  }
  console.error(`\n${blocked.join(', ')} cannot run until then.`);
  process.exit(2);
}

// Each step's whole output, kept: the terminal's scrollback loses the early ones behind e2e.
const LOGS = join(WEB, 'test-results', 'check');
mkdirSync(LOGS, { recursive: true });

// Every step runs, so one failure cannot hide the next.
const results = [];
for (const name of names) {
  if (blocked.includes(name)) {
    console.log(`\n=== check: ${name} skipped: ${missing.get(NEEDS[name])} ===`);
    results.push({ name, skipped: true, seconds: 0 });
    continue;
  }
  console.log(`\n=== check: ${name} ===`);
  const log = join(LOGS, `${name}.log`);
  writeFileSync(log, '');
  logTo((chunk) => appendFileSync(log, chunk));
  const start = Date.now();
  let passed = true;
  try {
    for (const part of STEPS[name]) if (!(passed = await part())) break;
  } catch (e) {
    passed = false;
    console.error(e);
    appendFileSync(log, `${e?.stack ?? e}\n`);
  }
  logTo(null);
  results.push({ name, passed, start, log, seconds: Math.round((Date.now() - start) / 1000) });
}
rmSync(work, { recursive: true, force: true });

console.log('\n=== check: results ===');
for (const { name, passed, skipped, seconds } of results) {
  const status = skipped ? 'SKIP' : passed ? 'pass' : 'FAIL';
  console.log(`${status}  ${name.padEnd(18)} ${String(seconds).padStart(5)} s`);
}
const failed = results.filter((r) => !r.passed && !r.skipped);
// The failures' own output has usually scrolled away behind the long steps, so their errors come again here.
for (const r of failed) {
  console.log(`\n=== ${r.name} FAILED (whole output: ${relative(WEB, r.log)}) ===`);
  console.log(failureDigest(r.name, r.log, r.start));
}
for (const [need, problem] of missing) {
  const steps = blocked.filter((n) => NEEDS[n] === need).join(' ');
  console.log(`\nSkipped ${steps}: ${problem}\nFirst ${need.fix}, then: npm run check -- ${steps}`);
}
const ran = results.length - blocked.length;
const skips = blocked.length ? `, ${blocked.length} skipped` : '';
console.log(failed.length ? `\n${failed.length} of ${ran} FAILED${skips}` : `\nall ${ran} passed${skips}`);
if (failed.length) console.log(`Rerun only those:\n  npm run check -- ${failed.map((r) => r.name).join(' ')}`);
process.exit(failed.length ? 1 : 0);
