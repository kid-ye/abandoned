'use client';
// Home list (THEME.md §5.10): places in the current map view. "Update results when map moves" is on by default;
// when it's off the list stays put and the map offers "Search this area".

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';
import { inBox, type BBox } from '@/lib/geo';
import { canListAll } from '@/lib/listing';
import { useApp } from '@/components/shell/AppState';
import Icon from '@/components/ui/Icon';
import PanelFooter from '@/components/panels/PanelFooter';
import PlaceList from '@/components/panels/PlaceList';
import { RowSkeletons } from '@/components/panels/ResultRow';
import ShareDialog from '@/components/ui/ShareDialog';
import { useListing } from '@/components/panels/useListing';

const DETAIL_ZOOM = 6;

export default function HomePanel() {
  const { meta, active, resetFamilies, setArea, setSelected, setPanelTitle, viewVersion, followMap, setFollowMap, setSearchHerePending, searchHereVersion } = useApp();
  const { main } = useMap();
  const [box, setBox] = useState<BBox | null>(null);
  const [zoom, setZoom] = useState(0);
  const [sharing, setSharing] = useState(false);
  const first = useRef(true);

  useEffect(() => { setArea(null); setSelected(null); setPanelTitle(''); }, [setArea, setSelected, setPanelTitle]);
  useEffect(() => () => setSearchHerePending(false), [setSearchHerePending]);

  const readView = useCallback(() => {
    const map = main?.getMap();
    if (!map) return;
    const b = map.getBounds();
    setBox([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
    setZoom(map.getZoom());
  }, [main]);

  // Follow the map, or (when following is off) offer "Search this area" after it moves.
  useEffect(() => {
    if (first.current || followMap) { first.current = false; readView(); setSearchHerePending(false); }
    else setSearchHerePending(true);
  }, [viewVersion, followMap, readView, setSearchHerePending]);
  useEffect(() => { if (searchHereVersion) readView(); }, [searchHereVersion, readView]);

  const within = useCallback((lon: number, lat: number) => !!box && inBox(box, lon, lat), [box]);
  const full = !!meta && !!box && zoom >= DETAIL_ZOOM && canListAll(meta, box);
  const { rows, total, loading, error } = useListing(box, within, full);

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-start justify-between px-6 pt-2 pb-3">
        <div>
          <h1 className="t-title-lg">{full ? 'Places in view' : 'Notable places in view'}</h1>
          <p aria-live="polite" className="mt-1 text-fg2 t-body-md">
            {loading && full ? 'Loading…' : `${total.toLocaleString()} abandoned ${total === 1 ? 'place' : 'places'}${full ? '' : ' in this view'}`}
          </p>
        </div>
        <button type="button" onClick={() => setSharing(true)} className="flex h-10 items-center gap-1.5 rounded-full px-3 text-primary t-label-lg hover:bg-surface-dim">
          <Icon name="share" size={18} /> Share
        </button>
      </div>
      {error && (
        <div className="mx-6 mb-3 flex items-center gap-3 rounded-lg bg-surface-container p-3 t-body-md">
          <Icon name="error" className="text-danger" /> <span className="flex-1">Some places didn’t load.</span>
          <button type="button" onClick={readView} className="text-primary t-label-lg">Try again</button>
        </div>
      )}
      {!full && <p className="px-6 pb-3 text-fg2 t-body-md">Zoom in, or search a city or region, to list every place.</p>}
      {loading && full ? <RowSkeletons /> : full && !total ? (
        <div className="flex flex-col items-center px-8 py-10 text-center">
          <Icon name="location_on" size={48} className="text-fg2" />
          <p className="mt-4 t-title-md">{active.length ? 'No places match the selected filters' : 'No abandoned places recorded here'}</p>
          {active.length > 0 && <button type="button" className="mt-3 text-sm font-semibold text-accent underline" onClick={resetFamilies}>Clear filters</button>}
          <p className="mt-1 text-fg2 t-body-md">Know one? <a className="text-primary hover:underline" href="https://wiki.openstreetmap.org/wiki/Lifecycle_prefix">Add it to OpenStreetMap</a>.</p>
        </div>
      ) : (
        <PlaceList rows={rows} total={total} resetKey={box?.join(',') ?? ''} />
      )}
      <PanelFooter />
      <label className="sticky bottom-0 mt-auto flex cursor-pointer items-center gap-3 border-t border-outline bg-surface px-6 py-3 t-body-md">
        <input type="checkbox" checked={followMap} onChange={(e) => setFollowMap(e.target.checked)} className="size-[18px] accent-[var(--primary)]" />
        Update results when map moves
      </label>
      {sharing && <ShareDialog title="This map view" subtitle={`${total.toLocaleString()} abandoned places`} url={window.location.href} onClose={() => setSharing(false)} />}
    </div>
  );
}
