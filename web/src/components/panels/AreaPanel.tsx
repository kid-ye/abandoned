'use client';
// A searched city/region/country: its real border on the map and every abandoned place inside it.

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';
import { inBox, inPolys, type BBox, type Polys } from '@/lib/geo';
import { dataUrl } from '@/lib/data';
import { useApp, type Area } from '@/components/shell/AppState';
import CommonsImg from '@/components/place/CommonsImg';
import Icon from '@/components/ui/Icon';
import PanelFooter from '@/components/panels/PanelFooter';
import PlaceList from '@/components/panels/PlaceList';
import { RowSkeletons } from '@/components/panels/ResultRow';
import { reducedMotion, viewPadding } from '@/components/shell/useLayout';
import { useListing } from '@/components/panels/useListing';

type NominatimFeature = {
  bbox: BBox;
  geometry: { type: string; coordinates: unknown };
  properties: { name?: string; display_name?: string; addresstype?: string; type?: string; address?: Record<string, string> };
};

/**
 * Name, bounding box and border from Nominatim, OpenStreetMap's own geocoder. Countries and regions were fetched
 * when the data was built (/data/b/); anything smaller is asked live through our cache.
 */
async function lookupArea(osm: string): Promise<Area | null> {
  const prebuilt = await fetch(await dataUrl(`b/${osm}.json`)).then((r) => (r.ok ? r.json() : null), () => null);
  const r = prebuilt ? null : await fetch(
    `/api/nominatim/lookup?osm_ids=${osm.toUpperCase()}&format=geojson&polygon_geojson=1&polygon_threshold=0.003&addressdetails=1&accept-language=en`,
    { signal: AbortSignal.timeout(15_000) },
  );
  if (r && !r.ok) throw new Error(`Nominatim ${r.status}`);
  const f: NominatimFeature | undefined = (prebuilt ?? (await r!.json())).features?.[0];
  if (!f) return null;
  const g = f.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates as Polys[number]] : g.type === 'MultiPolygon' ? (g.coordinates as Polys) : undefined;
  const name = f.properties.name || f.properties.display_name?.split(',')[0] || 'This area';
  const a = f.properties.address ?? {};
  const where = [a.state, a.country].filter((x) => x && x !== name).join(', ');
  const kind = (f.properties.addresstype || f.properties.type || 'area').replace(/^\w/, (c) => c.toUpperCase());
  return { osm, name, label: [name, a.country !== name ? a.country : ''].filter(Boolean).join(', '), kind, where, bbox: f.bbox, polys };
}

export default function AreaPanel({ osm }: { osm: string }) {
  const { active, area, setArea, setSelected, setPanelTitle, resetFamilies } = useApp();
  const { main } = useMap();
  const [failed, setFailed] = useState(false);
  const fitted = useRef('');

  useEffect(() => setSelected(null), [setSelected]);

  // Use what the search already knows (instant), then fetch the border.
  useEffect(() => {
    if (area?.osm === osm && area.polys) return;
    let alive = true;
    lookupArea(osm)
      .then((a) => {
        if (!alive) return;
        if (a) setArea({ ...a, label: area?.osm === osm ? area.label : a.label, kind: area?.osm === osm ? area.kind : a.kind });
        else if (area?.osm !== osm) setFailed(true);
      })
      .catch(() => alive && area?.osm !== osm && setFailed(true));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [osm]);

  const current = area?.osm === osm ? area : null;

  useEffect(() => {
    const map = main?.getMap();
    if (!current || !map || fitted.current === osm) return;
    if (sessionStorage.getItem('lb-history-navigation') === '1') {
      sessionStorage.removeItem('lb-history-navigation');
      fitted.current = osm;
      return;
    }
    fitted.current = osm;
    const [w, s, e, n] = current.bbox;
    map.fitBounds([[w, s], [e, n]], { padding: viewPadding(40), maxZoom: 14, animate: !reducedMotion() });
  }, [current, main, osm]);

  const inside = useMemo(() => new Map<string, boolean>(), [current?.polys]); // eslint-disable-line react-hooks/exhaustive-deps
  const within = useCallback(
    (lon: number, lat: number) => {
      if (!current || !inBox(current.bbox, lon, lat)) return false;
      if (!current.polys) return true;
      const k = `${lon},${lat}`;
      let v = inside.get(k);
      if (v === undefined) inside.set(k, (v = inPolys(current.polys, lon, lat)));
      return v;
    },
    [current, inside],
  );
  // A deliberate area search needs exact rows even when the map is zoomed out.
  const { rows, total, loading, error, retry } = useListing(current?.bbox ?? null, within, true);

  useEffect(() => { if (current) setPanelTitle(current.label); }, [current, setPanelTitle]);
  const hero = rows.find((r) => r[5]);

  if (failed)
    return (
      <div className="flex flex-col items-center px-8 py-10 text-center">
        <Icon name="location_on" size={48} className="text-fg2" />
        <h1 className="mt-4 t-title-md">Area not found</h1>
        <p className="mt-1 text-fg2 t-body-md">This link doesn&apos;t match a known area. Try searching for it instead.</p>
        <Link href="/" className="mt-4 rounded-full bg-primary px-5 py-2.5 text-on-primary t-label-lg">Back to map</Link>
      </div>
    );

  return (
    <div>
      {/* Header like a place: best photo inside the area, then name and counts */}
      <div className="md:-mt-[72px]">
        {hero?.[5] ? <CommonsImg img={hero[5]} width={408} sizes="(max-width: 767px) 100vw, 408px" alt="" className="h-[200px] w-full bg-surface-dim object-cover" />
          : <div aria-hidden className={`h-[120px] md:h-[150px] ${loading || !current ? 'skeleton !rounded-none' : 'bg-surface-container'}`} />}
      </div>
      <div className="flex items-start gap-3 px-6 pt-5 pb-4">
        <div className="min-w-0 flex-1">
          <h1 className="t-title-lg">{current?.name ?? <span className="skeleton block h-7 w-40" />}</h1>
          {current && <p className="mt-1 text-fg2 t-body-md">{[current.kind, current.where].filter(Boolean).join(' · ')}</p>}
          <p aria-live="polite" className="mt-1 text-fg2 t-body-md">
            {error ? 'Place count unavailable' : !current || loading ? 'Loading places…'
              : `${total.toLocaleString()} abandoned ${total === 1 ? 'place' : 'places'}${current.polys ? '' : ' nearby'}`}
          </p>
        </div>
        <Link href="/" aria-label="Clear area" className="grid size-10 shrink-0 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="close" /></Link>
      </div>
      {error ? (
        <p role="alert" className="flex items-center gap-2 px-6 pb-3 text-fg2 t-body-md">
          Some places didn’t load.
          <button type="button" onClick={retry} className="min-h-11 px-2 text-primary t-label-lg">Try again</button>
        </p>
      ) : !current || loading ? <RowSkeletons /> : !total ? (
        <div className="flex flex-col items-center px-8 py-10 text-center">
          <Icon name="location_on" size={48} className="text-fg2" />
          <p className="mt-4 t-title-md">{active.length ? 'No places match the selected filters' : `No abandoned places recorded in ${current.name}`}</p>
          {active.length > 0 && <button type="button" className="mt-3 text-sm font-semibold text-accent underline" onClick={resetFamilies}>Clear filters</button>}
          <p className="mt-1 text-fg2 t-body-md">Know one? <a className="text-primary hover:underline" href="https://wiki.openstreetmap.org/wiki/Lifecycle_prefix">Add it to OpenStreetMap</a>.</p>
        </div>
      ) : (
        <PlaceList rows={rows} total={total} resetKey={osm + ':' + active.join(',')} showProgress />
      )}
      <PanelFooter />
    </div>
  );
}
