import type { ReactElement } from 'react';
import type { ComponentNode } from '../../../engine/types';
import { figureInk } from './schematicPainter';

/** SVG path data in a box from -1 to 1 both ways, y down: `body` is tinted, `lines` are strokes alone. */
interface MassFigure {
  body: string;
  lines?: string;
}

const CANISTER: MassFigure = {
  body: 'M -0.7 -0.35 H 0.7 V 0.7 H -0.7 Z',
  lines: 'M -0.35 -0.35 A 0.4 0.5 0 0 1 0.35 -0.35',
};

/** By `massComponentType`, each after its symbol in the component tree. Shear pins are drawn as pins instead. */
const FIGURES: Record<string, MassFigure> = {
  // A dial.
  altimeter: {
    body: 'M -0.85 0 A 0.85 0.85 0 1 1 0.85 0 A 0.85 0.85 0 1 1 -0.85 0 Z',
    lines: 'M 0 0 L -0.4 -0.4 M 0 -0.85 V -0.6 M 0.85 0 H 0.6 M 0 0.85 V 0.6 M -0.85 0 H -0.6',
  },
  // A cell on its side, with its terminal and signs.
  battery: {
    body: 'M -0.9 -0.5 H 0.7 V -0.2 H 0.9 V 0.2 H 0.7 V 0.5 H -0.9 Z',
    lines: 'M -0.65 0 H -0.25 M 0.05 0 H 0.45 M 0.25 -0.2 V 0.2',
  },
  // A burst.
  deploymentcharge: {
    body: 'M 0 -0.95 L 0.17 -0.42 L 0.67 -0.67 L 0.42 -0.17 L 0.95 0 L 0.42 0.17 L 0.67 0.67 L 0.17 0.42 L 0 0.95 L -0.17 0.42 L -0.67 0.67 L -0.42 0.17 L -0.95 0 L -0.42 -0.17 L -0.67 -0.67 L -0.17 -0.42 Z',
  },
  // A chip and its legs.
  flightcomputer: {
    body: 'M -0.55 -0.55 H 0.55 V 0.55 H -0.55 Z',
    lines:
      'M -0.3 -0.55 V -0.9 M 0.3 -0.55 V -0.9 M -0.3 0.55 V 0.9 M 0.3 0.55 V 0.9 M -0.55 -0.3 H -0.9 M -0.55 0.3 H -0.9 M 0.55 -0.3 H 0.9 M 0.55 0.3 H 0.9',
  },
  // A crate.
  payload: {
    body: 'M -0.75 -0.75 H 0.75 V 0.75 H -0.75 Z',
    lines: 'M -0.75 -0.75 L 0.75 0.75 M 0.75 -0.75 L -0.75 0.75',
  },
  // Two chain links.
  recoveryhardware: {
    body: 'M -0.6 -0.35 H -0.1 A 0.35 0.35 0 0 1 -0.1 0.35 H -0.6 A 0.35 0.35 0 0 1 -0.6 -0.35 Z M 0.1 -0.35 H 0.6 A 0.35 0.35 0 0 1 0.6 0.35 H 0.1 A 0.35 0.35 0 0 1 0.1 -0.35 Z',
  },
  // A map pin.
  tracker: {
    body: 'M 0 0.95 C -0.15 0.5 -0.6 0.15 -0.6 -0.35 A 0.6 0.6 0 1 1 0.6 -0.35 C 0.6 0.15 0.15 0.5 0 0.95 Z',
    lines: 'M -0.22 -0.35 A 0.22 0.22 0 1 1 0.22 -0.35 A 0.22 0.22 0 1 1 -0.22 -0.35 Z',
  },
};

/** What a mass component is, drawn `half` px each way from its middle; a type with no figure is a canister. */
export function massGlyph(node: ComponentNode, key: string | number, x: number, y: number, half: number): ReactElement {
  const kind = node.massComponentType;
  const { body, lines } = (typeof kind === 'string' ? FIGURES[kind] : undefined) ?? CANISTER;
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
      <path d={body} fill={ink} fillOpacity="0.35" />
      {lines && <path d={lines} />}
    </g>
  );
}
