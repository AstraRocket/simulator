// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { SizingFigures } from '../../../src/components/tools/SizingFigures';
import { renderWithProviders } from '../../testing/renderWithProviders';

describe('SizingFigures unit chips', () => {
  it('gives every chip a distinct name', () => {
    renderWithProviders(<SizingFigures massKg={1} cd={0.8} rho={1.225} diameterM={0.6} />);
    const names = screen.getAllByRole('combobox', { name: / unit$/ }).map((b) => b.getAttribute('aria-label'));
    expect(names.length).toBeGreaterThanOrEqual(3);
    expect(new Set(names).size).toBe(names.length);
    expect(names.some((n) => n?.startsWith('This canopy'))).toBe(true);
    expect(names.some((n) => n?.startsWith('Main'))).toBe(true);
    expect(names.some((n) => n?.startsWith('Drogue'))).toBe(true);
  });
});

describe('SizingFigures rate tone', () => {
  const FT_S = 0.3048;
  const toneAt = (rateFtS: number) => {
    renderWithProviders(<SizingFigures massKg={1} cd={0.8} rho={1.225} diameterM={0.6} rateMs={rateFtS * FT_S} />);
    const verdict = screen.getByText(/^\(.*\)$/);
    return verdict.previousElementSibling?.previousElementSibling?.className ?? '';
  };

  it('is amber between the bands', () => {
    expect(toneAt(35)).toContain('text-warn-400');
  });

  it('is green inside the main band', () => {
    expect(toneAt(18)).toContain('text-ok-400');
  });
});

describe('SizingFigures beside other canopies', () => {
  // A 1 m canopy at Cd 0.8 holds 1 kg near 5 m/s, slower than both targets: neither size is needed.
  const companions = { cdA: 0.8 * Math.PI * 0.25, names: ['Twin', '[Parachute.Parachute]'] };

  it('says when the others alone meet a target, and names them in order', () => {
    renderWithProviders(<SizingFigures massKg={1} cd={0.8} rho={1.225} diameterM={0.6} companions={companions} />);
    expect(screen.getAllByText(/^None needed: the other canopies alone come down at/)).toHaveLength(2);
    expect(screen.getByText(/^Sizes count the drag of Parachute, Twin,/)).toBeTruthy();
    expect(screen.queryAllByRole('button', { name: /drogue/i })).toHaveLength(0);
  });

  it('shows no note with nothing beside it', () => {
    renderWithProviders(<SizingFigures massKg={1} cd={0.8} rho={1.225} diameterM={0.6} />);
    expect(screen.queryByText(/^Sizes count the drag/)).toBeNull();
    expect(screen.queryByText(/^None needed/)).toBeNull();
  });
});

describe('SizingFigures with a spill hole', () => {
  it('flies the vented canopy and says each size keeps the hole', () => {
    renderWithProviders(<SizingFigures massKg={1} cd={0.8} rho={1.225} diameterM={0.6} spillHoleM={0.12} />);
    expect(screen.getByText(/^These sizes include the .* spill hole\. On the MMRocket model/)).toBeTruthy();
  });

  it('says nothing of a hole without one', () => {
    renderWithProviders(<SizingFigures massKg={1} cd={0.8} rho={1.225} diameterM={0.6} />);
    expect(screen.queryByText(/spill hole/)).toBeNull();
  });
});
