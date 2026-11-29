// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { TreePanel } from '../../../src/components/design/TreePanel';
import { useWorkspaceStore } from '../../../src/state/store';
import { partLabel } from '../../../src/i18n/format';
import i18n from '../../../src/i18n';

const st = () => useWorkspaceStore.getState();
const firstPart = () => st().tree.components[0]!.children![0]!;
const rowOf = (id: string) => document.querySelector<HTMLElement>(`[data-tree-row][data-id="${id}"]`)!;

describe('the tree context menu', () => {
  // jsdom has none, and selecting a row scrolls it into view.
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => {
    vi.useRealTimers();
    st().resetWorkspace();
  });

  it('opens on a right-click, selecting the row, with the edit commands', () => {
    renderWithProviders(<TreePanel />);
    const part = firstPart();
    fireEvent.contextMenu(rowOf(part.id as string), { clientX: 10, clientY: 10 });
    expect(st().selectedId).toBe(part.id);
    const menu = screen.getByRole('menu', { name: partLabel(i18n.t, part) });
    const items = Array.from(menu.querySelectorAll('[role="menuitem"]')).map((b) => b.firstChild!.textContent);
    expect(items).toEqual(['Cut', 'Copy', 'Paste', 'Duplicate', 'Delete']);
  });

  it('copies from the menu and closes it', () => {
    renderWithProviders(<TreePanel />);
    const part = firstPart();
    fireEvent.contextMenu(rowOf(part.id as string), { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByRole('menuitem', { name: /^Copy/ }));
    expect(st().clipboard?.type).toBe(part.type);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('grays out Paste with nothing copied', () => {
    renderWithProviders(<TreePanel />);
    useWorkspaceStore.setState({ clipboard: null });
    fireEvent.contextMenu(rowOf(firstPart().id as string), { clientX: 10, clientY: 10 });
    expect(screen.getByRole('menuitem', { name: /^Paste/ })).toHaveProperty('disabled', true);
  });

  it('opens on a long press of a touch', () => {
    vi.useFakeTimers();
    renderWithProviders(<TreePanel />);
    fireEvent.pointerDown(rowOf(firstPart().id as string), { pointerType: 'touch', clientX: 5, clientY: 5 });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('closes on Escape', () => {
    renderWithProviders(<TreePanel />);
    fireEvent.contextMenu(rowOf(firstPart().id as string), { clientX: 10, clientY: 10 });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('no longer shows the edit buttons above the tree', () => {
    renderWithProviders(<TreePanel />);
    expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull();
  });
});
