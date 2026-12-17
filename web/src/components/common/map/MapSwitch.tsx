/** Whether one thing is drawn on a map. */
export function MapSwitch({ label, on, set }: { label: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <label className="flex items-center gap-1.5">
      <input type="checkbox" className="accent-accent-500" checked={on} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  );
}
