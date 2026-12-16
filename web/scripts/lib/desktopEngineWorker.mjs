// The worker behind desktopEngine.mjs: starts engine-java's facade on the JVM and passes it one call at a time.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { join } from 'node:path';
import process from 'node:process';
import { workerData } from 'node:worker_threads';

const { port, flag, engineAstra } = workerData;
const wake = new Int32Array(flag);

/** @param {{ kind: string, text: string }} answer */
function reply(answer) {
  port.postMessage(answer);
  Atomics.store(wake, 0, 1);
  Atomics.notify(wake, 0);
}

let log = '';
/** @type {import('node:net').Socket | null} */
let socket = null;
/** @type {Buffer | null} */
let waiting = null;
let failed = false;

const server = createServer((s) => {
  socket = s;
  s.setNoDelay(true);
  /** @type {Buffer[]} */
  let chunks = [];
  let size = 0;
  s.on('data', (d) => {
    chunks.push(d);
    size += d.length;
    if (size < 5) return;
    if (chunks[0].length < 5) chunks = [Buffer.concat(chunks)];
    if (size < 5 + chunks[0].readInt32BE(1)) return;
    const all = Buffer.concat(chunks);
    chunks = [];
    size = 0;
    reply({ kind: String.fromCharCode(all[0]), text: all.toString('utf8', 5) });
  });
  s.on('error', () => {});
  if (waiting) s.write(waiting);
  waiting = null;
});

server.listen(0, '127.0.0.1', () => {
  const { port: listening } = /** @type {import('node:net').AddressInfo} */ (server.address());
  const child = spawn(process.execPath, [join(engineAstra, 'goldens/run.mjs'), '--serve', String(listening)]);
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  child.on('close', () => {
    failed = true;
    reply({ kind: 'x', text: log });
  });
});

port.on('message', (/** @type {string} */ request) => {
  if (failed) return reply({ kind: 'x', text: log });
  const body = Buffer.from(request, 'utf8');
  const message = Buffer.alloc(4 + body.length);
  message.writeInt32BE(body.length);
  body.copy(message, 4);
  if (socket) socket.write(message);
  else waiting = message;
});
