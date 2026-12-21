import { jsPDF } from 'jspdf';
import type { UnitSelection } from '../../prefs/units';
import { exportFilename } from '../files/saveFile';
import type { ReportOptions } from './options';
import { createPdfPage, heading, kvGrid, paragraph, sub, table, type Col, type PdfPage, type T } from './pdfPage';
import { renderPdf, type ReportPdfHooks } from './pdfRender';
import { registerReportFonts } from './reportFonts';
import { statPairs } from '../flight/statPairs';

// What the screen's summary cards and events table show, as text in the screen's units.
export interface SheetStat {
  label: string;
  value: string;
  status?: string;
  /** Starts a new line in the PDF and the CSV, so it and the next figure share one. */
  newRow?: boolean;
}

export interface SheetEvent {
  event: string;
  stage: string;
  time: string;
  altitude: string;
  velocity: string;
  vertical: string;
  horizontal: string;
  range: string;
  details: string;
}

export interface FlightSheet {
  stats: SheetStat[];
  staged: boolean;
  altitudeUnit: string;
  velocityUnit: string;
  rangeUnit: string;
  events: SheetEvent[];
}

export interface FlightSummaryMeta {
  designName?: string;
  simName?: string;
  author?: string;
  /** Already formatted in the app's language. */
  date: string;
}

function writeFlightSummary(p: PdfPage, sheet: FlightSheet, meta: FlightSummaryMeta): void {
  const { t } = p;
  p.started = true;
  heading(p, t('flight.summaryTitle'));
  paragraph(p, [meta.designName, meta.simName, meta.date].filter(Boolean).join(' · '));
  const shown = (s: SheetStat | null): [string, string] =>
    s ? [s.label, s.status ? `${s.value} · ${s.status}` : s.value] : ['', ''];
  kvGrid(
    p,
    statPairs(sheet.stats).flatMap(([a, b]) => [shown(a), shown(b)]),
  );
  if (sheet.events.length) {
    sub(p, t('flight.events'));
    table(p, eventColumns(t, p.CW, sheet), eventCells(sheet));
  }
  paragraph(p, `${t('sim.safetyLead')} ${t('sim.safetyDisclaimer')}`, 'italic', 90);
}

/** `w` is mm. */
function eventColumns(t: T, w: number, sheet: FlightSheet): Col[] {
  const stage = sheet.staged ? 0.12 : 0;
  return [
    { title: t('flight.event'), w: w * (0.24 - stage / 2) },
    ...(sheet.staged ? [{ title: t('csv.head.stage'), w: w * stage }] : []),
    { title: `${t('flight.time')} (${t('units.second')})`, w: w * 0.07, align: 'right' as const },
    { title: `${t('flight.altitude')} (${sheet.altitudeUnit})`, w: w * 0.09, align: 'right' as const },
    { title: `${t('flight.velocity')} (${sheet.velocityUnit})`, w: w * 0.09, align: 'right' as const },
    { title: `${t('csv.head.verticalVelocity')} (${sheet.velocityUnit})`, w: w * 0.09, align: 'right' as const },
    { title: `${t('csv.head.horizontalVelocity')} (${sheet.velocityUnit})`, w: w * 0.1, align: 'right' as const },
    { title: `${t('flight.range')} (${sheet.rangeUnit})`, w: w * 0.09, align: 'right' as const },
    { title: '', w: w * (0.23 - stage / 2) },
  ];
}

function eventCells(sheet: FlightSheet): string[][] {
  return sheet.events.map((e) => [
    e.event,
    ...(sheet.staged ? [e.stage] : []),
    e.time,
    e.altitude,
    e.velocity,
    e.vertical,
    e.horizontal,
    e.range,
    e.details,
  ]);
}

export async function downloadFlightSummaryPdf(
  sheet: FlightSheet,
  meta: FlightSummaryMeta,
  t: T,
  opts: ReportOptions,
  units: UnitSelection,
  hooks: ReportPdfHooks = {},
): Promise<void> {
  const draw = (fonts: Parameters<typeof registerReportFonts>[1]): PdfPage => {
    const doc = new jsPDF({ unit: 'mm', format: opts.paper, orientation: opts.orientation });
    const author = meta.author?.trim();
    if (author) doc.setProperties({ author });
    const page = createPdfPage(doc, t, opts, units, registerReportFonts(doc, fonts));
    writeFlightSummary(page, sheet, meta);
    return page;
  };
  await renderPdf(draw, t, exportFilename([meta.designName, meta.simName, 'flight-summary'], 'pdf'), hooks);
}
