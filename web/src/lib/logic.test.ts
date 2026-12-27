import { describe, expect, it, vi } from 'vitest';
import { cellsInBox, distance, inBox, inPolys } from './geo';
import { pickStreetPhotos, type MlyImage } from './live';
import { bucketOf, fnv1a, idFromSlug, placeHref, slugify } from './ids';
import { canListAll, computeListing } from './listing';
import { makeCache, makeQueue } from './serverCache';
import { commonsPage, commonsThumb, resizeThumb, srcFor, thumbStep, type Meta } from './places';
import { fmtDuration, formatWaypoint, instruction, parseWaypoint } from './routing';
import { fold, matchPlaces, searchAll, shardKey, words, type PlaceHit, type SearchResults } from './search';

describe('ids (must match pipeline/build.py)', () => {
  it('hashes like the Python builder', () => {
    // Reference values printed by pipeline/build.py fnv1a
    expect(fnv1a('q213917')).toBe(2469773961);
    expect(fnv1a('w12345')).toBe(2944916965);
    expect(fnv1a('r1942920')).toBe(2670768418);
    expect(fnv1a('é')).toBe(513665217);
    expect(bucketOf('q213917')).toBe(649);
    expect(bucketOf('n1')).toBe(0);
  });
  it('builds and parses place URLs', () => {
    expect(placeHref('q213917', 'Kolmanskop', 'ghost town')).toBe('/place/kolmanskop-q213917');
    expect(placeHref('w5', undefined, 'castle ruin')).toBe('/place/castle-ruin-w5');
    expect(placeHref('n7', 'Залишки', 'ruins')).toBe('/place/ruins-n7');
    expect(slugify('Château d’Écouen!')).toBe('chateau-d-ecouen');
    expect(idFromSlug('kolmanskop-q213917')).toBe('q213917');
    expect(idFromSlug('q213917')).toBe('q213917');
    expect(idFromSlug('abandoned-mine-g5394817')).toBe('g5394817');
    expect(idFromSlug('kolmanskop')).toBeNull();
  });
});

describe('Commons images', () => {
  it('links straight to the CDN at a standard width when the MD5 prefix is known', () => {
    expect(commonsThumb('d2/01Kolmannskuppe.jpg', 800)).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d2/01Kolmannskuppe.jpg/960px-01Kolmannskuppe.jpg');
    expect(commonsThumb('d2/01Kolmannskuppe.jpg', 100)).toContain('/120px-');
    expect(commonsPage('d2/Old mill.jpg')).toBe('https://commons.wikimedia.org/wiki/File:Old_mill.jpg');
  });
  it('asks for the smallest standard size that covers the slot, with a 2x version', () => {
    expect(thumbStep(56)).toBe(120);
    expect(thumbStep(408)).toBe(500);
    expect(srcFor((w) => `x/${w}px-a.jpg`, 408)).toEqual({ src: 'x/500px-a.jpg', srcSet: 'x/500px-a.jpg 500w, x/960px-a.jpg 960w', sizes: '408px' });
    expect(srcFor((w) => `x/${w}px-a.jpg`, 56).srcSet).toBeUndefined(); // 120 px already covers 2x
    expect(resizeThumb('https://thumb.wikimedia.org/a/b/X.jpg/330px-X.jpg?utm=1', 900)).toBe('https://thumb.wikimedia.org/a/b/X.jpg/960px-X.jpg?utm=1');
  });
  it('falls back to the redirect for other formats', () => {
    expect(commonsThumb('Plan.tif', 500)).toBe('https://commons.wikimedia.org/wiki/Special:FilePath/Plan.tif?width=500');
  });
});

describe('search (must match pipeline/rules.py)', () => {
  it('folds accents and splits words', () => {
    expect(fold('Château')).toBe('chateau');
    expect(words('Bhangarh Haunted-Fort (ruins)')).toEqual(['bhangarh', 'haunted', 'fort', 'ruins']);
  });
  it('picks the same shard files as the builder', () => {
    expect(words('Château de Bhangarh 1912 Залишки').map(shardKey)).toEqual(['ch', 'de', 'bh', '0', 'u10']);
  });
  it('matches any word of a name, whole-name prefix first', () => {
    const list: PlaceHit[] = [
      ['Bhangarh Haunted Fort', 'q1', 4, 0, 0],
      ['Fort Bhangarh', 'q2', 4, 0, 0],
      ['Bhangi Gate', 'q3', 0, 0, 0],
    ];
    expect(matchPlaces(list, 'bhang').map((s) => s[1])).toEqual(['q1', 'q3', 'q2']);
    expect(matchPlaces(list, 'haunted fort').map((s) => s[1])).toEqual(['q1']);
  });
  it('matches the English article title too', () => {
    expect(matchPlaces([['Prypiat', 'q1', 0, 0, 0, 'Pripyat']], 'pripy').map((s) => s[1])).toEqual(['q1']);
  });
});

describe('geo', () => {
  const square = [[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]]];
  it('point in polygon with a hole', () => {
    expect(inPolys(square, 2, 2)).toBe(true);
    expect(inPolys(square, 5, 5)).toBe(false); // in the hole
    expect(inPolys(square, 11, 5)).toBe(false);
  });
  it('bounding boxes across the antimeridian', () => {
    expect(inBox([170, -10, -170, 10], 179, 0)).toBe(true);
    expect(inBox([170, -10, -170, 10], 0, 0)).toBe(false);
    expect(cellsInBox([175, 0, -175, 4], 5, { '71_18': 1, '0_18': 1, '36_18': 1 })).toEqual(['71_18', '0_18']);
  });
  it('distance', () => {
    expect(Math.round(distance(0, 0, 0, 1) / 1000)).toBe(111);
  });
});

describe('routing', () => {
  const step = (type: string, modifier?: string, name = '', exit?: number) =>
    ({ distance: 100, name, maneuver: { type, modifier, exit } });
  it('writes plain-English steps', () => {
    expect(instruction(step('depart', undefined, 'Spandauer Straße'))).toBe('Head out on Spandauer Straße');
    expect(instruction(step('turn', 'left', 'Stralauer Straße'))).toBe('Turn left onto Stralauer Straße');
    expect(instruction(step('turn', 'slight right'))).toBe('Bear right');
    expect(instruction(step('roundabout', undefined, 'A 100', 2))).toBe('At the roundabout, take the 2nd exit onto A 100');
    expect(instruction(step('new name', 'straight', 'Holzmarktstraße'))).toBe('Continue on Holzmarktstraße');
    expect(instruction(step('arrive'))).toBe('Arrive at your destination');
  });
  it('round-trips waypoints through the URL', () => {
    const w = parseWaypoint(formatWaypoint({ label: 'Bhangarh Fort', lat: 27.0959, lon: 76.28748 }));
    expect(w).toEqual({ label: 'Bhangarh Fort', lat: 27.0959, lon: 76.28748 });
    expect(parseWaypoint('52.5,13.4')?.label).toBe('52.50000, 13.40000');
    expect(parseWaypoint('Somewhere@95,10')).toBeNull();
    expect(parseWaypoint('nonsense')).toBeNull();
  });
  it('formats durations', () => {
    expect(fmtDuration(1452)).toBe('24 min');
    expect(fmtDuration(20)).toBe('1 min');
    expect(fmtDuration(7200)).toBe('2 h');
    expect(fmtDuration(5400)).toBe('1 h 30 min');
  });
});

describe('listing', () => {
  const meta = {
    families: ['Ruins', 'Ghost towns'], types: [['ruins', 0], ['ghost town', 1]], cell: 5, buckets: 1024, total: 3,
    updated: '', cells: { '36_18': 3 }, notable: [], bins: [[0.5, 0.5, [2, 1]]],
  } as unknown as Meta;
  const cells = new Map([['36_18', [['a', 1, 1, 0], ['b', 2, 2, 1, 'Ghost', 'x.jpg'], ['c', 3, 3, 0, 'Named']]]]) as never;
  it('lists every place, photos then names first, counting per category', () => {
    const l = computeListing(meta, [0, 0, 4, 4], () => true, [0, 1], true, cells);
    expect(l.rows.map((r) => r[0])).toEqual(['b', 'c', 'a']);
    expect(l.famCounts).toEqual([2, 1]);
    expect(l.total).toBe(3);
  });
  it('respects the category filter but keeps counts for every category', () => {
    const l = computeListing(meta, [0, 0, 4, 4], () => true, [0], true, cells);
    expect(l.rows.map((r) => r[0])).toEqual(['c', 'a']);
    expect(l.famCounts).toEqual([2, 1]);
  });
  it('lists a city view in full however dense its cells are, but not a country', () => {
    const dense = { ...meta, cell: 5, cells: { '35_28': 30000, '36_28': 30000, '35_29': 30000, '36_29': 30000, '37_28': 1 } } as Meta;
    expect(canListAll(dense, [-0.2, 51.4, 0.1, 51.6])).toBe(true); // London: two dense cells
    expect(canListAll(dense, [-1, 49, 11, 60])).toBe(false); // spans 5 cells with places
  });
  it('uses count bins when the area is too big to load', () => {
    const l = computeListing(meta, [0, 0, 4, 4], () => true, [1], false, cells);
    expect(l.total).toBe(1);
  });
});

describe('pickStreetPhotos', () => {
  // Place at the origin of a tiny local frame; 0.0005° of latitude ≈ 56 m.
  const at = (lon: number, lat: number, angle: number, extra: Partial<MlyImage> = {}): MlyImage => ({
    id: `${lon},${lat},${angle}`, thumb_1024_url: 't', geometry: { coordinates: [lon, lat] }, compass_angle: angle, ...extra,
  });
  it('keeps photos facing the place, nearest first, one per sequence', () => {
    const picked = pickStreetPhotos([
      at(0, -0.0005, 0, { sequence: 'a' }),      // 56 m south, facing north: yes
      at(0, -0.0003, 10, { sequence: 'a' }),     // closer, same drive: wins over the one above
      at(0, -0.0004, 180, { sequence: 'b' }),    // facing away
      at(0.0005, 0, 270, { sequence: 'c' }),     // east, facing west: yes
      at(0, 0.0002, 0, { is_pano: true }),       // panorama
      at(0, 0.002, 180),                         // 220 m away
    ], 0, 0);
    expect(picked.map((p) => p.id)).toEqual(['0,-0.0003,10', '0.0005,0,270']);
  });
});

describe('searchAll', () => {
  it('shows our places without waiting for a Photon that never answers', async () => {
    const hit: PlaceHit = ['Kolmanskop', 'q819123', 1, 15.23, -26.7];
    vi.stubGlobal('fetch', (url: string) => url.includes('photon')
      ? new Promise(() => {}) // hangs, like Photon on a bad day
      : Promise.resolve({ ok: true, json: () => Promise.resolve([hit]) }));
    const seen: SearchResults[] = [];
    searchAll('kolmans', new AbortController().signal, (r) => seen.push(r));
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    expect(seen[0]).toEqual({ areas: [], places: [hit], failed: false, photon: 'pending' });
    vi.unstubAllGlobals();
  });
});

it('server cache: one upstream call for repeats, failures retried, oldest dropped', async () => {
  const c = makeCache(2);
  let calls = 0;
  const load = async () => `v${++calls}`;
  expect(await Promise.all([c.get('a', load, 1e4), c.get('a', load, 1e4)])).toEqual(['v1', 'v1']);
  await expect(c.get('b', () => Promise.reject(new Error('down')), 1e4)).rejects.toThrow();
  expect(await c.get('b', load, 1e4)).toBe('v2');
  await c.get('c', load, 1e4); // evicts a
  expect(await c.get('a', load, 1e4)).toBe('v4');
});

it('queue spaces calls out', async () => {
  const q = makeQueue(30);
  const t0 = Date.now(), at: number[] = [];
  await Promise.all([1, 2, 3].map(() => q(async () => { at.push(Date.now() - t0); })));
  expect(at[2]).toBeGreaterThanOrEqual(55);
});
