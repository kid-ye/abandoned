'use client';
// The map: Google-like basemap, our places from PMTiles (dots, then category badges), area border, routes, measuring,
// hover card, selected pin, and the right-click / long-press menu.

import maplibregl, { type MapLayerMouseEvent, type MapLayerTouchEvent } from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import Map, { Layer, Marker, ScaleControl, Source, useMap } from 'react-map-gl/maplibre';
import { placeHref } from '@/lib/ids';
import { staticDataUrl } from '@/lib/data';
import { baseStyle, overlayLayers, placeLayers, routeLayers } from '@/lib/mapStyle';
import { WORLD_VIEW } from '@/components/shell/useLayout';
import { attachPins } from '@/lib/pins';
import { PALETTES } from '@/lib/theme';
import { useApp } from '@/components/shell/AppState';
import ContextMenu, { type MenuAt } from '@/components/map/ContextMenu';
import HoverCard, { type HoverAt } from '@/components/map/HoverCard';

let protocolAdded = false;
if (typeof window !== 'undefined' && !protocolAdded) {
  maplibregl.addProtocol('pmtiles', new Protocol().tile);
  protocolAdded = true;
}

type FC = GeoJSON.FeatureCollection;
const EMPTY: FC = { type: 'FeatureCollection', features: [] };
const fc = (features: GeoJSON.Feature[]): FC => ({ type: 'FeatureCollection', features });
const pt = (lon: number, lat: number, properties = {}): GeoJSON.Feature => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [lon, lat] } });
const point = (p: { lon: number; lat: number; f?: number } | null) => (p ? fc([pt(p.lon, p.lat, { f: p.f ?? 6 })]) : EMPTY);

export default function MapView() {
  const { meta, active, area, selected, hover, dark, bumpView, route, measure, setMeasure } = useApp();
  const router = useRouter();
  const { main } = useMap();
  const base = dark ? PALETTES.dark : PALETTES.light;
  const palette = base;
  const style = useMemo(() => baseStyle(base), [base]);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [card, setCard] = useState<HoverAt | null>(null);
  useEffect(() => () => { clearTimeout(hoverTimer.current); clearTimeout(press.current); }, []);
  const hideCard = () => { clearTimeout(hoverTimer.current); setCard(null); };
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [menu, setMenu] = useState<MenuAt | null>(null);
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);

  // Label the canvas and let keyboard users open the context menu (Menu key or Shift+F10) at the map centre.
  // Attached as soon as the map exists, not on load, so an early key press isn't lost.
  useEffect(() => {
    const map = main?.getMap();
    if (!map) return;
    attachPins(map); // before tiles load, so the first pin requests are answered
    (window as unknown as { __lbMap: unknown }).__lbMap = map; // lets end-to-end tests find pins on screen
    const canvas = map.getCanvas();
    canvas.setAttribute('aria-label',
      'Map of abandoned places. Arrow keys pan, plus and minus zoom, Shift+F10 opens a menu for the map centre. Places shown here are also listed in the side panel.');
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'ContextMenu' && !(ev.shiftKey && ev.key === 'F10')) return;
      ev.preventDefault();
      const c = map.getCenter();
      const p = map.project(c);
      hideCard();
      setMenu({ x: p.x, y: p.y, lon: c.lng, lat: c.lat });
    };
    canvas.addEventListener('keydown', onKey);
    return () => canvas.removeEventListener('keydown', onKey);
  }, [main]);

  // Measuring: drag a point to move it (the map doesn't pan while you do).
  const dragged = useRef(false);
  const measuring = !!measure;
  useEffect(() => {
    const map = main?.getMap();
    if (!map || !measuring) return;
    let i: number | null = null;
    const down = (e: maplibregl.MapLayerMouseEvent) => {
      i = Number(e.features?.[0]?.properties.i);
      e.preventDefault(); // stops drag-pan for this gesture
      map.getCanvas().style.cursor = 'grabbing';
    };
    const move = (e: maplibregl.MapMouseEvent) => {
      if (i === null) return;
      dragged.current = true;
      const j = i;
      setMeasure((m) => m && m.map((p, k) => (k === j ? [e.lngLat.lng, e.lngLat.lat] : p)));
    };
    const up = () => { if (i !== null) { i = null; map.getCanvas().style.cursor = 'crosshair'; } };
    map.on('mousedown', 'measure-points', down);
    map.on('mousemove', move);
    map.on('mouseup', up);
    map.doubleClickZoom.disable(); // two quick clicks add/remove points instead of zooming
    return () => {
      map.off('mousedown', 'measure-points', down); map.off('mousemove', move); map.off('mouseup', up);
      map.doubleClickZoom.enable();
    };
  }, [main, measuring, setMeasure]);

  const areaData = useMemo<FC>(
    () => (area?.polys ? fc([{ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: area.polys } }]) : EMPTY),
    [area],
  );
  const routeData = useMemo<FC>(() => {
    if (!route) return EMPTY;
    // Alternatives first so the selected route draws on top.
    const order = route.routes.map((_, i) => i).sort((a, b) => (a === route.selected ? 1 : 0) - (b === route.selected ? 1 : 0));
    return fc(order.map((i) => ({ type: 'Feature', properties: { sel: i === route.selected ? 1 : 0, i }, geometry: { type: 'LineString', coordinates: route.routes[i] } })));
  }, [route]);
  const endsData = useMemo<FC>(
    () => fc([route?.from && pt(route.from.lon, route.from.lat, { label: 'A' }), route?.to && pt(route.to.lon, route.to.lat, { label: 'B' })].filter(Boolean) as GeoJSON.Feature[]),
    [route],
  );
  const measureData = useMemo<FC>(
    () => (measure?.length ? fc([...(measure.length > 1 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: measure } }] : []), ...measure.map(([x, y], i) => pt(x, y, { i }))]) : EMPTY),
    [measure],
  );

  // Hover card after a short pause over a pin (mouse only; touch goes straight to the place on tap).
  const onMove = (e: MapLayerMouseEvent) => {
    const f = e.features?.[0];
    const map = e.target;
    map.getCanvas().style.cursor = measure ? 'crosshair' : f ? 'pointer' : '';
    if (!f || measure) return hideCard();
    const id = String(f.properties.id);
    clearTimeout(hoverTimer.current);
    if (card?.id === id) return;
    const at = { x: e.point.x, y: e.point.y, id, name: String(f.properties.n || ''), f: Number(f.properties.f) };
    hoverTimer.current = setTimeout(() => setCard(at), card ? 0 : 300);
  };
  const openMenu = (x: number, y: number, lon: number, lat: number) => {
    hideCard();
    setMenu({ x, y, lon, lat });
  };
  // Long press on touch screens opens the same menu as right-click.
  const onTouchStart = (e: MapLayerTouchEvent) => {
    clearTimeout(press.current);
    if (e.points.length !== 1) return;
    const { x, y } = e.point;
    const { lng, lat } = e.lngLat;
    press.current = setTimeout(() => {
      // Phones: long-press drops a pin (Google). Larger touch screens get the menu.
      if (window.matchMedia('(max-width: 767px)').matches) router.push(`/here?at=${lat.toFixed(5)},${lng.toFixed(5)}`);
      else openMenu(x, y, lng, lat);
    }, 550);
  };
  const cancelPress = () => clearTimeout(press.current);

  return (
    <>
      <Map
        id="main"
        mapStyle={style}
        initialViewState={WORLD_VIEW}
        hash
        attributionControl={{ compact: true }}
        style={{ position: 'absolute', inset: 0 }}
        interactiveLayerIds={measure ? ['measure-points'] : ['places-minor', 'places-dot', 'places-pin']}
        onMouseMove={onMove}
        onMouseLeave={(e) => { e.target.getCanvas().style.cursor = ''; hideCard(); }}
        onClick={(e) => {
          setMenu(null);
          if (measure) {
            if (dragged.current) { dragged.current = false; return; }
            // Click a point (within 12 px, a forgiving target) to remove it; click elsewhere to add one.
            const hit = measure.findIndex(([x, y]) => {
              const p = e.target.project([x, y]);
              return Math.hypot(p.x - e.point.x, p.y - e.point.y) <= 12;
            });
            if (hit >= 0) return setMeasure(measure.length > 1 ? measure.filter((_, j) => j !== hit) : null);
            return setMeasure([...measure, [e.lngLat.lng, e.lngLat.lat]]);
          }
          const f = e.features?.[0];
          if (f) router.push(placeHref(String(f.properties.id), String(f.properties.n || ''), 'place'));
        }}
        onContextMenu={(e) => { e.preventDefault(); openMenu(e.point.x, e.point.y, e.lngLat.lng, e.lngLat.lat); }}
        onTouchStart={onTouchStart}
        onTouchMove={cancelPress}
        onTouchEnd={cancelPress}
        onMoveStart={() => { setMenu(null); hideCard(); }}
        onMoveEnd={bumpView}
        onLoad={bumpView}
      >
        <Source id="route" type="geojson" data={routeData} />
        {origin && meta && (
          <Source id="places" type="vector" url={`pmtiles://${new URL(staticDataUrl('places.pmtiles'), origin).host}${new URL(staticDataUrl('places.pmtiles'), origin).pathname}?v=${meta.version ?? ''}`}>
            {placeLayers(palette, active).map((l) => <Layer key={l.id} {...l} />)}
          </Source>
        )}
        {origin && routeLayers(base).map((l) => <Layer key={l.id} {...l} beforeId="places-minor" />)}
        <Source id="area" type="geojson" data={areaData} />
        <Source id="hover" type="geojson" data={point(hover)} />
        <Source id="selected" type="geojson" data={point(selected)} />
        <Source id="route-ends" type="geojson" data={endsData} />
        <Source id="measure" type="geojson" data={measureData} />
        {overlayLayers(palette).map((l) => <Layer key={l.id} {...l} />)}
        <ScaleControl position="bottom-right" maxWidth={90} />
        {/* Time callouts on each route (Google style); click one to switch to that route */}
        {route?.labels?.map((text, i) => {
          const c = route.routes[i];
          if (!c?.length) return null;
          const [lon, lat] = c[Math.floor(c.length * (i === route.selected ? 0.5 : 0.4))];
          const [time, dist] = text.split('|');
          const on = i === route.selected;
          return (
            <Marker key={i} longitude={lon} latitude={lat} anchor="bottom" style={{ zIndex: on ? 2 : 1 }}>
              <button type="button" onClick={(e) => { e.stopPropagation(); route.onSelect?.(i); }} aria-label={`Route ${i + 1}: ${time}, ${dist}`}
                className={`mb-1 rounded-md px-2 py-1 text-left shadow-e2 ${on ? 'bg-primary text-on-primary' : 'bg-surface text-fg hover:bg-surface-dim'}`}>
                <span className="block t-label-lg">{time}</span>
                <span className={`block t-body-sm ${on ? 'opacity-90' : 'text-fg2'}`}>{dist}</span>
              </button>
            </Marker>
          );
        })}
      </Map>
      {menu && <ContextMenu at={menu} onClose={() => setMenu(null)} />}
      {card && !menu && <HoverCard at={card} />}
    </>
  );
}
