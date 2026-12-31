// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../testing/renderWithProviders';
import type { ComponentNode, MotorSpec } from '../../../src/engine/types';

const inUse = { value: false };
vi.mock('../../../src/components/design/useMmrocketInUse', () => ({ useMmrocketInUse: () => inUse.value }));
const motors = { value: [] as MotorSpec[] };
vi.mock('../../../src/services/motors/stageNozzleMotors', () => ({ stageNozzleMotors: () => motors.value }));

const { PublishedNozzleNote } = await import('../../../src/components/design/PublishedNozzleNote');

const spec = (o: Partial<MotorSpec> = {}): MotorSpec =>
  ({
    designation: 'J350W',
    manufacturer: 'Unknown Maker',
    diameter: 0.038,
    length: 0.3,
    times: [0, 1],
    thrusts: [350, 0],
    masses: [1, 0.5],
    cgX: 0.15,
    ejectionDelay: 0,
    ...o,
  }) as MotorSpec;
const stage = (o: object = {}) => ({ type: 'stage', id: 's1', ...o }) as unknown as ComponentNode;

beforeEach(() => {
  inUse.value = false;
  motors.value = [];
});

// A motor's own exit flies on every model, so the note shows wherever one is set.
describe('PublishedNozzleNote', () => {
  it("names a motor's own exit on OpenRocket's model", () => {
    motors.value = [spec({ nozzleExitDiameter: 0.012 })];
    renderWithProviders(<PublishedNozzleNote node={stage()} />);
    expect(screen.getByText(/set for it in Select motor, or none/)).toBeTruthy();
    expect(screen.getByText(/J350W: 12(\.0)? mm, set for this motor/)).toBeTruthy();
  });

  it('says a motor without one flies no nozzle, beside one that has one', () => {
    motors.value = [spec({ nozzleExitDiameter: 0.012 }), spec({ designation: 'H128W' })];
    renderWithProviders(<PublishedNozzleNote node={stage()} />);
    expect(screen.getByText(/H128W: none set/)).toBeTruthy();
  });

  it('shows an exit wider than the motor as the motor diameter, as it flies', () => {
    motors.value = [spec({ nozzleExitDiameter: 0.05 })];
    renderWithProviders(<PublishedNozzleNote node={stage()} />);
    expect(screen.getByText(/J350W: 38(\.0)? mm/)).toBeTruthy();
  });

  it('mentions the published exit too on the MMRocket model', () => {
    inUse.value = true;
    motors.value = [spec({ nozzleExitDiameter: 0.012 })];
    renderWithProviders(<PublishedNozzleNote node={stage()} />);
    expect(screen.getByText(/else on the MMRocket model its published one/)).toBeTruthy();
  });

  it("shows nothing on OpenRocket's model when no motor has its own", () => {
    motors.value = [spec()];
    const { container } = renderWithProviders(<PublishedNozzleNote node={stage()} />);
    expect(container.textContent).toBe('');
  });

  it('shows nothing under a typed stage exit', () => {
    motors.value = [spec({ nozzleExitDiameter: 0.012 })];
    const { container } = renderWithProviders(<PublishedNozzleNote node={stage({ nozzleExitDiameter: 0.02 })} />);
    expect(container.textContent).toBe('');
  });

  it('says a stage marked off flies no nozzle on the MMRocket model, in place of the exits', () => {
    inUse.value = true;
    motors.value = [spec({ nozzleExitDiameter: 0.012 })];
    const { container } = renderWithProviders(<PublishedNozzleNote node={stage({ nozzleOff: true })} />);
    expect(screen.getByText(/flies this stage's motors with no nozzle/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/set for this motor/);
  });

  it("leaves the mark out on OpenRocket's model, which does not read it", () => {
    motors.value = [spec({ nozzleExitDiameter: 0.012 })];
    renderWithProviders(<PublishedNozzleNote node={stage({ nozzleOff: true })} />);
    expect(screen.getByText(/J350W: 12(\.0)? mm, set for this motor/)).toBeTruthy();
  });

  it('shows nothing for a stage marked off under a typed exit, which flies instead', () => {
    inUse.value = true;
    const node = stage({ nozzleOff: true, nozzleExitDiameter: 0.02 });
    const { container } = renderWithProviders(<PublishedNozzleNote node={node} />);
    expect(container.textContent).toBe('');
  });
});
