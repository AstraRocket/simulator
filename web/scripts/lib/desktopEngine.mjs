// OpenRocket as desktop runs it: engine-java's facade on the JVM, behind the same functions the JavaScript build
// exports, so a test or script drives either. Needs the engine-java and engine-astra checkouts (engineCheckouts.mjs)
// and their Java. Each call blocks until the JVM answers, as a call into the JavaScript build does.
import { resolve } from 'node:path';
import { MessageChannel, receiveMessageOnPort, Worker } from 'node:worker_threads';
import { requireEngineAstra, requireEngineJava } from './engineCheckouts.mjs';

/** What JSON cannot write, as its text. @param {string} _key @param {unknown} v */
const writable = (_key, v) =>
  typeof v === 'number' && (!Number.isFinite(v) || Object.is(v, -0)) ? (Object.is(v, -0) ? '-0' : String(v)) : v;

/**
 * Starts the JVM and answers the facade. `close` ends it; a process that exits ends it too.
 * @returns {{ engine: Record<string, (...args: unknown[]) => unknown>, close: () => Promise<number> }}
 */
export function startDesktopEngine() {
  requireEngineJava();
  const flag = new SharedArrayBuffer(4);
  const wake = new Int32Array(flag);
  const { port1, port2 } = new MessageChannel();
  const worker = new Worker(resolve(import.meta.dirname, './desktopEngineWorker.mjs'), {
    workerData: { port: port2, flag, engineAstra: requireEngineAstra() },
    transferList: [port2],
  });
  worker.unref();

  /** @param {string} method @param {unknown[]} args */
  const call = (method, args) => {
    Atomics.store(wake, 0, 0);
    port1.postMessage(JSON.stringify([method, args], writable));
    Atomics.wait(wake, 0, 0);
    const { kind, text } = receiveMessageOnPort(port1)?.message ?? { kind: 'x', text: 'no answer' };
    if (kind === 'x') throw new Error(`desktop OpenRocket stopped:\n${text}`);
    if (kind === 'e') throw new Error(text);
    if (kind === 'n') return Number(text);
    if (kind === 'b') return text === 'true';
    return kind === 's' ? text : undefined;
  };
  const engine = new Proxy(/** @type {Record<string, (...args: unknown[]) => unknown>} */ ({}), {
    get: (_target, method) =>
      // `await` asks any object for `then`.
      typeof method === 'symbol' || method === 'then'
        ? undefined
        : /** @param {unknown[]} args */ (...args) => call(method, args),
  });
  return { engine, close: () => worker.terminate() };
}
