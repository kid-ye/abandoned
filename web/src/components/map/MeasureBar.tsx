'use client';
// Measure distance (THEME.md §5.15): Google's white card at the bottom — total in km and miles, how to use it, ✕.
// Click the map to add points, drag a point to move it, click a point to remove it, Esc to stop.

import { useEffect } from 'react';
import { distance, fmtDistance } from '@/lib/geo';
import { useApp } from '@/components/shell/AppState';
import Icon from '@/components/ui/Icon';
import { useIsMobile } from '@/components/shell/useLayout';

const pathLength = (pts: [number, number][]) =>
  pts.slice(1).reduce((sum, p, i) => sum + distance(pts[i][0], pts[i][1], p[0], p[1]), 0);

const miles = (m: number) => { const mi = m / 1609.344; return mi < 10 ? mi.toFixed(2) : Math.round(mi).toString(); };

export default function MeasureBar() {
  const { measure, setMeasure } = useApp();
  const mobile = useIsMobile();
  useEffect(() => {
    if (!measure) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMeasure(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [measure, setMeasure]);
  if (!measure) return null;
  const total = pathLength(measure);

  return (
    <div role="region" aria-label="Measure distance"
      className="absolute left-1/2 z-[15] flex w-[min(360px,calc(100%-24px))] -translate-x-1/2 items-start gap-3 rounded-lg bg-surface py-3 pr-2 pl-4 shadow-e2"
      style={{ bottom: mobile ? 156 : 32 }}>
      <div aria-live="polite" className="min-w-0 flex-1">
        <p className="t-title-md">Measure distance</p>
        <p className="mt-0.5 text-fg2 t-body-md">
          {measure.length > 1 ? <>Total distance: <b className="font-medium text-fg">{fmtDistance(total)}</b> ({miles(total)} mi)</> : 'Click on the map to add to your path'}
        </p>
        {measure.length > 1 && <p className="mt-0.5 text-fg2 t-body-sm">Drag a point to move it, click a point to remove it.</p>}
      </div>
      <button type="button" aria-label="Remove last point" title="Remove last point" disabled={measure.length < 2} onClick={() => setMeasure(measure.slice(0, -1))}
        className="grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim disabled:opacity-40"><Icon name="undo" /></button>
      <button type="button" aria-label="Stop measuring" title="Close" onClick={() => setMeasure(null)}
        className="grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="close" /></button>
    </div>
  );
}
