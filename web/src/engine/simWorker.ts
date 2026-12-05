/// <reference lib="webworker" />
import { engine } from './backend';
import { buildConfiguredRocket } from '../services/design/buildRocket';
import { evaluateOptPoint } from '../services/flight/optimizer/optPoint';
import type { WorkerReady, WorkerRequest, WorkerResponse } from './simProtocol';
import { errorMessage } from '../services/app/errorMessage';
import { errorReason, KeyedError, type Keyed } from '../i18n/keyedError';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

// Started by the first request: in a worker `backendPref()` would always say `auto`.
let ready: Promise<void> | null = null;
let fatal: KeyedError | null = null;

ctx.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const req = e.data;
  const id = req.id;
  const reply = (r: WorkerResponse) => ctx.postMessage(r);
  const fail = (err: unknown, isFatal?: true) =>
    reply({
      id,
      ok: false,
      error: errorMessage(err),
      ...(err instanceof KeyedError ? { keyed: errorReason(err) as Keyed } : {}),
      ...(isFatal ? { fatal: isFatal } : {}),
    });
  ready ??= engine()
    .load(undefined, req.engine)
    .then(
      () => {
        ctx.postMessage({ ready: true } satisfies WorkerReady);
      },
      (err: unknown) => {
        fatal = new KeyedError('errors.sim.engineLoad', { reason: errorReason(err) });
      },
    );
  try {
    await ready;
    if (fatal) {
      fail(fatal, true);
      return;
    }
    switch (req.method) {
      case 'ping':
        reply({ id, ok: true, result: 'ok' });
        return;
      case 'simulate': {
        const { tree, config, options, lengthUnit } = req.args;
        engine().setLengthUnit(lengthUnit ?? req.lengthUnit);
        engine().reset();
        const design = buildConfiguredRocket(tree, config, 'flight');
        const result = design.simulate(options);
        reply({ id, ok: true, result });
        return;
      }
      case 'runBatch': {
        // One compiled design per worker: every sample of this share flies it.
        const { tree, config, request, lengthUnit } = req.args;
        engine().setLengthUnit(lengthUnit ?? req.lengthUnit);
        engine().reset();
        const design = buildConfiguredRocket(tree, config, 'flight');
        reply({ id, ok: true, result: engine().runBatch(design, request) });
        return;
      }
      case 'optimizePoint': {
        engine().setLengthUnit(req.args.lengthUnit ?? req.lengthUnit);
        engine().reset();
        reply({ id, ok: true, result: evaluateOptPoint(req.args) });
        return;
      }
      default:
        fail(new KeyedError('errors.sim.unknownMethod', { method: String((req as { method: unknown }).method) }));
    }
  } catch (err) {
    fail(err);
  } finally {
    // A backend that loaded and is no longer ready dropped its engine (astra's kernel trapped): the next request
    // waits for the fresh one the backend is loading.
    if (fatal === null && !engine().ready()) ready = null;
  }
};
