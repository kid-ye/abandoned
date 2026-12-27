'use client';
// Shared state for the map shell: filters, current area, selection, theme, panel visibility.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { getMeta } from '@/lib/data';
import type { BBox, Polys } from '@/lib/geo';
import type { Meta } from '@/lib/places';
import type { ThemeChoice } from '@/lib/theme';

export type Area = {
  osm: string;
  name: string;
  label: string;
  kind: string;
  where: string;
  bbox: BBox;
  polys?: Polys;
};

type Point = { lon: number; lat: number; /** category, for drawing its pin */ f?: number };

type State = {
  meta: Meta | null;
  active: number[];
  toggleFamily: (i: number) => void;
  resetFamilies: () => void;
  area: Area | null;
  setArea: (a: Area | null) => void;
  selected: Point | null;
  setSelected: (p: Point | null) => void;
  hover: Point | null;
  setHover: (p: Point | null) => void;
  counts: number[] | null;
  setCounts: (c: number[] | null) => void;
  theme: ThemeChoice;
  setTheme: (t: ThemeChoice) => void;
  dark: boolean;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  /** Bumped whenever the map stops moving, so lists recompute "in view". */
  viewVersion: number;
  bumpView: () => void;
  /** Routes drawn on the map by the directions panel; `selected` is the highlighted one. */
  route: RouteDraw | null;
  setRoute: (r: RouteDraw | null) => void;
  /** Points of the distance-measuring tool; null when the tool is off. */
  measure: [number, number][] | null;
  setMeasure: React.Dispatch<React.SetStateAction<[number, number][] | null>>;
  /** Name of what the panel shows (place or area), for the search box and the phone sheet header. */
  panelTitle: string;
  setPanelTitle: (t: string) => void;
  /** Phone bottom-sheet position, so map controls can get out of the way. */
  sheetSnap: SheetSnap;
  setSheetSnap: (s: SheetSnap) => void;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  /** "Update results when map moves" (home list). When off, moving the map offers "Search this area". */
  followMap: boolean;
  setFollowMap: (on: boolean) => void;
  searchHerePending: boolean;
  setSearchHerePending: (on: boolean) => void;
  /** Bumped by the "Search this area" pill. */
  searchHereVersion: number;
  searchHere: () => void;
};

export type SheetSnap = 'peek' | 'half' | 'full';

type RouteDraw = {
  routes: [number, number][][]; selected: number; from?: Point; to?: Point;
  /** Time/distance callout per route, drawn on the map; clicking one selects that route. */
  labels?: string[];
  onSelect?: (i: number) => void;
};

const Ctx = createContext<State | null>(null);

export function useApp(): State {
  const s = useContext(Ctx);
  if (!s) throw new Error('useApp outside <AppStateProvider>');
  return s;
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [active, setActive] = useState<number[]>([]);
  const [area, setArea] = useState<Area | null>(null);
  const [selected, setSelected] = useState<Point | null>(null);
  const [hover, setHover] = useState<Point | null>(null);
  const [counts, setCounts] = useState<number[] | null>(null);
  const [theme, setThemeState] = useState<ThemeChoice>('auto');
  const [systemDark, setSystemDark] = useState(false);
  // Start from the URL so the server already renders the panel open on a place (no wait for JS before it paints).
  const path = usePathname();
  const mapOnly = path === '/' || path === '/here';
  const [panelOpen, setPanelOpen] = useState(!mapOnly);
  const [viewVersion, setViewVersion] = useState(0);
  const [route, setRoute] = useState<RouteDraw | null>(null);
  const [measure, setMeasure] = useState<[number, number][] | null>(null);
  const [panelTitle, setPanelTitle] = useState('');
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>(path === '/' ? 'peek' : 'half');
  const [menuOpen, setMenuOpen] = useState(false);
  const [followMap, setFollowMap] = useState(true);
  const [searchHerePending, setSearchHerePending] = useState(false);
  const [searchHereVersion, setSearchHereVersion] = useState(0);

  useEffect(() => {
    // 200 KB of counts and names: fetch after the page (and its photo) has loaded, nothing on first paint needs it.
    const loadMeta = () => getMeta().then(setMeta).catch(() => setMeta(null));
    if (document.readyState === 'complete') loadMeta(); else window.addEventListener('load', loadMeta, { once: true });
    try {
      const t = localStorage.getItem('lb-theme');
      if (t === 'light' || t === 'dark') setThemeState(t);
    } catch {}
    const mq = matchMedia('(prefers-color-scheme: dark)');
    setSystemDark(mq.matches);
    const on = () => setSystemDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const setTheme = useCallback((t: ThemeChoice) => {
    setThemeState(t);
    try {
      if (t === 'auto') localStorage.removeItem('lb-theme');
      else localStorage.setItem('lb-theme', t);
    } catch {}
    if (t === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
  }, []);

  const value = useMemo<State>(
    () => ({
      meta, active,
      toggleFamily: (i) => setActive((a) => (a.includes(i) ? a.filter((x) => x !== i) : [...a, i].sort())),
      resetFamilies: () => setActive([]),
      area, setArea, selected, setSelected, hover, setHover, counts, setCounts,
      theme, setTheme, dark: theme === 'dark' || (theme === 'auto' && systemDark),
      panelOpen, setPanelOpen, viewVersion, bumpView: () => setViewVersion((v) => v + 1),
      route, setRoute, measure, setMeasure, panelTitle, setPanelTitle, sheetSnap, setSheetSnap, menuOpen, setMenuOpen,
      followMap, setFollowMap, searchHerePending, setSearchHerePending, searchHereVersion,
      searchHere: () => { setSearchHerePending(false); setSearchHereVersion((v) => v + 1); },
    }),
    [meta, active, area, selected, hover, counts, theme, setTheme, systemDark, panelOpen, viewVersion, route, measure, panelTitle, sheetSnap, menuOpen, followMap, searchHerePending, searchHereVersion],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
