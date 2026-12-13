'use client';
// Pin hover card (THEME.md §5.5): after a short pause over a pin, a small card with photo, name and type.

import { useEffect, useState } from 'react';
import { getPlace } from '@/lib/data';
import { FAMILY_ICONS } from '@/lib/icons';
import { displayName, kindLine, type Place } from '@/lib/places';
import { FAMILY_COLORS } from '@/lib/theme';
import CommonsImg from '@/components/place/CommonsImg';
import Icon from '@/components/ui/Icon';

export type HoverAt = { x: number; y: number; id: string; name: string; f: number };
const W = 280;

export default function HoverCard({ at }: { at: HoverAt }) {
  const [place, setPlace] = useState<Place | null>(null);
  useEffect(() => {
    let alive = true;
    setPlace(null);
    getPlace(at.id).then((p) => alive && setPlace(p), () => {});
    return () => { alive = false; };
  }, [at.id]);

  // Prefer right of the pin; flip left/up near the edges.
  const left = at.x + 16 + W > window.innerWidth ? at.x - 16 - W : at.x + 16;
  const top = Math.max(8, Math.min(at.y - 40, window.innerHeight - (place?.image ? 240 : 110)));
  const f = place?.family ?? at.f;

  return (
    <div aria-hidden className="pointer-events-none absolute z-30 overflow-hidden rounded-lg bg-surface shadow-e2" style={{ left, top, width: W }}>
      {place?.image && <CommonsImg img={place.image} width={W} className="h-[140px] w-full bg-surface-dim object-cover" />}
      <div className="px-4 py-3">
        <p className="t-title-md">{place ? displayName(place) : at.name || 'Abandoned place'}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-fg2 t-body-md">
          <Icon name={FAMILY_ICONS[f]} size={16} style={{ color: FAMILY_COLORS[f] }} />
          {place ? kindLine(place.type, place.familyName) : ' '}
        </p>
        <p className="mt-1 text-fg2 t-body-sm">Click for details</p>
      </div>
    </div>
  );
}
