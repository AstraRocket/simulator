import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The Privacy page names the features that send requests to AltimeterCloud, and promises they do not identify the
// app, which only the anonymous fetch frame delivers (docs/ARCHITECTURE.md, Open-Meteo requests).

const src = fileURLToPath(new URL('../../src/', import.meta.url));
const files = (readdirSync(src, { recursive: true }) as string[])
  .map((f) => f.replace(/\\/g, '/'))
  .filter((f) => /\.tsx?$/.test(f))
  .map((file) => ({ file, text: readFileSync(`${src}${file}`, 'utf8') }));

const CLIENT = 'services/altimeterCloud/altimeterCloud.ts';

/** Each module that starts a request, and the key of the feature's name. */
const CALLERS: Record<string, string> = {
  'services/landing/landingEstimate.ts': 'landing.title',
  'components/canvas/environment/EnvironmentLandingZone.tsx': 'env.landing.zone.predict',
};

const LOCALES = readdirSync(`${src}i18n/locales`).map((f) => f.replace('.json', ''));
const lookup = (locale: string, key: string): string => {
  const tree = JSON.parse(readFileSync(`${src}i18n/locales/${locale}.json`, 'utf8')) as Record<string, unknown>;
  return key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], tree) as string;
};

describe('AltimeterCloud requests', () => {
  it('go through the anonymous fetch frame, from one module', () => {
    const naming = files.filter((f) => f.text.includes('altimetercloud.com/api/') && !f.text.includes('/api/docs/'));
    expect(naming.map((f) => f.file)).toEqual([CLIENT]);
    expect(naming[0]!.text).toContain('await anonymousGet(url');
    expect(naming[0]!.text).not.toMatch(/\bfetch\(/);
  });

  it('come only from the features the Privacy page names', () => {
    const callers = files.filter((f) => /\b(?:fetchEnsembleWinds|landingOutlooks)\(\s*[^)\s]/.test(f.text));
    const starts = callers.map((f) => f.file).filter((f) => !/ensembleWinds|landingOutlook\.ts/.test(f));
    expect(starts.sort()).toEqual(Object.keys(CALLERS).sort());
  });

  it.each(LOCALES)('names them on the %s Privacy page', (locale) => {
    for (const key of Object.values(CALLERS)) {
      expect(lookup(locale, 'privacy.altimeterCloud')).toContain(lookup(locale, key));
    }
  });
});
