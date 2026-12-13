// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { SimulationsPane } from '../../../src/components/sim/SimulationsPane';
import { renderWithProviders } from '../../testing/renderWithProviders';

type Insert = (this: Node, node: Node, child?: Node | null) => Node;
const MOVES = ['insertBefore', 'appendChild'] as const;
const native = new Map(
  MOVES.map((name) => [name, Object.getOwnPropertyDescriptor(Node.prototype, name)!.value as Insert]),
);

/** A browser blurs a focused node that is moved; jsdom keeps its focus, so this does what the browser does. */
function blurringMove(original: Insert): Insert {
  return function (this: Node, node: Node, child?: Node | null) {
    const moved = node.isConnected && node.contains(document.activeElement);
    const out = original.call(this, node, child);
    if (moved) (document.activeElement as HTMLElement | null)?.blur();
    return out;
  };
}

const rights = () => screen.getAllByRole('button', { name: /^Move .* right$/ }) as HTMLButtonElement[];
const lefts = () => screen.getAllByRole('button', { name: /^Move .* left$/ }) as HTMLButtonElement[];

beforeAll(() => {
  // jsdom has no matchMedia; answer "desktop".
  window.matchMedia = ((query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  })) as unknown as typeof window.matchMedia;
  for (const name of MOVES) Object.defineProperty(Node.prototype, name, { value: blurringMove(native.get(name)!) });
});

afterAll(() => {
  for (const name of MOVES) Object.defineProperty(Node.prototype, name, { value: native.get(name) });
});

describe('moving a run table column from the keyboard', () => {
  it('keeps focus on the right move button as its row moves', () => {
    renderWithProviders(<SimulationsPane />);
    const button = rights()[1]!;
    const name = button.getAttribute('aria-label');
    button.focus();
    fireEvent.click(button);
    expect(document.activeElement?.getAttribute('aria-label')).toBe(name);
    expect(rights().indexOf(document.activeElement as HTMLButtonElement)).toBe(2);
  });

  it('moves focus to the left move button once the column reaches the end', () => {
    renderWithProviders(<SimulationsPane />);
    const before = rights().at(-2)!;
    const name = before.getAttribute('aria-label')!;
    before.focus();
    fireEvent.click(before);
    const last = rights().at(-1)!;
    expect(last.getAttribute('aria-label')).toBe(name);
    expect(last.disabled).toBe(true);
    expect(document.activeElement).toBe(lefts().at(-1));
  });
});
