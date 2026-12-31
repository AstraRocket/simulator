import type { ReactElement } from 'react';
import type { ComponentNode } from '../../../engine/types';
import { MassFigure } from '../../common/MassFigure';
import { figureInk } from './schematicPainter';

/** A mass component's figure, drawn `half` px each way from its middle. */
export function massGlyph(node: ComponentNode, key: string | number, x: number, y: number, half: number): ReactElement {
  const kind = node.massComponentType;
  const ink = figureInk(node);
  return (
    <g
      key={key}
      data-mass-glyph={typeof kind === 'string' ? kind : 'masscomponent'}
      transform={`translate(${x} ${y}) scale(${half})`}
      stroke={ink}
      strokeWidth={1.2 / half}
      fill="none"
      style={{ pointerEvents: 'none' }}
    >
      <MassFigure node={node} ink={ink} />
    </g>
  );
}
