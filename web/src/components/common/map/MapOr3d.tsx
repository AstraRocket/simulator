import { useTranslation } from 'react-i18next';
import { rememberLandscape } from '../../../services/map/tileLayer';
import { setLandingIn3d, useLandingIn3d } from '../../../state/landingZoneStore';
import { mapButtonClass } from './mapButton';

/** Whether landings are drawn from above or over the landscape, one choice for every landing map. */
export function MapOr3d() {
  const { t } = useTranslation();
  const in3d = useLandingIn3d();
  const show = (next: boolean) => {
    if (next && !in3d) rememberLandscape();
    setLandingIn3d(next);
  };
  return (
    <div className="flex justify-center">
      <div className="flex overflow-hidden rounded-md ring-1 ring-shade/40">
        <button onClick={() => show(false)} aria-pressed={!in3d} className={mapButtonClass(!in3d)}>
          {t('view.2d')}
        </button>
        <button onClick={() => show(true)} aria-pressed={in3d} className={mapButtonClass(in3d)}>
          {t('view.3d')}
        </button>
      </div>
    </div>
  );
}
