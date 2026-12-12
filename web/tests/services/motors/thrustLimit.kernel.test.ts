// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { RocketTree } from '../../../src/engine/types';
import { MAX_THRUST_N } from '../../../src/services/motors/curveFinalize';
import { parseEng } from '../../../src/services/motors/engParser';
import { parseRse } from '../../../src/services/motors/rseParser';
import { customMotorToSpec } from '../../../src/services/motors/motorSpec';
import type { CustomMotor } from '../../../src/services/motors/motorStore';
import { loadEngine } from '../../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';
import { engineJavaDir } from '../../../scripts/lib/engineCheckouts.mjs';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

// `ThrustCurveMotor.Builder.build` refuses a thrust above MAX_THRUST (`t > MAX_THRUST`), so the limit itself flies.

const ENGINE_JAVA = engineJavaDir();
const ABOVE = 10_000_000.001;

const eng = (peak: number) => `TC10 24 70 3-5 0.010 0.025 Test Mfr
0 0
0.5 ${peak}
1.0 0
`;
const rse = (peak: number) => `<?xml version="1.0" encoding="UTF-8"?>
<engine-database><engine-list>
  <engine mfg="Test" code="J350-14" Type="reloadable" dia="38" len="186" initWt="822" propWt="447" delays="6" auto-calc-mass="0" auto-calc-cg="0">
    <data>
      <eng-data t="0" f="0" m="447" cg="93"/>
      <eng-data t="0.5" f="${peak}" m="300" cg="90"/>
      <eng-data t="1.5" f="0" m="0" cg="85"/>
    </data>
  </engine>
</engine-list></engine-database>`;

const TREE = {
  components: [
    {
      type: 'stage',
      id: 'stage',
      children: [
        { type: 'nosecone', id: 'nose', length: 0.15, aftRadius: 0.025, thickness: 0.002 },
        {
          type: 'bodytube',
          id: 'tube',
          length: 0.4,
          outerRadius: 0.025,
          thickness: 0.001,
          children: [
            {
              type: 'innertube',
              id: 'mount',
              motorMount: true,
              length: 0.1,
              outerRadius: 0.02,
              thickness: 0.0005,
              position: { method: 'bottom', offset: 0 },
            },
          ],
        },
      ],
    },
  ],
} as unknown as RocketTree;

/** What the kernel's builder says of the motor: null when it takes it, else its error. */
async function kernelRefusal(motor: CustomMotor): Promise<string | null> {
  const engine = await loadEngine();
  const spec = customMotorToSpec(motor, 3);
  engine.reset();
  const handle = engine.buildRocket(JSON.stringify(TREE));
  try {
    engine.setMotorById(
      handle,
      'mount',
      spec.designation,
      spec.diameter,
      spec.length,
      spec.times,
      spec.thrusts,
      spec.masses,
      spec.cgX,
      spec.ejectionDelay,
    );
    return null;
  } catch (e) {
    return String(e);
  }
}

describe('the motor thrust limit', () => {
  it.skipIf(!ENGINE_JAVA)('is the kernel’s MAX_THRUST', () => {
    const java = readFileSync(join(ENGINE_JAVA!, 'src/java/info/openrocket/core/motor/ThrustCurveMotor.java'), 'utf8');
    const stated = /MAX_THRUST\s*=\s*([0-9.eE+]+)\s*;/.exec(java);
    expect(stated).not.toBeNull();
    expect(MAX_THRUST_N).toBe(Number(stated![1]));
  });

  it.each([
    ['.eng', (peak: number) => parseEng(eng(peak))],
    ['.rse', (peak: number) => parseRse(rse(peak))],
  ] as const)(
    'a %s file takes a curve at the limit, which the kernel flies, and refuses one above it',
    async (_k, parse) => {
      const [motor] = parse(MAX_THRUST_N);
      expect(Math.max(...motor!.samples.map((s) => s.thrust))).toBe(MAX_THRUST_N);
      expect(await kernelRefusal(motor!)).toBeNull();
      expect(() => parse(ABOVE)).toThrow(expect.objectContaining({ key: expect.stringMatching(/ThrustTooHigh$/) }));
    },
  );

  it('is where the kernel’s builder starts refusing', async () => {
    // The parsers refuse above it, so the curve is built by hand.
    const [motor] = parseEng(eng(MAX_THRUST_N));
    const above = {
      ...motor!,
      samples: motor!.samples.map((s) => (s.thrust === MAX_THRUST_N ? { ...s, thrust: ABOVE } : s)),
    };
    expect(await kernelRefusal(above)).not.toBeNull();
  });
});
