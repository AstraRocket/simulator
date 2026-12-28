// @vitest-environment jsdom
import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NumberInput } from '../../../src/components/common/NumberInput';
import { parseFieldValue } from '../../../src/components/common/parseFieldValue';
import { renderWithProviders } from '../../testing/renderWithProviders';

describe('NumberInput', () => {
  const type = (value: string, props: { min?: number; max?: number } = {}) => {
    cleanup(); // several renders per test: RTL only auto-cleans between tests
    const onChange = vi.fn();
    renderWithProviders(<NumberInput value={1} onChange={onChange} ariaLabel="len" {...props} />);
    fireEvent.change(screen.getByLabelText('len'), { target: { value } });
    return onChange;
  };

  it('reports a plain number', () => {
    expect(type('2.5')).toHaveBeenCalledWith(2.5);
  });

  it('reports null for an empty field', () => {
    expect(type('')).toHaveBeenCalledWith(null);
  });

  // Not via the DOM: jsdom empties "1e999" on a number input.
  it('reports null for Infinity rather than letting it reach the geometry', () => {
    expect(parseFieldValue('1e999')).toBeNull();
    expect(parseFieldValue('-1e999')).toBeNull();
  });

  it('never returns a non-finite value for anything a field can hold', () => {
    for (const raw of ['1e999', '-1e999', 'abc', '', 'Infinity', '-Infinity', '1e400', 'NaN']) {
      const v = parseFieldValue(raw, 0, 100);
      expect(v === null || Number.isFinite(v)).toBe(true);
    }
  });

  it('still parses and clamps ordinary values', () => {
    expect(parseFieldValue('2.5')).toBe(2.5);
    expect(parseFieldValue('-5', 0)).toBe(0);
    expect(parseFieldValue('99', 0, 10)).toBe(10);
    expect(parseFieldValue('')).toBeNull();
  });

  it('seeds the editing draft with the same trimmed text the box showed', () => {
    cleanup();
    renderWithProviders(<NumberInput value={0.1 + 0.2} onChange={() => {}} ariaLabel="len" />);
    const input = screen.getByLabelText('len') as HTMLInputElement;
    expect(input.value).toBe('0.3');
    fireEvent.focus(input);
    expect(input.value).toBe('0.3');
  });

  it('still clamps a typed value to the declared bounds', () => {
    expect(type('-5', { min: 0 })).toHaveBeenCalledWith(0);
    expect(type('99', { min: 0, max: 10 })).toHaveBeenCalledWith(10);
  });
});

describe('NumberInput commitOnBlur', () => {
  it('reports once, on blur, and not per keystroke', () => {
    const onChange = vi.fn();
    renderWithProviders(<NumberInput value={1} onChange={onChange} commitOnBlur ariaLabel="Mach" />);
    const el = screen.getByLabelText('Mach');
    fireEvent.focus(el);
    fireEvent.change(el, { target: { value: '1' } });
    fireEvent.change(el, { target: { value: '12' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(el);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(12);
  });

  it('commits on Enter too', () => {
    const onChange = vi.fn();
    renderWithProviders(<NumberInput value={1} onChange={onChange} commitOnBlur ariaLabel="Mach" />);
    const el = screen.getByLabelText('Mach');
    fireEvent.focus(el);
    fireEvent.change(el, { target: { value: '3' } });
    fireEvent.keyDown(el, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it('reports nothing for a visit that typed nothing', () => {
    const onChange = vi.fn();
    renderWithProviders(<NumberInput value={1} onChange={onChange} commitOnBlur ariaLabel="Mach" />);
    const el = screen.getByLabelText('Mach');
    fireEvent.focus(el);
    fireEvent.blur(el);
    expect(onChange).not.toHaveBeenCalled();
  });
});

// React fires no blur for a removed node.
describe('NumberInput commitOnBlur, unmounted mid-edit', () => {
  const typeThenUnmount = (value: string, props: { min?: number; max?: number } = {}) => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    const { unmount } = renderWithProviders(
      <NumberInput value={1} onChange={onChange} onCommit={onCommit} commitOnBlur ariaLabel="step" {...props} />,
    );
    const el = screen.getByLabelText('step');
    fireEvent.focus(el);
    fireEvent.change(el, { target: { value } });
    expect(onChange).not.toHaveBeenCalled();
    unmount();
    return { onChange, onCommit };
  };

  it('reports the typed value, clamped, and closes the edit', () => {
    for (const [typed, want, bounds] of [
      ['0.005', 0.005, {}],
      ['12', 12, { min: 0 }],
      ['-3', 0, { min: 0 }],
      ['500', 10, { min: 0, max: 10 }],
    ] as const) {
      const { onChange, onCommit } = typeThenUnmount(typed, bounds);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(want);
      expect(onCommit).toHaveBeenCalledTimes(1);
    }
  });

  it('reports a cleared box as cleared', () => {
    expect(typeThenUnmount('').onChange).toHaveBeenCalledWith(null);
  });

  it('reports nothing for a visit that typed nothing', () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    const { unmount } = renderWithProviders(
      <NumberInput value={1} onChange={onChange} onCommit={onCommit} commitOnBlur ariaLabel="step" />,
    );
    fireEvent.focus(screen.getByLabelText('step'));
    unmount();
    expect(onChange).not.toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('does not report again an edit a blur already reported', () => {
    const onChange = vi.fn();
    const { unmount } = renderWithProviders(
      <NumberInput value={1} onChange={onChange} commitOnBlur ariaLabel="step" />,
    );
    const el = screen.getByLabelText('step');
    fireEvent.focus(el);
    fireEvent.change(el, { target: { value: '4' } });
    fireEvent.blur(el);
    unmount();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('reports to the latest handler, not the one from the first render', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = render(<NumberInput value={1} onChange={first} commitOnBlur ariaLabel="step" />);
    const el = screen.getByLabelText('step');
    fireEvent.focus(el);
    fireEvent.change(el, { target: { value: '6' } });
    rerender(<NumberInput value={1} onChange={second} commitOnBlur ariaLabel="step" />);
    unmount();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(6);
  });
});

describe('NumberInput, an entry the field refuses', () => {
  // A required field: it takes numbers and refuses a cleared box, as NumberRow does.
  function Required({ start, seen }: { start: number; seen: (v: number) => void }) {
    const [value, setValue] = useState(start);
    return (
      <NumberInput
        value={value}
        ariaLabel="len"
        onChange={(v) => {
          if (v === null) return;
          setValue(v);
          seen(v);
        }}
      />
    );
  }

  const edit = (steps: (input: HTMLInputElement) => void) => {
    cleanup();
    const seen = vi.fn();
    renderWithProviders(<Required start={60} seen={seen} />);
    const input = screen.getByLabelText('len') as HTMLInputElement;
    fireEvent.focus(input);
    steps(input);
    fireEvent.blur(input);
    return { input, seen };
  };

  it('puts the earlier value back when a typed prefix is then cleared', () => {
    const { input, seen } = edit((el) => {
      fireEvent.change(el, { target: { value: '6' } });
      fireEvent.change(el, { target: { value: '' } });
    });
    expect(seen).toHaveBeenLastCalledWith(60);
    expect(input.value).toBe('60');
  });

  it('clears a box whose field takes a clear, even after a typed prefix', () => {
    cleanup();
    function Clearable() {
      const [value, setValue] = useState<number | null>(60);
      return <NumberInput value={value} ariaLabel="len" onChange={setValue} />;
    }
    renderWithProviders(<Clearable />);
    const input = screen.getByLabelText('len') as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '6' } });
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(input.value).toBe('');
  });

  it('keeps a value typed in full', () => {
    const { input } = edit((el) => fireEvent.change(el, { target: { value: '65' } }));
    expect(input.value).toBe('65');
  });

  it('puts the earlier value back after text the browser cannot read', () => {
    const { input } = edit((el) => {
      fireEvent.change(el, { target: { value: '1' } });
      Object.defineProperty(el, 'validity', { configurable: true, value: { badInput: true } });
      fireEvent.change(el, { target: { value: '' } });
    });
    expect(input.value).toBe('60');
  });
});
