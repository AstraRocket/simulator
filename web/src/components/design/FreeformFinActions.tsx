import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ComponentNode } from '../../engine/types';
import { NumberInput } from '../common/NumberInput';
import { useUnits } from '../../prefs/useUnits';
import { unitScope } from '../../prefs/units';
import { freeformPoints } from '../../tree/position';
import { SCALE_MAX, SCALE_MIN } from '../../services/design/scaleRocket';
import { scaleComponent } from '../../services/design/componentActions';
import { FinImageError, finPointsCsv, finPointsFromImage, traceSize } from '../../services/design/finImage';
import { download, exportFilename } from '../../services/files/saveFile';
import { assertImportSize } from '../../services/files/decodeText';
import { errorText, KeyedError } from '../../i18n/keyedError';
import { CSV_MIME } from '../../services/exports/csvExport';
import { partLabel } from '../../i18n/format';
import { updateNode } from '../../services/design/treeEdit';
import { selectDesignName, useWorkspaceStore } from '../../state/store';
import { useFilePick } from '../common/useFilePick';
import { StatusLine } from '../common/StatusLine';
import { PanelButton } from './PanelButton';

// 8192 x 8192, as for decals. A small, highly compressed file can declare a bitmap of gigabytes.
const MAX_IMAGE_PIXELS = 8192 * 8192;

/** `load` reads the header, so the size is known before any pixels are decoded. */
async function declaredSize(file: Blob): Promise<{ width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('image'));
      img.src = url;
    });
    return { width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function FreeformFinActions({ node }: { node: ComponentNode }) {
  const { t } = useTranslation();
  const u = useUnits();
  const apply = useWorkspaceStore((s) => s.applyTreeAction);
  const designName = useWorkspaceStore(selectDesignName);
  const [factor, setFactor] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const id = node.id as string;
  const ptX = u.at(unitScope('freeform', 'x'), 'length');

  const imageFile = useFilePick({
    accept: 'image/*',
    label: t('freeform.importImage'),
    onFile: (file) => void importImage(file),
  });

  const exportCsv = () => {
    download(
      exportFilename([designName, partLabel(t, node), 'points'], 'csv'),
      finPointsCsv(freeformPoints(node), ptX.sym, ptX.toUi),
      CSV_MIME,
    );
  };

  const importImage = async (file: File) => {
    setError(null);
    try {
      assertImportSize(file.size);
      const { width: fullW, height: fullH } = await declaredSize(file);
      if (fullW * fullH > MAX_IMAGE_PIXELS) {
        throw new KeyedError('freeform.imageTooLarge', { max: Math.floor(MAX_IMAGE_PIXELS / 1e6) });
      }
      // Decoded straight to the tracing size: a phone photo can pass the browser's canvas area limit.
      const size = traceSize(fullW, fullH);
      const resize: ImageBitmapOptions | undefined =
        size.width === fullW && size.height === fullH
          ? undefined
          : { resizeWidth: size.width, resizeHeight: size.height, resizeQuality: 'pixelated' };
      const bitmap = await createImageBitmap(file, resize);
      // One source pixel is one millimeter.
      const sx = fullW / size.width;
      const sy = fullH / size.height;
      let pixels: ImageData;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new FinImageError('noOutline');
        ctx.drawImage(bitmap, 0, 0);
        pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      } finally {
        bitmap.close();
      }
      const traced = finPointsFromImage(pixels);
      const points = sx === 1 && sy === 1 ? traced : traced.map(([x, y]) => [x * sx, y * sy] as [number, number]);
      apply((tree) => updateNode(tree, id, { points }));
    } catch (e) {
      setError(
        e instanceof FinImageError
          ? t(e.reason === 'tooComplex' ? 'freeform.imageTooComplex' : 'freeform.badImage')
          : e instanceof KeyedError
            ? errorText(e, t)
            : t('freeform.imageUnreadable'),
      );
    }
  };

  return (
    <div className="space-y-2 border-t border-line/5 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1 text-xs text-ink-muted">
          {t('freeform.scaleFin')}
          <NumberInput
            value={factor}
            onChange={(v) => setFactor(v ?? 1)}
            step={0.1}
            min={SCALE_MIN}
            max={SCALE_MAX}
            ariaLabel={t('freeform.scaleFactor')}
            className="w-16 rounded bg-raised px-1.5 py-0.5 text-right tabular-nums text-ink-strong ring-1 ring-line/10 focus:outline-none focus:ring-accent-500"
          />
        </label>
        <PanelButton
          onClick={() => apply((tree) => scaleComponent(tree, id, factor))}
          // Below SCALE_MIN a mistyped factor shrinks the fin to nothing.
          disabled={!(factor >= SCALE_MIN && factor <= SCALE_MAX) || factor === 1}
          title={t('freeform.scaleFinTip')}
        >
          {t('freeform.applyScale')}
        </PanelButton>
        <PanelButton onClick={imageFile.pick} title={t('freeform.importHint')}>
          {t('freeform.importImage')}
        </PanelButton>
        <PanelButton onClick={exportCsv}>{t('freeform.exportCsv')}</PanelButton>
        {imageFile.input}
      </div>
      <p className="text-[11px] leading-snug text-ink-faint">{t('freeform.importHint')}</p>
      {/* Always mounted: a live region created with its text is not announced. */}
      <StatusLine tone="warn" size="fine">
        {error}
      </StatusLine>
    </div>
  );
}
