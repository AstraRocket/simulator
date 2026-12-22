import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclosure } from './Disclosure';

const BUTTON = 'shrink-0 self-start rounded px-1.5 py-0.5 text-[10px] font-medium underline underline-offset-2';

/** Folds a warning the reader has read; it comes back by itself when it gets worse. */
export function AckButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" onClick={onClick} className={`${BUTTON} hover:no-underline`}>
      {t('warnAck.acknowledge')}
    </button>
  );
}

/** The acknowledged warnings of one list, on one counted line that opens to show them. Nothing is hidden uncounted. */
export function AcknowledgedFold({
  items,
  onRestore,
  className = '',
}: {
  items: readonly { id: string; text: string }[];
  onRestore: (id: string) => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return (
    <li className={`text-xs ${className}`}>
      <Disclosure
        as={null}
        open={open}
        onToggle={() => setOpen((v) => !v)}
        label={t('warnAck.count', { count: items.length })}
        after={<span className="underline underline-offset-2">{t(open ? 'warnAck.hide' : 'warnAck.show')}</span>}
        className="flex min-w-0 items-center gap-1.5 rounded text-left"
        labelClassName=""
        glyphClassName="leading-none"
      />
      {open && (
        <ul className="mt-1 space-y-1">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-2">
              <span aria-hidden>✓</span>
              <span className="min-w-0 flex-1">{item.text}</span>
              <button type="button" onClick={() => onRestore(item.id)} className={BUTTON}>
                {t('warnAck.unacknowledge')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
