// The app reads a fairing's ends with its own copy of astra's reader (tree/fairingEnds.ts), synchronously, on either
// engine; the kernel reads them when it builds the fairing it flies. The two must agree on every combination of the
// three keys, so the panel, the drawing and the saved file show the ends astra flies.
import { beforeAll, describe, expect, it } from 'vitest';
import type { ComponentNode } from '../../src/engine/types';
import { astraHelpers } from '../../src/engine/vendor/astra/design';
import type { AstraKernel } from '../../src/engine/vendor/astra/kernel';
import { fairingEnds } from '../../src/tree/fairingEnds';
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

  it("read the same in the app as in astra's kernel, for every combination of the three keys", () => {
    let count = 0;
    for (const node of nodes()) {
      expect(fairingEnds(node), JSON.stringify(node)).toEqual(astraHelpers.fairingEnds(kernel, node));
      count++;
    }
    expect(count).toBe(VALUES.length ** 3);
  });
});
