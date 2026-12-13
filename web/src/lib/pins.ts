'use client';
// Pin images drawn at runtime: a round badge per category with its Material Symbols glyph, and the red teardrop
// for the selected place. Added on demand (styleimagemissing) and redrawn once the icon font has loaded.

import type { Map as MlMap } from 'maplibre-gl';
import { FAMILY_ICONS } from './icons';
import { FAMILY_COLORS } from './theme';

const SCALE = 2; // draw at 2x for sharp screens
const ICON_FONT = '"Material Symbols Rounded"';

function badge(color: string, glyph: string): ImageData {
  const size = 26 * SCALE;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = size / 2;
  g.beginPath(); g.arc(r, r, r - 1.5 * SCALE, 0, Math.PI * 2);
  g.fillStyle = color; g.fill();
  g.lineWidth = 2 * SCALE; g.strokeStyle = '#FFFFFF'; g.stroke();
  g.fillStyle = '#FFFFFF';
  g.font = `${15 * SCALE}px ${ICON_FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(glyph, r, r + 0.5 * SCALE);
  return g.getImageData(0, 0, size, size);
}

function teardrop(color: string): ImageData {
  const w = 28 * SCALE, h = 40 * SCALE;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const r = w / 2 - 2 * SCALE;
  g.beginPath();
  g.arc(w / 2, r + 2 * SCALE, r, Math.PI * 0.8, Math.PI * 2.2);
  g.quadraticCurveTo(w / 2 + r * 0.4, h * 0.72, w / 2, h - 2 * SCALE);
  g.quadraticCurveTo(w / 2 - r * 0.4, h * 0.72, w / 2 - r * Math.cos(Math.PI * 0.2), r + 2 * SCALE + r * Math.sin(Math.PI * 0.2));
  g.closePath();
  g.fillStyle = color; g.fill();
  g.lineWidth = 1.5 * SCALE; g.strokeStyle = '#A50E0E'; g.stroke();
  g.beginPath(); g.arc(w / 2, r + 2 * SCALE, r * 0.38, 0, Math.PI * 2);
  g.fillStyle = '#7A0A0A'; g.fill();
  return g.getImageData(0, 0, w, h);
}

function imageFor(id: string): ImageData | null {
  if (id === 'pin-selected') return teardrop('#EA4335');
  const m = /^pin-(\d)$/.exec(id);
  if (!m) return null;
  const i = +m[1];
  return badge(FAMILY_COLORS[i] ?? '#5F6368', FAMILY_ICONS[i] ?? 'domain');
}

let fontReady: Promise<unknown> | null = null;

/** Wire pin images into a map: create on demand, redraw when the icon font arrives. */
export function attachPins(map: MlMap) {
  map.on('styleimagemissing', (e: { id: string }) => {
    const img = imageFor(e.id);
    if (img && !map.hasImage(e.id)) map.addImage(e.id, img, { pixelRatio: SCALE });
  });
  fontReady ??= document.fonts.load(`24px ${ICON_FONT}`, FAMILY_ICONS.join(''));
  fontReady.then(() => {
    for (let i = 0; i < FAMILY_ICONS.length; i++) {
      const id = `pin-${i}`;
      if (map.hasImage(id)) map.updateImage(id, imageFor(id)!);
    }
  }).catch(() => {});
}
