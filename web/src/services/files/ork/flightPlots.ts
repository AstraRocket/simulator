import type { RocketTree } from '../../../engine/types';
import { hexOf, packRgb, parseHexColor, rgbChannels } from '../../design/colorHex';
import { savedPlotFrom, savedPlotsOf, withPlot, type SavedPlot } from '../../flight/savedPlots';
import { escapeXml } from '../xmlUtil';
import { PLOTS_TAG } from './appTags';
import type { OrkWriter } from './exportWriter';
import { MAX_PASSTHROUGH } from './importLimits';
import { childEl, childrenEl, childText } from './xmlLines';

/**
 * The plots saved with the design. Desktop has none to save: it skips this element, and drops it if it saves the file.
 *
 *   <flightplots>
 *     <flightplot>
 *       <name>Drag check</name>
 *       <domain>mach</domain>
 *       <series axis="left" linestyle="dashed" red="255" green="0" blue="0">Cd</series>
 *       <events marker="icon"><event>apogee</event></events>
 *     </flightplot>
 *   </flightplots>
 */
export function readFlightPlots(docEl: Element): Pick<RocketTree, 'savedPlots'> {
  const el = childEl(docEl, PLOTS_TAG);
  let plots: SavedPlot[] = [];
  for (const p of el ? childrenEl(el, 'flightplot').slice(0, MAX_PASSTHROUGH) : []) {
    const events = childEl(p, 'events');
    const plot = savedPlotFrom({
      name: childText(p, 'name'),
      x: childText(p, 'domain')?.trim(),
      rows: childrenEl(p, 'series').map((s) => ({
        key: s.textContent?.trim(),
        axis: s.getAttribute('axis'),
        line: s.getAttribute('linestyle'),
        color: colorOf(s),
      })),
      events: events ? childrenEl(events, 'event').map((e) => e.textContent?.trim().toUpperCase()) : [],
      icons: events?.getAttribute('marker') === 'icon',
    });
    if (plot) plots = withPlot(plots, plot);
  }
  return plots.length ? { savedPlots: plots } : {};
}

function colorOf(el: Element): string | undefined {
  const [r, g, b] = ['red', 'green', 'blue'].map((c) => {
    const v = el.getAttribute(c);
    return v !== null && /^\d{1,3}$/.test(v) ? Math.min(255, Number(v)) : undefined;
  });
  return r === undefined || g === undefined || b === undefined ? undefined : hexOf(packRgb(r, g, b));
}

export function flightPlotsXml(w: OrkWriter, depth: number, tree: RocketTree): void {
  const plots = savedPlotsOf(tree);
  if (!plots.length) return;
  w.emit(depth, `<${PLOTS_TAG}>`);
  for (const p of plots) {
    w.emit(depth + 1, '<flightplot>');
    w.emit(depth + 2, `<name>${escapeXml(p.name)}</name>`);
    w.emit(depth + 2, `<domain>${escapeXml(p.x)}</domain>`);
    for (const r of p.rows) {
      const rgb = parseHexColor(r.color);
      const [red, green, blue] = rgbChannels(rgb ?? 0);
      const line = r.line ? ` linestyle="${r.line}"` : '';
      const color = rgb === null ? '' : ` red="${red}" green="${green}" blue="${blue}"`;
      w.emit(depth + 2, `<series axis="${r.axis}"${line}${color}>${escapeXml(r.key)}</series>`);
    }
    const events = p.events.map((e) => `<event>${e.toLowerCase()}</event>`).join('');
    w.emit(depth + 2, `<events marker="${p.icons ? 'icon' : 'line'}">${events}</events>`);
    w.emit(depth + 1, '</flightplot>');
  }
  w.emit(depth, `</${PLOTS_TAG}>`);
}
