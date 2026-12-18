// THE BUG REPORT FILE a user saves from Report a Bug and attaches on Discord, where everyone in the channel can open
// it, or to a GitHub issue. So it holds what helps find the bug and nothing private: no launch site, no keys, no
// flyer details, and never the design, which the user attaches as its own .ork file. What it holds is said in the
// dialog (bugReport.file) and on the Privacy page (privacy.bugReport); keep them in step.

import i18n from '../../i18n';
import { APP_VERSION, ASTRA, JAVA_ENGINE, UPSTREAM } from '../app/appInfo';
import { graphics3d } from '../app/graphics';
import { saveText } from '../files/saveFile';
import { loadSettings } from '../storage/settings';
import { STORAGE_PREFIX } from '../storage/storageKeys';
import { problems } from './problems';

/** Goes up when the file's layout changes. */
const FORMAT = 1;

/** What only the UI knows: the engine running and the view open. */
export interface BugReportContext {
  /** The engine preference this page loaded with, and the backend it runs, null while it loads. */
  engine: { preference: string; backend: string | null; phase: string; error: unknown };
  view: string;
}

interface WebglInfo {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  webgl2: boolean;
  renderer: string;
  vendor: string;
  hardware: boolean;
}

interface Capability {
  wasmGc?: () => boolean;
  moduleWorkers?: () => boolean;
  webglInfo?: () => WebglInfo | null;
}

/** public/capability.js, which the page loads ahead of the app. Absent in tests. */
const capability = (): Capability => (globalThis as { AstraCapability?: Capability }).AstraCapability ?? {};

function ask<T>(fn: (() => T) | undefined): T | null {
  try {
    return fn ? fn() : null;
  } catch {
    return null;
  }
}

function aboutBrowser() {
  const nav = navigator as Navigator & { deviceMemory?: number; standalone?: boolean };
  return {
    userAgent: nav.userAgent,
    languages: [...(nav.languages ?? [])],
    screen: `${window.screen.width} x ${window.screen.height} at ${window.devicePixelRatio}x`,
    window: `${window.innerWidth} x ${window.innerHeight}`,
    cores: nav.hardwareConcurrency || null,
    // Chromium only, and never more than it is willing to tell.
    memoryGb: nav.deviceMemory ?? null,
    online: nav.onLine,
    installed: nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true,
    wasmGc: ask(capability().wasmGc),
    moduleWorkers: ask(capability().moduleWorkers),
  };
}

function aboutGraphics() {
  const info = ask(capability().webglInfo);
  if (info) info.gl.getExtension('WEBGL_lose_context')?.loseContext();
  return {
    webgl: info !== null,
    webgl2: info?.webgl2 ?? false,
    renderer: info?.renderer ?? '',
    vendor: info?.vendor ?? '',
    hardware: info?.hardware ?? null,
    views3d: graphics3d(),
  };
}

/** The settings that change what the app shows or flies. Not the launch defaults, which name a site, or the flyer. */
function aboutSettings() {
  const s = loadSettings();
  return {
    units: s.units,
    unitOverrides: s.unitOverrides,
    simulation: s.simulation,
    aeroHeat: s.aeroHeat,
    northReference: s.northReference,
    theme: s.theme,
    saveDesignInfo: s.saveDesignInfo,
    askWhereToSave: s.askWhereToSave,
  };
}

/** Everything the file says. */
function bugReport(context: BugReportContext) {
  return {
    format: FORMAT,
    saved: new Date().toISOString(),
    app: {
      version: APP_VERSION,
      channel: __APP_CHANNEL__ || 'production',
      storage: STORAGE_PREFIX,
    },
    engines: {
      java: JAVA_ENGINE.version,
      openrocket: UPSTREAM.version,
      openrocketRef: UPSTREAM.ref,
      astra: ASTRA.version,
    },
    engine: context.engine,
    view: context.view,
    language: i18n.language,
    browser: aboutBrowser(),
    graphics: aboutGraphics(),
    settings: aboutSettings(),
    problems: problems(),
  };
}

/** A bug report file not saved yet: its name and exactly what it will hold. */
export interface ReportFile {
  name: string;
  text: string;
}

/** Writes the bug report file, for the user to look over before it is saved. */
export function writeBugReport(context: BugReportContext): ReportFile {
  const report = bugReport(context);
  return {
    name: `astrarocket-bug-${report.saved.slice(0, 19).replace(/[T:]/g, '-')}.json`,
    text: JSON.stringify(report, null, 2),
  };
}

/** Saves [file] on the user's device. False when the user canceled. */
export function saveBugReport(file: ReportFile): Promise<boolean> {
  return saveText(file.text, file.name, 'application/json');
}
