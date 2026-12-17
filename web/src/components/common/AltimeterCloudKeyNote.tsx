import { useTranslation } from 'react-i18next';
import { altimeterCloudKeyStore, useAltimeterCloudTrouble } from '../../services/altimeterCloud/altimeterCloudKey';
import { useHelpStore } from '../../state/helpStore';
import { StatusLine } from './StatusLine';

/** By each button that asks AltimeterCloud: a limit reached, a key turned down, or that a key can be added. */
export function AltimeterCloudKeyNote() {
  const { t } = useTranslation();
  const key = altimeterCloudKeyStore.use();
  const { refusedKey, overLimit } = useAltimeterCloudTrouble();
  const openHelp = useHelpStore((s) => s.openHelp);
  const refused = key !== undefined && key === refusedKey;
  return (
    <div>
      <StatusLine tone="warn" size="fine">
        {[overLimit && t('altimeterCloud.overLimit'), refused && t('altimeterCloud.keyRefused')]
          .filter(Boolean)
          .join(' ')}
      </StatusLine>
      {(!key || refused) && (
        <p className="text-[11px] leading-snug text-warn-400">
          {!key && `${t('altimeterCloud.keyNag')} `}
          <button onClick={() => openHelp('settings#altimetercloud-key')} className="underline hover:text-warn-300">
            {t('map.keyHelp')}
          </button>
        </p>
      )}
    </div>
  );
}
