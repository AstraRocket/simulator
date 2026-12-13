import { describe, it, expect, vi } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { localSource, recordedSource } from '../../scripts/lib/exampleSource.mjs';

const pinned = { slug: 'openrocket/openrocket', ref: 'a'.repeat(40) };

describe('the examples source', () => {
  it('takes --src first, then OPENROCKET_SRC, and treats an empty value as none', () => {
    expect(localSource('/a', { OPENROCKET_SRC: '/b' })).toBe('/a');
    expect(localSource(undefined, { OPENROCKET_SRC: '/b' })).toBe('/b');
    expect(localSource(undefined, {})).toBeUndefined();
    expect(localSource(undefined, { OPENROCKET_SRC: '' })).toBeUndefined();
  });

  // A checkout holds whatever commit it was left on, so naming the pinned one would vouch for files it never checked.
  it('records a checkout named only in OPENROCKET_SRC as local, not the pinned commit', () => {
    const pin = vi.fn(() => pinned);
    const src = localSource(undefined, { OPENROCKET_SRC: '/home/me/openrocket' });
    expect(recordedSource(src, pin)).toEqual({ slug: 'local', ref: '/home/me/openrocket' });
    expect(pin).not.toHaveBeenCalled();
  });

  it('records the pinned commit when no checkout is named', () => {
    expect(recordedSource(localSource(undefined, {}), () => pinned)).toEqual(pinned);
  });
});
