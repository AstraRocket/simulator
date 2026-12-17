import type { ReactNode } from 'react';
import { mapButtonClass } from '../../common/map/mapButton';

/** On a small screen, shows and hides what would otherwise cover the view. */
export function FoldButton({
  open,
  onToggle,
  label,
  children,
  className = '',
}: {
  open: boolean;
  onToggle: (open: boolean) => void;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onToggle(!open)}
      aria-expanded={open}
      aria-label={label}
      title={label}
      className={`${mapButtonClass(open)} shrink-0 rounded-md ring-1 ring-shade/40 ${className}`}
    >
      {children}
    </button>
  );
}
