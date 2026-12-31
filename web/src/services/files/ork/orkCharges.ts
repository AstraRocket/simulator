import type { ComponentNode, RocketTree } from '../../../engine/types';
import {
  CHARGE_ALTIMETER_KEY,
  CHARGE_DEVICE_KEY,
  CHARGE_ORDER_KEY,
  CHARGE_ROLE_KEY,
  CHARGE_TYPE,
  CHARGE_UNLINKED,
  isChargeOrder,
  isChargeRole,
} from '../../flight/recoveryCharges';
import { CHARGE_LINK_TAG } from './appTags';
import { childEl, childText, leaf, type XmlLine } from './xmlLines';

/**
 * A deployment charge's links, inside its `<masscomponent>`. Part ids are fresh on every save and load, so the file
 * names the two parts by the `<id>` each got in this file:
 *
 *   <chargelink>
 *     <order>primary</order> <role>drogue</role> <device>(the recovery device's id)</device>
 *     <altimeter>(the altimeter's id)</altimeter>
 *   </chargelink>
 *
 * `<role>` is the charge's drogue or main tag, left out for an untagged charge. `<altimeter>` is left out for a charge wired to none, and `<device>` is empty for a charge taken off its bay by
 * hand. Desktop OpenRocket skips the element.
 */
export function chargeLinkXml(node: ComponentNode, fileId: (nodeId: string | undefined) => string): XmlLine[] {
  const order = node[CHARGE_ORDER_KEY];
  const device = node[CHARGE_DEVICE_KEY];
  const altimeter = node[CHARGE_ALTIMETER_KEY];
  const role = node[CHARGE_ROLE_KEY];
  // A charge marked primary or backup with no device yet keeps its mark: an empty device.
  if (node['massComponentType'] !== CHARGE_TYPE || !isChargeOrder(order)) return [];
  return [
    [0, `<${CHARGE_LINK_TAG}>`],
    leaf(1, 'order', order),
    ...(isChargeRole(role) ? [leaf(1, 'role', role)] : []),
    leaf(1, 'device', typeof device !== 'string' || device === CHARGE_UNLINKED ? '' : fileId(device)),
    ...(typeof altimeter === 'string' ? [leaf(1, 'altimeter', fileId(altimeter))] : []),
    [0, `</${CHARGE_LINK_TAG}>`],
  ];
}

// mmrocket-sim writes the same two links as attributes on the charge's <name>, the device by its <id> too.
const THEIR_ORDER = 'mmrsim-charge-role';
const THEIR_DEVICE = 'mmrsim-charge-device';

/** Onto the node as the file has them: the two ids are still the file's, until `resolveChargeLinks`. */
export function readChargeLink(el: Element, node: ComponentNode): void {
  const link = childEl(el, CHARGE_LINK_TAG);
  const name = childEl(el, 'name');
  const order = (link ? childText(link, 'order') : name?.getAttribute(THEIR_ORDER))?.trim();
  const device = (link ? childText(link, 'device') : name?.getAttribute(THEIR_DEVICE))?.trim();
  if (!isChargeOrder(order) || (!device && !link)) return;
  node[CHARGE_ORDER_KEY] = order;
  node[CHARGE_DEVICE_KEY] = device || CHARGE_UNLINKED;
  const role = link ? childText(link, 'role')?.trim().toLowerCase() : undefined;
  if (isChargeRole(role)) node[CHARGE_ROLE_KEY] = role;
  const altimeter = link ? childText(link, 'altimeter')?.trim() : undefined;
  if (altimeter) node[CHARGE_ALTIMETER_KEY] = altimeter;
}

/** Turns each charge's file ids into the parts' ids. A charge whose device the file does not have loses its links. */
export function resolveChargeLinks(tree: RocketTree, fileIds: ReadonlyMap<string, string>): RocketTree {
  let changed = false;
  const visit = (nodes: readonly ComponentNode[]): ComponentNode[] =>
    nodes.map((c) => {
      let node = c;
      const device = c[CHARGE_DEVICE_KEY];
      if (c.type === 'masscomponent' && typeof device === 'string' && device !== CHARGE_UNLINKED) {
        changed = true;
        const { [CHARGE_ORDER_KEY]: order, [CHARGE_DEVICE_KEY]: _d, [CHARGE_ALTIMETER_KEY]: altimeter, ...rest } = c;
        const deviceId = fileIds.get(device);
        const altimeterId = typeof altimeter === 'string' ? fileIds.get(altimeter) : undefined;
        node = deviceId
          ? {
              ...rest,
              massComponentType: CHARGE_TYPE,
              [CHARGE_ORDER_KEY]: order,
              [CHARGE_DEVICE_KEY]: deviceId,
              ...(altimeterId ? { [CHARGE_ALTIMETER_KEY]: altimeterId } : {}),
            }
          : rest;
      }
      if (!node.children) return node;
      return { ...node, children: visit(node.children) };
    });
  const components = visit(tree.components);
  return changed ? { ...tree, components } : tree;
}
