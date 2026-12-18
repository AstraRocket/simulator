// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { ReportBugDialog } from '../../../src/components/layout/ReportBugDialog';
import { DISCORD_BUG_REPORT_URL, DISCORD_INVITE_URL } from '../../../src/services/app/discord';
import { useWorkspaceStore } from '../../../src/state/store';
import type { StaticInfo } from '../../../src/engine/types';

const saved = vi.hoisted(() => [] as { text: string; filename: string }[]);
vi.mock('../../../src/services/files/saveFile', async (actual) => ({
  ...(await actual<typeof import('../../../src/services/files/saveFile')>()),
  saveText: (text: string, filename: string) => {
    saved.push({ text, filename });
    return Promise.resolve(true);
  },
}));

beforeEach(() => {
  saved.length = 0;
  vi.restoreAllMocks();
  useWorkspaceStore.setState({ info: null, saveOrk: saveOrk.mockClear().mockResolvedValue(undefined) });
});

const saveOrk = vi.fn<() => Promise<void>>();

const review = async (button: string) => {
  fireEvent.click(screen.getByRole('button', { name: button }));
  return screen.findByRole('dialog', { name: 'Check Your Bug Report' });
};

describe('ReportBugDialog', () => {
  it('links the Discord invite', () => {
    renderWithProviders(<ReportBugDialog onClose={() => {}} />);
    expect(screen.getByRole('link', { name: 'Join Our Discord' }).getAttribute('href')).toBe(DISCORD_INVITE_URL);
  });

  it('shows the whole file before saving it, and saves only on confirm', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderWithProviders(<ReportBugDialog onClose={() => {}} />);
    const dialog = await review('Save Bug Report File');
    expect(dialog.textContent).toContain('"format": 1');
    expect(saved).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Save File' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]!.filename).toMatch(/^astrarocket-bug-.*\.json$/);
    expect(open).not.toHaveBeenCalled();
  });

  it('opens the bug report channel when reporting on Discord', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderWithProviders(<ReportBugDialog onClose={() => {}} />);
    await review('Report on Discord');
    fireEvent.click(screen.getByRole('button', { name: 'Open Discord and Save' }));
    expect(open).toHaveBeenCalledWith(DISCORD_BUG_REPORT_URL, '_blank', 'noopener,noreferrer');
    await waitFor(() => expect(saved).toHaveLength(1));
  });

  it('never puts the design in the file', async () => {
    useWorkspaceStore.setState({ info: {} as StaticInfo });
    renderWithProviders(<ReportBugDialog onClose={() => {}} />);
    const dialog = await review('Save Bug Report File');
    expect(dialog.textContent).not.toContain('"design"');
  });

  it('saves the design as its own .ork file unless the box is turned off', async () => {
    useWorkspaceStore.setState({ info: {} as StaticInfo });
    renderWithProviders(<ReportBugDialog onClose={() => {}} />);
    const box = screen.getByRole('checkbox', { name: 'Also save the open design (.ork)' });
    expect((box as HTMLInputElement).checked).toBe(true);
    await review('Save Bug Report File');
    fireEvent.click(screen.getByRole('button', { name: 'Save File' }));
    expect(saveOrk).toHaveBeenCalledOnce();
    fireEvent.click(box);
    await review('Save Bug Report File');
    fireEvent.click(screen.getByRole('button', { name: 'Save File' }));
    expect(saveOrk).toHaveBeenCalledOnce();
    await waitFor(() => expect(saved).toHaveLength(2));
  });

  it('offers the design only when there is one to save', () => {
    renderWithProviders(<ReportBugDialog onClose={() => {}} />);
    const box = screen.getByRole('checkbox', { name: 'Also save the open design (.ork)' });
    expect((box as HTMLInputElement).disabled).toBe(true);
    expect((box as HTMLInputElement).checked).toBe(false);
  });
});
