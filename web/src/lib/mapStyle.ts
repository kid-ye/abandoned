// Google-like restyle of OpenMapTiles (OpenFreeMap) plus our place, route and tool layers (THEME.md §3).
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { FAMILY_COLORS, type Palette } from './theme';

const NAME: ExpressionSpecification = ['coalesce', ['get', 'name:en'], ['get', 'name']];
const FONT = ['Noto Sans Regular'];
const FONT_BOLD = ['Noto Sans Bold'];
const FONT_ITALIC = ['Noto Sans Italic'];
const z = (...stops: number[]) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops] as unknown as ExpressionSpecification;
const cls = (...c: string[]): ExpressionSpecification => ['match', ['get', 'class'], c, true, false];

export function baseStyle(p: Palette): StyleSpecification {
  const omt = (id: string, type: string, layer: string, extra: object) =>
    ({ id, type, source: 'omt', 'source-layer': layer, ...extra }) as LayerSpecification;
  const road = (id: string, classes: string[], minzoom: number, color: string, width: ExpressionSpecification) =>
    omt(id, 'line', 'transportation', {
      minzoom, filter: ['all', cls(...classes), ['!=', ['get', 'brunnel'], 'tunnel']],
      layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width },
    });
  const MINOR = ['minor', 'service'];
  const MAJOR = ['trunk', 'primary', 'secondary', 'tertiary'];
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      omt: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
        attribution:
          '<a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">© OpenMapTiles</a> Data <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>, <a href="https://www.wikidata.org">Wikidata</a>, <a href="https://www.geonames.org">GeoNames</a>',
      },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': p.land } },
      omt('urban', 'fill', 'landuse', { filter: cls('residential', 'commercial', 'industrial', 'retail'), paint: { 'fill-color': p.urban } }),
      omt('park-cover', 'fill', 'landcover', { filter: cls('wood', 'grass'), paint: { 'fill-color': p.park, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0.6, 10, 1] } }),
      omt('park', 'fill', 'park', { paint: { 'fill-color': p.park } }),
      omt('water', 'fill', 'water', { paint: { 'fill-color': p.water } }),
      omt('waterway', 'line', 'waterway', { minzoom: 8, paint: { 'line-color': p.water, 'line-width': z(8, 0.6, 14, 2.5, 18, 6) } }),
      omt('building', 'fill', 'building', { minzoom: 15, paint: { 'fill-color': p.building, 'fill-outline-color': p.buildingLine } }),
      // Casings first, then fills, so junctions merge cleanly.
      road('road-minor-case', MINOR, 13, p.minorCase, z(13, 2, 18, 15)),
      road('road-major-case', MAJOR, 9, p.majorCase, z(9, 1.5, 12, 4, 18, 24)),
      road('road-motorway-case', ['motorway'], 6, p.motorwayCase, z(6, 1.2, 12, 5, 18, 28)),
      road('road-minor', MINOR, 12, p.minor, z(12, 0.5, 13, 1, 18, 12)),
      road('road-major', MAJOR, 6, p.major, z(6, 0.5, 12, 2.5, 18, 20)),
      road('road-motorway', ['motorway'], 5, p.motorway, z(5, 0.6, 12, 3.5, 18, 24)),
      omt('rail', 'line', 'transportation', {
        minzoom: 10, filter: cls('rail'), paint: { 'line-color': p.rail, 'line-width': 1.2, 'line-dasharray': [4, 3] },
      }),
      omt('border-state', 'line', 'boundary', {
        minzoom: 4, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': p.borderState, 'line-width': 0.8, 'line-dasharray': [3, 2] },
      }),
      omt('border', 'line', 'boundary', {
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': p.border, 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.8, 8, 1.4] },
      }),
      omt('road-label', 'symbol', 'transportation_name', {
        minzoom: 13, filter: cls(...MINOR, ...MAJOR, 'motorway'),
        layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FONT, 'text-size': 11, 'symbol-spacing': 300 },
        paint: { 'text-color': p.label, 'text-halo-color': p.halo, 'text-halo-width': 1.5 },
      }),
      omt('water-label', 'symbol', 'water_name', {
        layout: { 'text-field': NAME, 'text-font': FONT_ITALIC, 'text-size': 12, 'text-max-width': 6 },
        paint: { 'text-color': p.waterLabel, 'text-halo-color': p.water, 'text-halo-width': 1 },
      }),
      omt('park-label', 'symbol', 'park', {
        minzoom: 12, layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': 11, 'text-max-width': 8 },
        paint: { 'text-color': p.parkLabel, 'text-halo-color': p.halo, 'text-halo-width': 1.2 },
      }),
      omt('place-minor', 'symbol', 'place', {
        minzoom: 11, filter: cls('village', 'hamlet', 'suburb', 'neighbourhood'),
        layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': 12 },
        paint: { 'text-color': p.label, 'text-halo-color': p.halo, 'text-halo-width': 1.5 },
      }),
      omt('place-city', 'symbol', 'place', {
        minzoom: 4, filter: cls('city', 'town'),
        layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 10, 16] },
        paint: { 'text-color': p.city, 'text-halo-color': p.halo, 'text-halo-width': 1.8 },
      }),
      omt('place-country', 'symbol', 'place', {
        maxzoom: 7, filter: cls('country'),
        layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 2, 11, 6, 15], 'text-max-width': 8 },
        paint: { 'text-color': p.city, 'text-halo-color': p.halo, 'text-halo-width': 1.8 },
      }),
    ],
  };
}

/** Category filter: empty = every category (Google-style filter chips). */
const familyFilter = (active: number[]): ExpressionSpecification =>
  active.length ? ['in', ['get', 'f'], ['literal', active]] : ['literal', true];

const RANK = ['get', 'r'] as unknown as number;
const byFamily = (colors: string[]) =>
  ['match', ['get', 'f'], ...colors.flatMap((c, i) => [i, c]), '#5F6368'] as unknown as ExpressionSpecification;

/** Zoomed out: small coloured dots. From z10: Google-style badges with a glyph and a name label. */
const PIN_ZOOM = 10;
const MINOR_ZOOM = 14;
export function placeLayers(p: Palette, active: number[]): LayerSpecification[] {
  const fam = familyFilter(active);
  // Unnamed ruins/buildings (m=1) only in the z12 tiles: their own small-dot layer from street zoom.
  const filter = ['all', fam, ['!=', ['coalesce', ['get', 'm'], 0], 1]] as ExpressionSpecification;
  return [
    {
      id: 'places-minor', type: 'circle', source: 'places', 'source-layer': 'places', minzoom: MINOR_ZOOM,
      filter: ['all', fam, ['==', ['get', 'm'], 1]] as ExpressionSpecification,
      paint: {
        'circle-color': byFamily(FAMILY_COLORS), 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 3, 18, 6] as ExpressionSpecification,
        'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 1, 'circle-opacity': 0.85,
      },
    },
    {
      id: 'places-dot', type: 'circle', source: 'places', 'source-layer': 'places', filter, maxzoom: PIN_ZOOM,
      layout: { 'circle-sort-key': RANK },
      paint: {
        'circle-color': byFamily(FAMILY_COLORS),
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, ['+', 2, ['*', RANK, 0.5]], 9, ['+', 3, ['*', RANK, 0.6]]] as ExpressionSpecification,
        'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 1.2,
      },
    },
    {
      id: 'places-pin', type: 'symbol', source: 'places', 'source-layer': 'places', filter, minzoom: PIN_ZOOM,
      layout: {
        'icon-image': ['concat', 'pin-', ['to-string', ['get', 'f']]],
        'icon-size': ['interpolate', ['linear'], ['zoom'], PIN_ZOOM, 0.8, 14, 1],
        'icon-allow-overlap': false, 'icon-padding': 1,
        'symbol-sort-key': ['-', 3, RANK],
        'text-field': ['get', 'n'], 'text-font': FONT, 'text-size': 12, 'text-max-width': 9,
        'text-variable-anchor': ['left', 'right'], 'text-radial-offset': 1.1, 'text-justify': 'auto', 'text-optional': true,
      },
      paint: { 'text-color': byFamily(p.familyLabels), 'text-halo-color': p.halo, 'text-halo-width': 1.6 },
    },
  ];
}

/** Routes sit under the place pins (added with beforeId) so pins stay clickable along the way. */
export function routeLayers(p: Palette): LayerSpecification[] {
  const width = (w: number) => ['interpolate', ['linear'], ['zoom'], 5, w * 0.6, 14, w] as unknown as ExpressionSpecification;
  return [
    { id: 'route-alt-case', type: 'line', source: 'route', filter: ['==', ['get', 'sel'], 0],
      layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.dark ? '#3C4043' : '#7FA6E8', 'line-width': width(9) } },
    { id: 'route-alt', type: 'line', source: 'route', filter: ['==', ['get', 'sel'], 0],
      layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.routeAlt, 'line-width': width(6) } },
    { id: 'route-casing', type: 'line', source: 'route', filter: ['==', ['get', 'sel'], 1],
      layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.dark ? '#1A3A6B' : '#185ABC', 'line-width': width(10) } },
    { id: 'route-line', type: 'line', source: 'route', filter: ['==', ['get', 'sel'], 1],
      layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.route, 'line-width': width(7) } },
  ];
}

export function overlayLayers(p: Palette): LayerSpecification[] {
  return [
    { id: 'area-line', type: 'line', source: 'area',
      paint: { 'line-color': p.danger, 'line-width': 2, 'line-dasharray': [1, 2] }, layout: { 'line-cap': 'round' } },
    { id: 'measure-line', type: 'line', source: 'measure', filter: ['==', ['geometry-type'], 'LineString'],
      paint: { 'line-color': p.dark ? '#FFFFFF' : '#000000', 'line-width': 2 } },
    { id: 'measure-points', type: 'circle', source: 'measure', filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': 5, 'circle-color': '#FFFFFF', 'circle-stroke-color': '#000000', 'circle-stroke-width': 2 } },
    // Start of a route: white circle with a dark ring. End: red teardrop pin.
    { id: 'route-start', type: 'circle', source: 'route-ends', filter: ['==', ['get', 'label'], 'A'],
      paint: { 'circle-radius': 7, 'circle-color': '#FFFFFF', 'circle-stroke-color': '#1F1F1F', 'circle-stroke-width': 3 } },
    { id: 'route-end', type: 'symbol', source: 'route-ends', filter: ['==', ['get', 'label'], 'B'],
      layout: { 'icon-image': 'pin-selected', 'icon-anchor': 'bottom', 'icon-allow-overlap': true } },
    // Hovered place (from a list row): its badge drawn bigger on top.
    { id: 'hover-pin', type: 'symbol', source: 'hover',
      layout: { 'icon-image': ['concat', 'pin-', ['to-string', ['coalesce', ['get', 'f'], 6]]], 'icon-size': 1.25, 'icon-allow-overlap': true, 'icon-ignore-placement': true } },
    { id: 'selected-pin', type: 'symbol', source: 'selected',
      layout: { 'icon-image': 'pin-selected', 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true } },
  ];
}

export { FONT_BOLD };
