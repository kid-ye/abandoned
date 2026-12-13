"""Abandoned and ruined places from GeoNames (CC BY 4.0) into data/places_geonames.json.

Reads data/raw/geonames/allCountries.zip (https://download.geonames.org/export/dump/, ~420 MB) and keeps the
feature codes that mean "abandoned" or "ruined" and still leave something to see. Left out: PPLH (a place that
"no longer exists"), linear features (abandoned canals, railways, watercourses), wells and the broad "historical
site". Duplicates of OSM/Wikidata places are removed later, in build.load_places().

Usage: python fetch_geonames.py
"""
import io
import json
import os
import zipfile

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "data", "raw", "geonames", "allCountries.zip")
OUT = os.path.join(ROOT, "data", "places_geonames.json")

# GeoNames feature code -> our type label (worded so build.family() puts it in the right category)
CODES = {
    "PPLQ": "abandoned settlement", "PPLW": "destroyed settlement", "AIRQ": "abandoned airfield",
    "BDGQ": "ruined bridge", "CMPQ": "abandoned camp", "DAMQ": "ruined dam", "FRMQ": "abandoned farm",
    "MFGQ": "abandoned factory", "MLSGQ": "former sugar mill", "MNQ": "abandoned mine",
    "MSSNQ": "abandoned mission", "PPQ": "abandoned police post", "PRNQ": "abandoned prison",
    "RSTNQ": "abandoned railway station", "RSTPQ": "abandoned railway halt", "RUIN": "ruins",
}


def main():
    out, counts = [], {}
    with zipfile.ZipFile(SRC) as z, z.open("allCountries.txt") as raw:
        for line in io.TextIOWrapper(raw, encoding="utf-8"):
            f = line.rstrip("\n").split("\t")
            code = f[7]
            if code not in CODES:
                continue
            counts[code] = counts.get(code, 0) + 1
            out.append({"lat": float(f[4]), "lon": float(f[5]), "type": CODES[code], "name": f[1],
                        "geonames": f[0], "country": f[8]})
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(out)} GeoNames places -> {OUT}")
    for code, n in sorted(counts.items(), key=lambda x: -x[1]):
        print(f"  {code:6} {CODES[code]:28} {n}")


if __name__ == "__main__":
    main()
