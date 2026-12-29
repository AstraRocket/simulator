import { jsPDF } from 'jspdf';
import type { UnitSelection } from '../../prefs/units';
import { exportFilename } from '../files/saveFile';
import type { ReportOptions } from './options';
import {
  createPdfPage,
  heading,
  kvGrid,
  paragraph,
  sectionBreak,
  sub,
  table,
  type Col,
  type PdfPage,
  type T,
} from './pdfPage';
import { renderPdf, type ReportPdfHooks } from './pdfRender';
import { registerReportFonts } from './reportFonts';
import { statPairs } from '../flight/statPairs';

// What the screen's summary cards and events table show, as text in the screen's units.
export interface SheetStat {
  label: string;
  value: string;
  status?: string;
  /** The card's second line, for a table that shows the figure alone; the PDF and the CSV have it in `value`, or as figures of its own. */
  detail?: string | null;
  /** The status's color; a warning's when there is none. */
  tone?: string;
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

/** One simulation flown with several aerodynamic models; `sheets` are in the order of `names`. `comparison` is empty for one alone. */
export interface ModelSheets {
  names: string[];
  /** Whether the first is the simulation's own model's. */
  ownFirst: boolean;
  comparison: { label: string; values: string[] }[];
  /** The headings of each event's values. */
  eventFigures: string[];
  /** Each event's figures by model; empty for one alone. */
  events: { event: string; values: string[][] }[];
  sheets: FlightSheet[];
}

export interface FlightSummaryMeta {
  designName?: string;
  simName?: string;
  author?: string;
  /** Already formatted in the app's language. */
  date: string;
}

function writeFlightSummary(p: PdfPage, flown: FlightSheet | ModelSheets, meta: FlightSummaryMeta): void {
  const { t } = p;
  p.started = true;
  heading(p, t('flight.summaryTitle'));
  paragraph(p, [meta.designName, meta.simName, meta.date].filter(Boolean).join(' · '));
  if ('names' in flown) {
    const compared = flown.comparison.length > 0;
    if (compared) {
      writeComparedFigures(p, flown);
      if (flown.events.length) writeComparedEvents(p, flown);
    }
    flown.sheets.forEach((sheet, i) => {
      if (compared) sectionBreak(p);
      sub(p, flown.names[i]!, 12);
      writeSheet(p, sheet);
    });
  } else writeSheet(p, flown);
  paragraph(p, `${t('sim.safetyLead')} ${t('sim.safetyDisclaimer')}`, 'italic', 90);
}

/** The most figures that fit across the page. */
const FIGURES_ACROSS = 7;

/** A row per model with the figures across, as on the screen. */
function writeComparedFigures(p: PdfPage, { names, ownFirst, comparison }: ModelSheets): void {
  const { t } = p;
  sub(p, t('models.title'));
  const w = (p.CW * 0.84) / FIGURES_ACROSS;
  for (let i = 0; i < comparison.length; i += FIGURES_ACROSS) {
    const band = comparison.slice(i, i + FIGURES_ACROSS);
    table(
      p,
      [
        { title: t('csv.head.model'), w: p.CW * 0.16 },
        ...band.map(({ label }) => ({ title: label, w, align: 'right' as const })),
      ],
      names.map((name, k) => [
        k === 0 && ownFirst ? `${name} · ${t('models.own')}` : name,
        ...band.map((r) => r.values[k]!),
      ]),
    );
  }
}

/** A row per model under each event, as on the screen. */
function writeComparedEvents(p: PdfPage, { names, eventFigures, events }: ModelSheets): void {
  const { t } = p;
  sub(p, t('models.events'));
  const w = (p.CW * 0.66) / eventFigures.length;
  table(
    p,
    [
      { title: t('flight.event'), w: p.CW * 0.21 },
      { title: t('csv.head.model'), w: p.CW * 0.13 },
      ...eventFigures.map((title) => ({ title, w, align: 'right' as const })),
    ],
    events.flatMap((e) => names.map((name, i) => [i ? '' : e.event, name, ...e.values[i]!])),
  );
}

/** One flight's figures and events. */
function writeSheet(p: PdfPage, sheet: FlightSheet): void {
  const { t } = p;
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
  flown: FlightSheet | ModelSheets,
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
    writeFlightSummary(page, flown, meta);
    return page;
  };
  await renderPdf(draw, t, exportFilename([meta.designName, meta.simName, 'flight-summary'], 'pdf'), hooks);
}
