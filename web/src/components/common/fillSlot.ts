import { createContext } from 'react';

/** The toolbar's place for the fill buttons of the view under it; null where there is no toolbar. */
export const FillSlot = createContext<HTMLElement | null>(null);
