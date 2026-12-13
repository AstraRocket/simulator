/** The letter a Ctrl shortcut names; a non-Latin layout sends its own letter, so fall back to the key position. */
export function shortcutLetter(e: { key: string; code: string }): string | undefined {
  return /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key([A-Z])$/.exec(e.code)?.[1]?.toLowerCase();
}
