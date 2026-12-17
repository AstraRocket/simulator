import * as THREE from 'three';
import type { HazardMap } from '../../../../services/altimeterCloud/landingHazards';
import type { GroundPoint } from '../../../../services/flight/groundTrack';
import type { LandingZone } from '../../../../services/landing/landingZones';
import { ZONE_COLORS } from '../../../common/map/hazardStyle';
import { paintHazards } from '../../../common/map/paintHazards';

/** A square picture laid on the ground: its middle in meters from the pad, and half its side. */
export interface Decal {
  texture: THREE.Texture;
  center: GroundPoint;
  halfM: number;
}

const HAZARD_PX = 512;
const ZONE_PX = 1024;
// Pixels, the smallest share heaviest, as on the flat map.
const LINE_PX = [26, 21, 17];
const CASING_PX = 7;
const DOT_PX = 6;
/** Of each zone, so they add up toward the middle and the hazards under them still show. */
const FILL_OPACITY = 0.27;

function decal(canvas: HTMLCanvasElement, center: GroundPoint, halfM: number): Decal {
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  // Or the clear pixels' black bleeds into the edges.
  texture.premultiplyAlpha = true;
  texture.anisotropy = 8;
  return { texture, center, halfM };
}

/** A zone's outline, whatever made it. */
export type ZoneLines = Pick<LandingZone, 'lines'>;

export function hazardDecal(map: HazardMap): Decal | null {
  const canvas = paintHazards(map, map.center, map.halfM, HAZARD_PX);
  return canvas && decal(canvas, map.center, map.halfM);
}

/** Where a line due east at `north` is inside the zone, as pairs of easts; the zone may be in several pieces. */
export function zoneSpans(zone: ZoneLines, north: number): [from: number, to: number][] {
  const cuts = zone.lines
    .filter(([a, b]) => a.north > north !== b.north > north)
    .map(([a, b]) => a.east + ((north - a.north) / (b.north - a.north)) * (b.east - a.east))
    .sort((p, q) => p - q);
  return Array.from({ length: Math.floor(cuts.length / 2) }, (_, i) => [cuts[2 * i]!, cuts[2 * i + 1]!]);
}

export function zoneDecal(zones: readonly ZoneLines[], landings: readonly GroundPoint[]): Decal | null {
  const all = [...zones.flatMap((z) => z.lines.flat()), ...landings];
  if (!all.length) return null;
  const box = new THREE.Box2().setFromPoints(all.map((p) => new THREE.Vector2(p.east, p.north)));
  const middle = box.getCenter(new THREE.Vector2());
  const size = box.getSize(new THREE.Vector2());
  const center = { east: middle.x, north: middle.y };
  const halfM = Math.max(size.x, size.y, 10) * 0.56;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ZONE_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const px = ZONE_PX / (2 * halfM);
  const x = (p: GroundPoint) => (p.east - center.east + halfM) * px;
  const y = (p: GroundPoint) => (center.north + halfM - p.north) * px;
  ctx.fillStyle = ZONE_COLORS.line;
  ctx.globalAlpha = FILL_OPACITY;
  for (const z of zones) {
    for (let row = 0; row < ZONE_PX; row++) {
      for (const [from, to] of zoneSpans(z, center.north + halfM - (row + 0.5) / px)) {
        ctx.fillRect((from - center.east + halfM) * px, row, (to - from) * px, 1);
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  const stroke = (color: string, extra: number) => {
    ctx.strokeStyle = color;
    zones.forEach((z, i) => {
      ctx.lineWidth = (LINE_PX[i] ?? 5) + extra;
      ctx.beginPath();
      for (const [a, b] of z.lines) {
        ctx.moveTo(x(a), y(a));
        ctx.lineTo(x(b), y(b));
      }
      ctx.stroke();
    });
  };
  stroke(ZONE_COLORS.casing, CASING_PX);
  stroke(ZONE_COLORS.line, 0);
  const dots = (color: string, radius: number) => {
    ctx.fillStyle = color;
    for (const p of landings) {
      ctx.beginPath();
      ctx.arc(x(p), y(p), radius, 0, 2 * Math.PI);
      ctx.fill();
    }
  };
  dots(ZONE_COLORS.dotCasing, DOT_PX + 3);
  dots(ZONE_COLORS.casing, DOT_PX);
  return decal(canvas, center, halfM);
}

/** Both pictures and their places, shared by every tile's material. */
export interface OverlayUniforms {
  uHazard: THREE.IUniform<THREE.Texture | null>;
  uHazardAt: THREE.IUniform<THREE.Vector4>;
  uZone: THREE.IUniform<THREE.Texture | null>;
  uZoneAt: THREE.IUniform<THREE.Vector4>;
}

export const HAZARD_OPACITY = 0.45;

/** Middle x and z, half the side, all in scene units, then the opacity: 0 draws nothing. */
export function decalPlace(d: Decal | null, unitsPerMeter: number, opacity: number): THREE.Vector4 {
  if (!d) return new THREE.Vector4(0, 0, 1, 0);
  return new THREE.Vector4(
    d.center.east * unitsPerMeter,
    -d.center.north * unitsPerMeter,
    d.halfM * unitsPerMeter,
    opacity,
  );
}

const OVERLAY_SHADER = `#include <common>
varying vec2 vLand;
uniform sampler2D uHazard;
uniform vec4 uHazardAt;
uniform sampler2D uZone;
uniform vec4 uZoneAt;
vec3 laid(vec3 under, sampler2D picture, vec4 place) {
  vec2 uv = (vLand - place.xy) / (2.0 * place.z) + 0.5;
  vec4 over = texture2D(picture, uv) * place.w;
  vec2 within = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return mix(under, under * (1.0 - over.a) + over.rgb, within.x * within.y);
}`;

/** Paints the pictures in the ground's own shader: a second mesh over it would poke through it or float above it. */
export function groundMaterial(uniforms: OverlayUniforms, color: string, level: boolean): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color,
    vertexColors: true,
    toneMapped: false,
    side: THREE.DoubleSide,
    // Level ground is one of GROUND_LAYER's, drawn in order and not by depth.
    depthTest: !level,
    depthWrite: !level,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLand;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvLand = (modelMatrix * vec4(transformed, 1.0)).xz;',
      );
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', OVERLAY_SHADER).replace(
      '#include <color_fragment>',
      `#include <color_fragment>
diffuseColor.rgb = laid(diffuseColor.rgb, uHazard, uHazardAt);
diffuseColor.rgb = laid(diffuseColor.rgb, uZone, uZoneAt);`,
    );
  };
  material.customProgramCacheKey = () => 'landscape';
  return material;
}
