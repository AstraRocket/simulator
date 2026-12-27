import Mustache, { type OpeningAndClosingTags, type RenderOptions, type TemplateSpans } from 'mustache';
import { neutralizeCellStart, neutralizeFormula } from '../csvCell';
import { CSV_MIME } from '../csvExport';
import { escapeXml } from '../../files/xmlUtil';
import type { FlightPathModel } from './model';

type Escape = (raw: string) => string;

const CELL_FORMATS = new Set(['csv', 'tsv']);

/** `cellStart` is set for a value that opens a composed CSV or TSV cell. */
function escaperFor(extension: string, cellStart = false): Escape {
  const neutralize = cellStart ? neutralizeCellStart : neutralizeFormula;
  switch (extension.toLowerCase()) {
    // Google Earth's default balloon puts `<name>` into HTML, so KML values drop `<` and `>`.
    case 'kml':
      return (raw) => escapeXml(raw.replace(/[<>]/g, '')).replace(/'/g, '&apos;');
    case 'gpx':
    case 'xml':
    case 'html':
    case 'htm':
    case 'xhtml':
    case 'svg':
      return (raw) => escapeXml(raw).replace(/'/g, '&apos;');
    case 'csv':
      // Security: blocks spreadsheet formula injection from file-sourced names.
      return (raw) => neutralize(raw).replace(/"/g, '""');
    case 'tsv':
      // Controls first: one stripped to a space would put a trigger after a leading space.
      return (raw) => neutralize(stripControls(raw));
    case 'json':
      // The template supplies the quotes.
      return (raw) => JSON.stringify(raw).slice(1, -1);
    default:
      return stripControls;
  }
}

/** Compared per character, not by regex class, to satisfy `no-control-regex`. */
function stripControls(raw: string): string {
  return raw.replace(/./gsu, (ch) => (ch < ' ' || ch === '\u007f' ? ' ' : ch));
}

type Span = TemplateSpans[number];

type WriterContext = Parameters<InstanceType<typeof Mustache.Writer>['escapedValue']>[1];

const CELL_END = /[",;\t\r\n]/;

/**
 * Security: a value that opens a cell with more text after it loses the number exemption, so a file-sourced `-1`
 * cannot start `-1 C6 Apogee`. Values before it in the cell may render empty, so they do not count.
 */
class CellWriter extends Mustache.Writer {
  private readonly leads = new WeakSet<Span>();

  constructor(private readonly leadEscape: Escape) {
    super();
  }

  override parse(template: string, tags?: OpeningAndClosingTags): TemplateSpans {
    const spans = super.parse(template, tags) as TemplateSpans;
    const flat: Span[] = [];
    const walk = (list: TemplateSpans) => {
      for (const span of list) {
        flat.push(span);
        if ((span[0] === '#' || span[0] === '^') && Array.isArray(span[4])) walk(span[4]);
      }
    };
    walk(spans);
    flat.forEach((span, i) => {
      if (span[0] === 'name' && opensCell(flat, i) && sharesCell(flat, i)) this.leads.add(span);
    });
    return spans;
  }

  override escapedValue(token: string[], context: WriterContext, config?: RenderOptions): string {
    if (this.leads.has(token as unknown as Span)) {
      const value: unknown = context.lookup(token[1]!);
      if (typeof value === 'string' || typeof value === 'number') return this.leadEscape(String(value));
    }
    return super.escapedValue(token, context, config);
  }
}

/** Only spaces and other tags stand between the value and the start of its cell. */
function opensCell(flat: readonly Span[], i: number): boolean {
  for (let j = i - 1; j >= 0; j--) {
    const span = flat[j]!;
    if (span[0] !== 'text') continue;
    const text = span[1].replace(/ +$/, '');
    if (text) return CELL_END.test(text.slice(-1));
  }
  return true;
}

/** Text or another value follows the value before its cell ends. */
function sharesCell(flat: readonly Span[], i: number): boolean {
  for (let j = i + 1; j < flat.length; j++) {
    const span = flat[j]!;
    if (span[0] === 'text' && span[1]) return !CELL_END.test(span[1][0]!);
    if (span[0] === 'name' || span[0] === '&' || span[0] === '>') return true;
  }
  return false;
}

export function mimeForExtension(extension: string): string {
  switch (extension.toLowerCase()) {
    case 'kml':
      return 'application/vnd.google-earth.kml+xml';
    case 'gpx':
      return 'application/gpx+xml';
    case 'csv':
      return CSV_MIME;
    case 'xml':
      return 'application/xml;charset=utf-8';
    case 'json':
      return 'application/json;charset=utf-8';
    default:
      return 'text/plain;charset=utf-8';
  }
}

// Security: the output is only downloaded, never injected into the DOM.
export function renderUserTemplate(source: string, extension: string, model: FlightPathModel): string {
  // Mustache.escape is a module-level global; restored after this synchronous render.
  const previous = Mustache.escape;
  const escape = escaperFor(extension);
  Mustache.escape = escape;
  const htmlBalloon = () => (text: string, render: (t: string) => string) => {
    Mustache.escape = (raw: string) => escape(escapeXml(raw));
    try {
      return render(text);
    } finally {
      Mustache.escape = escape;
    }
  };
  const view = { ...model, htmlBalloon };
  try {
    const ext = extension.toLowerCase();
    if (CELL_FORMATS.has(ext)) return new CellWriter(escaperFor(ext, true)).render(source, view);
    return Mustache.render(source, view);
  } finally {
    Mustache.escape = previous;
  }
}
