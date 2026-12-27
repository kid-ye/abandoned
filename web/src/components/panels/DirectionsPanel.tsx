'use client';
// Directions (THEME.md §5.12): mode tabs with a time under each, Google's From/To layout, route cards with
// "Details" steps (turn icons), and time callouts on the map that select a route when clicked.

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';
import { fmtDistance } from '@/lib/geo';
import type { IconName } from '@/lib/icons';
import {
  MODES, directionsHref, externalNav, fetchRoutes, fmtDuration, maneuverIcon, parseWaypoint, usefulSteps,
  type Mode, type Route, type Waypoint,
} from '@/lib/routing';
import { useApp } from '@/components/shell/AppState';
import Icon from '@/components/ui/Icon';
import { reducedMotion, viewPadding } from '@/components/shell/useLayout';
import WaypointField from '@/components/panels/WaypointField';

const MODE_ICON: Record<Mode, IconName> = { car: 'directions_car', foot: 'directions_walk', bike: 'directions_bike' };
type ByMode = Partial<Record<Mode, Route[] | 'error'>>;

export default function DirectionsPanel() {
  const params = useSearchParams();
  const router = useRouter();
  const { main } = useMap();
  const { setRoute, setSelected, setPanelTitle, area } = useApp();
  const from = useMemo(() => parseWaypoint(params.get('from')), [params]);
  const to = useMemo(() => parseWaypoint(params.get('to')), [params]);
  const mode: Mode = (['car', 'foot', 'bike'] as const).find((m) => m === params.get('mode')) ?? 'car';
  const [byMode, setByMode] = useState<ByMode>({});
  const [sel, setSel] = useState(0);
  const [attempt, retry] = useState(0);
  const [details, setDetails] = useState(false);

  const update = (f: Waypoint | null, t: Waypoint | null, m: Mode) => router.replace(directionsHref(f, t, m));

  useEffect(() => { setSelected(null); setPanelTitle('Directions'); }, [setSelected, setPanelTitle]);
  useEffect(() => () => setRoute(null), [setRoute]); // clear the map when leaving

  // All three modes at once, so each tab can show its time (Google does).
  useEffect(() => {
    setByMode({});
    setSel(0);
    setDetails(false);
    if (!from || !to) return;
    const ctl = new AbortController();
    for (const m of MODES.map((x) => x.id))
      fetchRoutes(from, to, m, ctl.signal)
        .then((rs) => setByMode((b) => ({ ...b, [m]: rs })))
        .catch((e) => { if (e.name !== 'AbortError') setByMode((b) => ({ ...b, [m]: 'error' })); });
    return () => ctl.abort();
  }, [from?.lat, from?.lon, to?.lat, to?.lon, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setSel(0); setDetails(false); }, [mode]);
  const current = byMode[mode];
  const routes = Array.isArray(current) ? current : null;

  // Frame the routes once they arrive for the chosen mode.
  useEffect(() => {
    if (!routes?.length || !from || !to) return;
    const all = routes.flatMap((r) => r.coords).concat([[from.lon, from.lat], [to.lon, to.lat]]);
    const xs = all.map((c) => c[0]), ys = all.map((c) => c[1]);
    main?.getMap().fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]],
      { padding: viewPadding(64), maxZoom: 16, animate: !reducedMotion() });
  }, [routes, main]); // eslint-disable-line react-hooks/exhaustive-deps

  // Draw on the map: routes, A/B ends, and a clickable time callout per route.
  useEffect(() => {
    if (!from && !to) return setRoute(null);
    setRoute({
      routes: routes?.map((r) => r.coords) ?? [], selected: sel, from: from ?? undefined, to: to ?? undefined,
      labels: routes?.map((r) => `${fmtDuration(r.duration)}|${fmtDistance(r.distance)}`), // time|distance
      onSelect: (i) => { setSel(i); setDetails(false); },
    });
  }, [routes, sel, from, to, setRoute]);

  const route = routes?.[sel];
  const ext = to ? externalNav(from, to, mode) : null;
  const fastest = routes?.length ? Math.min(...routes.map((r) => r.duration)) : 0;
  const loading = !!from && !!to && current === undefined;

  return (
    <div className="pb-6 max-md:pb-10">
      <div className="flex items-center justify-between px-6 pt-2 pb-2">
        <h1 className="t-title-lg">Directions</h1>
        <button type="button" aria-label="Close directions" onClick={() => router.push(area ? `/area/${area.osm}` : '/')}
          className="grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="close" /></button>
      </div>

      {/* Travel modes with their times */}
      <div role="radiogroup" aria-label="Travel mode" className="flex gap-1 px-4">
        {MODES.map((m) => {
          const r = byMode[m.id];
          const t = Array.isArray(r) && r.length ? fmtDuration(Math.min(...r.map((x) => x.duration))) : r === 'error' || (Array.isArray(r) && !r.length) ? '—' : from && to ? '…' : '';
          const on = mode === m.id;
          return (
            <button key={m.id} type="button" role="radio" aria-checked={on} aria-label={`${m.label}${t && t !== '…' ? `, ${t}` : ''}`}
              onClick={() => update(from, to, m.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 ${on ? 'bg-primary-container text-on-primary-container' : 'text-fg2 hover:bg-surface-dim'}`}>
              <Icon name={MODE_ICON[m.id]} size={22} fill={on} />
              <span className="t-label-md">{t || m.label}</span>
            </button>
          );
        })}
      </div>

      {/* From / To */}
      <div className="mt-3 max-md:mt-1 flex items-center gap-3 px-4">
        <div aria-hidden className="flex flex-col items-center self-stretch pt-3.5 pb-2.5">
          <span className="size-3.5 rounded-full border-[3px] border-fg bg-surface" />
          <span className="my-1 flex-1 border-l-2 border-dotted border-fg2" />
          <Icon name="location_on" size={20} fill className="text-danger" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <WaypointField label="From" value={from} onChange={(w) => update(w, to, mode)} autoFocus={!from} />
          <WaypointField label="To" value={to} onChange={(w) => update(from, w, mode)} autoFocus={!!from && !to} />
        </div>
        <button type="button" aria-label="Swap start and destination" title="Reverse starting point and destination" onClick={() => update(to, from, mode)}
          className="grid size-10 shrink-0 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="swap_vert" /></button>
      </div>

      <div aria-live="polite" className="px-6 pt-4 max-md:pt-1">
        {loading && <div className="space-y-2" aria-label="Finding routes"><span className="skeleton block h-16" /><span className="skeleton block h-16" /></div>}
        {current === 'error' && <p className="flex items-center gap-2 text-fg2 t-body-md"><Icon name="error" size={20} className="text-danger" />The route service didn’t answer. Check your connection.
          <button type="button" className="min-h-11 shrink-0 px-2 text-primary t-label-lg" onClick={() => retry((n) => n + 1)}>Try again</button></p>}
        {routes && !routes.length && <p className="text-fg2 t-body-md">No {MODES.find((m) => m.id === mode)!.label.toLowerCase()} route found between these points. Try another travel mode, or pick a point on a road.</p>}
        {!from && !to && <p className="text-fg2 t-body-md">Choose a start and a destination, or right-click the map and pick “Directions from here”.</p>}
      </div>

      {routes && routes.length > 0 && (
        <>
          <ul role="radiogroup" aria-label="Route options" className="mt-2 border-t border-outline">
            {routes.map((r, i) => (
              <li key={i} className="border-b border-outline">
                <div className={`flex border-l-4 ${sel === i ? 'border-primary bg-surface-container' : 'border-transparent'}`}>
                  <button type="button" role="radio" aria-checked={sel === i} onClick={() => { setSel(i); setDetails(false); }}
                    className="flex min-w-0 flex-1 items-start gap-4 px-5 py-3 text-left hover:bg-surface-container">
                    <Icon name={MODE_ICON[mode]} className="mt-0.5 text-fg2" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate t-body-md">{r.summary ? `via ${r.summary}` : i === 0 ? 'Fastest route' : 'Alternative route'}</span>
                      {r.duration === fastest && routes.length > 1 && <span className="block text-fg2 t-body-sm">Fastest route</span>}
                    </span>
                    <span className="text-right">
                      <span className={`block t-title-md ${r.duration === fastest ? 'text-success' : ''}`}>{fmtDuration(r.duration)}</span>
                      <span className="block text-fg2 t-body-sm">{fmtDistance(r.distance)}</span>
                    </span>
                  </button>
                </div>
                {sel === i && (
                  <div className="flex gap-2 px-6 pb-3 pl-[60px]">
                    <button type="button" onClick={() => setDetails((d) => !d)} aria-expanded={details} aria-controls="route-steps"
                      className="h-9 rounded-full border border-outline px-4 text-primary t-label-lg hover:bg-surface-dim">{details ? 'Hide details' : 'Details'}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {route && details && (
            <section id="route-steps" aria-label="Steps" className="pt-2">
              <ol>
                {usefulSteps(route.steps).map((s, i) => (
                  <li key={i} className="flex items-start gap-5 px-6 py-2.5">
                    <Icon name={maneuverIcon(s)} className="text-fg2" />
                    <span className="flex-1 border-b border-outline pb-2.5 t-body-md">
                      {s.text}
                      {s.distance > 0 && <span className="block text-fg2 t-body-sm">{fmtDistance(s.distance)}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {ext && (
            <div className="flex flex-wrap items-center gap-2 px-6 pt-4 max-md:px-3 max-md:pt-2">
              <span className="text-fg2 t-body-md max-md:sr-only">Navigate with</span>
              <a href={ext.google} target="_blank" rel="noopener" className="flex h-9 items-center gap-1 rounded-full border border-outline px-3 text-primary t-label-lg hover:bg-surface-dim">Google Maps <Icon name="open_in_new" size={16} /></a>
              <a href={ext.apple} target="_blank" rel="noopener" className="flex h-9 items-center gap-1 rounded-full border border-outline px-3 text-primary t-label-lg hover:bg-surface-dim">Apple Maps <Icon name="open_in_new" size={16} /></a>
            </div>
          )}
          <p className="px-6 pt-4 text-fg2 t-body-sm">Routes by OSRM on OpenStreetMap data (FOSSGIS). Abandoned sites are often reached by unmaintained tracks: check access before you go.</p>
        </>
      )}
    </div>
  );
}
