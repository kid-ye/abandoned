"""Where each place is ("Lüderitz, ǁKaras Region, Namibia") and the borders of every country and region, worked
out once here so the app doesn't reverse-geocode or ask Nominatim for a border on every visit.

Towns, regions and countries come from the GeoNames dump fetch_geonames.py reads (CC BY 4.0). Region and country
names are their English Wikidata labels: GeoNames' own are formal ("Land Berlin", "Republic of India").

  python locate.py     fetch the names and the borders (data/raw/borders/, Nominatim, ~1 request a second)
build.py calls locations() and copies the borders to web/public/data/b/.
"""
import io
import json
import os
import time
import urllib.parse
import urllib.request
import zipfile

import numpy as np
from scipy.spatial import cKDTree

from fetch import WD_API, sparql

ROOT = os.path.dirname(os.path.abspath(__file__))
GEONAMES = os.path.join(ROOT, "data", "raw", "geonames")
BORDERS = os.path.join(ROOT, "data", "raw", "borders")
TOWN_KM, REGION_KM = 25, 150  # name the town within 25 km; beyond 150 km of any town (open sea), say nothing
EARTH_KM = 6371
SKIP = {"PPLQ", "PPLH", "PPLW", "PPLCH", "PPLX"}  # abandoned, historical, destroyed, religious centre, section


def admin():
    """Towns (1,000+ people), regions and countries from the dump; cached as admin.json (the dump takes ~1 min).
    "sections" are city districts with 1,000+ people (Neukölln): not used for labels, only by rules.living_town."""
    path = os.path.join(GEONAMES, "admin.json")
    if os.path.exists(path):
        return json.load(open(path, encoding="utf-8"))
    towns, sections, regions, countries = [], [], {}, {}
    with zipfile.ZipFile(os.path.join(GEONAMES, "allCountries.zip")) as z, z.open("allCountries.txt") as raw:
        for line in io.TextIOWrapper(raw, encoding="utf-8"):
            c = line.split("\t")
            cls, code, cc = c[6], c[7], c[8]
            if cls == "P" and code not in SKIP and int(c[14] or 0) >= 1000:
                towns.append([float(c[4]), float(c[5]), c[1], cc, c[10]])
            elif cls == "P" and code == "PPLX" and int(c[14] or 0) >= 1000:
                sections.append([float(c[4]), float(c[5]), c[1]])
            elif cls == "A" and code == "ADM1":
                regions[f"{cc}.{c[10]}"] = c[0]
            elif cls == "A" and code in ("PCLI", "PCLD", "PCLF", "PCLS", "PCL", "PCLIX") and cc not in countries:
                countries[cc] = c[0]
    out = {"towns": towns, "sections": sections, "regions": regions, "countries": countries}
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False)
    return out


def labels(geonames_ids):
    """{geonames id: [English label, OSM relation id]} from Wikidata."""
    out = {}
    ids = sorted(set(geonames_ids))
    for n in range(0, len(ids), 2500):
        rows = sparql(WD_API, f"""PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT ?gn ?label ?osm WHERE {{
  VALUES ?gn {{ {" ".join(f'"{i}"' for i in ids[n:n + 2500])} }}
  ?item wdt:P1566 ?gn .
  OPTIONAL {{ ?item rdfs:label ?label FILTER(LANG(?label) = "en") }}
  OPTIONAL {{ ?item wdt:P402 ?osm }}
}}""", f"geonames/labels_{n // 2500}")
        for r in rows:
            prev = out.get(r["gn"], [None, None])
            out[r["gn"]] = [prev[0] or r.get("label"), prev[1] or r.get("osm")]
    return out


def _xyz(lat, lon):
    la, lo = np.radians(lat), np.radians(lon)
    return np.column_stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)])


def locations(points):
    """points: [(lat, lon)] -> ["Town, Region, Country" or "Region, Country" or ""], from the nearest town."""
    a = admin()
    names = labels(list(a["regions"].values()) + list(a["countries"].values()))
    region = {k: (names.get(g) or [None])[0] for k, g in a["regions"].items()}
    country = {k: (names.get(g) or [None])[0] for k, g in a["countries"].items()}
    towns = a["towns"]
    tree = cKDTree(_xyz(np.array([t[0] for t in towns]), np.array([t[1] for t in towns])))
    dist, idx = tree.query(_xyz(np.array([p[0] for p in points]), np.array([p[1] for p in points])))
    out = []
    for d, i in zip(dist * EARTH_KM, idx):  # chord ~ arc at these distances
        if d > REGION_KM:
            out.append("")
            continue
        lat, lon, name, cc, a1 = towns[i]
        parts = [name if d <= TOWN_KM else None, region.get(f"{cc}.{a1}"), country.get(cc)]
        parts = [x for j, x in enumerate(parts) if x and x not in parts[:j]]
        out.append(", ".join(parts))
    return out


def border_ids():
    """OSM relation ids ("r62422") of every country and first-level region that Wikidata links to OpenStreetMap."""
    a = admin()
    names = labels(list(a["regions"].values()) + list(a["countries"].values()))
    return sorted({"r" + v[1] for v in names.values() if v[1] and v[1].isdigit()})


def fetch_borders():
    """Nominatim lookups, 10 relations a request, one request a second (its usage policy), cached per relation in
    the same GeoJSON shape the app gets from Nominatim live. Simplified to ~500 m: countries stay a few hundred KB."""
    os.makedirs(BORDERS, exist_ok=True)
    todo = [r for r in border_ids() if not os.path.exists(os.path.join(BORDERS, r + ".json"))]
    print(f"borders: {len(todo)} to fetch")
    for n in range(0, len(todo), 10):
        part = todo[n:n + 10]
        url = "https://nominatim.openstreetmap.org/lookup?" + urllib.parse.urlencode({
            "osm_ids": ",".join(r.upper() for r in part), "format": "geojson", "polygon_geojson": 1,
            "polygon_threshold": 0.005, "addressdetails": 1, "accept-language": "en"})
        req = urllib.request.Request(url, headers={"User-Agent": "left-behind-map/0.1 (border prefetch)"})
        for i in range(4):
            try:
                with urllib.request.urlopen(req, timeout=120) as r:
                    feats = json.load(r).get("features", [])
                break
            except Exception as e:
                if i == 3:
                    raise
                print("  retry:", e, flush=True)
                time.sleep(20 * (i + 1))
        got = {f"{f['properties']['osm_type'][0]}{f['properties']['osm_id']}": f for f in feats}
        for r in part:  # missing ones get {} so they aren't asked for again; the app then asks Nominatim live
            with open(os.path.join(BORDERS, r + ".json"), "w", encoding="utf-8") as fh:
                json.dump({"type": "FeatureCollection", "features": [got[r]] if r in got else []}, fh,
                          ensure_ascii=False, separators=(",", ":"))
        if n % 200 == 0:
            print(f"  {n}/{len(todo)}", flush=True)
        time.sleep(1)


if __name__ == "__main__":
    pts = [(-26.65, 15.16), (52.52, 13.40), (19.07, 72.87), (44.0044, -88.8417), (0, -140)]
    for p, loc in zip(pts, locations(pts)):
        print(p, loc)
    fetch_borders()
