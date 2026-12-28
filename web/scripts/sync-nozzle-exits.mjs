// The manufacturers' published nozzle exit and throat diameters, taken from mmrocket-sim's `nozzles.json` (GPL-3.0, like
// this app; see engine-java/ATTRIBUTION.md). The throat is what the MMRocket model's tail-off reads. They built it from AeroTech's drawings and Loki's instruction sheets, which
// only their maintainer can rebuild, so it is copied, not computed. Each row is matched to this app's own catalog by
// maker, full designation and casing diameter, so a seated motor finds its exit without a ThrustCurve id.
//
// npm run sync:nozzle-exits -- --source <path to mmrocket-sim/packages/app/src/data/nozzles.json>

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { arg } from './lib/args.mjs';

const CATALOG = fileURLToPath(new URL('../public/data/motors.generated.json', import.meta.url));
const OUT = fileURLToPath(new URL('../src/services/motors/nozzleExits.generated.json', import.meta.url));

const source = arg('source');
if (!source) throw new Error('Pass --source <path to mmrocket-sim nozzles.json>');

const db = JSON.parse(readFileSync(source, 'utf8'));
const catalogFile = JSON.parse(readFileSync(CATALOG, 'utf8'));
const catalog = Array.isArray(catalogFile) ? catalogFile : catalogFile.motors;
if (!Array.isArray(catalog)) throw new Error('motors.generated.json holds no motor list');

const norm = (s) =>
  String(s ?? '')
    .toUpperCase()
    .replace(/[\s-]/g, '');
const MAKERS = { AeroTech: 'AeroTech', Loki: 'Loki' };

const rows = [];
const unmatched = [];
const ambiguous = [];
for (const r of db.motors ?? []) {
  const exit = r.exitDiameterM;
  if (typeof exit !== 'number' || !Number.isFinite(exit) || !(exit > 0)) continue;
  const maker = MAKERS[r.manufacturer];
  if (!maker) continue;
  const names = [r.catalogDesignation, r.designation].filter(Boolean).map(norm);
  const found = catalog.filter(
    (m) =>
      m.manufacturer === maker &&
      (names.includes(norm(m.code)) || names.includes(norm(m.designation))) &&
      (!r.casingDiameterMm || Math.abs(m.diameter - r.casingDiameterMm) < 1.5),
  );
  if (found.length === 0) {
    unmatched.push(`${r.manufacturer} ${r.designation}`);
    continue;
  }
  if (found.length > 1) {
    ambiguous.push(`${r.manufacturer} ${r.designation}`);
    continue;
  }
  const m = found[0];
  const confidence = ['high', 'medium', 'low'].includes(r.exitConfidence) ? r.exitConfidence : 'low';
  const throat = r.throatDiameterM;
  rows.push({
    manufacturer: m.manufacturer,
    code: m.code ?? m.designation,
    diameter: m.diameter,
    exit: Number(exit.toPrecision(6)),
    ...(typeof throat === 'number' && Number.isFinite(throat) && throat > 0
      ? { throat: Number(throat.toPrecision(6)) }
      : {}),
    confidence,
    ...(r.nozzlePartNo ? { part: r.nozzlePartNo } : {}),
  });
}
rows.sort((a, b) => a.manufacturer.localeCompare(b.manufacturer) || a.code.localeCompare(b.code));

const out = {
  source: `mmrocket-sim nozzles.json (${db.generated ?? 'undated'}): ${db.source ?? ''}`.trim(),
  license: 'GPL-3.0, from mmrocket-sim (https://github.com/mtnmanak/mmrocket-sim)',
  motors: rows,
};
writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
console.log(`${rows.length} motors written; ${unmatched.length} not in the catalog, ${ambiguous.length} ambiguous.`);
for (const u of [...unmatched, ...ambiguous]) console.log(`  skipped: ${u}`);
