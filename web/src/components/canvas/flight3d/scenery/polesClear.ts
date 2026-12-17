interface Seen {
  x: number;
  y: number;
}

/**
 * How tall each flag's pole must be on screen for no tag to cover another: the shortest, then raised over the tags
 * already placed. The lowest foot goes first, so the stack climbs away from it.
 */
export function polesClear(feet: readonly Seen[], tagWidth: number, tagHeight: number, shortest: number): number[] {
  const order = feet.map((_, i) => i).sort((a, b) => feet[a]!.y - feet[b]!.y || a - b);
  const placed: Seen[] = [];
  const heights = feet.map(() => shortest);
  for (const i of order) {
    const { x, y } = feet[i]!;
    let base = y + shortest;
    for (const tag of [...placed].sort((a, b) => a.y - b.y)) {
      if (Math.abs(tag.x - x) < tagWidth && Math.abs(tag.y - base) < tagHeight) base = tag.y + tagHeight;
    }
    placed.push({ x, y: base });
    heights[i] = base - y;
  }
  return heights;
}
