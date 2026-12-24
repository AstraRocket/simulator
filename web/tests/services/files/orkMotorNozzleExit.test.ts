// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { ComponentNode, MotorSpec, RocketTree } from '../../../src/engine/types';
import { newFlightConfig, type MountMotor } from '../../../src/services/flight/flightConfigs';
import { importOrk, type OrkExportMotor } from '../../../src/services/files/orkFile';
import { exportOrk } from '../../../src/services/files/orkExport';
import { buildExportMotorMap } from '../../../src/services/motors/exportMotors';
import { noteTexts } from '../../testing/importNotes';

// Desktop OpenRocket keeps a nozzle exit per motor and configuration, inside <motor>.

const ork = (exit: string): string =>
  `<?xml version="1.0"?><openrocket version="1.11"><rocket><name>T</name>` +
  `<motorconfiguration configid="c1" default="true"/>` +
  `<subcomponents><stage><name>S</name><subcomponents>` +
  `<bodytube><name>Body</name><length>0.3</length><radius>0.012</radius><subcomponents>` +
  `<innertube><name>Mount</name><length>0.07</length><outerradius>0.0095</outerradius>` +
  `<motormount><ignitionevent>automatic</ignitionevent><ignitiondelay>0</ignitiondelay>` +
  `<motor configid="c1"><type>single</type><manufacturer>Estes</manufacturer><designation>C6</designation>` +
  `<diameter>0.018</diameter><length>0.07</length><delay>5</delay>${exit}</motor>` +
  `</motormount></innertube></subcomponents></bodytube></subcomponents></stage></subcomponents></rocket></openrocket>`;

const mountOf = (res: ReturnType<typeof importOrk>) => res.tree.components[0]!.children![0]!.children![0]!.id as string;

describe('reading a motor nozzle exit', () => {
  it('reads it from inside the motor', () => {
    const res = importOrk(ork('<nozzleexitdiameter>0.012</nozzleexitdiameter>'));
    expect(res.configs[0]!.motors[mountOf(res)]!.nozzleExitDiameter).toBe(0.012);
    expect(noteTexts(res.notes).join(' ')).not.toMatch(/nozzle/i);
  });

  it('takes none when the tag is absent', () => {
    const res = importOrk(ork(''));
    expect(res.configs[0]!.motors[mountOf(res)]).not.toHaveProperty('nozzleExitDiameter');
  });

  it('takes 0 as none, as desktop does, without a note', () => {
    const res = importOrk(ork('<nozzleexitdiameter>0</nozzleexitdiameter>'));
    expect(res.configs[0]!.motors[mountOf(res)]).not.toHaveProperty('nozzleExitDiameter');
    expect(noteTexts(res.notes).join(' ')).not.toMatch(/nozzle/i);
  });

  it.each(['-0.01', 'wide', 'Infinity'])('drops %s and says so', (raw) => {
    const res = importOrk(ork(`<nozzleexitdiameter>${raw}</nozzleexitdiameter>`));
    expect(res.configs[0]!.motors[mountOf(res)]).not.toHaveProperty('nozzleExitDiameter');
    const notes = noteTexts(res.notes).filter((n) => /nozzle exit/i.test(n));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain('"C6"');
    expect(notes[0]).toContain(raw);
  });
});

const node = (o: object) => o as unknown as ComponentNode;
const tree = { components: [node({ type: 'innertube', id: 'm1', motorMount: true })] } as unknown as RocketTree;
const seat = (exit?: number, designation = 'C6'): MountMotor =>
  ({
    spec: {
      designation,
      manufacturer: 'Estes',
      diameter: 0.018,
      length: 0.07,
      ejectionDelay: 5,
      ...(exit !== undefined ? { nozzleExitDiameter: exit } : {}),
    } as unknown as MotorSpec,
  }) as MountMotor;

describe('saving a motor nozzle exit', () => {
  it('carries the seated motor exit', () => {
    const m = buildExportMotorMap(tree, newFlightConfig({ m1: seat(0.012) }));
    expect(m.m1!.nozzleExitDiameter).toBe(0.012);
  });

  it("never keeps the file's exit once the user has cleared it", () => {
    const base: Record<string, OrkExportMotor> = {
      m1: {
        designation: 'C6',
        manufacturer: 'Estes',
        diameter: 0.018,
        length: 0.07,
        delay: 5,
        nozzleExitDiameter: 0.012,
      },
    };
    const m = buildExportMotorMap(tree, newFlightConfig({ m1: seat() }), base);
    expect(m.m1).not.toHaveProperty('nozzleExitDiameter');
  });

  const written = (exit?: number): string => {
    const res = importOrk(ork(''));
    const id = mountOf(res);
    const motor: OrkExportMotor = {
      designation: 'C6',
      manufacturer: 'Estes',
      diameter: 0.018,
      length: 0.07,
      delay: 5,
      ...(exit !== undefined ? { nozzleExitDiameter: exit } : {}),
    };
    return exportOrk({ name: 'T', tree: res.tree, configs: [{ id: 'c1', name: null, motors: { [id]: motor } }] });
  };

  it('writes it inside the motor, after the delay', () => {
    expect(written(0.012)).toMatch(/<delay>5<\/delay>\s*<nozzleexitdiameter>0.012<\/nozzleexitdiameter>\s*<\/motor>/);
  });

  it('writes no tag for a motor without one', () => {
    expect(written()).not.toContain('<nozzleexitdiameter>');
  });

  it('reads back what it wrote', () => {
    const back = importOrk(written(0.012));
    expect(back.configs[0]!.motors[mountOf(back)]!.nozzleExitDiameter).toBe(0.012);
  });
});
