"""Find free photos for places that have none. Writes data/photos_extra.json: {place_id: [file, source]}.

Sources, most trusted first:
  wikidata   other image properties (aerial, view, night, interior…) or the first photo in the item's Commons category
  wikipedia  the English article's lead image
  nearby     a geotagged Commons photo within 100 m whose title shares a word with the place name;
             the app labels these "Nearby photo"
Also writes data/nearby.json: up to 8 geotagged Commons photos within 300 m of every place, the "Photos nearby"
gallery (built here so the app doesn't query Commons on every visit).
Only JPEG/WebP files: PNG and SVG on Commons are mostly maps, plans and diagrams.

Every stage caches its results in data/raw/photos/, so a rerun only does what's missing.
Nearby needs data/raw/photos/commonswiki-geo_tags.sql.gz (dumps.wikimedia.org, ~800 MB).
Run before build.py.
"""
import gzip, json, os, re, sys, threading, time, unicodedata
import urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

from rules import load_places
from build import place_id
from fetch import WD_API, sparql

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, "data", "raw", "photos")
OUT = os.path.join(ROOT, "data", "photos_extra.json")
NEARBY_OUT = os.path.join(ROOT, "data", "nearby.json")
UA = {"User-Agent": "LeftBehindMap/0.1 (non-commercial map of abandoned places; one-off data build) python-urllib"}
COMMONS = "https://commons.wikimedia.org/w/api.php"
PHOTO = re.compile(r"\.(jpe?g|webp)$", re.I)
NOT_PHOTO = re.compile(r"map|plan|logo|coat.of.arms|wappen|flag|locator|diagram|grundriss|karte|topo|scheme|schema", re.I)
IMG_PROPS = ["P18", "P8592", "P8517", "P3451", "P5775", "P4291"]  # image, aerial, view, night, interior, panorama
RADIUS_M = 100
STOP = {"the", "and", "der", "die", "das", "des", "von", "van", "del", "della", "les", "old", "former", "abandoned",
        "ruins", "ruin", "ruine", "station", "railway", "church", "kirche", "castle", "burg", "mill", "house", "haus",
        "mine", "saint", "sainte", "sankt", "santa", "santo", "avenue", "street", "road", "park", "lake", "river",
        "north", "south", "east", "west", "great", "little", "upper", "lower", "village", "chapel", "tower", "hall",
        "building", "site", "remains", "temple", "fort", "fortress", "bridge", "school", "hotel", "farm"}


def ok_photo(name):
    return bool(name) and bool(PHOTO.search(name)) and not NOT_PHOTO.search(name)


def words(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return {w for w in re.findall(r"[a-z0-9]{4,}", s) if w not in STOP and not w.isdigit()}


_spacing = threading.Lock()
_last = [0.0]
GAP_S = 0.5  # Wikimedia's API etiquette: no parallel bursts. All threads share this spacing.


def get(url, params, tries=10):
    """JSON from a Wikimedia API, at most one request per GAP_S; None after repeated failures (callers must not
    record None as "no answer")."""
    url += "?" + urllib.parse.urlencode(params)
    for i in range(tries):
        with _spacing:
            time.sleep(max(0.0, _last[0] + GAP_S - time.time()))
            _last[0] = time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            if i == tries - 1:
                print("  gave up:", url[:100], e, file=sys.stderr)
                return None
            retry = getattr(e, "headers", None) and e.headers.get("Retry-After")
            time.sleep(int(retry) if retry and retry.isdigit() else 15 * (i + 1))  # 429: wait as long as asked


def cached(name, fn):
    path = os.path.join(CACHE, name + ".json")
    if os.path.exists(path):
        return json.load(open(path, encoding="utf-8"))
    val = fn()
    with open(path + ".tmp", "w", encoding="utf-8") as fh:
        json.dump(val, fh, ensure_ascii=False)
    os.replace(path + ".tmp", path)
    return val


def chunks(xs, n):
    for i in range(0, len(xs), n):
        yield xs[i:i + n]


def file_from(v):
    """Wikidata gives Commons files as Special:FilePath IRIs."""
    if v and "Special:FilePath/" in v:
        v = urllib.parse.unquote(v.split("Special:FilePath/", 1)[1]).replace("_", " ")
    return v


# --- wikidata -------------------------------------------------------------------------------------------------------
def from_wikidata(todo):
    qids = sorted({p["wikidata_id"] for p in todo if p.get("wikidata_id")})
    print(f"wikidata: {len(qids)} items without a photo")
    imgs, cats = {}, {}
    for n, part in enumerate(chunks(qids, 5000)):
        props = " ".join(f"wdt:{p}" for p in IMG_PROPS)
        rows = sparql(WD_API, f"""PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
SELECT ?item ?img ?cat WHERE {{
  VALUES ?item {{ {" ".join("wd:" + q for q in part)} }}
  {{ VALUES ?prop {{ {props} }} ?item ?prop ?img }} UNION {{ ?item wdt:P373 ?cat }}
}}""", f"photos/wd_images_{n}")
        for r in rows:
            q = r["item"].rsplit("/", 1)[-1]
            f = file_from(r.get("img"))
            if ok_photo(f):
                imgs.setdefault(q, f)
            elif r.get("cat"):
                cats.setdefault(q, r["cat"])
    cats = {q: c for q, c in cats.items() if q not in imgs}
    print(f"  {len(imgs)} from image properties; looking in {len(cats)} Commons categories")

    def first_photo(item):
        q, cat = item
        d = get(COMMONS, {"action": "query", "list": "categorymembers", "cmtitle": "Category:" + cat,
                          "cmtype": "file", "cmlimit": 30, "format": "json"}) or {}
        for m in d.get("query", {}).get("categorymembers", []):
            name = m["title"].removeprefix("File:")
            if ok_photo(name):
                return q, name
        return q, None

    def run():
        out = {}
        with ThreadPoolExecutor(3) as ex:
            for i, (q, name) in enumerate(ex.map(first_photo, sorted(cats.items()))):
                if name:
                    out[q] = name
                if i % 500 == 0:
                    print(f"  categories {i}/{len(cats)}", flush=True)
        return out
    from_cats = cached("wd_categories", run)
    imgs.update({q: f for q, f in from_cats.items() if q not in imgs})
    return {q: [f, "wikidata"] for q, f in imgs.items()}


# --- wikipedia ------------------------------------------------------------------------------------------------------
def from_wikipedia(todo):
    titles = sorted({p["wikipedia"].replace("_", " ") for p in todo if p.get("wikipedia")})
    print(f"wikipedia: {len(titles)} articles")

    def run():
        out = {}
        for part in chunks(titles, 50):
            d = get("https://en.wikipedia.org/w/api.php", {"action": "query", "prop": "pageimages", "piprop": "name",
                                                           "titles": "|".join(part), "redirects": 1, "format": "json"}) or {}
            q = d.get("query", {})
            back = {x["to"]: x["from"] for x in q.get("normalized", []) + q.get("redirects", [])}
            for page in q.get("pages", {}).values():
                t = page.get("title")
                while t in back:
                    t = back.pop(t)
                if ok_photo(page.get("pageimage")):
                    out[t] = page["pageimage"].replace("_", " ")
            time.sleep(0.2)
        return out
    return cached("wikipedia_lead", run)


# --- nearby ---------------------------------------------------------------------------------------------------------
# One row per line: (gt_id, gt_page_id, 'earth', primary, lat, lon, ...). Older dumps packed them into INSERT lines;
# finditer copes with both.
TUPLE = re.compile(r"\((\d+),(\d+),'earth',(\d),(-?[\d.]+),(-?[\d.]+),")
GALLERY_M, GALLERY_MAX = 300, 8
EARTH_M = 6371000


def xyz(lat, lon):
    import numpy as np
    la, lo = np.radians(lat), np.radians(lon)
    return np.column_stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)])


def nearby_candidates(places):
    """{pid: [[metres, page_id], ...]}: the nearest geotagged Commons files within GALLERY_M of every place."""
    import numpy as np
    from scipy.spatial import cKDTree

    def scan():
        # The tree holds the places (1.3M); the dump's ~53M photos stream through it in chunks, so memory stays small.
        dump = os.path.join(CACHE, "commonswiki-geo_tags.sql.gz")
        ids = [place_id(p) for p in places]
        tree = cKDTree(xyz(np.array([p["lat"] for p in places]), np.array([p["lon"] for p in places])))
        r = GALLERY_M / EARTH_M
        hits = {}

        def flush(pages, lats, lons):
            pts = xyz(np.array(lats), np.array(lons))
            near = tree.query_ball_point(pts, r, return_length=True) > 0
            pts, pages = pts[near], np.array(pages)[near]
            for pt, pg, found in zip(pts, pages, tree.query_ball_point(pts, r)):
                for i in found:
                    d = round(float(np.linalg.norm(tree.data[i] - pt)) * EARTH_M)
                    hits.setdefault(ids[i], []).append((d, int(pg)))

        pages, lats, lons, total = [], [], [], 0
        with gzip.open(dump, "rt", encoding="utf-8", errors="replace") as fh:
            for line in fh:
                for m in TUPLE.finditer(line):
                    pages.append(m[2]); lats.append(float(m[4])); lons.append(float(m[5]))
                if len(pages) >= 2_000_000:
                    flush(pages, lats, lons)
                    total += len(pages)
                    pages, lats, lons = [], [], []
                    print(f"  {total // 1_000_000}M files scanned", flush=True)
        if pages:
            flush(pages, lats, lons)
        return {k: [list(x) for x in sorted(set(v))[:GALLERY_MAX * 2]] for k, v in hits.items()}
    return cached("nearby_candidates_v2", scan)


COMMONS_QL = "https://qlever.dev/api/wikimedia-commons"


def page_titles(ids):
    """{page_id: file name} from QLever's Wikimedia Commons index (a file's entity is "M" + its page id), 20,000 a
    query: the Commons API would need 40,000+ rate-limited requests for the same."""
    out = {}
    step = 20_000  # bigger requests are refused (413)
    for n in range(0, len(ids), step):
        rows = sparql(COMMONS_QL, f"""PREFIX schema: <http://schema.org/>
PREFIX c: <https://commons.wikimedia.org/entity/>
SELECT ?f ?url WHERE {{
  VALUES ?f {{ {" ".join(f"c:M{i}" for i in ids[n:n + step])} }}
  ?f schema:contentUrl ?url
}}""", f"photos/commons_titles_{n // step}")
        for r in rows:
            name = urllib.parse.unquote(r["url"].split("?")[0].rsplit("/", 1)[-1]).replace("_", " ")
            out[r["f"].rsplit("/M", 1)[-1]] = name
        print(f"  titles {min(n + step, len(ids))}/{len(ids)}", flush=True)
    return out


def from_nearby(todo, places):
    """Main photos for unphotographed places (a file within RADIUS_M sharing a name word), plus the gallery of
    nearby photos for every place, written to data/nearby.json: {pid: [[file, metres], ...]}."""
    hits = nearby_candidates(places)
    print(f"  {len(hits)} places have Commons files within {GALLERY_M} m")
    title = page_titles(sorted({pg for v in hits.values() for _, pg in v}))

    gallery = {}
    for pid, cands in hits.items():
        g = [[t, d] for d, pg in cands if ok_photo(t := title.get(str(pg)))][:GALLERY_MAX]
        if g:
            gallery[pid] = g
    with open(NEARBY_OUT, "w", encoding="utf-8") as fh:
        json.dump(gallery, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"  gallery: {len(gallery)} places -> {NEARBY_OUT}")

    out = {}
    for p in todo:
        want = words(p.get("name", ""))
        for t, d in gallery.get(place_id(p), []) if want else []:  # nearest first
            if d <= RADIUS_M and want & words(t):
                out[place_id(p)] = [t, "nearby"]
                break
    return out


def main():
    os.makedirs(CACHE, exist_ok=True)
    todo, seen = [], set()
    for p, _, _ in load_places():
        pid = place_id(p)
        if pid not in seen and not p.get("image"):
            seen.add(pid)
            todo.append(p)
    print(f"{len(todo)} places without a photo")

    found = {}
    wd = from_wikidata(todo)
    wp = from_wikipedia(todo)
    for p in todo:
        pid = place_id(p)
        if p.get("wikidata_id") in wd:
            found[pid] = wd[p["wikidata_id"]]
        elif p.get("wikipedia", "").replace("_", " ") in wp:
            found[pid] = [wp[p["wikipedia"].replace("_", " ")], "wikipedia"]
    print(f"  linked sources: {len(found)}")
    if os.path.exists(os.path.join(CACHE, "commonswiki-geo_tags.sql.gz")):
        every, seen = [], set()
        for p, _, _ in load_places(minor=True):
            if place_id(p) not in seen:
                seen.add(place_id(p))
                every.append(p)
        for pid, v in from_nearby([p for p in todo if place_id(p) not in found], every).items():
            found.setdefault(pid, v)
    else:
        print("nearby: skipped, geo_tags dump not downloaded")

    by_src = {}
    for _, src in found.values():
        by_src[src] = by_src.get(src, 0) + 1
    print(f"{len(found)} new photos {by_src} -> {OUT}")
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(found, fh, ensure_ascii=False)


if __name__ == "__main__":
    main()
