import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The Privacy page promises Open-Meteo requests do not identify the app, which only the anonymous fetch frame
// delivers (docs/ARCHITECTURE.md, Open-Meteo requests), and names every feature that sends them.

const web = fileURLToPath(new URL('../..', import.meta.url));
const walk = (dir: string, out: string[] = []): string[] => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'vendor') continue;
    const full = `${dir}/${entry}`;
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
};
const src = walk(`${web}src`).map((f) => ({ file: f.slice(`${web}src/`.length), text: readFileSync(f, 'utf8') }));
const OPEN_METEO = 'services/weather/openMeteo.ts';
const openMeteo = src.find((f) => f.file === OPEN_METEO)!.text;

/** Every function in openMeteo.ts that sends a request. */
const NETWORK = ['fetchElevation', 'searchPlaces', 'fetchElevations', 'fetchWeather'];

/** Each module that calls one, and the i18n key of the feature the Privacy page names for it. */
const CALLERS: Record<string, string> = {
  'components/sim/WeatherDialog.tsx': 'weather.fetch',
  'components/sim/PlaceSearchDialog.tsx': 'placeSearch.open',
  'services/landing/landingEstimate.ts': 'landing.title',
  'services/landing/terrain.ts': 'landing.title',
  'services/flight/forecastHours.ts': 'env.landing.flyHours',
};

const en = JSON.parse(readFileSync(`${web}src/i18n/locales/en.json`, 'utf8')) as Record<string, unknown>;
const lookup = (key: string): string => {
  const value = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en);
  expect(typeof value, key).toBe('string');
  return value as string;
};

describe('Open-Meteo requests', () => {
  it('lists every function in openMeteo.ts that sends one', () => {
    const asyncExports = [...openMeteo.matchAll(/^export async function (\w+)/gm)].map((m) => m[1]);
    expect(asyncExports.sort()).toEqual([...NETWORK].sort());
  });

  it('go through the anonymous fetch frame, never a plain fetch', () => {
    expect(openMeteo).toContain("import { AnonymousFetchError, anonymousGet } from './anonymousFetch'");
    expect(openMeteo).toMatch(/\(transport \?\? anonymousGet\)\(url, ctl\.signal\)/);
    const elsewhere = src
      .filter((f) => f.file !== OPEN_METEO)
      .filter((f) => /https:\/\/[a-z-]*api\.open-meteo\.com|\bfetchImpl\b|\bsetWeatherTransport\b/.test(f.text))
      .map((f) => f.file);
    expect(elsewhere).toEqual([]);
  });

  it('come only from the features the Privacy page names', () => {
    const callers = src
      .filter((f) => f.file !== OPEN_METEO)
      .filter((f) =>
        [...f.text.matchAll(/^import\s+\{([^}]*)\}\s+from\s+'[^']*weather\/openMeteo'/gm)].some((m) =>
          m[1]!
            .split(',')
            .map((s) => s.trim())
            .some((name) => NETWORK.includes(name)),
        ),
      )
      .map((f) => f.file.replace(/\\/g, '/'));
    // A new caller: add it here, and name its feature in privacy.weather in every locale.
    expect(callers.sort()).toEqual(Object.keys(CALLERS).sort());
  });

  it.each(Object.entries(CALLERS))('names %s on the Privacy page', (_file, key) => {
    expect(lookup('privacy.weather')).toContain(lookup(key));
  });
});
