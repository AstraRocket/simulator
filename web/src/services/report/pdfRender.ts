import { saveBlob } from '../files/saveFile';
import type { PdfPage, T } from './pdfPage';
import { loadReportFonts, type ReportFontFiles } from './reportFonts';

export interface ReportPdfHooks {
  fetch?: (url: string) => Promise<Response>;
  notice?: (message: string) => void;
  canceled?: () => boolean;
}

/**
 * Drawn once in Helvetica to learn whether any text is Japanese, then in Noto, unless it cannot be fetched.
 * `draw` builds a fresh document each time.
 */
export async function renderPdf(
  draw: (fonts: ReportFontFiles) => PdfPage,
  t: T,
  fileName: string,
  hooks: ReportPdfHooks = {},
): Promise<void> {
  let page = draw({});
  const fonts = await loadReportFonts(new Set([...page.needs, 'latin']), hooks.fetch);
  if (hooks.canceled?.()) return;
  if (Object.keys(fonts).length) page = draw(fonts);
  if (page.lost) hooks.notice?.(t('report.fontFallback'));
  else if (page.uncovered) hooks.notice?.(t('report.scriptUncovered'));
  // saveBlob, not doc.save(): its `<a download>` click does nothing in an iOS PWA.
  await saveBlob(page.doc.output('blob'), fileName);
}
