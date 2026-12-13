// Shapes of the files pipeline/build.py writes to public/data, and how to turn them into a Place.

/** meta.json */
export type Meta = {
  families: string[];
  types: [name: string, family: number][];
  cell: number;
  buckets: number;
  total: number;
  updated: string;
  /** Build id: other data files are fetched as ?v=version, so cached files from an older build are never mixed in. */
  version?: string;
  cells: Record<string, number>;
  notable: CellRec[];
  /** [centreLon, centreLat, countsPerFamily] per 1-degree square */
  bins: [number, number, number[]][];
};

/** c/X_Y.json entry: [id, lon, lat, typeIndex, name?, image?] */
export type CellRec = [string, number, number, number, string?, string?];

/** p/N.json value: [lon, lat, typeIndex, name?, image?, wikipedia?, osm?, wikidata?, photoSource? ("n" = nearby photo),
 *  location? ("Town, Region, Country"), intro?, description?, wikiImage?] (the last three from Wikipedia) */
export type DetailRec = [number, number, number, string?, string?, string?, string?, string?, string?, string?, string?, string?, string?];

/** n/N.json value: nearby Commons photos [image ("d2/File.jpg"), metres away][] */
export type NearbyRec = [string, number][];

export type Place = {
  id: string;
  lon: number;
  lat: number;
  type: string;
  family: number;
  familyName: string;
  name?: string;
  image?: string;
  wikipedia?: string;
  osm?: string;
  geonames?: string;
  wikidata?: string;
  /** The photo is a geotagged Commons photo taken near the place, matched by name (not a confirmed photo of it). */
  photoNearby?: boolean;
  /** "Lüderitz, Karas Region, Namibia", worked out when the data was built */
  location?: string;
  /** Wikipedia's first paragraph, short description and lead image, fetched when the data was built */
  intro?: string;
  description?: string;
  wikiImage?: string;
};

export function toPlace(meta: Meta, id: string, d: DetailRec): Place {
  const [type, family] = meta.types[d[2]];
  return {
    id, lon: d[0], lat: d[1], type, family, familyName: meta.families[family],
    name: d[3] || undefined, image: d[4] || undefined, wikipedia: d[5] || undefined,
    osm: d[6] && d[6][0] !== 'g' ? d[6] : undefined, geonames: d[6]?.[0] === 'g' ? d[6].slice(1) : undefined, wikidata: d[7] || undefined, photoNearby: d[8] === 'n' || undefined,
    location: d[9] || undefined, intro: d[10] || undefined, description: d[11] || undefined, wikiImage: d[12] || undefined,
  };
}

/** Google Maps at this spot: visitors can browse Google's own photos there (we can't show them on our map). */
export const googleMapsHref = (p: { lat: number; lon: number }) =>
  `https://www.google.com/maps/search/?api=1&query=${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;

export const displayName = (p: { name?: string; type: string }) =>
  p.name || `Unnamed ${p.type}`;

export const typeLabel = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** "Castle ruin · Forts & military", or just "Ruins" when type and category say the same thing. */
export const kindLine = (type: string, family: string) =>
  type.toLowerCase() === family.toLowerCase() ? family : `${typeLabel(type)} · ${family}`;

// Images are stored as "d2/File name.jpg" (MD5 prefix → direct CDN path) or a plain file name.
const THUMB_STEPS = [120, 250, 330, 500, 960, 1280]; // sizes Wikimedia pre-renders and caches
const fileName = (img: string) => (img[2] === '/' ? img.slice(3) : img);

/** Smallest pre-rendered width that covers `px` device pixels. */
export const thumbStep = (px: number) => THUMB_STEPS.find((s) => s >= px) ?? 1280;

/** Same Commons thumbnail URL at another width ("/960px-" → "/330px-"). */
export const resizeThumb = (url: string, width: number) => url.replace(/\/\d+px-/, `/${thumbStep(width)}px-`);

/**
 * src/srcSet/sizes for an image shown `cssWidth` px wide (or `sizes` when it varies, e.g. full width on phones).
 * Width descriptors let the browser pick exactly what the screen needs: 500 px on a 1.2x laptop, 960 px on a phone.
 */
export function srcFor(urlAt: (w: number) => string, cssWidth: number, sizes = `${cssWidth}px`) {
  const w1 = thumbStep(cssWidth);
  const w2 = thumbStep(cssWidth * 2);
  const src = urlAt(w1);
  return w1 === w2 ? { src, srcSet: undefined, sizes: undefined } : { src, srcSet: `${src} ${w1}w, ${urlAt(w2)} ${w2}w`, sizes };
}

/** Fast CDN thumbnail on upload.wikimedia.org; falls back to the Special:FilePath redirect for other formats. */
export function commonsThumb(img: string, width = 500): string {
  const w = thumbStep(width);
  if (img[2] !== '/') return commonsRedirect(img, w);
  const h = img.slice(0, 2);
  const f = encodeURIComponent(fileName(img).replace(/ /g, '_'));
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h}/${f}/${w}px-${f}`;
}
/** Always works (also for images smaller than the width asked for), but costs a redirect. */
export const commonsRedirect = (img: string, width = 500) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileName(img))}?width=${width}`;
export const commonsPage = (img: string) =>
  `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(fileName(img).replace(/ /g, '_'))}`;

export function osmUrl(p: Place): string {
  if (p.osm) {
    const kind = { n: 'node', w: 'way', r: 'relation' }[p.osm[0] as 'n' | 'w' | 'r'];
    return `https://www.openstreetmap.org/${kind}/${p.osm.slice(1)}`;
  }
  return `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=17/${p.lat}/${p.lon}`;
}
