// The live lookups left when a place opens: Mapillary street photos (through our /api proxy), and Wikipedia for the
// rare article the data build didn't get. Location, intro and nearby Commons photos come with the data.
// Each is cached per key for the visit, so re-renders and going back to a place cost nothing.

import { bearing, distance } from './geo';

const cache = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    p = load();
    p.catch(() => cache.delete(key)); // let a failed lookup retry next time
    cache.set(key, p);
  }
  return p;
}

export type WikiSummary = { extract: string; description?: string; thumbnail?: string; original?: string; url?: string };

export function wikiSummary(title: string): Promise<WikiSummary | null> {
  return once(`wiki:${title}`, async () => {
    const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const d = await r.json();
    // type 'standard': not a disambiguation page
    return d.extract && d.type === 'standard' ? { extract: d.extract, description: d.description, thumbnail: d.thumbnail?.source, original: d.originalimage?.source, url: d.content_urls?.desktop?.page } : null;
  });
}

/** A Mapillary street-level photo (CC BY-SA 4.0). */
export type StreetPhoto = { id: string; thumb: string; large: string; dist: number; year?: number; creator?: string };
export type MlyImage = {
  id: string; thumb_1024_url?: string; thumb_2048_url?: string; captured_at?: number; compass_angle?: number;
  computed_compass_angle?: number; geometry: { coordinates: [number, number] }; computed_geometry?: { coordinates: [number, number] };
  is_pano?: boolean; sequence?: string; creator?: { username?: string };
};

const FACING = 50; // degrees either side of straight at the place
const STREET_RADIUS = 150; // metres

/** Mapillary photos taken within STREET_RADIUS and pointing at the place, nearest first, one per drive (sequence):
 *  neighbouring frames of one sequence look the same. Panoramas are left out (their thumbnails are flat 360° strips). */
export function pickStreetPhotos(imgs: MlyImage[], lat: number, lon: number, max = 6): StreetPhoto[] {
  const seen = new Set<string>();
  return imgs
    .flatMap((m) => {
      const [x, y] = (m.computed_geometry ?? m.geometry).coordinates;
      const angle = m.computed_compass_angle ?? m.compass_angle;
      const dist = distance(x, y, lon, lat);
      if (m.is_pano || !m.thumb_1024_url || angle == null || dist > STREET_RADIUS) return [];
      const off = Math.abs(((bearing(x, y, lon, lat) - angle + 540) % 360) - 180);
      // Within ~10 m the place fills the frame whichever way the camera points.
      return off <= FACING || dist < 10 ? [{ m, dist }] : [];
    })
    .sort((a, b) => a.dist - b.dist)
    .filter(({ m }) => !m.sequence || (!seen.has(m.sequence) && !!seen.add(m.sequence)))
    .slice(0, max)
    .map(({ m, dist }) => ({
      id: m.id, thumb: m.thumb_1024_url!, large: m.thumb_2048_url ?? m.thumb_1024_url!, dist,
      year: m.captured_at ? new Date(m.captured_at).getFullYear() : undefined, creator: m.creator?.username,
    }));
}

/** Street-level photos of the place from Mapillary, via /api/mapillary (token and cache on the server); [] on error. */
export function streetPhotos(lat: number, lon: number): Promise<StreetPhoto[]> {
  return once(`street:${lat},${lon}`, async () => {
    const dy = STREET_RADIUS / 111_320, dx = dy / Math.max(Math.cos((lat * Math.PI) / 180), 0.01);
    const q = new URLSearchParams({
      bbox: [lon - dx, lat - dy, lon + dx, lat + dy].map((v) => v.toFixed(6)).join(','), limit: '200',
      fields: 'id,thumb_1024_url,thumb_2048_url,captured_at,compass_angle,computed_compass_angle,geometry,computed_geometry,is_pano,sequence,creator',
    });
    const r = await fetch(`/api/mapillary/images?${q}`, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`Mapillary ${r.status}`);
    return pickStreetPhotos((await r.json()).data ?? [], lat, lon);
  }).catch(() => []);
}
