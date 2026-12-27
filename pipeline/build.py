"""Build the data for the Next.js app (web/) from data/places.json.

Writes web/public/data/:
  places.pmtiles  vector tiles of every place (layer "places"), zoom 0-12. Below z12 each tile keeps only the
                  most notable place per grid square, so the map thins out like Google Maps instead of clustering.
  meta.json       categories, type table, totals, notable places (best photographed one per ~100 km)
  c/X_Y.json      places per 5x5 degree cell, for "places in view / in this area" lists
  p/N.json        full details per place, bucketed by fnv1a(id) % 1024 (same hash in web/src/lib/ids.ts)
                  [lon, lat, type, name, image, wikipedia, osm, wikidata, photoSource, location, intro, description,
                  wikiImage]; photoSource "n" marks a nearby Commons photo matched by enrich_photos.py (shown as
                  "Nearby photo"); location "Town, Region, Country" (locate.py); intro/description/wikiImage from
                  Wikipedia (wiki.py)
  n/N.json        nearby Commons photos per place, same buckets: {id: [[image, metres], ...]} (enrich_photos.py)
  b/rID.json      borders of countries and regions, Nominatim GeoJSON (locate.py)
  s/KEY.json      search shards: names filed under the first letter(s) of each word

Place IDs are the Wikidata QID when there is one, else the OSM id ("q213917", "w123", "n456", "r789"), else the
GeoNames id ("g5332910").

Unnamed generic ruins/buildings ("minor") only go into the detail files and the z12 tiles (flag m=1, drawn from
zoom 14): not into lists, search, counts or the thinned low-zoom tiles.
"""
import gzip
import hashlib
import json
import math
import os
import re
import shutil
import time

import mapbox_vector_tile
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer

from locate import BORDERS, locations
from rules import (CELL, FAMILIES, INDUSTRY, MILITARY, SETTLEMENT, cell_of, load_places, shard_key, words)

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(ROOT), "web", "public", "data")
BUCKETS = 1024
MAX_Z = 12
EXTENT = 4096


def fnv1a(s):
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return h


def commons_ref(name):
    """'d2/01Kolmannskuppe.jpg': the MD5 prefix lets the app link straight to upload.wikimedia.org thumbnails
    (fast, CDN-cached) instead of a Special:FilePath redirect per photo. Other formats stay plain names."""
    if not name or not re.search(r"\.(jpe?g|png|webp)$", name, re.I):
        return name or ""
    return hashlib.md5(name.replace(" ", "_").encode("utf-8")).hexdigest()[:2] + "/" + name


MUSEUM = r"(?:museum|museo|musée|muzeum|múzeum|muzej|gallery|archiv|science centre|cinematheque)"
OPEN = re.compile(rf"\b(?:is|are) (?:a|an|the|one)\b.{{0,60}}?{MUSEUM}|{MUSEUM}[^.]{{0,80}}?\b(?:is|are|collects|houses|holds|displays|documents|focuses)\b", re.I)


def still_open(w):
    """True when a Wikipedia lead's first sentence describes a museum in the present tense."""
    return bool(w and OPEN.search(w[0].split(". ")[0]))


def place_id(p):
    if p.get("wikidata_id"):
        return p["wikidata_id"].lower()
    return p.get("osm") or "g" + p["geonames"]


def rank(p):
    """3 photo + Wikipedia, 2 photo, 1 named, 0 unnamed. Decides which places survive at low zoom."""
    if p.get("image"):
        return 3 if p.get("wikipedia") else 2
    return 1 if p.get("name") else 0


def tile_xy(lon, lat, z):
    lat = max(min(lat, 85.0511), -85.0511)
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def write_pmtiles(points, path):
    """points: [(lon, lat, props, priority)]. Highest priority wins a grid square below MAX_Z."""
    tiles = {}
    for z in range(MAX_Z + 1):
        grid = 12 if z <= 4 else 16  # grid squares per tile side when thinning
        n = 2 ** z
        best = {}
        for pt in points:
            x, y = tile_xy(pt[0], pt[1], z)
            tx, ty = min(int(x), n - 1), min(int(y), n - 1)
            if z == MAX_Z:
                tiles.setdefault((z, tx, ty), []).append((x, y, pt))
                continue
            if pt[3] is None:  # minor places: only in the full-detail z12 tiles
                continue
            key = (tx, ty, int((x - tx) * grid), int((y - ty) * grid))
            if key not in best or pt[3] > best[key][2][3]:
                best[key] = (x, y, pt)
        for (tx, ty, _, _), v in best.items():
            tiles.setdefault((z, tx, ty), []).append(v)

    with open(path, "wb") as f:
        writer = Writer(f)
        for (z, tx, ty) in sorted(tiles, key=lambda k: zxy_to_tileid(*k)):
            feats = [{"geometry": f"POINT({round((x - tx) * EXTENT)} {round((y - ty) * EXTENT)})", "properties": pt[2]}
                     for x, y, pt in tiles[(z, tx, ty)]]
            data = mapbox_vector_tile.encode([{"name": "places", "features": feats}],
                                             default_options={"extents": EXTENT, "y_coord_down": True})
            writer.write_tile(zxy_to_tileid(z, tx, ty), gzip.compress(data, mtime=0))
        writer.finalize(
            {"tile_type": TileType.MVT, "tile_compression": Compression.GZIP,
             "min_lon_e7": -1800000000, "min_lat_e7": -850000000, "max_lon_e7": 1800000000, "max_lat_e7": 850000000,
             "center_zoom": 2, "center_lon_e7": 0, "center_lat_e7": 0},
            {"name": "Left Behind places", "format": "pbf",
             "attribution": "© OpenStreetMap contributors, Wikidata",
             "vector_layers": [{"id": "places", "minzoom": 0, "maxzoom": MAX_Z,
                                "fields": {"id": "String", "f": "Number", "r": "Number", "n": "String", "m": "Number"}}]})
    return len(tiles)


def main():
    started = time.time()
    places = load_places(minor=True)
    # Photos found by enrich_photos.py for places that had none: {id: [file, source]}.
    extra_path = os.path.join(ROOT, "data", "photos_extra.json")
    extra = json.load(open(extra_path, encoding="utf-8")) if os.path.exists(extra_path) else {}
    for p, _, _ in places:
        if not p.get("image") and place_id(p) in extra:
            p["image"], src = extra[place_id(p)]
            p["photo_src"] = "n" if src == "nearby" else ""

    def load(name):
        path = os.path.join(ROOT, "data", name)
        return json.load(open(path, encoding="utf-8")) if os.path.exists(path) else {}
    wiki, nearby = load("wiki.json"), load("nearby.json")
    # OSM marks museums closed for renovation or moved elsewhere as disused; their article still says "is a museum".
    places = [x for x in places if not (x[1] == "disused museum" and still_open(wiki.get(x[0].get("wikipedia", "").replace("_", " "))))]
    where = locations([(p["lat"], p["lon"]) for p, _, _ in places])

    types, type_idx = [], {}
    cells, buckets, shards, points, galleries = {}, {}, {}, [], {}
    bins = {}
    seen = set()
    n_minor = 0
    for (p, t, fam), loc in zip(places, where):
        pid = place_id(p)
        if pid in seen:
            continue
        seen.add(pid)
        if (t, fam) not in type_idx:
            type_idx[(t, fam)] = len(types)
            types.append([t, fam])
        ti = type_idx[(t, fam)]
        lon, lat, name = round(p["lon"], 5), round(p["lat"], 5), p.get("name", "")
        img = commons_ref(p.get("image", ""))

        minor = p.get("minor", False)
        rec = [pid, lon, lat, ti, name, img]
        while rec[-1] == "":
            rec.pop()
        if not minor:
            cells.setdefault(cell_of(lon, lat), []).append(rec)

        source_ref = p.get("osm") or ("g" + p["geonames"] if p.get("geonames") else "")
        w = wiki.get(p.get("wikipedia", "").replace("_", " ")) or ["", "", ""]
        detail = [lon, lat, ti, name, img, p.get("wikipedia", ""), source_ref, p.get("wikidata_id", ""),
                  p.get("photo_src", ""), loc, w[0], w[1], commons_ref(w[2])]
        while detail[-1] == "":
            detail.pop()
        buckets.setdefault(fnv1a(pid) % BUCKETS, {})[pid] = detail
        own = p.get("image", "").replace("_", " ")
        g = [[commons_ref(f), d] for f, d in nearby.get(pid, []) if f.replace("_", " ") != own]
        if g:
            galleries.setdefault(fnv1a(pid) % BUCKETS, {})[pid] = g

        if minor:
            points.append((lon, lat, {"id": pid, "f": fam, "r": 0, "n": "", "m": 1}, None))
            n_minor += 1
            continue
        if name:
            # The English article title as a second name, when it adds words: "Pripyat" finds Prypiat.
            alias = re.sub(r"\s*\(.*\)$", "", p.get("wikipedia", "").replace("_", " "))
            entry = [name, pid, fam, lon, lat] + ([alias] if set(words(alias)) - set(words(name)) else [])
            for k in {shard_key(w) for w in words(name) + words(alias)}:
                shards.setdefault(k, []).append(entry)

        r = rank(p)
        priority = (r, fam in (SETTLEMENT, MILITARY, INDUSTRY), -len(name or "~" * 99))
        points.append((lon, lat, {"id": pid, "f": fam, "r": r, "n": name}, priority))

        b = bins.setdefault((math.floor(lon), math.floor(lat)), [0, None, [0] * len(FAMILIES)])
        b[0] += 1
        b[2][fam] += 1
        if img and name and (b[1] is None or priority > b[1][1]):
            b[1] = (rec, priority)

    notable = [b[1][0] for b in sorted(bins.values(), key=lambda b: -b[0]) if b[1]]
    # Per-category counts per 1-degree square (keyed by its centre): totals for views too big to load in full.
    count_bins = [[x + 0.5, y + 0.5, b[2]] for (x, y), b in bins.items()]

    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    for sub in ("c", "p", "s", "n", "b"):
        os.makedirs(os.path.join(OUT, sub))

    def dump(name, obj):
        with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
            json.dump(obj, fh, ensure_ascii=False, separators=(",", ":"))

    for key, recs in cells.items():
        dump(f"c/{key}.json", recs)
    for n, recs in buckets.items():
        dump(f"p/{n}.json", recs)
    for n, recs in galleries.items():
        dump(f"n/{n}.json", recs)
    n_borders = 0
    for f in os.listdir(BORDERS) if os.path.isdir(BORDERS) else ():
        with open(os.path.join(BORDERS, f), encoding="utf-8") as fh:
            text = fh.read()
        if '"features":[]' not in text:
            with open(os.path.join(OUT, "b", f), "w", encoding="utf-8") as fh:
                fh.write(text)
            n_borders += 1
    for k, entries in shards.items():
        entries.sort(key=lambda s: (len(s[0]), s[0]))
        dump(f"s/{k}.json", entries)
    dump("meta.json", {
        "families": FAMILIES, "types": types, "cell": CELL, "buckets": BUCKETS, "total": len(seen) - n_minor, "minor": n_minor,
        "updated": time.strftime("%Y-%m-%d"),
        "version": str(int(time.time())),  # the app adds ?v=version to every other data file's URL
        "cells": {k: len(v) for k, v in cells.items()},
        "notable": notable,
        "bins": count_bins,
    })
    n_tiles = write_pmtiles(points, os.path.join(OUT, "places.pmtiles"))
    size = os.path.getsize(os.path.join(OUT, "places.pmtiles")) / 1e6
    print(f"{len(seen) - n_minor} places + {n_minor} unnamed minor ones, {len(cells)} cells, {len(buckets)} buckets, {len(shards)} search shards, "
          f"{len(notable)} notable, {n_borders} borders, {sum(map(len, galleries.values()))} galleries, {n_tiles} tiles ({size:.1f} MB pmtiles) in {time.time() - started:.0f}s")


if __name__ == "__main__":
    main()
