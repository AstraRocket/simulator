/**
 * Summary figures two to a line, as the side panel's cards stand. A figure marked `newRow` starts its own line, leaving
 * the one before it alone on its line, so two figures that belong together share one.
 */
export function statPairs<S extends { newRow?: boolean }>(stats: readonly S[]): [S, S | null][] {
  const out: [S, S | null][] = [];
  let open: S | null = null;
  for (const s of stats) {
    if (open && s.newRow) {
      out.push([open, null]);
      open = null;
    }
    if (open) {
      out.push([open, s]);
      open = null;
    } else open = s;
  }
  if (open) out.push([open, null]);
  return out;
}
