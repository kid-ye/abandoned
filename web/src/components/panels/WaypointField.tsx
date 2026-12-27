'use client';
// A From/To field for directions: your location, any city/region, or any abandoned place.

import { useId, useRef, useState } from 'react';
import type { Waypoint } from '@/lib/routing';
import { searchAll, searchAreasOnSubmit } from '@/lib/search';
import { FAMILY_ICONS } from '@/lib/icons';
import { FAMILY_COLORS } from '@/lib/theme';
import Icon from '@/components/ui/Icon';

type Opt = { w: Waypoint | 'me'; title: string; sub?: string; family?: number };

export default function WaypointField({ label, value, onChange, autoFocus }: {
  label: string; value: Waypoint | null; onChange: (w: Waypoint | null) => void; autoFocus?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState<string | null>(null); // null = show the chosen waypoint's label
  const [opts, setOpts] = useState<Opt[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [msg, setMsg] = useState('');
  const [looking, setLooking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const abort = useRef<AbortController | null>(null);
  const areasOk = useRef(false); // Photon gave area suggestions for the current text
  const shown = text ?? value?.label ?? '';
  const me: Opt = { w: 'me', title: 'Your location' };

  function search(v: string) {
    setText(v);
    setMsg('');
    clearTimeout(timer.current);
    const term = v.trim();
    if (term.length < 2) { setOpts([me]); setOpen(true); setActive(-1); return; }
    timer.current = setTimeout(() => {
      setLooking(true);
      abort.current?.abort();
      abort.current = new AbortController();
      searchAll(term, abort.current.signal, ({ areas, places, photon, failed }) => {
        setLooking(false);
        areasOk.current = photon === 'ok';
        setOpts([
          ...areas.map((x) => ({ w: { label: x.label, lon: x.center[0], lat: x.center[1] }, title: x.name, sub: [x.kind, x.where].filter(Boolean).join(' · ') })),
          ...places.slice(0, 5).map((x) => ({ w: { label: x[0], lon: x[3], lat: x[4] }, title: x[0], sub: x[5], family: x[2] })),
        ]);
        setActive(-1);
        setOpen(true);
        if (failed) setMsg('Search is temporarily unavailable. Press Enter to try again.');
        else if (!areas.length && !places.length) setMsg('No matching places found. Try a nearby town or region.');
      });
    }, 200);
  }

  function pick(o: Opt | undefined) {
    if (!o) return;
    setMsg('');
    setOpen(false);
    if (o.w !== 'me') { setText(null); onChange(o.w); return; }
    if (!navigator.geolocation) { setMsg('Location is not available in this browser.'); return; }
    setText('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setText(null); setMsg(''); onChange({ label: 'Your location', lat: coords.latitude, lon: coords.longitude }); },
      () => { setText(''); setMsg('Couldn’t get your location. Check the browser’s location permission.'); },
      { timeout: 10000 },
    );
  }

  // Enter without picking a suggestion while Photon is down: look the name up once on Nominatim (allowed on submit).
  async function submit() {
    const t = (text ?? '').trim();
    if (t.length < 2) return;
    setMsg('');
    const [a] = await searchAreasOnSubmit(t).catch(() => []);
    if (a) { setOpen(false); setText(null); onChange({ label: a.label, lon: a.center[0], lat: a.center[1] }); }
    else setMsg(`Nothing found for “${t}”.`);
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && active < 0 && !areasOk.current) { e.preventDefault(); submit(); return; }
    if (!open) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, opts.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(opts[active < 0 ? 0 : active]); }
    else if (e.key === 'Escape') { setOpen(false); setText(null); }
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">{label}</label>
      <input
        id={id} value={shown} autoFocus={autoFocus} autoComplete="off" spellCheck={false}
        placeholder={label === 'From' ? 'Choose starting point' : 'Choose destination'}
        role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
        onChange={(e) => search(e.target.value)} onKeyDown={onKey}
        onFocus={(e) => { e.target.select(); if (!shown) { setOpts([me]); setOpen(true); } }}
        onBlur={() => setTimeout(() => { setOpen(false); setText(null); }, 150)}
        className="h-10 w-full rounded-lg border border-outline bg-surface px-3 text-fg outline-none t-body-md placeholder:text-fg2 focus:border-2 focus:border-primary focus:px-[11px]"
      />
      {(looking || msg) && <p role="status" className="mt-1 text-fg2 t-body-sm">{looking ? 'Searching…' : msg}</p>}
      {open && opts.length > 0 && (
        <ul id={`${id}-list`} role="listbox" aria-label={`${label} suggestions`}
          className="absolute inset-x-0 top-[calc(100%+4px)] z-30 max-h-72 overflow-y-auto rounded-lg bg-surface py-1.5 shadow-e2">
          {opts.map((o, i) => (
            <li key={i} id={`${id}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }} onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-3 px-3 py-2 t-body-md ${i === active ? 'bg-surface-dim' : ''}`}>
              {o.w === 'me' ? <Icon name="my_location" size={20} className="text-primary" />
                : o.family !== undefined ? <Icon name={FAMILY_ICONS[o.family]} size={20} style={{ color: FAMILY_COLORS[o.family] }} />
                : <Icon name="location_on" size={20} className="text-fg2" />}
              <span className="min-w-0 flex-1 truncate">{o.title}</span>
              {o.sub && <span className="max-w-[50%] truncate text-fg2 t-body-sm">{o.sub}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
