'use client';
// Photo viewer (THEME.md §5.9). The panel shows the photo grid (current one outlined); the rest of the screen shows
// the photo on black with an author card, ‹ › at the bottom, Share and ✕ top right. URL: /place/[slug]/photos?i=3.

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { placeHref } from '@/lib/ids';
import { displayName, srcFor, type Place } from '@/lib/places';
import { useApp } from '@/components/shell/AppState';
import Icon from '@/components/ui/Icon';
import ShareDialog from '@/components/ui/ShareDialog';
import { useToast } from '@/components/ui/Toast';
import { panelEdge, useIsMobile } from '@/components/shell/useLayout';
import { usePlaceLive } from '@/components/place/usePlaceLive';

export default function PhotoViewer({ place }: { place: Place }) {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const mobile = useIsMobile();
  const { setSelected, setPanelTitle } = useApp();
  const { slides, loadingPhotos } = usePlaceLive(place);
  const name = displayName(place);
  const base = placeHref(place.id, place.name, place.type);
  const n = slides.length;
  const i = Math.max(0, Math.min(n - 1, Number(params.get('i')) || 0));
  const s = slides[i];
  const [failed, setFailed] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const swipe = useRef<number | null>(null);
  const thumbs = useRef<HTMLUListElement>(null);

  const go = (to: number) => { if (to >= 0 && to < n && to !== i) router.replace(`${base}/photos?i=${to}`, { scroll: false }); };
  const close = () => router.push(`${base}?tab=photos`);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    setSelected({ lon: place.lon, lat: place.lat, f: place.family });
    setPanelTitle(`Photos of ${name}`);
  }, [place.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mounted) closeBtn.current?.focus({ preventScroll: true }); }, [mounted]);

  // Keyboard: ←/→ between photos, Esc back to the place.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // runs every render on purpose: the handler needs the current photo index

  // Preload the neighbours so ‹ › feel instant; keep the current thumbnail in view.
  useEffect(() => {
    for (const j of [i - 1, i + 1]) if (slides[j]) new Image().src = slides[j].at(1280);
    thumbs.current?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
    document.querySelector(`#panel-content [data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [i, slides]);

  const grid = (
    <div>
      <div className="flex items-center gap-2 px-3 pt-1 pb-3">
        <Link href={base} aria-label={`Back to ${name}`} className="grid size-10 place-items-center rounded-full text-fg hover:bg-surface-dim"><Icon name="arrow_back" /></Link>
        <div className="min-w-0">
          <h1 className="truncate t-title-md">{name}</h1>
          <p className="text-fg2 t-body-sm">{loadingPhotos && !n ? 'Loading photos…' : `${n} photo${n === 1 ? '' : 's'}`}</p>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-1 px-1" aria-label="All photos">
        {slides.map((sl, j) => (
          <li key={sl.key} data-i={j}>
            <button type="button" onClick={() => go(j)} aria-label={`Photo ${j + 1}: ${sl.alt}`} aria-current={j === i}
              className={`block w-full overflow-hidden rounded-sm ${j === i ? 'outline-3 -outline-offset-3 outline-primary' : ''}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img {...srcFor(sl.at, 200)} alt="" loading="lazy" decoding="async" className="aspect-square w-full bg-surface-dim object-cover" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  const left = mobile ? 0 : panelEdge();
  const overlay = mounted && createPortal(
    <div role="dialog" aria-modal={mobile} aria-label={`Photos of ${name}`}
      className="anim-open fixed top-0 right-0 bottom-0 z-50 flex flex-col bg-black text-white" style={{ left }}
      onPointerDown={(e) => { swipe.current = e.clientX; }}
      onPointerUp={(e) => { if (swipe.current !== null && Math.abs(e.clientX - swipe.current) > 50) go(i + (e.clientX < swipe.current ? 1 : -1)); swipe.current = null; }}>
      <div className="relative min-h-0 flex-1">
        {s && failed === s.key ? (
          <div className="absolute inset-0 grid place-items-center">
            <button type="button" className="min-h-11 px-4 text-white" onClick={() => setFailed(null)}>Photo unavailable · Retry</button>
          </div>
        ) : s ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={s.key} onError={() => setFailed(s.key)} {...srcFor(s.at, 1280, '100vw')} alt={s.alt} draggable={false} decoding="async"
            className="absolute inset-0 size-full object-contain transition-opacity duration-150" />
        ) : (
          <p className="absolute inset-0 grid place-items-center text-white/70 t-body-lg">{loadingPhotos ? 'Loading photos…' : 'No photos of this place yet.'}</p>
        )}
        {/* click the left or right third to move, like a photo app */}
        {i > 0 && <button type="button" aria-label="Previous photo" onClick={() => go(i - 1)} className="absolute inset-y-0 left-0 w-1/3 cursor-w-resize" />}
        {i < n - 1 && <button type="button" aria-label="Next photo" onClick={() => go(i + 1)} className="absolute inset-y-0 right-0 w-1/3 cursor-e-resize" />}

        {s && (
          <div className="absolute top-4 left-4 max-w-[min(360px,calc(100%-140px))] rounded-lg bg-[#202124]/90 px-4 py-3 shadow-e2 backdrop-blur">
            <p className="truncate t-title-md">{name}</p>
            <p className="truncate text-white/80 t-body-md">{s.credit}</p>
            {s.caption && <p className="text-white/60 t-body-sm">{s.caption}</p>}
            <div className="mt-2 flex gap-4">
              {s.page && <a href={s.page} target="_blank" rel="noopener" className="flex items-center gap-1 text-[#A8C7FA] t-label-lg hover:underline">{/mapillary\.com/.test(s.page) ? 'Mapillary' : /wikipedia\.org/.test(s.page) ? 'Wikipedia' : 'Wikimedia Commons'} <Icon name="open_in_new" size={16} /></a>}
              <button type="button" onClick={() => navigator.clipboard.writeText(window.location.href).then(() => toast('Link to this photo copied'), () => {})}
                className="text-[#A8C7FA] t-label-lg hover:underline">Copy link</button>
            </div>
          </div>
        )}
        <div className="absolute top-4 right-4 flex gap-2">
          <button type="button" onClick={() => setSharing(true)} className="flex h-10 items-center gap-2 rounded-full bg-[#202124]/90 px-4 t-label-lg hover:bg-[#3C4043]">
            <Icon name="share" size={18} /> Share
          </button>
          <button ref={closeBtn} type="button" onClick={close} aria-label="Close photos" className="grid size-10 place-items-center rounded-full bg-[#202124]/90 hover:bg-[#3C4043]">
            <Icon name="close" />
          </button>
        </div>
        {n > 1 && (
          <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-3">
            <button type="button" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous photo"
              className="grid size-10 place-items-center rounded-full bg-white text-[#1F1F1F] shadow-e2 disabled:opacity-30"><Icon name="chevron_left" /></button>
            <span aria-live="polite" className="min-w-14 rounded-full bg-black/60 px-3 py-1 text-center t-label-md">{i + 1} / {n}</span>
            <button type="button" onClick={() => go(i + 1)} disabled={i === n - 1} aria-label="Next photo"
              className="grid size-10 place-items-center rounded-full bg-white text-[#1F1F1F] shadow-e2 disabled:opacity-30"><Icon name="chevron_right" /></button>
          </div>
        )}
      </div>
      {mobile && n > 1 && (
        <ul ref={thumbs} aria-label="All photos" className="flex shrink-0 gap-1 overflow-x-auto bg-black px-2 py-2 [scrollbar-width:none]">
          {slides.map((sl, j) => (
            <li key={sl.key} data-i={j} className="shrink-0">
              <button type="button" onClick={() => go(j)} aria-label={`Photo ${j + 1}`} aria-current={j === i}
                className={`block overflow-hidden rounded ${j === i ? 'outline-2 outline-white' : 'opacity-60'}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sl.at(120)} alt="" loading="lazy" className="size-14 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {sharing && <ShareDialog title={name} subtitle={s?.credit} image={s?.at(120)} url={window.location.href} onClose={() => setSharing(false)} />}
    </div>,
    document.body,
  );

  return <>{grid}{overlay}</>;
}
