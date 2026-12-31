import { describe, expect, it } from 'vitest';
import { partGlyph } from '../../../src/components/design/partGlyph';
import { MASS_COMPONENT_TYPES } from '../../../src/services/design/componentFields';
import type { ComponentNode } from '../../../src/engine/types';

const symbolOf = (node: Partial<ComponentNode>) => partGlyph(node as ComponentNode).symbol;
const PLAIN = symbolOf({ type: 'masscomponent' });

describe('partGlyph', () => {
  it('gives every mass component type its own symbol', () => {
    const symbols = MASS_COMPONENT_TYPES.map((kind) => symbolOf({ type: 'masscomponent', massComponentType: kind }));
    expect(new Set(symbols).size).toBe(MASS_COMPONENT_TYPES.length);
  });

  it('keeps the plain symbol for a plain or unknown type', () => {
    expect(symbolOf({ type: 'masscomponent', massComponentType: 'masscomponent' })).toBe(PLAIN);
    expect(symbolOf({ type: 'masscomponent', massComponentType: 'other' })).toBe(PLAIN);
  });

  it('reads the mass type on a mass component alone', () => {
    expect(symbolOf({ type: 'bodytube', massComponentType: 'battery' })).toBe(symbolOf({ type: 'bodytube' }));
  });
});
