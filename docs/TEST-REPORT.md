# Browser test report — 2026-12-10

Tested by hand in the browser against the dev server (`npm run dev`, localhost:3000), at desktop size (1400×900) and
phone size (375×812), with the current data (538,837 places).

## Fixes (same day)

- **Search:** `searchAll()` in `web/src/lib/search.ts` shows our places as soon as they load and adds areas when Photon
  answers. Used by the search box and the directions fields. Unit test: places appear while Photon hangs.
- **Photon time limit:** requests give up after 6 s (`PHOTON_TIMEOUT_MS`). The location line is then hidden; the
  place is looked up again next time it's opened. Area search stays unavailable while Photon is down: Nominatim's
  usage policy doesn't allow type-ahead, so it can't stand in.
- **Measure:** starting a measurement from a dropped pin closes the pin card first. Escape now closes the pin card
  (ignored while typing in a text field or when a dialog handles it).
- **GeoNames:** credited in the menu, the list footer, the map attribution and the README. The menu also credits
  Mapillary for photos.

- **Cities while Photon is down:** pressing Enter (or the search button) without picking a suggestion looks the
  name up once on Nominatim and opens the best area, e.g. "mumbai" → Mumbai, "delhi" → Delhi, India. The list says
  "Press Enter to search" when city suggestions aren't available. The directions fields do the same.

Playwright no longer depends on outside services: `e2e/fixtures.ts` fakes every `/api/*` answer and Wikipedia.

## Not working

### 1. Search shows no results while Photon is slow (high) — FIXED
Typing "berlin" or "kolmans" shows only the Recents entry. No places by name, no areas.
- **Local files load fine.** The place-name shards (`/data/s/be.json`, `/data/s/ko.json`) loaded with status 200.
- **Cause:** `SearchBox.tsx` waits for both lookups with `Promise.allSettled([searchAreas(...), searchPlaces(...)])`.
  `searchAreas` calls Photon (photon.komoot.io), which was taking 15–20 s or not answering at all during the test.
  So the local place results, which are ready in milliseconds, wait for Photon too.
- **Fix:** show place results as soon as they arrive, add area results when Photon answers, and give the Photon
  request a time limit.
- **Same problem elsewhere:** the Directions "Choose starting point" field offers only "Your location" after 10 s,
  because place suggestions there also come from Photon.

### 2. The location line under a place's name stays on its loading bar for a long time (medium) — FIXED
The "town, region, country" line comes from Photon reverse lookup, and the request has no time limit. On Kolmanskop it
showed the loading bar for over a minute, then filled in ("Lüderitz, Karas, Namibia"). The About tab's Location row
is missing until then. This is also why the Playwright place-header screenshot test fails.
- **Fix:** add a time limit (e.g. `AbortSignal.timeout(8000)`) and hide the line if it runs out.

### 3. Measure distance card is hidden under the "What's here" card (medium) — FIXED
1. Right-click the map and choose "What's here?". The address card opens at the bottom centre.
2. Right-click again and choose "Measure distance", then click a second point.

The line draws and the card computes "460 m (0.28 mi)", but the card sits underneath the "What's here" card in the
same spot. Starting a measurement should close the "What's here" card.

Also seen: pressing Escape did not close the "What's here" card (the URL stayed on `/here`).

### 4. GeoNames is not credited (licence) — FIXED
88,599 places come from GeoNames, which is CC BY 4.0 and requires a credit. The menu's data credits, the list footer
(`PanelFooter.tsx`) and the map attribution name only OpenStreetMap and Wikidata. Individual GeoNames places do link to
GeoNames, but the dataset as a whole needs crediting.

### 5. Wrong or doubtful data in the lists (data quality) — FIXED (except "Lock Keeper's Cottage")
- **Fix** (`pipeline/rules.py`): ancient and Roman cities are Ruins, not Ghost towns; a ghost town or ancient city
  with the name of a living town (1,000+ people, GeoNames) within 5 km is dropped (Trier); "city palace / wall /
  gate" no longer count as settlements; "tower" alone no longer means Industry; artwork, memorials, fountains and
  telephones are dropped; one place per name within 300 m ("London Wall" 11 pieces → 2 places).
- **Living cities filed as ghost towns:** the notable list at world zoom includes "Trier — Ancient city", "Lutetia —
  Roman city" (Paris) and "Coria — Roman city". "Braunes Haus" (Munich) shows as "City palace · Ghost towns".
  Wikidata's "ancient city" and "Roman city" classes are being read as abandoned settlements.
- **Duplicates:** "London Wall" appears 4 times in the London list (separate OSM pieces of the same wall).
- **Wrong category:** "Wardrobe Tower" (part of the Tower of London) is filed under "Ruins · Industry". The word
  "tower" sends it to Industry.
- **Not really abandoned places:** "Banksy - Choose your weapon" (disused artwork), "Police Public Callbox",
  "Lock Keeper's Cottage" (retail).

### 6. Smaller issues
- **Next.js dev badge in the way:** the round "N" badge (bottom left) covers the rail's theme button, so it can't be
  clicked, and overlaps the list's count line on phones. Development only; hide it with `devIndicators: false` in
  `next.config.ts`.
- **One broken thumbnail:** one Commons thumbnail in the Photos grid failed to load. The same URL loads fine on retry,
  so the failure was temporary, but the tile stays blank with no fallback.
- **Nearby lists the place itself:** opening Nearby from Kolmanskop lists Kolmanskop first, "10 m away".
- **Directions with only a destination:** the map stays at world zoom instead of showing the destination.
- **Area page tab title:** `/area/r62422` keeps the generic title "Left Behind · a map of abandoned places" instead of
  "Berlin".

## Working

- **Home list:** places in view, the "Update results when map moves" toggle, and dense cities (London 303–635
  depending on window size).
- **Category chips:** filtering and counts (London: 635 → 18 with Ruins only).
- **Place page:**
  - photo carousel, Mapillary street photo and nearby Commons photos in the Photos tab
  - Wikipedia summary, Overview / Photos / About tabs, source links
  - Save (with Undo), Share dialog with QR code
  - nearby places strip
- **Nearby page:** distance chips (10 / 25 / 50 km) and sorting by distance.
- **Directions:** route by car, on foot and by bike when both ends are set. Route drawn on the map, plus steps and
  links to Google and Apple Maps.
- **Right-click menu:** copy coordinates, directions from/to, "What's here?" (gives the street address), measure
  distance (the line and the total).
- **Saved and Recents pages.**
- **Main menu and theme:** light/dark theme switch.
- **Area page:** Berlin's border is drawn and 836 places listed.
- **Phone layout:** bottom sheet, place page, home list.

## Outside services at test time

| Service | Used for | Status |
|---|---|---|
| Photon (photon.komoot.io) | area search, place suggestions, location line, "What's here" | very slow / timing out |
| Nominatim | area borders | OK (0.9 s) |
| OSRM (routing.openstreetmap.de) | directions | OK (1.1 s) |
| Wikimedia Commons / Wikipedia | photos, summaries | OK |
| OpenFreeMap | basemap | OK |
| Mapillary | street photos | OK |
