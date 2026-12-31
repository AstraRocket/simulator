/** Stored values that stay at the top of a list whatever their label: a "None" choice. */
const FIRST: ReadonlySet<string> = new Set(['', 'none']);

/**
 * The choices of a list in the order they are shown: by their label on screen, in the reader's language, with a
 * "None" choice kept first. Numbers inside a label sort as numbers, so "2 in a row" comes before "10 in a ring".
 */
export function byLabel<T extends string>(values: readonly T[], label: (value: T) => string): [T, string][] {
  return values
    .map((v): [T, string] => [v, label(v)])
    .sort(
      (x, y) =>
        Number(FIRST.has(y[0])) - Number(FIRST.has(x[0])) || x[1].localeCompare(y[1], undefined, { numeric: true }),
    );
}
