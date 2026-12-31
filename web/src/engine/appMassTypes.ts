import type { ComponentNode, RocketTree } from './types';

/** A mass object's type the app adds to the kernel's own: the design's shear pins. Both engines refuse the name. */
export const SHEAR_PIN_TYPE = 'shearpin';

const PLAIN_TYPE = 'masscomponent';

const isNode = (n: unknown): n is ComponentNode => typeof n === 'object' && n !== null && !Array.isArray(n);
const hasAppType = (nodes: unknown): boolean =>
  Array.isArray(nodes) &&
  nodes.every(isNode) &&
  nodes.some((n) => n['massComponentType'] === SHEAR_PIN_TYPE || hasAppType(n.children));

const plain = (nodes: readonly ComponentNode[]): ComponentNode[] =>
  nodes.map((n) => {
    const out: ComponentNode = n['massComponentType'] === SHEAR_PIN_TYPE ? { ...n, massComponentType: PLAIN_TYPE } : n;
    return Array.isArray(out.children) && out.children.every(isNode) ? { ...out, children: plain(out.children) } : out;
  });

/**
 * The tree as an engine builds it: a shear pin object is a plain mass component, flown for its mass alone. The same
 * tree when there is none.
 */
export function withEngineMassTypes(tree: RocketTree): RocketTree {
  return hasAppType(tree.components) ? { ...tree, components: plain(tree.components) } : tree;
}
