// RASAero II's own motor list, as desktop OpenRocket ships it (`datafiles/thrustcurves/RASAero/rasp.eng`, GPL-3.0, like
// this app). Save .CDX1 names a motor the way RASAero spells it there, as desktop's RASAeroCommonConstants
// .OPENROCKET_TO_RASAERO_MOTOR does; a name RASAero lacks stops RASAero II. Only what that lookup reads is kept: the
// maker, the exact name, the case diameter and length, and the delay list. No thrust curve.
//
// npm run sync:rasaero-motors                      (the engine-java extraction cache)
// npm run sync:rasaero-motors -- --src <openrocket checkout>

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';
import { arg } from './lib/args.mjs';
import { requireEngineJava } from './lib/engineCheckouts.mjs';

const OUT = fileURLToPath(new URL('../src/services/files/rasaero/raspMotors.generated.json', import.meta.url));
const REL = join('core', 'src', 'main', 'resources', 'datafiles', 'thrustcurves', 'RASAero', 'rasp.eng');

const die = (msg) => {
  console.error(`sync-rasaero-motors: ${msg}`);
  process.exit(1);
};

const src = arg('src') ?? join(requireEngineJava(), '.openrocket-src');
const path = join(src, REL);
if (!existsSync(path)) die(`no rasp.eng under ${src}; pass --src <openrocket checkout>`);

/** `RASAeroMotorsLoader.parseMotorHeader`: seven fields, a positive case, propellant no heavier than the motor. */
function parseHeader(line) {
  const t = line.trim();
  if (!t || t.startsWith(';')) return null;
  const f = t.split(/\s+/);
  if (f.length !== 7) return null;
  const [name, dia, len, delays, prop, total, maker] = f;
  const nums = [dia, len, prop, total].map(Number);
  if (!nums.every(Number.isFinite)) return null;
  const [diameter, length, propellant, loaded] = nums;
  if (diameter <= 0 || length <= 0 || propellant < 0 || loaded < propellant) return null;
  return [maker, name, diameter, length, delays];
}

// ISO-8859-1, as desktop reads it.
const rows = [];
const seen = new Set();
for (const line of readFileSync(path, 'latin1').split(/\r\n|[\r\n]/)) {
  const row = parseHeader(line);
  if (!row) continue;
  const key = JSON.stringify(row);
  if (seen.has(key)) continue;
  seen.add(key);
  rows.push(row);
}
if (!rows.length) die(`no motor headers in ${path}`);

const out = {
  source: 'OpenRocket core/src/main/resources/datafiles/thrustcurves/RASAero/rasp.eng (GPL-3.0)',
  columns: ['maker', 'name', 'diameterMm', 'lengthMm', 'delays'],
  motors: rows,
};
writeFileSync(OUT, `${JSON.stringify(out, null, 0).replace(/\],\[/g, '],\n[')}\n`, 'utf8');
console.log(`sync-rasaero-motors: wrote ${rows.length} motors from ${path}`);
