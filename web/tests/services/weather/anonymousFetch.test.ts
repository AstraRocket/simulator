// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { MAX_RESPONSE_BYTES } from '../../../src/services/weather/anonymousFrameScript';

// jsdom never runs a srcdoc script, so the frame's program is run against a stand-in `parent` and channel, and the
// page side is handed a stand-in port.

type Module = typeof import('../../../src/services/weather/anonymousFetch');

async function load(): Promise<Module> {
  vi.resetModules();
  return import('../../../src/services/weather/anonymousFetch');
}

const iframes = () => [...document.querySelectorAll('iframe')];

interface FakePort {
  postMessage: Mock;
  onmessage: ((e: { data: unknown }) => void) | null;
}

interface Frame {
  el: HTMLIFrameElement;
  win: Window;
  nonce: string;
  port: FakePort;
  /** The frame's ready, with its port. */
  ready: () => void;
  /** An answer over the port. */
  answer: (data: unknown) => void;
}

function arrive(source: Window, data: unknown, ports: unknown[] = []): void {
  window.dispatchEvent(new MessageEvent('message', { source, data, ports: ports as MessagePort[] }));
}

function theFrame(): Frame {
  const all = iframes();
  expect(all).toHaveLength(1);
  const el = all[0]!;
  const win = el.contentWindow!;
  const nonce = /<meta name="nonce" content="([0-9a-f]+)">/.exec(el.srcdoc)?.[1];
  expect(nonce).toMatch(/^[0-9a-f]{32}$/);
  const port: FakePort = { postMessage: vi.fn(), onmessage: null };
  return {
    el,
    win,
    nonce: nonce!,
    port,
    ready: () => arrive(win, { ready: nonce }, [port]),
    answer: (data) => port.onmessage!({ data }),
  };
}

const lastId = (f: Frame) => (f.port.postMessage.mock.calls[0]![0] as { id: number }).id;

const settle = () => new Promise<void>((r) => setTimeout(r, 0));

async function outcome<T>(p: Promise<T>): Promise<{ value: T } | { error: unknown } | 'pending'> {
  let out: { value: T } | { error: unknown } | 'pending' = 'pending';
  p.then(
    (value) => (out = { value }),
    (error: unknown) => (out = { error }),
  );
  await settle();
  return out;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const URL_OK = 'https://api.open-meteo.com/v1/elevation?latitude=1&longitude=2';

describe('anonymousGet, page side', () => {
  it('answers over the port once the frame reports ready', async () => {
    const m = await load();
    const p = m.anonymousGet(URL_OK);
    const f = theFrame();
    f.ready();
    await settle();
    expect(f.port.postMessage).toHaveBeenCalledWith({ id: expect.any(Number), url: URL_OK });
    f.answer({ id: lastId(f), status: 200, text: '{"elevation":[5]}' });
    await expect(p).resolves.toEqual({ status: 200, text: '{"elevation":[5]}' });
  });

  it('hands the frame a key only when there is one', async () => {
    const m = await load();
    void m.anonymousGet(URL_OK, undefined, 'test-key').catch(() => {});
    const f = theFrame();
    f.ready();
    await settle();
    expect(f.port.postMessage).toHaveBeenCalledWith({ id: expect.any(Number), url: URL_OK, apiKey: 'test-key' });
  });

  it('gives each frame its own nonce', async () => {
    const a = await load();
    void a.anonymousGet(URL_OK).catch(() => {});
    const first = theFrame().nonce;
    document.body.innerHTML = '';
    const b = await load();
    void b.anonymousGet(URL_OK).catch(() => {});
    expect(theFrame().nonce).not.toBe(first);
  });

  it('takes no port from another window, a wrong nonce, or a ready without a port', async () => {
    const m = await load();
    const p = m.anonymousGet(URL_OK);
    const f = theFrame();
    const other = document.createElement('iframe');
    document.body.appendChild(other);
    const stray: FakePort = { postMessage: vi.fn(), onmessage: null };
    arrive(other.contentWindow!, { ready: f.nonce }, [stray]);
    arrive(window, { ready: f.nonce }, [stray]);
    arrive(f.win, { ready: 'not-the-nonce' }, [stray]);
    arrive(f.win, { ready: true }, [stray]);
    arrive(f.win, { ready: f.nonce });
    await settle();
    expect(stray.postMessage).not.toHaveBeenCalled();
    expect(stray.onmessage).toBeNull();
    expect(await outcome(p)).toBe('pending');

    f.ready();
    await settle();
    expect(f.port.postMessage).toHaveBeenCalledTimes(1);
  });

  it('never posts a request to a window, and ignores answers that arrive on one', async () => {
    const m = await load();
    const p = m.anonymousGet(URL_OK);
    const f = theFrame();
    const posted = vi.spyOn(f.win, 'postMessage').mockImplementation(() => {});
    f.ready();
    await settle();
    expect(posted).not.toHaveBeenCalled();
    const id = lastId(f);
    arrive(f.win, { id, status: 200, text: 'forged' });
    arrive(window, { id, status: 200, text: 'forged' });
    expect(await outcome(p)).toBe('pending');
    f.answer({ id, status: 200, text: 'real' });
    await expect(p).resolves.toEqual({ status: 200, text: 'real' });
  });

  it('refuses a URL that is not https without making a frame', async () => {
    const m = await load();
    for (const url of ['http://api.open-meteo.com/v1/forecast', 'javascript:alert(1)', 'file:///etc/passwd']) {
      await expect(m.anonymousGet(url)).rejects.toMatchObject({ name: 'AnonymousFetchError', kind: 'network' });
    }
    expect(iframes()).toHaveLength(0);
  });

  it('rejects at once for a signal already aborted', async () => {
    const m = await load();
    const ctl = new AbortController();
    ctl.abort();
    await expect(m.anonymousGet(URL_OK, ctl.signal)).rejects.toMatchObject({ kind: 'aborted' });
  });

  it('on abort after the request went out, tells the frame to cancel and rejects as aborted', async () => {
    const m = await load();
    const ctl = new AbortController();
    const p = m.anonymousGet(URL_OK, ctl.signal);
    const f = theFrame();
    f.ready();
    await settle();
    const id = lastId(f);
    ctl.abort();
    await expect(p).rejects.toMatchObject({ kind: 'aborted' });
    expect(f.port.postMessage).toHaveBeenLastCalledWith({ id, cancel: true });
    f.answer({ id, status: 200, text: 'late' });
  });

  it.each([
    ['aborted', 'aborted'],
    ['network', 'network'],
    ['refused', 'network'],
    ['tooLarge', 'tooLarge'],
    ['anything else', 'network'],
  ])('maps the frame error %s to %s', async (error, kind) => {
    const m = await load();
    const p = m.anonymousGet(URL_OK);
    const f = theFrame();
    f.ready();
    await settle();
    f.answer({ id: lastId(f), error });
    await expect(p).rejects.toMatchObject({ name: 'AnonymousFetchError', kind });
  });

  it('refuses an answer longer than the cap even when the frame passed it on', async () => {
    const m = await load();
    const p = m.anonymousGet(URL_OK);
    const f = theFrame();
    f.ready();
    await settle();
    f.answer({ id: lastId(f), status: 200, text: 'x'.repeat(MAX_RESPONSE_BYTES + 1) });
    await expect(p).rejects.toMatchObject({ kind: 'tooLarge' });
  });

  it('accepts an answer exactly at the cap', async () => {
    const m = await load();
    const p = m.anonymousGet(URL_OK);
    const f = theFrame();
    f.ready();
    await settle();
    f.answer({ id: lastId(f), status: 200, text: 'x'.repeat(MAX_RESPONSE_BYTES) });
    await expect(p).resolves.toMatchObject({ status: 200 });
  });
});

describe('anonymousGet, a frame that never reports ready', () => {
  it('rejects as soon as the signal aborts', async () => {
    const m = await load();
    const ctl = new AbortController();
    const p = m.anonymousGet(URL_OK, ctl.signal);
    expect(await outcome(p)).toBe('pending');
    ctl.abort('timeout');
    await expect(p).rejects.toMatchObject({ kind: 'aborted' });
  });

  it('drops the frame after the startup deadline, and the next request makes a new one', async () => {
    vi.useFakeTimers();
    const m = await load();
    const first = m.anonymousGet(URL_OK);
    const silent = iframes()[0];
    expect(silent).toBeDefined();
    const caught = first.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await caught).toMatchObject({ name: 'AnonymousFetchError', kind: 'network' });
    expect(silent!.isConnected).toBe(false);
    expect(iframes()).toHaveLength(0);

    const second = m.anonymousGet(URL_OK);
    const f = theFrame();
    expect(f.el).not.toBe(silent);
    f.ready();
    await vi.advanceTimersByTimeAsync(0);
    f.answer({ id: lastId(f), status: 200, text: 'ok' });
    await expect(second).resolves.toEqual({ status: 200, text: 'ok' });
  });

  it('keeps a frame that reports ready in time', async () => {
    vi.useFakeTimers();
    const m = await load();
    const p = m.anonymousGet(URL_OK);
    const f = theFrame();
    f.ready();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(f.el.isConnected).toBe(true);
    f.answer({ id: lastId(f), status: 200, text: 'ok' });
    await expect(p).resolves.toEqual({ status: 200, text: 'ok' });
  });
});

describe('Open-Meteo requests through the frame', () => {
  it('a frame that never starts reads as could not reach, not a hang', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const { searchPlaces, WeatherError } = await import('../../../src/services/weather/openMeteo');
    const caught = searchPlaces('Lucerne', 'en', undefined).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(5_000);
    const err = await caught;
    expect(err).toBeInstanceOf(WeatherError);
    expect(err).toMatchObject({ kind: 'offline' });
  });

  it('an answer over the cap reads as an answer that could not be read', async () => {
    vi.resetModules();
    const { searchPlaces, WeatherError } = await import('../../../src/services/weather/openMeteo');
    const p = searchPlaces('Lucerne', 'en', undefined);
    const f = theFrame();
    f.ready();
    await settle();
    f.answer({ id: lastId(f), error: 'tooLarge' });
    const err = await p.catch((e: unknown) => e);
    expect(err).toBeInstanceOf(WeatherError);
    expect(err).toMatchObject({ kind: 'shape', detail: 'too large' });
  });
});

interface FrameRun {
  nonce: string;
  parent: { postMessage: Mock };
  port: FakePort;
  handedUp: unknown;
  fetch: Mock;
  send: (data: unknown) => Promise<void>;
}

async function runFrameScript(fetchImpl: (url: string, init: RequestInit) => Promise<Response>): Promise<FrameRun> {
  const m = await load();
  void m.anonymousGet(URL_OK).catch(() => {});
  const srcdoc = iframes()[0]!.srcdoc;
  const nonce = /<meta name="nonce" content="([0-9a-f]+)">/.exec(srcdoc)?.[1];
  const script = /<script>([\s\S]*)<\/script>/.exec(srcdoc)?.[1];
  expect(script).toBeDefined();
  const parent = { postMessage: vi.fn() };
  const fetch = vi.fn(fetchImpl);
  const port: FakePort = { postMessage: vi.fn(), onmessage: null };
  const handedUp = {};
  class StubChannel {
    port1 = port;
    port2 = handedUp;
  }
  const frameDocument = { querySelector: (q: string) => (q === 'meta[name="nonce"]' ? { content: nonce } : null) };
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the frame's own program, as the page ships it
  new Function('parent', 'MessageChannel', 'fetch', 'document', script!)(parent, StubChannel, fetch, frameDocument);
  expect(port.onmessage).not.toBeNull();
  return {
    nonce: nonce!,
    parent,
    port,
    handedUp,
    fetch,
    send: async (data) => {
      await (port.onmessage as (e: { data: unknown }) => Promise<void>)({ data });
    },
  };
}

function streamed(chunks: Uint8Array[], contentLength?: number): Response {
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (const ch of chunks) c.enqueue(ch);
      c.close();
    },
  });
  const headers = contentLength === undefined ? undefined : { 'content-length': String(contentLength) };
  return new Response(body, { status: 200, headers });
}

describe('the frame program', () => {
  it('hands its port up to its parent with the nonce when it starts', async () => {
    const f = await runFrameScript(() => Promise.reject(new Error('unused')));
    expect(f.parent.postMessage).toHaveBeenCalledTimes(1);
    expect(f.parent.postMessage).toHaveBeenCalledWith({ ready: f.nonce }, '*', [f.handedUp]);
  });

  it('answers only over the port, never to the parent window', async () => {
    const f = await runFrameScript(() => Promise.resolve(new Response('{}')));
    await f.send({ id: 1, url: URL_OK });
    expect(f.port.postMessage).toHaveBeenCalledTimes(1);
    expect(f.parent.postMessage).toHaveBeenCalledTimes(1);
  });

  it('ignores a message without a numeric id', async () => {
    const f = await runFrameScript(() => Promise.resolve(new Response('{}')));
    await f.send({ url: URL_OK });
    await f.send(null);
    expect(f.fetch).not.toHaveBeenCalled();
    expect(f.port.postMessage).not.toHaveBeenCalled();
  });

  it('refuses a URL that is not https', async () => {
    const f = await runFrameScript(() => Promise.resolve(new Response('{}')));
    await f.send({ id: 3, url: 'http://api.open-meteo.com/v1/forecast' });
    expect(f.fetch).not.toHaveBeenCalled();
    expect(f.port.postMessage).toHaveBeenLastCalledWith({ id: 3, error: 'refused' });
  });

  it('fetches without credentials, referrer or cache, and answers with status and text', async () => {
    const f = await runFrameScript(() => Promise.resolve(new Response('{"a":1}', { status: 400 })));
    await f.send({ id: 4, url: URL_OK });
    expect(f.fetch).toHaveBeenCalledWith(
      URL_OK,
      expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }),
    );
    expect(f.port.postMessage).toHaveBeenLastCalledWith({ id: 4, status: 400, text: '{"a":1}' });
  });

  it('decodes a body split across chunks as UTF-8', async () => {
    const bytes = new TextEncoder().encode('{"name":"Zürich"}');
    const f = await runFrameScript(() => Promise.resolve(streamed([bytes.slice(0, 11), bytes.slice(11)])));
    await f.send({ id: 5, url: URL_OK });
    expect(f.port.postMessage).toHaveBeenLastCalledWith({ id: 5, status: 200, text: '{"name":"Zürich"}' });
  });

  it('answers tooLarge for a declared length over the cap, without reading the body', async () => {
    const res = streamed([new Uint8Array(4)], MAX_RESPONSE_BYTES + 1);
    const read = vi.spyOn(res, 'text');
    const f = await runFrameScript(() => Promise.resolve(res));
    await f.send({ id: 6, url: URL_OK });
    expect(read).not.toHaveBeenCalled();
    expect(f.port.postMessage).toHaveBeenLastCalledWith({ id: 6, error: 'tooLarge' });
  });

  it('stops reading and answers tooLarge once the body passes the cap', async () => {
    const half = new Uint8Array(MAX_RESPONSE_BYTES / 2).fill(0x20);
    const f = await runFrameScript(() => Promise.resolve(streamed([half, half, new Uint8Array(1)])));
    await f.send({ id: 7, url: URL_OK });
    expect(f.port.postMessage).toHaveBeenLastCalledWith({ id: 7, error: 'tooLarge' });
  });

  it('passes a body exactly at the cap', async () => {
    const half = new Uint8Array(MAX_RESPONSE_BYTES / 2).fill(0x20);
    const f = await runFrameScript(() => Promise.resolve(streamed([half, half])));
    await f.send({ id: 8, url: URL_OK });
    const last = f.port.postMessage.mock.lastCall![0] as { id: number; status: number; text: string };
    expect(last).toMatchObject({ id: 8, status: 200 });
    expect(last.text).toHaveLength(MAX_RESPONSE_BYTES);
  });

  it('answers network when the fetch fails', async () => {
    const f = await runFrameScript(() => Promise.reject(new TypeError('Failed to fetch')));
    await f.send({ id: 9, url: URL_OK });
    expect(f.port.postMessage).toHaveBeenLastCalledWith({ id: 9, error: 'network' });
  });

  it('aborts the running fetch on cancel and answers aborted', async () => {
    const f = await runFrameScript(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }),
    );
    const running = f.send({ id: 10, url: URL_OK });
    await f.send({ id: 10, cancel: true });
    await running;
    expect(f.port.postMessage).toHaveBeenLastCalledWith({ id: 10, error: 'aborted' });
  });
});
