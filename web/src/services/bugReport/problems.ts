// WHAT WENT WRONG ON THIS PAGE, for a bug report file (bugReport.ts): errors nothing caught, what the app logged as
// a warning or an error, and requests that failed. Kept in memory only, the newest KEEP of them, and gone with the
// page.

export interface Problem {
  /** When it happened; the last time, when it happened again and again. */
  at: string;
  kind: 'error' | 'warning' | 'request';
  text: string;
  /** How many times in a row. */
  times: number;
}

const KEEP = 100;
const TEXT_MAX = 4000;

const kept: Problem[] = [];
let watching = false;

/** The problems so far, oldest first. */
export const problems = (): Problem[] => kept.map((one) => ({ ...one }));

/** Each web address in [text] without its query or fragment, which can carry coordinates or a key. */
export const withoutQueries = (text: string): string =>
  text.replace(/(\bhttps?:\/\/[^\s?#"'`<>]*)[?#][^\s"'`<>]*/gi, '$1');

export function noteProblem(kind: Problem['kind'], text: string): void {
  const at = new Date().toISOString();
  const short = withoutQueries(text).slice(0, TEXT_MAX);
  const last = kept[kept.length - 1];
  if (last && last.kind === kind && last.text === short) {
    last.at = at;
    last.times += 1;
    return;
  }
  kept.push({ at, kind, text: short, times: 1 });
  if (kept.length > KEEP) kept.shift();
}

/** [value] as text: an error with where it happened. */
export function problemText(value: unknown): string {
  if (value instanceof Error) {
    const named = `${value.name}: ${value.message}`;
    // Chromium's stack starts with the message; the others' have only the places.
    if (!value.stack) return named;
    return value.stack.includes(value.message) ? value.stack : `${named}\n${value.stack}`;
  }
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

/**
 * [address] without its query or fragment. A weather or map request carries the launch site's coordinates there,
 * and some carry the user's own key.
 */
export function plainUrl(address: string): string {
  try {
    const url = new URL(address, location.href);
    return url.origin + url.pathname;
  } catch {
    return '';
  }
}

const requestOf = (input: RequestInfo | URL): string =>
  input instanceof Request ? input.url : input instanceof URL ? input.href : input;

/** Starts keeping them, for the rest of the page's life. Each still reaches the console. */
export function watchProblems(): void {
  if (watching) return;
  watching = true;

  for (const [method, kind] of [
    ['error', 'error'],
    ['warn', 'warning'],
  ] as const) {
    const log = console[method].bind(console);
    console[method] = (...said: unknown[]) => {
      noteProblem(kind, said.map(problemText).join(' '));
      log(...said);
    };
  }

  window.addEventListener('error', (event) =>
    noteProblem(
      'error',
      event.error
        ? problemText(event.error)
        : `${event.message} (${plainUrl(event.filename)}:${event.lineno}:${event.colno})`,
    ),
  );
  window.addEventListener('unhandledrejection', (event) => noteProblem('error', problemText(event.reason)));

  const send = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
    const asked = `${method} ${plainUrl(requestOf(input))}`;
    try {
      const answer = await send(input, init);
      if (!answer.ok) noteProblem('request', `${asked}: ${answer.status}`);
      return answer;
    } catch (err) {
      // One the app called off itself isn't a problem.
      if ((err as Error | undefined)?.name !== 'AbortError') {
        noteProblem('request', `${asked}: ${(err as Error | undefined)?.message ?? String(err)}`);
      }
      throw err;
    }
  };
}
