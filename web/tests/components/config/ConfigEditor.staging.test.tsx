// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { ConfigEditor } from '../../../src/components/config/ConfigEditor';
import { StagingWarningRows } from '../../../src/components/sim/StagingWarningRows';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import { C6 } from '../../../src/engine/api';
import type { RocketTree } from '../../../src/engine/types';
import { newFlightConfig } from '../../../src/services/flight/flightConfigs';
import { stagingFindings } from '../../../src/services/flight/stagingTriggers';
import { TWO_STAGE } from '../../testing/twoStageFlight';

const st = () => useWorkspaceStore.getState();
const tree = TWO_STAGE as unknown as RocketTree;
// No motor in the booster: the sustainer waits on its burnout, and the booster on its own.
const config = newFlightConfig({ 'sustainer-mount': { spec: { ...C6, ejectionDelay: 5 }, ignitionEvent: 'burnout' } });

const UNLIT = 'The motor in Inner tube never lights: it waits for the burnout of the stage below';
const NEVER_SEPARATES = 'Booster never separates: it waits for its own motor to burn out';

describe('staging that cannot happen, before flying', () => {
  beforeEach(() => {
    st().resetWorkspace();
    const sim = st().sims[0]!;
    useWorkspaceStore.setState({ tree, configs: [config], sims: [{ ...sim, configId: config.id }] });
  });

  it("says so on the motor's card", () => {
    st().setConfigsTab('motors');
    renderWithProviders(<ConfigEditor />);
    expect(screen.getByText((text) => text.startsWith(UNLIT))).toBeTruthy();
  });

  it("says so under the stage's separation event", () => {
    st().setConfigsTab('separation');
    renderWithProviders(<ConfigEditor />);
    expect(screen.getByText((text) => text.startsWith(NEVER_SEPARATES))).toBeTruthy();
  });
});

describe('staging that did not happen, after flying', () => {
  it('is a serious warning with what to change', () => {
    renderWithProviders(
      <ul>
        <StagingWarningRows findings={stagingFindings(tree, config)} />
      </ul>,
    );
    const rows = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatch(/^⚠Serious: The motor in Inner tube never lights/);
    expect(rows[0]).toContain('set this one to ignite at launch');
    expect(rows[1]).toMatch(/^⚠Serious: Booster never separates/);
  });
});
