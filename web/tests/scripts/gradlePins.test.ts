import { afterEach, describe, expect, it } from 'vitest';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
// @ts-expect-error - a plain .mjs build script helper, no types
import { assertPinnedWrapper, GRADLE_PINS, withPinnedDistribution } from '../../../engine-java/gradle-pins.mjs';

type Pin = { distribution: string; wrapperJar: string };
const pins = GRADLE_PINS as Record<string, Pin>;
const assertPinned = assertPinnedWrapper as (root: string) => string;
const withPinned = withPinnedDistribution as (root: string) => { original: string; pinned: string };

const engineJava = fileURLToPath(new URL('../../../engine-java', import.meta.url));
const realJar = join(engineJava, 'gradle', 'wrapper', 'gradle-wrapper.jar');
const URL_LINE = 'distributionUrl=https\\://services.gradle.org/distributions/gradle-9.8.2-bin.zip';

const roots: string[] = [];
afterEach(() => {
  for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true });
});

/** A wrapper directory with these properties and either the real jar or other bytes. */
function wrapper(properties: string, jar: 'real' | 'tampered' = 'real'): string {
  const root = mkdtempSync(join(tmpdir(), 'gradle-pin-'));
  roots.push(root);
  mkdirSync(join(root, 'gradle', 'wrapper'), { recursive: true });
  writeFileSync(join(root, 'gradle', 'wrapper', 'gradle-wrapper.properties'), properties);
  const jarPath = join(root, 'gradle', 'wrapper', 'gradle-wrapper.jar');
  if (jar === 'real') copyFileSync(realJar, jarPath);
  else writeFileSync(jarPath, 'not the wrapper');
  return root;
}

const pin = pins['9.8.2']!;

describe('a wrapper this repo commits', () => {
  it('is the pinned version, with its jar and distribution checksum', () => {
    expect(assertPinned(engineJava)).toBe('9.8.2');
  });

  it('is refused without the distribution checksum', () => {
    expect(() => assertPinned(wrapper(`${URL_LINE}\n`))).toThrow(/distributionSha256Sum=/);
  });

  it('is refused with a checksum other than the pin', () => {
    expect(() => assertPinned(wrapper(`${URL_LINE}\ndistributionSha256Sum=${'0'.repeat(64)}\n`))).toThrow(
      /distributionSha256Sum=/,
    );
  });

  it('is refused when its jar is not the published wrapper', () => {
    const props = `${URL_LINE}\ndistributionSha256Sum=${pin.distribution}\n`;
    expect(() => assertPinned(wrapper(props, 'tampered'))).toThrow(/is not Gradle 9\.8\.2's wrapper/);
  });

  it.each([
    ['an unpinned version', 'distributionUrl=https\\://services.gradle.org/distributions/gradle-9.9.0-bin.zip'],
    ['another host', 'distributionUrl=https\\://evil.example/distributions/gradle-9.8.2-bin.zip'],
    ['plain http', 'distributionUrl=http\\://services.gradle.org/distributions/gradle-9.8.2-bin.zip'],
    ['no distribution', 'distributionBase=GRADLE_USER_HOME'],
  ])('is refused for %s', (_case, line) => {
    expect(() => assertPinned(wrapper(`${line}\n`))).toThrow(/gradle: /);
  });
});

describe('a wrapper fetched from upstream', () => {
  it('gets the pinned checksum added, and keeps the rest as it was', () => {
    const root = wrapper(`distributionBase=GRADLE_USER_HOME\n${URL_LINE}\n`);
    const { original, pinned } = withPinned(root);
    expect(original).toBe(`distributionBase=GRADLE_USER_HOME\n${URL_LINE}\n`);
    expect(pinned).toBe(`${original}distributionSha256Sum=${pin.distribution}\n`);
  });

  it('gets a different checksum it states replaced with the pin', () => {
    const root = wrapper(`${URL_LINE}\ndistributionSha256Sum=${'1'.repeat(64)}\n`);
    expect(withPinned(root).pinned).toBe(`${URL_LINE}\ndistributionSha256Sum=${pin.distribution}\n`);
  });

  it('is refused before it runs when its jar is not the published wrapper', () => {
    expect(() => withPinned(wrapper(`${URL_LINE}\n`, 'tampered'))).toThrow(/is not Gradle 9\.8\.2's wrapper/);
  });
});

describe('the pins', () => {
  it('are full SHA-256 values', () => {
    for (const [version, p] of Object.entries(pins)) {
      expect(p.distribution, version).toMatch(/^[0-9a-f]{64}$/);
      expect(p.wrapperJar, version).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('match what the committed wrapper properties state', () => {
    const text = readFileSync(join(engineJava, 'gradle', 'wrapper', 'gradle-wrapper.properties'), 'utf8');
    expect(text).toContain(`distributionSha256Sum=${pin.distribution}`);
  });
});
