// Directions. Uses the FOSSGIS OSRM servers that openstreetmap.org uses (free, no key, fair use).
// Swap `fetchRoutes` for OpenRouteService or a self-hosted Valhalla later; the rest of the app won't notice.

import type { IconName } from './icons';

export type Mode = 'car' | 'foot' | 'bike';
export type Waypoint = { label: string; lon: number; lat: number };
type Step = { text: string; distance: number; type: string; modifier?: string };
export type Route = { coords: [number, number][]; distance: number; duration: number; summary: string; steps: Step[] };

export const MODES: { id: Mode; label: string }[] = [
  { id: 'car', label: 'Drive' },
  { id: 'foot', label: 'Walk' },
  { id: 'bike', label: 'Cycle' },
];

const BASE = '/api/osrm'; // routing.openstreetmap.de through our cache (app/api)
const PROFILE: Record<Mode, string> = { car: 'routed-car', foot: 'routed-foot', bike: 'routed-bike' };

type OsrmStep = {
  distance: number;
  name: string;
  ref?: string;
  maneuver: { type: string; modifier?: string; exit?: number };
};
type OsrmRoute = { distance: number; duration: number; geometry: { coordinates: [number, number][] }; legs: { summary: string; steps: OsrmStep[] }[] };

export async function fetchRoutes(from: Waypoint, to: Waypoint, mode: Mode, signal?: AbortSignal): Promise<Route[]> {
  const url = `${BASE}/${PROFILE[mode]}/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson&alternatives=true&steps=true`;
  const limit = AbortSignal.timeout(15_000);
  const r = await fetch(url, { signal: signal ? AbortSignal.any([signal, limit]) : limit });
  if (!r.ok) throw new Error(`Routing failed (${r.status})`);
  const d: { code: string; routes?: OsrmRoute[] } = await r.json();
  if (d.code !== 'Ok' || !d.routes?.length) return [];
  return d.routes.map((rt) => ({
    coords: rt.geometry.coordinates,
    distance: rt.distance,
    duration: rt.duration,
    summary: rt.legs[0]?.summary || '',
    steps: rt.legs.flatMap((l) => l.steps).map((s) => ({
      text: instruction(s), distance: s.distance, type: s.maneuver.type, modifier: s.maneuver.modifier,
    })),
  }));
}

const DIR: Record<string, string> = {
  uturn: 'Make a U-turn', 'sharp right': 'Turn sharp right', right: 'Turn right', 'slight right': 'Bear right',
  straight: 'Continue straight', 'slight left': 'Bear left', left: 'Turn left', 'sharp left': 'Turn sharp left',
};
const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : Math.min(n % 10, 4) % 4] || 'th'}`;

/** Plain-English sentence for an OSRM maneuver. */
export function instruction(s: OsrmStep): string {
  const road = s.name || s.ref || '';
  const onto = road ? ` onto ${road}` : '';
  const { type, modifier, exit } = s.maneuver;
  const turn = (modifier && DIR[modifier]) || 'Continue';
  switch (type) {
    case 'depart': return road ? `Head out on ${road}` : 'Head out';
    case 'arrive': return 'Arrive at your destination';
    case 'roundabout': case 'rotary': case 'exit roundabout': case 'exit rotary':
      return exit ? `At the roundabout, take the ${ordinal(exit)} exit${onto}` : `Go through the roundabout${onto}`;
    case 'roundabout turn': return `At the roundabout, ${turn.toLowerCase()}${onto}`;
    case 'merge': return `Merge${onto}`;
    case 'on ramp': return `Take the ramp${onto}`;
    case 'off ramp': return `Take the exit${onto}`;
    case 'fork': return `Keep ${modifier?.includes('left') ? 'left' : 'right'} at the fork${onto}`;
    case 'end of road': return `At the end of the road, ${turn.toLowerCase()}${onto}`;
    case 'new name': case 'continue': return modifier && modifier !== 'straight' && modifier !== 'uturn' ? `${turn}${onto}` : modifier === 'uturn' ? `Make a U-turn${onto}` : road ? `Continue on ${road}` : 'Continue';
    default: return `${turn}${onto}`;
  }
}

/** Steps worth listing: drop the zero-length "new name" noise OSRM emits on straight roads. */
export const usefulSteps = (steps: Step[]) =>
  steps.filter((s, i) => i === 0 || i === steps.length - 1 || s.type !== 'new name' || s.distance > 0);

export function fmtDuration(seconds: number): string {
  const m = Math.round(seconds / 60);
  if (m < 60) return `${Math.max(1, m)} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

// URL form: "Bhangarh Fort@27.09590,76.28748" (label optional).
export function formatWaypoint(w: Waypoint): string {
  return `${w.label ? `${w.label}@` : ''}${w.lat.toFixed(5)},${w.lon.toFixed(5)}`;
}
export function parseWaypoint(s: string | null): Waypoint | null {
  if (!s) return null;
  const at = s.lastIndexOf('@');
  const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(s.slice(at + 1).trim());
  if (!m) return null;
  const lat = +m[1], lon = +m[2];
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { label: at > 0 ? s.slice(0, at) : `${lat.toFixed(5)}, ${lon.toFixed(5)}`, lat, lon };
}

export function directionsHref(from: Waypoint | null, to: Waypoint | null, mode: Mode = 'car'): string {
  const q = new URLSearchParams();
  if (from) q.set('from', formatWaypoint(from));
  if (to) q.set('to', formatWaypoint(to));
  if (mode !== 'car') q.set('mode', mode);
  return `/directions?${q}`;
}

/** Hand-off for turn-by-turn navigation on a phone. */
export function externalNav(from: Waypoint | null, to: Waypoint, mode: Mode) {
  const g = new URLSearchParams({ api: '1', destination: `${to.lat},${to.lon}`, travelmode: { car: 'driving', foot: 'walking', bike: 'bicycling' }[mode] });
  if (from) g.set('origin', `${from.lat},${from.lon}`);
  const a = new URLSearchParams({ daddr: `${to.lat},${to.lon}`, dirflg: { car: 'd', foot: 'w', bike: 'b' }[mode] });
  if (from) a.set('saddr', `${from.lat},${from.lon}`);
  return { google: `https://www.google.com/maps/dir/?${g}`, apple: `https://maps.apple.com/?${a}` };
}

/** Material Symbol for a step, like Google's turn arrows. */
export function maneuverIcon(s: Pick<Step, 'type' | 'modifier'>): IconName {
  const left = s.modifier?.includes('left');
  switch (s.type) {
    case 'depart': return 'trip_origin';
    case 'arrive': return 'flag';
    case 'roundabout': case 'rotary': case 'exit roundabout': case 'exit rotary': case 'roundabout turn': return 'roundabout_right';
    case 'merge': return 'merge';
    case 'on ramp': case 'off ramp': return left ? 'ramp_left' : 'ramp_right';
    case 'fork': return left ? 'fork_left' : 'fork_right';
  }
  const byModifier: Record<string, IconName> = {
    left: 'turn_left', right: 'turn_right', 'slight left': 'turn_slight_left', 'slight right': 'turn_slight_right',
    'sharp left': 'turn_sharp_left', 'sharp right': 'turn_sharp_right', uturn: 'u_turn_left', straight: 'straight',
  };
  return (s.modifier && byModifier[s.modifier]) || 'straight';
}
