import { useEffect, useState } from 'react';
import { FONT_FAMILY, fontsLoaded, loadFonts } from '../../services/app/fonts';

/** The family to draw `text` in on a canvas: a stand-in until its fonts are in, so the change draws it again. */
export function useCanvasFont(text: string): string {
  const [loaded, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void loadFonts(text).then(() => {
      if (live) setLoaded(text);
    });
    return () => {
      live = false;
    };
  }, [text]);
  return loaded === text || fontsLoaded(text) ? FONT_FAMILY : 'sans-serif';
}
