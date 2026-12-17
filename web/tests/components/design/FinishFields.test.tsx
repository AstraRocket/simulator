// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import en from '../../../src/i18n/locales/en.json';
import { FinishFields } from '../../../src/components/design/FinishFields';
import { useEngineStore } from '../../../src/state/engineStore';
import type { ComponentNode } from '../../../src/engine/types';
import { renderWithProviders } from '../../testing/renderWithProviders';

const before = useEngineStore.getState();
afterEach(() => useEngineStore.setState(before, true));

const tube = (extra: Record<string, unknown> = {}): ComponentNode => ({ type: 'bodytube', id: 'b', ...extra });

function show(node: ComponentNode) {
  const change = vi.fn();
  renderWithProviders(<FinishFields node={node} onCommitChange={change} />);
  return change;
}

const select = () => screen.getByLabelText<HTMLSelectElement>(en.prop.finish);
const offersCustom = () => screen.queryByRole('option', { name: en.prop.finishCustom }) !== null;

describe('on the Astra engine', () => {
  beforeEach(() => useEngineStore.setState({ backend: 'astra' }));

  it('starts a custom roughness at the finish it replaces', () => {
    const change = show(tube({ finish: 'smooth' }));
    expect(screen.queryByLabelText(en.prop.roughness)).toBeNull();
    fireEvent.change(select(), { target: { value: 'custom' } });
    expect(change).toHaveBeenCalledWith({ roughness: 20e-6, finish: 'smooth' });
  });

  it('edits it in µm, the finish following, and holds it to 500', () => {
    const change = show(tube({ finish: 'smooth', roughness: 35e-6 }));
    expect(select().value).toBe('custom');
    const box = screen.getByLabelText<HTMLInputElement>(en.prop.roughness);
    expect(box.value).toBe('35');
    fireEvent.change(box, { target: { value: '45' } });
    expect(change).toHaveBeenLastCalledWith({ roughness: 45e-6, finish: 'normal' });
  });

  it('drops it when a finish is picked', () => {
    const change = show(tube({ finish: 'smooth', roughness: 35e-6 }));
    fireEvent.change(select(), { target: { value: 'mirror' } });
    expect(change).toHaveBeenCalledWith({ roughness: undefined, finish: 'mirror' });
  });
});

describe('on the OpenRocket engine', () => {
  beforeEach(() => useEngineStore.setState({ backend: 'or-wasm' }));

  it('offers no custom roughness', () => {
    show(tube());
    expect(offersCustom()).toBe(false);
  });

  it('shows the finish it flies and says a typed roughness is not flown', () => {
    show(tube({ finish: 'smooth', roughness: 35e-6 }));
    expect(offersCustom()).toBe(false);
    expect(select().value).toBe('smooth');
    expect(screen.queryByLabelText(en.prop.roughness)).toBeNull();
    expect(screen.getByText(/35 µm, which only the Astra engine flies/)).toBeTruthy();
  });
});
