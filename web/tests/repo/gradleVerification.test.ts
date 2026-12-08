import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Gradle runs what it downloads. Each of the three builds checks every artifact against a committed SHA-256, and
// every launch checks the wrapper first (engine-java/gradle-pins.mjs).

// LF always: engine-java has no .gitattributes, so a Windows checkout of it has CRLF, which `.*\n` cannot cross.
const repo = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../../../${path}`, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');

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
    expect(xml).not.toMatch(/<trust\s+group=/);
  });

  it("copies the upstream file into upstream's checkout before it builds", () => {
    const script = repo('web/scripts/build-openrocket.mjs');
    expect(script).toContain("'../../engine-java/extract/upstream-verification-metadata.xml'");
    expect(script).toMatch(/if \(!writeVerification\) \{[\s\S]*?copyFileSync\(VERIFICATION, metadata\)/);
    // The checks come before Gradle is first started.
    expect(script.indexOf('withPinnedDistribution(ENGINE_BUILD)')).toBeLessThan(script.indexOf('execFileSync(gradlew'));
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
