import { UserKeyField } from '../common/UserKeyField';
import { altimeterCloudKeyStore } from '../../services/altimeterCloud/altimeterCloudKey';

export function AltimeterCloudKeyField() {
  return (
    <UserKeyField
      store={altimeterCloudKeyStore}
      label="altimeterCloud.keyLabel"
      placeholder="map.keyPlaceholder"
      note="altimeterCloud.keyNote"
      notSaved="map.keyNotSaved"
    />
  );
}
