import { useRef, useState, type RefObject } from 'react';
import { useElementResize } from '../../common/useElementResize';
import { useIsSmallScreen } from '../../common/useMediaQuery';

// Narrower, and the open panels would cover the middle of the view.
const ROOMY_PX = 640;

/** Whether to show what covers the view: always in a wide one, and on a small screen or in a narrow view once opened. */
export function useFold(view?: RefObject<HTMLElement | null>) {
  const none = useRef<HTMLElement>(null);
  const smallScreen = useIsSmallScreen();
  const [narrow, setNarrow] = useState(false);
  const [open, setOpen] = useState(false);
  useElementResize(view ?? none, (r) => setNarrow(r.width > 0 && r.width < ROOMY_PX));
  const small = smallScreen || narrow;
  return { small, open, setOpen, shown: !small || open };
}
