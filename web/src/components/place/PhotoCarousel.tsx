'use client';
// Hero photo carousel (THEME.md §5.8 ①): ‹ › on hover/focus, swipe, ←/→ keys, "3 / 10" counter, "See photos".

import { useEffect, useRef, useState } from 'react';
import { srcFor } from '@/lib/places';
import Icon from '@/components/ui/Icon';
import type { Slide } from '@/components/place/usePlaceLive';

export default function PhotoCarousel({ slides, label, total, onOpen, height = 240 }: {
  slides: Slide[]; total: number; label: string; onOpen: (i: number) => void; height?: number;
}) {
  const [i, setI] = useState(0);
  const swipe = useRef<number | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [warm, setWarm] = useState(false); // fetch the next photo once the user shows interest, not on first load
  useEffect(() => { if (i >= slides.length) setI(0); }, [slides.length, i]);
  const n = slides.length;
  const go = (d: number) => setI((x) => Math.max(0, Math.min(n - 1, x + d)));
  const s = slides[i];
  const next = slides[i + 1];
  const img = (sl: Slide) => srcFor(sl.at, 408, '(max-width: 767px) 100vw, 408px');

  const arrow = (dir: -1 | 1) => (
    <button type="button" onClick={(e) => { e.stopPropagation(); go(dir); }}
      aria-label={dir < 0 ? 'Previous photo' : 'Next photo'}
      className={`absolute top-1/2 max-md:top-7 grid size-8 max-md:size-11 max-md:opacity-100 -translate-y-1/2 place-items-center rounded-full bg-white text-[#1F1F1F] opacity-0 shadow-e1 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 ${dir < 0 ? 'left-3' : 'right-3'}`}>
      <Icon name={dir < 0 ? 'chevron_left' : 'chevron_right'} size={20} />
    </button>
  );

  return (
    <section aria-roledescription="carousel" aria-label={`Photos of ${label}`} tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } }}
      onPointerEnter={() => setWarm(true)} onFocus={() => setWarm(true)}
      onPointerDown={(e) => { setWarm(true); swipe.current = e.clientX; }}
      onPointerUp={(e) => { if (swipe.current !== null && Math.abs(e.clientX - swipe.current) > 40) go(e.clientX < swipe.current ? 1 : -1); swipe.current = null; }}
      className="group relative max-md:max-h-[clamp(112px,17dvh,180px)] w-full touch-pan-y overflow-hidden bg-surface-dim outline-none select-none" style={{ height }}>
      {failed === s.key ? (
        <button type="button" className="size-full pb-4 text-primary t-label-lg" onClick={() => setFailed(null)}>Photo unavailable · Retry</button>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={s.key}
          ref={(el) => { if (el?.complete && !el.naturalWidth) setFailed(s.key); }}
          onError={() => setFailed(s.key)} {...img(s)} alt={s.alt} decoding="async" fetchPriority={i === 0 ? 'high' : undefined} draggable={false}
          onClick={() => onOpen(i)} className="size-full cursor-pointer object-cover" />
      )}
      {/* the next photo loads in the background so › feels instant */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {next && warm && <img {...img(next)} alt="" aria-hidden className="pointer-events-none absolute size-0 opacity-0" />}
      <div aria-live="polite" className="sr-only">Photo {i + 1} of {n}{s.caption ? `, ${s.caption}` : ''}</div>
      {i > 0 && arrow(-1)}
      {i < n - 1 && arrow(1)}
      <button type="button" onClick={() => onOpen(i)}
        className="absolute bottom-3 max-md:bottom-1 left-3 flex h-8 max-md:h-11 items-center gap-1.5 rounded-full bg-black/60 pr-3 pl-2.5 text-white t-label-lg backdrop-blur-sm hover:bg-black/75">
        <Icon name="photo_library" size={18} /> See photos{total > n && ` (${total})`}
      </button>
      {(n > 1 || s.caption) && (
        <span aria-hidden className="absolute right-3 bottom-3 max-md:max-w-[42%] truncate rounded-full bg-black/60 px-2.5 py-1 text-white t-label-md">
          {[s.caption, n > 1 && `${i + 1} / ${n}${total > n ? " here" : ""}`].filter(Boolean).join(' · ')}
        </span>
      )}
    </section>
  );
}
