'use client';
// "What's here?" / dropped pin (THEME.md §5.14). Desktop: a small card at the bottom centre of the map (panel closed);
// click it to open the full panel. Phone: half sheet with actions. Panel: address, coordinates, actions.

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMap } from 'react-map-gl/maplibre';
import { directionsHref, parseWaypoint } from '@/lib/routing';
import { useApp } from '@/components/shell/AppState';
import Icon from '@/components/ui/Icon';
import ShareDialog from '@/components/ui/ShareDialog';
import { useToast } from '@/components/ui/Toast';
import { RAIL_WIDTH, WORLD_VIEW, reducedMotion, useIsDesktop, useIsMobile, viewPadding } from '@/components/shell/useLayout';

type Address = { name: string; detail: string };

async function reverse(lat: number, lon: number): Promise<Address | null> {
  const r = await fetch(`/api/nominatim/reverse?lat=${lat}&lon=${lon}&format=jsonv2&zoom=17&accept-language=en`, { signal: AbortSignal.timeout(12_000) });
  if (!r.ok) return null;
  const d = await r.json();
  if (!d || d.error) return null;
  const a = d.address ?? {};
  const name = d.name || [a.road, a.house_number].filter(Boolean).join(' ') || a.village || a.town || a.city || a.county || 'Dropped pin';
  const detail = [a.village || a.town || a.city || a.county, a.state, a.country].filter((x) => x && x !== name).join(', ');
  return { name, detail };
}

export default function HerePanel() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { main } = useMap();
  const { setSelected, setPanelTitle, panelOpen, setPanelOpen } = useApp();
  const mobile = useIsMobile();
  const desktop = useIsDesktop();
  const at = parseWaypoint(params.get('at'));
  const [addr, setAddr] = useState<Address | null | undefined>(undefined);
  const [share, setShare] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!at) return;
    setSelected({ lon: at.lon, lat: at.lat });
    setPanelTitle('Dropped pin');
    const map = main?.getMap();
    // At world zoom almost every coordinate is in bounds, even on a fresh deep link.
    if (map && (map.getZoom() === WORLD_VIEW.zoom || !map.getBounds().contains([at.lon, at.lat])))
      map.flyTo({ center: [at.lon, at.lat], zoom: Math.max(map.getZoom(), 14), padding: viewPadding(), animate: map.getZoom() !== WORLD_VIEW.zoom && !reducedMotion() });
    let alive = true;
    setAddr(undefined);
    reverse(at.lat, at.lon).then((a) => alive && setAddr(a), () => alive && setAddr(null));
    return () => { alive = false; setSelected(null); };
  }, [at?.lat, at?.lon, main]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape closes the dropped-pin card, like its ✕ (only while the card is all there is; dialogs handle their own).
  const cardShown = !mobile && !panelOpen;
  useEffect(() => {
    if (!cardShown || share) return;
    const esc = (e: KeyboardEvent) =>
      e.key === 'Escape' && !e.defaultPrevented && !(e.target as HTMLElement).closest?.('input, textarea') && router.push('/');
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [cardShown, share, router]);

  if (!at) return <p className="px-6 py-4 text-fg2 t-body-md">This link is missing a location.</p>;
  const coords = `${at.lat.toFixed(5)}, ${at.lon.toFixed(5)}`;
  const q = `${at.lat.toFixed(5)},${at.lon.toFixed(5)}`;
  const wp = { label: addr?.name ?? coords, lat: at.lat, lon: at.lon };
  const title = addr === undefined ? 'Dropped pin' : addr?.name ?? 'Dropped pin';
  const copy = () => navigator.clipboard.writeText(coords).then(() => toast('Coordinates copied'), () => {});

  // Google's dropped-pin card over the map (desktop, panel closed).
  const card = mounted && cardShown && createPortal(
    <div className="fixed bottom-8 z-30 flex w-[360px] -translate-x-1/2 items-stretch overflow-hidden rounded-lg bg-surface shadow-e2"
      style={{ left: `calc(${desktop ? RAIL_WIDTH : 0}px + (100% - ${desktop ? RAIL_WIDTH : 0}px) / 2)` }}>
      <button type="button" onClick={() => setPanelOpen(true)} aria-label={`Open details for ${title}, ${coords}`} className="min-w-0 flex-1 px-4 py-3 text-left hover:bg-surface-container">
        <span className="block truncate t-title-md">{title}</span>
        <span className="block truncate text-fg2 t-body-md">{addr?.detail || coords}</span>
        <span className="block text-primary t-body-sm">{coords}</span>
      </button>
      <button type="button" aria-label="Close dropped pin" onClick={() => router.push('/')}
        className="grid w-12 place-items-center text-fg2 hover:bg-surface-dim"><Icon name="close" /></button>
    </div>,
    document.body,
  );

  const action = (href: string | null, icon: Parameters<typeof Icon>[0]['name'], label: string, primary = false, onClick?: () => void) => {
    const inner = (
      <>
        <span className={`grid size-10 place-items-center rounded-full ${primary ? 'bg-primary text-on-primary' : 'bg-primary-container text-on-primary-container'}`}><Icon name={icon} size={20} fill={primary} /></span>
        <span className="text-primary t-label-md">{label}</span>
      </>
    );
    const cls = 'flex w-[72px] flex-col items-center gap-1.5 rounded-xl py-1 hover:bg-surface-container';
    return <li>{href ? <Link href={href} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>}</li>;
  };

  return (
    <article aria-labelledby="here-title" className="pb-6">
      {card}
      <div className="flex items-start justify-between px-6 pt-2">
        <div className="min-w-0">
          <h1 id="here-title" className="t-title-lg">{title}</h1>
          {addr === undefined ? <span className="skeleton mt-2 block h-4 w-48" /> : addr?.detail && <p className="mt-1 text-fg2 t-body-md">{addr.detail}</p>}
        </div>
        <button type="button" aria-label="Close" onClick={() => router.push('/')}
          className="grid size-10 shrink-0 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="close" /></button>
      </div>
      <ul aria-label="Actions" className="flex justify-around px-3 pt-4 pb-3">
        {action(directionsHref(null, wp), 'directions', 'Directions', true)}
        {action(directionsHref(wp, null), 'trip_origin', 'From here')}
        {action(`/nearby?at=${q}`, 'radar', 'Nearby')}
        {action(null, 'share', 'Share', false, () => setShare(true))}
      </ul>
      <section className="border-t border-outline py-2">
        <button type="button" onClick={copy} aria-label={`Coordinates ${coords}. Copy`}
          className="flex min-h-12 w-full items-center gap-6 px-6 text-left t-body-md hover:bg-surface-container">
          <Icon name="my_location" className="text-primary" /><span className="flex-1">{coords}</span><Icon name="content_copy" size={18} className="text-fg2" />
        </button>
        <a href={`https://www.openstreetmap.org/?mlat=${at.lat}&mlon=${at.lon}#map=18/${at.lat}/${at.lon}`} target="_blank" rel="noopener"
          className="flex min-h-12 items-center gap-6 px-6 t-body-md hover:bg-surface-container">
          <Icon name="public" className="text-primary" /> View on OpenStreetMap
        </a>
        <a href={`https://www.openstreetmap.org/edit#map=18/${at.lat}/${at.lon}`} target="_blank" rel="noopener"
          className="flex min-h-12 items-center gap-6 px-6 t-body-md hover:bg-surface-container">
          <Icon name="add_location_alt" className="text-primary" /> Add a missing place here
        </a>
      </section>
      <p className="px-6 pt-2 text-fg2 t-body-sm">Address from Nominatim (OpenStreetMap).</p>
      {share && <ShareDialog title={title} subtitle={coords} url={window.location.href} onClose={() => setShare(false)} />}
    </article>
  );
}
