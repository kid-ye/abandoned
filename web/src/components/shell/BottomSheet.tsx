'use client';
// Phone bottom sheet (THEME.md §5.7): peek / half / full. Follows the finger, a quick flick moves one step.
// Full covers the screen with a header (← back to half, title). Not a dialog: the map stays usable.
// A hook, not a wrapper: Panel keeps one <aside> for phone and desktop so the page inside never remounts.

import { useEffect, useRef, useState } from 'react';
import type { SheetSnap } from '@/components/shell/AppState';
import { halfSheetHeight } from './useLayout';
import Icon from '@/components/ui/Icon';

const PEEK_PX = 140;
const ORDER: SheetSnap[] = ['peek', 'half', 'full'];

function heightFor(snap: SheetSnap): number {
  const vh = window.innerHeight;
  return snap === 'peek' ? PEEK_PX : snap === 'half' ? halfSheetHeight(window.location.pathname, vh) : vh;
}

export function useSheet(on: boolean, snap: SheetSnap, onSnap: (s: SheetSnap) => void, title: string) {
  const [drag, setDrag] = useState<number | null>(null);
  const track = useRef<{ y: number; h: number; samples: [number, number][] } | null>(null);
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!on) return;
    const r = () => rerender((n) => n + 1);
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, [on]);

  // System Back from a full sheet drops it to half (Google). Going full adds a history entry that keeps
  // Next.js's own state; Back pops it. Leaving full by other means removes that entry again.
  useEffect(() => {
    if (!on) return;
    const marked = () => !!(window.history.state as { lbSheet?: boolean } | null)?.lbSheet;
    if (snap === 'full' && !marked()) window.history.pushState({ ...window.history.state, lbSheet: true }, '');
    if (snap !== 'full' && marked()) window.history.back();
  }, [on, snap]);
  useEffect(() => {
    if (!on) return;
    const onPop = () => {
      if (snap === 'full' && !(window.history.state as { lbSheet?: boolean } | null)?.lbSheet) onSnap('half');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [on, snap, onSnap]);

  if (!on) return null;
  const height = drag ?? heightFor(snap);
  const full = snap === 'full' && drag === null;

  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    track.current = { y: e.clientY, h: height, samples: [[e.timeStamp, e.clientY]] };
  };
  const onMove = (e: React.PointerEvent) => {
    const t = track.current;
    if (!t) return;
    t.samples.push([e.timeStamp, e.clientY]);
    if (t.samples.length > 5) t.samples.shift();
    setDrag(Math.max(PEEK_PX - 40, Math.min(t.h + (t.y - e.clientY), heightFor('full'))));
  };
  const onUp = (e: React.PointerEvent) => {
    const t = track.current;
    if (!t) return;
    track.current = null;
    const h = drag ?? height;
    setDrag(null);
    const moved = t.y - e.clientY;
    if (Math.abs(moved) < 6) return onSnap(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'half'); // tap steps up
    const [t0, y0] = t.samples[0];
    const v = (y0 - e.clientY) / Math.max(1, e.timeStamp - t0); // px/ms, positive = upwards
    const i = ORDER.indexOf(snap);
    if (Math.abs(v) > 0.5) return onSnap(ORDER[Math.max(0, Math.min(2, i + (v > 0 ? 1 : -1)))]); // flick: one step
    onSnap(ORDER.reduce((best, s) => (Math.abs(heightFor(s) - h) < Math.abs(heightFor(best) - h) ? s : best), 'peek'));
  };
  const handlers = { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp };

  const top = full ? (
    <div className="flex h-14 shrink-0 items-center gap-2 border-b border-outline px-2 pt-[env(safe-area-inset-top)]" {...handlers}>
      <button type="button" onClick={() => onSnap('half')} onPointerDown={(e) => e.stopPropagation()} aria-label="Back to map"
        className="grid size-12 place-items-center rounded-full text-fg hover:bg-surface-dim"><Icon name="arrow_back" /></button>
      <span className="min-w-0 flex-1 truncate t-title-md">{title}</span>
    </div>
  ) : (
    <div className="relative z-[1] flex h-10 shrink-0 touch-none items-center justify-center" {...handlers}>
      {/* Row is as tall as its 40 px button, so the content below never covers it */}
      <div aria-hidden className="h-1 w-8 rounded-full bg-outline" />
      <button type="button" onClick={() => onSnap(snap === 'peek' ? 'half' : 'full')} onPointerDown={(e) => e.stopPropagation()}
        aria-label="Expand panel" className="absolute top-0 right-2 grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim">
        <Icon name="expand_less" />
      </button>
    </div>
  );
  return {
    top,
    style: { height },
    className: `fixed inset-x-0 bottom-0 z-[22] flex flex-col bg-surface shadow-e3 ${full ? '' : 'rounded-t-2xl'} ${drag === null ? 'transition-[height,border-radius] duration-200 ease-emph' : ''}`,
    contentClass: 'min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-pb-6 pb-[env(safe-area-inset-bottom)] outline-none',
  };
}
