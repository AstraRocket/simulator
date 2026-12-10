// mmrocket-sim's drag bump (`protuberance`) on the OpenRocket backends, which do not fly it. Astra flies it and the
// fairing itself (engine-astra/kernel/src/front/attachments.rs); the OpenRocket backends build a fairing as its mass.
import type { ComponentNode, RocketTree } from './types';

const isNode = (n: unknown): n is ComponentNode => typeof n === 'object' && n !== null && !Array.isArray(n);

function hasProtuberance(nodes: unknown): boolean {
  return (
    Array.isArray(nodes) && nodes.some((n) => isNode(n) && (n.type === 'protuberance' || hasProtuberance(n.children)))
  );
}

/** The tree as the OpenRocket backends build it: no protuberance, which only astra flies. */
export function withoutProtuberances(tree: RocketTree): RocketTree {
  if (!hasProtuberance(tree.components)) return tree;
  const strip = (nodes: ComponentNode[]): ComponentNode[] =>
    nodes
      .filter((n) => !isNode(n) || n.type !== 'protuberance')
      .map((n) => (isNode(n) && Array.isArray(n.children) ? { ...n, children: strip(n.children) } : n));
  return { ...tree, components: strip(tree.components) };
}
