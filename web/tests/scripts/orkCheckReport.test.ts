import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { readOrkReport } from '../../scripts/lib/orkCheckReport.mjs';

type Known = { file: string; warning: string };
const read = readOrkReport as (
  out: string,
  paths: string[],
  known: Known[],
) => { unknown: string[]; missing: string[]; seen: Set<Known>; stale: Known[] };

const A = resolve('samples/a.ork');
const B = resolve('samples/b.rkt');
const SOURCE = resolve('samples/source/rocksim.rkt');
const KNOWN: Known[] = [{ file: 'source/rocksim.rkt', warning: "Ring tail 'Not supported' was imported" }];

// As OrkCheck prints it, the loader's own log lines between.
const opened = (path: string, ...lines: string[]) =>
  [`== ${path}`, '12:00:00.000 [main] INFO OpenRocketLoader -- Loading done', '  7 components', ...lines].join('\r\n');
const clean = (path: string) => opened(path, '  motor D12 (c26987c1c7e95810bbb6f2e284861494)', '  no warnings');
const ringTail = opened(SOURCE, "  WARNING: Ring tail 'Not supported' was imported as a mass component.");

describe("the desktop step's reading of OrkCheck's report", () => {
  it('passes a full report with only known warnings', () => {
    const r = read([clean(A), clean(B), ringTail].join('\n'), [A, B, SOURCE], KNOWN);
    expect(r.unknown).toEqual([]);
    expect(r.missing).toEqual([]);
    expect(r.stale).toEqual([]);
    expect(r.seen.size).toBe(1);
  });

  it('names a file desktop could not open, and goes on to the next', () => {
    const out = [`== ${A}`, '  FAILED: info.openrocket.core.file.RocketLoadException: Unsupported file', clean(B)].join(
      '\n',
    );
    const r = read(out, [A, B], KNOWN);
    expect(r.unknown).toEqual(['a.ork: FAILED: info.openrocket.core.file.RocketLoadException: Unsupported file']);
    expect(r.missing).toEqual([]);
  });

  it('names every file a crash left out of the report', () => {
    // The JVM died in a.ork: its header and nothing after, and no section for the files behind it.
    const out = [`== ${A}`, '12:00:00.000 [main] INFO OpenRocketLoader -- Loading .ork file'].join('\n');
    const r = read(out, [A, B, SOURCE], KNOWN);
    expect(r.missing).toEqual([
      'a.ork: no components line; desktop stopped while reading it',
      'b.rkt: not in the report; desktop stopped before it',
      'source/rocksim.rkt: not in the report; desktop stopped before it',
    ]);
    // A file never read leaves its known entries unconfirmed, not stale.
    expect(r.stale).toEqual([]);
  });

  it('fails a file that came back empty, as OrkCheck reports it', () => {
    const out = [`== ${A}`, '  0 components', '  FAILED: no components', '  no warnings'].join('\n');
    expect(read(out, [A], KNOWN).unknown).toEqual(['a.ork: FAILED: no components']);
  });

  it('never lets a known warning excuse a failure that quotes it', () => {
    const out = [
      `== ${SOURCE}`,
      "  FAILED: java.lang.IllegalStateException: Ring tail 'Not supported' was imported",
    ].join('\n');
    const r = read(out, [SOURCE], KNOWN);
    expect(r.unknown).toHaveLength(1);
    expect(r.seen.size).toBe(0);
  });

  it('reports a known warning a read-through file no longer gives', () => {
    const r = read(clean(SOURCE), [SOURCE], KNOWN);
    expect(r.stale).toEqual(KNOWN);
  });

  it('reports an unknown warning under its file', () => {
    const r = read(opened(B, '  WARNING: Something new.'), [B], KNOWN);
    expect(r.unknown).toEqual(['b.rkt: WARNING: Something new.']);
  });
});
