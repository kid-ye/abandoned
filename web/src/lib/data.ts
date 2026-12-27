'use client';
// Browser-side data loading with in-memory caches. Files are static, so each is fetched at most once.

import { bucketOf } from './ids';
import type { CellRec, DetailRec, Meta, NearbyRec, Place } from './places';
import { toPlace } from './places';

const cache = new Map<string, Promise<unknown>>();
export const DATA_ORIGIN = (process.env.NEXT_PUBLIC_DATA_CDN_ORIGIN ?? '').replace(/\/$/, '');
export const staticDataUrl = (path: string) => `${DATA_ORIGIN}/data/${path}`;
function getJson<T>(url: string): Promise<T> {
  let p = cache.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      return r.json() as Promise<T>;
    });
    p.catch(() => cache.delete(url)); // allow a retry after a network error
    cache.set(url, p);
  }
  return p;
}

export const getMeta = () => getJson<Meta>(staticDataUrl('meta.json'));

/** URL of a data file from the same build as meta.json. */
export const dataUrl = async (path: string) => `${staticDataUrl(path)}?v=${(await getMeta()).version ?? ''}`;

/** Synchronous view of cells that have finished loading, for list rendering. */
export const loadedCells = new Map<string, CellRec[]>();
export async function loadCell(key: string): Promise<CellRec[]> {
  const recs = await getJson<CellRec[]>(await dataUrl(`c/${key}.json`));
  loadedCells.set(key, recs);
  return recs;
}

export async function getPlace(id: string): Promise<Place | null> {
  const [meta, bucket] = await Promise.all([getMeta(), dataUrl(`p/${bucketOf(id)}.json`).then((u) => getJson<Record<string, DetailRec>>(u))]);
  const d = bucket[id];
  return d ? toPlace(meta, id, d) : null;
}

/** Geotagged Commons photos within 300 m of a place, found when the data was built. */
export async function getNearbyPhotos(id: string): Promise<NearbyRec> {
  const bucket = await getJson<Record<string, NearbyRec>>(await dataUrl(`n/${bucketOf(id)}.json`)).catch(() => ({} as Record<string, NearbyRec>));
  return bucket[id] ?? [];
}
