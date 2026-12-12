// cspell:ignore jvmargs -- a Gradle property name
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// Gradle runs what it downloads. Each of the three builds checks every artifact against a committed SHA-256, and
// every launch checks the wrapper first (engine-java/gradle-pins.mjs).

// LF always: engine-java has no .gitattributes, so a Windows checkout of it has CRLF, which `.*\n` cannot cross.
const repo = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../../../${path}`, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

// Build output, dependencies and the untracked upstream checkouts.
const SKIP = new Set([
  'node_modules',
  '.git',
  '.gradle',
  'build',
  'bin',
  'target',
  'dist',
  '.docusaurus',
  '.openrocket-src',
  '.openrocket-build',
  'test-results',
  'playwright-report',
]);

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) out.push(relative(ROOT, join(dir, e.name)).replace(/\\/g, '/'));
    else if (!SKIP.has(e.name) && !e.name.startsWith('dist-')) walk(join(dir, e.name), out);
  }
  return out;
}

// Any trust entry exempts artifacts from the check, whatever attribute it starts with.
const TRUST = /<trust\b/;

// `org.gradle.dependency.verification=off|lenient` in a properties file or a `-D`, or `--dependency-verification`.
const SWITCH = /dependency[.-]verification/i;

// The short form of `--dependency-verification`.
const SHORT_SWITCH = /(?:^|[\s'"`])-F(?:$|[\s'"`=])/m;

const METADATA = {
  'the engine build': 'engine-java/gradle/verification-metadata.xml',
  'the reference build': 'engine-java/reference/gradle/verification-metadata.xml',
  "upstream OpenRocket's build": 'engine-java/extract/upstream-verification-metadata.xml',
};

describe('Gradle dependency verification', () => {
  it.each(Object.entries(METADATA))('is on for %s, by SHA-256', (_build, path) => {
    const xml = repo(path);
    expect(xml).toMatch(/<verify-metadata>true<\/verify-metadata>/);
    const hashes = [...xml.matchAll(/<sha256 value="([0-9a-f]+)"/g)].map((m) => m[1]!);
    expect(hashes.length).toBeGreaterThan(50);
    for (const h of hashes) expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(xml).not.toMatch(TRUST);
  });

  it('catches every trust form and every way to turn verification off', () => {
    for (const t of [
      '<trust group="g"/>',
      '<trust file=".*" regex="true"/>',
      '<trust name="x"/>',
      '<trust\n  group="g"/>',
    ]) {
      expect(t, t).toMatch(TRUST);
    }
    expect('<trusted-artifacts>').not.toMatch(TRUST);
    expect('org.gradle.dependency.verification=off').toMatch(SWITCH);
    expect('org.gradle.jvmargs=-Dorg.gradle.dependency.verification=lenient').toMatch(SWITCH);
    expect("['--dependency-verification=off']").toMatch(SWITCH);
    expect("['-F', 'off']").toMatch(SHORT_SWITCH);
    expect('exec gradle -F lenient build').toMatch(SHORT_SWITCH);
    expect("['--write-verification-metadata', 'sha256']").not.toMatch(SWITCH);
  });

  describe('is not turned off by a properties file or a launcher', () => {
    const files = walk(ROOT);
    const properties = files.filter((f) => /(^|\/)gradle(-wrapper)?\.properties$/.test(f));
    const launchers = files.filter(
      (f) =>
        /(^|\/)gradlew(\.bat)?$/.test(f) ||
        /(^|\/)[^/]*\.gradle(\.kts)?$/.test(f) ||
        (f.startsWith('engine-java/') && /\.(mjs|bat|sh)$/.test(f)) ||
        /^\.github\/workflows\/[^/]+\.ya?ml$/.test(f),
    );

    it('finds the files it checks', () => {
      expect(properties).toEqual(
        expect.arrayContaining([
          'engine-java/gradle.properties',
          'engine-java/gradle/wrapper/gradle-wrapper.properties',
        ]),
      );
      expect(launchers).toEqual(
        expect.arrayContaining([
          'engine-java/gradlew',
          'engine-java/gradlew.bat',
          'engine-java/gradle-exec.mjs',
          'engine-java/build-openrocket.mjs',
          'engine-java/build.gradle',
        ]),
      );
    });

    it.each(properties)('%s', (path) => {
      const settings = repo(path).replace(/^\s*[#!].*$/gm, '');
      expect(settings).not.toMatch(SWITCH);
    });

    it.each(launchers)('%s', (path) => {
      const text = repo(path);
      expect(text).not.toMatch(SWITCH);
      if (!path.startsWith('.github/')) expect(text).not.toMatch(SHORT_SWITCH);
    });
  });

  it("copies the upstream file into upstream's checkout before it builds", () => {
    const script = repo('engine-java/build-openrocket.mjs');
    expect(script).toContain("join(HERE, 'extract', 'upstream-verification-metadata.xml')");
    expect(script).toMatch(/if \(!writeVerification\) \{[\s\S]*?copyFileSync\(VERIFICATION, metadata\)/);
    // The checks come before Gradle is first started.
    expect(script.indexOf('withPinnedDistribution(BUILD)')).toBeLessThan(script.indexOf('execFileSync(gradlew'));
    expect(script.indexOf('copyFileSync(VERIFICATION, metadata)')).toBeLessThan(script.indexOf('execFileSync(gradlew'));
  });

  it('checks the wrapper on every engine-java launch', () => {
    const exec = repo('engine-java/gradle-exec.mjs');
    expect(exec).toMatch(/export function gradleArgv\([^)]*\) \{\s*(?:\/\/.*\n\s*)*assertPinnedWrapper\(engineRoot\);/);
  });

  it('runs every engine-java Gradle build through that launcher', () => {
    for (const path of [
      'engine-java/build-engine.mjs',
      'engine-java/test/parity/parity.mjs',
      'engine-java/reference/run.mjs',
    ]) {
      const code = repo(path).replace(/^\s*\/\/.*$/gm, '');
      expect(code, path).toContain('gradleArgv(');
      expect(code, path).not.toMatch(/['"`]\.\/gradlew|gradlew\.bat/);
    }
  });
});
