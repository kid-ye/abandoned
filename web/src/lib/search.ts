// Search: our abandoned places by name (sharded files) and areas via Photon. fold/words/shardKey mirror pipeline/rules.py.

import type { BBox } from './geo';
import { dataUrl } from './data';

export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const words = (s: string) => fold(s).split(/[\s\-–—,.;:()'"/&]+/).filter(Boolean);

export function shardKey(w: string): string {
  const c = w[0];
  if (/\d/.test(c)) return '0';
  if (c >= 'a' && c <= 'z') {
    const c2 = w[1] || '';
    return c + (c2 >= 'a' && c2 <= 'z' ? c2 : '_');
  }
  return 'u' + Math.floor(c.codePointAt(0)! / 64).toString(16);
}

/** [name, id, family, lon, lat, English article title when it adds words (searchable, not shown)] */
export type PlaceHit = [string, string, number, number, number, string?];
type Indexed = PlaceHit & { f?: string; w?: string[] };

const shards = new Map<string, Promise<Indexed[]>>();
function loadShard(key: string): Promise<Indexed[]> {
  let p = shards.get(key);
  if (!p) {
    p = dataUrl(`s/${key}.json`).then((u) => fetch(u))
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Indexed[]) => {
        for (const s of list) {
          s.f = fold(s[0]);
          s.w = words(`${s[0]} ${s[5] ?? ''}`);
        }
        return list;
      });
    p.catch(() => shards.delete(key));
    shards.set(key, p);
  }
  return p;
}

/** Every query word must start some word of the name; names starting with the whole query rank first. */
export function matchPlaces(list: Indexed[], term: string, limit = 6): PlaceHit[] {
  const tw = words(term);
  const ft = fold(term).trim();
  const seen = new Set<string>();
  const starts: PlaceHit[] = [];
  const other: PlaceHit[] = [];
  for (const s of list) {
    const sw = s.w ?? words(`${s[0]} ${s[5] ?? ''}`);
    if (!tw.every((q) => sw.some((w) => w.startsWith(q)))) continue;
    if (seen.has(s[1])) continue;
    seen.add(s[1]);
    ((s.f ?? fold(s[0])).startsWith(ft) || fold(s[5] ?? '').startsWith(ft) ? starts : other).push(s);
    if (starts.length >= limit) break;
  }
  return [...starts, ...other].slice(0, limit);
}

export async function searchPlaces(term: string): Promise<PlaceHit[]> {
  const tw = words(term);
  if (!tw.length) return [];
  return matchPlaces(await loadShard(shardKey(tw[0])), term);
}

export type AreaHit = { osm: string; name: string; label: string; kind: string; where: string; bbox: BBox; center: [number, number] };

const KIND: Record<string, string> = {
  country: 'Country', state: 'Region', region: 'Region', province: 'Region', county: 'County',
  district: 'District', city: 'City', town: 'Town', village: 'Village', hamlet: 'Village',
  suburb: 'Neighbourhood', island: 'Island', administrative: 'Region',
};

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | number[] | undefined> & { extent?: number[] };
};

/** Photon is a free shared service and is sometimes very slow; give up rather than leave a spinner up. */
export const PHOTON_TIMEOUT_MS = 6000;

/** Cities, regions and countries from Photon (OpenStreetMap geocoder built for type-ahead). */
export async function searchAreas(term: string, signal?: AbortSignal): Promise<AreaHit[]> {
  const limit = AbortSignal.timeout(PHOTON_TIMEOUT_MS);
  const r = await fetch(`/api/photon/api?q=${encodeURIComponent(term)}&limit=10&lang=en`, { signal: signal ? AbortSignal.any([signal, limit]) : limit });
  const d: { features: PhotonFeature[] } = await r.json();
  const seen = new Set<string>();
  const out: AreaHit[] = [];
  for (const f of d.features) {
    const p = f.properties;
    if (!['place', 'boundary'].includes(String(p.osm_key)) || !p.name) continue;
    const [lon, lat] = f.geometry.coordinates;
    const [w, n, e, s] = p.extent ?? [lon - 0.05, lat + 0.05, lon + 0.05, lat - 0.05];
    const name = String(p.name);
    const where = [p.state, p.country].filter((x) => x && x !== name).map(String);
    const label = [name, where.at(-1)].filter(Boolean).join(', ');
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({
      osm: `${String(p.osm_type).toLowerCase()}${p.osm_id}`, name, label,
      kind: KIND[String(p.osm_value)] ?? KIND[String(p.type)] ?? 'Area', where: where.join(', '), bbox: [w, s, e, n], center: [lon, lat],
    });
    if (out.length >= 4) break;
  }
  return out;
}

type NominatimHit = {
  osm_type: string; osm_id: number; name: string; category: string; addresstype: string;
  boundingbox: [string, string, string, string]; lat: string; lon: string; address?: Record<string, string>;
};

/**
 * Areas from Nominatim, for when Photon doesn't answer. Nominatim's usage policy forbids search-as-you-type, so call
 * this only when the person submits (Enter or the search button), never per keystroke.
 */
export async function searchAreasOnSubmit(term: string, signal?: AbortSignal): Promise<AreaHit[]> {
  const u = `/api/nominatim/search?q=${encodeURIComponent(term)}&format=jsonv2&limit=5&addressdetails=1&accept-language=en`;
  const r = await fetch(u, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(12_000)]) : AbortSignal.timeout(12_000) });
  if (!r.ok) throw new Error(`Nominatim ${r.status}`);
  const hits: NominatimHit[] = await r.json();
  return hits
    .filter((h) => ['boundary', 'place'].includes(h.category) && h.name)
    .map((h) => {
      const [s, n, w, e] = h.boundingbox.map(Number);
      const where = [h.address?.state, h.address?.country].filter((x): x is string => !!x && x !== h.name);
      return {
        osm: `${h.osm_type[0]}${h.osm_id}`, name: h.name, label: [h.name, where.at(-1)].filter(Boolean).join(', '),
        kind: KIND[h.addresstype] ?? 'Area', where: where.join(', '), bbox: [w, s, e, n], center: [Number(h.lon), Number(h.lat)],
      };
    });
}

/** photon: whether area suggestions have arrived ('ok'), are still coming, or Photon failed or timed out. */
export type SearchResults = { areas: AreaHit[]; places: PlaceHit[]; failed: boolean; photon: 'pending' | 'ok' | 'failed' };

/**
 * Areas (Photon) and abandoned places (our own files) for one term. `show` runs as each source answers, so our
 * places appear at once even while Photon is slow; `failed` is true only when both sources failed.
 */
export function searchAll(term: string, signal: AbortSignal, show: (r: SearchResults) => void): void {
  let areas: AreaHit[] = [], places: PlaceHit[] = [], failures = 0, pending = 2;
  let photon: SearchResults['photon'] = 'pending';
  const settle = () => {
    pending--;
    if (signal.aborted || (pending && !areas.length && !places.length)) return; // nothing to show yet
    show({ areas, places, failed: failures === 2, photon });
  };
  searchAreas(term, signal).then((v) => { areas = v; photon = 'ok'; }, () => { failures++; photon = 'failed'; }).finally(settle);
  searchPlaces(term).then((v) => { places = v; }, () => { failures++; }).finally(settle);
}
