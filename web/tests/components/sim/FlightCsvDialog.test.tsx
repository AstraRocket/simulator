// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { FlightCsvDialog } from '../../../src/components/sim/FlightCsvDialog';
import * as saveFile from '../../../src/services/files/saveFile';
import { renderWithProviders, seedSettings } from '../../testing/renderWithProviders';
import type { FlightResult } from '../../../src/engine/types';

const flight = {
  summary: {},
  events: [],
  series: { time: [0, 1], altitude: [0, 10] },
} as unknown as FlightResult;

/** The file's first line, a comment while any comment line is on. */
function exportedHead(): string {
  const spy = vi.spyOn(saveFile, 'download').mockImplementation(() => {});
  fireEvent.click(screen.getByRole('button', { name: 'Export' }));
  return (spy.mock.calls[0]![1] as string).split('\n')[0]!;
}

function exportedRows(): string[] {
  const spy = vi.spyOn(saveFile, 'download').mockImplementation(() => {});
  fireEvent.click(screen.getByRole('button', { name: 'Export' }));
  const csv = spy.mock.calls[0]![1] as string;
  return csv.split('\n').filter((l) => l && !l.startsWith('#'));
}

// A JSX attribute string does not process escapes: `value="\t"` is a backslash and a `t`.
describe('FlightCsvDialog separator', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const settings = (separator: string) =>
    seedSettings({
      flightCsv: {
        columns: ['time', 'altitude'],
        separator,
        simDescription: false,
        fieldDescriptions: false,
        flightEvents: false,
      },
    });

  it('separates values with a tab character when Tab is chosen', () => {
    settings(',');
    renderWithProviders(<FlightCsvDialog result={flight} simName="Sim" onClose={() => {}} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Field separator' }), { target: { value: '\t' } });
    const rows = exportedRows();
    expect(rows.length).toBeGreaterThan(1);
    for (const row of rows) {
      expect(row.split('\t')).toHaveLength(2);
      expect(row).not.toContain('\\t');
    }
  });

  it('reads a stored backslash-t as the tab character', () => {
    settings('\\t');
    renderWithProviders(<FlightCsvDialog result={flight} simName="Sim" onClose={() => {}} />);
    expect((screen.getByRole('combobox', { name: 'Field separator' }) as HTMLSelectElement).value).toBe('\t');
    for (const row of exportedRows()) expect(row.split('\t')).toHaveLength(2);
  });
});

describe('FlightCsvDialog comment character', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const box = () => screen.getByRole('textbox', { name: 'Comment character' }) as HTMLInputElement;

  it('takes a replacement typed into an emptied box as it is', () => {
    renderWithProviders(<FlightCsvDialog result={flight} simName="Sim" onClose={() => {}} />);
    fireEvent.focus(box());
    fireEvent.change(box(), { target: { value: '' } });
    expect(box().value).toBe('');
    fireEvent.change(box(), { target: { value: '%' } });
    fireEvent.blur(box());
    expect(box().value).toBe('%');
  });

  const note = "Not changed: a comment can't start with = + - or @, which spreadsheets read as a formula.";

  it('refuses a character that starts a formula, keeps the old one and says why', () => {
    renderWithProviders(<FlightCsvDialog result={flight} simName="Sim" onClose={() => {}} />);
    fireEvent.focus(box());
    fireEvent.change(box(), { target: { value: '' } });
    fireEvent.change(box(), { target: { value: '=' } });
    expect(box().value).toBe('#');
    expect(screen.getByText(note)).toBeTruthy();
    expect(box().getAttribute('aria-describedby')).toBe(screen.getByText(note).id);
    fireEvent.blur(box());
    expect(box().value).toBe('#');
    expect(exportedHead()).toMatch(/^#/);
  });

  it('takes ";" and drops the note', () => {
    renderWithProviders(<FlightCsvDialog result={flight} simName="Sim" onClose={() => {}} />);
    fireEvent.change(box(), { target: { value: '@' } });
    fireEvent.change(box(), { target: { value: ';' } });
    expect(box().value).toBe(';');
    expect(screen.queryByText(note)).toBeNull();
    fireEvent.blur(box());
    expect(exportedHead()).toMatch(/^;/);
  });

  it('holds one character only', () => {
    renderWithProviders(<FlightCsvDialog result={flight} simName="Sim" onClose={() => {}} />);
    expect(box().maxLength).toBe(1);
    fireEvent.change(box(), { target: { value: '#%' } });
    expect(box().value).toBe('#');
    expect(screen.queryByText(note)).toBeNull();
  });

  it('falls back to "#" when the box is left empty', () => {
    renderWithProviders(<FlightCsvDialog result={flight} simName="Sim" onClose={() => {}} />);
    fireEvent.change(box(), { target: { value: ';' } });
    fireEvent.change(box(), { target: { value: '' } });
    fireEvent.blur(box());
    expect(box().value).toBe('#');
  });
});
