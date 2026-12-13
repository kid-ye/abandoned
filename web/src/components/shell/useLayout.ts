'use client';
import { useEffect, useState } from 'react';

// Breakpoints (THEME.md §4): phone < 768 ≤ tablet < 1024 ≤ desktop.
const MOBILE_QUERY = '(max-width: 767px)';
const DESKTOP_QUERY = '(min-width: 1024px)';
export const RAIL_WIDTH = 72;
export const PANEL_WIDTH = 408;
export const PANEL_WIDTH_TABLET = 360;

function useMedia(query: string): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = matchMedia(query);
    setOn(mq.matches);
    const update = () => setOn(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [query]);
  return on;
}

export const useIsMobile = () => useMedia(MOBILE_QUERY);
export const useIsDesktop = () => useMedia(DESKTOP_QUERY);

/** Where the panel ends on screen (rail + panel), for placing chips, toasts and camera padding. */
export function panelEdge(): number {
  if (typeof window === 'undefined') return 0;
  if (matchMedia(DESKTOP_QUERY).matches) return RAIL_WIDTH + PANEL_WIDTH;
  return PANEL_WIDTH_TABLET;
}

/**
 * Camera padding so a place or area lands in the visible part of the map: right of the side panel,
 * or above the half-open phone sheet. Passed to each flyTo/fitBounds (map-wide padding would cancel flights).
 */
export function viewPadding(extra = 0): { top: number; bottom: number; left: number; right: number } {
  if (typeof window === 'undefined') return { top: extra, bottom: extra, left: extra, right: extra };
  if (matchMedia(MOBILE_QUERY).matches)
    return { top: 120 + extra, bottom: Math.round(window.innerHeight * 0.5) + extra, left: extra, right: extra };
  return { top: 64 + extra, bottom: extra, left: panelEdge() + extra, right: extra };
}

export const reducedMotion = () =>
  typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
