'use client';
// Right-click menu (THEME.md §5.13), Google's compact text menu: coordinates (copy), directions from/to,
// What's here?, nearby, measure, add a missing place. Keyboard: Shift+F10 / Menu key opens it at the map centre.

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { directionsHref } from '@/lib/routing';
import { useApp } from '@/components/shell/AppState';
import { useToast } from '@/components/ui/Toast';

export type MenuAt = { x: number; y: number; lon: number; lat: number };

const coordText = (lat: number, lon: number) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

export default function ContextMenu({ at, onClose }: { at: MenuAt; onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const { setMeasure } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: at.x, top: at.y });
  const coords = coordText(at.lat, at.lon);
  const wp = { label: coords, lat: at.lat, lon: at.lon };
  const q = `${at.lat.toFixed(5)},${at.lon.toFixed(5)}`;

  // Keep the menu on screen, then focus its first item.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ left: Math.min(at.x, window.innerWidth - r.width - 8), top: Math.min(at.y, window.innerHeight - r.height - 8) });
    (el.querySelector('[role=menuitem]') as HTMLElement | null)?.focus();
  }, [at]);

  useEffect(() => {
    const away = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose();
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [onClose]);

  const go = (href: string) => { onClose(); router.push(href); };
  const items: ({ label: string; run: () => void; muted?: boolean } | 'divider')[] = [
    { label: coords, muted: true, run: () => { onClose(); navigator.clipboard?.writeText(coords).then(() => toast('Coordinates copied'), () => {}); } },
    { label: 'Directions from here', run: () => go(directionsHref(wp, null)) },
    { label: 'Directions to here', run: () => go(directionsHref(null, wp)) },
    { label: 'What’s here?', run: () => go(`/here?at=${q}`) },
    { label: 'Abandoned places near here', run: () => go(`/nearby?at=${q}`) },
    { label: 'Measure distance', run: () => {
      onClose();
      if (pathname === '/here') router.push('/'); // the dropped-pin card sits where the measure card goes
      setMeasure([[at.lon, at.lat]]);
    } },
    'divider',
    { label: 'Add a missing place', run: () => { onClose(); window.open(`https://www.openstreetmap.org/edit#map=18/${at.lat}/${at.lon}`, '_blank', 'noopener'); } },
  ];

  const onKey = (e: React.KeyboardEvent) => {
    const list = [...(ref.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); list[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); list.at(-1)?.focus(); }
  };

  return (
    <div ref={ref} role="menu" aria-label={`Menu for ${coords}`} onKeyDown={onKey} style={pos}
      className="fixed z-40 w-[280px] rounded bg-surface py-1.5 shadow-e2">
      {items.map((it, i) =>
        it === 'divider' ? <div key={i} role="separator" className="my-1.5 h-px bg-outline" /> : (
          <button key={i} type="button" role="menuitem" tabIndex={-1} onClick={it.run}
            aria-label={it.muted ? `Copy coordinates ${coords}` : undefined}
            className={`flex h-8 w-full items-center px-4 text-left t-body-md hover:bg-surface-dim focus:bg-surface-dim focus:outline-none ${it.muted ? 'text-fg2' : 'text-fg'}`}>
            {it.label}
          </button>
        ),
      )}
    </div>
  );
}
