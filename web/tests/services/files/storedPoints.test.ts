// @vitest-environment jsdom
// A design whose stored flight points make it too large to read whole opens without them, as mmrocket-sim's does.
import { describe, it, expect, vi } from 'vitest';

vi.mock('../../../src/services/files/ork/importLimits', async (orig) => ({
  ...(await orig<typeof import('../../../src/services/files/ork/importLimits')>()),
  MAX_ARCHIVE_ENTRY_BYTES: 1024 * 1024,
  MAX_ARCHIVE_TOTAL_BYTES: 2 * 1024 * 1024,
  MAX_STRIPPED_ORK_BYTES: 4 * 1024 * 1024,
}));

import { gzipSync, strToU8, zipSync } from 'fflate';
import { parseOrkXml, unpackOrk } from '../../../src/services/files/ork/importUnpack';

const POINT = '<datapoint>0.01,12.345678,98.7654321,0.5,1.25,3.5,7.75</datapoint>';

/** A design with one stored flight of `points` points; `inside` goes in the branch before them. */
function design(points: number, inside = ''): string {
  return (
    '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<openrocket version="1.11" creator="OpenRocket 24.12"><rocket><name>Big</name></rocket>' +
    '<simulations><simulation status="uptodate"><name>Sim 1</name>' +
    '<flightdata maxaltitude="123.4" maxvelocity="56.7">' +
    `<databranch name="Sustainer" types="Time,Altitude">${inside}${POINT.repeat(points)}</databranch>` +
    '</flightdata></simulation></simulations></openrocket>'
  );
}

const buffer = (bytes: Uint8Array): ArrayBuffer =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
const zipped = (xml: string, extra: Record<string, Uint8Array> = {}): ArrayBuffer =>
  buffer(zipSync({ 'rocket.ork': strToU8(xml), ...extra }));
const gzipped = (xml: string): ArrayBuffer => buffer(gzipSync(strToU8(xml)));

function refusal(data: ArrayBuffer): string | undefined {
  try {
    unpackOrk(data);
  } catch (e) {
    return (e as { key?: string }).key ?? String(e);
  }
  return undefined;
}

// About 1.3 MiB of points, over the 1 MiB cap.
const LARGE = 20_000;

describe('a design too large to read whole', () => {
  it('opens without the text of its stored flight points, zipped or gzipped', () => {
    const xml = design(LARGE);
    expect(xml.length).toBeGreaterThan(1024 * 1024);
    for (const data of [zipped(xml), gzipped(xml)]) {
      const read = unpackOrk(data).xml;
      expect(read).toBe(design(0).replace('</databranch>', '<datapoint></datapoint>'.repeat(LARGE) + '</databranch>'));
      const doc = parseOrkXml(read);
      expect(doc.querySelector('openrocket > rocket > name')?.textContent).toBe('Big');
      expect(doc.querySelector('flightdata')?.getAttribute('maxaltitude')).toBe('123.4');
    }
  });

  it('keeps every other member of the archive', () => {
    const curve = strToU8('<engine-database></engine-database>');
    const read = unpackOrk(zipped(design(LARGE), { 'thrustcurves/a.rse': curve }));
    expect(read.motorFiles).toEqual(['<engine-database></engine-database>']);
  });

  it('reads a design under the cap byte for byte, points and all', () => {
    const xml = design(100);
    expect(unpackOrk(zipped(xml)).xml).toBe(xml);
    expect(unpackOrk(gzipped(xml)).xml).toBe(xml);
  });

  it('leaves out points in CDATA, and nothing that only looks like a point', () => {
    const decoy = '<!-- <datapoint>9</datapoint> --><?pi <datapoint> ?>';
    const xml = design(LARGE, '<datapoint><![CDATA[1,2]]></datapoint>').replace(
      '<name>Big</name>',
      `<name>Big</name><comment a="x>y">${decoy}</comment>`,
    );
    const read = unpackOrk(zipped(xml)).xml;
    expect(read).toContain(`<comment a="x>y">${decoy}</comment>`);
    expect(read).not.toContain('CDATA');
    expect(read).not.toContain('12.345678');
  });

  it('still refuses one that is too large without its points', () => {
    const xml = design(LARGE).replace('<name>Big</name>', `<name>${'x'.repeat(1100 * 1024)}</name>`);
    expect(refusal(zipped(xml))).toBe('errors.file.archiveTooLarge');
    expect(refusal(gzipped(xml))).toBe('errors.file.archiveTooLarge');
  });

  it('refuses one with nothing to leave out, and one past the stripped cap', () => {
    const noPoints = design(0).replace('<name>Big</name>', `<name>${'x'.repeat(1100 * 1024)}</name>`);
    expect(refusal(zipped(noPoints))).toBe('errors.file.archiveTooLarge');
    expect(refusal(zipped(design(70_000)))).toBe('errors.file.archiveTooLarge');
  });

  it('refuses XML it cannot follow: a DOCTYPE, an unbalanced tag, a document cut short', () => {
    const big = design(LARGE);
    expect(refusal(zipped(big.replace('<openrocket ', '<!DOCTYPE x><openrocket ')))).toBe(
      'errors.file.archiveTooLarge',
    );
    expect(refusal(zipped(big.replace('</flightdata>', '</flightdataX>')))).toBe('errors.file.archiveTooLarge');
    expect(refusal(zipped(big.slice(0, -20)))).toBe('errors.file.archiveTooLarge');
  });
});
