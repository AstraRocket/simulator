import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LAYERS } from '../../common/map/mapStyle';
import { TileLayerButtons } from '../../common/map/MapParts';
import type { useGroundLayer } from '../../common/map/useTileVerdict';
import { FoldButton } from './FoldButton';
import type { useFold } from './useFold';

/** What to draw on the ground and around it, folded behind one button on a small screen. */
export function LayersPanel({
  fold,
  ground,
  terrain,
  children,
  className,
}: {
  fold: ReturnType<typeof useFold>;
  /** Null with no site known, which has no map or terrain to offer. */
  ground: Pick<ReturnType<typeof useGroundLayer>, 'layer' | 'pick'> | null;
  terrain: ReactNode;
  children: ReactNode;
  className: string;
}) {
  const { t } = useTranslation();
  return (
    <div className={`absolute left-3 flex flex-col items-start gap-1 ${className}`}>
      {fold.small && (
        <FoldButton open={fold.open} onToggle={fold.setOpen} label={t('flight.panels')}>
          {t('flight.panels')}
        </FoldButton>
      )}
      {fold.shown && ground && (
        <>
          <TileLayerButtons layers={LAYERS} value={ground.layer} onPick={ground.pick} className="" />
          {terrain}
        </>
      )}
      {fold.shown && children}
    </div>
  );
}
