// Privacy: a sandboxed frame's opaque origin sends `Origin: null`, no Referer, no cookies.
// Needs the service to answer `Access-Control-Allow-Origin: *`.
//
// Security: requests and answers travel only over a MessageChannel the frame makes and hands up with its ready,
// which carries a nonce written into its srcdoc's meta tag. A page framing the app can navigate this frame, but the
// new document cannot know the nonce, so it never gets a port: it neither sees requests nor answers them.

import { FRAME_SCRIPT, MAX_RESPONSE_BYTES } from './anonymousFrameScript';

export interface AnonymousResponse {
  status: number;
  text: string;
}

/** Must stay shorter than the weather requests' own deadline. */
const FRAME_START_TIMEOUT_MS = 5_000;

export class AnonymousFetchError extends Error {
  readonly kind: 'network' | 'aborted' | 'tooLarge';
  constructor(kind: 'network' | 'aborted' | 'tooLarge') {
    super(kind);
    this.name = 'AnonymousFetchError';
    this.kind = kind;
  }
}

let frame: { el: HTMLIFrameElement; ready: Promise<MessagePort> } | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (r: AnonymousResponse) => void; reject: (e: Error) => void }>();

function onReply(e: MessageEvent): void {
  const m = e.data as { id?: number; status?: number; text?: unknown; error?: string };
  if (typeof m?.id !== 'number') return;
  const p = pending.get(m.id);
  if (!p) return;
  pending.delete(m.id);
  if (typeof m.status === 'number') {
    const text = typeof m.text === 'string' ? m.text : '';
    // A string's length never exceeds its UTF-8 byte count, so this still enforces the cap.
    if (text.length > MAX_RESPONSE_BYTES) p.reject(new AnonymousFetchError('tooLarge'));
    else p.resolve({ status: m.status, text });
  } else {
    p.reject(
      new AnonymousFetchError(m.error === 'aborted' ? 'aborted' : m.error === 'tooLarge' ? 'tooLarge' : 'network'),
    );
  }
}

function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function framePort(): Promise<MessagePort> {
  if (frame) return frame.ready;
  const nonce = newNonce();
  const el = document.createElement('iframe');
  // No allow-same-origin: that would give the frame the page's origin.
  el.setAttribute('sandbox', 'allow-scripts');
  el.setAttribute('aria-hidden', 'true');
  el.tabIndex = -1;
  el.style.display = 'none';
  // The nonce is hex, so it needs no escaping in the attribute.
  el.srcdoc = `<!doctype html><meta charset="utf-8"><meta name="nonce" content="${nonce}"><script>${FRAME_SCRIPT}</script>`;
  const ready = new Promise<MessagePort>((resolve, reject) => {
    const hello = (e: MessageEvent) => {
      const win = el.contentWindow;
      const port = e.ports[0];
      if (!win || e.source !== win || (e.data as { ready?: unknown })?.ready !== nonce || !port) return;
      clearTimeout(timer);
      window.removeEventListener('message', hello);
      port.onmessage = onReply;
      resolve(port);
    };
    const timer = setTimeout(() => {
      window.removeEventListener('message', hello);
      el.remove();
      if (frame?.el === el) frame = null;
      reject(new AnonymousFetchError('network'));
    }, FRAME_START_TIMEOUT_MS);
    window.addEventListener('message', hello);
  });
  // Avoids an unhandled rejection when every waiter has given up.
  ready.catch(() => {});
  frame = { el, ready };
  document.body.appendChild(el);
  return ready;
}

function untilReady(ready: Promise<MessagePort>, signal: AbortSignal | undefined): Promise<MessagePort> {
  if (!signal) return ready;
  return new Promise<MessagePort>((resolve, reject) => {
    const onAbort = () => reject(new AnonymousFetchError('aborted'));
    signal.addEventListener('abort', onAbort, { once: true });
    ready.then(
      (port) => {
        signal.removeEventListener('abort', onAbort);
        resolve(port);
      },
      (e: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(e instanceof Error ? e : new AnonymousFetchError('network'));
      },
    );
  });
}

/** `apiKey` goes in an `X-API-Key` header, which the service must allow. */
export async function anonymousGet(url: string, signal?: AbortSignal, apiKey?: string): Promise<AnonymousResponse> {
  if (signal?.aborted) throw new AnonymousFetchError('aborted');
  if (!url.startsWith('https://')) throw new AnonymousFetchError('network');
  const port = await untilReady(framePort(), signal);
  if (signal?.aborted) throw new AnonymousFetchError('aborted');
  const id = nextId++;
  return new Promise<AnonymousResponse>((resolve, reject) => {
    const onAbort = () => {
      port.postMessage({ id, cancel: true });
      pending.delete(id);
      reject(new AnonymousFetchError('aborted'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    pending.set(id, {
      resolve: (r) => {
        signal?.removeEventListener('abort', onAbort);
        resolve(r);
      },
      reject: (e) => {
        signal?.removeEventListener('abort', onAbort);
        reject(e);
      },
    });
    port.postMessage(apiKey ? { id, url, apiKey } : { id, url });
  });
}
