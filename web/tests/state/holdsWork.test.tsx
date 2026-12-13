// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useHoldsWork } from '../../src/state/holdsWork';
import { workInProgress } from '../../src/state/workInProgress';

describe('useHoldsWork', () => {
  it('counts as work in progress while active and mounted', () => {
    const hook = renderHook(({ active }) => useHoldsWork(active), { initialProps: { active: false } });
    expect(workInProgress()).toBe(false);
    hook.rerender({ active: true });
    expect(workInProgress()).toBe(true);
    hook.rerender({ active: false });
    expect(workInProgress()).toBe(false);
    hook.rerender({ active: true });
    hook.unmount();
    expect(workInProgress()).toBe(false);
  });

  it('stays held until every holder lets go', () => {
    const a = renderHook(() => useHoldsWork(true));
    const b = renderHook(() => useHoldsWork(true));
    a.unmount();
    expect(workInProgress()).toBe(true);
    b.unmount();
    expect(workInProgress()).toBe(false);
  });
});
