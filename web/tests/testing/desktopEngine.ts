import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib';
import { afterAll, beforeAll } from 'vitest';
import { startDesktopEngine } from '../../scripts/lib/desktopEngine.mjs';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';

export type RawEngine = NonNullable<Parameters<typeof __setEngineForTests>[0]>;

type Functions = Record<string, (...args: unknown[]) => unknown>;
/** An answer: text, a whole or finite number, a boolean or nothing as it is; a thrown message and other numbers apart. */
type Answer = string | number | boolean | null | { error: string } | { number: string };

let started: Functions | undefined;
const live = (): Functions => (started ??= startDesktopEngine().engine);

/** OpenRocket as desktop runs it, in place of a build's exports: one JVM for the test file, ended with its process. */
export const desktopEngine = (): RawEngine => live() as unknown as RawEngine;

const recording = process.env.ASTRA_WRITE_DESKTOP === '1';

/** Reads no design and no setting answers differently for: each is found by its arguments alone. */
const STATELESS = new Set(['checkExpressions', 'getMotorSimilarity', 'getMotorStatistics', 'getStandardPressure']);

const written = (_key: string, v: unknown): unknown =>
  typeof v === 'number' && (!Number.isFinite(v) || Object.is(v, -0)) ? `number ${Object.is(v, -0) ? '-0' : v}` : v;

function asAnswer(read: () => unknown): Answer {
  let v: unknown;
  try {
    v = read();
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  if (typeof v === 'number' && (!Number.isFinite(v) || Object.is(v, -0))) {
    return { number: Object.is(v, -0) ? '-0' : String(v) };
  }
  return v === undefined ? null : (v as Answer);
}

function given(a: Answer): unknown {
  if (a === null) return undefined;
  if (typeof a !== 'object') return a;
  if ('error' in a) throw new Error(a.error);
  return Number(a.number);
}

/**
 * Desktop OpenRocket's answers, kept in tests/engine/desktopAnswers/<name>.json.br. Each is found by its call and every
 * call since the last reset, as a read can settle a design for the next; so the tests run in any order, and a changed
 * input finds no answer instead of another question's. With ASTRA_WRITE_DESKTOP=1 desktop OpenRocket answers (it needs
 * the engine-java and engine-astra checkouts) and `save` writes them.
 */
export function recordedDesktop(name: string): { engine: RawEngine; save: () => void } {
  const file = join(import.meta.dirname, '../engine/desktopAnswers', `${name}.json.br`);
  let answers: Record<string, Answer> | null = recording ? {} : null;
  const recorded = (): Record<string, Answer> =>
    (answers ??= JSON.parse(brotliDecompressSync(readFileSync(file)).toString()) as Record<string, Answer>);
  let since = '';
  let unit = '';
  /** The JVM's handle of each design built since the reset; the tests are given its place here. */
  let handles: number[] = [];

  const call = (method: string, args: unknown[]): unknown => {
    if (method === 'reset') {
      since = '';
      handles = [];
      if (recording) live().reset!();
      return undefined;
    }
    if (method === 'setLengthUnit') {
      unit = String(args[0]);
      if (recording) live().setLengthUnit!(unit);
      return undefined;
    }
    const stateless = STATELESS.has(method);
    const key = createHash('sha256')
      .update(JSON.stringify([stateless ? '' : since, stateless ? '' : unit, method, args], written))
      .digest('base64url')
      .slice(0, 16);
    if (!stateless) since = key;
    if (recording) {
      const builds = method === 'buildRocket';
      const passed = builds || stateless ? args : [handles[args[0] as number], ...args.slice(1)];
      recorded()[key] = asAnswer(() => {
        const answer = live()[method]!(...passed);
        return builds ? handles.push(answer as number) - 1 : answer;
      });
    }
    const answer = recorded()[key];
    if (answer === undefined) {
      throw new Error(`desktop OpenRocket was not recorded answering this ${method}: npm run record:desktop`);
    }
    return given(answer);
  };

  return {
    engine: new Proxy({} as Functions, {
      // `await` asks any object for `then`.
      get: (_target, method) =>
        typeof method === 'symbol' || method === 'then' ? undefined : (...args: unknown[]) => call(method, args),
    }) as unknown as RawEngine,
    save: () => {
      if (!recording) return;
      mkdirSync(dirname(file), { recursive: true });
      const text = Buffer.from(JSON.stringify(recorded()));
      const params = { [constants.BROTLI_PARAM_LGWIN]: 24, [constants.BROTLI_PARAM_SIZE_HINT]: text.length };
      writeFileSync(file, brotliCompressSync(text, { params }));
    },
  };
}

/** The engine every test of the calling file reads OpenRocket from: desktop's recorded answers, kept under `name`. */
export function onRecordedDesktop(name: string): RawEngine {
  const { engine, save } = recordedDesktop(name);
  beforeAll(() => __setEngineForTests(engine));
  afterAll(() => {
    __setEngineForTests(null);
    save();
  });
  return engine;
}
