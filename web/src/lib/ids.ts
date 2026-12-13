// Place IDs, detail buckets and URL slugs. fnv1a and BUCKETS must match pipeline/build.py.

const BUCKETS = 1024;

export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(s)) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export const bucketOf = (id: string) => fnv1a(id) % BUCKETS;

/** Lowercase ASCII words joined by dashes; non-Latin names fall back to the type. */
export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

const ID_RE = /^(q|n|w|r|g)\d+$/;

/** "/place/kolmanskop-q213917" */
export function placeHref(id: string, name: string | undefined, type: string): string {
  const words = slugify(name || '') || slugify(type) || 'place';
  return `/place/${words}-${id}`;
}

/** "kolmanskop-q213917" -> "q213917"; null when the slug has no valid id. */
export function idFromSlug(slug: string): string | null {
  const id = slug.slice(slug.lastIndexOf('-') + 1);
  return ID_RE.test(id) ? id : null;
}

/** OSM element for an area URL: "r1942920" <-> Photon/Nominatim "R1942920". */
export const areaHref = (osm: string) => `/area/${osm.toLowerCase()}`;
export const isAreaId = (s: string) => /^[rw]\d+$/.test(s);
