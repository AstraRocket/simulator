// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { FillArea, FillButtons } from '../../../src/components/common/FillArea';
import { FillSlot } from '../../../src/components/common/fillSlot';
import { renderWithProviders } from '../../testing/renderWithProviders';

const show = () => renderWithProviders(<FillArea label="Pane">{(filling) => <FillButtons {...filling} />}</FillArea>);
const button = (name: string) => screen.getByRole('button', { name });
const pressed = (name: string) => button(name).getAttribute('aria-pressed') === 'true';
const filled = () => screen.queryByRole('dialog', { name: 'Pane' }) !== null;

describe('FillArea', () => {
  let current: Element | null = null;
  const change = (el: Element | null) => {
    current = el;
    document.dispatchEvent(new Event('fullscreenchange'));
  };
  const request = vi.fn(async () => change(document.documentElement));
  const exit = vi.fn(async () => change(null));

  beforeEach(() => {
    current = null;
    request.mockClear();
    exit.mockClear();
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => current });
    Object.assign(document, { exitFullscreen: exit });
    Object.assign(document.documentElement, { requestFullscreen: request });
  });
  afterEach(() => {
    for (const k of ['fullscreenEnabled', 'fullscreenElement', 'exitFullscreen']) Reflect.deleteProperty(document, k);
    Reflect.deleteProperty(document.documentElement, 'requestFullscreen');
  });

  const click = (name: string) => act(async () => void fireEvent.click(button(name)));

  it('fills the window without asking for the screen', async () => {
    show();
    await click('Fill the window');
    expect(filled()).toBe(true);
    expect(request).not.toHaveBeenCalled();
    await click('Fill the window');
    expect(filled()).toBe(false);
  });

  it('stands in the toolbar, and in the pane only while it is filled', async () => {
    const slot = document.body.appendChild(document.createElement('div'));
    const { container } = renderWithProviders(
      <FillSlot value={slot}>
        <FillArea label="Pane">{(filling) => <FillButtons {...filling} />}</FillArea>
      </FillSlot>,
    );
    const first = () => slot.querySelector('button')!;
    expect(container.querySelector('button')).toBeNull();
    first().focus();
    await act(async () => void fireEvent.click(first()));
    expect(first().parentElement!.className).toContain('invisible');
    await act(async () => void fireEvent.click(container.querySelector('button')!));
    expect(container.querySelector('button')).toBeNull();
    expect(document.activeElement).toBe(first());
    slot.remove();
  });

  it('goes from the screen to the window, and back to its place', async () => {
    show();
    await click('Full screen');
    expect([filled(), pressed('Full screen')]).toEqual([true, true]);
    await click('Fill the window');
    expect(exit).toHaveBeenCalledTimes(1);
    expect([filled(), pressed('Full screen'), pressed('Fill the window')]).toEqual([true, false, true]);
  });

  it('goes back to its place when the browser leaves full screen', async () => {
    show();
    await click('Full screen');
    act(() => change(null));
    expect(filled()).toBe(false);
  });

  it('fills the window where the browser refuses the screen', async () => {
    request.mockRejectedValueOnce(new TypeError('no'));
    show();
    await click('Full screen');
    expect(pressed('Fill the window')).toBe(true);
  });

  it('leaves out full screen where there is none', () => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: false });
    show();
    expect(screen.queryByRole('button', { name: 'Full screen' })).toBeNull();
  });
});
