// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import type { ComponentNode } from '../../../src/engine/openRocketEngine';
import { nsKey } from '../../../src/services/storage/storageKeys';
import { onPartClipboard, readPartClipboard, writePartClipboard } from '../../../src/services/storage/partClipboard';

const KEY = nsKey('clipboard:part');
const part = {
  id: 'b1',
  type: 'bodytube',
  children: [{ id: 'f1', type: 'trapezoidfinset' }],
} as unknown as ComponentNode;

afterEach(() => localStorage.clear());

describe('part clipboard', () => {
  it('reads back what was copied, subtree included', () => {
    writePartClipboard(part);
    expect(readPartClipboard()).toEqual(part);
  });

  it('reads nothing when empty or malformed', () => {
    expect(readPartClipboard()).toBeNull();
    localStorage.setItem(KEY, '{"part":{"type":"bodytube","id":"x","children":[{"id":7}]}}');
    expect(readPartClipboard()).toBeNull();
    localStorage.setItem(KEY, 'not json');
    expect(readPartClipboard()).toBeNull();
  });

  it("hears another tab's copy", () => {
    const heard = vi.fn();
    const stop = onPartClipboard(heard);
    writePartClipboard(part);
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }));
    stop();
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    expect(heard.mock.calls).toEqual([[part]]);
  });
});
