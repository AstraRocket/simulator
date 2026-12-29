/** The Results tab's views, in the order its bar shows them. */
export const RESULT_VIEW_IDS = ['summary', 'flight', 'path', 'ground', 'landing', 'environment', 'card'] as const;
export type ResultView = (typeof RESULT_VIEW_IDS)[number];
