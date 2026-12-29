// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { EventComparisonTable } from '../../../src/components/sim/EventComparisonTable';
import type { FlightResult } from '../../../src/engine/types';
import { renderWithProviders } from '../../testing/renderWithProviders';

const flight = (name: string, apogee: number, landing?: number) => ({
  name,
  result: {
    summary: {},
    series: { time: [0, 100], altitude: [0, 0], velocity: [0, 0] },
    events: [
      { type: 'APOGEE', time: apogee },
      ...(landing === undefined ? [] : [{ type: 'GROUND_HIT', time: landing }]),
    ],
  } as unknown as FlightResult,
});
const rows = () => screen.getAllByRole('row').map((r) => [...r.children].slice(0, 3).map((c) => c.textContent.trim()));

describe('EventComparisonTable', () => {
  it('gives each of two models a line under the event', () => {
    renderWithProviders(<EventComparisonTable flights={[flight('A', 5, 40), flight('B', 6, 41)]} />);
    expect(rows().slice(1)).toEqual([
      ['Apogee', 'A', '5.00'],
      ['B', '6.00(+1.00)', expect.anything()],
      ['Landing', 'A', '40.00'],
      ['B', '41.00(+1.00)', expect.anything()],
    ]);
  });

  it('lays more models out the same way, all compared with the first', () => {
    const flights = [flight('A', 5, 40), flight('B', 6), flight('C', 4.5, 39), flight('D', 5, 40)];
    renderWithProviders(<EventComparisonTable flights={flights} />);
    expect(screen.getAllByRole('columnheader')).toHaveLength(8);
    expect(rows().slice(1)).toEqual([
      ['Apogee', 'A', '5.00'],
      ['B', '6.00(+1.00)', expect.anything()],
      ['C', '4.50(-0.50)', expect.anything()],
      ['D', '5.00', expect.anything()],
      ['Landing', 'A', '40.00'],
      ['B', '', ''],
      ['C', '39.00(-1.00)', expect.anything()],
      ['D', '40.00', expect.anything()],
    ]);
  });
});
