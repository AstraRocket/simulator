import type { ComponentNode } from '../../engine/types';
import { MassFigure } from '../common/MassFigure';
import { partGlyph } from './partGlyph';

/** The mark before a part's name in a list of parts: a mass component's side view figure, else its type's symbol. */
export function PartSymbol({ node, className = '' }: { node: ComponentNode; className?: string }) {
  const { symbol, color } = partGlyph(node.type);
  return (
    <span className={`w-4 shrink-0 text-center leading-none ${className}`} style={{ color }} aria-hidden>
      {node.type === 'masscomponent' ? (
        <svg viewBox="-1 -1 2 2" className="block h-4 w-4" stroke="currentColor" strokeWidth="0.14" fill="none">
          <MassFigure node={node} ink="currentColor" />
        </svg>
      ) : (
        symbol
      )}
    </span>
  );
}
