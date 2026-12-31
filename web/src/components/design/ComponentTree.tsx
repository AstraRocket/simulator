import { byLabel } from '../common/byLabel';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useEngineStore } from '../../state/engineStore';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { ComponentNode, ComponentType, RocketTree } from '../../engine/types';
import { allowedChildren } from '../../tree/componentKinds';
import { findNode } from '../../tree/findParts';
import { ComponentExportButton } from './ComponentExportButton';
import { useUnits, type Units } from '../../prefs/useUnits';
import { partLabel } from '../../i18n/format';
import { isFinSet } from '../../tree/tubefins';
import { finCountOf } from '../../tree/nodeProps';
import { partGlyph } from './partGlyph';
import { Disclosure } from '../common/Disclosure';
import { toggled } from '../../services/app/collections';
import { collectNodes } from '../../tree/treeWalk';
import { useTreeNavigation, type TreeEdit } from './useTreeNavigation';
import { HiddenPartsNote, PartVisibilityToggle, type PartVisibility } from './PartVisibilityToggle';
import { isPartHidden } from './isPartHidden';
import { canIgnore, isIgnored } from '../../services/design/engineTree';
import type { PastePlace } from '../../services/design/clipboard';
import { dropMarkStyle, useTreeDrag, type DropMark } from './useTreeDrag';
import { TreeContextMenu } from './TreeContextMenu';
import { useTreeContextMenu } from './useTreeContextMenu';

const ADD_GROUPS: { group: string; items: ComponentType[] }[] = [
  { group: 'groupBody', items: ['nosecone', 'bodytube', 'transition'] },
  { group: 'groupFins', items: ['trapezoidfinset', 'ellipticalfinset', 'freeformfinset', 'tubefinset'] },
  { group: 'groupInner', items: ['innertube', 'tubecoupler', 'centeringring', 'bulkhead', 'engineblock'] },
  { group: 'groupRecovery', items: ['parachute', 'streamer', 'shockcord'] },
  { group: 'groupOther', items: ['launchlug', 'railbutton', 'masscomponent', 'fairing', 'protuberance'] },
  { group: 'groupAssembly', items: ['podset', 'parallelstage'] },
];

/** mmrocket-sim's parts, whose drag only the Astra engine flies: offered on Astra alone. */
const ASTRA_ONLY_PARTS: ReadonlySet<ComponentType> = new Set(['fairing', 'protuberance']);

// `treeitem`s, not `role="button"` rows: a button may not contain the expand toggle or export button.

// At module scope: the compiler lint reads a recursive arrow in a useMemo as a missing dependency.
function collectBranchIds(nodes: ComponentNode[]): string[] {
  return collectNodes(nodes, (n) => (n.children?.length ?? 0) > 0).map((n) => n.id as string);
}

const len = (u: Units, v: unknown): string | null =>
  typeof v === 'number' && Number.isFinite(v) ? `${u.fmtSym('length', v)}` : null;

const typeLabel = (type: string, t: TFunction): string => t(`part.${type}`, { defaultValue: type });

function detail(n: ComponentNode, t: TFunction, u: Units): string {
  const ty = n.type;
  if (ty === 'nosecone')
    return [typeof n.shape === 'string' ? t(`noseShape.${n.shape}`, { defaultValue: n.shape }) : null, len(u, n.length)]
      .filter(Boolean)
      .join(' · ');
  if (isFinSet(ty)) return t('tree.fins', { count: finCountOf(n) });
  if (ty === 'parachute') {
    const d = len(u, n.diameter);
    return d ? `⌀ ${d}` : '';
  }
  if (ty === 'streamer') return len(u, n.stripLength) ?? '';
  if (ty === 'masscomponent') return typeof n.mass === 'number' ? `${u.fmtSym('mass', n.mass)}` : '';
  if (ty === 'centeringring' || ty === 'bulkhead') {
    const d = len(u, (n.outerRadius as number) * 2);
    return d ? `⌀ ${d}` : '';
  }
  return len(u, n.length) ?? '';
}

function CollapseToggle({
  id,
  isCollapsed,
  onToggle,
}: {
  id: string | undefined;
  isCollapsed: boolean;
  onToggle: (id: string) => void;
}) {
  const { t } = useTranslation();
  if (!id) return <span className="w-6 shrink-0" aria-hidden />;
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onToggle(id);
      }}
      aria-label={isCollapsed ? t('tree.expand') : t('tree.collapse')}
      tabIndex={-1}
      className="w-6 shrink-0 text-center text-xl leading-none text-ink-faint hover:text-ink"
    >
      {isCollapsed ? '▸' : '▾'}
    </button>
  );
}

function Row({
  node,
  depth,
  selectedId,
  tabbableId,
  onSelect,
  collapsed,
  onToggleCollapse,
  visibility,
  ignoredAbove = false,
  drop,
  draggable,
}: {
  node: ComponentNode;
  depth: number;
  selectedId?: string | null;
  tabbableId?: string | null;
  onSelect?: (id: string) => void;
  collapsed: ReadonlySet<string>;
  onToggleCollapse: (id: string) => void;
  visibility?: PartVisibility;
  /** Inside an ignored part, so left out of every build with it. */
  ignoredAbove?: boolean;
  drop?: DropMark | null;
  draggable?: boolean;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const ownIgnored = canIgnore(node) && isIgnored(node);
  const ignored = ignoredAbove || ownIgnored;
  const { symbol, color } = partGlyph(node.type);
  const label = typeLabel(node.type, t);
  const name = partLabel(t, node);
  const isMount = node.motorMount === true;
  const det = detail(node, t, u);
  const id = typeof node.id === 'string' ? node.id : undefined;
  const selected = !!id && id === selectedId;
  const hasKids = (node.children?.length ?? 0) > 0;
  const isCollapsed = hasKids && !!id && collapsed.has(id);
  const selectable = !!id && !!onSelect;
  const rowTabIndex = selectable && id === tabbableId ? 0 : -1;
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected) rowRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);
  const rowControls = selectable
    ? {
        tabIndex: id === tabbableId ? 0 : -1,
        'data-tree-row': '1',
        'data-id': id,
        onClick: () => onSelect(id),
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
          // Keys on the row's own controls are theirs.
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(id);
          }
        },
      }
    : {};
  return (
    <>
      <div
        ref={rowRef}
        role="treeitem"
        aria-selected={selectable ? selected : undefined}
        aria-level={depth + 1}
        aria-expanded={hasKids && id ? !isCollapsed : undefined}
        data-haskids={hasKids && id ? '1' : undefined}
        data-collapsed={isCollapsed ? '1' : undefined}
        {...rowControls}
        draggable={draggable}
        className={`flex items-center gap-2 rounded-md py-1 pr-2 ${selectable ? 'cursor-pointer' : ''} ${
          selected ? 'bg-accent-600/25 ring-1 ring-inset ring-accent-500/50' : 'hover:bg-raised'
        }`}
        style={{ paddingLeft: 2 + depth * 16, boxShadow: dropMarkStyle(drop, id) }}
        title={label}
      >
        {hasKids ? (
          <CollapseToggle id={id} isCollapsed={isCollapsed} onToggle={onToggleCollapse} />
        ) : (
          <span className="w-6 shrink-0" aria-hidden />
        )}
        <span className="w-4 shrink-0 text-center text-xs leading-none" style={{ color }} aria-hidden>
          {symbol}
        </span>
        <RowName
          name={name}
          selected={selected}
          dim={isPartHidden(visibility, id)}
          ignored={ignored}
          ownIgnored={ownIgnored}
        />
        {isMount && (
          <span className="shrink-0 rounded bg-accent-500/15 px-1 text-[10px] font-medium text-accent-200">
            {t('tree.motorTag')}
          </span>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1 pl-2">
          {det && (
            <span className={`text-[11px] tabular-nums ${selected ? 'text-ink-muted' : 'text-ink-faint'}`}>{det}</span>
          )}
          <ComponentExportButton node={node} tabIndex={rowTabIndex} />
          <PartVisibilityToggle id={id} visibility={visibility} tabIndex={rowTabIndex} />
        </div>
      </div>
      {!isCollapsed &&
        node.children?.map((c, i) => (
          <Row
            key={c.id ?? `${c.type}-${i}`}
            node={c}
            depth={depth + 1}
            selectedId={selectedId}
            tabbableId={tabbableId}
            onSelect={onSelect}
            collapsed={collapsed}
            onToggleCollapse={onToggleCollapse}
            visibility={visibility}
            ignoredAbove={ignored}
            drop={drop}
            draggable={draggable}
          />
        ))}
    </>
  );
}

/** Struck through inside an ignored part; the tag marks only the part that was ignored, the rest say so to a screen reader. */
function RowName({
  name,
  selected,
  dim,
  ignored,
  ownIgnored,
}: {
  name: string;
  selected: boolean;
  dim: boolean;
  ignored: boolean;
  ownIgnored: boolean;
}) {
  const { t } = useTranslation();
  return (
    <>
      <span
        className={`truncate text-sm ${selected ? 'text-accent-200' : 'text-ink'} ${ignored ? 'line-through' : ''}`}
        style={dim || ignored ? { opacity: 0.5 } : undefined}
      >
        {name}
      </span>
      {ownIgnored && (
        <span
          title={t('prop.ignoreHint')}
          className="shrink-0 rounded bg-warn-500/15 px-1 text-[10px] font-medium text-warn-300"
        >
          {t('tree.ignoredTag')}
        </span>
      )}
      {ignored && !ownIgnored && <span className="sr-only">{t('tree.ignoredInside')}</span>}
    </>
  );
}

function TreeToolbar({
  selectedNode,
  onAdd,
  onScale,
  onAddStage,
}: {
  selectedNode: ComponentNode | null;
  onAdd?: (type: ComponentType) => void;
  onScale?: () => void;
  onAddStage?: () => void;
}) {
  const { t } = useTranslation();
  const parentType = selectedNode?.type ?? 'stage';
  const parentLabel = typeLabel(parentType, t);
  const onAstra = useEngineStore((s) => s.backend) === 'astra';
  const allowed = new Set<ComponentType>(
    allowedChildren(parentType).filter((ty) => onAstra || !ASTRA_ONLY_PARTS.has(ty)),
  );
  const groups = ADD_GROUPS.map((g) => ({ group: g.group, items: g.items.filter((ty) => allowed.has(ty)) })).filter(
    (g) => g.items.length > 0,
  );
  if (!onAdd && !onAddStage && !onScale) return null;
  // Equal columns, as wide as the longest label. A pane too narrow for that gives up equal widths before it cuts a label.
  return (
    <div className="mb-2 grid w-fit max-w-full auto-cols-[1fr] grid-flow-col gap-1.5">
      {onAddStage && (
        <button
          onClick={onAddStage}
          title={t('tree.addStageTitle')}
          className="h-7 whitespace-nowrap rounded-md bg-raised px-1.5 text-xs font-medium text-accent-300 ring-1 ring-line/10 hover:bg-elevated"
        >
          {t('tree.addStage')}
        </button>
      )}
      {onAdd && (
        <div className="relative h-7">
          {/* Sizes the column: a select is as wide as its longest option, not its label. */}
          <span aria-hidden className="invisible block whitespace-nowrap pl-2.5 pr-6.5 text-xs font-medium">
            {t('tree.add')}
          </span>
          <select
            value=""
            disabled={groups.length === 0}
            onChange={(e) => {
              const v = e.target.value as ComponentType;
              if (v) onAdd(v);
              e.currentTarget.value = '';
            }}
            className="absolute inset-0 h-7 w-full rounded-md bg-raised px-1.5 text-xs font-medium text-accent-300 ring-1 ring-line/10 focus:outline-none focus:ring-accent-500 disabled:text-ink-dim"
            title={
              groups.length ? t('tree.canHost', { parent: parentLabel }) : t('tree.cantHost', { parent: parentLabel })
            }
          >
            <option value="">{t('tree.add')}</option>
            {groups.map((g) => (
              <optgroup key={g.group} label={t(`tree.${g.group}`)}>
                {byLabel(g.items, (ty) => typeLabel(ty, t)).map(([ty, text]) => (
                  <option key={ty} value={ty}>
                    {text}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}
      {onScale && (
        <button
          onClick={onScale}
          title={t('scale.title')}
          className="h-7 whitespace-nowrap rounded-md bg-raised px-1.5 text-xs font-medium text-accent-300 ring-1 ring-line/10 hover:bg-elevated"
        >
          {t('tree.scale')}
        </button>
      )}
    </div>
  );
}

function TreeHeader({
  listOpen,
  onToggleList,
  selectedName,
  hasBranches,
  allCollapsed,
  toggleAll,
}: {
  listOpen: boolean;
  onToggleList: () => void;
  selectedName: string | null;
  hasBranches: boolean;
  allCollapsed: boolean;
  toggleAll: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="mb-2 flex min-w-0 items-center gap-1.5">
      <Disclosure
        open={listOpen}
        onToggle={onToggleList}
        title={listOpen ? t('tree.collapseTree') : t('tree.expandTree')}
        label={t('tree.components')}
        after={
          !listOpen &&
          selectedName && <span className="truncate text-xs font-medium text-accent-300">· {selectedName}</span>
        }
      />
      {listOpen && hasBranches && (
        <button
          onClick={toggleAll}
          title={allCollapsed ? t('tree.expandAll') : t('tree.collapseAll')}
          aria-label={allCollapsed ? t('tree.expandAll') : t('tree.collapseAll')}
          className="rounded px-1 text-xl leading-none text-ink-faint hover:bg-raised hover:text-ink"
        >
          {allCollapsed ? '⊞' : '⊟'}
        </button>
      )}
    </div>
  );
}

export function ComponentTree({
  tree,
  selectedId,
  onSelect,
  onAdd,
  onScale,
  onAddStage,
  edit,
  visibility,
  onMove,
}: {
  tree: RocketTree;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onAdd?: (type: ComponentType) => void;
  onScale?: () => void;
  onAddStage?: () => void;
  edit?: TreeEdit;
  visibility?: PartVisibility;
  /** Turns on dragging rows to move a part with everything inside it. */
  onMove?: (id: string, place: PastePlace) => void;
}) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const toggleCollapse = (id: string) => setCollapsed((prev) => toggled(prev, id));
  const branchIds = useMemo(() => collectBranchIds(tree.components), [tree.components]);
  const allCollapsed = branchIds.length > 0 && branchIds.every((id) => collapsed.has(id));
  const toggleAll = () => setCollapsed(allCollapsed ? new Set() : new Set(branchIds));
  const { listRef, tabbableId, onTreeFocus, onTreeBlur, onTreeKeyDown } = useTreeNavigation({
    components: tree.components,
    selectedId,
    selectable: !!onSelect,
    collapsed,
    toggleCollapse,
    edit,
  });

  const { mark, handlers: dragHandlers } = useTreeDrag(
    tree,
    onMove &&
      ((id, place, at) => {
        // Opened, so the part is seen landing inside.
        if (at.zone === 'inside' && collapsed.has(at.id)) toggleCollapse(at.id);
        onMove(id, place);
      }),
  );

  const menu = useTreeContextMenu(!!edit, onSelect);
  const menuNode = menu.at ? findNode(tree, menu.at.id) : null;

  const [listOpen, setListOpen] = useState(true);
  const selectedNode = selectedId ? findNode(tree, selectedId) : null;
  const selectedName = selectedNode ? partLabel(t, selectedNode) : null;

  return (
    <section className="rounded-xl bg-surface p-2 ring-1 ring-line/10">
      <TreeToolbar selectedNode={selectedNode} onAdd={onAdd} onScale={onScale} onAddStage={onAddStage} />
      <TreeHeader
        listOpen={listOpen}
        onToggleList={() => setListOpen((o) => !o)}
        selectedName={selectedName}
        hasBranches={branchIds.length > 0}
        allCollapsed={allCollapsed}
        toggleAll={toggleAll}
      />
      {listOpen && (
        <div // eslint-disable-line jsx-a11y-x/interactive-supports-focus -- roving tabindex: the selected row is the tab stop, as in the ARIA tree pattern, so the container is not
          ref={listRef}
          role="tree"
          aria-label={t('tree.components')}
          onKeyDown={onTreeKeyDown}
          onFocus={onTreeFocus}
          onBlur={onTreeBlur}
          {...dragHandlers}
          {...menu.handlers}
          className="border-l border-line/5"
        >
          {tree.components.length ? (
            tree.components.map((c, i) => (
              <Row
                key={(c.id as string) ?? `${c.type}-${i}`}
                node={c}
                depth={0}
                selectedId={selectedId}
                tabbableId={tabbableId}
                onSelect={onSelect}
                collapsed={collapsed}
                onToggleCollapse={toggleCollapse}
                visibility={visibility}
                drop={mark}
                draggable={!!onMove}
              />
            ))
          ) : (
            <p className="px-2 py-1 text-sm text-ink-faint">{t('tree.noComponents')}</p>
          )}
        </div>
      )}
      {edit && menu.at && menuNode && (
        <TreeContextMenu
          key={`${menu.at.id}:${menu.at.x}:${menu.at.y}`}
          at={menu.at}
          commands={edit.at?.(menu.at.id) ?? edit}
          label={partLabel(t, menuNode)}
          onClose={menu.close}
          returnRef={menu.returnRef}
        />
      )}
      {visibility && <HiddenPartsNote visibility={visibility} />}
    </section>
  );
}
