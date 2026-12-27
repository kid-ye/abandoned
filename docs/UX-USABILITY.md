# Left Behind usability plan

Branch `ux/maps-usability` · Baseline `82f3818` · Status: implemented and browser-tested, pending owner review

Keep the Google Maps-style interface described in docs/THEME.md. Preserve the full-screen map, search bar, category chips, desktop rail, bottom sheets, map colors, typography, markers and light/dark themes. Use existing components and spacing. Keep the map usable while panels are open.

Work through one group at a time. Check a box only after the behavior passes and the before/after screenshots have been reviewed. Leave unrelated work in the checkout untouched.

## Implementation review

The four groups are implemented. The checklist below retains the original acceptance criteria for the owner walkthrough. Automated checks do not cover every combination of device, data, gesture and network state.

- The production build, TypeScript and ESLint passed. Vitest passed 72 tests. Playwright passed 53 checks with nine device-specific skips and no failures, including visual checks against the three reviewed mobile place snapshots.
- Before the fix, Save was below the 360 × 740 viewport and the confirmation overlapped the sheet by 214 px. The coordinate link stayed at zoom 1.6 on both layouts. All three regressions now pass. Delayed map initialization also preserves the selected tab and keyboard focus.
- Additional Chrome checks covered denied location access, empty results, long press, blocked photos and successful retry. The automated suite used simulated external services. Live captures used public services without a Mapillary token.
- To keep lookups small, search requests up to five location labels. Lists enrich up to five unnamed entries among the first ten rows. Other unnamed entries use coordinates. Recents centers the latest entry from world zoom and keeps an existing closer view.
- Outstanding manual review includes physical iOS and Android, system safe areas, very long titles, and adjustment of sheet heights based on real-device feedback.

## 1. Fix overlapping controls and map position

- [ ] **Save and Undo.** On a 360 × 740 phone open Kolmanskop, tap About, return to Overview and save. The confirmation covers Photos. In web/src/components/ui/Toast.tsx replace the fixed 156 px offset with positioning that follows the sheet. Use the existing sheet state and geometry in shell/BottomSheet.tsx and shell/AppState.tsx. At peek and half height, keep the confirmation above the sheet. At full height, keep it on-screen clear of tabs and primary actions. Check Undo, repeated saves, resizing, safe areas and dismissal. Preserve the desktop position and live announcement.
- [ ] **Place actions.** At 360 × 740 the photo pushes Save and Directions out of view. Try reducing the preview height on short screens or adjusting the initial sheet height. Keep the title, location and main actions visible without scrolling while retaining a useful map area. Verify long titles, missing photos, drag gestures and Back from full to half.
- [ ] **Coordinate links.** Open `/here?at=52.51630,13.37770` in a fresh tab. The audit captured a world view with a Berlin address. HerePanel already requests zoom 14 or closer. Check map readiness and camera restoration before changing zoom logic. A direct link should settle on the correct neighborhood with the pin above the card. Preserve intentional camera links and closer zoom when dropping a pin. Test reload, in-app navigation and Back.
- [ ] **Action rows.** Check the dropped-pin card and Directions at phone sizes. Prevent partially clipped icons, labels and navigation links. When scrolling is necessary make it apparent and keep the last action reachable above the safe area.

## 2. Make existing controls easier to use

- [ ] **Touch targets.** The carousel arrow measured 32 × 32 CSS px and chips measured 32 px tall. Aim for 44 × 44 px touch areas where space allows. Keep the visible icon sizes, avoid overlapping neighboring targets and verify horizontal swipes do not trigger taps.
- [ ] **Category navigation.** Indicate overflow only when more chips exist. Keep selected filters and Clear easy to find. Check touch scrolling, keyboard focus, end-of-row behavior and the map result count.
- [ ] **Desktop list.** Make the collapsed panel arrow easier to discover with a Show places tooltip on hover and focus. Keep the current rail width and test keyboard activation, collapse and focus restoration.
- [ ] **Map markers.** Check dense Berlin results with mouse, keyboard and touch. Reuse existing hover previews where available. Make the active place clear without changing the marker palette or blocking map gestures.

## 3. Clarify search, photos and lists

- [ ] **Search.** Search for Berlin. Distinguish city and abandoned-place matches using available region and country data. Preserve keyboard selection and handle missing location data gracefully. Check the existing search changes before editing this area.
- [ ] **Photos.** Kolmanskop showed five preview images and eight in the viewer. Verify whether the difference comes from a preview limit or loading. Label a limited preview clearly or use the same total. Opening a thumbnail must show the expected image and position.
- [ ] **Nearby and area results.** Avoid repeating generic building types. Show available street or neighborhood for unnamed results. Preserve distance order and active filters. Check the 10 km Berlin view and the Berlin area list.
- [ ] **Saved and Recents.** Give the empty Saved state a direct way back to exploring. Verify save, move to Want to visit, Undo, reload and clear history. Check whether a direct Recents visit should frame the listed places without resetting an existing map view.

## 4. Polish and verify

- [ ] Check dark map label legibility, keyboard focus, sheet motion, interrupted transitions and reduced motion. Preserve the existing theme.
- [ ] Exercise slow or unavailable photos, empty search, failed directions, missing places and denied location access. Keep recovery actions visible and retain the current map position where possible.
- [ ] Check sharing, QR display, gallery navigation, nearby radius changes, right-click and long-press menus, distance measurement, travel modes and route details.

## Review after each group

1. From web/ run the local app with `npm run dev`. Capture the same data, zoom, viewport and theme before and after each fix. Use `/place/kolmanskop-q819123`, `/area/r62422` and `/#13/52.5163/13.3777`.
2. Cover 1440 × 900 and 1280 × 800 desktop, Pixel 7 emulation and 360 × 740 touch. Include light, dark and reduced motion. Check physical iOS and Android when available and record gaps.
3. Add focused Playwright regressions under web/e2e. For Save, assert the confirmation and tabs do not intersect and Undo actually reverses the save. For coordinate links, assert the settled zoom and visible pin.
4. Run `npm run check` and `npm run e2e` from web/. Review any visual differences before updating baselines. Repeat key flows against live services because fixtures simulate external APIs.
5. Share paired screenshots and record passes, skips and outstanding issues. Keep branding changes, new discovery feeds and historical content outside this scope.

The original audit ran 34 passing functional checks with eight device-specific skips. Visual baseline comparisons were excluded from that count. Mobile observations came from emulation.
