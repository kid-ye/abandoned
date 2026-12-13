// Small geometry helpers: bounding boxes, data cells, point-in-polygon, distances.

export type BBox = [west: number, south: number, east: number, north: number];
export type Polys = number[][][][]; // MultiPolygon coordinates

export function cellsInBox([w, s, e, n]: BBox, cell: number, exists: Record<string, number>): string[] {
  const cols = 360 / cell;
  const keys: string[] = [];
  if (e < w) e += 360; // crosses the antimeridian
  const x0 = Math.floor((w + 180) / cell);
  const x1 = Math.min(Math.floor((e + 180) / cell), x0 + cols - 1);
  const y0 = Math.floor((Math.max(s, -90) + 90) / cell);
  const y1 = Math.floor((Math.min(n, 89.999) + 90) / cell);
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) keys.push(`${((x % cols) + cols) % cols}_${y}`);
  return keys.filter((k) => exists[k]);
}

export function inBox([w, s, e, n]: BBox, lon: number, lat: number): boolean {
  return lat >= s && lat <= n && (w <= e ? lon >= w && lon <= e : lon >= w || lon <= e);
}

/** Even-odd ray casting over every ring of every polygon: handles islands and holes alike. */
export function inPolys(polys: Polys, x: number, y: number): boolean {
  let inside = false;
  for (const poly of polys)
    for (const ring of poly)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
  return inside;
}

/** Great-circle distance in metres. */
export function distance(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const r = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

/** Compass bearing in degrees (0 = north, clockwise) from point 1 to point 2. */
export function bearing(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const r = Math.PI / 180;
  const y = Math.sin((lon2 - lon1) * r) * Math.cos(lat2 * r);
  const x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos((lon2 - lon1) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}

export const fmtDistance = (m: number) =>
  m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : m < 10000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 1000)} km`;
