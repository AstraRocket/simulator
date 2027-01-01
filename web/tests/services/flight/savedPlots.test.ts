// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { defaultFlightPlot, flightPlotFrom, plotContent } from '../../../src/services/flight/flightPlot';
import {
  savedPlotsOf,
  shownPlot,
  withPlot,
  withSavedPlots,
  type SavedPlot,
} from '../../../src/services/flight/savedPlots';
import { SavedPlotStore } from '../../../src/services/flight/savedPlotStore';
import { LocalStorageKeyValueStore } from '../../../src/services/storage/keyValueStore';
import { flightKey } from '../../../src/services/flight/simulations';
import { exportOrk, importOrk } from '../../../src/services/files/orkFile';

const drag: SavedPlot = {
  name: 'Drag <check>',
  x: 'mach',
  rows: [
    { key: 'Cd', axis: 'left', color: '#ff8000', line: 'dashed' },
    { key: '$custom', axis: 'auto' },
  ],
  events: ['BURNOUT', 'APOGEE'],
  icons: true,
};
const other: SavedPlot = { ...drag, name: 'Other', x: 'time', icons: false, events: [] };
const on = (plot: SavedPlot) => ({
  ...defaultFlightPlot(),
  ...plotContent(plot),
  saved: { place: 'design' as const, name: plot.name, base: plotContent(plot) },
});

describe('the saved plot on screen', () => {
  const lists = { design: [drag], browser: [other] };

  it('is the one picked, changed or not', () => {
    expect(shownPlot(on(drag), lists)).toMatchObject({ place: 'design', plot: { name: drag.name }, changed: false });
    expect(shownPlot({ ...on(drag), x: 'time' }, lists)).toMatchObject({ plot: { name: drag.name }, changed: true });
  });

  it('is not another design’s plot of the same name, which a save would overwrite', () => {
    const theirs = { design: [{ ...drag, x: 'altitude' }], browser: [] };
    expect(shownPlot(on(drag), theirs)).toBeUndefined();
  });

  it('is any saved plot that draws the same', () => {
    const plot = { ...defaultFlightPlot(), ...plotContent(other) };
    expect(shownPlot(plot, lists)).toMatchObject({ place: 'browser', plot: { name: 'Other' } });
  });

  it('is none on a preset', () => expect(shownPlot(defaultFlightPlot(), lists)).toBeUndefined());

  it('survives the settings', () => {
    const plot = { ...on(drag), custom: plotContent(other) };
    expect(flightPlotFrom(JSON.parse(JSON.stringify(plot)))).toEqual(plot);
    expect(flightPlotFrom({ ...plot, saved: { place: 'moon', name: 'x' }, custom: 3 })).not.toHaveProperty('saved');
  });
});

describe('plots saved with the design', () => {
  const tree = {
    name: 'Plots',
    components: [
      {
        type: 'stage' as const,
        id: 's',
        name: 'Sustainer',
        children: [{ type: 'bodytube' as const, id: 'b', name: 'Body', length: 0.3, outerRadius: 0.026 }],
      },
    ],
  };

  it('come back from the .ork as they were', () => {
    const xml = exportOrk({ name: 'Plots', tree: withSavedPlots(tree, [drag, other]) });
    expect(savedPlotsOf(importOrk(xml).tree)).toEqual([drag, other]);
    expect(exportOrk({ name: 'Plots', tree })).not.toContain('flightplots');
  });

  it('skip what a file gets wrong, and keep the rest', () => {
    const plots = `<flightplots>
      <flightplot><domain>time</domain><series>altitude</series></flightplot>
      <flightplot><name>Ok</name><domain>time</domain>
        <series axis="up" linestyle="wavy" red="1">altitude</series>
        <events marker="icon"><event>apogee</event><event>party</event></events></flightplot>
    </flightplots>`;
    const xml = exportOrk({ name: 'Plots', tree }).replace('</openrocket>', `${plots}</openrocket>`);
    expect(savedPlotsOf(importOrk(xml).tree)).toEqual([
      { name: 'Ok', x: 'time', rows: [{ key: 'altitude', axis: 'auto' }], events: ['APOGEE'], icons: true },
    ]);
  });

  it('do not make a flight outdated', () => {
    expect(flightKey(withSavedPlots(tree, [drag]))).toBe(flightKey(tree));
  });

  it('replace one of the same name, whatever its case', () => {
    expect(withPlot([drag, other], { ...other, name: 'OTHER' }).map((p) => p.name)).toEqual([drag.name, 'OTHER']);
  });
});

describe('plots saved in the browser', () => {
  beforeEach(() => localStorage.clear());

  it('are saved, renamed and removed, and every chart hears of it', async () => {
    const store = new SavedPlotStore(new LocalStorageKeyValueStore());
    let heard = 0;
    store.subscribe(() => heard++);
    await store.save([drag]);
    await store.rename(drag.name, { ...drag, name: 'DRAG <check>' });
    expect(store.snapshot().map((p) => p.name)).toEqual(['DRAG <check>']);
    await store.rename('DRAG <check>', other);
    expect(await store.list()).toEqual([other]);
    await store.remove('other');
    expect(store.snapshot()).toEqual([]);
    expect(heard).toBeGreaterThanOrEqual(4);
  });
});
