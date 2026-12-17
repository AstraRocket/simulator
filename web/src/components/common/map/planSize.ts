/** Pixels left under a plan view for its one-line readout. */
const READOUT_PX = 40;

/** The side of a plan view that fills a results pane: one rule, so every results view draws the same size. */
export const planSize = (width: number, paneHeight: number): number =>
  Math.max(200, Math.min(width, paneHeight - READOUT_PX));
