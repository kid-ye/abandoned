'use client';
// Map controls, bottom right (THEME.md §5.4): compass (only when rotated or tilted), my location, zoom.

import maplibregl from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';
import Icon from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { reducedMotion } from '@/components/shell/useLayout';

const btn = 'grid size-10 place-items-center bg-surface text-fg2 hover:bg-surface-dim hover:text-fg disabled:opacity-60';

export function ZoomLocate() {
  const { main } = useMap();
  const toast = useToast();
  const marker = useRef<maplibregl.Marker | null>(null);
  const [locating, setLocating] = useState(false);
  const [bearing, setBearing] = useState(0);
  const [tilted, setTilted] = useState(false);

  useEffect(() => {
    const map = main?.getMap();
    if (!map) return;
    const update = () => { setBearing(map.getBearing()); setTilted(map.getPitch() > 1); };
    map.on('rotate', update);
    map.on('pitch', update);
    update();
    return () => { map.off('rotate', update); map.off('pitch', update); };
  }, [main]);

  function locate() {
    if (!navigator.geolocation) return toast('Location isn’t available in this browser.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const map = main?.getMap();
        if (!map) return;
        if (!marker.current) {
          const el = document.createElement('div');
          el.className = 'size-[18px] rounded-full border-[3px] border-white bg-[#1A73E8] shadow-[0_0_0_8px_rgb(26_115_232/0.2),0_1px_3px_rgb(0_0_0/0.4)]';
          el.setAttribute('role', 'img');
          el.setAttribute('aria-label', 'Your location');
          marker.current = new maplibregl.Marker({ element: el });
        }
        marker.current.setLngLat([coords.longitude, coords.latitude]).addTo(map);
        map.flyTo({ center: [coords.longitude, coords.latitude], zoom: Math.max(map.getZoom(), 14), animate: !reducedMotion() });
      },
      () => { setLocating(false); toast('Couldn’t get your location. Check the browser’s location permission.'); },
      { timeout: 10000 },
    );
  }

  const rotated = Math.abs(bearing) > 0.5 || tilted;
  return (
    <div className="flex flex-col items-end gap-2">
      {rotated && (
        <button type="button" title="Reset to north" aria-label="Reset map to north and flat"
          onClick={() => main?.getMap().easeTo({ bearing: 0, pitch: 0, duration: reducedMotion() ? 0 : 400 })}
          className={`${btn} rounded-full shadow-e1`}>
          <Icon name="navigation" fill className="text-danger" style={{ transform: `rotate(${-bearing}deg)` }} />
        </button>
      )}
      <button type="button" onClick={locate} disabled={locating} title="Show your location" aria-label="Show your location"
        className={`${btn} rounded-full shadow-e1`}>
        <Icon name="my_location" className={locating ? 'animate-pulse text-primary' : ''} />
      </button>
      <div className="flex flex-col overflow-hidden rounded-full shadow-e1">
        <button type="button" title="Zoom in" aria-label="Zoom in" className={btn} onClick={() => main?.zoomIn()}><Icon name="add" /></button>
        <span aria-hidden className="mx-2 h-px bg-outline" />
        <button type="button" title="Zoom out" aria-label="Zoom out" className={btn} onClick={() => main?.zoomOut()}><Icon name="remove" /></button>
      </div>
    </div>
  );
}
