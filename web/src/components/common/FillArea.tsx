import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { FillSlot } from './fillSlot';
import { ToggleButton } from './ToggleButton';
import { useFill, type FillState } from './useFill';

/**
 * A pane that can be spread over the window or the screen. Its buttons stand in the toolbar, which a filled pane
 * covers, so it holds a `FillButtons` of its own for the way back.
 */
export function FillArea({
  label,
  offered = true,
  children,
}: {
  label: string;
  /** False while there is nothing worth the room. */
  offered?: boolean;
  children: (state: FillState) => ReactNode;
}) {
  const { ref, fill, pick } = useFill();
  const slot = useContext(FillSlot);
  const on = fill !== 'none';
  return (
    <>
      <div
        ref={ref}
        {...(on ? { role: 'dialog', 'aria-modal': true, 'aria-label': label } : {})}
        // Under the dialogs (z-50), which open from the pane too.
        className={on ? 'fill-area fixed inset-0 z-40 bg-canvas' : 'h-full'}
      >
        {children({ fill, pick })}
      </div>
      {slot &&
        offered &&
        createPortal(
          // Hidden, not removed, so closing can hand the focus back to the button that opened it.
          <div className={`flex items-center gap-1 ${on ? 'invisible' : ''}`}>
            <Buttons fill={fill} pick={pick} className="inline-flex h-7 items-center rounded-md px-2" />
          </div>,
          slot,
        )}
    </>
  );
}

/** The pane's own pair: only while it is filled, where the toolbar has the other. */
export function FillButtons({ fill, pick }: FillState) {
  const slot = useContext(FillSlot);
  return slot && fill === 'none' ? null : <Buttons fill={fill} pick={pick} className="rounded-md px-2 py-1" />;
}

const ICON = {
  window: 'M1 2h12v10H1z M1 5h12',
  screen: 'M1 5V1h4 M9 1h4v4 M13 9v4H9 M5 13H1V9',
} as const;
const LABEL = { window: 'panes.fillWindow', screen: 'panes.fullScreen' } as const;

function Buttons({ fill, pick, className }: FillState & { className: string }) {
  const { t } = useTranslation();
  // An iPhone has no full screen for a page.
  const offered = document.fullscreenEnabled ? (['window', 'screen'] as const) : (['window'] as const);
  return offered.map((to) => (
    <ToggleButton
      key={to}
      active={fill === to}
      onClick={() => pick(to)}
      title={t(fill === to ? 'panes.normalSize' : LABEL[to])}
      label={t(LABEL[to])}
      className={`${className} ring-1 ring-line/10`}
    >
      <svg viewBox="0 0 14 14" className="my-0.5 block size-3" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path d={ICON[to]} />
      </svg>
    </ToggleButton>
  ));
}
