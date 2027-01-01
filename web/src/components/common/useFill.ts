import { useCallback, useEffect, useState, type RefObject } from 'react';
import { savingFile } from '../../services/files/saveFile';
import { topmostSurface, useFocusTrap } from './useFocusTrap';

/** What a pane fills: its own place, the browser window, or the whole screen. */
export type Fill = 'none' | 'window' | 'screen';

export interface FillState {
  fill: Fill;
  /** The same one again puts the pane back. */
  pick: (fill: 'window' | 'screen') => void;
}

/**
 * For the whole screen the page goes full screen, not the pane, or the dialogs opened from it would be hidden behind
 * it. The pane fills the window in both.
 */
export function useFill(): FillState & { ref: RefObject<HTMLDivElement | null> } {
  const [fill, setFill] = useState<Fill>('none');
  const leave = useCallback(() => setFill('none'), []);
  const ref = useFocusTrap<HTMLDivElement>(fill !== 'none', { onEscape: leave });
  const screen = fill === 'screen';

  useEffect(() => {
    if (!screen) return;
    let left = false;
    // Only what was entered here is left here.
    let entered = false;
    const exit = () => void document.exitFullscreen().catch(() => {});
    document.documentElement.requestFullscreen().then(
      () => {
        entered = true;
        if (left) exit();
      },
      () => {
        if (!left) setFill('window');
      },
    );
    // The browser keeps its own Escape. A save dialog also ends full screen, and so does an Escape meant for a dialog
    // on top: neither is a wish to put the pane back.
    const onChange = () => {
      if (document.fullscreenElement) return;
      setFill(savingFile() || topmostSurface() !== ref.current ? 'window' : 'none');
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      left = true;
      document.removeEventListener('fullscreenchange', onChange);
      if (entered && document.fullscreenElement) exit();
    };
  }, [screen, ref]);

  return { ref, fill, pick: (next) => setFill(fill === next ? 'none' : next) };
}
