import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useElementResize } from '../common/useElementResize';
import { useTabs } from '../common/useTabs';
import { LandingEstimator } from './LandingEstimator';
import { ParachuteTool } from './ParachuteTool';
import { FlutterTool } from './FlutterTool';
import { EjectionTool } from './EjectionTool';
import { MotorsTool } from './MotorsTool';
import { PhotoTool } from './PhotoTool';
import { TOOLS, type Tool } from '../../state/tabs';
import { getRememberedTool, rememberTool } from './toolsPaneMemory';
import { graphics3d } from '../../services/app/graphics';
import { Graphics3dOffNotice } from '../common/Graphics3dOff';

/** Only the open tool is mounted, so no two tools put the same field in the document. */
export function ToolsPane() {
  const { t, i18n } = useTranslation();
  const [tool, setToolState] = useState<Tool>(getRememberedTool);
  const setTool = (next: Tool) => {
    rememberTool(next);
    setToolState(next);
  };
  const tools = [...TOOLS].sort((x, y) => t(`tools.tool_${x}`).localeCompare(t(`tools.tool_${y}`), i18n.language));
  const tabs = useTabs(tools, tool, setTool);
  const gl = graphics3d();
  const panelRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  // On a narrow screen the page scrolls, not the pane, and the pane is as tall as what is in it.
  useElementResize(panelRef, (r) => setHeight(Math.min(r.height, window.innerHeight)));
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        role="tablist"
        aria-label={t('tools.label')}
        className="flex shrink-0 gap-1 overflow-x-auto border-b border-line/10 px-3 pt-2"
      >
        {tools.map((k) => (
          <button
            key={k}
            type="button"
            {...tabs.tab(k)}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-1.5 text-xs font-semibold ${
              tool === k ? 'border-accent-400 text-accent-300' : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {t(`tools.tool_${k}`)}
          </button>
        ))}
      </div>
      <div
        {...tabs.panel}
        ref={panelRef}
        // The dashboard and Photo Studio fill the pane and scroll their own parts.
        className={
          tool === 'motors' || tool === 'photo' ? 'flex min-h-0 flex-1 flex-col' : 'min-h-0 flex-1 overflow-auto p-3'
        }
      >
        {tool === 'landing' && <LandingEstimator paneHeight={height} />}
        {tool === 'chute' && <ParachuteTool />}
        {tool === 'flutter' && <FlutterTool />}
        {tool === 'ejection' && <EjectionTool />}
        {tool === 'motors' && <MotorsTool />}
        {tool === 'photo' && (gl.reason ? <Graphics3dOffNotice reason={gl.reason} /> : <PhotoTool />)}
      </div>
    </div>
  );
}
