import { describe, expect, it } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { goldenLineMatch, linesMatch } from '../../../engine-java/test/parity/lineMatch.mjs';
// @ts-expect-error - a plain .mjs build script helper, no types
import { jvmReference, readGoldenText, writeGoldenText } from '../../../engine-java/test/parity/golden.mjs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

type Match = 'exact' | 'ulp' | false;
const golden = goldenLineMatch as (
  golden: string | undefined,
  actual: string | undefined,
  samePlatform: boolean,
) => Match;
const across = linesMatch as (a: string | undefined, b: string | undefined, forGolden?: boolean) => Match;

// A recorded flight line, and the same flight after a patch scales gravity by 0.2%.
const apogee = 'flight.basic|apogee|412.5371';
const scaled = `flight.basic|apogee|${(412.5371 / 1.002).toFixed(4)}`;

describe('the golden comparison', () => {
  it('refuses a 0.2% flight change on the platform that recorded the golden', () => {
    expect(golden(apogee, scaled, true)).toBe(false);
  });

  it('still allows that change on another platform, where the drift band applies', () => {
    expect(golden(apogee, scaled, false)).toBe('ulp');
  });

  it('passes an identical line on either platform', () => {
    expect(golden(apogee, apogee, true)).toBe('exact');
    expect(golden(apogee, apogee, false)).toBe('exact');
  });

  it('refuses a line that is missing or extra on either platform', () => {
    expect(golden(apogee, undefined, true)).toBe(false);
    expect(golden(undefined, apogee, false)).toBe(false);
  });

  it('gives no band to a non-flight line on another platform', () => {
    expect(golden('atmosphere|density|1.225', 'atmosphere|density|1.2250001', false)).toBe(false);
  });
});

type Golden = { error: string | null; data: string[]; recordedOn?: string | null; version?: number };
const read = readGoldenText as (text: string) => Golden;
const write = writeGoldenText as (data: string[], platform: string, meta: string) => string;
const reference = jvmReference as (raw: string, os: string) => { lines: string[]; platform: string | null };

describe('the golden file', () => {
  const data = [apogee, 'atmosphere|density|1.225'];
  const recorded = write(data, 'win32-x64 Eclipse_Temurin_21.0.12.1+1-LTS', 'generated=x commit=y');

  it('reads back what it writes, with the platform it was recorded on', () => {
    expect(read(recorded)).toMatchObject({
      error: null,
      data,
      recordedOn: 'win32-x64 Eclipse_Temurin_21.0.12.1+1-LTS',
    });
  });

  it('fails its own hash when the recording platform line is edited or deleted', () => {
    const moved = recorded.replace(/^# recorded on: .*$/m, '# recorded on: elsewhere');
    expect(read(moved).error).toMatch(/sha256/);
    const gone = recorded.replace(/^# recorded on: .*\n/m, '');
    expect(read(gone).error).not.toBeNull();
  });

  it('fails its own hash when a value is edited', () => {
    expect(read(recorded.replace('412.5371', '412.5372')).error).toMatch(/sha256/);
  });

  it('refuses a v1 file, which a restore could use to switch the exact rule off with no hash to forge', () => {
    const digest = createHash('sha256')
      .update(data.join('\n') + '\n')
      .digest('hex');
    const v1 = `# golden v1 sha256=${digest} lines=2\n# recorded on: win32-x64 anything\n\n${data.join('\n')}\n`;
    expect(read(v1).error).toMatch(/v1/);
  });

  it('refuses a second header', () => {
    expect(read(`${recorded.split('\n')[0]}\n${recorded}`).error).not.toBeNull();
  });

  it('is the file on disk, recorded as v2', () => {
    const onDisk = readFileSync(
      fileURLToPath(new URL('../../../engine-java/test/parity/golden.txt', import.meta.url)),
      'utf8',
    );
    expect(read(onDisk).error).toBeNull();
  });
});

describe('the JVM that writes the reference', () => {
  it('is named by the line parityJvm prints, which is not compared', () => {
    const raw = `#jvm|Eclipse Temurin|21.0.12.1+1-LTS\n${apogee}\n`;
    expect(reference(raw, 'win32-x64')).toEqual({
      lines: [apogee],
      platform: 'win32-x64 Eclipse_Temurin_21.0.12.1+1-LTS',
    });
  });

  it('is not the launcher a JAVA_TOOL_OPTIONS notice speaks for', () => {
    const raw = `Picked up JAVA_TOOL_OPTIONS: -Dx=1\n#jvm|Eclipse Temurin|21.0.12.1+1-LTS\n${apogee}\n`;
    expect(reference(raw, 'win32-x64').platform).toBe('win32-x64 Eclipse_Temurin_21.0.12.1+1-LTS');
  });

  it('is unknown without that line, which never matches a recorded platform', () => {
    expect(reference(`${apogee}\n`, 'win32-x64').platform).toBeNull();
  });
});

describe('the comparison between targets', () => {
  it('keeps the cross-target flight band, which the golden narrows', () => {
    const drift = `flight.basic|apogee|${(412.5371 * 1.004).toFixed(4)}`;
    expect(across(apogee, drift)).toBe('ulp');
    expect(across(apogee, drift, true)).toBe(false);
  });
});
