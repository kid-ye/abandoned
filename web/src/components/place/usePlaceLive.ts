'use client';
// Details for a place (Wikipedia intro, location, photos), shared by the place panel, its carousel and the photo
// viewer. Most come with the data; only street photos (and a missing Wikipedia intro) are looked up live.

import { useEffect, useMemo, useState } from 'react';
import { fmtDistance } from '@/lib/geo';
import { getNearbyPhotos } from '@/lib/data';
import { streetPhotos, wikiSummary, type StreetPhoto, type WikiSummary } from '@/lib/live';
import type { NearbyRec } from '@/lib/places';
import { commonsPage, commonsThumb, resizeThumb, type Place } from '@/lib/places';

/** One photo, wherever it came from. `at(w)` gives a URL at least `w` px wide (or the only size there is). */
/** dist: metres from the place for nearby photos; undefined for the place's own photo. */
export type Slide = { key: string; at: (w: number) => string; alt: string; credit: string; page?: string; caption?: string; dist?: number };

export function usePlaceLive(place: Place) {
  const stored = useMemo<WikiSummary | null>(() => place.intro ? {
    extract: place.intro, description: place.description,
    thumbnail: place.wikiImage ? commonsThumb(place.wikiImage, 330) : undefined,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(place.wikipedia!.replace(/ /g, '_'))}`,
  } : null, [place.intro, place.description, place.wikiImage, place.wikipedia]);
  const [live, setLive] = useState<WikiSummary | null | undefined>(undefined);
  const [photos, setPhotos] = useState<NearbyRec | null>(null);
  const [street, setStreet] = useState<StreetPhoto[] | null>(null);

  useEffect(() => {
    let alive = true;
    setLive(place.wikipedia && !place.intro ? undefined : null); setPhotos(null); setStreet(null);
    if (place.wikipedia && !place.intro) wikiSummary(place.wikipedia).then((w) => alive && setLive(w), () => alive && setLive(null));
    getNearbyPhotos(place.id).then((p) => alive && setPhotos(p));
    streetPhotos(place.lat, place.lon).then((s) => alive && setStreet(s));
    return () => { alive = false; };
  }, [place.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const wiki = stored ?? live;
  const region = place.location ?? null;

  const name = place.name || `Unnamed ${place.type}`;
  const slides = useMemo<Slide[]>(() => {
    const out: Slide[] = [];
    if (place.image) {
      const img = place.image;
      out.push({ key: `s:${img}`, at: (w) => commonsThumb(img, w), alt: place.photoNearby ? `Photo taken near ${name}` : `Photo of ${name}`, credit: 'Wikimedia Commons', page: commonsPage(img),
        caption: place.photoNearby ? 'Nearby photo' : undefined });
    } else if (wiki?.thumbnail) {
      // Wikipedia's thumbnail is a CDN thumb URL, so it resizes like ours (the "original" can be many MB).
      const t = wiki.thumbnail;
      out.push({ key: `w:${t}`, at: (w) => (/\/\d+px-/.test(t) ? resizeThumb(t, w) : t), alt: `Photo of ${name}`, credit: 'Wikipedia', page: wiki.url });
    }
    // Street-level photos pointing at the place beat Commons photos that were merely taken nearby.
    for (const s of street ?? []) {
      out.push({
        key: `m:${s.id}`, at: (w) => (w > 1024 ? s.large : s.thumb), alt: `Street-level view towards ${name}, ${fmtDistance(s.dist)} away`,
        credit: [s.creator, 'Mapillary', 'CC BY-SA 4.0'].filter(Boolean).join(' · '), page: `https://www.mapillary.com/app/?pKey=${s.id}`,
        caption: s.year ? `Street view · ${s.year}` : 'Street view', dist: s.dist,
      });
    }
    for (const [img, dist] of photos ?? []) {
      const title = img.replace(/^[0-9a-f]{2}\//, '').replace(/\.\w+$/, '');
      out.push({
        key: `c:${img}`, at: (w) => commonsThumb(img, w), alt: `${title}, ${fmtDistance(dist)} away`,
        credit: 'Wikimedia Commons', page: commonsPage(img), caption: `Taken ${fmtDistance(dist)} away`, dist,
      });
    }
    return out;
  }, [place.image, place.photoNearby, name, wiki, street, photos]);

  return { wiki, region, photos, slides, loadingPhotos: photos === null || street === null || wiki === undefined };
}
