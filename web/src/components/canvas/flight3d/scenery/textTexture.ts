import * as THREE from 'three';
import { canvasFont } from '../../../../services/app/fonts';

const PX = 128;

/**
 * Text drawn into a texture, for a label in the 3D scene: three.js draws no text. `family` is useCanvasFont's.
 * `aspect` is its width over its height. Null with no canvas to draw on (a test).
 */
export function textTexture(
  text: string,
  color: string,
  family: string,
): { texture: THREE.CanvasTexture; aspect: number } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const font = canvasFont(PX, 700, family);
  ctx.font = font;
  const width = Math.ceil(ctx.measureText(text).width) + PX / 4;
  canvas.width = width;
  canvas.height = Math.ceil(PX * 1.3);
  // Resizing the canvas resets its state.
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, aspect: width / canvas.height };
}
