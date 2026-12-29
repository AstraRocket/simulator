import { describe, expect, it } from 'vitest';
import { modelEdge } from '../../../../src/components/common/map/hazardStyle';
import { DEFAULT_SETTINGS } from '../../../../src/services/storage/settings';

describe('modelEdge', () => {
  it('is dark for the simulation’s own model and white for the next', () => {
    expect([modelEdge(0), modelEdge(1)]).toEqual(['#000000', '#ffffff']);
  });

  it('tells five models apart, and none from a phase of flight', () => {
    const edges = [0, 1, 2, 3, 4].map(modelEdge);
    expect(new Set([...edges, ...Object.values(DEFAULT_SETTINGS.phaseColors)]).size).toBe(8);
  });

  it('never gives a later model the own model’s edge', () => {
    for (let slot = 1; slot < 12; slot++) expect(modelEdge(slot)).not.toBe(modelEdge(0));
  });
});
