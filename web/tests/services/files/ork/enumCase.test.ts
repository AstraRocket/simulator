// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { ComponentNode, RocketTree } from '../../../../src/engine/types';
import { importOrk } from '../../../../src/services/files/orkFile';
import { walkNodes } from '../../../../src/tree/treeWalk';
import { noteTexts } from '../../../testing/importNotes';

// `DocumentConfig.findEnum` compares the trimmed text with the lower-cased name, underscores removed, exactly.

const ork = (shape: string, finish: string, event: string): string =>
  `<?xml version="1.0"?><openrocket version="1.8"><rocket><name>T</name><subcomponents>` +
  `<stage><name>Sustainer</name><subcomponents>` +
  `<nosecone><name>Nose</name><shape>${shape}</shape><length>0.1</length><aftradius>0.025</aftradius>` +
  `<finish>${finish}</finish></nosecone>` +
  `<bodytube><name>Body</name><length>0.3</length><radius>0.025</radius><subcomponents>` +
  `<parachute><name>Chute</name><diameter>0.3</diameter><deployevent>${event}</deployevent></parachute>` +
  `</subcomponents></bodytube>` +
  `<transition><name>Tail</name><shape>${shape}</shape><length>0.05</length>` +
  `<foreradius>0.025</foreradius><aftradius>0.015</aftradius></transition>` +
  `</subcomponents></stage></subcomponents></rocket></openrocket>`;

const partOf = (tree: RocketTree, type: string): ComponentNode =>
  [...walkNodes(tree.components)].find((n) => n.type === type)!;

describe('an enum value in a .ork', () => {
  it('reads the lower-case name desktop writes', () => {
    const res = importOrk(ork(' ogive ', 'smooth', 'apogee'));
    expect(partOf(res.tree, 'transition')['shape']).toBe('ogive');
    expect(partOf(res.tree, 'nosecone')['finish']).toBe('smooth');
    expect(partOf(res.tree, 'parachute')['deployEvent']).toBe('apogee');
    expect(noteTexts(res.notes).filter((n) => n.includes('does not have'))).toEqual([]);
  });

  it('in another letter case keeps the default and is noted, as desktop warns', () => {
    const res = importOrk(ork('Ogive', 'SMOOTH', 'Apogee'));
    expect(partOf(res.tree, 'transition')['shape']).toBe('conical');
    expect(partOf(res.tree, 'nosecone')['finish']).toBeUndefined();
    expect(partOf(res.tree, 'parachute')['deployEvent']).toBeUndefined();
    const notes = noteTexts(res.notes);
    expect(notes).toContain(
      'Tail: the file names a shape "Ogive" this app does not have, so the default shape is used.',
    );
    expect(notes).toContain(
      'Nose: the file names a surface finish "SMOOTH" this app does not have, so regular paint is used.',
    );
    expect(notes).toContain(
      'Chute: the file names a deployment event "Apogee" this app does not have, so the default event is used.',
    );
  });
});

// `RadiusPositionSetter` and `AnglePositionSetter` read `method` with `findEnum` too.
const assemblies = (radius: string, angle: string): string =>
  `<?xml version="1.0"?><openrocket version="1.8"><rocket><name>T</name><subcomponents>` +
  `<stage><name>Sustainer</name><subcomponents>` +
  `<bodytube><name>Body</name><length>0.3</length><radius>0.025</radius><subcomponents>` +
  `<podset><name>Pods</name><instancecount>2</instancecount>` +
  `<radiusoffset method="${radius}">0.04</radiusoffset><angleoffset method="${angle}">0</angleoffset>` +
  `<subcomponents><bodytube><name>P</name><length>0.1</length><radius>0.01</radius></bodytube></subcomponents>` +
  `</podset>` +
  `<parallelstage><name>Booster</name><instancecount>2</instancecount>` +
  `<radiusoffset method="${radius}">0.05</radiusoffset><angleoffset method="${angle}">0</angleoffset>` +
  `<subcomponents><bodytube><name>BB</name><length>0.2</length><radius>0.01</radius></bodytube></subcomponents>` +
  `</parallelstage></subcomponents></bodytube></subcomponents></stage></subcomponents></rocket></openrocket>`;

describe('a position method attribute in a .ork', () => {
  it('reads the lower-case name desktop writes', () => {
    const res = importOrk(assemblies('free', 'mirrorxy'));
    expect(partOf(res.tree, 'podset')['radiusMethod']).toBe('free');
    expect(partOf(res.tree, 'parallelstage')['radiusMethod']).toBe('free');
    expect(partOf(res.tree, 'parallelstage')['angleMethod']).toBe('mirror_xy');
    expect(noteTexts(res.notes).filter((n) => n.includes('does not have'))).toEqual([]);
  });

  it("in another letter case takes desktop's fallback and is noted", () => {
    const res = importOrk(assemblies('Surface', 'FIXED'));
    expect(partOf(res.tree, 'podset')['radiusMethod']).toBe('surface');
    expect(partOf(res.tree, 'parallelstage')['angleMethod']).toBe('relative');
    const notes = noteTexts(res.notes);
    expect(notes).toContain(
      'Pods: the file names a radius position method "Surface" this app does not have, ' +
        "so the distance is measured from the parent's surface.",
    );
    expect(notes).toContain(
      'Booster: the file names an angle position method "FIXED" this app does not have, ' +
        'so the angle is measured relative to the parent.',
    );
  });

  it('falls back to surface, not relative, for a radius method it does not know', () => {
    expect(partOf(importOrk(assemblies('Free', 'relative')).tree, 'podset')['radiusMethod']).toBe('surface');
    expect(partOf(importOrk(assemblies('sideways', 'relative')).tree, 'podset')['radiusMethod']).toBe('surface');
  });
});
