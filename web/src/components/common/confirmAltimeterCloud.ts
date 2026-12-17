import type { TFunction } from 'i18next';
import { confirm } from '../../state/confirmStore';
import { predictionsAllowed, usableAltimeterCloudKey } from '../../services/altimeterCloud/altimeterCloudKey';

/** Before each run that asks AltimeterCloud: its use is limited, so the prompt names the limit that applies. */
export function confirmAltimeterCloud(t: TFunction, title: string, go: string): Promise<boolean> {
  const withKey = usableAltimeterCloudKey() !== undefined;
  return confirm({
    title,
    message: t(withKey ? 'altimeterCloud.askWithKey' : 'altimeterCloud.ask', predictionsAllowed(withKey)),
    confirmLabel: go,
  });
}
