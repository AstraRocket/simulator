import { useTranslation } from 'react-i18next';
import { useEngineStore } from '../../state/engineStore';

export function EngineBadge() {
  const { t } = useTranslation();
  const backend = useEngineStore((s) => s.backend);

  if (!backend) return null;
  const label = backend === 'astra' ? 'astra' : backend === 'or-wasm' ? 'wasm' : 'js';
  const tip =
    backend === 'astra' ? t('engine.astraTip') : backend === 'or-wasm' ? t('engine.wasmTip') : t('engine.jsTip');
  return (
    <span
      title={tip}
      // astra in its own lower case: one letter longer than wasm, and the header's row has no room for it in capitals.
      className={`text-[9px] font-semibold tracking-wide ${backend === 'astra' ? 'text-accent-300' : `uppercase ${backend === 'or-js' ? 'text-ink-muted' : 'text-ok-300'}`}`}
    >
      {label}
    </span>
  );
}
