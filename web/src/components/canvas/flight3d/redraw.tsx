import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

/**
 * For an on-demand canvas: a frame once the GPU context is restored after a loss (a driver reset, memory pressure on
 * a phone), which leaves the canvas blank and is no change the canvas hears of itself.
 */
export function RedrawOnRestore() {
  const invalidate = useThree((s) => s.invalidate);
  const canvas = useThree((s) => s.gl.domElement);
  useEffect(() => {
    const redraw = () => invalidate();
    canvas.addEventListener('webglcontextrestored', redraw);
    return () => canvas.removeEventListener('webglcontextrestored', redraw);
  }, [canvas, invalidate]);
  return null;
}

/**
 * A frame after each render of the scene, and after a restored context. A seek, a camera pick or a setting reaches
 * the frame loop through refs and props it reads there, which an on-demand canvas does not see as a change of its
 * own.
 */
export function RedrawOnUpdate() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  });
  return <RedrawOnRestore />;
}
