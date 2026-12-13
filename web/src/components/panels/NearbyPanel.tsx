'use client';
// "Abandoned places near here": everything within 10 / 25 / 50 km of a point, nearest first.

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';
import { useMap } from 'react-map-gl/maplibre';
import { distance, fmtDistance, type BBox } from '@/lib/geo';
import { canListAll } from '@/lib/listing';
import { parseWaypoint } from '@/lib/routing';
import { useApp } from '@/components/shell/AppState';
import Icon from '@/components/ui/Icon';
import PanelFooter from '@/components/panels/PanelFooter';
import PlaceList from '@/components/panels/PlaceList';
import { RowSkeletons } from '@/components/panels/ResultRow';
import { reducedMotion, viewPadding } from '@/components/shell/useLayout';
import { useListing } from '@/components/panels/useListing';

const RADII = [10, 25, 50];

export default function NearbyPanel() {
  const params = useSearchParams();
  const router = useRouter();
  const { main } = useMap();
  const { meta, setSelected, setArea, setPanelTitle } = useApp();
  const at = parseWaypoint(params.get('at'));
  const km = RADII.find((r) => r === Number(params.get('km'))) ?? 25;

  const box = useMemo<BBox | null>(() => {
    if (!at) return null;
    const dLat = km / 111, dLon = km / (111 * Math.max(0.1, Math.cos((at.lat * Math.PI) / 180)));
    return [at.lon - dLon, at.lat - dLat, at.lon + dLon, at.lat + dLat];
  }, [at?.lat, at?.lon, km]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!at || !box) return;
    setArea(null);
    setPanelTitle('Abandoned places nearby');
    setSelected({ lon: at.lon, lat: at.lat });
    main?.getMap().fitBounds([[box[0], box[1]], [box[2], box[3]]], { padding: viewPadding(24), animate: !reducedMotion() });
    return () => setSelected(null);
  }, [box, main]); // eslint-disable-line react-hooks/exhaustive-deps

  // > 2 m: leave out the place the list was opened from (the link rounds its position to ~1 m)
  const within = useCallback((lon: number, lat: number) => { const d = at ? distance(at.lon, at.lat, lon, lat) : Infinity; return d > 2 && d <= km * 1000; }, [at?.lat, at?.lon, km]); // eslint-disable-line react-hooks/exhaustive-deps
  const full = !!meta && !!box && canListAll(meta, box);
  const { rows, total, loading } = useListing(box, within, full);
  const sorted = useMemo(() => (at ? [...rows].sort((a, b) => distance(at.lon, at.lat, a[1], a[2]) - distance(at.lon, at.lat, b[1], b[2])) : rows), [rows, at?.lat, at?.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!at) return <p className="px-6 py-4 text-fg2 t-body-md">This link is missing a location.</p>;
  const nearest = sorted[0] ? fmtDistance(distance(at.lon, at.lat, sorted[0][1], sorted[0][2])) : null;
  const away = (r: (typeof rows)[number]) => `${fmtDistance(distance(at.lon, at.lat, r[1], r[2]))} away`;

  return (
    <div>
      <div className="flex items-start justify-between px-6 pt-2">
        <div>
          <h1 className="t-title-lg">Abandoned places nearby</h1>
          <p aria-live="polite" className="mt-1 text-fg2 t-body-md">
            {loading ? 'Looking around…' : `${total.toLocaleString()} within ${km} km${nearest ? ` · nearest ${nearest} away` : ''}`}
          </p>
        </div>
        <button type="button" aria-label="Close" onClick={() => router.push('/')}
          className="grid size-10 shrink-0 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="close" /></button>
      </div>
      {/* Distance filter chips (THEME.md §5.3 on result views) */}
      <div role="radiogroup" aria-label="Search radius" className="flex gap-2 px-6 pt-3 pb-3">
        {RADII.map((r) => (
          <button key={r} type="button" role="radio" aria-checked={km === r}
            onClick={() => router.replace(`/nearby?at=${at.lat.toFixed(5)},${at.lon.toFixed(5)}&km=${r}`)}
            className={`flex h-8 items-center gap-1 rounded-lg border px-3 t-label-lg ${km === r ? 'border-transparent bg-primary-container text-on-primary-container' : 'border-outline text-fg hover:bg-surface-dim'}`}>
            {km === r && <Icon name="check" size={18} />}{r} km
          </button>
        ))}
      </div>
      {!full && <p className="px-6 pb-3 text-fg2 t-body-md">This area is very dense, so only notable places are listed.</p>}
      {loading ? <RowSkeletons /> : full && !total ? (
        <div className="flex flex-col items-center px-8 py-10 text-center">
          <Icon name="radar" size={48} className="text-fg2" />
          <p className="mt-4 t-title-md">Nothing within {km} km</p>
          <p className="mt-1 text-fg2 t-body-md">Try a bigger radius.</p>
        </div>
      ) : (
        <PlaceList rows={sorted} total={total} resetKey={`${at.lat},${at.lon},${km}`} meta={away} />
      )}
      <PanelFooter />
    </div>
  );
}
