// Free for non-commercial use, with a credit and link wherever its data is shown (AltimeterCloudCredit).
// Every request goes through the anonymous frame, as Open-Meteo's do: see docs/ARCHITECTURE.md.

import { anonymousGet } from '../weather/anonymousFetch';
import { must } from '../app/must';
import { isRecord } from '../app/numbers';
import {
  altimeterCloudTrouble,
  noteAltimeterCloudTrouble,
  resetAltimeterCloudTrouble,
  usableAltimeterCloudKey,
} from './altimeterCloudKey';

const API = 'https://www.altimetercloud.com/api/';
/** Answers take a second or two, and the estimate waits for them, so a stall must not hold it long. */
const TIMEOUT_MS = 10_000;
const CACHE_TTL_MS = 30 * 60 * 1000;

/** A day's hazard grids run to megabytes, so only the latest few runs are kept. */
const CACHE_ENTRIES = 24;

const answers = new Map<string, { at: number; body: Record<string, unknown> }>();

export function resetAltimeterCloud(): void {
  answers.clear();
  resetAltimeterCloudTrouble();
}

/** The code of a refusal, which comes in the body, and for some endpoints as the HTTP status too. */
function refusalCode(status: number, body: unknown): string {
  const error = isRecord(body) ? body['error'] : null;
  const code = isRecord(error) ? error['code'] : undefined;
  return typeof code === 'string' || typeof code === 'number' ? String(code) : String(status);
}

let limitedAt = 0;

/**
 * One answer, or null when the service cannot give it: each caller has a way to go on without. A canceled request
 * throws the signal's reason. A refusal is `success: false` in the body, sent with HTTP status 200. A key that is
 * turned down is noted and the request sent again without it, under the public limits.
 */
export async function altimeterCloudGet(
  endpoint: string,
  params: Record<string, string | number>,
  signal?: AbortSignal,
): Promise<Record<string, unknown> | null> {
  signal?.throwIfAborted();
  const query = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  const url = `${API}${endpoint}/?${query.join('&')}`;
  const hit = answers.get(url);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.body;
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  const key = usableAltimeterCloudKey();
  const askedAt = performance.now();
  try {
    const { status, text } = await anonymousGet(url, signal ? AbortSignal.any([signal, limit]) : limit, key);
    const body: unknown = JSON.parse(text);
    if (!isRecord(body) || body['success'] !== true) {
      const code = refusalCode(status, body);
      if (key && (code === '401' || code === '403')) {
        noteAltimeterCloudTrouble({ refusedKey: key });
        return await altimeterCloudGet(endpoint, params, signal);
      }
      if (code === '429') {
        limitedAt = performance.now();
        noteAltimeterCloudTrouble({ overLimit: true });
      }
      return null;
    }
    // Only an answer asked for since: the others of a run that hit the limit are still arriving.
    if (altimeterCloudTrouble().overLimit && askedAt > limitedAt) noteAltimeterCloudTrouble({ overLimit: false });
    answers.delete(url);
    answers.set(url, { at: Date.now(), body });
    if (answers.size > CACHE_ENTRIES) answers.delete(must(answers.keys().next().value, 'oldest answer'));
    return body;
  } catch {
    signal?.throwIfAborted();
    return null;
  }
}
