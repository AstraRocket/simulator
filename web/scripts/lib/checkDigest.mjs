// What `npm run check` prints again for a failed step, once every step has run.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { WEB } from './checkSteps.mjs';

const MAX_LINES = 60;
const ERROR_LINES = 6;

// eslint-disable-next-line no-control-regex -- the escape codes FORCE_COLOR adds
const plain = (text) => text.replace(/\x1b\[[0-9;]*m/g, '').replace(/\r/g, '');

// Lines the tools write for a problem: tsc, eslint, vitest, prettier, cspell, knip, jscpd, javac.
const PROBLEM =
  /\b(error|errors|fail|failed|failure|unknown word|forbidden word|unused|clone found|exception)\b|\[warn\]|✘|✖|×|^\s*at .*:\d+:\d+/i;

function cap(lines) {
  return lines.length > MAX_LINES
    ? [...lines.slice(0, MAX_LINES), `… and ${lines.length - MAX_LINES} more lines`]
    : lines;
}

/** Every failed test of the Playwright reports this run wrote, with the first lines of its error. */
function e2eFailures(since) {
  const dir = join(WEB, 'test-results');
  if (!existsSync(dir)) return null;
  const reports = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => join(dir, f))
    .filter((f) => statSync(f).mtimeMs >= since);
  if (!reports.length) return null;
  const out = [];
  for (const file of reports) {
    let report;
    try {
      report = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      out.push(`${relative(WEB, file)}: unreadable report`);
      continue;
    }
    const walk = (suite) => {
      for (const spec of suite.specs ?? []) {
        for (const t of spec.tests ?? []) {
          if (t.status !== 'unexpected') continue;
          const last = t.results?.[t.results.length - 1];
          const message = plain(last?.error?.message ?? last?.status ?? '')
            .split('\n')
            .map((l) => l.trimEnd())
            .filter(Boolean)
            .slice(0, ERROR_LINES);
          out.push(`✘ e2e/${spec.file}:${spec.line} ${spec.title} [${t.projectName}]`);
          for (const l of message) out.push(`    ${l}`);
        }
      }
      for (const s of suite.suites ?? []) walk(s);
    };
    for (const s of report.suites ?? []) walk(s);
  }
  return out;
}

/** The failure's own lines, not the whole log: problem lines when the tool marks them, else its last lines. */
export function failureDigest(name, log, since) {
  const lines = existsSync(log) ? plain(readFileSync(log, 'utf8')).split('\n') : [];
  if (name === 'e2e') {
    const tests = e2eFailures(since);
    // A failed non-Playwright step (offline, update flow) shows in the sections' closing table.
    const at = lines.findIndex((l) => l.includes('━━ Overall ━━'));
    const table = at < 0 ? [] : lines.slice(at);
    if (tests?.length) return cap([...tests, '', ...table.filter(Boolean)]).join('\n');
  }
  const problems = [...new Set(lines.filter((l) => PROBLEM.test(l)).map((l) => l.trimEnd()))];
  const shown = problems.length ? problems : lines.filter((l) => l.trim()).slice(-30);
  return cap(shown).join('\n') || '(the step printed nothing)';
}
