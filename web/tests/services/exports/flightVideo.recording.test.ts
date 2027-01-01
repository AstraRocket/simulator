import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  canRecordVideo,
  crossed,
  recordFlightVideo,
  type FlightOverlay,
} from '../../../src/services/exports/flightVideo';
import { canvasFont } from '../../../src/services/app/fonts';

interface Call {
  name: string;
  args: unknown[];
  state: { font: string; fillStyle: string; strokeStyle: string; globalAlpha: number };
}

function fakeContext() {
  const calls: Call[] = [];
  const state = { font: '', fillStyle: '', strokeStyle: '', globalAlpha: 1 };
  const ctx: Record<string, unknown> = {
    textBaseline: '',
    textAlign: '',
    lineWidth: 1,
    lineCap: '',
    lineJoin: '',
    measureText: (text: string) => ({ width: text.length * 5 }),
  };
  for (const key of Object.keys(state) as (keyof typeof state)[]) {
    Object.defineProperty(ctx, key, {
      get: () => state[key],
      set: (v: never) => {
        state[key] = v;
      },
    });
  }
  const methods = [
    'drawImage',
    'beginPath',
    'roundRect',
    'fill',
    'fillText',
    'fillRect',
    'save',
    'restore',
    'translate',
    'scale',
    'rotate',
    'arc',
    'stroke',
    'moveTo',
    'lineTo',
  ];
  for (const name of methods) ctx[name] = (...args: unknown[]) => calls.push({ name, args, state: { ...state } });
  return { ctx, calls, named: (name: string) => calls.filter((c) => c.name === name) };
}

class FakeRecorder {
  static instances: FakeRecorder[] = [];
  static supported: (type: string) => boolean = () => true;
  static isTypeSupported(type: string) {
    return FakeRecorder.supported(type);
  }
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  chunkMs: number | undefined;
  stopCalls = 0;
  constructor(
    readonly stream: { getTracks: () => { stop: () => void }[] },
    readonly options: { mimeType: string; videoBitsPerSecond: number },
  ) {
    FakeRecorder.instances.push(this);
  }
  start(chunkMs: number) {
    this.chunkMs = chunkMs;
    this.state = 'recording';
  }
  stop() {
    this.stopCalls++;
  }
}

let frames: (() => void)[];
let now: number;
let fake: ReturnType<typeof fakeContext>;
let contextAvailable: boolean;
let captureFps: number | undefined;
let track: { stop: ReturnType<typeof vi.fn> };
const canceledFrames: number[] = [];

function runFrame() {
  const next = frames.shift();
  if (!next) throw new Error('no frame scheduled');
  next();
}

beforeEach(() => {
  frames = [];
  now = 1000;
  fake = fakeContext();
  contextAvailable = true;
  captureFps = undefined;
  canceledFrames.length = 0;
  track = { stop: vi.fn() };
  FakeRecorder.instances = [];
  FakeRecorder.supported = () => true;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => canceledFrames.push(id));
  vi.stubGlobal('document', {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => (contextAvailable ? fake.ctx : null),
      captureStream: (fps: number) => {
        captureFps = fps;
        return { getTracks: () => [track] };
      },
    }),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const source = (width = 640, height = 360, clientWidth = 640) =>
  ({ width, height, clientWidth }) as unknown as HTMLCanvasElement;

const bare = (over: Partial<FlightOverlay> = {}): FlightOverlay => ({
  hud: [],
  legend: [],
  dial: null,
  caption: null,
  timeline: null,
  clock: null,
  ...over,
});

const texts = () => fake.named('fillText').map((c) => c.args[0]);

describe('recordFlightVideo setup', () => {
  it('refuses when the browser records no container', () => {
    FakeRecorder.supported = () => false;
    expect(() => recordFlightVideo(source(), () => bare())).toThrow(
      expect.objectContaining({ key: 'flight.recordUnsupported' }),
    );
  });

  it('refuses when no 2D canvas is available', () => {
    contextAvailable = false;
    expect(() => recordFlightVideo(source(), () => bare())).toThrow(
      expect.objectContaining({ key: 'flight.recordNoCanvas' }),
    );
  });

  it('records the preferred container at even dimensions with a size-scaled bitrate', () => {
    FakeRecorder.supported = (t) => t.startsWith('video/webm');
    recordFlightVideo(source(641, 361), () => bare());
    const rec = FakeRecorder.instances[0]!;
    expect(rec.options.mimeType).toBe('video/webm;codecs=vp9');
    expect(rec.options.videoBitsPerSecond).toBe(Math.round(640 * 360 * 30 * 0.15));
    expect(captureFps).toBe(30);
    expect(rec.chunkMs).toBe(1000);
    expect(rec.state).toBe('recording');
    expect(fake.named('drawImage')[0]!.args.slice(1)).toEqual([0, 0, 640, 360]);
  });

  it('fits a view resized during the take into the video without stretching it', () => {
    const view = source(640, 360);
    recordFlightVideo(view, () => bare());
    view.width = 1280;
    view.height = 1440;
    runFrame();
    expect(fake.named('fillRect').at(-1)!.args).toEqual([0, 0, 640, 360]);
    expect(fake.named('drawImage').at(-1)!.args.slice(1)).toEqual([160, 0, 320, 360]);
  });

  it('never makes a dimension smaller than two pixels', () => {
    recordFlightVideo(source(1, 1, 0), () => bare());
    expect(fake.named('drawImage')[0]!.args.slice(1)).toEqual([0, 0, 2, 2]);
  });
});

describe('recordFlightVideo overlay', () => {
  it('draws nothing over the frame when the overlay is empty', () => {
    recordFlightVideo(source(), () => bare());
    expect(fake.calls.map((c) => c.name)).toEqual(['drawImage']);
  });

  it('labels the readouts in capitals above their values', () => {
    recordFlightVideo(source(), () =>
      bare({
        hud: [
          { label: 'Altitude', value: '120 m' },
          { label: 'Speed', value: '40 m/s' },
        ],
      }),
    );
    expect(texts()).toEqual(['ALTITUDE', '120 m', 'SPEED', '40 m/s']);
    const [alt, , speed] = fake.named('fillText');
    // The second column starts past the wider of the first label and value, plus the gap.
    expect((speed!.args[1] as number) - (alt!.args[1] as number)).toBe('ALTITUDE'.length * 5 + 14);
  });

  it('lays the overlay out in CSS pixels on a high density canvas', () => {
    recordFlightVideo(source(1280, 720, 640), () => bare({ hud: [{ label: 'Alt', value: '1 m' }] }));
    const value = fake.named('fillText').find((c) => c.args[0] === '1 m')!;
    expect(value.state.font).toBe(canvasFont(26, 600));
    expect(fake.named('roundRect')[0]!.args.slice(0, 2)).toEqual([24, 24]);
  });

  it('draws each legend row with its color, right aligned to the frame', () => {
    recordFlightVideo(source(), () =>
      bare({
        legend: [
          { color: '#f00', label: 'Sustainer' },
          { color: '#0f0', label: 'Booster' },
        ],
      }),
    );
    const swatches = fake.named('fill').slice(1);
    expect(swatches.map((c) => c.state.fillStyle)).toEqual(['#f00', '#0f0']);
    expect(texts()).toEqual(['Sustainer', 'Booster']);
    const [x, , w] = fake.named('roundRect')[0]!.args as number[];
    expect(x! + w!).toBe(640 - 12);
  });

  it('puts the dial under the legend, or at the top without one', () => {
    const dial = { roseDeg: 30, windToDeg: null, speed: 'calm', north: 'N' };
    recordFlightVideo(source(), () => bare({ dial }));
    expect(fake.named('roundRect')[0]!.args[1]).toBe(12);

    fake = fakeContext();
    recordFlightVideo(source(), () => bare({ dial, legend: [{ color: '#f00', label: 'A' }] }));
    const [legendPanel, , dialPanel] = fake.named('roundRect');
    const legendBottom = (legendPanel!.args[1] as number) + (legendPanel!.args[3] as number);
    expect(dialPanel!.args[1]).toBe(legendBottom + 8);
  });

  it('turns the rose and labels north and the wind speed', () => {
    recordFlightVideo(source(), () => bare({ dial: { roseDeg: 90, windToDeg: null, speed: '3 m/s', north: 'N' } }));
    expect(texts()).toEqual(['N', '3 m/s']);
    expect(fake.named('rotate')[0]!.args[0]).toBeCloseTo(Math.PI / 2);
    // Four cardinal ticks and no wind arrow.
    expect(fake.named('moveTo')).toHaveLength(4);
  });

  it('adds the wind arrow only when the wind direction is known', () => {
    recordFlightVideo(source(), () => bare({ dial: { roseDeg: 0, windToDeg: 180, speed: '5 m/s', north: 'N' } }));
    expect(fake.named('moveTo')).toHaveLength(6);
    expect(fake.named('rotate').at(-1)!.args[0]).toBeCloseTo(Math.PI);
  });

  it('widens the dial panel to fit a long speed reading', () => {
    const speed = 'x'.repeat(20);
    recordFlightVideo(source(), () => bare({ dial: { roseDeg: 0, windToDeg: null, speed, north: 'N' } }));
    expect(fake.named('roundRect')[0]!.args[2]).toBe(speed.length * 5 + 12);
  });

  it('fills the timeline to progress and lights the events passed', () => {
    recordFlightVideo(source(), () => bare({ timeline: { progress: 0.5, ticks: [0.25, 0.75] } }));
    const [track, bar] = fake.named('roundRect');
    expect(bar!.args[2]).toBe((track!.args[2] as number) * 0.5);
    const ticks = fake.named('fillRect');
    expect(ticks).toHaveLength(2);
    expect(ticks[0]!.state.fillStyle).not.toBe(ticks[1]!.state.fillStyle);
    expect(ticks[0]!.args[0]).toBe(16 + (640 - 32) * 0.25 - 1);
  });

  it('clamps timeline progress to the bar', () => {
    recordFlightVideo(source(), () => bare({ timeline: { progress: 3, ticks: [] } }));
    const [track, over] = fake.named('roundRect');
    expect(over!.args[2]).toBe(track!.args[2]);

    fake = fakeContext();
    recordFlightVideo(source(), () => bare({ timeline: { progress: -1, ticks: [] } }));
    // The fill keeps at least its height so it reads as a rounded dot.
    expect(fake.named('roundRect')[1]!.args[2]).toBe(4);
  });

  it('centers the caption at its fade, above the timeline when there is one', () => {
    const caption = { text: 'Apogee', alpha: 0.4 };
    recordFlightVideo(source(), () => bare({ caption }));
    const text = fake.named('fillText')[0]!;
    expect(text.args[0]).toBe('Apogee');
    expect(text.args[1]).toBe(320);
    expect(text.state.globalAlpha).toBe(0.4);
    const aloneY = fake.named('roundRect')[0]!.args[1] as number;
    expect(aloneY).toBe(360 - 16 - (22 + 18));

    fake = fakeContext();
    recordFlightVideo(source(), () => bare({ caption, timeline: { progress: 0, ticks: [] } }));
    const timelineTop = (fake.named('roundRect')[0]!.args[1] as number) - 3;
    expect(fake.named('roundRect')[2]!.args[1]).toBe(timelineTop - 16 - 40);
  });
});

describe('recordFlightVideo markers and stop', () => {
  it('repaints every animation frame with the latest overlay', () => {
    let n = 0;
    recordFlightVideo(source(), () => bare({ hud: [{ label: 'Frame', value: String(++n) }] }));
    runFrame();
    runFrame();
    expect(texts().filter((t) => t !== 'FRAME')).toEqual(['1', '2', '3']);
  });

  it('marks each event at the video time the replay crosses it', async () => {
    const callouts = [
      { time: 0, text: 'Liftoff' },
      { time: 1, text: 'Burnout' },
      { time: 10, text: 'Apogee' },
    ];
    let at = 0;
    const rec = recordFlightVideo(source(), () => bare({ clock: { at, callouts } }));
    now = 1500;
    at = 1.2;
    runFrame();
    now = 2000;
    at = 9;
    runFrame(); // a jump past the step limit logs nothing
    now = 2500;
    at = 10.5;
    runFrame();
    FakeRecorder.instances[0]!.state = 'inactive';
    const video = await rec.stop();
    expect(video.markers).toEqual([
      { seconds: 0, text: 'Liftoff' },
      { seconds: 0.5, text: 'Burnout' },
      { seconds: 1.5, text: 'Apogee' },
    ]);
  });

  it('logs nothing while the overlay has no clock', async () => {
    const rec = recordFlightVideo(source(), () => bare());
    runFrame();
    FakeRecorder.instances[0]!.state = 'inactive';
    expect((await rec.stop()).markers).toEqual([]);
  });

  it('flushes the recorder, stops the tracks and resolves with the video', async () => {
    FakeRecorder.supported = (t) => t === 'video/mp4';
    const rec = recordFlightVideo(source(641, 360), () => bare());
    const recorder = FakeRecorder.instances[0]!;
    const part = new Blob(['abc']);
    recorder.ondataavailable!({ data: part });
    recorder.ondataavailable!({ data: new Blob([]) });
    recorder.ondataavailable!({ data: new Blob(['de']) });
    now = 4000;
    const pending = rec.stop();
    expect(recorder.stopCalls).toBe(1);
    expect(canceledFrames).toEqual([1]);
    expect(track.stop).not.toHaveBeenCalled();
    recorder.onstop!();
    const video = await pending;
    expect(track.stop).toHaveBeenCalledOnce();
    expect(video).toMatchObject({ ext: 'mp4', duration: 3, fps: 30, width: 640, height: 360 });
    expect(video.blob.type).toBe('video/mp4');
    expect(await video.blob.text()).toBe('abcde');
  });

  it('resolves at once when the recorder has already stopped', async () => {
    const rec = recordFlightVideo(source(), () => bare());
    const recorder = FakeRecorder.instances[0]!;
    recorder.state = 'inactive';
    const video = await rec.stop();
    expect(recorder.stopCalls).toBe(0);
    expect(video.ext).toBe('mp4');
  });

  it('rejects when the recorder fails while flushing', async () => {
    const rec = recordFlightVideo(source(), () => bare());
    const pending = rec.stop();
    FakeRecorder.instances[0]!.onerror!();
    await expect(pending).rejects.toThrow(expect.objectContaining({ key: 'flight.recorderFailed' }));
  });
});

describe('canRecordVideo support check', () => {
  it('is true when the canvas streams and a container records', () => {
    vi.stubGlobal(
      'HTMLCanvasElement',
      class {
        captureStream() {
          return null;
        }
      },
    );
    expect(canRecordVideo()).toBe(true);
  });

  it('is false when the canvas cannot stream', () => {
    vi.stubGlobal('HTMLCanvasElement', class {});
    expect(canRecordVideo()).toBe(false);
  });
});

describe('crossed', () => {
  const callouts = [
    { time: 0, text: 'Liftoff' },
    { time: 1, text: 'Burnout' },
    { time: 3, text: 'Apogee' },
  ];

  it('on the first frame returns the events already reached', () => {
    expect(crossed(callouts, null, 1).map((c) => c.text)).toEqual(['Liftoff', 'Burnout']);
  });

  it('returns the events between two frames, excluding the earlier edge', () => {
    expect(crossed(callouts, 0, 1).map((c) => c.text)).toEqual(['Burnout']);
  });

  it('returns nothing for a jump or a rewind', () => {
    expect(crossed(callouts, 0, 3)).toEqual([]);
    expect(crossed(callouts, 3, 1)).toEqual([]);
    expect(crossed(callouts, 1, 1)).toEqual([]);
  });
});
