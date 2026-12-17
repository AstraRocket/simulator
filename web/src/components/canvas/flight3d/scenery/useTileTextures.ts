import { useEffect, useEffectEvent, useState } from 'react';
import * as THREE from 'three';

const NONE: Readonly<Record<string, THREE.Texture>> = {};

/** Loads each tile's image, by tile key, disposing the lot when `refs` changes. `refs` must be memoized. */
export function useTileTextures(
  refs: readonly { key: string; url: string }[],
  configure: (tex: THREE.Texture) => void,
  onTileLoad?: () => void,
  onTileError?: () => void,
): Readonly<Record<string, THREE.Texture>> {
  // Tagged with their tiles: keys repeat across layers, so a stale texture could show.
  const [loaded, setLoaded] = useState<{ of: typeof refs; texes: Record<string, THREE.Texture> }>({
    of: refs,
    texes: {},
  });

  // Effect Events, so an unmemoized parent callback does not re-fetch every tile per HUD tick.
  const setUp = useEffectEvent(configure);
  const reportTileLoad = useEffectEvent(() => onTileLoad?.());
  const reportTileError = useEffectEvent(() => onTileError?.());

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    // Without CORS the preserveDrawingBuffer canvas is tainted and image export breaks.
    loader.setCrossOrigin('anonymous');
    let live = true;
    const mine: THREE.Texture[] = [];

    for (const ref of refs) {
      loader.load(
        ref.url,
        (tex) => {
          if (!live) {
            tex.dispose();
            return;
          }
          setUp(tex);
          mine.push(tex);
          reportTileLoad();
          setLoaded((prev) => ({
            of: refs,
            texes: prev.of === refs ? { ...prev.texes, [ref.key]: tex } : { [ref.key]: tex },
          }));
        },
        undefined,
        () => {
          if (live) reportTileError();
        },
      );
    }

    return () => {
      live = false;
      for (const tex of mine) tex.dispose();
    };
  }, [refs]);

  return loaded.of === refs ? loaded.texes : NONE;
}
