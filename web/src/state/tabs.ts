import { RESULT_VIEW_IDS, type ResultView } from '../services/app/resultViews';

export type Tab = 'design' | 'configs' | 'sim' | 'results' | 'simple' | 'tools';

// Only used below lg.
export type DesignPane = 'stats' | 'sketch';

export type ConfigsTab = 'motors' | 'recovery' | 'separation' | 'bays';

/** Shown sorted by translated label; see ToolsPane. */
export const TOOLS = ['landing', 'chute', 'flutter', 'ejection', 'motors', 'photo'] as const;
export type Tool = (typeof TOOLS)[number];

export type AeroPane = 'charts' | 'components';

export type TwoDView = 'side' | 'aft';

export type ViewMode = '2d' | '3d' | 'drag' | ResultView;
export const DESIGN_VIEWS: readonly ViewMode[] = ['2d', '3d', 'drag'];
export const RESULT_VIEWS: readonly ViewMode[] = RESULT_VIEW_IDS;

export const isResultView = (view: ViewMode): boolean => RESULT_VIEWS.includes(view);
