import { basename, dirname } from 'node:path';

/** As the `KNOWN` entries name a file: `source/` for a file the app opened, else the bare name. */
const shortName = (path) => (basename(dirname(path)) === 'source' ? `source/${basename(path)}` : basename(path));

/**
 * Reads `OrkCheck`'s report on `paths`, as passed to it. Every file needs its `== ` header and its components line;
 * a file without them, or with a `FAILED:` line, is a problem named by file, so a desktop that stops partway never
 * reads as a short report. `known` entries (`{ file, warning }`) match only `WARNING:` lines, and only a file read
 * through can leave one stale.
 */
export function readOrkReport(out, paths, known) {
  const sections = new Map();
  let section = null;
  for (const line of out.split(/\r?\n/)) {
    if (line.startsWith('== ')) {
      const path = line.slice(3).trim();
      section = { components: false, failed: [], warnings: [] };
      sections.set(path, section);
      continue;
    }
    if (!section) continue;
    if (/^\s+\d+ components$/.test(line)) section.components = true;
    const failed = line.match(/^\s+(FAILED: .*)$/)?.[1];
    if (failed) section.failed.push(failed);
    const warning = line.match(/^\s+WARNING: (.*)$/)?.[1];
    if (warning) section.warnings.push(warning);
  }

  const unknown = [];
  const missing = [];
  const seen = new Set();
  const readThrough = new Set();
  for (const path of paths) {
    const name = shortName(path);
    const s = sections.get(path);
    if (!s) {
      missing.push(`${name}: not in the report; desktop stopped before it`);
      continue;
    }
    for (const f of s.failed) unknown.push(`${name}: ${f}`);
    if (!s.components) {
      if (!s.failed.length) missing.push(`${name}: no components line; desktop stopped while reading it`);
      continue;
    }
    if (!s.failed.length) readThrough.add(name);
    for (const w of s.warnings) {
      const k = known.find((e) => e.file === name && w.includes(e.warning));
      if (k) seen.add(k);
      else unknown.push(`${name}: WARNING: ${w}`);
    }
  }
  const stale = known.filter((k) => readThrough.has(k.file) && !seen.has(k));
  return { unknown, missing, seen, stale };
}
