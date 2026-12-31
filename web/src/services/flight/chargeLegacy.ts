import type { ComponentNode, RocketTree } from '../../engine/types';
import { stageNodes, walkNodes } from '../../tree/treeWalk';
import { recoveryDevices } from '../../tree/findParts';
import { BAY_PARTS } from './ejectionBay';
import {
  withChargeRoles,
  bayDevice,
  CHARGE_DEVICE_KEY,
  CHARGE_ORDER_KEY,
  CHARGE_TYPE,
  deviceRoles,
  type ChargeRole,
} from './recoveryCharges';

/**
 * Designs saved before charges carried their links told a charge by its name ("Drogue backup charge"). This reads such
 * a name on load, for a mass object with no link yet, and writes the links, after which the name is only a label.
 * Nothing else reads a name.
 */
export function parseChargeName(name: string, isChargeType = false): { role: ChargeRole; backup: boolean } | null {
  const s = name.toLowerCase();
  if (!isChargeType && !/charge/.test(s)) return null;
  const role = /drogue/.test(s) ? 'drogue' : /main/.test(s) ? 'main' : null;
  return role ? { role, backup: /backup/.test(s) } : null;
}

/** The device a named charge belongs to: the one of its role that opens its tube, else the stage's first of that role. */
function deviceFor(tree: RocketTree, tubeId: string, role: ChargeRole): string | null {
  const inBay = bayDevice(tree, tubeId, role);
  if (inBay) return inBay;
  const roles = deviceRoles(tree);
  for (const stage of stageNodes(tree)) {
    if (![...walkNodes(stage.children ?? [])].some((n) => n.id === tubeId)) continue;
    for (const d of recoveryDevices(tree, stage.id as string)) {
      if (typeof d.id === 'string' && roles.get(d.id) === role) return d.id;
    }
  }
  return null;
}

/** Links every charge that has only a name, and tags each linked charge with its device's role. The same tree when nothing changes. */
export function linkNamedCharges(tree: RocketTree): RocketTree {
  let changed = false;
  const visit = (nodes: readonly ComponentNode[], tube: ComponentNode | null): ComponentNode[] =>
    nodes.map((c) => {
      let node = c;
      if (tube?.id && c.type === 'masscomponent' && typeof c.name === 'string' && c[CHARGE_DEVICE_KEY] === undefined) {
        const parsed = parseChargeName(c.name, c['massComponentType'] === CHARGE_TYPE);
        const deviceId = parsed ? deviceFor(tree, tube.id, parsed.role) : null;
        if (parsed && deviceId) {
          changed = true;
          node = {
            ...c,
            massComponentType: CHARGE_TYPE,
            [CHARGE_ORDER_KEY]: parsed.backup ? 'backup' : 'primary',
            [CHARGE_DEVICE_KEY]: deviceId,
          };
        }
      }
      if (!node.children) return node;
      const before = node.children;
      const children = visit(before, BAY_PARTS.has(node.type) ? node : tube);
      return children.some((x, i) => x !== before[i]) ? { ...node, children } : node;
    });
  const components = visit(tree.components, null);
  return withChargeRoles(changed ? { ...tree, components } : tree);
}
