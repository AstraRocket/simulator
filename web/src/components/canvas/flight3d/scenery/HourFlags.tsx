import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import type { GroundPoint } from '../../../../services/flight/groundTrack';
import { HOUR_COLORS } from '../../../common/map/hazardStyle';
import { hourSpread, type HourMark } from '../../../common/map/hourMarks';
import { polesClear } from './polesClear';

// Pixels of the pictures, drawn at about twice their size on screen.
const TAG = { width: 168, height: 40 };
const POLE = { width: 7, height: 4 };
const DOT = 18;
// A sprite's size per pixel of its picture, the same on screen from any distance.
const SCALE = 0.00063;
const SHORTEST = 46 * SCALE;
const GAP = 6 * SCALE;
const ABOVE_GROUND = 20;
const FOOT = new THREE.Vector2(0.5, 0);
const MIDDLE = new THREE.Vector2(0.5, 0.5);
const DASHES = 60;

function picture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture | null {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function flagPictures({ label, flown }: HourMark) {
  const color = flown ? HOUR_COLORS.flown : HOUR_COLORS.line;
  const tag = picture(TAG.width, TAG.height, (ctx) => {
    ctx.fillStyle = HOUR_COLORS.tag;
    ctx.fillRect(0, 0, TAG.width, TAG.height);
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, TAG.width - 3, TAG.height - 3);
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, TAG.width / 2, TAG.height / 2 + 1, TAG.width - 12);
  });
  const pole = picture(POLE.width, POLE.height, (ctx) => {
    ctx.fillStyle = HOUR_COLORS.casing;
    ctx.fillRect(0, 0, POLE.width, POLE.height);
    ctx.fillStyle = color;
    ctx.fillRect(2, 0, POLE.width - 4, POLE.height);
  });
  const dot = picture(DOT, DOT, (ctx) => {
    for (const [ink, radius] of [
      [HOUR_COLORS.casing, DOT / 2],
      [color, DOT / 2 - 3],
    ] as const) {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(DOT / 2, DOT / 2, radius, 0, 2 * Math.PI);
      ctx.fill();
    }
  });
  return { tag, pole, dot };
}

const at = new THREE.Vector3();

/** Where each forecast hour lands, and the outline around them, seen through the hills. */
export function HourFlags({
  marks,
  heightAt,
  unitsPerMeter: s,
}: {
  marks: readonly HourMark[];
  heightAt: (east: number, north: number) => number;
  unitsPerMeter: number;
}) {
  const pictures = useMemo(() => marks.map(flagPictures), [marks]);
  useEffect(
    () => () => {
      for (const p of pictures) for (const texture of Object.values(p)) texture?.dispose();
    },
    [pictures],
  );
  const { feet, outline } = useMemo(() => {
    const on = (p: GroundPoint) => new THREE.Vector3(p.east * s, heightAt(p.east, p.north) * s, -p.north * s);
    const ring = hourSpread(marks).map(on);
    return { feet: marks.map((m) => on(m.at)), outline: ring.length ? [...ring, ring[0]!] : null };
  }, [marks, heightAt, s]);
  const dash = useMemo(() => {
    const around = outline?.reduce((sum, p, i) => sum + (i ? p.distanceTo(outline[i - 1]!) : 0), 0) ?? 0;
    return Math.max(around / DASHES / 2, 1e-6);
  }, [outline]);

  const poles = useRef<(THREE.Sprite | null)[]>([]);
  const tags = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(({ camera }) => {
    // Across and up the view, in a sprite's own measure of size.
    const across = camera.projectionMatrix.elements[0];
    const up = camera.projectionMatrix.elements[5];
    const seen = feet.map((foot) => {
      at.copy(foot).project(camera);
      return { x: at.x / across, y: at.y / up };
    });
    const heights = polesClear(seen, TAG.width * SCALE + GAP, TAG.height * SCALE + GAP, SHORTEST);
    heights.forEach((height, i) => {
      poles.current[i]?.scale.set(POLE.width * SCALE, height, 1);
      // Below its own foot by the pole, so the tag stands on top of it.
      tags.current[i]?.center.set(0.5, -height / (TAG.height * SCALE));
    });
  });

  const look = { sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true } as const;
  const flat = { toneMapped: false, fog: false } as const;
  return (
    <>
      {outline && (
        <>
          <Line
            points={outline}
            color={HOUR_COLORS.casing}
            lineWidth={4}
            transparent
            opacity={0.55}
            depthTest={false}
            renderOrder={ABOVE_GROUND}
          />
          <Line
            points={outline}
            color={HOUR_COLORS.line}
            lineWidth={2}
            dashed
            dashSize={dash}
            gapSize={dash}
            transparent
            depthTest={false}
            renderOrder={ABOVE_GROUND + 1}
          />
        </>
      )}
      {marks.map((m, i) => (
        <group key={m.label} position={feet[i]}>
          <sprite
            ref={(el) => {
              poles.current[i] = el;
            }}
            center={FOOT}
            renderOrder={ABOVE_GROUND + 2}
          >
            <spriteMaterial map={pictures[i]?.pole} {...look} {...flat} />
          </sprite>
          <sprite center={MIDDLE} scale={[DOT * SCALE, DOT * SCALE, 1]} renderOrder={ABOVE_GROUND + 3}>
            <spriteMaterial map={pictures[i]?.dot} {...look} {...flat} />
          </sprite>
          <sprite
            ref={(el) => {
              tags.current[i] = el;
            }}
            scale={[TAG.width * SCALE, TAG.height * SCALE, 1]}
            renderOrder={ABOVE_GROUND + 4}
          >
            <spriteMaterial map={pictures[i]?.tag} {...look} {...flat} />
          </sprite>
        </group>
      ))}
    </>
  );
}
