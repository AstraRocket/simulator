// Decided once, so the copy and the record agree: files from a local checkout came from whatever commit it holds.

/** The OpenRocket checkout to copy the examples from: `--src`, else OPENROCKET_SRC; empty means none. */
export const localSource = (src, env = process.env) => src || env.OPENROCKET_SRC || undefined;

/** What examples.generated.json names: `local` and the path for a checkout, else the pinned upstream commit. */
export const recordedSource = (src, pinned) => (src ? { slug: 'local', ref: src } : pinned());
