// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { useEngineStore } from '../../../src/state/engineStore';
import { fireEvent, screen } from '@testing-library/react';
import { ComponentTree } from '../../../src/components/design/ComponentTree';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { SettingsProvider } from '../../../src/state/SettingsProvider';
import type { RocketTree } from '../../../src/engine/types';
import { allowedChildren } from '../../../src/tree/componentKinds';
import { IGNORED_KEY } from '../../../src/services/design/engineTree';

const TREE = {
  name: 'Test',
  components: [
    {
      id: 's1',
      type: 'stage',
      name: 'Sustainer',
      children: [
        { id: 'n1', type: 'nosecone', name: 'Nose', length: 0.1 },
        { id: 'b1', type: 'bodytube', name: 'Body', length: 0.3, children: [{ id: 'l1', type: 'launchlug' }] },
      ],
    },
  ],
} as unknown as RocketTree;

// jsdom has no matchMedia, which each row's export button queries (useCapability).
beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  })) as unknown as typeof window.matchMedia;
});

describe('ComponentTree semantics', () => {
  // jsdom has no scrollIntoView, which the selected row calls on mount.
  beforeAll(() => {
    Element.prototype.scrollIntoView = () => {};
  });

  it('is a tree of tree items with level, expansion and selection', () => {
    renderWithProviders(<ComponentTree tree={TREE} selectedId="b1" onSelect={() => {}} />);
    screen.getByRole('tree', { name: 'Components' });
    const stage = screen.getByRole('treeitem', { name: /Sustainer/ });
    const body = screen.getByRole('treeitem', { name: /Body/ });
    const nose = screen.getByRole('treeitem', { name: /Nose/ });
    expect(stage.getAttribute('aria-level')).toBe('1');
    expect(body.getAttribute('aria-level')).toBe('2');
    expect(screen.getByRole('treeitem', { name: /Launch lug/ }).getAttribute('aria-level')).toBe('3');
    expect(stage.getAttribute('aria-expanded')).toBe('true');
    expect(nose.getAttribute('aria-expanded')).toBeNull();
    expect(body.getAttribute('aria-selected')).toBe('true');
    expect(nose.getAttribute('aria-selected')).toBe('false');
  });

  it('selects with Enter and folds with the arrow keys', () => {
    const onSelect = vi.fn();
    renderWithProviders(<ComponentTree tree={TREE} onSelect={onSelect} />);
    const stage = screen.getByRole('treeitem', { name: /Sustainer/ });
    fireEvent.keyDown(stage, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('s1');
    fireEvent.keyDown(stage, { key: 'ArrowLeft' });
    expect(screen.getByRole('treeitem', { name: /Sustainer/ }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('treeitem', { name: /Nose/ })).toBeNull();
  });
});

describe('ComponentTree add list', () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = () => {};
  });

  const NOT_OFFERED: Record<string, string> = {
    fairing: "mmrocket-sim's fairing, offered on the Astra engine only",
    protuberance: "mmrocket-sim's drag bump, offered on the Astra engine only",
  };

  it('offers every part a body tube may hold', () => {
    const onAdd = vi.fn();
    renderWithProviders(<ComponentTree tree={TREE} selectedId="b1" onSelect={() => {}} onAdd={onAdd} />);
    const offered = screen
      .getAllByRole('option')
      .map((o) => (o as HTMLOptionElement).value)
      .filter(Boolean);
    const expected = allowedChildren('bodytube').filter((type) => !(type in NOT_OFFERED));
    expect([...offered].sort()).toEqual([...expected].sort());
  });

  it("offers mmrocket-sim's fairing and drag bump on the Astra engine", () => {
    useEngineStore.setState({ backend: 'astra' });
    try {
      renderWithProviders(<ComponentTree tree={TREE} selectedId="b1" onSelect={() => {}} onAdd={() => {}} />);
      const offered = screen.getAllByRole('option').map((o) => (o as HTMLOptionElement).value);
      expect(offered).toEqual(expect.arrayContaining(['fairing', 'protuberance']));
    } finally {
      useEngineStore.setState({ backend: null });
    }
  });

  it('adds a rail button and a shock cord', () => {
    const onAdd = vi.fn();
    renderWithProviders(<ComponentTree tree={TREE} selectedId="b1" onSelect={() => {}} onAdd={onAdd} />);
    const select = screen.getByRole('option', { name: 'Rail button' }).closest('select')!;
    fireEvent.change(select, { target: { value: 'railbutton' } });
    fireEvent.change(select, { target: { value: 'shockcord' } });
    expect(onAdd.mock.calls).toEqual([['railbutton'], ['shockcord']]);
  });
});

describe('ComponentTree row export button', () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = () => {};
  });

  it('leaves Enter and the arrow keys on the export button to the button', () => {
    const onSelect = vi.fn();
    renderWithProviders(<ComponentTree tree={TREE} selectedId="n1" onSelect={onSelect} />);
    const nose = screen.getByRole('treeitem', { name: /Nose/ });
    const exportBtn = nose.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
    exportBtn.focus();
    const enter = fireEvent.keyDown(exportBtn, { key: 'Enter' });
    expect(enter).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.keyDown(exportBtn, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(exportBtn);
  });

  it('puts only the tab stop row export button in the tab order', () => {
    renderWithProviders(<ComponentTree tree={TREE} selectedId="n1" onSelect={() => {}} />);
    const nose = screen.getByRole('treeitem', { name: /Nose/ });
    const body = screen.getByRole('treeitem', { name: /Body/ });
    expect(nose.querySelector('button[aria-haspopup="menu"]')!.getAttribute('tabindex')).toBe('0');
    expect(body.querySelector('button[aria-haspopup="menu"]')!.getAttribute('tabindex')).toBe('-1');
  });

  it('keeps the Components heading in heading navigation, with the fold button inside it', () => {
    renderWithProviders(<ComponentTree tree={TREE} onSelect={() => {}} />);
    const heading = screen.getByRole('heading', { name: /Components/ });
    expect(heading.querySelector('button[aria-expanded]')).not.toBeNull();
    expect(heading.closest('button')).toBeNull();
  });
});

describe('ComponentTree focus across an edit', () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = () => {};
  });
  const WITHOUT_BODY = {
    ...TREE,
    components: [{ ...TREE.components[0]!, children: [TREE.components[0]!.children![0]!] }],
  } as RocketTree;
  const row = (name: RegExp) => screen.getByRole('treeitem', { name });
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const view = (ui: React.ReactElement) => <SettingsProvider>{ui}</SettingsProvider>;

  it('keeps focus on a row when the focused row is cut, and follows the selection undo restores', () => {
    const { rerender } = renderWithProviders(<ComponentTree tree={TREE} selectedId="b1" onSelect={() => {}} />);
    row(/Body/).focus();
    rerender(view(<ComponentTree tree={WITHOUT_BODY} selectedId={null} onSelect={() => {}} />));
    expect(document.activeElement?.getAttribute('role')).toBe('treeitem');

    rerender(view(<ComponentTree tree={TREE} selectedId="b1" onSelect={() => {}} />));
    expect(document.activeElement).toBe(row(/Body/));
  });

  it('leaves focus where the arrow keys put it when the selection does not change', () => {
    const { rerender } = renderWithProviders(<ComponentTree tree={TREE} selectedId="b1" onSelect={() => {}} />);
    row(/Body/).focus();
    fireEvent.keyDown(row(/Body/), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(row(/Nose/));
    rerender(view(<ComponentTree tree={{ ...TREE }} selectedId="b1" onSelect={() => {}} />));
    expect(document.activeElement).toBe(row(/Nose/));
  });

  it('does not pull focus back after the user moved it away', async () => {
    const { rerender } = renderWithProviders(<ComponentTree tree={TREE} selectedId="b1" onSelect={() => {}} />);
    row(/Body/).focus();
    row(/Body/).blur();
    await tick();
    rerender(view(<ComponentTree tree={WITHOUT_BODY} selectedId={null} onSelect={() => {}} />));
    expect(document.activeElement).toBe(document.body);
  });
});

describe('ComponentTree ignored parts', () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = () => {};
  });

  it('tells a screen reader that a part inside an ignored part is left out too', () => {
    const tree = {
      name: 'Test',
      components: [
        {
          id: 's1',
          type: 'stage',
          name: 'Sustainer',
          children: [
            {
              id: 'b1',
              type: 'bodytube',
              name: 'Body',
              [IGNORED_KEY]: true,
              children: [{ id: 'l1', type: 'launchlug', name: 'Lug' }],
            },
          ],
        },
      ],
    } as unknown as RocketTree;
    renderWithProviders(<ComponentTree tree={tree} selectedId={null} onSelect={() => {}} />);
    const lug = screen.getByRole('treeitem', { name: /Lug/ });
    const said = lug.querySelector('.sr-only');
    expect(said?.textContent).toBe('inside an ignored part');
    expect(screen.getByRole('treeitem', { name: /Body/ }).querySelector('.sr-only')).toBeNull();
  });
});
