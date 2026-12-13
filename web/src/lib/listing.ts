// "Places in view / in this area": which records to list, totals per category, photos first.
import { cellsInBox, type BBox } from './geo';
import type { CellRec, Meta } from './places';

export type Listing = { rows: CellRec[]; total: number; famCounts: number[]; loading: boolean };

// A view up to one cell wide touches at most 4 cells, so any city-sized view lists every place; wider views list
// notable places only. Capping cells, not places, keeps dense cities listed as the data grows.
// ponytail: worst case is the 4 densest neighbours (~90k places, ~6 MB raw JSON); split cells if that gets slow.
const MAX_FULL_CELLS = 4;

export function canListAll(meta: Meta, box: BBox): boolean {
  return cellsInBox(box, meta.cell, meta.cells).length <= MAX_FULL_CELLS;
}

const score = (r: CellRec) => (r[5] ? 2 : 0) + (r[4] ? 1 : 0);

/**
 * full: list every place from loaded cells. Otherwise: notable places plus totals from the count bins.
 * within: decides membership (bounding box, or an area's real border).
 */
export function computeListing(
  meta: Meta,
  box: BBox,
  within: (lon: number, lat: number) => boolean,
  active: number[],
  full: boolean,
  cells: Map<string, CellRec[]>,
): Listing {
  const on = (f: number) => active.length === 0 || active.includes(f); // none selected = all
  const famCounts = meta.families.map(() => 0);
  const rows: CellRec[] = [];
  let loading = false;
  if (full) {
    for (const key of cellsInBox(box, meta.cell, meta.cells)) {
      const recs = cells.get(key);
      if (!recs) { loading = true; continue; }
      for (const r of recs) {
        if (!within(r[1], r[2])) continue;
        const fam = meta.types[r[3]][1];
        famCounts[fam]++;
        if (on(fam)) rows.push(r);
      }
    }
    rows.sort((a, b) => score(b) - score(a));
  } else {
    for (const [lon, lat, c] of meta.bins) if (within(lon, lat)) c.forEach((v, i) => { famCounts[i] += v; });
    for (const r of meta.notable) if (within(r[1], r[2]) && on(meta.types[r[3]][1])) rows.push(r);
  }
  const total = full ? rows.length : famCounts.reduce((t, v, i) => t + (on(i) ? v : 0), 0);
  return { rows, total, famCounts, loading };
}
