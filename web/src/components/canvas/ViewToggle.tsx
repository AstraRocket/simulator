import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { DESIGN_VIEWS, RESULT_VIEWS, type ViewMode } from '../../state/tabs';
import { GRAPHICS_OFF_KEY, graphics3d } from '../../services/app/graphics';
import { Segmented } from '../common/Segmented';

/** The views drawn with WebGL, disabled when the startup check turned 3D off. */
const WEBGL_VIEWS: readonly ViewMode[] = ['3d', 'path'];

export function ViewToggle({
  view,
  onChange,
  family,
}: {
  view: ViewMode;
  onChange: (v: ViewMode) => void;
  family: 'design' | 'result';
}) {
  const { t } = useTranslation();
  const views = family === 'result' ? RESULT_VIEWS : DESIGN_VIEWS;
  const g = graphics3d();
  const off = (v: ViewMode) => !g.enabled && WEBGL_VIEWS.includes(v);
  const ref = useRef<HTMLDivElement>(null);
  // Only sideways: `scrollIntoView` would move the page too.
  useLayoutEffect(() => {
    const row = ref.current;
    const tab = row?.querySelector('[aria-pressed="true"]');
    if (!row || !tab) return;
    const [r, b] = [row.getBoundingClientRect(), tab.getBoundingClientRect()];
    if (b.left < r.left) row.scrollLeft += b.left - r.left;
    else if (b.right > r.right) row.scrollLeft += b.right - r.right;
  }, [view]);
  return (
    // Scrolls where the buttons are wider than the screen; the padding keeps their ring from being cut.
    <div ref={ref} className="flex min-w-0 max-w-full overflow-x-auto p-px *:shrink-0">
      <Segmented
        size="bar"
        options={views}
        value={view}
        onChange={onChange}
        fmt={(v) => t(`view.${v}`)}
        optionDisabled={off}
        title={(v) => (off(v) && g.reason ? t(GRAPHICS_OFF_KEY[g.reason]) : '')}
      />
    </div>
  );
}
