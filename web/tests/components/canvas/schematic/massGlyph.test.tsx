import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildSchematicShapes } from '../../../../src/components/canvas/schematic/schematicShapes';
import { SHEAR_PIN_TYPE } from '../../../../src/engine/appMassTypes';
import type { ComponentNode } from '../../../../src/engine/types';
import { MASS_COMPONENT_TYPES } from '../../../../src/services/design/componentFields';
import { ENGLISH_LABELS } from '../../../testing/schematicLabels';

function drawn(massComponentType?: string, length = 0.05): string {
  const mass = { type: 'masscomponent', id: 'm', length, radius: 0.02, mass: 0.05, massComponentType };
  const tube = { type: 'bodytube', id: 'b', length: 0.3, outerRadius: 0.025, thickness: 0.001, children: [mass] };
  const { overlay } = buildSchematicShapes({
    chain: [tube as unknown as ComponentNode],
    ctx: { scale: 1000, cy: 200, x0: 0 },
    scale: 1000,
    w: 800,
    h: 400,
    roll: 0,
    uid: 't',
    setHoverId: () => {},
    ...ENGLISH_LABELS,
  });
  return renderToStaticMarkup(<svg>{overlay}</svg>);
}

const figure = (svg: string): string => {
  const paths = /<g data-mass-glyph[^>]*>(.*?)<\/g>/.exec(svg)?.[1];
  if (!paths) throw new Error(`no mass figure in ${svg}`);
  return paths;
};

describe('a mass component in the side view', () => {
  it('has a figure of its own for each type, shear pins aside', () => {
    const kinds = MASS_COMPONENT_TYPES.filter((kind) => kind !== SHEAR_PIN_TYPE);
    expect(new Set(kinds.map((kind) => figure(drawn(kind)))).size).toBe(kinds.length);
  });

  it('is a canister when its type is absent or unknown', () => {
    const plain = figure(drawn('masscomponent'));
    expect(figure(drawn())).toBe(plain);
    expect(figure(drawn('other'))).toBe(plain);
  });

  it('has no figure when too small to read', () => {
    expect(drawn('battery', 0.005)).not.toContain('data-mass-glyph');
  });
});
