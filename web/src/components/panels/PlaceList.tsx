'use client';
// Result list (THEME.md §5.10): Google-style rows, infinite scroll (loads more as you reach the end),
// hover a row to grow its pin on the map.

import { useEffect, useRef, useState } from 'react';
import { useLocations } from '@/lib/useLocations';
import { placeHref } from '@/lib/ids';
import { kindLine, type CellRec } from '@/lib/places';
import { useApp } from '@/components/shell/AppState';
import ResultRow from '@/components/panels/ResultRow';

const PAGE = 40;

export default function PlaceList({ rows, total, resetKey, showProgress, meta: metaLine }: {
  rows: CellRec[]; total: number; resetKey: string; showProgress?: boolean; meta?: (r: CellRec) => string | undefined;
}) {
  const { meta, setHover } = useApp();
  const locations = useLocations(rows.slice(0, 10).filter((r) => !r[4]).map((r) => r[0]));
  const [limit, setLimit] = useState(PAGE);
  const sentinel = useRef<HTMLLIElement>(null);
  useEffect(() => setLimit(PAGE), [resetKey]);

  // Infinite scroll: when the end of the list comes into view, show the next page.
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setLimit((l) => Math.min(l + PAGE, rows.length));
    }, { root: document.getElementById('panel-content'), rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [rows.length, limit]);

  if (!meta) return null;
  const shown = rows.slice(0, limit);
  return (
    <>
      <ul aria-label="Results" className="border-t border-outline">
        {shown.map((r, i) => {
          const [type, fam] = meta.types[r[3]];
          return (
            <ResultRow key={r[0]} index={i} href={placeHref(r[0], r[4], type)} name={r[4] || `Unnamed ${type}`}
              kind={r[4] ? kindLine(type, meta.families[fam]) : locations[r[0]] || `${meta.families[fam]} · ${r[2].toFixed(4)}, ${r[1].toFixed(4)}`} family={fam} image={r[5]} meta={metaLine?.(r)}
              onHover={(on) => setHover(on ? { lon: r[1], lat: r[2], f: fam } : null)} />
          );
        })}
        {rows.length > shown.length && (
          <li ref={sentinel} className="flex items-center justify-center gap-2 py-4 text-fg2 t-body-md">
            <span className="size-4 animate-spin rounded-full border-2 border-outline border-t-primary" aria-hidden /> Loading more…
          </li>
        )}
      </ul>
      {showProgress && total > PAGE && (
        <p className="px-6 py-4 text-center text-fg2 t-body-md">
          {shown.length === total ? `All ${total.toLocaleString()} places shown` : `${shown.length.toLocaleString()} of ${total.toLocaleString()} places`}
        </p>
      )}
      {total > rows.length && rows.length === shown.length && (
        <p className="px-6 py-4 text-fg2 t-body-md">Showing {rows.length.toLocaleString()} notable places of {total.toLocaleString()}. Zoom in to see them all.</p>
      )}
    </>
  );
}
