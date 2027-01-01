import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { pointIn } from '../../common/pointIn';
import { useNativeWheel } from '../../common/useNativeWheel';

/** Part of a whole axis: 0 to 1, from the left or from the bottom. */
type Span = readonly [number, number];

/** The part of the plot shown, one span for X and one for both Y axes, so their zeros stay level. */
export interface PlotView {
  x: Span;
  y: Span;
}

export interface PlotBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Corner {
  x: number;
  y: number;
}

const WHOLE: PlotView = { x: [0, 1], y: [0, 1] };
const NARROWEST = 1 / 500;
/** px: a shorter drag is a click. */
const MIN_DRAG = 6;

export function clampSpan(a: number, b: number): Span {
  const width = Math.min(1, Math.max(NARROWEST, b - a));
  const lo = Math.min(Math.max(0, a), 1 - width);
  return [lo, lo + width];
}

const zoomSpan = ([a, b]: Span, factor: number, at: number): Span => {
  const anchor = a + (b - a) * at;
  return clampSpan(anchor - (anchor - a) * factor, anchor + (b - anchor) * factor);
};

/** What a turn of the wheel multiplies the span by: 1.2 for a mouse's notch, less for a touchpad's small steps. */
export function wheelFactor({ deltaY, deltaMode, ctrlKey }: Pick<WheelEvent, 'deltaY' | 'deltaMode' | 'ctrlKey'>) {
  const px = deltaMode === 0 ? deltaY : deltaY * 33;
  // A touchpad's pinch comes as a wheel with Ctrl and a few pixels.
  const rate = ctrlKey && Math.abs(px) < 50 ? 5 : 1;
  return 1.2 ** Math.max(-1, Math.min(1, (px * rate) / 100));
}

/** `span` with its width times `factor`, and what was at `from` across it now at `to`. */
export function pinchSpan([a, b]: Span, factor: number, from: number, to: number): Span {
  const width = Math.min(1, Math.max(NARROWEST, (b - a) * factor));
  const lo = a + (b - a) * from - width * to;
  return clampSpan(lo, lo + width);
}

const middle = (p: Corner, q: Corner): Corner => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
/** px: fingers nearer than this count as this far apart, so the zoom stays finite. */
const MIN_PINCH = 20;
const apart = (p: Corner, q: Corner) => Math.max(MIN_PINCH, Math.hypot(p.x - q.x, p.y - q.y));

/**
 * Drag for a box, Shift or the middle button to move, the wheel to zoom at the pointer.
 * Two fingers zoom and move the plot, and one moves it once zoomed.
 */
export function useFlightPlotView(hostRef: RefObject<HTMLDivElement | null>, box: PlotBox) {
  const [view, setView] = useState<PlotView>(WHOLE);
  const [drag, setDrag] = useState<{ from: Corner; to: Corner } | null>(null);
  const pan = useRef<{ from: Corner; view: PlotView } | null>(null);
  const fingers = useRef(new Map<number, Corner>());
  const pinch = useRef<{ from: readonly [Corner, Corner]; view: PlotView } | null>(null);
  const width = (s: Span) => s[1] - s[0];
  const zoomed = width(view.x) < 1 || width(view.y) < 1;

  const at = (e: { clientX: number; clientY: number }) => pointIn(hostRef.current, e);
  const inside = (p: Corner): Corner => ({
    x: Math.min(box.left + box.width, Math.max(box.left, p.x)),
    y: Math.min(box.top + box.height, Math.max(box.top, p.y)),
  });
  // 0 to 1 across the box as drawn.
  const share = (p: Corner): Corner => ({
    x: (p.x - box.left) / box.width,
    y: 1 - (p.y - box.top) / box.height,
  });

  const zoomBy = (factor: number, center: Corner = { x: 0.5, y: 0.5 }) =>
    setView((v) => ({ x: zoomSpan(v.x, factor, center.x), y: zoomSpan(v.y, factor, center.y) }));
  const reset = () => setView(WHOLE);

  useNativeWheel(hostRef, (e) => {
    if (!e.deltaY) return;
    e.preventDefault();
    zoomBy(wheelFactor(e), share(inside(at(e))));
  });

  // A plot shown whole lets one finger scroll the page; a second must not scroll it, which would cancel the pinch.
  useEffect(() => {
    const host = hostRef.current;
    const hold = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    host?.addEventListener('touchstart', hold, { passive: false });
    host?.addEventListener('touchmove', hold, { passive: false });
    return () => {
      host?.removeEventListener('touchstart', hold);
      host?.removeEventListener('touchmove', hold);
    };
  }, [hostRef]);

  /** True when the press began a drag. */
  const onDown = (e: ReactPointerEvent): boolean => {
    const from = at(e);
    const mine = e.button === 0 || e.button === 1;
    const hit = inside(from);
    if (!mine || hit.x !== from.x || hit.y !== from.y) return false;
    const touch = e.pointerType === 'touch';
    if (touch) {
      fingers.current.set(e.pointerId, from);
      const [p, q, more] = [...fingers.current.values()];
      if (more) return true;
      if (p && q) {
        pan.current = null;
        pinch.current = { from: [p, q], view };
        return true;
      }
    }
    if (touch && !zoomed) return false;
    if (touch || e.shiftKey || e.button === 1) {
      if (e.button === 1) e.preventDefault();
      pan.current = { from, view };
    } else setDrag({ from, to: from });
    hostRef.current?.setPointerCapture?.(e.pointerId);
    return true;
  };
  /** True while a drag is under way. */
  const onMove = (e: ReactPointerEvent): boolean => {
    const p = at(e);
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, p);
    if (pinch.current) {
      const { from, view: v } = pinch.current;
      const [a, b] = [...fingers.current.values()];
      if (!a || !b) return true;
      const factor = apart(...from) / apart(a, b);
      const [start, now] = [share(middle(...from)), share(middle(a, b))];
      setView({ x: pinchSpan(v.x, factor, start.x, now.x), y: pinchSpan(v.y, factor, start.y, now.y) });
      return true;
    }
    if (pan.current) {
      const { from, view: v } = pan.current;
      const dx = ((p.x - from.x) / box.width) * width(v.x);
      const dy = ((p.y - from.y) / box.height) * width(v.y);
      setView({ x: clampSpan(v.x[0] - dx, v.x[1] - dx), y: clampSpan(v.y[0] + dy, v.y[1] + dy) });
      return true;
    }
    if (!drag) return false;
    setDrag({ from: drag.from, to: inside(p) });
    return true;
  };
  /** Ends a pinch when one of its fingers lifts; the one left goes on moving the plot. */
  const lift = (e: ReactPointerEvent) => {
    fingers.current.delete(e.pointerId);
    pan.current = null;
    const [left] = fingers.current.values();
    if (pinch.current && left) pan.current = { from: left, view };
    pinch.current = null;
  };
  const onUp = (e: ReactPointerEvent) => {
    lift(e);
    if (!drag) return;
    setDrag(null);
    const [a, b] = [share(drag.from), share(drag.to)];
    const wide = Math.abs(drag.to.x - drag.from.x) >= MIN_DRAG;
    const tall = Math.abs(drag.to.y - drag.from.y) >= MIN_DRAG;
    if (!wide && !tall) return;
    // A flat or upright drag zooms one way only.
    const part = ([lo, hi]: Span, p: number, q: number): Span =>
      clampSpan(lo + (hi - lo) * Math.min(p, q), lo + (hi - lo) * Math.max(p, q));
    setView((v) => ({ x: wide ? part(v.x, a.x, b.x) : v.x, y: tall ? part(v.y, a.y, b.y) : v.y }));
  };
  const onCancel = (e: ReactPointerEvent) => {
    lift(e);
    setDrag(null);
  };

  return {
    view,
    zoomed,
    deepest: width(view.x) <= NARROWEST * 1.001 && width(view.y) <= NARROWEST * 1.001,
    drag,
    busy: () => pan.current != null || pinch.current != null || drag != null,
    at,
    zoomBy,
    reset,
    onDown,
    onMove,
    onUp,
    onCancel,
  };
}
