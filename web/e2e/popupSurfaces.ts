// Held to the source by tests/popupSurfaces.test.ts; a11y.spec.ts scans each surface at least this many times.
export const POPUP_SURFACES = {
  AeroTableRows: 1,
  ComponentExportButton: 1,
  ComponentTree: 1,
  Disclosure: 1,
  FileMenu: 2,
  FoldButton: 1,
  GroundTrack: 1,
  HelpDialog: 1,
  ImageExportMenu: 1,
  LoadedBanner: 1,
  ModelComparisonCard: 1,
  MotorFilterBar: 2,
  MotorGrid: 1,
  OptParamPicker: 1,
  ResultPicker: 1,
  SafetyCard: 1,
  SimpleHelp: 1,
  SimulationsPane: 1,
  TreeContextMenu: 1,
} as const;

export type PopupSurface = keyof typeof POPUP_SURFACES;
