import { useState } from 'react';
import { useIsSmallScreen } from '../../common/useMediaQuery';

/** Whether to show what covers the view: always on a large screen, and on a small one only once opened. */
export function useFold() {
  const small = useIsSmallScreen();
  const [open, setOpen] = useState(false);
  return { small, open, setOpen, shown: !small || open };
}
