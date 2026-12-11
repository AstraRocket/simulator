/// <reference lib="webworker" />
import { findUnused, openDb, type SweepReply, type SweepRequest } from './decalSweep';
import { errorMessage } from '../app/errorMessage';

// The decal sweep's worker: it reads every stored value, which can be megabytes of design text, off the page's thread.
// It only finds; the page removes, after checking again that nothing it stored since names an image.

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (e: MessageEvent<SweepRequest>) => {
  let reply: SweepReply;
  try {
    const db = await openDb();
    try {
      reply = { ok: true, answer: await findUnused(db, e.data) };
    } finally {
      db.close();
    }
  } catch (err) {
    reply = { ok: false, error: errorMessage(err) };
  }
  ctx.postMessage(reply);
};
