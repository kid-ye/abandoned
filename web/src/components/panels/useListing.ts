'use client';
import { useEffect, useMemo, useState } from 'react';
import { loadCell, loadedCells } from '@/lib/data';
import { cellsInBox, type BBox } from '@/lib/geo';
import { computeListing, type Listing } from '@/lib/listing';
import { useApp } from '@/components/shell/AppState';

/** Loads the cells a list needs and recomputes when they arrive; also feeds the chip counts. */
export function useListing(box: BBox | null, within: (lon: number, lat: number) => boolean, full: boolean): Listing & { error: boolean; retry: () => void } {
  const { meta, active, setCounts } = useApp();
  const [tick, setTick] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(false);
  const keys = meta && box ? cellsInBox(box, meta.cell, meta.cells) : [];
  const keyStr = keys.join(',');

  useEffect(() => {
    setError(false);
    if (!full || !keyStr) return;
    let alive = true;
    const missing = keyStr.split(',').filter((k) => !loadedCells.has(k));
    if (!missing.length) return;

    // Limit concurrent downloads and stop requesting cells if the user changes areas.
    let next = 0;
    async function worker() {
      while (alive && next < missing.length) await loadCell(missing[next++]);
    }
    Promise.all(Array.from({ length: Math.min(4, missing.length) }, worker))
      .then(() => alive && setTick((t) => t + 1))
      .catch(() => {
        if (alive) setError(true);
        alive = false;
      });
    return () => { alive = false; };
  }, [keyStr, full, attempt]);

  const listing = useMemo(
    () => (meta && box ? computeListing(meta, box, within, active, full, loadedCells)
      : { rows: [], total: 0, famCounts: [], loading: true }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [meta, keyStr, full, active, tick, within],
  );

  useEffect(() => {
    if (listing.famCounts.length) setCounts(listing.famCounts);
  }, [listing, setCounts]);

  return { ...listing, error, retry: () => setAttempt((n) => n + 1) };
}
