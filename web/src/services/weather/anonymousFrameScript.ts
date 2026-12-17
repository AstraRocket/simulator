// No DOM types here: vite.config.ts imports this to allow the script by hash in the Content-Security-Policy.

export const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

/**
 * The anonymous fetch frame's program (anonymousFetch.ts). Fixed text, so the Content-Security-Policy can allow it
 * by hash: a srcdoc frame inherits the page's policy. The per-frame nonce comes in a meta tag beside it instead.
 */
export const FRAME_SCRIPT = `
const NONCE = document.querySelector('meta[name="nonce"]').content;
const MAX = ${MAX_RESPONSE_BYTES};
const running = new Map();
const channel = new MessageChannel();
const port = channel.port1;
async function readCapped(res, ctl) {
  if (Number(res.headers.get('content-length')) > MAX) { ctl.abort(); return null; }
  if (!res.body) return '';
  const reader = res.body.getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > MAX) { reader.cancel().catch(() => {}); ctl.abort(); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(n);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  return new TextDecoder().decode(all);
}
port.onmessage = async (e) => {
  const m = e.data;
  if (!m || typeof m.id !== 'number') return;
  if (m.cancel) { running.get(m.id)?.abort(); return; }
  if (typeof m.url !== 'string' || !m.url.startsWith('https://')) {
    port.postMessage({ id: m.id, error: 'refused' });
    return;
  }
  const ctl = new AbortController();
  running.set(m.id, ctl);
  try {
    const headers = typeof m.apiKey === 'string' ? { 'X-API-Key': m.apiKey } : {};
    const res = await fetch(m.url, { headers, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: ctl.signal });
    const text = await readCapped(res, ctl);
    if (text === null) port.postMessage({ id: m.id, error: 'tooLarge' });
    else port.postMessage({ id: m.id, status: res.status, text });
  } catch (err) {
    port.postMessage({ id: m.id, error: ctl.signal.aborted ? 'aborted' : 'network' });
  } finally {
    running.delete(m.id);
  }
};
parent.postMessage({ ready: NONCE }, '*', [channel.port2]);
`;
