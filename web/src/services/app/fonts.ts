/** The app's font, as index.css has it. Symbols come before Japanese, whose files carry wider copies of some. */
export const FONT_FAMILY = "'Noto Sans Variable', 'Noto Icons', 'Noto Sans JP Variable', sans-serif";

const BUNDLED = ['Noto Sans Variable', 'Noto Icons', 'Noto Sans JP Variable'];

/** Long enough for a slow connection; past it, text is drawn in whatever the browser has. */
const FONT_WAIT_MS = 5000;

export const canvasFont = (px: number, weight = 400, family = FONT_FAMILY): string => `${weight} ${px}px ${family}`;

const within = <T>(work: Promise<T>, fallback: T): Promise<T> =>
  Promise.race([work.catch(() => fallback), new Promise<T>((r) => setTimeout(() => r(fallback), FONT_WAIT_MS))]);

let japanese: Promise<unknown> | null = null;

/** Registers the Japanese faces; a browser then fetches only the files whose characters a page shows. */
export function registerJapaneseFonts(): Promise<unknown> {
  japanese ??= import('../../fontsJapanese.css').catch(() => {
    japanese = null;
  });
  return japanese;
}

/** Whether the fonts `text` needs are in: a canvas draws in a fallback until they are, and does not redraw itself. */
export function fontsLoaded(text: string): boolean {
  return typeof document === 'undefined' || !('fonts' in document) || document.fonts.check(canvasFont(16), text);
}

/** Waits for the fonts `text` needs. Never rejects: offline, the text is drawn in a fallback. */
export async function loadFonts(text: string): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  const load = async () => {
    await registerJapaneseFonts();
    await document.fonts.load(canvasFont(16), text);
  };
  await within(load(), undefined);
}

interface Face {
  family: string;
  range: string;
  has: (codePoint: number) => boolean;
  url: string;
}

function parseRange(range: string): (codePoint: number) => boolean {
  const spans = range.split(',').map((part) => {
    const [from = '', to = from] = part.trim().replace(/^U\+/i, '').split('-');
    return [Number.parseInt(from, 16), Number.parseInt(to, 16)] as const;
  });
  return (c) => spans.some(([from, to]) => c >= from && c <= to);
}

function bundledFaces(): Face[] {
  const faces: Face[] = [];
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // another origin's sheet
    }
    for (const rule of rules) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '');
      if (!BUNDLED.includes(family) || rule.style.getPropertyValue('font-style') === 'italic') continue;
      const src = /url\(["']?([^"')]+)["']?\)/.exec(rule.style.getPropertyValue('src'))?.[1];
      const range = rule.style.getPropertyValue('unicode-range');
      if (!src || !range) continue;
      faces.push({ family, range, has: parseRange(range), url: new URL(src, sheet.href ?? document.baseURI).href });
    }
  }
  return faces.sort((a, b) => BUNDLED.indexOf(a.family) - BUNDLED.indexOf(b.family));
}

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('font read failed'));
    reader.readAsDataURL(blob);
  });
}

async function embedded(svg: string): Promise<string> {
  await registerJapaneseFonts();
  const text = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement.textContent;
  const faces = bundledFaces();
  const needed = new Set<Face>();
  for (const ch of new Set(text)) {
    const c = ch.codePointAt(0) ?? 0;
    const face = faces.find((f) => f.has(c));
    if (face) needed.add(face);
  }
  if (!needed.size) return svg;
  const css = await Promise.all(
    [...needed].map(async (f) => {
      const res = await fetch(f.url);
      if (!res.ok) throw new Error(`${f.url}: HTTP ${res.status}`);
      const url = await dataUrl(await res.blob());
      return `@font-face{font-family:'${f.family}';font-weight:100 900;src:url(${url}) format('woff2');unicode-range:${f.range}}`;
    }),
  );
  return svg.replace(/<svg\b[^>]*>/, (open) => `${open}<style>${css.join('')}</style>`);
}

/** The SVG with the fonts its text needs inside it: a saved file, or one drawn as an image, cannot reach the app's. */
export function embedFonts(svg: string): Promise<string> {
  if (typeof document === 'undefined' || typeof CSSFontFaceRule === 'undefined') return Promise.resolve(svg);
  return within(embedded(svg), svg);
}
