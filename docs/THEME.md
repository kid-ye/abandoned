# Left Behind — Google Maps UI/UX theme

The plan for making Left Behind look, feel and behave like Google Maps. Built on what's already in `web/`
(Phases 1–2 of [ROADMAP.md](ROADMAP.md)). Tick boxes as we go: `- [x]`.

Reference: Google Maps on desktop (web), studied 29 Nov 2026 on Kolmanskop, Bhangarh Fort, a "abandoned places
berlin" result list and a Berlin route. Phone patterns are from the Google Maps app.

---

## 0. Ground rules

**We copy** the things that make Google Maps easy to use: the layout (rail, floating search, side panel, bottom
sheet), how panels are ordered, spacing and density, the photo carousel and viewer, list layouts, interaction
patterns, motion, map styling conventions (blue water, green parks, white roads, coloured POI pins).

**We don't copy** anything that identifies Google: the Google / Google Maps logo or wordmark, the Pegman, the
"Google Sans" font (proprietary), Google's product names ("Ask Maps", "Send to phone"), or their screenshots.
Everything is rebuilt from open parts:

| Google uses | We use | Licence |
|---|---|---|
| Google Sans / Google Sans Text | **Roboto** (UI) + **Roboto Flex** for titles | Apache 2.0 / OFL |
| Material Symbols | **Material Symbols Rounded** (Google Fonts, variable font) | Apache 2.0 |
| Google basemap | **OpenFreeMap vector tiles** restyled to Google-like colours | ODbL data, BSD styles |
| Material 3 colour system | Material 3-style tokens with our own values | — |

The name **Left Behind** stays, as a plain text wordmark in the menu drawer and the browser tab. The stencil font,
hazard-yellow stripes and "faded atlas" map are retired.

**Removed already:** the Layers / Map type button (satellite, terrain, 3D). It didn't work reliably; we can bring a
proper Layers control back later (§6.4) once there's sharp imagery with a key.

---

## 1. What Google Maps does (research notes)

**Desktop, place open (Kolmanskop / Bhangarh Fort)**
- Far left: a **72 px navigation rail** — ☰ menu, then icon+label buttons (Saved, Recents), then thumbnails of the
  last few places viewed, "View more", and "Get app" pinned at the bottom.
- Next to it a **408 px side panel**. The **search box floats on top of the panel**, over the hero photo, and stays
  pinned while the panel scrolls.
- **Hero photo** full-bleed at the top of the panel (~240 px tall). Hover shows a **"See photos"** pill (photo icon +
  label) bottom-left of the photo.
- **Title block:** name (22 px), local-script name, ★ rating (count), category · accessibility icon; weather on the
  right for areas.
- **Tabs** (Overview · Tickets · Reviews · About) directly under the title block, underline indicator.
- **Action row:** 5 round 40 px tonal buttons (Directions filled, Save, Nearby, Send to phone, Share) with 12 px labels
  under them.
- **Sections** separated by 1 px dividers: a one-line description with ›, Admission, Quick facts with "More",
  Tours, Photos (horizontal tiles: All / Latest / Videos, with a round **›** button overlaid on the right edge),
  "Add photos & videos" tonal pill, Directory (search field + chips + list), Updates by visitors.
- **List rows:** name (16 px), ★ rating, type, status line (green "Open" / red "Closed"), and an 80 px square rounded
  thumbnail on the right.
- **Collapse tab** on the panel's right edge, vertically centred (‹).
- **Map:** category chips with icons across the top (Restaurants, Hotels, Things to do…); apps grid + avatar top
  right; **Layers** thumbnail bottom-left; my-location, +/−, Pegman bottom-right; Street View thumbnail; scale bar and
  attribution along the bottom.
- **POI pins:** a round coloured badge with a white glyph, name label beside it in the category colour; the selected
  place becomes a red teardrop pin. Area boundaries are dotted red-orange lines.

**Photo viewer** (click the hero)
- Panel turns into a **2-column photo grid** (current photo outlined), with the search box still on top.
- The rest of the screen shows the photo full-bleed on black.
- **Author card** top-left (place name, photographer, "Photo · May 2023", ⋮ menu).
- **Round ‹ › buttons** at the bottom centre. **Share** pill and **✕** top-right. Mini-map bottom-left.

**Search results** ("abandoned places berlin")
- Panel header "Results ⓘ" with a **Share** link; result rows as above plus a quoted review snippet.
- Map chips switch to **filters** (Rating ▾, Hours ▾, All filters).
- Map shows red result pins with labels; a **"Update results when map moves"** checkbox pinned to the panel bottom.

**Directions**
- Routes on the map: selected route solid blue with a darker casing, alternatives lighter; **time/distance
  callouts** sit on each route ("36 min · 14.6 km"); transit options inline.

**Phone (app)**
- Full-screen map; search pill on top (with avatar); chips row under it; bottom sheet with peek / half / full;
  place sheet has a **swipeable photo carousel** at the top; the action row scrolls sideways; long-press drops a pin.

---

## 2. Design tokens

All tokens live as CSS variables in `web/src/app/globals.css` and are mapped into Tailwind via `@theme inline`.
Values are Material 3-style, chosen by us.

### 2.1 Colour

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--surface` | `#FFFFFF` | `#1F1F1F` | panels, cards, search box |
| `--surface-dim` | `#F1F3F4` | `#2A2A2A` | hover rows, inputs, chips at rest |
| `--surface-container` | `#F8F9FA` | `#262626` | section backgrounds, skeletons |
| `--on-surface` | `#1F1F1F` | `#E3E3E3` | main text |
| `--on-surface-variant` | `#5F6368` | `#9AA0A6` | secondary text, icons |
| `--outline` | `#DADCE0` | `#3C4043` | dividers, input borders |
| `--primary` | `#0B57D0` | `#A8C7FA` | links, selected tab, filled button |
| `--on-primary` | `#FFFFFF` | `#062E6F` | text on primary |
| `--primary-container` | `#D3E3FD` | `#0842A0` | tonal action buttons, selected chips |
| `--on-primary-container` | `#041E49` | `#D3E3FD` | icons on tonal buttons |
| `--success` | `#188038` | `#81C995` | "open", positive status |
| `--danger` | `#D93025` | `#F28B82` | "closed", errors, selected pin |
| `--star` | `#F9AB00` | `#FDD663` | rating stars (Phase 3) |
| `--route` | `#1A73E8` | `#8AB4F8` | selected route |
| `--route-alt` | `#AECBFA` | `#5F6368` | alternative routes |
| `--scrim` | `rgb(0 0 0 / 0.4)` | `rgb(0 0 0 / 0.6)` | dialogs, photo viewer backdrop |

**Category colours** (pin badges, list dots, chip icons). They must reach 3:1 against white and against `#1F1F1F`:

| Category | Colour | Glyph (Material Symbols) |
|---|---|---|
| Ruins | `#B06000` | `castle` → use `account_balance` if castle reads as "fort" |
| Ghost towns | `#9334E6` | `holiday_village` |
| Industry | `#C5221F` | `factory` |
| Transport | `#1967D2` | `train` |
| Forts & military | `#3C8039` | `fort` |
| Places of worship | `#12858C` | `church` |
| Buildings | `#5F6368` | `domain` |

### 2.2 Typography

Fonts via `next/font/google`: **Roboto** 400/500/700, **Roboto Flex** for display sizes, **Material Symbols Rounded**
(variable, `FILL` 0/1, `wght` 400).

| Role | Size / line height | Weight | Example |
|---|---|---|---|
| `title-large` | 22 / 28 | 400 | Place name in the panel |
| `title-medium` | 16 / 24 | 500 | Section headings, result names |
| `body-large` | 16 / 24 | 400 | Search input |
| `body-medium` | 14 / 20 | 400 | Body text, meta lines |
| `body-small` | 12 / 16 | 400 | Captions, attribution, photo credits |
| `label-large` | 14 / 20 | 500 | Buttons, tabs, chips |
| `label-medium` | 12 / 16 | 500 | Action-row labels, rail labels |

No uppercase labels, no letter-spaced mono headings (the current "PLACES IN VIEW" style goes). Sentence case
everywhere. Numbers that need alignment use `font-variant-numeric: tabular-nums`, not a mono font.

### 2.3 Spacing, size, shape

- **Grid:** 4 px. Panel horizontal padding 24 px; list row padding 12 px × 24 px; section gap 16 px.
- **Radii:** 8 px (thumbnails, inputs), 12 px (cards, menus), 16 px (side panel corners when floating, sheets),
  28 px (search box, chips are fully round).
- **Touch targets:** at least 40 × 40 px on desktop, 48 × 48 px on phones.
- **Icon sizes:** 24 px (controls, rail), 20 px (inside buttons), 18 px (inline meta).

### 2.4 Elevation

| Level | Shadow (light) | Used for |
|---|---|---|
| 1 | `0 1px 2px rgb(60 64 67/.3), 0 1px 3px 1px rgb(60 64 67/.15)` | search box, chips, map controls |
| 2 | `0 1px 2px rgb(60 64 67/.3), 0 2px 6px 2px rgb(60 64 67/.15)` | side panel, hover card, menus |
| 3 | `0 4px 8px 3px rgb(60 64 67/.15), 0 1px 3px rgb(60 64 67/.3)` | dialogs, bottom sheet |

Dark mode uses the same offsets with `rgb(0 0 0/.6)` and a 1 px `--outline` ring instead of relying on shadow.

### 2.5 Motion

- Panel slide / collapse: 250 ms, `cubic-bezier(0.2, 0, 0, 1)` (Material "emphasized").
- Sheet snap: 300 ms, same curve; follows the finger 1:1 while dragging.
- Hover/press states: 100 ms colour fade. Ripple-free (no Material ripple; a quick background tint instead).
- Camera: `flyTo` speed 1.4, curve 1.42 (MapLibre defaults are close); `fitBounds` 600 ms.
- Photo viewer: cross-fade 150 ms between photos; open/close 200 ms fade + scale from 0.98.
- `prefers-reduced-motion`: all of the above become instant; camera uses `jumpTo`.

### 2.6 Layering (z-index)

`map 0 · map overlays (scale, attribution) 1 · chips & controls 5 · side panel 10 · search box 20 · rail 25 ·
hover card 30 · menus/popovers 40 · bottom sheet 20 · dialogs/photo viewer 50 · toasts 60`.

---

## 3. Basemap ("Google-like") — `web/src/lib/mapStyle.ts`

Rewrite `baseStyle()` for both themes, keeping the OpenFreeMap source.

| Layer | Light | Dark |
|---|---|---|
| Land | `#F5F5F3` | `#1D1D1D` |
| Water | `#AADAFF` | `#0E2A3B` |
| Parks / wood | `#C3ECB2` | `#1E3322` |
| Urban landuse | `#EFEEEA` | `#242424` |
| Buildings (z15+) | `#E8E6E1` fill, `#DAD7D0` outline | `#2B2B2B` / `#333` |
| Minor roads | `#FFFFFF`, casing `#DADCE0` | `#3C4043` |
| Major roads | `#FFFFFF`, casing `#C6C9CC` | `#4A4E52` |
| Motorways | `#FDE293`, casing `#F2C94C` | `#5F5A3A` |
| Rail | `#BDC1C6` dashed | `#5F6368` |
| Country borders | `#9AA0A6` 1.2 px | `#80868B` |
| State borders | `#BDC1C6` 0.8 px dashed | `#5F6368` |
| Labels | `#5F6368`, halo `#FFFFFF` 1.5 | `#9AA0A6`, halo `#1D1D1D` |
| City labels | `#3C4043` medium | `#E8EAED` |
| Road labels | along the line, 11 px, `#5F6368` | `#9AA0A6` |

Also add: road name labels (`transportation_name`), road shields where `ref` exists, water labels in italic blue,
park labels in green. Fonts: OpenFreeMap's Noto Sans (glyphs) — closest open match to Google's map labels.

### 3.1 Our place pins (PMTiles layer)

Replace the plain dots with Google-style badges:
- **Zoomed out (< z10):** small 8 px category-coloured dots with a white 1.5 px ring (density like Google's
  low-zoom POIs).
- **z10+:** 22 px round badge in the category colour with a white Material Symbol glyph (icons rendered into a sprite
  at build time, or `addImage` from SVG at load), name label to the right in the category colour, 12 px.
- **Rank** (photo + Wikipedia first) still decides what shows at each zoom and label priority.
- **Selected place:** red teardrop pin (`--danger`) 36 px with a white inner dot, dropped with a 150 ms bounce;
  replaces the yellow ring.
- **Hovered (from list or map):** badge scales to 1.2× and its label goes bold.
- **Area outline:** dotted `--danger` 2 px line (Google's boundary style) with a 4% red fill outside the area —
  optional, test for readability.

---

## 4. Layout

### 4.1 Desktop (≥ 1024 px)

```
┌──┬──────────────────────────┬──────────────────────────────────────────────────────┐
│☰ │ ┌──────────────────────┐ │ (chips: Ruins · Ghost towns · Industry …)    ☰menu? │
│  │ │ 🔍 Search Left Behind │ │                                                      │
│🔖│ └──────────────────────┘ │                                                      │
│  │  [ hero photo / carousel]│                        MAP                           │
│🕘│  Name                    │                                                      │
│  │  Type · Region           │                                                  ◎   │
│▢ │  Overview Photos About   │                                                  +   │
│▢ │  (⟐)(🔖)(◎)(↗)           │                                                  −   │
│  │  …sections…              │ scale ▭▭  · attribution                              │
└──┴──────────────────────────┴──────────────────────────────────────────────────────┘
 72        408 panel
```

- **Rail (72 px)**, full height, `--surface`, right border `--outline`: ☰ Menu · Saved · Recents · up to 3 recent
  places (40 px rounded thumbnails, 2-line label) · More. Bottom: theme toggle (sun/moon).
- **Panel (408 px)** sits right of the rail, full height, elevation 2, no gap (Google docks it). When closed only the
  search box floats (left = 72 + 16).
- **Chips** start 16 px right of the panel (or of the floating search box when the panel is closed) and scroll
  horizontally with fade edges.
- **Controls** bottom-right, 16 px from edges; scale bar + attribution in a single strip along the bottom.

### 4.2 Tablet (768–1023 px)

Same as desktop without the rail (its items move into the ☰ drawer). Panel 360 px.

### 4.3 Phone (< 768 px)

- Search pill full width at top (16 px margin), ☰ inside on the left, saved/avatar icon on the right.
- Chips row under it.
- Bottom sheet: **peek 140 px · half 50% · full (search pill hidden, sheet top at 0 with a back arrow header)**.
- Controls float above the sheet; they hide when the sheet passes half.
- Long-press on the map = context menu as a sheet of actions (not a floating menu).
- System back closes: viewer → sheet full → sheet half → place → home.

---

## 5. Components

Each component lists **anatomy · sizes · states · accessibility**. Current file in `[brackets]`.

### 5.1 Navigation rail — *new* `[components/shell/NavRail.tsx]`
- Items: icon 24 px in a 56 × 32 px pill (tonal `--primary-container` when active), label `label-medium` below.
- Recent places: last 3 opened (localStorage `lb-recents`), 40 px thumbnail or category-colour square with glyph.
- States: hover tint, active pill, focus ring 2 px `--primary` offset 2 px.
- A11y: `<nav aria-label="Main">`, buttons with visible labels, recents as links.

### 5.2 Search box `[SearchBox.tsx]`
- 360 × 48 px, radius 28, elevation 1 (0 when inside the panel and the panel is scrolled to top), `body-large`.
- Left: ☰ (phone/tablet only; desktop uses the rail). Right: 🔍 when empty, ✕ when filled; on a place page show
  the place name in the box (Google does).
- **Suggestions dropdown** attached to the box (radius 0 0 16 16, same width): sections "Areas" and "Places" with
  Material icons (`location_on` for areas, category glyph for places), secondary line in `--on-surface-variant`,
  matched characters in **bold**. Below them: "Recent" when the box is empty and focused.
- Keyboard: ↑ ↓ Enter Esc (already); `/` focuses search from anywhere (Google shortcut).

### 5.3 Category chips `[Chips.tsx]`
- 32 px tall, radius 16, elevation 1, `label-large`, 18 px Material icon in the category colour, count in
  `--on-surface-variant`.
- Selected: `--primary-container` background with a ✓ icon replacing the glyph (Material filter-chip behaviour).
  **Change the model:** Google chips are *filters you turn on* (all off = show everything), not 7 toggles that start on.
  Tapping one shows only that category; more can be added; a "✕ Clear" chip appears when any is on.
- On result/area views the chip row becomes **filters**: "Has photos", "Named only", category ▾, distance ▾.
- Fade-out masks at both scroll edges + small round ‹ › buttons on desktop when it overflows.

### 5.4 Map controls `[MapControls.tsx]`
- Stacked group bottom-right: **My location** (40 px round), **Zoom** (+/− in one 40 × 80 px pill, divider between),
  **Compass** (appears only when bearing ≠ 0 or pitch ≠ 0; click resets north).
- **Scale bar** bottom-right next to attribution (MapLibre `ScaleControl`, restyled).
- Tooltips on hover ("Zoom in", "Show your location").
- *Layers button:* removed for now; when it returns it's the Google 64 px thumbnail bottom-left showing a preview
  of the *other* map type.

### 5.5 Pins, labels and hover card `[MapView.tsx, mapStyle.ts]`
- Pins per §3.1.
- **Hover card** (desktop, replaces the text tooltip): 280 px card, elevation 2, appears 300 ms after hovering a
  pin: 280 × 140 photo (if any), name `title-medium`, type · category, "Click for details". Disappears on leave.
- Click pin → place panel (already). Cursor pointer.

### 5.6 Side panel `[Panel.tsx]`
- Docked to the rail, full height, `--surface`, elevation 2, own scroll.
- **Sticky header zone:** the search box stays pinned at the top (16 px inset); once the hero scrolls away a white
  bar fades in behind it.
- **Collapse tab:** 24 × 48 px on the right edge, vertically centred, ‹ / › (exists — restyle).
- Transitions between panel pages: content cross-fades 150 ms; scroll resets to top.

### 5.7 Bottom sheet `[BottomSheet.tsx]`
- Radius 16 top corners, drag handle 32 × 4 px, elevation 3.
- Snaps per §4.3; velocity-aware (a flick moves one snap point).
- At full: header with ← back and the place name; content scrolls; dragging down from scroll-top moves the sheet.
- Map controls and chips fade out as the sheet rises past half.

### 5.8 Place panel `[PlacePanel.tsx]` — the centrepiece
Order (top → bottom), matching Google:

1. **Photo carousel (hero)** — *new*.
   - 408 × 240 px (16:9-ish), full-bleed. Slides: stored photo, then Wikipedia thumbnail, then nearby Commons photos
     (up to 10).
   - **Round 32 px ‹ › buttons** (white, elevation 1) appear on hover/focus at the left/right edges; hidden on the
     first/last slide. Swipe on touch, ← → keys when focused.
   - **Dots / counter** bottom-centre ("3 / 10") in a dark translucent pill.
   - **"See photos"** pill bottom-left (photo icon + "See photos") → opens the photo viewer (§5.9).
   - Lazy: only the current and next slide load; widths per `srcFor()` (already sized).
   - No photo at all: a 120 px category-coloured band with the big glyph instead of an empty box.
2. **Title block:** name `title-large`; local-script name if different; `Type · Category` line; region line;
   (Phase 3: ★ rating and count here).
3. **Tabs:** Overview · Photos · About — under the title block, 48 px tall, `label-large`, 3 px `--primary`
   underline on the active tab, full-width divider under the tab row. Sticky under the search box when scrolled.
4. **Action row:** Directions (filled `--primary`) · Save (tonal, filled icon when saved) · Nearby · Share — round
   40 px buttons, 12 px labels, evenly spread, scroll on narrow phones.
5. **Overview sections**, each separated by a 1 px divider with 16 px padding:
   - One-line description from Wikipedia with "›" that switches to About.
   - **Quick facts:** Wikipedia summary, 3 lines clamped, "More" link expands in place.
   - **Info rows** (Google's list of icon + text rows, each a button with a hover tint):
     `location_on` region · `my_location` coordinates (click copies, toast "Coordinates copied") ·
     `public` source links (OpenStreetMap / Wikidata / Wikipedia) · `edit` "Suggest an edit" (OSM editor).
   - **Safety notice:** `warning` icon row in `--on-surface-variant`, not a yellow stripe.
   - **Photos strip:** 3 tiles 120 × 120 + round › overlay button, "See all" → Photos tab.
   - **Nearby abandoned places:** horizontal cards 160 × 200 (photo 160 × 110, name, distance · category) with
     round ‹ › overlay buttons on desktop; "View all" → `/nearby`.
6. **Photos tab:** 2-column grid (radius 8, 4 px gap) like the viewer's grid; click any → viewer at that photo.
7. **About tab:** grouped key/value rows (Type, Category, Location, Coordinates, Sources, Data updated) with
   section headings in `title-medium`.

### 5.9 Photo viewer — *new* `[components/place/PhotoViewer.tsx]`
- Full-screen overlay (z 50) on black. Desktop: the side panel shows the 2-column thumbnail grid of the same photos
  (current one outlined in `--primary`), search box still on top. Phone: thumbnails become a strip at the bottom.
- Photo fit to screen (`object-fit: contain`), 960–1280 px source.
- **Author card** top-left: place name, photographer, licence, "View on Wikimedia Commons" link (⋮ menu with
  "Open original", "Copy link").
- **‹ › round 40 px buttons** at the bottom centre (Google places them there); also ← → keys, swipe, and
  click-left/right-third of the photo.
- **Share** pill and **✕** top-right; Esc closes and returns focus to the element that opened it.
- URL: `/place/[slug]/photos?i=3` so a photo can be shared and the back button closes the viewer.
- Preload the next and previous photos.
- A11y: `role="dialog" aria-modal="true" aria-label="Photos of Kolmanskop"`, live region "Photo 3 of 10, by …".

### 5.10 Result lists `[PlaceList.tsx]` (home, area, nearby, saved)
- Header: "Results" `title-medium` + count `body-small` + **Share** link (right).
- Row (min 96 px): name `title-medium`; line 2 type · category (category glyph 18 px in colour); line 3 region or
  distance; optional line 4 a one-line snippet from Wikipedia (italic quote style like Google's review snippets);
  **80 px square thumbnail, radius 8, on the right**. Divider between rows inset 24 px.
- Hover: row tint + the matching pin grows on the map (already wired via `setHover`).
- Footer pinned to the panel bottom: **"Update results when map moves"** checkbox (home and area views), replacing
  today's implicit behaviour. When off, a **"Search this area"** pill appears top-centre on the map after panning
  (Google behaviour).
- "Show more" becomes infinite scroll with a sentinel + a "Loading more…" row; keyboard focus moves sensibly.
- Skeleton rows (§5.17) while loading.

### 5.11 Area view `[AreaPanel.tsx]`
- Header like a place: a hero (best photo inside the area, or a static mini-map image), area name, kind · country,
  "N abandoned places" with the chips acting as filters, then the result list.
- Border on the map in Google's dotted boundary style.

### 5.12 Directions `[DirectionsPanel.tsx, WaypointField.tsx]`
- Top: travel-mode tabs as icon-only toggle buttons with the **time under each** (Drive 24 min · Walk 3 h · Cycle 58
  min), fetched in parallel.
- From/To: Google layout — circle (from) and red pin (to) icons joined by dotted line, inputs 40 px, swap button
  on the right, "+ Add destination" (later).
- Route options as cards: big duration (`title-medium` in `--success` when fastest), distance, "via …", a
  "Details" button that expands the step list.
- Steps: Material direction icons per maneuver (`turn_left`, `turn_right`, `straight`, `roundabout_right`,
  `merge`, `ramp_right`, `flag`), distance right-aligned.
- Map: selected route `--route` 6 px with white 2 px casing, alternatives `--route-alt`; **time callouts** at each
  route's midpoint (white rounded label, elevation 1, "24 min / 17 km"; selected one in `--primary`), click a callout
  to select that route. Start = white circle with dark ring; end = red teardrop pin.
- "Send to phone" equivalent: QR code in the share dialog (already).

### 5.13 Context menu `[ContextMenu.tsx]`
- 280 px, radius 4 (Google's is nearly square), elevation 2, `body-medium` rows 32 px tall, no icons except the
  coordinates row which is plain text in `--on-surface-variant`. Order: coordinates · Directions from here ·
  Directions to here · What's here? · Abandoned places near here · Measure distance · (divider) · Add a missing place.
- Phone: long-press drops a red pin and opens a sheet at peek with the "What's here?" card (Google's dropped-pin
  behaviour) instead of a floating menu.

### 5.14 What's here / dropped pin `[HerePanel.tsx]`
- Desktop: small card at the bottom-centre of the map (Google's 360 × 88 "dropped pin" card: address, coordinates,
  ✕), click expands into the side panel. Phone: sheet at peek.
- Panel version: "Dropped pin" title, address, action row (Directions · Save · Nearby · Share), info rows.

### 5.15 Measure distance `[MeasureBar.tsx]`
- Google style: white card bottom-centre "Measure distance · Total distance: 2.2 km (1.37 mi)", points are white
  circles with a dark ring, line solid black 2 px; drag a point to move it; click a point to remove it.

### 5.16 Menus, dialogs, toasts
- **Drawer menu** (☰, phones/tablets + desktop): 320 px, `--surface`, Left Behind wordmark in `title-large` Roboto
  (no stencil), items with icons: Saved · Recents · Theme (Auto/Light/Dark segmented) · Add a missing place ·
  About & data credits.
- **Share dialog** `[ShareDialog.tsx]`: Google's layout — tabs "Send a link" / "Embed a map" (later), preview row
  (thumbnail + name + address), link field + **Copy link** text button, social row later, QR below.
- **Toasts (snackbars):** bottom-left on desktop (left of the map, above controls), bottom-centre above the sheet on
  phones; `--inverse-surface` dark pill, white text, optional action ("Undo" after removing a saved place), 4 s.

### 5.17 Loading, empty and error states
- **Skeletons** with a 1.2 s shimmer (off under reduced motion): hero block, 2 title lines, 4 round action
  placeholders, 3 list rows.
- **Empty:** icon 48 px, one-line title, one-line hint, one action ("No abandoned places recorded here" · "Add one on
  OpenStreetMap").
- **Errors:** inline card with `error` icon, what failed, a **Try again** button (all network lookups).

---

## 6. Screen-by-screen: what we have → what it becomes

| Route / feature | Today | Target |
|---|---|---|
| Shell | Floating search + chips + side panel/sheet + controls | + nav rail, docked panel, sticky search, scale bar, compass, toasts |
| `/` home | "Places in view" list | Google home: panel closed by default, rail visible; opening "Places in view" shows result list with "Update results when map moves" |
| Search | Areas + places dropdown | Google suggestion styling, bold matches, recents, `/` shortcut |
| `/area/[osm]` | Border + list | Area hero/header, filter chips, result rows with snippets, "Search this area" |
| `/place/[slug]` | Hero image, title, actions, tabs, nearby | Photo carousel with ‹ › + See photos, tabs above actions, info rows, photo strip, nearby cards with arrows |
| `/place/[slug]/photos` | — | **New** photo viewer with grid + ‹ › |
| Photos tab | 2-col grid | Same grid, opens viewer |
| `/directions` | Modes, fields, routes, steps | Mode tabs with times, Google field layout, route cards, maneuver icons, time callouts on map |
| `/here` | Panel | Dropped-pin card on the map + panel |
| `/nearby` | Radius chips + list | Filter chips (distance ▾), Google result rows, distance on each row |
| `/saved` | List | Google "Saved" layout: lists (Saved, Want to visit later), rows with thumbnails, ⋮ per row |
| Context menu | Icon menu | Google's compact text menu; phone long-press → dropped pin |
| Measure | Bar with undo/close | Google's card, draggable points |
| Share | Dialog with QR | Google layout with preview row |
| Pins | Category dots | Category badges with glyphs; red teardrop for selected |
| Basemap | Faded atlas | Google-like colours (§3) |
| Map type / layers | Removed | Comes back later as Google's thumbnail control |
| Theme | Auto/light/dark in menu | Same, plus a rail toggle |

---

## 7. Interaction details and shortcuts

- `/` focus search · `Esc` close the topmost thing (menu → viewer → panel) · `←/→` photos in viewer and carousel ·
  `+/−` zoom · arrow keys pan · `Shift+F10` / Menu key opens the context menu (exists).
- Clicking the map background on desktop with a place open: keeps the place (Google does), Esc closes it.
- Opening a place from a list keeps the list one Back away (history entries), like Google.
- Recents: every opened place goes to `lb-recents` (max 20) → rail + search dropdown.
- Hover on a list row highlights its pin; hover on a pin highlights its row if visible (two-way).

---

## 8. Accessibility (must pass before each phase is "done")

- Every interactive element reachable and operable by keyboard; visible focus ring (2 px `--primary`, 2 px offset).
- Contrast: text 4.5:1, large text and icons 3:1 — check every token pair in both themes.
- Carousel and viewer: buttons have names ("Next photo", "Previous photo"), current position announced, no
  auto-advance.
- The map is not the only way to reach anything: lists mirror pins (exists).
- axe: no serious/critical issues on home, area, place, viewer, directions (extend `e2e/`).
- Reduced motion respected everywhere (§2.5).
- Touch targets 48 px on phones.

---

## 9. Implementation phases

Each phase ends with: `npm run check` clean, all Playwright tests passing (desktop + phone), axe clean, and a
side-by-side screenshot review against §1.

### UI-1 · Foundations
- [x] Tokens (§2) in `globals.css` + Tailwind mapping; stencil/faded fonts and palette removed (old class names kept as aliases until UI-6)
- [x] Roboto, Roboto Flex via `next/font`; Material Symbols Rounded subset to our 72 icons (47 KB) via `lib/icons.ts`; typed `<Icon name="…" />`
- [x] Google-like basemap light + dark (§3): casings, yellow motorways, road/water/park labels (road shields not done)
- [x] Category glyph badges drawn at runtime (`lib/pins.ts`) + red teardrop selected pin + hover pin (§3.1)
- [x] Screenshot baselines (`e2e/visual.spec.ts`, map and photos masked) for home, place, directions

### UI-2 · Shell
- [x] Nav rail (desktop) with Saved, Recents, recent places, theme toggle; recents store (`lib/recents.ts`), `/recents` page
- [x] Docked side panel + sticky search box (surface bar fades in on scroll) + collapse tab restyle
- [x] Search suggestions restyle, bold matches, recents, `/` shortcut, place/area name shown in the box
- [x] Filter-chip model for categories (all off = everything), Clear chip, overflow arrows + fade edges
- [x] Map controls restyle, compass (shows when rotated/tilted), scale bar
- [x] Toast/snackbar component (`Toast.tsx`, with Undo actions); ad-hoc toasts replaced
- [x] Phone: search pill, chips, controls fade with sheet, velocity-aware sheet, full-height header with back; system Back drops a full sheet to half

### UI-3 · Place page
- [x] Photo carousel hero with ‹ › buttons, counter, swipe, keys, "See photos" (`PhotoCarousel.tsx`)
- [x] Title block, tabs above action row, sticky tabs
- [x] Action row restyle (filled Directions, tonal others)
- [x] Info rows (region, coordinates copy, sources, suggest an edit), safety row
- [x] Photos strip in Overview; nearby cards carousel with ‹ › (arrows only when there's more to scroll)
- [x] **Photo viewer** (`/place/[slug]/photos?i=`) with grid, author card, ‹ ›, share, Esc/back handling, phone thumbnail strip
- [x] Skeletons for every async part of the place page (photos, region, quick facts, nearby)
- [x] Pin hover card on the map (`HoverCard.tsx`)

### UI-4 · Lists and areas
- [x] Result row component (`ResultRow.tsx`: thumbnail right, glyph meta, optional distance line) used by home, area, nearby, saved, recents — Wikipedia snippets per row skipped (one request per row)
- [x] "Update results when map moves" + "Search this area" pill
- [x] Infinite scroll replaces "Show more"
- [x] Area header (best photo in the area), category chips filter it; nearby uses distance chips
- [x] Saved page in Google's layout with lists (Saved / Want to visit, ⋮ move/remove with Undo; local for now)

### UI-5 · Directions and map tools
- [x] Mode tabs with per-mode times (all three modes fetched in parallel)
- [x] Google from/to layout, route cards (fastest in green, Details expands steps), maneuver icons ("+ Add destination" not done)
- [x] Route time callouts on the map, click to select
- [x] Compact context menu; phone long-press → dropped pin (sheet at peek)
- [x] Dropped-pin card for What's here (bottom-centre card, click opens the panel)
- [x] Measure card (km + miles) with draggable/removable points; double-click zoom off while measuring
- [x] Share dialog in Google's layout with a preview row

### UI-6 · Polish and QA
- [x] Motion pass (§2.5) and reduced-motion check (one `prefers-reduced-motion` rule turns off transitions/animations; flyTo skips animation)
- [x] Contrast audit of all token pairs, both themes (`src/lib/contrast.test.ts`, runs with `npm run check`)
- [x] Keyboard shortcut pass (§7), focus order review (skip link → search; `/`, Esc; `e2e/keyboard.spec.ts`)
- [ ] Phone pass on a real device (Android Chrome, iOS Safari): sheet, back button, safe areas — done in emulation
      (Pixel 7 project; system Back from a full sheet drops to half), real devices still to do
- [ ] Performance: no layout shift on place open (fixed hero height), images within budget, Lighthouse ≥ 90 on
      mobile for place pages — partly: accessibility 100, CLS ≤ 0.08, TBT ~250 ms. Done: panel and hero are in the
      server HTML (phones get sheet styles before JS), one shared panel element so hydration doesn't remount the
      page, map code and the 200 KB meta.json start after window load, next photo loads only on interaction.
      Lighthouse mobile performance stays 65–70: its simulated slow 4G spends 3–5 s on the ~150 KB hero next to
      ~350 KB of JS. Remaining lever: a smaller hero on phones (500 px instead of 960 px), at a visible quality cost.

---

## 10. Open questions

1. **Accent colour.** This plan uses a Material blue (`#0B57D0`) for primary actions, like Google. If you'd rather
   keep some Left Behind character, the alternative is a deep rust (`#B3261E`-family) for primary + red pins.
2. **Recents and saved lists** are device-only until accounts (ROADMAP Phase 3). Fine for now?
3. **Weather** in the title block (Google shows it for areas): needs a weather API (Open-Meteo is free, no key).
   Worth adding in UI-3?
4. **Layers control** comeback: only with sharp satellite imagery (MapTiler free key). Want me to plan for it?
