// The cleanup writes both ends of a fairing that has the older single shape (withFairingEnds), and the app reads the
// two keys alone (fairingEnds); the kernel reads all three when it builds the fairing it flies. For every combination
// of the three keys, the cleanup must leave the ends astra flies as they were, and the app must read those ends, so
// the panel, the drawing and the saved file show what astra flies.
import { beforeAll, describe, expect, it } from 'vitest';
import type { ComponentNode } from '../../src/engine/types';
import { astraHelpers } from '../../src/engine/astra/design';
import type { AstraKernel } from '../../src/engine/astra/kernel';
import type { RocketTree } from '../../src/engine/types';
import { fairingEnds, withFairingEnds } from '../../src/tree/fairingEnds';
import { sharedAstraKernel } from '../testing/astraKernel';

/** Each key absent, each shape, and values that are not a shape. */
const VALUES: unknown[] = [undefined, 'streamlined', 'halfround', 'box', 'cone', 'Box', '', 3, null];
const KEYS = ['fairingShape', 'fairingForeShape', 'fairingAftShape'] as const;

function* nodes(): Generator<ComponentNode> {
  for (const legacy of VALUES) {
    for (const fore of VALUES) {
      for (const aft of VALUES) {
        const node: Record<string, unknown> = { type: 'fairing', id: 'f' };
        [legacy, fore, aft].forEach((v, i) => {
          if (v !== undefined) node[KEYS[i]!] = v;
        });
        yield node as ComponentNode;
      }
    }
  }
}

describe("a fairing's ends", () => {
  let kernel: AstraKernel;
  beforeAll(async () => {
    kernel = await sharedAstraKernel();
  });

  it("read in the app as astra's kernel flies them, once cleaned, for every combination of the three keys", () => {
    let count = 0;
    for (const node of nodes()) {
      const flown = astraHelpers.fairingEnds(kernel, node);
      const tree: RocketTree = { name: '', components: [node] };
      const cleaned = withFairingEnds(tree).components[0]!;
      expect(cleaned['fairingShape'], JSON.stringify(node)).toBeUndefined();
      expect(astraHelpers.fairingEnds(kernel, cleaned), JSON.stringify(node)).toEqual(flown);
      expect(fairingEnds(cleaned), JSON.stringify(node)).toEqual(flown);
      count++;
    }
    expect(count).toBe(VALUES.length ** 3);
  });
});
