// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { FieldRow } from '../../../src/components/design/DimensionFields';
import { FIELDS } from '../../../src/services/design/componentFields';
import { defaultNode } from '../../../src/services/design/treeEdit';
import { renderWithProviders } from '../../testing/renderWithProviders';
import type { ComponentNode } from '../../../src/engine/types';

describe("a mass object's Type list", () => {
  it('is in the order of its labels, not of the stored names', () => {
    const node = { ...defaultNode('masscomponent'), id: 'm' } as ComponentNode;
    const field = FIELDS['masscomponent']!.find((f) => f.key === 'massComponentType')!;
    renderWithProviders(<FieldRow node={node} field={field} onChange={() => {}} />);
    const labels = [...(screen.getByRole('combobox') as HTMLSelectElement).options].map((o) => o.text);
    expect(labels).toEqual([
      'Altimeter',
      'Battery',
      'Deployment charge',
      'Flight computer',
      'Mass component',
      'Payload',
      'Recovery hardware',
      'Shear pins',
      'Tracker',
    ]);
  });
});
