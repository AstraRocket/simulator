// Usage: npm run check:fields -- <samples dir>. Needs an engine-java checkout (ENGINE_JAVA, or the repo beside the
// simulator) and `npm run openrocket:build`.
// KNOWN (lib/desktopFieldsKnown.mjs) is checked both ways: a new difference fails, and so does an entry that no longer occurs.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { engineBuild } from './lib/openrocketJava.mjs';
import { KNOWN, knownEntry } from './lib/desktopFieldsKnown.mjs';
import { requireEngineJava } from './lib/engineCheckouts.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const SOURCES = [
  resolve(HERE, 'ork-check/OrkFields.java'),
  join(requireEngineJava(), 'src/api/java/api/ComponentFields.java'),
];

// Relative: a `.rkt` carries millimeters and grams to a few places.
const TOLERANCE = { ork: 1e-6, rkt: 1e-3 };

const dir = process.argv.slice(2).find((a, i, all) => !a.startsWith('--') && !all[i - 1]?.startsWith('--'));
if (!dir || !existsSync(dir)) {
  console.error('usage: npm run check:fields -- <samples dir>');
  process.exit(2);
}
const samplesIn = (d) =>
  existsSync(d)
    ? readdirSync(d)
        .filter((f) => /\.(ork|rkt)$/.test(f) && existsSync(join(d, `${f}.kernel.json`)))
        .map((f) => join(d, f))
    : [];
const files = [...samplesIn(dir), ...samplesIn(join(dir, 'source'))];
if (!files.length) {
  console.error(`no saved files with a .kernel.json beside them in ${dir}`);
  process.exit(2);
}

const { cp, label } = engineBuild();
console.log(`reading ${files.length} files back in ${label}`);
const work = mkdtempSync(join(tmpdir(), 'or-fields-'));
let desktop;
try {
  execFileSync('javac', ['-cp', cp, '-d', work, ...SOURCES], { stdio: 'inherit' });
  const out = join(work, 'fields.json');
  execFileSync('java', ['-cp', `${cp}${delimiter}${work}`, 'OrkFields', out, ...files], { stdio: 'inherit' });
  desktop = JSON.parse(readFileSync(out, 'utf8'));
} finally {
  rmSync(work, { recursive: true, force: true });
}

const ANGLES = new Set(['angleOffset', 'rotation', 'cant', 'radialDirection', 'clusterRotation']);
const norm = (v) => (typeof v === 'string' ? v.toLowerCase().replace(/_/g, '') : v);
const turn = 2 * Math.PI;
const angleGap = (a, b) => Math.abs(((((a - b) % turn) + 1.5 * turn) % turn) - turn / 2);

function same(key, a, b, tol) {
  if (typeof a === 'number' && typeof b === 'number') {
    const d = ANGLES.has(key) ? angleGap(a, b) : Math.abs(a - b);
    return d <= 1e-9 + tol * Math.max(Math.abs(a), Math.abs(b));
  }
  return norm(a) === norm(b);
}

const sameKind = (type, cls) => (type === 'stage' ? cls === 'AxialStage' : cls.toLowerCase() === type);

const SKIP = new Set(['positionMethod', 'positionOffset']);

const RKT_RESTATED = new Set(['radiusOffset', 'radiusMethod', 'tabOffset', 'tabOffsetMethod']);

// RockSim angles are written in degrees; desktop reads the number as radians.
const asReadRadians = (a) => (a * 180) / Math.PI;
const RKT_ANGLE_SETTERS = {
  // LaunchLug.setAngleOffset clamps; the others reduce to (-pi, pi].
  angleOffset: (a, type) =>
    type === 'launchlug' ? Math.max(-Math.PI, Math.min(Math.PI, asReadRadians(a))) : asReadRadians(a),
  rotation: (a) => asReadRadians(a),
  radialDirection: (a) => asReadRadians(a),
};

const COPY_PLACEMENT = new Set([
  'radialPosition',
  'radialDirection',
  'cluster',
  'clusterScale',
  'clusterRotation',
  'instanceCount',
  'instanceRadius',
  'radiusOffset',
  'radiusMethod',
  'angleOffset',
]);

const FLIPPED_NOSE_AS_TRANSITION = {
  aftRadius: 'foreRadius',
  shoulderLength: 'foreShoulderLength',
  shoulderRadius: 'foreShoulderRadius',
  shoulderThickness: 'foreShoulderThickness',
  shoulderCapped: 'foreShoulderCapped',
  flipped: null,
};

const hasTab = (f) => f.tabHeight > 0 && f.tabLength > 0;
const READ_ONLY_WHEN = {
  tabLength: hasTab,
  tabHeight: hasTab,
  tabOffset: hasTab,
  tabOffsetMethod: hasTab,
  tabOffsetFromFront: hasTab,
  deployAltitude: (f) => f.deployEvent === 'altitude',
  separationAltitude: (f) => String(f.separationEvent).startsWith('altitude'),
  overrideMass: (f) => f.massOverridden === true,
  overrideCGX: (f) => f.cgOverridden === true,
  overrideCD: (f) => f.cdOverridden === true,
};

// Mirrors rktExport; keep the two in step.
function asRockSim(parts) {
  const out = [];
  for (let i = 0; i < parts.length;) {
    const p = parts[i];
    let end = i + 1;
    while (end < parts.length && parts[end].depth > p.depth) end++;
    if (p.type === 'railbutton') {
      i = end;
    } else if (p.rktCopies > 1) {
      const subtree = asRockSim(parts.slice(i + 1, end));
      for (let c = 0; c < p.rktCopies; c++) out.push({ ...p, copy: true }, ...subtree);
      i = end;
    } else if (p.type === 'tubecoupler') {
      out.push(p, ...asRockSim(parts.slice(i + 1, end)).map((kid) => ({ ...kid, depth: kid.depth - 1 })));
      i = end;
    } else if (p.type === 'nosecone' && p.fields.flipped) {
      const fields = {};
      for (const [k, v] of Object.entries(p.fields)) {
        const to = k in FLIPPED_NOSE_AS_TRANSITION ? FLIPPED_NOSE_AS_TRANSITION[k] : k;
        if (to) fields[to] = v;
      }
      out.push({ ...p, type: 'transition', fields });
      i++;
    } else {
      out.push(p);
      i++;
    }
  }
  return out;
}

function rktRestatement(key, k, d) {
  const a = k.fields[key];
  const b = d.fields[key];
  if (key in RKT_ANGLE_SETTERS) return angleGap(RKT_ANGLE_SETTERS[key](a, k.type), b) <= 1e-6;
  // Desktop sizes the pack itself, so only the end RockSim states has to agree.
  if (key === 'positionX' && (k.type === 'parachute' || k.type === 'streamer')) {
    return Math.abs(a + k.fields.length - (b + d.fields.length)) <= 1e-6;
  }
  return false;
}

function compareFlights(name, app, read) {
  const miss = (rule, text, a, d, af) =>
    misses.push({ rule: `ork:${rule}`, file: name, app: a, desktop: d, appFields: af, text: `${name} ${text}` });
  const differ = (rule, where, a, d, key = '') => {
    if (a === undefined) return;
    if (a === null ? d === null || d === undefined : d !== undefined && d !== null && same(key, a, d, TOLERANCE.ork)) {
      return;
    }
    miss(rule, `${where}: app ${a}, desktop ${d}`, a, d);
  };
  const byPart = (list) => new Map(list.map((x) => [x.part, x]));
  for (const ac of app.configs) {
    const dc = read.configs.find((c) => c.id === ac.id);
    if (!dc) {
      miss('config', `configuration ${ac.id}: not read`);
      continue;
    }
    differ('config.default', ac.id, ac.default, dc.default);
    const dm = byPart(dc.motors);
    for (const m of ac.motors) {
      const d = dm.get(m.part);
      if (!d) {
        miss(
          'config.motor',
          `${ac.id} part #${m.part}: app ${m.designation}, desktop no motor`,
          m.designation,
          null,
          m,
        );
        continue;
      }
      // The app's common name (F67) and desktop's full code (F67W) are the same motor.
      if (!same('', m.designation, d.commonName, 0)) {
        differ('config.motor.designation', `${ac.id} part #${m.part}`, m.designation, d.designation);
      }
      for (const k of ['digest', 'delay', 'ignitionEvent', 'ignitionDelay']) {
        differ(`config.motor.${k}`, `${ac.id} part #${m.part}`, m[k], d[k]);
      }
    }
    for (const part of dm.keys()) {
      if (!ac.motors.some((m) => m.part === part)) {
        miss('config.motor', `${ac.id} part #${part}: app no motor, desktop ${dm.get(part).designation}`);
      }
    }
    for (const [list, what] of [
      ['deployments', 'deployment'],
      ['separations', 'separation'],
    ]) {
      const dd = byPart(dc[list]);
      for (const x of ac[list]) {
        const d = dd.get(x.part);
        if (!d) {
          miss(`config.${what}`, `${ac.id} part #${x.part}: not read`);
          continue;
        }
        for (const k of ['event', 'altitude', 'delay'])
          differ(`config.${what}.${k}`, `${ac.id} part #${x.part}`, x[k], d[k]);
      }
    }
    differ('config.stages', ac.id, JSON.stringify(ac.stages), JSON.stringify(dc.stages));
  }
  if (app.sims.length !== read.sims.length) {
    miss('sims', `app ${app.sims.length} simulations, desktop ${read.sims.length}`);
    return;
  }
  app.sims.forEach((as, i) => {
    const ds = read.sims[i];
    differ('sim.name', `simulation #${i}`, as.name, ds.name);
    differ('sim.configId', as.name, as.configId, ds.configId);
    for (const [key, a] of Object.entries(as.conditions)) {
      const d = ds.conditions[key];
      if (a === undefined) continue;
      if (key === 'windLevels') {
        differ('sim.windLevels', `${as.name} wind levels`, a.length, d.length);
        a.forEach((l, j) => {
          for (const k of Object.keys(l)) differ(`sim.windLevels.${k}`, `${as.name} wind level #${j}`, l[k], d[j]?.[k]);
        });
      } else {
        differ(`sim.${key}`, as.name, a, d, ANGLE_CONDITIONS.has(key) ? 'rotation' : key);
      }
    }
  });
}

const ANGLE_CONDITIONS = new Set(['launchRodDirection', 'windDirection']);

const misses = [];
for (const file of files) {
  const name = basename(dirname(file)) === 'source' ? `source/${basename(file)}` : basename(file);
  const format = file.endsWith('.rkt') ? 'rkt' : 'ork';
  const saved = JSON.parse(readFileSync(`${file}.kernel.json`, 'utf8'));
  const kernel = format === 'rkt' ? asRockSim(saved) : saved;
  const read = desktop[file] ?? { parts: [], configs: [], sims: [] };
  if (existsSync(`${file}.app.json`)) {
    compareFlights(name, JSON.parse(readFileSync(`${file}.app.json`, 'utf8')), read);
  }
  const loaded = read.parts;
  const xml = format === 'rkt' ? readFileSync(file, 'utf8') : '';
  const apart = kernel.findIndex(
    (k, i) => !loaded[i] || !sameKind(k.type, loaded[i].class) || k.depth !== loaded[i].depth,
  );
  if (apart >= 0 || loaded.length !== kernel.length) {
    const at = apart >= 0 ? apart : kernel.length;
    misses.push({
      rule: `${format}:part tree`,
      text: `${name}: app ${kernel.length} parts, desktop ${loaded.length}; first apart at #${at}`,
    });
    continue;
  }
  const parentAt = [];
  for (let i = 0; i < kernel.length; i++) {
    const k = kernel[i];
    const d = loaded[i];
    parentAt[k.depth] = i;
    const up = k.depth > 0 ? parentAt[k.depth - 1] : undefined;
    // Desktop's own fields of the part this one sits in, as its handlers read them.
    const parent = up === undefined ? null : { type: kernel[up].type, fields: loaded[up].fields };
    const context = { file: name, part: k.name, parent, stage: k.rktStage, xml };
    for (const [key, value] of Object.entries(k.fields)) {
      if (SKIP.has(key) || !(key in d.fields)) continue;
      if (k.copy && COPY_PLACEMENT.has(key)) continue;
      if (format === 'rkt' && RKT_RESTATED.has(key)) continue;
      if (READ_ONLY_WHEN[key] && !READ_ONLY_WHEN[key](k.fields) && !READ_ONLY_WHEN[key](d.fields)) continue;
      if (same(key, value, d.fields[key], TOLERANCE[format])) continue;
      if (format === 'rkt' && rktRestatement(key, k, d)) continue;
      misses.push({
        rule: `${format}:${k.type}.${key}`,
        anyType: `${format}:*.${key}`,
        file: name,
        context,
        app: value,
        desktop: d.fields[key],
        appFields: k.fields,
        desktopFields: d.fields,
        text: `${name} ${k.name || k.type}: app ${value}, desktop ${d.fields[key]}`,
      });
    }
  }
}

const matched = new Set();
const unknown = new Map();
for (const m of misses) {
  const entry = knownEntry(m);
  if (entry) matched.add(entry);
  else unknown.set(m.rule, [...(unknown.get(m.rule) ?? []), m.text]);
}
const stale = KNOWN.filter((e) => !matched.has(e));
for (const [rule, lines] of [...unknown.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  console.log(`DIFFERS ${rule}`);
  for (const l of lines.slice(0, 3)) console.log(`  ${l}`);
  if (lines.length > 3) console.log(`  and ${lines.length - 3} more`);
}
for (const e of stale) console.log(`NO LONGER DIFFERS ${e.rule} (${e.why}): remove it from KNOWN`);
console.log(`${unknown.size} new differences, ${matched.size} known, ${stale.length} stale entries`);
process.exit(unknown.size || stale.length ? 1 : 0);
