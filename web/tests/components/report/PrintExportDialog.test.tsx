// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { PrintExportDialog } from '../../../src/components/report/PrintExportDialog';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import type { ComponentNode } from '../../../src/engine/openRocketEngine';
import type { PrintExportOptions } from '../../../src/services/exports/rocketPrintExport';

const exportPrint = vi.fn<(opts: PrintExportOptions) => Promise<void>>();

const setParts = (children: ComponentNode[]) =>
  useWorkspaceStore.setState((s) => ({
    tree: { ...s.tree, components: [{ type: 'stage', id: 'stage', children }] },
  }));

beforeEach(() => {
  useWorkspaceStore.getState().resetWorkspace();
  exportPrint.mockReset().mockResolvedValue(undefined);
  useWorkspaceStore.setState({ exportPrint } as never);
  setParts([
    { type: 'nosecone', id: 'nose', name: 'Ogive' },
    {
      type: 'bodytube',
      id: 'body',
      name: '',
      children: [
        { type: 'centeringring', id: 'ring', name: 'Ring' },
        { type: 'parachute', id: 'chute', name: 'Chute' },
      ],
    },
  ]);
});

const open = () => {
  const onClose = vi.fn();
  renderWithProviders(<PrintExportDialog onClose={onClose} />);
  return onClose;
};

describe('PrintExportDialog', () => {
  it('lists only the printable parts, all ticked, nested under their parents', () => {
    open();
    expect(screen.queryByText('Chute')).toBeNull();
    const ring = screen.getByLabelText('Ring') as HTMLInputElement;
    expect(ring.checked).toBe(true);
    expect((ring.closest('li') as HTMLElement).style.paddingLeft).toBe('14px');
    // An unnamed part goes by its type.
    expect((screen.getByLabelText('Body tube') as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText('3 parts selected')).toBeTruthy();
  });

  it('exports the ticked parts with the chosen options, then closes', () => {
    const onClose = open();
    fireEvent.click(screen.getByLabelText('Ring'));
    expect(screen.getByText('2 parts selected')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('One file per part (a .zip)'));
    fireEvent.click(screen.getByLabelText('Place each part on the build plate'));
    fireEvent.click(screen.getByRole('button', { name: 'Save 3MF' }));

    expect(exportPrint).toHaveBeenCalledTimes(1);
    const opts = exportPrint.mock.calls[0]![0];
    expect([...opts.include!]).toEqual(['nose', 'body']);
    expect(opts.separateFiles).toBe(true);
    expect(opts.placeOnPlate).toBe(false);
    expect(opts.labels).toEqual({ nose: 'Ogive', body: 'Body tube' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('puts a cleared part back in when ticked again', () => {
    open();
    fireEvent.click(screen.getByLabelText('Ring'));
    fireEvent.click(screen.getByLabelText('Ring'));
    fireEvent.click(screen.getByRole('button', { name: 'Save 3MF' }));
    expect([...exportPrint.mock.calls[0]![0].include!]).toEqual(['nose', 'body', 'ring']);
  });

  it('cannot save with every part cleared', () => {
    open();
    for (const name of ['Ogive', 'Body tube', 'Ring']) fireEvent.click(screen.getByLabelText(name));
    expect(screen.getByText('0 parts selected')).toBeTruthy();
    const save = screen.getByRole('button', { name: 'Save 3MF' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(save);
    expect(exportPrint).not.toHaveBeenCalled();
  });

  it('says so, with no options or save, when nothing in the design prints', () => {
    setParts([{ type: 'parachute', id: 'chute', name: 'Chute' }]);
    open();
    expect(screen.getByText('Nothing in this design has a printable solid.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save 3MF' })).toBeNull();
    expect(screen.queryByLabelText('One file per part (a .zip)')).toBeNull();
  });
});
