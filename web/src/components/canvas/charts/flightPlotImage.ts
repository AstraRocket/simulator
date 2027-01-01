import { svgToImage } from '../../../services/exports/schematicExport';
import { stripXmlForbidden } from '../../../services/files/xmlUtil';
import { tokenValues } from '../../common/colorTokens';

const STYLES = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-opacity',
  'opacity',
  'font-family',
  'font-size',
  'font-weight',
] as const;

const NS = 'http://www.w3.org/2000/svg';
const PAD = 16;
const HEAD = 48;
const ROW = 20;
const MIN_WIDTH_PX = 1920;

export interface ImageKey {
  name: string;
  color: string;
  dash: string | undefined;
}

/** The plot as drawn, under its two titles and over a key. A picture has no stylesheet, so styles are written in. */
export function plotSvg(plot: SVGSVGElement, title: string, subtitle: string, key: readonly ImageKey[]): string {
  const w = plot.width.baseVal.value;
  const h = plot.height.baseVal.value;
  const copy = plot.cloneNode(true) as SVGSVGElement;
  const from = [...plot.querySelectorAll('*')];
  [...copy.querySelectorAll('*')].forEach((el, i) => {
    const style = getComputedStyle(from[i]!);
    for (const s of STYLES) (el as SVGElement).style.setProperty(s, style.getPropertyValue(s));
  });
  copy.querySelectorAll('[data-plot-hover]').forEach((el) => el.remove());
  copy.setAttribute('x', String(PAD));
  copy.setAttribute('y', String(HEAD));

  const value = tokenValues();
  const probe = plot.ownerDocument.createElementNS(NS, 'path');
  plot.append(probe);
  // Resolves `var()` and `color-mix()`.
  const solid = (color: string) => {
    probe.style.stroke = color;
    return getComputedStyle(probe).stroke || color;
  };
  const family = getComputedStyle(plot).fontFamily;
  const ink = value('ink-strong') || 'black';
  const out = plot.ownerDocument.createElementNS(NS, 'svg');
  const width = w + 2 * PAD;
  const height = HEAD + h + key.length * ROW + PAD;
  const add = (tag: string, attrs: Record<string, string | number>, text?: string) => {
    const el = plot.ownerDocument.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    if (text) el.textContent = text;
    out.append(el);
  };
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${width} ${height}`, width, height, 'font-family': family }))
    out.setAttribute(k, String(v));
  add('rect', { width, height, fill: value('surface') || 'white' });
  add('text', { x: width / 2, y: 22, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 600, fill: ink }, title);
  add('text', { x: width / 2, y: 40, 'text-anchor': 'middle', 'font-size': 12, fill: ink }, subtitle);
  out.append(copy);
  key.forEach((k, i) => {
    const y = HEAD + h + ROW * (i + 0.5);
    add('line', {
      x1: PAD,
      x2: PAD + 26,
      y1: y,
      y2: y,
      stroke: solid(k.color),
      'stroke-width': 2,
      ...(k.dash && { 'stroke-dasharray': k.dash }),
    });
    add('text', { x: PAD + 34, y: y + 4, 'font-size': 12, fill: ink }, k.name);
  });
  probe.remove();
  return stripXmlForbidden(new XMLSerializer().serializeToString(out));
}

export const plotImage = (svg: string, width: number): Promise<Blob> =>
  svgToImage(svg, Math.max(MIN_WIDTH_PX, Math.round(width * 2)), 'png');
