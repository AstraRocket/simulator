import { useEffect } from 'react';

// Work kept outside the stores that a reload would drop: a dialog's draft, a recording.
let holders = 0;

export function holdingWork(): boolean {
  return holders > 0;
}

/** Counts this component as holding work for as long as `active` is true and it stays mounted. */
export function useHoldsWork(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    holders++;
    return () => {
      holders--;
    };
  }, [active]);
}
