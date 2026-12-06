import type { ComponentNode, RocketTree } from './types';

/** The Design tab's "no RASAero fin section": the engines and the .ork know a section only by its name. */
export const NO_AIRFOIL_SECTION = 'none';

// Only a well-formed list is walked: anything else reaches the engines as it is, which refuse it in their own words.
const isNode = (n: unknown): n is ComponentNode => typeof n === 'object' && n !== null && !Array.isArray(n);
const hasNone = (nodes: unknown): boolean =>
  Array.isArray(nodes) &&
  nodes.every(isNode) &&
  nodes.some((n) => n['airfoilSection'] === NO_AIRFOIL_SECTION || hasNone(n.children));

function strip(nodes: readonly ComponentNode[]): ComponentNode[] {
  return nodes.map((n) => {
    const { airfoilSection, children, ...rest } = n;
    const out: ComponentNode = { ...rest };
    if (airfoilSection !== undefined && airfoilSection !== NO_AIRFOIL_SECTION) out['airfoilSection'] = airfoilSection;
    if (Array.isArray(children) && children.every(isNode)) out.children = strip(children);
    else if (children !== undefined) out.children = children;
    return out;
  });
}

/**
 * The tree as an engine builds it: a fin set whose section is `none` has none, as an absent key reads. Both engines
 * refuse a section name they do not know, so a stored `none` must not reach them. The same tree when there is none.
 */
export function withoutNoneSections(tree: RocketTree): RocketTree {
  return hasNone(tree.components) ? { ...tree, components: strip(tree.components) } : tree;
}
