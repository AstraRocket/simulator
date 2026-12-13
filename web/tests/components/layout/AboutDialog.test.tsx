// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { ASTRA, JAVA_ENGINE, UPSTREAM } from '../../../src/services/app/appInfo';
import { AboutDialog } from '../../../src/components/layout/AboutDialog';

let contributorsFile: unknown = { contributors: [] };
vi.mock('../../../src/services/app/remoteData', () => ({
  fetchCatalog: (_name: string, valid?: (v: unknown) => boolean) =>
    !valid || valid(contributorsFile) ? Promise.resolve(contributorsFile) : Promise.reject(new Error('shape')),
}));
beforeEach(() => {
  contributorsFile = { contributors: [] };
});

describe('AboutDialog', () => {
  it('names the pinned OpenRocket commit and links to it', () => {
    renderWithProviders(<AboutDialog onClose={() => {}} />);
    const link = screen.getByRole('link', { name: UPSTREAM.shortRef });
    expect(link.getAttribute('href')).toBe(UPSTREAM.commitUrl);
  });

  it('dates the commit beside it', () => {
    renderWithProviders(<AboutDialog onClose={() => {}} />);
    expect(document.body.textContent).toContain(UPSTREAM.date);
  });

  it('names each engine with its version', () => {
    renderWithProviders(<AboutDialog onClose={() => {}} />);
    expect(document.body.textContent).toContain(
      `OpenRocket engine ${JAVA_ENGINE.version} (OpenRocket ${UPSTREAM.version})`,
    );
    expect(document.body.textContent).toContain(`Astra engine ${ASTRA.version}`);
  });
});

describe('AboutDialog contributors', () => {
  it('links a contributor whose url is https', async () => {
    contributorsFile = { contributors: [{ login: 'octo', url: 'https://github.com/octo' }] };
    renderWithProviders(<AboutDialog onClose={() => {}} />);
    const link = await screen.findByRole('link', { name: /octo/ });
    expect(link.getAttribute('href')).toBe('https://github.com/octo');
  });

  it('draws no link from a contributors file carrying a non-https url', async () => {
    contributorsFile = {
      contributors: [
        { login: 'octo', url: 'https://github.com/octo' },
        { login: 'evil', url: 'javascript:alert(1)' },
      ],
    };
    renderWithProviders(<AboutDialog onClose={() => {}} />);
    await waitFor(() => expect(document.body.textContent).toContain(UPSTREAM.date));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole('link', { name: /evil/ })).toBeNull();
    for (const a of document.querySelectorAll('a')) expect(a.getAttribute('href') ?? '').not.toMatch(/^javascript:/i);
  });

  it('draws no link from a contributors file carrying a link off github.com', async () => {
    contributorsFile = {
      contributors: [
        { login: 'octo', url: 'https://github.com/octo' },
        { login: 'evil', url: 'https://evil.example/octo' },
      ],
    };
    renderWithProviders(<AboutDialog onClose={() => {}} />);
    await waitFor(() => expect(document.body.textContent).toContain(UPSTREAM.date));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole('link', { name: /evil/ })).toBeNull();
    for (const a of document.querySelectorAll('a')) expect(a.getAttribute('href') ?? '').not.toContain('evil.example');
  });

  it('keeps the decorative mark out of the accessible name', () => {
    renderWithProviders(<AboutDialog onClose={() => {}} />);
    const mark = document.querySelector('img[src$="favicon.svg"]');
    expect(mark?.getAttribute('alt')).toBe('');
    expect(mark?.getAttribute('aria-hidden')).toBe('true');
  });
});
