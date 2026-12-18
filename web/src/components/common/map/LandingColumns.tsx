import type { ReactNode, Ref } from 'react';

/**
 * A landing's controls, map and results: side by side where there is the width, so nothing scrolls, then with the
 * results under the controls, then all in that order down one column. By its own width, not the window's.
 */
export function LandingColumns({
  controls,
  controlsWidth,
  map,
  mapRef,
  results,
}: {
  controls: ReactNode;
  controlsWidth: `${number}rem`;
  map?: ReactNode;
  mapRef?: Ref<HTMLDivElement>;
  results?: ReactNode;
}) {
  return (
    <div className="@container/landing">
      <div
        className="grid gap-2 @[56rem]/landing:grid-cols-[var(--controls)_minmax(0,1fr)] @[56rem]/landing:grid-rows-[auto_1fr] @[88rem]/landing:grid-cols-[var(--controls)_minmax(0,1fr)_21rem] @[88rem]/landing:grid-rows-1"
        style={{ '--controls': controlsWidth } as React.CSSProperties}
      >
        <div className="min-w-0 space-y-2">{controls}</div>
        {/* Stays in view while a longer column beside it scrolls. */}
        <div
          ref={mapRef}
          className="min-w-0 self-start @[56rem]/landing:sticky @[56rem]/landing:top-0 @[56rem]/landing:col-start-2 @[56rem]/landing:row-span-2 @[56rem]/landing:row-start-1 @[88rem]/landing:row-span-1"
        >
          {map}
        </div>
        <div className="min-w-0 space-y-2">{results}</div>
      </div>
    </div>
  );
}
