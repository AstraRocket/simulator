// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LandingMap } from '../../../../src/components/common/map/LandingMap';
import { useUnits } from '../../../../src/prefs/useUnits';
import { MIN_EXTENT_M } from '../../../../src/services/flight/groundTrack';
import type { HazardMap } from '../../../../src/services/altimeterCloud/landingHazards';
import { readSettings, renderWithProviders } from '../../../testing/renderWithProviders';

// jsdom has no ResizeObserver: 320 px default, half 160, minus the 18 px pad = 142 px.
function Harness({ east, hazards = null }: { east: number; hazards?: HazardMap | null }) {
  const u = useUnits();
  return (
    <LandingMap
      latitudeDeg={39}
      longitudeDeg={-105}
      path={[{ east: 0, north: 0 }]}
      landing={{ east, north: 0 }}
      samples={[]}
      ellipse={null}
      hazards={hazards}
      distanceUnit={u.plain('distance')}
    />
  );
}

const landingX = (container: HTMLElement): number => {
  const ring = [...container.querySelectorAll('circle')].find((c) => c.getAttribute('r') === '5');
  return Number(ring?.getAttribute('cx'));
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('remembers the hazards being turned off', () => {
  const hazards: HazardMap = { kinds: ['water'], center: { east: 0, north: 0 }, halfM: 10, at: () => [] };
  const show = () => renderWithProviders(<Harness east={10} hazards={hazards} />);
  const box = () => screen.getByRole<HTMLInputElement>('checkbox', { name: 'Show hazards on the map' });
  const { unmount } = show();
  expect(box().checked).toBe(true);
  fireEvent.click(box());
  expect(readSettings()['landingHazards']).toBe(false);
  unmount();
  show();
  expect(box().checked).toBe(false);
});

describe('LandingMap extent', () => {
  it('floors the frame at the ground track minimum', () => {
    const { container } = renderWithProviders(<Harness east={10} />);
    expect(landingX(container)).toBeCloseTo(160 + (10 * 142) / MIN_EXTENT_M, 6);
  });

  it('leaves a tenth of air around a landing past the floor', () => {
    const { container } = renderWithProviders(<Harness east={200} />);
    expect(landingX(container)).toBeCloseTo(160 + (200 * 142) / (200 * 1.1), 6);
  });
});
