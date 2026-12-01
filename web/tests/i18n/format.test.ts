import { describe, it, expect } from 'vitest';
import {
  fmtSig,
  fmtSiteTime,
  fmtUpTo,
  ladderDigits,
  partLabel,
  stageLabel,
  tickDigits,
  fmtPercent,
  withUnit,
  colWithUnit,
  fmtDateTime,
  fmtRelativeAge,
  fmtCalibers,
  fmtSpoken,
} from '../../src/i18n/format';
import { NO_VALUE } from '../../src/i18n/noValue';
import i18n from '../../src/i18n';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { siToUi } from '../../src/prefs/units';
import { DROGUE_BAND, MAIN_BAND } from '../../src/services/flight/recoverySizing';

describe('fmtSpoken', () => {
  it("names each distance unit in full, in the language's plural", () => {
    expect(fmtSpoken(275, 'm')).toBe('275 meters');
    expect(fmtSpoken(900, 'ft')).toBe('900 feet');
    expect(fmtSpoken(1, 'ft')).toBe('1 foot');
    expect(fmtSpoken(1.25, 'km')).toBe('1.3 kilometers');
    expect(fmtSpoken(0.4, 'mi')).toBe('0.4 miles');
    expect(fmtSpoken(30, 'yd')).toBe('30 yards');
  });

  it('follows the language', async () => {
    await i18n.changeLanguage('de');
    try {
      expect(fmtSpoken(275, 'm')).toBe('275 Meter');
    } finally {
      await i18n.changeLanguage('en');
    }
  });

  it('keeps a unit it has no name for as its symbol', () => {
    expect(fmtSpoken(12, 'furlong')).toBe('12 furlong');
  });
});

describe('ladderDigits', () => {
  it('gives fewer decimals the larger the number', () => {
    expect(ladderDigits(1234)).toBe(0);
    expect(ladderDigits(30.44)).toBe(1);
    expect(ladderDigits(4.572)).toBe(2);
    expect(ladderDigits(0.349)).toBe(3);
  });

  it('reads the magnitude, not the sign', () => {
    expect(ladderDigits(-30.44)).toBe(1);
  });
});

describe('fmtUpTo', () => {
  it('drops decimals a round number does not need', () => {
    expect(fmtUpTo(20, 1)).toBe('20');
    expect(fmtUpTo(15, 1)).toBe('15');
  });

  it('keeps the ones it does', () => {
    expect(fmtUpTo(30.44, 1)).toBe('30.4');
    expect(fmtUpTo(8.9408, 1)).toBe('8.9');
  });

  it('is a dash for a value that is not a number', () => {
    expect(fmtUpTo(Number.NaN, 1)).toBe(NO_VALUE);
    expect(fmtUpTo(Number.POSITIVE_INFINITY, 1)).toBe(NO_VALUE);
  });
});

describe('withUnit', () => {
  it('closes degrees up against the number and spaces everything else', () => {
    expect(withUnit('20', '°')).toBe('20°');
    expect(withUnit('8.9', 'm/s')).toBe('8.9 m/s');
    expect(withUnit('15–20', 'ft/s')).toBe('15–20 ft/s');
  });
});

describe('a descent band in the reader unit', () => {
  const band = (b: { min: number; max: number }, sym: string) =>
    withUnit(`${fmtUpTo(siToUi('velocity', sym, b.min), 1)}–${fmtUpTo(siToUi('velocity', sym, b.max), 1)}`, sym);

  it('stays round in the unit it was authored in', () => {
    expect(band(MAIN_BAND, 'ft/s')).toBe('15–20 ft/s');
    expect(band(DROGUE_BAND, 'ft/s')).toBe('50–75 ft/s');
  });

  it('carries one decimal into the units that need it', () => {
    expect(band(MAIN_BAND, 'm/s')).toBe('4.6–6.1 m/s');
    expect(band(DROGUE_BAND, 'm/s')).toBe('15.2–22.9 m/s');
  });
});

describe('stageLabel', () => {
  it('names a stage by its own name, else by an interpolated number', async () => {
    const t = i18n.getFixedT('ja');
    expect(stageLabel(t, 1)).toBe('第 2 段');
    expect(stageLabel(t, 1, '  ')).toBe('第 2 段');
    expect(stageLabel(t, 0, 'Booster')).toBe('Booster');
  });

  it('is the only way a view numbers a stage', () => {
    const src = resolve(__dirname, '../../src');
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) {
          if (entry !== 'vendor' && entry !== 'locales') walk(path);
        } else if (/\.tsx?$/.test(entry)) {
          const text = readFileSync(path, 'utf8');
          if (/t\('flight\.stage'\)\}\s*\$\{|\|\|\s*`Stage \$\{/.test(text)) offenders.push(path.slice(src.length + 1));
        }
      }
    };
    walk(src);
    expect(offenders).toEqual([]);
  });
});

describe('partLabel', () => {
  const t = i18n.getFixedT('en');
  it('falls back to the translated type for an empty or blank name', () => {
    expect(partLabel(t, { type: 'bodytube', name: '' })).toBe(t('part.bodytube'));
    expect(partLabel(t, { type: 'bodytube', name: '  ' })).toBe(t('part.bodytube'));
    expect(partLabel(t, { type: 'bodytube' })).toBe(t('part.bodytube'));
    expect(partLabel(t, { type: 'bodytube', name: ' Airframe ' })).toBe('Airframe');
    expect(partLabel(t, { type: 'widget' })).toBe('widget');
  });
});

// toPrecision/toExponential ignore the locale ("0.001234" beside "0,12" in German).
describe('fmtSig', () => {
  it('keeps four significant figures in the reader locale', async () => {
    await i18n.changeLanguage('de');
    try {
      expect(fmtSig(0.0012345, 4)).toBe('0,001235');
      expect(fmtSig(0.00001234, 4)).toMatch(/^1,234E-5$/);
    } finally {
      await i18n.changeLanguage('en');
    }
    expect(fmtSig(0.0012345, 4)).toBe('0.001235');
    expect(fmtSig(0, 4)).toBe('0');
    expect(fmtSig(Number.NaN, 4)).toBe(NO_VALUE);
  });
});

describe('fmtSiteTime', () => {
  const at = Date.UTC(2026, 6, 4, 18, 30);

  it('formats on the site clock and names the zone', () => {
    const s = fmtSiteTime(at, 'America/Denver');
    expect(s).toMatch(/2026/);
    expect(s).toMatch(/12:30/);
    expect(s).toMatch(/MDT|GMT-6/);
  });

  it('falls back to the viewer clock for a zone the browser rejects', () => {
    expect(() => fmtSiteTime(at, 'Not/AZone')).not.toThrow();
    expect(fmtSiteTime(at, 'Not/AZone')).toMatch(/2026/);
  });

  it('reads a malformed stored instant as no value instead of throwing', () => {
    expect(fmtSiteTime('not a date', 'America/Denver')).toBe(NO_VALUE);
    expect(fmtSiteTime('not a date', 'Not/AZone')).toBe(NO_VALUE);
  });

  it('leaves out the year or the date when asked', () => {
    expect(fmtSiteTime(at, 'UTC', { year: false })).not.toMatch(/2026/);
    expect(fmtSiteTime(at, 'UTC', { timeOnly: true })).toMatch(/^18:30$|^06:30 PM$/);
  });

  it('is how the components format a site time', () => {
    const dir = resolve(__dirname, '../../src/components');
    const offenders: string[] = [];
    const walk = (d: string) => {
      for (const entry of readdirSync(d)) {
        const path = join(d, entry);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(entry) && /DateTimeFormat\([^)]*\{[^}]*timeZone/s.test(readFileSync(path, 'utf8'))) {
          offenders.push(path.slice(dir.length + 1));
        }
      }
    };
    walk(dir);
    expect(offenders).toEqual([]);
  });
});

describe('tickDigits', () => {
  it('gives each nice step the decimals it needs', () => {
    expect(tickDigits(2.5)).toBe(1);
    expect(tickDigits(25)).toBe(0);
    expect(tickDigits(0.25)).toBe(2);
    expect(tickDigits(0.025, 0, 3)).toBe(3);
    expect(tickDigits(5)).toBe(0);
    expect(tickDigits(0.5)).toBe(1);
  });

  it('never gives fewer than the axis asks for', () => {
    expect(tickDigits(1, 2)).toBe(2);
    expect(tickDigits(0.05, 1)).toBe(2);
  });

  it('reads every multiple of a step exactly', () => {
    for (const step of [0.25, 2.5, 0.5, 5, 0.2]) {
      for (let k = 0; k <= 8; k++) {
        const v = Number((k * step).toFixed(6));
        expect(Number(v.toFixed(tickDigits(step))), `${k} × ${step}`).toBe(v);
      }
    }
  });
});

describe('fmtPercent', () => {
  it('writes a percent the way the locale does', async () => {
    expect(fmtPercent(12)).toBe('12%');
    expect(fmtPercent(12.34, 1)).toBe('12.3%');
    await i18n.changeLanguage('fr');
    try {
      expect(fmtPercent(12)).toMatch(/^12\s%$/u);
    } finally {
      await i18n.changeLanguage('en');
    }
  });

  it('reads the no-value dash for a figure it cannot show', () => {
    expect(fmtPercent(Number.NaN)).toBe(NO_VALUE);
  });
});

describe('colWithUnit', () => {
  it('puts the unit in parentheses after the heading', () => {
    expect(colWithUnit('Impulse', 'N·s')).toBe('Impulse (N·s)');
  });
});

describe('fmtDateTime', () => {
  it('formats a stamp in the app language', () => {
    expect(fmtDateTime(Date.UTC(2026, 10, 11, 12), { dateStyle: 'medium', timeZone: 'UTC' })).toBe('Nov 11, 2026');
  });

  it('reads a stamp that is not a date as the no-value dash instead of throwing', () => {
    expect(fmtDateTime(Number.NaN)).toBe(NO_VALUE);
  });
});

describe('fmtRelativeAge', () => {
  it('says just now under a minute, then minutes, then hours', () => {
    expect(fmtRelativeAge(30_000, 'just now')).toBe('just now');
    expect(fmtRelativeAge(5 * 60_000, 'just now')).toBe('5 minutes ago');
    expect(fmtRelativeAge(2 * 3_600_000, 'just now')).toBe('2 hours ago');
  });
});

describe('fmtCalibers', () => {
  it("reads in each locale's own unit, the one every caliber readout uses", async () => {
    try {
      for (const lang of ['pl', 'ru', 'de']) {
        await i18n.changeLanguage(lang);
        const unit = (
          JSON.parse(readFileSync(resolve(__dirname, `../../src/i18n/locales/${lang}.json`), 'utf8')) as {
            stability: { caliber: string };
          }
        ).stability.caliber;
        expect(fmtCalibers(1.5, i18n.t.bind(i18n))).toBe(
          `${new Intl.NumberFormat(lang, { minimumFractionDigits: 2 }).format(1.5)} ${unit}`,
        );
      }
    } finally {
      await i18n.changeLanguage('en');
    }
  });

  it('reads a margin with no value as the dash and the unit, as any readout does', () => {
    expect(fmtCalibers(NaN, i18n.t.bind(i18n))).toBe(`${NO_VALUE} cal`);
  });
});
