import { useMemo, useRef, useState } from 'react';
import type { RocketTree, StaticInfo } from '../../../engine/types';
import { computeSchematicLayout } from './schematicLayout';
import { type MotorDims } from '../../../tree/partExtent';
import { buildSchematicShapes } from './schematicShapes';
import { SchematicDefs } from './SchematicDefs';
import { StabilityOverlay } from './SchematicOverlay';
import { useElementResize } from '../../common/useElementResize';
import { useSchematicLabels } from './useSchematicLabels';

const NO_RULERS = { top: false, bottom: false, left: false, right: false };
const noHover = () => {};

export function SchematicPreview({
  tree,
  info,
  motors,
  maxHeight = 150,
}: {
  tree: RocketTree;
  info: StaticInfo | null;
  motors?: MotorDims;
  /** px */
  maxHeight?: number;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(360);
  useElementResize(wrapRef, (_r, el) => {
    if (el.clientWidth > 0) setCw(el.clientWidth);
  });

  const layout = useMemo(
    () => computeSchematicLayout(tree, info, { chPx: 0, cw, maxHeight, rulers: NO_RULERS }),
    [tree, info, cw, maxHeight],
  );
  const { chain, vHalf, w, h, scale, ctx } = layout;
  const { uid, partName, typeTag } = useSchematicLabels();
  const { shapes, overlay, wires, clipDefs } = useMemo(
    () =>
      buildSchematicShapes({ chain, ctx, scale, w, h, roll: 0, uid, motors, setHoverId: noHover, partName, typeTag }),
    [chain, ctx, scale, w, h, uid, motors, partName, typeTag],
  );

  return (
    <div ref={wrapRef}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        aria-hidden
        pointerEvents="none"
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <SchematicDefs clipDefs={clipDefs} />
        {shapes}
        {overlay}
        {wires}
        <StabilityOverlay info={info} showMarkers ctx={ctx} scale={scale} vHalf={vHalf} w={w} h={h} />
      </svg>
    </div>
  );
}
