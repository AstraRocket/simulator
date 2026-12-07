import { useTranslation } from 'react-i18next';

import type { CatalogMotor } from '../../services/motors/motorDb';

/** Marks an imported motor and, on hover, the file format it came in. */
export function ImportedStar({ fileType }: { fileType?: CatalogMotor['fileType'] }) {
  const { t } = useTranslation();
  const title = fileType ? t('motor.importedFrom', { type: `.${fileType}` }) : t('motor.importedTitle');
  return (
    <>
      <span aria-hidden="true" className="text-warn-400" title={title}>
        ★
      </span>
      <span className="sr-only">{title}</span>{' '}
    </>
  );
}
