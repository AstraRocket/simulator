// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const asked: (string | undefined)[] = [];
let reply: (key: string | undefined) => { status?: number; body: unknown };
vi.mock('../../../src/services/weather/anonymousFetch', () => ({
  anonymousGet: vi.fn(async (_url: string, _signal: AbortSignal, key?: string) => {
    asked.push(key);
    const { status = 200, body } = reply(key);
    return { status, text: JSON.stringify(body) };
  }),
}));

const { altimeterCloudGet, resetAltimeterCloud } = await import('../../../src/services/altimeterCloud/altimeterCloud');
const { altimeterCloudKeyStore, altimeterCloudTrouble, predictionsAllowed } =
  await import('../../../src/services/altimeterCloud/altimeterCloudKey');

const ok = { body: { success: true } };
const refusal = (code: string) => ({ body: { success: false, error: { code } } });

beforeEach(() => {
  asked.length = 0;
  localStorage.clear();
  resetAltimeterCloud();
  reply = () => ok;
});

describe('the AltimeterCloud key', () => {
  it('goes with each request once there is one', async () => {
    await altimeterCloudGet('water', { lat: 1 });
    altimeterCloudKeyStore.write('mine');
    await altimeterCloudGet('water', { lat: 2 });
    expect(asked).toEqual([undefined, 'mine']);
  });

  it.each(['401', '403'])('is left out after the service refuses it with %s, until it is changed', async (code) => {
    altimeterCloudKeyStore.write('wrong');
    reply = (key) => (key === 'wrong' ? refusal(code) : ok);
    expect(await altimeterCloudGet('water', { lat: 1 })).toEqual({ success: true });
    expect(altimeterCloudTrouble().refusedKey).toBe('wrong');
    await altimeterCloudGet('water', { lat: 2 });
    altimeterCloudKeyStore.write('right');
    await altimeterCloudGet('water', { lat: 3 });
    expect(asked).toEqual(['wrong', undefined, undefined, 'right']);
  });

  it('leaves room for more predictions', () => {
    expect(predictionsAllowed(false)).toEqual({ fiveMinutes: 3, hour: 20 });
    expect(predictionsAllowed(true)).toEqual({ fiveMinutes: 10, hour: 66 });
  });
});

describe('the AltimeterCloud limit', () => {
  it.each([
    ['in the body', refusal('429')],
    ['as the status', { status: 429, body: { success: false } }],
  ])('is noted when the refusal comes %s, and cleared by the next answer', async (_, refused) => {
    reply = () => refused;
    expect(await altimeterCloudGet('water', { lat: 1 })).toBeNull();
    expect(altimeterCloudTrouble().overLimit).toBe(true);
    reply = () => ok;
    await new Promise((r) => setTimeout(r, 2));
    await altimeterCloudGet('water', { lat: 1 });
    expect(altimeterCloudTrouble().overLimit).toBe(false);
  });

  it('is not what any other refusal means', async () => {
    reply = () => refusal('416');
    expect(await altimeterCloudGet('weather', { lat: 1 })).toBeNull();
    expect(altimeterCloudTrouble().overLimit).toBe(false);
  });
});
