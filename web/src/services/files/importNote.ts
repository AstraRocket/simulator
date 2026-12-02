import { keyedText, type Keyed, type Translate } from '../../i18n/keyedError';
import { fmtList, fmtUpTo } from '../../i18n/format';

/** A plain string comes only from an older saved workspace; never create one. */
export type ImportNote = string | KeyedNote;

export interface KeyedNote {
  key: string;
  values?: NoteValues;
}

export type NoteValue = string | number | Keyed | NoteList;
export type NoteValues = { [name: string]: NoteValue };

export interface NoteList {
  list: (string | Keyed)[];
  quote?: boolean;
  more?: boolean;
}

export function keyedNote(key: string, values?: NoteValues): ImportNote {
  return values ? { key, values } : { key };
}

export function noteList(list: (string | Keyed)[], opts: { quote?: boolean; more?: boolean } = {}): NoteList {
  return { list, ...(opts.quote ? { quote: true } : {}), ...(opts.more ? { more: true } : {}) };
}

export function notePartName(node: { name?: unknown; type: string }): string | Keyed {
  const own = typeof node.name === 'string' ? node.name.trim() : '';
  return own || { key: `part.${node.type}` };
}

const isList = (v: unknown): v is NoteList =>
  !!v && typeof v === 'object' && Array.isArray((v as { list?: unknown }).list);

const isKeyedValue = (v: unknown): v is Keyed =>
  !!v && typeof v === 'object' && typeof (v as { key?: unknown }).key === 'string';

const itemText = (item: unknown, t: Translate): string =>
  typeof item === 'string' ? item : isKeyedValue(item) ? keyedText(item, t) : '';

// Digits enough to keep every one a producer rounded a figure to: only the separators follow the locale.
const NUMBER_DIGITS = 15;

function valueText(v: NoteValue, t: Translate): string {
  if (isList(v)) {
    const items = v.list.map((item) => itemText(item, t)).map((s) => (v.quote ? `"${s}"` : s));
    return `${fmtList(items)}${v.more ? ' …' : ''}`;
  }
  if (isKeyedValue(v)) return keyedText(v, t);
  if (typeof v === 'number') return fmtUpTo(v, NUMBER_DIGITS);
  return typeof v === 'string' ? v : '';
}

/** '' for a note with no text in this build, which a caller drops rather than show its key. */
export function importNoteText(note: ImportNote, t: Translate): string {
  if (typeof note === 'string') return note;
  if (!note || typeof note !== 'object' || typeof note.key !== 'string') return '';
  const flat: Record<string, string> = {};
  for (const [name, v] of Object.entries(note.values ?? {})) flat[name] = valueText(v, t);
  const text = note.values ? t(note.key, flat) : t(note.key);
  // i18next hands back the key it has no text for: a note saved by an older build, whose key has since gone.
  return text === note.key ? '' : text;
}
