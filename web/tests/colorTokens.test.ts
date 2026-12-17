import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SRC = join(__dirname, '../src');
const PALETTE = [
  'slate',
  'gray',
  'zinc',
  'neutral',
  'stone',
  'red',
  'orange',
  'amber',
  'yellow',
  'lime',
  'green',
  'emerald',
  'teal',
  'cyan',
  'sky',
  'blue',
  'indigo',
  'violet',
  'purple',
  'fuchsia',
  'pink',
  'rose',
].join('|');
const UTILS =
  'bg|text|ring-offset|ring|border|fill|stroke|from|to|via|accent|divide|outline|placeholder|decoration|shadow|caret';
const RE = new RegExp(`(?:^|[\\s'"\`:{(\\[])((?:${UTILS})-(?:(?:${PALETTE})-\\d{2,3}|white|black))(?![\\w-])`, 'g');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === 'vendor' ? [] : sources(p);
    return /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}

describe('color tokens', () => {
  it('leaves no Tailwind palette color class in the source', () => {
    const found = sources(SRC).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(RE)].map((m) => `${relative(SRC, file)}: ${m[1]}`),
    );
    expect(found).toEqual([]);
  });

  it('keeps hex colors in code to the files whose colors are not the interface', () => {
    const ALLOWED: Record<string, string> = {
      'components/common/map/hazardStyle.ts': 'hazards painted over map imagery, the same in either theme',
      'services/design/partColors.ts': 'default paint of each kind of part: the rocket, not the UI',
      'services/design/appearance.ts': "desktop's appearance builder default paint: the rocket, not the UI",
      'services/files/rktImport.ts': "RockSim's color names, as its file format defines them",
      'services/exports/schematicExport.ts': 'the print colors a downloaded schematic is written in',
      'services/storage/settings.ts': 'defaults for user-chosen colors (flight phases, print templates)',
      'components/report/ReportPrintSettings.tsx': "the print template fill's default, a user-chosen color",
      'components/canvas/flight3d/body/smokeTrail.ts': "an ejection charge's smoke: the rocket's own colors",
      'components/canvas/flight3d/body/FlightFlames.tsx': "the motor flame's embers: the rocket's own colors",
      'components/canvas/rocket3d/RocketModel.tsx': 'black emission, which is no glow at all',
      'services/exports/flightVideo.ts': "a recorded video's overlay, fixed so the video does not depend on the theme",
      'components/canvas/photo/orkImages.ts':
        "a saved file's preview lights, fixed so the file does not depend on the theme",
      'components/canvas/photo/photoRender.ts': "Photo Studio's flame core and spark embers: the rocket's own colors",
      'services/motors/exhaust.ts': "each propellant's flame and smoke: the motor's own colors",
      'components/canvas/rocket3d/sceneColors.ts': 'what a scene token reads as where no stylesheet is loaded',
      'components/canvas/aero/aeroTables.ts': 'text on a cell whose shade is computed from its value',
      'services/app/helpSearch.ts': 'a search highlight inside the docs frame, which has its own stylesheet',
      'services/app/theme.ts': "the browser chrome color per theme, a meta tag's content that cannot read a variable",
    };
    const HEX = /['"]#[0-9a-fA-F]{3,8}['"]/;
    const offenders = sources(SRC)
      .map((file) => relative(SRC, file).split(sep).join('/'))
      .filter((rel) => !(rel in ALLOWED) && HEX.test(readFileSync(join(SRC, rel), 'utf8')));
    expect(offenders).toEqual([]);
  });

  // Tailwind emits an `@theme` variable only when a class uses it.
  it('defines every color token used in code on :root', () => {
    const css = readFileSync(join(SRC, 'index.css'), 'utf8');
    const rootBlocks = [...css.matchAll(/:root\s*\{([^}]*)\}/g)].map((m) => m[1]!).join('\n');
    const defined = new Set([...rootBlocks.matchAll(/--c-([\w-]+)\s*:/g)].map((m) => m[1]!));
    const used = new Set(
      sources(SRC).flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(/token\('([\w-]+)'\)/g)].map((m) => m[1]!),
      ),
    );
    expect([...used].filter((name) => !defined.has(name))).toEqual([]);
  });
});
