import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PartSymbol } from '../../../src/components/design/PartSymbol';
import { MASS_COMPONENT_TYPES } from '../../../src/services/design/componentFields';
import type { ComponentNode } from '../../../src/engine/types';

const drawn = (node: Partial<ComponentNode>) => renderToStaticMarkup(<PartSymbol node={node as ComponentNode} />);
const mass = (massComponentType?: string) => drawn({ type: 'masscomponent', massComponentType });

describe('PartSymbol', () => {
  it('gives every mass component type its own figure', () => {
    expect(new Set(MASS_COMPONENT_TYPES.map(mass)).size).toBe(MASS_COMPONENT_TYPES.length);
  });

  it('draws the plain figure for an absent or unknown type', () => {
    expect(mass()).toBe(mass('masscomponent'));
    expect(mass('other')).toBe(mass('masscomponent'));
  });

  it('reads the mass type on a mass component alone, and gives another part its symbol', () => {
    expect(drawn({ type: 'bodytube', massComponentType: 'battery' })).toBe(drawn({ type: 'bodytube' }));
    expect(drawn({ type: 'bodytube' })).toContain('▭');
  });
});
