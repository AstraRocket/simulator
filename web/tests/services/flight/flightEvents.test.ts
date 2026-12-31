import { describe, it, expect } from 'vitest';
import type { FlightResult, FlightSeries } from '../../../src/engine/types';
import {
  dynamicPressure,
  ejectionDelay,
  eventRows,
  flownDelay,
  landingSplit,
  landingVerdict,
  rangeAt,
  eventTime,
  forwardFlightEnd,
  highestRecordedOnly,
  maxQ,
  maxQAlpha,
  maxRollRate,
  qAlpha,
  resonanceFigures,
  rollPitchRatio,
  seriesAtEvent,
  summaryFigures,
  timeToApogeeOf,
} from '../../../src/services/flight/flightEvents';
import { MAX_Q } from '../../../src/services/flight/eventNames';

function series(over: Partial<FlightSeries> = {}): FlightSeries {
  return {
    time: [0, 1, 2, 3],
    altitude: [0, 100, 200, 300],
    velocity: [0, 10, 20, 30],
    acceleration: [0, 0, 0, 0],
    mass: [1, 1, 1, 1],
    thrust: [0, 0, 0, 0],
    drag: [0, 0, 0, 0],
    mach: [0, 0.1, 0.2, 0.3],
    stability: [2, 2, 2, 2],
    cpLocation: [0.5, 0.5, 0.5, 0.5],
    cgLocation: [0.4, 0.4, 0.4, 0.4],
    aoa: [0, 0, 0, 0],
    ...over,
  };
}

const result = (over: Partial<FlightResult>): FlightResult =>
  ({ summary: {}, events: [], series: series(), ...over }) as FlightResult;

describe('dynamicPressure', () => {
  it('is null when the run recorded no air density (a `summary` series set)', () => {
    expect(dynamicPressure(series({ Vs: [340, 340, 340, 340] }))).toBeNull();
  });

  it('is null when the run recorded no speed of sound', () => {
    expect(dynamicPressure(series({ ρ: [1.2, 1.2, 1.2, 1.2] }))).toBeNull();
  });

  it('computes 0.5 * rho * v^2 from the AIRSPEED, not the ground-frame velocity', () => {
    // Ground velocity is 20 m/s at t=2; airspeed is mach * Vs = 0.2 * 340 = 68 m/s.
    const qs = dynamicPressure(series({ ρ: [1.2, 1.2, 1.2, 1.2], Vs: [340, 340, 340, 340] }))!;
    expect(qs[2]).toBeCloseTo(0.5 * 1.2 * 68 * 68, 6);
    expect(qs[2]).not.toBeCloseTo(0.5 * 1.2 * 20 * 20, 6);
  });

  it('leaves a sample null where the branch has a gap rather than guessing', () => {
    const qs = dynamicPressure(series({ ρ: [1.2, null, 1.2, 1.2], Vs: [340, 340, 340, 340] }))!;
    expect(qs[1]).toBeNull();
    expect(qs[2]).not.toBeNull();
  });
});

describe('maxQ', () => {
  it('returns the peak sample and the state at it', () => {
    const s = series({ ρ: [1.2, 1.2, 0.6, 0.1], Vs: [340, 340, 340, 340] });
    const peak = maxQ(s)!;
    expect(peak.time).toBe(2);
    expect(peak.q).toBeCloseTo(0.5 * 0.6 * 68 * 68, 6);
    expect(peak.altitude).toBe(200);
    expect(peak.mach).toBe(0.2);
    expect(peak.velocity).toBeCloseTo(68, 6);
  });

  it('is null when q cannot be computed at all', () => {
    expect(maxQ(series())).toBeNull();
  });
});

describe('eventRows', () => {
  it('drops the diagnostics and internal triggers, keeping the real moments', () => {
    const rows = eventRows(
      result({
        events: [
          { type: 'LIFTOFF', time: 0 },
          { type: 'SIM_WARN', time: 0.5 },
          { type: 'ALTITUDE', time: 1 },
          { type: 'APOGEE', time: 2 },
        ],
      }),
    );
    expect(rows.map((r) => r.type)).toEqual(['LIFTOFF', 'APOGEE']);
  });

  it('samples every series at the event time, interpolating between steps', () => {
    const rows = eventRows(result({ events: [{ type: 'APOGEE', time: 1.5 }] }));
    expect(rows[0]!.altitude).toBeCloseTo(150, 6);
    expect(rows[0]!.velocity).toBeCloseTo(15, 6);
    expect(rows[0]!.mach).toBeCloseTo(0.15, 6);
    expect(rows[0]!.stability).toBe(2);
  });

  it('leaves an unrecorded series null rather than zero', () => {
    expect(eventRows(result({ events: [{ type: 'LAUNCHROD', time: 1 }] }))[0]!.twr).toBeNull();
  });

  it('carries the source component, so a drogue is told from a main', () => {
    const rows = eventRows(
      result({
        events: [
          { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 2, source: 'Drogue' },
          { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 3, source: 'Main' },
        ],
      }),
    );
    expect(rows.map((r) => r.source)).toEqual(['Drogue', 'Main']);
  });

  it('interleaves every branch on the one launch clock, tagged with its stage', () => {
    const rows = eventRows(
      result({
        branches: [
          { name: 'Sustainer', events: [{ type: 'APOGEE', time: 2 }], series: series() },
          { name: 'Booster', events: [{ type: 'GROUND_HIT', time: 1 }], series: series() },
        ],
      }),
    );
    expect(rows.map((r) => [r.type, r.branchName])).toEqual([
      ['GROUND_HIT', 'Booster'],
      ['APOGEE', 'Sustainer'],
    ]);
  });

  it('adds Max-Q on the stack only, never on a spent booster', () => {
    const s = series({ ρ: [1.2, 1.2, 0.6, 0.1], Vs: [340, 340, 340, 340] });
    const rows = eventRows(
      result({
        branches: [
          { name: 'Sustainer', events: [], series: s },
          { name: 'Booster', events: [], series: s },
        ],
      }),
    );
    expect(rows.filter((r) => r.type === MAX_Q).map((r) => r.branch)).toEqual([0]);
    expect(rows[0]!.q).toBeCloseTo(0.5 * 0.6 * 68 * 68, 6);
  });

  it('keeps two same-instant burnouts apart, as a cluster of separate mounts gives', () => {
    const rows = eventRows(
      result({
        events: [
          { type: 'BURNOUT', time: 1.6, source: 'Outboard 1' },
          { type: 'BURNOUT', time: 1.6, source: 'Outboard 2' },
        ],
      }),
    );
    expect(new Set(rows.map((r) => r.key)).size).toBe(2);
    expect(rows.map((r) => r.source)).toEqual(['Outboard 1', 'Outboard 2']);
  });

  it('has no Max-Q row when the result lacks the air series', () => {
    const rows = eventRows(result({ events: [{ type: 'APOGEE', time: 2 }] }));
    expect(rows.some((r) => r.type === MAX_Q)).toBe(false);
  });

  it('is empty without a result, so the table can mount before a run', () => {
    expect(eventRows(null)).toEqual([]);
  });
});

describe('q·α and roll rate', () => {
  const air = { ρ: [1.2, 1.2, 1.2, 1.2], Vs: [340, 340, 340, 340] };

  it('is dynamic pressure times the size of the angle of attack', () => {
    const s = series({ ...air, aoa: [0, 0.1, -0.2, 0.05] });
    const qs = dynamicPressure(s)!;
    expect(qAlpha(s)).toEqual([0, qs[1]! * 0.1, qs[2]! * 0.2, qs[3]! * 0.05]);
  });

  it('peaks only while the rocket flies forward', () => {
    const s = series({ ...air, aoa: [0, 0.1, 0.1, 1.5] });
    const peak = maxQAlpha(s, 2)!;
    expect(peak.time).toBe(2);
    expect(peak.value).toBeCloseTo(dynamicPressure(s)![2]! * 0.1, 9);
  });

  it('has nothing to say on a run without the air series', () => {
    expect(qAlpha(series())).toBeNull();
    expect(maxQAlpha(series(), Infinity)).toBeNull();
  });

  it('reads the fastest roll by magnitude, from the kernel series', () => {
    expect(maxRollRate(series({ dΦ: [0, 2, -5, 1] }))).toBe(5);
    expect(maxRollRate(series())).toBeNull();
  });

  it('ends forward flight at deployment, else apogee, else the summary', () => {
    expect(
      forwardFlightEnd({
        events: [
          { type: 'APOGEE', time: 8 },
          { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 9 },
        ],
      }),
    ).toBe(9);
    expect(forwardFlightEnd({ events: [{ type: 'APOGEE', time: 8 }] })).toBe(8);
    expect(forwardFlightEnd({ events: [], summary: { timeToApogee: 7 } })).toBe(7);
    expect(forwardFlightEnd({ events: [] })).toBe(Infinity);
  });

  it('covers a second climb: without a deployment, forward flight runs to the highest recorded point', () => {
    // A motor lit after the first peak carries the rocket higher; the kernel raises APOGEE only once.
    const climbedAgain = { events: [{ type: 'APOGEE', time: 8 }], summary: { timeToApogee: 21 } };
    expect(forwardFlightEnd(climbedAgain)).toBe(21);
    // The highest row comes just before the event in an ordinary flight, so the event still ends it.
    expect(forwardFlightEnd({ events: [{ type: 'APOGEE', time: 8 }], summary: { timeToApogee: 7.9 } })).toBe(8);
    expect(forwardFlightEnd({ events: [{ type: 'APOGEE', time: 8 }], summary: { timeToApogee: NaN } })).toBe(8);
    // A deployment still ends it, even with a later peak.
    expect(
      forwardFlightEnd({
        events: [
          { type: 'APOGEE', time: 8 },
          { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 9 },
        ],
        summary: { timeToApogee: 21 },
      }),
    ).toBe(9);
    const qa = series({ ρ: [1, 1, 1, 1], Vs: [340, 340, 340, 340], aoa: [0, 0.1, 0.1, 0.5] });
    expect(maxQAlpha(qa, forwardFlightEnd({ events: [{ type: 'APOGEE', time: 1 }] }))?.time).toBe(1);
    expect(
      maxQAlpha(qa, forwardFlightEnd({ events: [{ type: 'APOGEE', time: 1 }], summary: { timeToApogee: 3 } }))?.time,
    ).toBe(3);
  });

  it('does not end forward flight at a booster charge before the sustainer burns', () => {
    // The booster's 0 s charge lands in the sustainer branch at booster burnout.
    const staged = {
      events: [
        { type: 'BURNOUT', time: 1.6 },
        { type: 'EJECTION_CHARGE', time: 1.6 },
        { type: 'STAGE_SEPARATION', time: 1.6 },
        { type: 'IGNITION', time: 1.6 },
        { type: 'APOGEE', time: 12 },
        { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 13 },
      ],
    };
    expect(forwardFlightEnd(staged)).toBe(13);
    expect(forwardFlightEnd({ events: staged.events.slice(0, 5) })).toBe(12);
  });
});

describe('seriesAtEvent', () => {
  const run = {
    events: [
      { type: 'BURNOUT', time: 1 },
      { type: 'BURNOUT', time: 3 },
    ],
    series: { time: [0, 1, 2, 3], altitude: [0, 10, 20, 30] },
  } as unknown as Pick<FlightResult, 'events' | 'series'>;

  it('reads the series at the first event, or the last', () => {
    expect(seriesAtEvent(run, 'BURNOUT', 'altitude')).toBe(10);
    expect(seriesAtEvent(run, 'BURNOUT', 'altitude', true)).toBe(30);
  });

  it('is null with no such event or no such series', () => {
    expect(seriesAtEvent(run, 'APOGEE', 'altitude')).toBeNull();
    expect(seriesAtEvent(run, 'BURNOUT', 'Twr')).toBeNull();
  });
});

describe('eventTime', () => {
  it("reads the first event's time, and undefined without one", () => {
    const events = [
      { type: 'APOGEE', time: 5 },
      { type: 'APOGEE', time: 7 },
    ];
    expect(eventTime(events, 'APOGEE')).toBe(5);
    expect(eventTime(events, 'GROUND_HIT')).toBeUndefined();
    expect(eventTime(undefined, 'APOGEE')).toBeUndefined();
  });
});

describe('roll rate against pitch natural frequency', () => {
  const ratioSeries = (roll: (number | null)[], wn: (number | null)[], time = roll.map((_, i) => i)) =>
    ({ time, dΦ: roll, ωn: wn }) as unknown as FlightSeries;

  it('divides the roll rate, either way round, by ωn, and is blank where ωn is', () => {
    expect(rollPitchRatio(ratioSeries([5, -5, 5, 5], [10, 10, null, 0]))).toEqual([0.5, 0.5, null, null]);
    expect(rollPitchRatio({ time: [0] } as unknown as FlightSeries)).toBeNull();
  });

  it('finds the crossings of 1 and the time in the band', () => {
    // Ratio 0.5, 1.5, 0.5 at 0, 1, 2 s: crosses at 0.5 s and 1.5 s, within 0.85 to 1.15 for 0.3 s each way.
    const f = resonanceFigures(ratioSeries([5, 15, 5], [10, 10, 10]), Infinity)!;
    expect(f.crossings[0]).toBeCloseTo(0.5, 9);
    expect(f.crossings[1]).toBeCloseTo(1.5, 9);
    expect(f.inBand).toBeCloseTo(0.6, 9);
  });

  it('stops at the end of forward flight and never bridges a gap', () => {
    const f = resonanceFigures(ratioSeries([5, 15, 5], [10, 10, 10]), 1)!;
    expect(f.crossings).toHaveLength(1);
    expect(f.inBand).toBeCloseTo(0.3, 9);
    const gap = resonanceFigures(ratioSeries([5, null, 15], [10, 10, 10]), Infinity)!;
    expect(gap).toBeNull();
  });

  it('counts a flat stretch inside the band, and reports nothing near for a rocket that hardly rolls', () => {
    expect(resonanceFigures(ratioSeries([10, 10], [10, 10]), Infinity)).toEqual({ crossings: [], inBand: 1 });
    expect(resonanceFigures(ratioSeries([0.01, 0.02], [10, 10]), Infinity)).toEqual({ crossings: [], inBand: 0 });
  });
});

describe('ejectionDelay and flownDelay', () => {
  it('measures the charge from the last burnout before it', () => {
    const events = [
      { type: 'BURNOUT', time: 1.8 },
      { type: 'EJECTION_CHARGE', time: 15.8 },
    ];
    expect(ejectionDelay(events, 15.8)).toBeCloseTo(14, 9);
    expect(flownDelay(result({ events: events as never }))).toBeCloseTo(14, 9);
  });

  it('ignores a burnout after the charge, and has none without a burnout', () => {
    expect(ejectionDelay([{ type: 'BURNOUT', time: 20 }], 15)).toBeNull();
    expect(flownDelay(result({ events: [{ type: 'BURNOUT', time: 1 }] as never }))).toBeNull();
  });

  it('puts the delay on the ejection row only', () => {
    const rows = eventRows(
      result({
        events: [
          { type: 'BURNOUT', time: 1 },
          { type: 'EJECTION_CHARGE', time: 3 },
        ] as never,
      }),
    );
    expect(rows.map((r) => [r.type, r.delay])).toEqual([
      ['BURNOUT', null],
      ['EJECTION_CHARGE', 2],
    ]);
  });
});

describe('rangeAt', () => {
  it('is the distance over the ground from the pad', () => {
    expect(rangeAt(series({ Px: [0, 3, 6, 9], Py: [0, 4, 8, 12] }), 2)).toBeCloseTo(10, 9);
  });

  it('is null without a ground track', () => {
    expect(rangeAt(series(), 1)).toBeNull();
  });
});

describe('landingSplit', () => {
  const landed = (over: Partial<FlightSeries>) =>
    result({ events: [{ type: 'GROUND_HIT', time: 3 }] as never, series: series(over) });

  it('takes the vertical and lateral velocity at touchdown, a descent as negative', () => {
    expect(landingSplit(landed({ Vz: [0, 0, 0, -5], Vl: [0, 0, 0, 1.5] }))).toEqual({ vertical: -5, horizontal: 1.5 });
  });

  it('works out the horizontal from the total when no lateral velocity was recorded', () => {
    const split = landingSplit(landed({ Vz: [0, 0, 0, -3], velocity: [0, 0, 0, 5] }))!;
    expect(split.horizontal).toBeCloseTo(4, 9);
  });

  it('is null without a vertical velocity or a landing', () => {
    expect(landingSplit(landed({}))).toBeNull();
    expect(landingSplit(result({ series: series({ Vz: [0, 0, 0, -5] }) }))).toBeNull();
  });
});

describe('a flight that stopped while still climbing', () => {
  const apogee = { type: 'APOGEE', time: 2 };
  const landing = { type: 'GROUND_HIT', time: 3 };

  it('is one whose last recorded height is its highest, with or without an earlier apogee', () => {
    // Cut off on the way up, before any apogee.
    expect(highestRecordedOnly(result({ events: [] }))).toBe(true);
    // A first peak, then a second climb the time limit cut off.
    const again = series({ time: [0, 1, 2, 3, 4], altitude: [0, 200, 150, 180, 260] });
    expect(highestRecordedOnly(result({ events: [apogee] as never, series: again }))).toBe(true);
  });

  it('is not one that peaked, landed, never left the pad or recorded no heights', () => {
    const peaked = series({ altitude: [0, 200, 300, 250] });
    expect(highestRecordedOnly(result({ events: [apogee] as never, series: peaked }))).toBe(false);
    // Climbing again but back below the first peak when it stopped.
    const lower = series({ time: [0, 1, 2, 3, 4], altitude: [0, 200, 150, 160, 180] });
    expect(highestRecordedOnly(result({ events: [apogee] as never, series: lower }))).toBe(false);
    expect(highestRecordedOnly(result({ events: [landing] as never }))).toBe(false);
    expect(highestRecordedOnly(result({ series: series({ altitude: [0, 0, 0, 0] }) }))).toBe(false);
    expect(highestRecordedOnly(result({ series: series({ altitude: [0] }) }))).toBe(false);
    expect(highestRecordedOnly(result({ series: undefined as never }))).toBe(false);
  });

  it('reads the sustainer, not a booster that came down', () => {
    const branches = [
      { name: 'Sustainer', events: [], series: series() },
      { name: 'Booster', events: [landing], series: series({ altitude: [0, 100, 50, 0] }) },
    ];
    expect(highestRecordedOnly(result({ events: [landing] as never, branches: branches as never }))).toBe(true);
  });

  it('has no time to apogee, in the summary figures either', () => {
    const cut = result({ summary: { maxAltitude: 300, timeToApogee: 3 } as never });
    expect(timeToApogeeOf(cut)).toBeNull();
    expect(summaryFigures(cut)).toMatchObject({ highestRecorded: true, apogee: 300, timeToApogee: null });
    const whole = result({
      summary: { maxAltitude: 300, timeToApogee: 2 } as never,
      events: [apogee] as never,
      series: series({ altitude: [0, 200, 300, 250] }),
    });
    expect(timeToApogeeOf(whole)).toBe(2);
    expect(summaryFigures(whole)).toMatchObject({ highestRecorded: false, apogee: 300, timeToApogee: 2 });
  });
});

describe('landingVerdict', () => {
  it('says landed when a recovery device opened first', () => {
    const events = [
      { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 10 },
      { type: 'GROUND_HIT', time: 40 },
    ];
    expect(landingVerdict(result({ events: events as never }))).toBe('landed');
  });

  it('says no recovery when it came down with none open, and not landed without a landing', () => {
    expect(landingVerdict(result({ events: [{ type: 'GROUND_HIT', time: 20 }] as never }))).toBe('noRecovery');
    expect(landingVerdict(result({ events: [] }))).toBe('notLanded');
  });
});
