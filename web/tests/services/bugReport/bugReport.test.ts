// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { writeBugReport, type BugReportContext } from '../../../src/services/bugReport/bugReport';
import { noteProblem } from '../../../src/services/bugReport/problems';
import { APP_VERSION, ASTRA } from '../../../src/services/app/appInfo';
import { DEFAULT_SETTINGS, saveSettings } from '../../../src/services/storage/settings';

const context: BugReportContext = {
  engine: { preference: 'auto', backend: 'or-wasm', phase: 'ready', error: null },
  view: 'design/2d',
};

beforeEach(() => {
  localStorage.clear();
});

const read = (c: BugReportContext = context) => JSON.parse(writeBugReport(c).text) as Record<string, unknown>;

describe('the bug report file', () => {
  it('names the app and engine versions, the engine running and the problems so far', () => {
    noteProblem('error', 'boom');
    const report = read();
    expect(report.format).toBe(1);
    expect((report.app as { version: string }).version).toBe(APP_VERSION);
    expect((report.engines as { astra: string }).astra).toBe(ASTRA.version);
    expect(report.engine).toEqual(context.engine);
    expect(report.view).toBe('design/2d');
    expect((report.problems as { text: string }[]).map((p) => p.text)).toEqual(['boom']);
  });

  it('is named for when it was saved', () => {
    expect(writeBugReport(context).name).toMatch(/^astrarocket-bug-\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d\.json$/);
  });

  it('leaves out the launch site defaults and the flyer, which name a person and a place', () => {
    saveSettings({
      ...DEFAULT_SETTINGS,
      launchDefaults: { ...DEFAULT_SETTINGS.launchDefaults, latitudeDeg: 12.3456, longitudeDeg: -65.4321 },
    });
    const text = writeBugReport(context).text;
    const settings = (JSON.parse(text) as { settings: Record<string, unknown> }).settings;
    expect(Object.keys(settings)).not.toContain('launchDefaults');
    expect(Object.keys(settings)).not.toContain('flyer');
    expect(text).not.toContain('12.3456');
    expect(text).not.toContain('-65.4321');
  });

  it('never holds the design', () => {
    expect(Object.keys(read())).not.toContain('design');
  });
});
