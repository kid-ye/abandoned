# Left Behind

A world map of abandoned places: ruins, ghost towns, closed factories, disused stations and military sites,
built from OpenStreetMap, Wikidata and GeoNames. The app reads static files; the only server code is a small
cached proxy (`web/src/app/api/`) for the few lookups that have to stay live.

## Layout

```
pipeline/   Python: fetch the open data and build the static files the app reads
  fetch.py           OSM + Wikidata via QLever        -> data/places.json
  fetch_geonames.py  GeoNames dump                    -> data/places_geonames.json
  locate.py          "Town, Region, Country" per place; country and region borders -> data/raw/borders/
  wiki.py            Wikipedia intros, descriptions, lead images -> data/wiki.json
  enrich_photos.py   extra photos + nearby-photo galleries -> data/photos_extra.json, data/nearby.json
  rules.py           shared rules: 7 categories, which places to keep, duplicates, living towns
  build.py           tiles, cells, detail buckets, galleries, borders, search shards -> web/public/data/
  test_fetch.py      self-check for the parsing and category rules
  data/              downloads and caches (raw/ holds query results)
web/        Next.js app
  src/app/               routes (place, area, nearby, directions, saved, recents, ...)
  src/app/api/           cached proxy: Photon, Nominatim, OSRM, Mapillary (token stays on the server)
  src/components/shell/  app frame: state, layout, side panel, bottom sheet, rail, menu, search
  src/components/map/    the map and everything drawn over it: chips, controls, hover card, menus
  src/components/panels/ side-panel screens: home list, area, nearby, saved, directions, what's here
  src/components/place/  place page: panel, photos, live data
  src/components/ui/     shared pieces: icons, toasts, share dialog
  src/lib/               plain logic, no React: data loading, ids, geo, search, routing, map style
  e2e/                   Playwright tests
docs/       ROADMAP.md (phases) and THEME.md (UI spec)
```

## Run it

```powershell
cd pipeline; python build.py; cd ..   # needs pipeline/data/places.json; see below
cd web; npm install; npm run dev      # http://localhost:3000
```

Checks: `npm run check` (types, lint, unit tests) and `npm run e2e` (Playwright, desktop + phone).
Python needs `pip install pmtiles mapbox-vector-tile numpy scipy`. Street photos need a free Mapillary token as
`MAPILLARY_TOKEN` in `web/.env.local` (see `web/.env.example`); everything else works without API keys.

## Refresh the data

```powershell
cd pipeline
Remove-Item -Recurse data\raw   # drop cached query results
python fetch.py                  # worldwide OSM + Wikidata, takes a few minutes
python fetch_geonames.py         # GeoNames abandoned places
python locate.py                 # place locations; ~400 Nominatim requests for borders (1 a second)
python wiki.py                   # Wikipedia intros, ~1,500 requests
python enrich_photos.py          # more photos + nearby galleries; needs data/raw/photos/commonswiki-geo_tags.sql.gz
python build.py                  # writes web/public/data/
python test_fetch.py
```

## Search

- **Areas:** type a city, region or country. Photon (an OpenStreetMap geocoder) suggests matches as you type;
  if Photon is down, Enter looks the name up once on Nominatim. Choosing one draws the area's real border
  (prebuilt for countries and regions in `data/b/`, else from Nominatim) and lists every abandoned
  place inside it. For areas wider than about 5° (more than 4 data cells, e.g. Germany or Russia),
  the list shows notable places with photos plus the total count, and suggests searching somewhere smaller.
- **Abandoned places by name:** served from `web/public/data/s/`, one small file per first two letters of a word.

## Photos

- Stored photos come from Wikidata's main image (P18) and OSM `image` / `wikimedia_commons` tags.
- Up to 8 geotagged Commons photos within 300 m of each place are found when the data is built (`data/n/`),
  captioned with their distance and linked to their file pages (author and licence are there).
- Mapillary street-level photos are the one photo lookup made live, through the `/api/mapillary` proxy.

## Host it

`web/` is a Next.js app; any host that runs Next.js works. For many users, put a CDN in front: `/data/*` is static,
and `/api/*` answers carry `s-maxage` so the CDN caches them too. Nothing here is set up for hosting yet.

## Not done yet (needs an account)

- Hosting and a CDN in front of it (for example Cloudflare R2 + Pages).
- Error tracking (Sentry or similar), uptime checks on the outside services, privacy-friendly analytics.
- A geocoder and router meant for production traffic: the public Photon, Nominatim and OSRM servers are shared
  and best-effort. Point `SERVICES` in `web/src/app/api/[...path]/route.ts` at a paid or self-hosted one.

## Licences

Map data © OpenStreetMap contributors (ODbL). Wikidata is CC0. GeoNames is CC BY 4.0. Basemap tiles come from
OpenFreeMap and OpenMapTiles. Commons photos stay under their own licences and link to their file pages; Mapillary
street photos are CC BY-SA 4.0 and credit their photographer.
