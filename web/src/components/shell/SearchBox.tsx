'use client';
// Search box (THEME.md §5.2): areas (Photon), abandoned places by name, and recents, as one combobox.
// The suggestions open as one card attached to the box; matched letters are bold; "/" focuses it from anywhere.

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useLocations } from '@/lib/useLocations';
import { areaHref, placeHref } from '@/lib/ids';
import { FAMILY_ICONS } from '@/lib/icons';
import { useRecents, type RecentPlace } from '@/lib/recents';
import { fold, searchAll, searchAreasOnSubmit, type AreaHit, type PlaceHit, type SearchResults } from '@/lib/search';
import { FAMILY_COLORS } from '@/lib/theme';
import { useApp } from '@/components/shell/AppState';
import Icon from '@/components/ui/Icon';
import { useIsDesktop } from '@/components/shell/useLayout';

type Option = { kind: 'area'; a: AreaHit } | { kind: 'place'; p: PlaceHit } | { kind: 'recent'; r: RecentPlace };

/** Bold the part of `text` that matches `term`, ignoring accents and case. */
function highlight(text: string, term: string): React.ReactNode {
  const t = fold(term.trim());
  if (!t) return text;
  let f = '';
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) for (const ch of fold(text[i])) { f += ch; map.push(i); }
  const at = f.indexOf(t);
  if (at < 0) return text;
  const s = map[at], e = map[at + t.length - 1] + 1;
  return <>{text.slice(0, s)}<b className="font-bold">{text.slice(s, e)}</b>{text.slice(e)}</>;
}

export default function SearchBox() {
  const { meta, setArea, panelTitle, setMenuOpen } = useApp();
  const desktop = useIsDesktop();
  const recents = useRecents();
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState('');
  const [opts, setOpts] = useState<Option[]>([]);
  const [open, setOpen] = useState(false);
  const locations = useLocations(open ? opts.flatMap((o) => o.kind === 'place' ? [o.p[1]] : []) : []);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [photon, setPhoton] = useState<SearchResults['photon']>('ok');
  const [looking, setLooking] = useState(false); // Nominatim lookup after Enter
  const optsFor = useRef(''); // the term the current suggestions belong to
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const input = useRef<HTMLInputElement>(null);

  // Show what's open (Google puts the place or area name in the box); clear it elsewhere.
  useEffect(() => {
    const named = pathname.startsWith('/place/') || pathname.startsWith('/area/');
    if (!named) setQ(''); // home, directions, saved, nearby…: don't keep the last place's name
    else if (panelTitle) setQ(panelTitle);
  }, [pathname, panelTitle]);

  // "/" focuses search from anywhere, unless you're typing somewhere else.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      e.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const showRecents = () => {
    const r = recents.slice(0, 5).map((x) => ({ kind: 'recent' as const, r: x }));
    setOpts(r); setActiveIdx(-1); setError(''); setOpen(r.length > 0);
  };

  function onChange(value: string) {
    setQ(value);
    clearTimeout(timer.current);
    const term = value.trim();
    if (term.length < 2) { showRecents(); return; }
    timer.current = setTimeout(() => {
      abort.current?.abort();
      abort.current = new AbortController();
      searchAll(term, abort.current.signal, ({ areas, places, failed, photon }) => {
        if (input.current?.value.trim() !== term) return; // a newer keystroke won
        setPhoton(photon);
        optsFor.current = term;
        setError(failed ? 'Search isn’t available right now. Check your connection and try again.' : '');
        setOpts([
          ...areas.map((a) => ({ kind: 'area' as const, a })),
          ...places.slice(0, 5).map((p) => ({ kind: 'place' as const, p })),
        ]);
        setActiveIdx(-1);
        setOpen(true);
      });
    }, 180);
  }

  function choose(o: Option | undefined) {
    if (!o) return;
    setError('');
    setOpts([]);
    optsFor.current = '';
    setOpen(false);
    input.current?.blur();
    if (o.kind === 'area') {
      setQ(o.a.label);
      setArea({ ...o.a });
      router.push(areaHref(o.a.osm));
    } else if (o.kind === 'place') {
      setQ(o.p[0]);
      router.push(placeHref(o.p[1], o.p[0], 'place'));
    } else {
      setQ(o.r.name);
      router.push(placeHref(o.r.id, o.r.name, o.r.type));
    }
  }

  /**
   * Enter or the search button: the highlighted suggestion, else the first one. When Photon hasn't given area
   * suggestions (it's down or slow), look the name up once on Nominatim first, so typing a city still gets you there.
   */
  async function submit() {
    const t = q.trim();
    if (t.length < 2) return;
    const fresh = optsFor.current === t; // suggestions may still be for the previous keystroke
    if (fresh && open && activeIdx >= 0 && opts[activeIdx]) return choose(opts[activeIdx]);
    const exact = fresh ? opts.find((o) => (o.kind === 'place' && fold(o.p[0]) === fold(t)) || (o.kind === 'area' && fold(o.a.name) === fold(t))) : undefined;
    if (exact) return choose(exact);
    if (fresh && photon === 'ok' && opts.length) return choose(opts[0]);
    setLooking(true); setOpen(true);
    const areas = await searchAreasOnSubmit(t).catch(() => []);
    setLooking(false);
    if (input.current?.value.trim() !== t) return; // typed on meanwhile
    if (areas[0]) return choose({ kind: 'area', a: areas[0] });
    const place = fresh ? opts.find((o) => o.kind === 'place') : undefined;
    if (place) return choose(place);
    setOpts([]); setError(`Nothing found for “${t}”. Check the spelling, or try a nearby town.`);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { if (open) setOpen(false); else input.current?.blur(); return; }
    if (e.key === 'Enter') { e.preventDefault(); submit(); return; }
    if (!open) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx((i) => Math.min(i + 1, opts.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, 0)); }
  }

  const optionId = (i: number) => `search-opt-${i}`;
  const term = q.trim();
  const groups: [string, Option[]][] = [
    ['Recent', opts.filter((o) => o.kind === 'recent')],
    ['Areas', opts.filter((o) => o.kind === 'area')],
    ['Abandoned places', opts.filter((o) => o.kind === 'place')],
  ];
  const lead = (o: Option) => {
    if (o.kind === 'area') return <span className="grid size-8 place-items-center rounded-full bg-surface-dim text-fg2"><Icon name="location_on" size={18} /></span>;
    if (o.kind === 'recent') return <span className="grid size-8 place-items-center rounded-full bg-surface-dim text-fg2"><Icon name="history" size={18} /></span>;
    return <span className="grid size-8 place-items-center rounded-full text-white" style={{ background: FAMILY_COLORS[o.p[2]] }}><Icon name={FAMILY_ICONS[o.p[2]]} size={18} /></span>;
  };
  const text = (o: Option): [React.ReactNode, string] =>
    o.kind === 'area' ? [highlight(o.a.name, term), [o.a.kind, o.a.where].filter(Boolean).join(', ')]
      : o.kind === 'place' ? [highlight(o.p[0], term), [meta?.families[o.p[2]], locations[o.p[1]] || `${o.p[4].toFixed(2)}, ${o.p[3].toFixed(2)}`].filter(Boolean).join(' · ')]
      : [o.r.name, meta?.families[o.r.family] ?? ''];

  return (
    <div role="search" className={`relative rounded-[24px] bg-surface ${open ? 'shadow-e2' : 'shadow-e1'}`}>
      <div className="flex h-12 items-center gap-1 pr-2 pl-2">
        {!desktop ? (
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Menu" aria-haspopup="dialog"
            className="grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="menu" /></button>
        ) : <span className="w-2" />}
        <label htmlFor="q" className="sr-only">Search for an area, or an abandoned place by name</label>
        <input
          id="q" ref={input} value={q} type="search" autoComplete="off" spellCheck={false}
          placeholder="Search Left Behind"
          role="combobox" aria-expanded={open} aria-controls="search-results" aria-autocomplete="list"
          aria-activedescendant={open && activeIdx >= 0 ? optionId(activeIdx) : undefined}
          aria-keyshortcuts="/"
          onChange={(e) => onChange(e.target.value)} onKeyDown={onKey}
          onFocus={() => (term.length >= 2 && opts.length && opts[0].kind !== 'recent' ? setOpen(true) : !term && showRecents())}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          className="h-full min-w-0 flex-1 bg-transparent px-2 text-fg outline-none t-body-lg placeholder:text-fg2 [&::-webkit-search-cancel-button]:hidden"
        />
        <button type="button" aria-label="Search" tabIndex={-1} onClick={() => (term.length >= 2 ? submit() : input.current?.focus())}
          className="grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="search" /></button>
        {q && (
          <>
            <span aria-hidden className="h-6 w-px bg-outline" />
            <button type="button" aria-label="Clear search"
              onClick={() => { abort.current?.abort(); clearTimeout(timer.current); setQ(''); setOpts([]); setActiveIdx(-1); setError(''); setLooking(false); setOpen(false); input.current?.focus(); if (pathname !== '/') router.push('/'); }}
              className="grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="close" /></button>
          </>
        )}
      </div>
      {open && (
        <ul id="search-results" role="listbox" aria-label="Search suggestions"
          className="max-h-[min(60vh,480px)] overflow-y-auto border-t border-outline pt-1 pb-2">
          {error && <li role="option" aria-disabled="true" aria-selected={false} className="flex items-center gap-3 px-4 py-3 text-fg2"><Icon name="error" size={20} />{error}</li>}
          {groups.map(([title, list]) => list.length > 0 && [
            <li key={title} role="presentation" className="px-4 pt-2 pb-1 text-fg2 t-label-md">{title}</li>,
            ...list.map((o) => {
              const i = opts.indexOf(o);
              const [main, sub] = text(o);
              return (
                <li key={i} id={optionId(i)} role="option" aria-selected={i === activeIdx}
                  onMouseDown={(e) => { e.preventDefault(); choose(o); }} onMouseEnter={() => setActiveIdx(i)}
                  className={`flex cursor-pointer items-center gap-3 px-4 py-2 ${i === activeIdx ? 'bg-surface-dim' : ''}`}>
                  {lead(o)}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-fg t-body-md">{main}<span className="sr-only">{o.kind === 'area' ? ', area' : o.kind === 'place' ? ', abandoned place' : ', recent'}</span></span>
                    {sub && <span className="line-clamp-2 text-fg2 t-body-sm">{sub}</span>}
                  </span>
                </li>
              );
            }),
          ])}
          {looking ? (
            <li role="option" aria-disabled="true" aria-selected={false} className="px-4 py-3 text-fg2">Searching for “{term}”…</li>
          ) : photon === 'failed' && term.length >= 2 && !error ? (
            <li role="option" aria-disabled="true" aria-selected={false} className="px-4 py-3 text-fg2 t-body-sm">
              City and region suggestions aren’t available right now. Press Enter to search for “{term}”.</li>
          ) : !error && !opts.length && <li role="option" aria-disabled="true" aria-selected={false} className="px-4 py-3 text-fg2">Nothing found for “{term}”. Try a city, region or country.</li>}
        </ul>
      )}
    </div>
  );
}
