import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { graphics3d } from '../../../services/app/graphics';
import { Graphics3dOffNotice } from '../Graphics3dOff';
import { useIsSmallScreen } from '../useMediaQuery';
import { MapOr3d } from './MapOr3d';
import { planSize } from './planSize';

/** A 3D view in a landing map's place, as tall as the map, or why 3D is off. `children` gets what to show meanwhile. */
export function Map3dFrame({
  paneHeight,
  children,
}: {
  paneHeight?: number | undefined;
  children: (loading: ReactNode) => ReactNode;
}) {
  const { t } = useTranslation();
  const { reason } = graphics3d();
  const small = useIsSmallScreen();
  if (reason) {
    return (
      <>
        <MapOr3d />
        <Graphics3dOffNotice reason={reason} />
      </>
    );
  }
  return (
    // A phone's is shorter than its pane, since a finger on the canvas does not scroll past it.
    <div
      className="relative h-[62vh] min-h-96"
      style={small || paneHeight === undefined ? undefined : { height: planSize(Infinity, paneHeight) }}
    >
      {children(
        <div className="grid h-full place-content-center justify-items-center gap-2 text-sm text-ink-faint">
          {t('view.loading3d')}
          <MapOr3d />
        </div>,
      )}
    </div>
  );
}
