// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { FieldRow } from '../../../src/components/design/DimensionFields';
import { FIELDS } from '../../../src/services/design/componentFields';
import { renderWithProviders } from '../../testing/renderWithProviders';
import type { ComponentNode } from '../../../src/engine/types';

// The kernel ignores a 0 shoulder diameter beside a length and flies its own, so the panel refuses it.

const REFUSED = 'Not changed: a shoulder with a length needs a diameter above 0.';

const row = (node: Record<string, unknown>, key: string) => {
  const field = FIELDS[node['type'] as string]!.find((x) => x.key === key)!;
  const onChange = vi.fn();
  renderWithProviders(<FieldRow node={node as unknown as ComponentNode} field={field} onChange={onChange} />);
  return onChange;
};

const box = (label: string) => screen.getByLabelText(label) as HTMLInputElement;

const SHOULDERS = [
  { type: 'nosecone', aftRadius: 0.025, key: 'shoulderRadius', length: 'shoulderLength', label: 'Shoulder diameter' },
  {
    type: 'transition',
    foreRadius: 0.025,
    aftRadius: 0.025,
    key: 'foreShoulderRadius',
    length: 'foreShoulderLength',
    label: 'Fore shoulder diameter',
  },
  {
    type: 'transition',
    foreRadius: 0.025,
    aftRadius: 0.025,
    key: 'aftShoulderRadius',
    length: 'aftShoulderLength',
    label: 'Aft shoulder diameter',
  },
];

const nodeOf = ({ key, length, label: _l, ...rest }: (typeof SHOULDERS)[number], shoulderLength: number) => ({
  ...rest,
  [key]: 0.02,
  [length]: shoulderLength,
});

describe('a 0 shoulder diameter beside a length is refused', () => {
  it.each(SHOULDERS)('$type $key keeps its diameter and says why', (s) => {
    const onChange = row(nodeOf(s, 0.03), s.key);

    fireEvent.change(box(s.label), { target: { value: '0' } });

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(REFUSED)).toBeTruthy();
  });

  it.each(SHOULDERS)('$type $key takes a diameter above 0 and drops the message', (s) => {
    const onChange = row(nodeOf(s, 0.03), s.key);

    fireEvent.change(box(s.label), { target: { value: '0' } });
    fireEvent.change(box(s.label), { target: { value: '3' } });

    expect((onChange.mock.calls.at(-1)![0] as Record<string, number>)[s.key]).toBeCloseTo(0.015, 12);
    expect(screen.queryByText(REFUSED)).toBeNull();
  });

  it.each(SHOULDERS)('$type $key takes 0 when the shoulder has no length', (s) => {
    const onChange = row(nodeOf(s, 0), s.key);

    fireEvent.change(box(s.label), { target: { value: '0' } });

    expect((onChange.mock.calls.at(-1)![0] as Record<string, number>)[s.key]).toBe(0);
    expect(screen.queryByText(REFUSED)).toBeNull();
  });
});
