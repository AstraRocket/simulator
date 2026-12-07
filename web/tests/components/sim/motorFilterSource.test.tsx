// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useMotorFilter } from '../../../src/components/sim/useMotorFilter';
import { rememberedSlot } from '../../../src/components/tools/remembered';
import type { MotorFilterHeld } from '../../../src/components/sim/MotorFilterBar';
import type { CatalogMotor } from '../../../src/services/motors/motorDb';

const motor = (designation: string, o: Partial<CatalogMotor> = {}): CatalogMotor => ({
  designation,
  manufacturer: 'Estes',
  class: 'C',
  diameter: 18,
  impulse: 9,
  burn: 1.7,
  mass: 24,
  ...o,
});
const bundled = [motor('C6')];
const eng = (d: string) => motor(d, { custom: true, fileType: 'eng' });

describe('the Source choice', () => {
  it('survives the catalog loading into a reopened tool', () => {
    const slot = rememberedSlot<MotorFilterHeld>();
    const first = renderHook(({ c }) => useMotorFilter(c, { slot }), { initialProps: { c: [...bundled, eng('E1')] } });
    act(() => first.result.current.setSource('eng'));
    first.unmount();

    // Reopened: the catalog starts empty, then loads with the same imported motor.
    const again = renderHook(({ c }) => useMotorFilter(c, { slot }), { initialProps: { c: [] as CatalogMotor[] } });
    again.rerender({ c: [...bundled, eng('E1')] });
    expect(again.result.current.source).toBe('eng');
  });

  it('goes back to Any when more motors are imported', () => {
    const { result, rerender } = renderHook(({ c }) => useMotorFilter(c), {
      initialProps: { c: [...bundled, eng('E1')] },
    });
    act(() => result.current.setSource('eng'));
    rerender({ c: [...bundled, eng('E1')] });
    expect(result.current.source).toBe('eng');
    rerender({ c: [...bundled, eng('E1'), eng('E2')] });
    expect(result.current.source).toBe('any');
  });
});
