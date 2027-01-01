import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ResultFlight } from '../../../services/flight/simulations';
import { FillArea } from '../../common/FillArea';
import { useElementResize } from '../../common/useElementResize';
import { EnvironmentLanding } from './EnvironmentLanding';

export function LandingView({ flight }: { flight: ResultFlight }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useElementResize(ref, (r) => setHeight(r.height));
  return (
    <FillArea label={t('view.landing')}>
      {(filling) => (
        <div
          ref={ref}
          role="region"
          aria-label={t('view.landing')}
          // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- the pane scrolls, and a flight without a forecast holds nothing focusable, so without a tab stop the keyboard cannot always scroll it
          tabIndex={0}
          className="h-full overflow-auto p-2"
        >
          <EnvironmentLanding flight={flight} paneHeight={height} filling={filling} />
        </div>
      )}
    </FillArea>
  );
}
