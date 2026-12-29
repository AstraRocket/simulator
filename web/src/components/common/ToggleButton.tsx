import type { ReactNode } from 'react';

export function ToggleButton({
  active,
  onClick,
  current = false,
  disabled,
  locked = false,
  title,
  label,
  className = 'rounded-lg px-3 py-1 text-xs font-medium',
  children,
}: {
  active: boolean;
  onClick: () => void;
  current?: boolean;
  disabled?: boolean;
  /** Cannot be pressed for now, but looks as it is and stays focusable, so `title` can say why. */
  locked?: boolean;
  title?: string;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={locked ? undefined : onClick}
      aria-disabled={locked || undefined}
      disabled={disabled}
      title={title}
      aria-label={label}
      aria-pressed={current ? undefined : active}
      aria-current={current && active ? 'true' : undefined}
      className={`aria-disabled:cursor-not-allowed disabled:cursor-not-allowed disabled:opacity-40 ${
        active ? 'bg-accent-600 text-on-accent' : 'bg-raised text-ink-soft hover:bg-elevated'
      } ${className}`}
    >
      {children}
    </button>
  );
}
