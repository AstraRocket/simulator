import { useTranslation } from 'react-i18next';
import { errorText } from '../../i18n/keyedError';
import { SVG_MIME } from '../../services/exports/schematicExport';
import { embedFonts } from '../../services/app/fonts';
import { download, exportFilename } from '../../services/files/saveFile';

export function SvgExportButton({
  title,
  name,
  view,
  build,
  onError,
}: {
  title: string;
  name: string;
  view: '2d' | '3d';
  build: () => string | null;
  onError?: (message: string) => void;
}) {
  const { t } = useTranslation();
  const save = async () => {
    try {
      const svg = build();
      if (svg != null) download(exportFilename([name, view], 'svg'), await embedFonts(svg), SVG_MIME);
    } catch (e) {
      onError?.(t('export.svgFailed', { message: errorText(e, t) }));
    }
  };
  return (
    <button className="file-btn" title={title} onClick={() => void save()}>
      <span aria-hidden>⬇</span> SVG
    </button>
  );
}
