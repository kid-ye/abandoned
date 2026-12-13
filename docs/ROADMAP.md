# Left Behind: Roadmap to a Google Maps-style app

Goal: make Left Behind work and feel like Google Maps — the same layout, flows and features — with our own
visual identity (faded-atlas basemap, stencil wordmark, hazard-yellow accents). We copy the **interaction
patterns and screen layout** (floating search, side panel, place cards, bottom sheet, layers button), which are
standard map-app conventions. We do **not** copy Google's logo, icons, colours or other branding.

**Not going live yet.** Everything runs locally until we decide to deploy (see Phase 5).

Tick boxes as we go: `- [x]`.

---

## Where we are today

- [x] Worldwide data: about 279k abandoned places from OpenStreetMap + Wikidata (`pipeline/fetch.py`, `pipeline/rules.py`)
- [x] Static site, one file (`public/index.html`): MapLibre map, 7 categories, overview bubbles, clustering
- [x] Area search (Photon + Nominatim borders) and place-name search (sharded index)
- [x] Place card with photo, Wikipedia summary, nearby Commons photos, coordinates, links
- [x] Light/dark theme, phone bottom sheet, keyboard and screen-reader support

What's missing compared with Google Maps: proper page URLs per place, directions, map layers (satellite/3D),
"What's here?", accounts, saving, reviews, photo uploads, street-level imagery, an installable phone app.

---

## Target stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Many screens and panels now; every place gets a real, indexable page (`/place/kolmanskop`) |
| Map | **MapLibre GL JS** via `react-map-gl` | Already in use; open source, WebGL, supports 3D and terrain |
| Basemap | **OpenFreeMap** vector tiles + our own style | Free, no key; we keep the faded-atlas look |
| Our place tiles | **PMTiles** (built with `tippecanoe`) | One file, every zoom level, scales to millions of places |
| Styling | **Tailwind CSS** + CSS variables for theme tokens | Fast to build the layout; theme stays ours |
| Phone sheet | **Vaul** (draggable drawer) | Google-style bottom sheet with snap points |
| Data fetching | **TanStack Query** | Caching, loading and error states for every panel |
| Database + accounts | **Supabase** (Postgres + PostGIS, Auth, Storage) | Saves, lists, reviews, photos, submissions; location queries |
| Area search | **Photon** (type-ahead), **Nominatim** (borders, reverse lookup) | Already working; self-host later if traffic grows |
| Directions | **OpenRouteService** API (free key), later self-hosted **Valhalla** | Car / walk / bike routes |
| Satellite + terrain | **MapTiler** (free tier key) | Satellite imagery and elevation |
| Street-level photos | **Mapillary** (free key) | Our "Street View" |
| Data pipeline | Python + **DuckDB**, weekly via GitHub Actions | Country tagging, better duplicate matching, PMTiles build |
| Tests | **Vitest** (logic), **Playwright** (flows, mobile, accessibility via axe) | Keep it working as it grows |

API keys we'll need (all free tiers): OpenRouteService, MapTiler, Mapillary, Supabase project.
Keys live in `.env.local`, never committed.

---

## UI spec: Google Maps layout, Left Behind look

### Desktop (≥ 768 px)

```
┌───────────────────────────────────────────────────────────────────────────┐
│ ┌─────────────────────────────┐  [Ruins][Ghost towns][Industry][Transport]→│  ← category chips float on the map
│ │ ☰  Search Left Behind     ✕ │                                            │
│ └─────────────────────────────┘                                            │
│ ┌─────────────────────────────┐                                            │
│ │ [ hero photo            ]   │                                            │
│ │ Kolmanskop                  │                MAP                         │
│ │ Ghost town · Namibia        │                                            │
│ │ (Directions)(Save)(Nearby)(Share)                                        │
│ │ Overview | Photos | About   │                                            │
│ │ ...                         │                                        [+] │
│ └─────────────────────────────┘                                        [−] │
│ [Layers]                                                               [◎] │
└───────────────────────────────────────────────────────────────────────────┘
```

- **Search box:** floating, top-left, 408 px wide, rounded, shadow. Menu button (☰) on the left, clear (✕) on the right.
- **Side panel:** 408 px, slides in under the search box when a place, area or route is open. A collapse tab on its right edge hides it.
- **Category chips:** a horizontally scrolling row along the top of the map, right of the search box.
- **Map controls:** zoom and "my location" bottom-right; **Layers** thumbnail bottom-left (Default / Satellite / Terrain, plus 3D buildings toggle).
- **Hover a pin:** small tooltip with the name. **Click:** opens the place panel.
- **Right-click the map:** context menu — "What's here?", "Directions from here", "Directions to here", "Copy coordinates", "Measure distance".

### Phone (< 768 px)

```
┌──────────────────────────┐
│ ┌──────────────────────┐ │  ← search pill floats over the map
│ │ ☰  Search          👤 │ │
│ └──────────────────────┘ │
│ [Ruins][Ghost towns] →   │  ← chips row under it
│                          │
│           MAP            │
│                     [◎]  │
│ ┌──────────────────────┐ │
│ │ ───                   │ │  ← bottom sheet with drag handle
│ │ Kolmanskop            │ │     snap points: peek (~120 px) · half (~50%) · full
│ │ Ghost town · Namibia  │ │
│ │ (Directions)(Save)... │ │
└──────────────────────────┘
```

- Bottom sheet with three snap points; swipe down to dismiss; the Android back button closes it.
- Tapping the search pill opens a full-screen search page (recent searches, suggestions, categories).
- Action buttons scroll sideways.

### Place panel (both sizes)

1. Hero photo (tap → photo gallery)
2. Name, type · category, country/region, "x km away" if location is known
3. Action row: **Directions** · **Save** · **Nearby** · **Share** · **Report**
4. Tabs: **Overview** (Wikipedia summary, safety note, coordinates, sources) · **Photos** (ours + Commons nearby + user uploads) · **Reviews** (Phase 3) · **About** (data source, last updated, OSM/Wikidata links, edit on OSM)
5. "Nearby abandoned places" carousel at the bottom

### Theme rules (stay ours)

- Keep our tokens: lichen-paper `#E6E7E0`, moss ink `#1B201C`, hazard yellow `#F2C230`, night land `#181B19`, the 7 category colours.
- Fonts: Saira Stencil One (wordmark only), Instrument Sans (UI), JetBrains Mono (data, coordinates).
- Hazard yellow is only for focus, selection, area borders and routes.
- No Google logo, Google icons, Google colours or the Google Maps pin shape. Icons from **Lucide**.

---

## Phase 1: Rebuild on Next.js with the Google Maps layout

Same features as today, new foundation. The old `public/index.html` keeps working until this reaches parity.

**Setup**
- [x] Create `web/` with Next.js 15 + TypeScript + Tailwind 4 + ESLint
- [x] Theme tokens as CSS variables (light/dark), fonts via `next/font`
- [x] Map component with `react-map-gl` + MapLibre; faded-atlas style in `web/src/lib/mapStyle.ts`

**Data** (`pipeline/build.py`, reuses the filtering in `pipeline/rules.py`)
- [x] `places.pmtiles` built in Python (`pmtiles` + `mapbox-vector-tile`), so no Docker/tippecanoe is needed. Below zoom 12 each tile keeps the most notable place per grid square, so the map thins out like Google Maps instead of clustering
- [x] PMTiles source on the map; JSON cells kept only for "places in view / in this area" lists
- [x] Stable IDs (Wikidata QID, else OSM id) and URL slugs (`/place/kolmanskop-q819123`); details in 1,024 bucket files
- [x] Search shards in `web/public/data/s/`
- [x] Photos link straight to Wikimedia's CDN thumbnails (MD5 path), with a fallback to the redirect

**Layout**
- [x] Floating search box + suggestions (areas and places)
- [x] Desktop side panel with collapse tab; phone bottom sheet with three snap points (own component: Vaul hid the rest of the page from screen readers)
- [x] Category chip row over the map, counts follow the current view or area
- [x] Controls: zoom, my location, layers button (light/dark now; satellite in Phase 2)
- [x] Hover tooltip on pins; pin names shown as you zoom in
- [x] ☰ menu: saved places, map theme, data credits

**Routes (URLs everything can link to)**
- [x] `/` world map with "places in view"
- [x] `/place/[slug]` place panel; server-rendered title, description, canonical URL and photo for link previews
- [x] `/area/[osm-id]` area view (border + list)
- [x] `/saved` saved places (on this device until Phase 3)
- [x] Map position in the URL hash (`#zoom/lat/lon`) so any view can be shared

**Place panel v1**
- [x] Hero photo, name, type, region, action row (Directions opens OpenStreetMap routing until Phase 2; Save works on this device), tabs Overview / Photos / About
- [x] Nearby places carousel

**Quality**
- [x] Vitest: IDs/hashes match the Python builder, search, geometry, listing, image URLs (13 tests)
- [x] Playwright on desktop and phone: home, area search by keyboard, place page + tabs + save, not-found (8 tests)
- [x] axe finds no serious or critical accessibility issues on home and place pages

**Done when:** everything the current app does works in `web/`, every place has a shareable URL, and the desktop and phone layouts match the spec above. ✅ Done 29 Nov 2026.

Left for later in Phase 1's spirit: right-click menu (Phase 2), Android back button closing the sheet, a full-screen search page on phones.

---

## Phase 2: Directions, layers and map tools

- [x] **Directions panel** (`/directions`): from / to fields (your location, any area, any abandoned place), swap, Drive / Walk / Cycle
- [x] Route drawn in hazard yellow with a dark casing, A/B markers, distance and time; alternative routes greyed and selectable
- [x] Step list in plain English; "Navigate with Google Maps / Apple Maps" hand-off links
- [x] Routing via the FOSSGIS OSRM servers (same as openstreetmap.org: free, **no key**), in one module (`lib/routing.ts`) so OpenRouteService or Valhalla can replace it later
- [x] ~~Layers button: Default / Satellite / Terrain, 3D buildings and terrain~~ — **removed 29 Nov 2026** (didn't work
  reliably). May return as Google's layers thumbnail; see [THEME.md](THEME.md) §5.4.
- [x] **Right-click / long-press / Shift+F10 menu:** coordinates (copy), What's here?, directions from/to here, abandoned places near here, measure distance
- [x] **What's here?** (`/here?at=`): Nominatim address, coordinates, directions, nearby, share
- [x] **Measure distance** tool with total, undo, Esc to stop
- [x] **Share** dialog: copy link, phone share sheet, QR code
- [x] **Nearby** (`/nearby?at=&km=`): abandoned places within 10 / 25 / 50 km, nearest first
- [x] Tests: 16 unit tests, 21 end-to-end tests on desktop and phone (right-click → What's here, keyboard menu, directions + mode switch, place → directions, satellite + 3D remembered, measuring, nearby, share)

**Done when:** you can right-click anywhere, get directions to a ruin by car or on foot, switch to satellite, and share the view. ✅ Done 29 Nov 2026.

Known limits: OSRM's public server is for fair use only (self-host Valhalla before launch); no traffic or transit.

---

## Phase 3: Accounts and people's contributions

**Database (Supabase)**
- [ ] Load places into Postgres + PostGIS (pipeline writes them weekly)
- [ ] Tables: `profiles`, `saves`, `lists`, `list_items`, `reviews`, `photos`, `submissions`, `reports`
- [ ] Row Level Security on every table (users can only edit their own rows)

**Features**
- [ ] Sign in with Google or email (Supabase Auth); avatar menu in the search box
- [ ] **Save** a place; **lists** ("Want to visit", "Visited", custom), public or private
- [ ] **Reviews**: star rating, text, visit date, access tips; sort by newest / most helpful
- [ ] **Photo uploads** (Supabase Storage); resized on upload, EXIF location stripped for privacy
- [ ] **Submit a new place** or **suggest an edit**: goes to a moderation queue, plus a link to add it on OSM
- [ ] **Report** wrong or dangerous info
- [ ] Moderation page for admins: approve or reject submissions, photos and reports

**Safety rules (built in from the start)**
- [ ] Every place shows the access/safety note; reviews can't post exact entry methods
- [ ] Rate limits on uploads and reviews; image checks before publishing
- [ ] An option to hide or blur exact locations of sensitive sites

**Done when:** a signed-in user can save a place to a list, review it with a photo, and submit a new place that an admin approves.

---

## Phase 4: Street-level imagery, phone app and offline

- [ ] **Street-level view**: Mapillary viewer in the place panel, plus a "street photos" layer that shows coverage on the map
- [ ] **Installable app (PWA)**: manifest, icons, "Add to home screen"
- [ ] **Offline**: cache the app shell, recently viewed places and saved lists; "Download this area" for basemap + places
- [ ] **Recent searches** and **search history** (local, or synced when signed in)
- [ ] Explore page: "Notable near you", "Most photographed", "Recently added"

**Done when:** the app installs on a phone, opens offline with your saved places, and shows street-level photos where they exist.

---

## Phase 5: Go live (later, when you decide)

- [ ] Host the site on Vercel, the PMTiles file on Cloudflare R2, the database on Supabase
- [ ] Own domain, HTTPS, privacy policy, terms, data credits page (OSM ODbL, Wikidata, Commons, OpenFreeMap)
- [ ] Error tracking (Sentry) and privacy-friendly analytics (Plausible or Umami)
- [ ] Self-host Photon / Nominatim / Valhalla if public-service limits become a problem

---

## Data pipeline improvements (any time)

- [ ] Move `pipeline/rules.py` to DuckDB; tag every place with its **country and region** via a spatial join with boundaries
- [ ] Better duplicate matching between OSM and Wikidata (distance + name similarity)
- [ ] Add **Overture Maps** places with a closed/abandoned status as another source (check the schema first)
- [ ] Weekly refresh in GitHub Actions, with a diff report: places added, removed, changed

---

## Not possible (or not worth it) without Google's own data

- Live traffic, live transit times
- Business opening hours and "popular times" (mostly irrelevant for abandoned places anyway)
- Google's Street View imagery and reviews (licence forbids reuse; Mapillary and our own reviews replace them)

---

## Decisions to make before Phase 1

1. **Keep the name "Left Behind"?** It goes into URLs and the app manifest.
2. **Rewrite in place or alongside?** Recommended: alongside in `web/`, then switch over once Phase 1 is done.
3. **Supabase account:** create one when Phase 3 starts (free tier).
