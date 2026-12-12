// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { FieldRow } from '../../../src/components/design/DimensionFields';
import { FIELDS } from '../../../src/services/design/componentFields';
import { renderWithProviders } from '../../testing/renderWithProviders';
import type { ComponentNode } from '../../../src/engine/types';

// Lengths are typed in centimeters, the panel's default length unit. Every tube here is 2.6 cm across.

const REFUSED = 'Not changed: the wall must leave an inner diameter of at least 0.02 cm.';

const row = (node: Record<string, unknown>, key: string) => {
  const field = FIELDS[node['type'] as string]!.find((x) => x.key === key)!;
  const onChange = vi.fn();
  renderWithProviders(<FieldRow node={node as unknown as ComponentNode} field={field} onChange={onChange} />);
  return onChange;
};

const box = (label: string) => screen.getByLabelText(label) as HTMLInputElement;

const TUBES = ['bodytube', 'innertube', 'tubecoupler', 'engineblock', 'launchlug', 'tubefinset'].map((type) => ({
  type,
  outerRadius: 0.013,
  thickness: 0.001,
}));

describe('a typed wall that leaves no bore is refused', () => {
  it.each(TUBES)('$type keeps its wall and says why', (node) => {
    const onChange = row(node, 'thickness');

    fireEvent.change(box('Thickness'), { target: { value: '1.295' } });

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(REFUSED)).toBeTruthy();
    fireEvent.blur(box('Thickness'));
    expect(box('Thickness').value).toBe('0.1');
  });

  it('refuses a wall past the radius too, rather than clamping it into a rod', () => {
    const onChange = row(TUBES[0]!, 'thickness');

    fireEvent.change(box('Thickness'), { target: { value: '9' } });

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(REFUSED)).toBeTruthy();
  });

  it('takes the thickest wall that still leaves the bore, and drops the message', () => {
    const onChange = row(TUBES[0]!, 'thickness');

    fireEvent.change(box('Thickness'), { target: { value: '1.295' } });
    fireEvent.change(box('Thickness'), { target: { value: '1.29' } });

    expect((onChange.mock.calls.at(-1)![0] as { thickness: number }).thickness).toBeCloseTo(0.0129, 12);
    expect(screen.queryByText(REFUSED)).toBeNull();
  });

  it('leaves a filled body tube alone: it is solid on purpose', () => {
    const onChange = row({ ...TUBES[0]!, filled: true }, 'thickness');

    fireEvent.change(box('Thickness'), { target: { value: '9' } });

    expect((onChange.mock.calls.at(-1)![0] as { thickness: number }).thickness).toBeCloseTo(0.013, 12);
    expect(screen.queryByText(REFUSED)).toBeNull();
  });
});

describe('a typed bore under the least one is refused', () => {
  it('keeps the wall and says why', () => {
    const onChange = row(TUBES[0]!, 'innerDiameter');

    fireEvent.change(box('Inner diameter'), { target: { value: '0.01' } });

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(REFUSED)).toBeTruthy();
    fireEvent.blur(box('Inner diameter'));
    expect(box('Inner diameter').value).toBe('2.4');
  });

  it('takes the least bore itself', () => {
    const onChange = row(TUBES[0]!, 'innerDiameter');

    fireEvent.change(box('Inner diameter'), { target: { value: '0.02' } });

    expect((onChange.mock.calls.at(-1)![0] as { thickness: number }).thickness).toBeCloseTo(0.0129, 12);
    expect(screen.queryByText(REFUSED)).toBeNull();
  });
});
