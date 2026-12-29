/** Which line is which aerodynamic model. */
export function ModelKey({ items }: { items: readonly { name: string; color: string; dash?: string }[] }) {
  // Dots cannot show dashes, so then each is a piece of its line.
  const asLines = items.some((m) => m.dash);
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-soft">
      {items.map((m) => (
        <li key={m.name} className="flex items-center gap-1.5">
          {asLines ? (
            <svg aria-hidden width={26} height={8} className="shrink-0">
              <line x1={0} y1={4} x2={26} y2={4} stroke={m.color} strokeWidth={2} strokeDasharray={m.dash} />
            </svg>
          ) : (
            <span
              aria-hidden
              className="inline-block h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: m.color }}
            />
          )}
          {m.name}
        </li>
      ))}
    </ul>
  );
}
