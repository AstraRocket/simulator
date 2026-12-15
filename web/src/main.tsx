import { must } from './services/app/must';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { SettingsProvider } from './state/SettingsProvider';
import { useEngineStore } from './state/engineStore';
import './fonts.css';
import './index.css';
import './i18n';
import { registerJapaneseFonts } from './services/app/fonts';
import { applyTheme } from './services/app/theme';
import { loadSettings } from './services/storage/settings';
import { warmCatalogs } from './services/app/warmCatalogs';
import { sweepDecalsWhenIdle } from './services/storage/decalCleanup';
import { liveDecalTexts } from './state/decalSweep';

// Not awaited: a stalled engine fetch must not keep the UI from appearing.
useEngineStore.getState().start();

// Before anything paints, so a light user does not see a dark first frame.
applyTheme(loadSettings().theme);

ReactDOM.createRoot(must(document.getElementById('root'), 'root element')).render(
  <React.StrictMode>
    <SettingsProvider>
      <App />
    </SettingsProvider>
  </React.StrictMode>,
);

warmCatalogs();
void registerJapaneseFonts();
sweepDecalsWhenIdle(liveDecalTexts);
