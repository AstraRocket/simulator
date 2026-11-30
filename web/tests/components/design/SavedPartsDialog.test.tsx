// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { SavedPartEntry } from '../../../src/services/parts/customParts';
import type { Component } from '../../../src/services/parts/componentDb';
import type { CustomPart } from '../../../src/services/parts/presetStore';

const saved = vi.hoisted(() => ({
  entries: null as SavedPartEntry[] | null,
  error: null as string | null,
}));
vi.mock('../../../src/components/design/useSavedParts', () => ({
  useSavedParts: () => ({ entries: saved.entries, error: saved.error }),
}));

const deleteCustomPart = vi.hoisted(() => vi.fn<(id: string) => Promise<void>>());
vi.mock('../../../src/services/parts/customParts', async (orig) => ({
  ...(await orig<typeof import('../../../src/services/parts/customParts')>()),
  deleteCustomPart,
}));

// The editor has its own tests; here it only reports back through the dialog's callbacks.
vi.mock('../../../src/components/design/SavedPartEditor', () => ({
  SavedPartEditor: (p: {
    part: CustomPart;
    onDirtyChange: (d: boolean) => void;
    onDelete: () => void;
    onBack: () => void;
  }) => (
    <div>
      <p>Editing {p.part.partNo}</p>
      <button onClick={() => p.onDirtyChange(true)}>Make dirty</button>
      <button onClick={p.onDelete}>Delete part</button>
      <button onClick={p.onBack}>Back</button>
    </div>
  ),
}));

const { SavedPartsDialog } = await import('../../../src/components/design/SavedPartsDialog');
const { renderWithProviders } = await import('../../testing/renderWithProviders');
const { useConfirmStore } = await import('../../../src/state/confirmStore');

const base = { mfr: 'Acme', desc: '', materialDensity: 1000 };
const entry = (id: string, type: string, partNo: string, row: Partial<Component> | null): SavedPartEntry => ({
  part: { id, type, mfr: 'Acme', partNo, desc: '', node: {} },
  row: row === null ? null : ({ ...base, type, partNo, ...row } as Component),
});

const ENTRIES: SavedPartEntry[] = [
  entry('chute', 'parachute', 'CH-1', { diameter: 0.5, cd: null }),
  entry('nose', 'nosecone', 'NC-1', { shape: 'ogive', outerDiameter: 0.05, length: 0.2 }),
  entry('bulk', 'bulkhead', 'BH-1', { outerDiameter: 0.05, length: 0.01 }),
  entry('trans', 'transition', 'TR-1', {
    shape: 'conical',
    foreOuterDiameter: 0.04,
    aftOuterDiameter: 0.05,
    length: 0.06,
  }),
  entry('streamer', 'streamer', 'ST-1', { stripLength: 1, stripWidth: 0.05 }),
  entry('rb1', 'railbutton', 'RB-1', { outerDiameter: 0.01, innerDiameter: null, height: 0.008 }),
  entry('rb2', 'railbutton', 'RB-2', { outerDiameter: 0.01, innerDiameter: 0.006, height: 0.008 }),
  entry('tube1', 'bodytube', 'BT-1', { outerDiameter: 0.05, innerDiameter: null, length: 0.3 }),
  entry('tube2', 'bodytube', 'BT-2', { outerDiameter: 0.05, innerDiameter: 0.048, length: 0.3 }),
  entry('broken', 'bodytube', 'BT-0', null),
];

beforeEach(() => {
  saved.entries = ENTRIES;
  saved.error = null;
  deleteCustomPart.mockReset().mockResolvedValue(undefined);
  act(() => useConfirmStore.getState().settle(false));
});

const open = () => {
  const onClose = vi.fn();
  renderWithProviders(<SavedPartsDialog onClose={onClose} />);
  return onClose;
};

const dialog = () => screen.getByRole('dialog', { name: 'Custom Parts' });
const row = (partNo: string) => within(dialog()).getByRole('button', { name: new RegExp(partNo) });
const settleConfirm = async (ok: boolean) => {
  await waitFor(() => expect(useConfirmStore.getState().request).not.toBeNull());
  act(() => useConfirmStore.getState().settle(ok));
};

describe('SavedPartsDialog', () => {
  it('shows loading until the list is read', () => {
    saved.entries = null;
    open();
    expect(within(dialog()).getByText('Loading…')).toBeTruthy();
  });

  it('says how to save a part when there are none', () => {
    saved.entries = [];
    open();
    expect(within(dialog()).getByText(/No saved parts yet/)).toBeTruthy();
  });

  it('shows the storage error rather than the empty note when the list cannot be read', () => {
    saved.entries = [];
    saved.error = 'IndexedDB is unavailable';
    open();
    expect(within(dialog()).queryByText(/No saved parts yet/)).toBeNull();
    expect(within(dialog()).getByText('IndexedDB is unavailable')).toBeTruthy();
  });

  it('groups the parts by type, each summed up by its own dimensions', () => {
    open();
    const sections = within(dialog()).getAllByRole('heading', { level: 3 });
    expect(sections.map((h) => h.textContent)).toEqual([
      'Nose cone',
      'Body tube',
      'Transition',
      'Bulkhead',
      'Parachute',
      'Streamer',
      'Rail button',
    ]);
    expect(row('NC-1').textContent).toMatch(/Ogive · ⌀/);
    expect(row('TR-1').textContent).toMatch(/Conical · ⌀ \S+ \/ \S+ · /);
    expect(row('CH-1').textContent).toMatch(/Drag coeff 0\.8/);
    expect(row('BH-1').textContent).toMatch(/Acme · ⌀ \S+ · \S+/);
    expect(row('ST-1').textContent).toMatch(/ × /);
    expect(row('RB-1').textContent).not.toContain('/');
    expect(row('RB-2').textContent).toContain(' / ');
    expect(row('BT-1').textContent).not.toContain('/');
    expect(row('BT-2').textContent).toContain(' / ');
    expect(row('BT-0').textContent).toContain('Missing dimensions');
  });

  it('opens the selected part in the editor, and goes back to the hint', async () => {
    open();
    expect(within(dialog()).getByText('Select a part on the left to edit it.')).toBeTruthy();
    fireEvent.click(row('NC-1'));
    await waitFor(() => expect(within(dialog()).getByText('Editing NC-1')).toBeTruthy());
    expect(row('NC-1').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(within(dialog()).queryByText('Editing NC-1')).toBeNull());
  });

  it('warns that a part missing its dimensions cannot be listed in the picker', async () => {
    open();
    fireEvent.click(row('BT-0'));
    await waitFor(() => expect(within(dialog()).getByText(/missing dimensions, so the picker/)).toBeTruthy());
  });

  it('deletes the selected part once confirmed', async () => {
    open();
    fireEvent.click(row('BT-1'));
    fireEvent.click(await within(dialog()).findByRole('button', { name: 'Delete part' }));
    await waitFor(() => expect(useConfirmStore.getState().request?.message).toMatch(/Delete the saved part BT-1\?/));
    act(() => useConfirmStore.getState().settle(true));
    await waitFor(() => expect(deleteCustomPart).toHaveBeenCalledWith('tube1'));
    await waitFor(() => expect(within(dialog()).queryByText('Editing BT-1')).toBeNull());
  });

  it('keeps the part when the delete is declined', async () => {
    open();
    fireEvent.click(row('BT-1'));
    fireEvent.click(await within(dialog()).findByRole('button', { name: 'Delete part' }));
    await settleConfirm(false);
    expect(deleteCustomPart).not.toHaveBeenCalled();
    expect(within(dialog()).getByText('Editing BT-1')).toBeTruthy();
  });

  it('shows a failed delete in the status line', async () => {
    deleteCustomPart.mockRejectedValue(new Error('quota exceeded'));
    open();
    fireEvent.click(row('BT-1'));
    fireEvent.click(await within(dialog()).findByRole('button', { name: 'Delete part' }));
    await settleConfirm(true);
    await waitFor(() => expect(within(dialog()).getByText(/quota exceeded/)).toBeTruthy());
  });

  it('asks before leaving unsaved edits for another part, and stays when declined', async () => {
    open();
    fireEvent.click(row('NC-1'));
    fireEvent.click(await within(dialog()).findByRole('button', { name: 'Make dirty' }));
    fireEvent.click(row('BT-1'));
    await waitFor(() => expect(useConfirmStore.getState().request?.message).toBe('Discard the changes to this part?'));
    act(() => useConfirmStore.getState().settle(false));
    await waitFor(() => expect(useConfirmStore.getState().request).toBeNull());
    expect(within(dialog()).getByText('Editing NC-1')).toBeTruthy();

    fireEvent.click(row('BT-1'));
    await settleConfirm(true);
    await waitFor(() => expect(within(dialog()).getByText('Editing BT-1')).toBeTruthy());
  });

  it('closes at once with nothing unsaved, and asks first with edits open', async () => {
    const onClose = open();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

    fireEvent.click(row('NC-1'));
    fireEvent.click(await within(dialog()).findByRole('button', { name: 'Make dirty' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    await settleConfirm(true);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
  });
});
