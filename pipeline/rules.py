"""Shared filtering for build.py: loads data/places.json (from fetch.py), sorts places into 7 families,
drops uninteresting unnamed ones, and holds the cell and search-shard helpers."""
import json
import math
import os
import re
import unicodedata

ROOT = os.path.dirname(os.path.abspath(__file__))
CELL = 5  # degrees

FAMILIES = ["Ruins", "Ghost towns", "Industry", "Transport", "Forts & military", "Places of worship", "Buildings"]
RUINS, SETTLEMENT, INDUSTRY, TRANSPORT, MILITARY, RELIGIOUS, BUILDING = range(7)
KEYWORDS = [  # first match wins
    # Ancient cities are archaeological sites, not ghost towns (and "Roman city" Trier is still a living city).
    (RUINS, "ancient city|roman city|greek city|ancient town|roman town|ancient settlement|archaeological site"),
    (SETTLEMENT, "ghost town|abandoned village|deserted village|village|hamlet|town|settlement|"
                 "city(?! (?:palace|wall|gate|hall|walls))|locality|"
                 "isolated dwelling|neighbourhood|neighborhood|kibbutz|commune"),
    (MILITARY, "fort|fortress|castle|bunker|military|barracks|battery|fortification|citadel|trench|bastion|"
               "missile|naval|castrum|redoubt|pillbox|blockhouse|air raid shelter|watchtower|firing range|"
               "shelter|ammunition|depot"),
    (RELIGIOUS, "church|temple|mosque|monastery|abbey|chapel|shrine|place of worship|cathedral|convent|"
                "priory|stupa|synagogue|pagoda|gurdwara|mandir|basilica|hermitage|mission"),
    (INDUSTRY, "factory|mine|mining|quarry|works|mill|industrial|power plant|power station|silo|chimney|kiln|"
               "mineshaft|adit|warehouse|crane|smelter|foundry|brewery|distillery|sawmill|refinery|furnace|"
               "water tower|gasometer|storage tank|pumping station|windmill|watermill|plant|dam|reactor|"
               "brickworks|limekiln|oil well|mast|tower"),
    (TRANSPORT, "station|railway|airport|aerodrome|airfield|runway|bridge|tunnel|platform|halt|lighthouse|pier|"
                "ship|shipwreck|wreck|harbour|harbor|port|dock|fuel|hangar|bus|tram|level crossing|"
                "railway station|aircraft|boat|canal lock|lock"),
    (RUINS, "ruin|ruins|ruined|remains|archaeological"),
]
FAMILY_RE = [(f, re.compile(rf"\b({kw})s?\b")) for f, kw in KEYWORDS]
# Not places to visit: street art, memorials and fountains that happen to be tagged disused.
NOT_PLACES = re.compile(r"\b(artwork|memorial|fountain|telephone|phone box|call box)s?\b")
GENERIC = {"ruins", "ruined building", "abandoned place", "building", "ruins (building)", "yes"}
# Unnamed places are kept only when the type alone is interesting.
NOTABLE_BUILDINGS = re.compile(r"\b(hospital|school|hotel|cinema|theatre|theater|prison|asylum|sanatorium|"
                               r"mansion|palace|manor|villa|college|university|swimming pool|amusement park|"
                               r"theme park|stadium|observatory|casino|resort|orphanage|courthouse|mall)s?\b")


def family(t):
    t = t.lower()
    m = re.fullmatch(r"ruins \((.*)\)", t)
    if m:  # "ruins (castle)" -> Forts; "ruins (house)" -> Ruins
        f = next((f for f, rx in FAMILY_RE if rx.search(m[1])), RUINS)
        return RUINS if f == BUILDING else f
    return next((f for f, rx in FAMILY_RE if rx.search(t)), BUILDING)


def clean_name(name, t):
    """Catalogue labels read badly in a list: lead with what the place is."""
    if not name:
        return name
    m = re.fullmatch(r"Cultural heritage [A-Z]-[\d-]+(?: in (.+))?", name)
    if m:  # Bavarian monument list: "Cultural heritage D-1-7335-0115 in Wolnzach"
        return t[:1].upper() + t[1:] + (f" in {m[1]}" if m[1] else "")
    if sum(c.isalpha() for c in name) < 3:  # only a code, e.g. "123/45/A-678" (isalpha: Indic scripts too)
        return f"{t[:1].upper() + t[1:]} ({name})"
    return name


def keep(p, fam):
    if p.get("name") or p.get("wikidata_id"):
        return True
    return fam not in (RUINS, BUILDING) or bool(NOTABLE_BUILDINGS.search(p["type"].lower()))


def fold(s):
    """Lowercase without accents; must match fold() in web/src/lib/search.ts."""
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()


def words(name):
    return [w for w in re.split(r"[\s\-–—,.;:()'\"/&]+", fold(name)) if w]


def shard_key(word):
    """First two letters for Latin words ("bh"), "0" for numbers, other scripts by 64-codepoint block of
    the first character. Mirrors shardKey() in the page; search needs 2+ characters so "b" alone never loads."""
    c = word[0]
    if c.isdigit():
        return "0"
    if "a" <= c <= "z":
        c2 = word[1:2]
        return c + (c2 if "a" <= c2 <= "z" else "_")
    return "u" + format(ord(c) // 64, "x")


def cell_of(lon, lat):
    return f"{int((lon + 180) // CELL)}_{int((min(lat, 89.999) + 90) // CELL)}"


def norm_name(s):
    return re.sub(r"[^a-z0-9]", "", fold(s or ""))


def with_geonames(places):
    """OSM/Wikidata places plus GeoNames ones (data/places_geonames.json) that aren't already there: a GeoNames
    place is a duplicate when a place within ~2 km has the same name, or one name contains the other
    ("Bodie" / "Bodie Ghost Town"). GeoNames coordinates are often rounded, hence the wide radius."""
    path = os.path.join(ROOT, "data", "places_geonames.json")
    if not os.path.exists(path):
        return places
    grid = {}
    for p in places:
        n = norm_name(p.get("name"))
        if len(n) >= 4:
            grid.setdefault((round(p["lat"], 1), round(p["lon"], 1)), []).append((p["lat"], p["lon"], n))
    added = 0
    for g in json.load(open(path, encoding="utf-8")):
        n = norm_name(g["name"])
        cy, cx = round(g["lat"], 1), round(g["lon"], 1)
        dup = len(n) < 4 or any(
            abs(lat - g["lat"]) < 0.02 and abs(lon - g["lon"]) < 0.02 * max(1, 1 / max(math.cos(math.radians(lat)), 0.1))
            and (m == n or (len(m) >= 4 and (m in n or n in m)))
            for dy in (-0.1, 0, 0.1) for dx in (-0.1, 0, 0.1)
            for lat, lon, m in grid.get((round(cy + dy, 1), round(cx + dx, 1)), ()))
        if not dup:
            places.append({"lat": g["lat"], "lon": g["lon"], "type": g["type"], "name": g["name"],
                           "geonames": g["geonames"]})
            added += 1
    print(f"GeoNames: {added} new places (rest already on the map)")
    return places


def _metres(a, b):
    return 6371000 * math.hypot(math.radians(a["lat"] - b["lat"]),
                                math.radians(a["lon"] - b["lon"]) * math.cos(math.radians(a["lat"])))


def dedupe(places, radius=300):
    """One place per name within `radius` m: OSM maps one wall or fort as many pieces ("London Wall" x11).
    Keeps the best documented piece (photo, article, Wikidata)."""
    best = sorted(places, key=lambda x: -(bool(x[0].get("image")) * 4 + bool(x[0].get("wikipedia")) * 2
                                         + bool(x[0].get("wikidata_id"))))
    kept, grid, out = set(), {}, []
    for item in best:
        p = item[0]
        name = norm_name(p.get("name")) if not p.get("minor") else ""
        if name:
            cy, cx = math.floor(p["lat"] / 0.003), math.floor(p["lon"] / 0.003)
            near = [q for dy in (-1, 0, 1) for dx in (-1, 0, 1) for q in grid.get((name, cy + dy, cx + dx), ())]
            if any(_metres(p, q) <= radius for q in near):
                continue
            grid.setdefault((name, cy, cx), []).append(p)
        out.append(item)
    return out


_towns = None


def living_town(p, t):
    """A "ghost town" or ancient city with the name of a living town (1,000+ people, GeoNames) within 5 km is that
    town (or city district): Wikidata files Trier as an "ancient city" and Neukölln as an "abandoned village". Needs data/raw/geonames/admin.json from locate.py."""
    global _towns
    if not p.get("name") or not re.search(r"\b(city|town|village|settlement)\b", t.lower()):
        return False
    if _towns is None:
        path = os.path.join(ROOT, "data", "raw", "geonames", "admin.json")
        _towns = {}
        if os.path.exists(path):
            a = json.load(open(path, encoding="utf-8"))
            for lat, lon, name, *_ in a["towns"] + a.get("sections", []):
                _towns.setdefault(norm_name(name), []).append({"lat": lat, "lon": lon})
    return any(_metres(p, q) <= 5000 for q in _towns.get(norm_name(p["name"]), ()))


def load_places(minor=False):
    """[(place, type, family)] after categorising, noise filtering and name cleaning. Shared with build.py.
    minor=True also keeps unnamed generic ruins/buildings, flagged p["minor"] (map-only, at street zoom)."""
    places = []
    raw = json.load(open(os.path.join(ROOT, "data", "places.json"), encoding="utf-8"))
    for p in with_geonames(raw):
        # A Wikidata class ("ghost town") is more telling than a generic OSM tag ("ruins").
        t = p["type"]
        if p.get("wd_type") and t in ("ruins", "ruined building", "abandoned place"):
            t = p["wd_type"]
        fam = family(t)
        if fam in (RUINS, BUILDING) and t in GENERIC and p.get("name"):
            by_name = family(re.sub(r"\btowers?\b", "", p["name"], flags=re.I))  # "Bhangarh Haunted Fort" typed just "ruins";
            # "tower" alone says nothing: Wardrobe Tower is a castle ruin, not industry
            if by_name in (MILITARY, RELIGIOUS, INDUSTRY, TRANSPORT):
                fam = by_name
        if NOT_PLACES.search(p["type"].lower()) or living_town(p, t):
            continue  # not abandoned places at all: not even map-only "minor" dots
        if keep(p, fam):
            if p.get("name"):
                p["name"] = clean_name(p["name"], t)
            places.append((p, t, fam))
        elif minor:
            p["minor"] = True
            places.append((p, t, fam))
    return dedupe(places)

