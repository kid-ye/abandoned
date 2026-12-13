"""English Wikipedia intros, short descriptions and lead images for every place with an article, fetched once here
so the app doesn't call Wikipedia on every visit. Writes data/wiki.json: {title: [intro, description, lead image]}.
Text is CC BY-SA 4.0; the app links each intro to its article.

Usage: python wiki.py   (cached; a rerun only fetches titles that are missing)
"""
import json
import os
import re
from concurrent.futures import ThreadPoolExecutor

from enrich_photos import chunks, get, ok_photo

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "data", "wiki.json")
MAX_CHARS = 700
# disambiguation pages, maintenance notices, and leads cut off before the first sentence ends
JUNK = re.compile(r"other meanings for|for namesakes|%5B")


def intro(text):
    """First paragraph, cut at a sentence end before MAX_CHARS."""
    text = (text or "").strip().split("\n")[0].strip()
    if text.endswith(":"):  # a list follows: keep the whole sentences before it, if any
        text = text[:text.rfind(". ") + 1]
    if JUNK.search(text) or (len(text) < 40 and not text.endswith(".")):
        return ""
    if len(text) <= MAX_CHARS:
        return text
    cut = text[:MAX_CHARS]
    end = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    return cut[:end + 1] if end > 200 else cut.rsplit(" ", 1)[0] + "…"


def fetch(titles):
    d = get("https://en.wikipedia.org/w/api.php", {
        "action": "query", "format": "json", "formatversion": 2, "redirects": 1, "titles": "|".join(titles),
        "prop": "extracts|description|pageimages", "exintro": 1, "explaintext": 1, "exlimit": 20, "piprop": "name"})
    if d is None:
        return {}  # failed: ask again next run
    q = d.get("query", {})
    back = {}
    for x in q.get("normalized", []) + q.get("redirects", []):
        back.setdefault(x["to"], []).append(x["from"])
    out = {t: None for t in titles}  # None: no article (or deleted); not asked again
    for page in q.get("pages", []):
        if page.get("missing") or not page.get("extract"):
            continue
        img = (page.get("pageimage") or "").replace("_", " ")
        val = [intro(page["extract"]), page.get("description", ""), img if ok_photo(img) else ""]
        todo, names = [page["title"]], set()
        while todo:  # follow normalisation and redirects back to the titles we asked for
            t = todo.pop()
            names.add(t)
            todo += back.get(t, [])
        for t in names:
            if t in out:
                out[t] = val
    return out


def main():
    from rules import load_places
    have = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    have = {t: v and [intro(v[0]), *v[1:]] for t, v in have.items()}  # re-clean stored intros
    titles = sorted({p["wikipedia"].replace("_", " ") for p, _, _ in load_places(minor=True) if p.get("wikipedia")})
    todo = [t for t in titles if t not in have]
    print(f"wikipedia: {len(titles)} articles, {len(todo)} to fetch")
    batches = list(chunks(todo, 20))
    with ThreadPoolExecutor(1) as ex:
        for i, got in enumerate(ex.map(fetch, batches)):
            have.update(got)
            if i % 10 == 9 or i == len(batches) - 1:
                print(f"  {i + 1}/{len(batches)}", flush=True)
                with open(OUT + ".tmp", "w", encoding="utf-8") as fh:
                    json.dump(have, fh, ensure_ascii=False)
                os.replace(OUT + ".tmp", OUT)
    print(f"{sum(1 for v in have.values() if v)} intros -> {OUT}")


if __name__ == "__main__":
    assert intro("A. " * 10) == ("A. " * 10).strip()
    assert intro(("Ruins of a fort. " * 60) + "\nSecond paragraph.").endswith("fort.")
    main()
