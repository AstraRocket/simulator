import { useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { usePopoverDismiss } from '../common/useMenuPopover';
import type { TreeCommand, TreeCommands } from './useTreeEdit';
import type { MenuAt } from './useTreeContextMenu';

const ITEMS = '[role="menuitem"]:not(:disabled)';

export function TreeContextMenu({
  at,
  commands,
  label,
  onClose,
  returnRef,
}: {
  at: MenuAt;
  commands: TreeCommands;
  /** The part's name, so the menu says what it acts on. */
  label: string;
  onClose: () => void;
  returnRef: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: at.x, top: at.y });
  usePopoverDismiss(true, onClose, menuRef, returnRef);

  // Kept on screen: a click near the right or bottom edge would open it half outside.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const { width, height } = menu.getBoundingClientRect();
    setPos({
      left: Math.max(4, Math.min(at.x, window.innerWidth - width - 4)),
      top: Math.max(4, at.y + height > window.innerHeight - 4 ? at.y - height : at.y),
    });
    menu.querySelector<HTMLElement>(ITEMS)?.focus();
  }, [at]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') return onClose();
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>(ITEMS) ?? []);
    if (!items.length) return;
    const i = items.indexOf(document.activeElement as HTMLElement);
    const n = items.length;
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'ArrowDown' ? (i + 1) % n : (i - 1 + n) % n;
    items[to]?.focus();
  };

  const entries: [string, TreeCommand][] = [
    [t('tree.cut'), commands.cut],
    [t('tree.copy'), commands.copy],
    [t('tree.paste'), commands.paste],
    [t('tree.duplicate'), commands.duplicate],
    [t('common.delete'), commands.remove],
  ];

  return (
    <div // eslint-disable-line jsx-a11y-x/interactive-supports-focus -- roving tabindex: focus moves to the items, as in the ARIA menu pattern, so the container is not
      ref={menuRef}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      style={pos}
      className="fixed z-50 w-48 overflow-hidden rounded-lg bg-raised py-1 shadow-xl ring-1 ring-line/10"
    >
      {entries.map(([name, command], i) => (
        <button
          key={name}
          role="menuitem"
          tabIndex={-1}
          disabled={!command.enabled}
          title={command.enabled ? undefined : command.title}
          onClick={() => {
            onClose();
            returnRef.current?.focus();
            command.run();
          }}
          className={`flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-xs font-medium hover:bg-elevated focus:bg-elevated focus:outline-none disabled:cursor-not-allowed disabled:text-ink-dim disabled:hover:bg-transparent ${
            i === entries.length - 1 ? 'mt-1 border-t border-line/10 pt-2 text-danger-400' : 'text-ink'
          }`}
        >
          <span>{name}</span>
          {command.shortcut && <span className="text-[11px] text-ink-faint">{command.shortcut}</span>}
        </button>
      ))}
    </div>
  );
}
