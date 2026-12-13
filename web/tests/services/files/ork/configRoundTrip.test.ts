// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { exportOrk, importOrk } from '../../../../src/services/files/orkFile';
import type { ComponentNode, RocketTree } from '../../../../src/engine/types';

const node = (o: object) => o as unknown as ComponentNode;

const chuteId = (tree: RocketTree): string => {
  const stack = [...tree.components];
  while (stack.length) {
    const n = stack.pop()!;
    if (n.type === 'parachute') return n.id as string;
    if (n.children) stack.push(...n.children);
  }
  throw new Error('no parachute in the imported tree');
};

const tree = {
  name: 'Dual',
  components: [
    node({
      type: 'stage',
      id: 's',
      children: [
        node({ type: 'nosecone', id: 'nose', length: 0.1, aftRadius: 0.012, thickness: 0.001 }),
        node({
          type: 'bodytube',
          id: 'body',
          length: 0.4,
          outerRadius: 0.012,
          thickness: 0.001,
          children: [
            node({
              type: 'parachute',
              id: 'main',
              diameter: 0.5,
              cd: 0.8,
              deployEvent: 'apogee',
              deployAltitude: 200,
              deployDelay: 0,
            }),
          ],
        }),
      ],
    }),
  ],
} as unknown as RocketTree;

const configs = [
  { id: 'cfg-a', name: 'As designed', motors: {} },
  {
    id: 'cfg-b',
    name: 'Low and late',
    motors: {},
    deployments: { main: { deployEvent: 'altitude', deployAltitude: 150, deployDelay: 2 } },
  },
];

describe('per-configuration separation through a .ork', () => {
  const staged = {
    name: 'Two stage',
    components: [
      node({
        type: 'stage',
        id: 'sustainer',
        children: [node({ type: 'bodytube', id: 'upper', length: 0.3, outerRadius: 0.012, thickness: 0.001 })],
      }),
      node({
        type: 'stage',
        id: 'booster',
        separationEvent: 'ejection',
        separationDelay: 0,
        children: [node({ type: 'bodytube', id: 'lower', length: 0.3, outerRadius: 0.012, thickness: 0.001 })],
      }),
    ],
  } as unknown as RocketTree;

  const boosterId = (tree: RocketTree): string => tree.components[1]!.id as string;

  const staging = [
    { id: 'cfg-a', name: 'As designed', motors: {} },
    {
      id: 'cfg-b',
      name: 'Late drop',
      motors: {},
      separations: { booster: { separationEvent: 'burnout', separationDelay: 3 } },
    },
  ];

  it('writes each configuration its own block, and reads them back apart', () => {
    const xml = exportOrk({ name: 'Two stage', tree: staged, configs: staging, activeConfigId: 'cfg-a' });
    const res = importOrk(xml);
    const booster = boosterId(res.tree);
    const a = res.configs.find((c) => c.id === 'cfg-a')!;
    const b = res.configs.find((c) => c.id === 'cfg-b')!;
    // cfg-a stages as designed, so it holds no override (as in desktop).
    expect(a.separations[booster]).toBeUndefined();
    expect(b.separations[booster]).toMatchObject({ separationEvent: 'burnout', separationDelay: 3 });
  });

  it('writes each configuration"s grounded stages, and reads them back', () => {
    const grounding = [
      { id: 'cfg-a', name: 'Both stages', motors: {} },
      { id: 'cfg-b', name: 'Sustainer only', motors: {}, grounded: ['booster'] },
    ];
    const xml = exportOrk({ name: 'Two stage', tree: staged, configs: grounding, activeConfigId: 'cfg-a' });
    // Stage number 0 is the sustainer, 1 the booster.
    expect(xml).toMatch(/<motorconfiguration configid="cfg-b"[\s\S]*?<stage number="1" active="false"\/>/);
    const res = importOrk(xml);
    const booster = boosterId(res.tree);
    expect(res.configs.find((c) => c.id === 'cfg-a')!.grounded).toEqual([]);
    expect(res.configs.find((c) => c.id === 'cfg-b')!.grounded).toEqual([booster]);
  });

  it('writes no block for a configuration that stages as designed, as AxialStageSaver does', () => {
    const xml = exportOrk({ name: 'Two stage', tree: staged, configs: staging, activeConfigId: 'cfg-a' });
    expect(xml).not.toContain('<separationconfiguration configid="cfg-a">');
    expect(xml).toContain('<separationconfiguration configid="cfg-b">');
    const first = importOrk(xml);
    const again = exportOrk({ name: 'Two stage', tree: first.tree, configs: first.configs, activeConfigId: 'cfg-a' });
    expect(again).not.toContain('<separationconfiguration configid="cfg-a">');
    expect(again).toContain('<separationconfiguration configid="cfg-b">');
  });

  it('survives a second trip, so saving one setup keeps the other"s staging', () => {
    const first = importOrk(exportOrk({ name: 'Two stage', tree: staged, configs: staging, activeConfigId: 'cfg-a' }));
    const again = exportOrk({ name: 'Two stage', tree: first.tree, configs: first.configs, activeConfigId: 'cfg-a' });
    const second = importOrk(again);
    const b = second.configs.find((c) => c.id === 'cfg-b')!;
    expect(b.separations[boosterId(second.tree)]).toMatchObject({ separationEvent: 'burnout', separationDelay: 3 });
  });
});

describe('per-configuration deployment through a .ork', () => {
  const xml = exportOrk({ name: 'Dual', tree, configs, activeConfigId: 'cfg-a' });

  it('writes the design values as the bare tags', () => {
    expect(xml).toContain('<deployevent>apogee</deployevent>');
  });

  it('writes the overriding configuration"s own block', () => {
    expect(xml).toContain('<deploymentconfiguration configid="cfg-b">');
    expect(xml).toMatch(/<deploymentconfiguration configid="cfg-b">[\s\S]*?<deployaltitude>150<\/deployaltitude>/);
  });

  it('writes no block for a configuration that overrides nothing, as RecoveryDeviceSaver does', () => {
    // Desktop reads a block repeating the defaults as an override.
    expect(xml).not.toContain('<deploymentconfiguration configid="cfg-a">');
    const first = importOrk(xml);
    const again = exportOrk({ name: 'Dual', tree: first.tree, configs: first.configs, activeConfigId: 'cfg-a' });
    expect(again).not.toContain('<deploymentconfiguration configid="cfg-a">');
    expect(again).toContain('<deploymentconfiguration configid="cfg-b">');
  });

  it('reads both back, each against its own configuration', () => {
    const res = importOrk(xml);
    const chute = chuteId(res.tree);
    const a = res.configs.find((c) => c.id === 'cfg-a')!;
    const b = res.configs.find((c) => c.id === 'cfg-b')!;
    expect(a.deployments[chute]).toBeUndefined();
    expect(res.tree.components[0]!.children![1]!.children![0]).toMatchObject({
      deployEvent: 'apogee',
      deployAltitude: 200,
    });
    expect(b.deployments[chute]).toMatchObject({ deployEvent: 'altitude', deployAltitude: 150, deployDelay: 2 });
  });

  it('survives a second trip, so opening one setup and saving keeps the other', () => {
    const first = importOrk(xml);
    const again = exportOrk({ name: 'Dual', tree: first.tree, configs: first.configs, activeConfigId: 'cfg-a' });
    const second = importOrk(again);
    const b = second.configs.find((c) => c.id === 'cfg-b')!;
    expect(b.deployments[chuteId(second.tree)]).toMatchObject({
      deployEvent: 'altitude',
      deployAltitude: 150,
      deployDelay: 2,
    });
  });

  it('writes a lone configuration"s override too, where there is no second row to compare against', () => {
    const solo = exportOrk({ name: 'Dual', tree, configs: [configs[1]!], activeConfigId: 'cfg-b' });
    expect(solo).toContain('<deploymentconfiguration configid="cfg-b">');
    const back = importOrk(solo);
    expect(back.configs[0]!.deployments[chuteId(back.tree)]).toMatchObject({ deployAltitude: 150 });
  });
});

describe('the lower stage separation deploy event at the .ork boundary', () => {
  // DocumentConfig.findEnum matches the enum name lower-cased with underscores removed.
  const lss = (deployments: Record<string, { deployEvent: string; deployAltitude?: number }>) => [
    { id: 'cfg-a', name: 'As designed', motors: {} },
    { id: 'cfg-b', name: 'Staged', motors: {}, deployments },
  ];
  const staged = (event: string) =>
    ({
      ...tree,
      components: [
        node({
          ...tree.components[0],
          children: [
            tree.components[0]!.children![0],
            node({
              ...tree.components[0]!.children![1],
              children: [node({ ...tree.components[0]!.children![1]!.children![0], deployEvent: event })],
            }),
          ],
        }),
      ],
    }) as unknown as RocketTree;

  it('writes the desktop spelling for the design value and a configuration override', () => {
    const xml = exportOrk({
      name: 'Dual',
      tree: staged('lower_stage_separation'),
      configs: lss({ main: { deployEvent: 'lower_stage_separation', deployAltitude: 321 } }),
      activeConfigId: 'cfg-a',
    });
    expect(xml).toContain('<deployevent>lowerstageseparation</deployevent>');
    expect(xml).toMatch(
      /<deploymentconfiguration configid="cfg-b">\s*<deployevent>lowerstageseparation<\/deployevent>/,
    );
    expect(xml).not.toContain('lower_stage_separation');
  });

  const respelled = (event: string) =>
    exportOrk({ name: 'Dual', tree: staged('apogee'), configs, activeConfigId: 'cfg-a' }).replaceAll(
      '<deployevent>apogee</deployevent>',
      `<deployevent>${event}</deployevent>`,
    );
  const chuteNode = (t: RocketTree): ComponentNode => {
    const id = chuteId(t);
    const stack = [...t.components];
    while (stack.length) {
      const n = stack.pop()!;
      if (n.id === id) return n;
      if (n.children) stack.push(...n.children);
    }
    throw new Error('no parachute');
  };

  it('reads the desktop spelling into the app event, on the design and per configuration', () => {
    const res = importOrk(respelled('lowerstageseparation'));
    const chute = chuteId(res.tree);
    expect(chuteNode(res.tree)['deployEvent']).toBe('lower_stage_separation');
    expect(res.configs.find((c) => c.id === 'cfg-a')!.deployments[chute]).toBeUndefined();
  });

  // `findEnum` strips the underscores from the name, not from the file text.
  it('refuses the underscored spelling, as desktop does', () => {
    const res = importOrk(respelled('lower_stage_separation'));
    expect(chuteNode(res.tree)['deployEvent']).toBeUndefined();
    expect(res.notes?.length).toBeGreaterThan(0);
  });
});
