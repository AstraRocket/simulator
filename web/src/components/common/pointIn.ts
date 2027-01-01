/** A pointer's place in px from an element's top left corner; from the window's where there is no element. */
export function pointIn(el: Element | null, e: { clientX: number; clientY: number }): { x: number; y: number } {
  const r = el?.getBoundingClientRect();
  return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
}
