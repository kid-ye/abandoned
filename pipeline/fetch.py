"""Fetch the world's abandoned places from OpenStreetMap + Wikidata into data/places.json.

Both sources are queried through QLever (qlever.dev), a public SPARQL engine that
indexes the full OSM planet and Wikidata; a handful of worldwide queries replaces thousands of
per-country Overpass calls. Raw responses are cached in data/raw/ (delete it to refetch).

Usage: python fetch.py      then: python build.py
"""
import csv
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

UA = "abandoned-places-map/0.1"
ROOT = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(ROOT, "data", "raw")
OSM_API = "https://qlever.dev/api/osm-planet"
WD_API = "https://qlever.dev/api/wikidata"

# Tags kept for classification (columns of every OSM query).
CONTEXT = ["name", "name:en", "wikidata", "ruins:type", "ruins", "historic:building", "building", "amenity",
           "man_made", "railway", "landuse", "place", "tourism", "military", "historic", "highway",
           "waterway", "power", "aeroway", "image", "wikimedia_commons"]
ABANDONED_KEYS = ["amenity", "building", "railway", "man_made", "landuse", "aeroway", "military", "tourism",
                  "shop", "leisure", "historic", "place", "industrial", "bridge", "craft", "office", "club",
                  "sport", "public_transport", "power"]
# "ruins:<key>=value": ruins tagged by what they used to be (ruins:man_made=windmill).
RUINS_KEYS = ["building", "man_made", "amenity", "railway", "military", "historic", "power", "industrial",
              "aeroway", "landuse", "place", "tourism"]
# "disused:<key>=value": out of use but still standing. Shops, offices, clubs and crafts are left out: an empty
# storefront isn't an abandoned place.
DISUSED_KEYS = ["amenity", "building", "railway", "man_made", "aeroway", "military", "tourism", "leisure",
                "historic", "industrial", "public_transport", "landuse", "power"]
# (key, value) filters; value None = any value of that key.
OSM_FILTERS = [("historic", "ruins"), ("ruins", "yes"), ("building", "ruins"), ("abandoned", "yes"),
               ("disused", "yes")] + \
              [("abandoned:" + k, None) for k in ABANDONED_KEYS] + \
              [("ruins:" + k, None) for k in RUINS_KEYS] + \
              [("disused:" + k, None) for k in DISUSED_KEYS]

# Values that are linear features (dots along a line) or street furniture; never worth a pin.
SKIP_VALUES = {"rail", "abandoned", "track", "path", "road", "highway", "service", "light_rail",
               "narrow_gauge", "tram", "subway", "footway", "canal", "ditch", "drain", "line", "minor_line",
               "cable", "pipeline", "petroleum_well", "switch", "level_crossing", "buffer_stop",
               "spur_junction", "railway_crossing", "crossing", "signal", "milestone", "runway", "taxiway",
               "hunting_stand", "pitch", "farmland", "farmyard", "grass", "meadow", "riverbed", "pole",
               "street_lamp", "bench", "waste_basket", "parking_space", "post_box", "telephone",
               "vending_machine", "embankment", "cutting", "turntable", "derail", "yes_linear", "wall",
               "fence", "construction", "proposed", "razed", "dismantled", "disused"}
# Extra skips for disused:* (lots of small kit is "disused" without being a place).
DISUSED_SKIP = SKIP_VALUES | {"platform", "stop_position", "stop", "shelter", "bicycle_parking", "parking",
                              "toilets", "fountain", "drinking_water", "recycling", "atm", "clock",
                              "waste_disposal", "charging_station", "bus_stop", "ticket_validator",
                              "parking_entrance", "street_cabinet", "manhole", "survey_point", "flagpole",
                              "monitoring_station", "antenna", "utility_pole", "pylon", "substation",
                              "transformer", "catenary_mast", "yes",
                              # closed shops and services: mostly empty shopfronts on busy streets, often re-let
                              "restaurant", "cafe", "fast_food", "pub", "bar", "bank", "pharmacy", "doctors",
                              "dentist", "bicycle_rental", "car_rental", "ice_cream", "vending_machine", "telephone",
                              "post_box", "bureau_de_change", "money_transfer", "retail", "commercial",
                              "residential", "water_well", "water_point", "water_tap", "generator", "bench",
                              "kiosk", "marketplace", "taxi", "car_wash", "nightclub", "biergarten", "food_court"}

# ghost town, abandoned village, ruins, abandoned mine, abandoned railway station, abandoned airport, ghost station,
# lost city, deserted medieval village, former settlement (+ subclasses of each)
WD_CLASSES = ("wd:Q74047 wd:Q350895 wd:Q109607 wd:Q42412840 wd:Q106772341 wd:Q20992031 wd:Q168565 wd:Q2974842 "
              "wd:Q21751582 wd:Q22674925")
# state of use (P5817): abandoned, decommissioned, permanently closed, out of service, not in operation,
# permanently closed school, ruinous
WD_STATES = "wd:Q63065035 wd:Q11639308 wd:Q104664889 wd:Q56651571 wd:Q111802839 wd:Q11486291 wd:Q56557159"
# state of conservation (P5816): ruinous, partially destroyed, abandoned, ruin (foundations only), dilapidated.
# Not "demolished or destroyed": nothing left to see.
WD_CONSERVATION = "wd:Q56557159 wd:Q60539160 wd:Q63065035 wd:Q111050392 wd:Q117769382"


def sparql(api, query, cache_name):
    """Run a query as TSV, cached in data/raw/. Returns list of dicts (column -> value or None)."""
    path = os.path.join(RAW, cache_name + ".tsv")
    if not os.path.exists(path):
        req = urllib.request.Request(api, urllib.parse.urlencode({"query": query}).encode(), {  # POST: big VALUES lists
            "User-Agent": UA, "Accept": "text/tab-separated-values",
            "Content-Type": "application/x-www-form-urlencoded"})
        for i in range(4):
            try:
                with urllib.request.urlopen(req, timeout=1800) as r:
                    text = r.read().decode("utf-8")
                break
            except Exception as e:  # public endpoint: back off and retry
                if i == 3:
                    raise
                print(f"  retry {cache_name} after error: {e}", flush=True)
                time.sleep(30 * (i + 1))
        with open(path + ".tmp", "w", encoding="utf-8") as fh:
            fh.write(text)
        os.replace(path + ".tmp", path)
    with open(path, encoding="utf-8") as fh:
        rows = list(csv.reader(fh, delimiter="\t", quoting=csv.QUOTE_NONE))
    head = [h.lstrip("?") for h in rows[0]]
    return [{h: rdf_value(v) for h, v in zip(head, r)} for r in rows[1:]]


def rdf_value(v):
    """'"text"@en' / '"1.5"^^<type>' / '<iri>' -> plain string; '' -> None."""
    if not v:
        return None
    if v.startswith("<") and v.endswith(">"):
        return v[1:-1]
    m = re.fullmatch(r'"(.*)"(?:@[\w-]+|\^\^<[^>]+>)?', v, re.S)
    if m:  # TSV escapes only these; a generic unicode_escape would mangle non-Latin names
        return re.sub(r'\\([tnr"\\])', lambda e: {"t": "\t", "n": " ", "r": ""}.get(e[1], e[1]), m[1])
    return v


def col(k):
    return "t_" + re.sub(r"\W", "_", k)


def osm_query(key, value):
    cond = f'?osm osmkey:{key} "{value}" .' if value else \
        f'?osm osmkey:{key} ?fv . FILTER(?fv NOT IN ({", ".join(chr(34) + s + chr(34) for s in sorted(SKIP_VALUES))}))'
    optionals = "\n".join(f"  OPTIONAL {{ ?osm osmkey:{k} ?{col(k)} }}" for k in CONTEXT if k != key)
    sel = " ".join(f"?{col(k)}" for k in CONTEXT if k != key)
    return f"""PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>
SELECT ?osm {'?fv ' if not value else ''}?lat ?lon {sel} WHERE {{
  {cond}
  ?osm geo:hasGeometry/geo:asWKT ?w .
  BIND(geof:centroid(?w) AS ?c) BIND(geof:latitude(?c) AS ?lat) BIND(geof:longitude(?c) AS ?lon)
{optionals}
}}"""


def fetch_osm():
    """All matching OSM features: {osm_id: tags dict with lat/lon}."""
    found = {}
    for key, value in OSM_FILTERS:
        name = f"osm_{key}_{value or 'any'}".replace(":", "-")
        rows = sparql(OSM_API, osm_query(key, value), name)
        print(f"  {key}={value or '*'}: {len(rows)}", flush=True)
        for r in rows:
            m = re.search(r"/(node|way|relation)/(\d+)$", r["osm"] or "")
            if not m or r["lat"] is None:
                continue
            oid = m[1][0] + m[2]
            tags = found.setdefault(oid, {"lat": float(r["lat"]), "lon": float(r["lon"])})
            tags[key] = r.get("fv") or value
            for k in CONTEXT:
                if r.get(col(k)):
                    tags.setdefault(k, r[col(k)])
    return found


def classify(tags):
    """Human-readable type from OSM tags, or None if the feature should be skipped."""
    for k, v in tags.items():
        if k.startswith("abandoned:"):
            if v in SKIP_VALUES:
                return None
            return (k.split(":", 1)[1] if v == "yes" else v).replace("_", " ")
    for k, v in tags.items():
        if k.startswith("ruins:") and k != "ruins:type":
            if v in SKIP_VALUES:
                return None
            if (k, v) == ("ruins:building", "yes"):
                break  # no better than the generic rules below
            return f"ruins ({(k.split(':', 1)[1] if v == 'yes' else v).replace('_', ' ')})"
    if tags.get("historic") == "ruins" or tags.get("ruins") == "yes":
        kind = tags.get("ruins:type") or tags.get("ruins") or tags.get("historic:building") or tags.get("building")
        return f"ruins ({kind.replace('_', ' ')})" if kind and kind not in ("yes", "ruins") else "ruins"
    if tags.get("building") == "ruins" or tags.get("ruins:building") == "yes":
        return "ruined building"
    if tags.get("abandoned") == "yes":
        if any(tags.get(k) for k in ("highway", "waterway", "power")) or tags.get("railway") in SKIP_VALUES \
                or tags.get("aeroway") in SKIP_VALUES:
            return None
        for k in ("amenity", "building", "man_made", "railway", "aeroway", "landuse", "place", "tourism",
                  "military", "historic"):
            if tags.get(k) not in (None, "yes"):
                return None if tags[k] in SKIP_VALUES else tags[k].replace("_", " ")
        return "abandoned place"
    for k, v in tags.items():
        if k.startswith("disused:"):
            if v in DISUSED_SKIP:
                return None
            return "disused " + (k.split(":", 1)[1] if v == "yes" else v).replace("_", " ")
    if tags.get("disused") == "yes":
        if any(tags.get(k) for k in ("highway", "waterway")) or tags.get("railway") in DISUSED_SKIP:
            return None
        for k in ("amenity", "building", "man_made", "railway", "aeroway", "landuse", "tourism", "military",
                  "historic", "power"):
            v = tags.get(k)
            if v not in (None, "yes"):
                return None if v in DISUSED_SKIP else "disused " + v.replace("_", " ")
        return None  # "disused=yes" on nothing recognisable: too vague to show
    return None


def commons_file(tags):
    """Wikimedia Commons file name from OSM wikimedia_commons= or image= tags. Other hosts are skipped:
    Commons files are freely licensed and have a page to credit."""
    for v in (tags.get("wikimedia_commons"), tags.get("image")):
        m = re.search(r"(?:^|commons\.wikimedia\.org/wiki/)File:([^?#;]+\.(?:jpe?g|png|webp|tiff?|gif))", v or "", re.I)
        if m:
            return urllib.parse.unquote(m[1]).replace("_", " ").strip()
    return None


def osm_features(found):
    out = []
    for oid, tags in found.items():
        kind = classify(tags)
        if kind:
            wd = tags.get("wikidata")
            out.append({"lat": tags["lat"], "lon": tags["lon"], "type": kind, "osm": oid,
                        "name": tags.get("name:en") or tags.get("name"), "image": commons_file(tags),
                        "wikidata_id": wd if wd and re.fullmatch(r"Q\d+", wd) else None})
    return out


def enrich_from_wikidata(places):
    """Photo + English Wikipedia article for OSM places whose linked Wikidata item our class query missed."""
    todo = sorted({p["wikidata_id"] for p in places if p.get("wikidata_id") and not (p.get("image") and p.get("wikipedia"))})
    info = {}
    for n in range(0, len(todo), 5000):
        batch = todo[n:n + 5000]
        q = f"""PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX schema: <http://schema.org/>
SELECT ?item ?image ?article WHERE {{
  VALUES ?item {{ {" ".join("wd:" + q for q in batch)} }}
  OPTIONAL {{ ?item wdt:P18 ?image }}
  OPTIONAL {{ ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> }}
}}"""
        for r in sparql(WD_API, q, f"wd_enrich_{n // 5000:03d}_{batch[0]}"):
            qid = (r["item"] or "").rsplit("/", 1)[-1]
            cur = info.setdefault(qid, {})
            if r.get("image") and "image" not in cur:
                cur["image"] = urllib.parse.unquote(r["image"].rsplit("/", 1)[1]).replace("_", " ")
            if r.get("article") and "wikipedia" not in cur:
                cur["wikipedia"] = urllib.parse.unquote(r["article"].rsplit("/", 1)[1])
    for p in places:
        extra = info.get(p.get("wikidata_id"), {})
        p["image"] = p.get("image") or extra.get("image")
        p["wikipedia"] = p.get("wikipedia") or extra.get("wikipedia")
    return len(todo)


def fetch_wikidata():
    q = f"""PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX schema: <http://schema.org/>
SELECT ?item ?coord ?label ?typeLabel ?image ?article WHERE {{
  {{ VALUES ?cls {{ {WD_CLASSES} }} ?item wdt:P31 ?t . ?t wdt:P279* ?cls . }}
  UNION
  {{ VALUES ?state {{ {WD_STATES} }} ?item wdt:P5817 ?state ; wdt:P31 ?t . }}
  UNION
  {{ VALUES ?cons {{ {WD_CONSERVATION} }} ?item wdt:P5816 ?cons ; wdt:P31 ?t . }}
  ?item wdt:P625 ?coord .
  OPTIONAL {{ ?item rdfs:label ?label . FILTER(LANG(?label) = "en") }}
  OPTIONAL {{ ?t rdfs:label ?typeLabel . FILTER(LANG(?typeLabel) = "en") }}
  OPTIONAL {{ ?item wdt:P18 ?image }}
  OPTIONAL {{ ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> }}
}}"""
    return sparql(WD_API, q, "wikidata_v2")


def wd_features(rows):
    seen = {}
    for r in rows:
        qid = (r["item"] or "").rsplit("/", 1)[-1]
        m = re.fullmatch(r"Point\(([-\d.eE]+) ([-\d.eE]+)\)", r["coord"] or "", re.I)
        if qid in seen or not m:  # no match = coordinates on another globe (Moon, Mars...)
            continue
        lon, lat = map(float, m.groups())
        if not (-180 <= lon <= 180 and -90 <= lat <= 90):
            continue
        seen[qid] = {
            "lat": lat, "lon": lon, "type": r.get("typeLabel") or "abandoned place",
            "name": r.get("label"), "wikidata_id": qid,
            "image": urllib.parse.unquote(r["image"].rsplit("/", 1)[1]).replace("_", " ") if r.get("image") else None,
            "wikipedia": urllib.parse.unquote(r["article"].rsplit("/", 1)[1]) if r.get("article") else None,
        }
    return list(seen.values())


def norm(name):
    return re.sub(r"\W", "", (name or "").lower())


def merge(osm, wd):
    """Fold Wikidata items into matching OSM features (same QID, or same name within ~1km)."""
    by_qid = {f["wikidata_id"]: f for f in osm if f.get("wikidata_id")}
    # ponytail: 0.01-degree grid bucketing for name matching; O(n) and fine at planet scale
    grid = {}
    for f in osm:
        if f["name"]:
            grid.setdefault((round(f["lat"], 2), round(f["lon"], 2)), []).append(f)
    extra = []
    for w in wd:
        match = by_qid.get(w["wikidata_id"])
        if not match and w["name"]:
            gy, gx = round(w["lat"], 2), round(w["lon"], 2)
            near = [f for dy in (-0.01, 0, 0.01) for dx in (-0.01, 0, 0.01)
                    for f in grid.get((round(gy + dy, 2), round(gx + dx, 2)), [])]
            match = next((f for f in near if norm(f["name"]) == norm(w["name"])), None)
        if match:
            match["wikidata_id"] = w["wikidata_id"]
            match["name"] = match["name"] or w["name"]
            match["image"] = w["image"] or match.get("image")
            match["wikipedia"] = w["wikipedia"]
            match["wd_type"] = w.get("type")
        else:
            extra.append(w)
    return osm + extra


def main():
    os.makedirs(RAW, exist_ok=True)
    print("OpenStreetMap (worldwide):", flush=True)
    osm = osm_features(fetch_osm())
    print(f"  -> {len(osm)} OSM places", flush=True)
    print("Wikidata (worldwide):", flush=True)
    wd = wd_features(fetch_wikidata())
    print(f"  -> {len(wd)} Wikidata places", flush=True)
    places = merge(osm, wd)
    print(f"{len(places)} places after merging ({len(osm) + len(wd) - len(places)} matched across sources)")
    print(f"Looked up photos/articles for {enrich_from_wikidata(places)} linked Wikidata items", flush=True)
    print(f"{sum(1 for p in places if p.get('image'))} places have a photo")
    with open(os.path.join(ROOT, "data", "places.json"), "w", encoding="utf-8") as fh:
        json.dump([{k: v for k, v in p.items() if v} for p in places], fh, ensure_ascii=False, separators=(",", ":"))
    print("Wrote data/places.json")


if __name__ == "__main__":
    sys.exit(main())
