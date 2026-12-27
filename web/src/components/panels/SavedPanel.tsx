'use client';
// Saved and Recents (THEME.md §6): Google's "Saved" layout — header, count, rows with thumbnails, a ⋮ per row.

import { useMap } from 'react-map-gl/maplibre';
import { WORLD_VIEW, viewPadding } from '@/components/shell/useLayout';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { placeHref } from '@/lib/ids';
import { kindLine } from '@/lib/places';
import { clearRecents, useRecents } from '@/lib/recents';
import { LISTS, moveSaved, toggleSaved, useSaved, type SavedList, type SavedPlace } from '@/lib/saved';
import { useApp } from '@/components/shell/AppState';
import Icon from '@/components/ui/Icon';
import ResultRow from '@/components/panels/ResultRow';
import { useToast } from '@/components/ui/Toast';

function RowMenu({ place, kind }: { place: SavedPlace; kind: 'saved' | 'recents' }) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);
  const remove = () => {
    setOpen(false);
    toggleSaved(place);
    toast(kind === 'saved' ? 'Removed from Saved' : 'Saved', { label: 'Undo', run: () => toggleSaved(place) });
  };
  return (
    <div ref={ref} className="relative">
      <button ref={trigger} type="button" aria-label={`More options for ${place.name}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="more_vert" /></button>
      {open && (
        <div role="menu" className="absolute top-10 right-0 z-10 w-56 rounded bg-surface py-2 shadow-e2" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setOpen(false); trigger.current?.focus(); } }}>
          {kind === 'saved' && LISTS.filter((l) => l.id !== (place.list ?? 'saved')).map((l) => (
            <button key={l.id} type="button" role="menuitem" autoFocus onClick={() => { setOpen(false); moveSaved(place.id, l.id); toast(`Moved to ${l.label}`, { label: 'Undo', run: () => moveSaved(place.id, place.list ?? 'saved') }); }}
              className="flex h-10 w-full items-center gap-3 px-4 text-fg t-body-md hover:bg-surface-dim">
              <Icon name="bookmark" size={20} className="text-fg2" /> Move to {l.label}
            </button>
          ))}
          <button type="button" role="menuitem" autoFocus={kind !== 'saved'} onClick={remove} className="flex h-10 w-full items-center gap-3 px-4 text-fg t-body-md hover:bg-surface-dim">
            <Icon name={kind === 'saved' ? 'close' : 'bookmark'} size={20} className="text-fg2" /> {kind === 'saved' ? 'Remove' : 'Save'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function SavedPanel({ kind = 'saved' }: { kind?: 'saved' | 'recents' }) {
  const saved = useSaved();
  const recents = useRecents();
  const [which, setWhich] = useState<SavedList>('saved');
  const list = kind === 'saved' ? saved.filter((p) => (p.list ?? 'saved') === which) : recents;
  const router = useRouter();
  const { main } = useMap();
  const framed = useRef(false);
  useEffect(() => {
    const map = main?.getMap();
    if (kind !== 'recents' || !map || !recents.length || framed.current) return;
    framed.current = true;
    if (map.getZoom() !== WORLD_VIEW.zoom) return;
    const { lat, lon } = recents[0];
    map.flyTo({ center: [lon, lat], padding: viewPadding(), zoom: 14, animate: false });
  }, [main, recents, kind]);
  const { meta, setSelected, setArea, setPanelTitle } = useApp();
  const title = kind === 'saved' ? 'Saved' : 'Recents';
  useEffect(() => { setSelected(null); setArea(null); setPanelTitle(title); }, [setSelected, setArea, setPanelTitle, title]);

  return (
    <div>
      <div className="flex items-start justify-between px-6 pt-2 pb-3">
        <div>
          <h1 className="t-title-lg">{title}</h1>
          <p className="mt-1 text-fg2 t-body-md">
            {kind === 'saved' ? `${saved.length} ${saved.length === 1 ? 'place' : 'places'} · on this device` : list.length ? `${list.length} ${list.length === 1 ? 'place' : 'places'} · on this device` : 'On this device'}
          </p>
        </div>
        <div className="flex">
          {kind === 'recents' && list.length > 0 && (
            <button type="button" onClick={clearRecents} className="h-10 rounded-full px-3 text-primary t-label-lg hover:bg-surface-dim">Clear</button>
          )}
          <button type="button" aria-label={`Close ${title}`} onClick={() => router.push('/')}
            className="grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="close" /></button>
        </div>
      </div>
      {kind === 'saved' && (
        <div role="tablist" aria-label="Lists" className="flex border-b border-outline px-3">
          {LISTS.map((l) => {
            const n = saved.filter((p) => (p.list ?? 'saved') === l.id).length;
            return (
              <button key={l.id} type="button" role="tab" aria-selected={which === l.id} onClick={() => setWhich(l.id)}
                className={`relative h-12 flex-1 t-label-lg ${which === l.id ? 'text-primary' : 'text-fg2 hover:text-fg'}`}>
                {l.label}{n ? ` · ${n}` : ''}
                {which === l.id && <span aria-hidden className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-primary" />}
              </button>
            );
          })}
        </div>
      )}
      {!list.length ? (
        <div className="flex flex-col items-center px-8 py-10 text-center">
          <Icon name={kind === 'saved' ? 'bookmark' : 'history'} size={48} className="text-fg2" />
          <p className="mt-4 t-title-md">{kind === 'saved' ? (which === 'want' ? 'Nothing here yet' : 'No saved places yet') : 'No recent places'}</p>
          <p className="mt-1 text-fg2 t-body-md">
            {kind === 'saved' ? (which === 'want' ? 'Use ⋮ on a saved place to move it here.' : 'Open a place and press Save to keep it here.') : 'Places you open will show up here.'}
          </p>
          <button type="button" onClick={() => router.push('/')}
            className="mt-3 min-h-11 rounded-full px-4 text-primary t-label-lg hover:bg-surface-dim">Explore the map</button>
        </div>
      ) : (
        <ul className="border-t border-outline">
          {list.map((s) => (
            <ResultRow key={s.id} href={placeHref(s.id, s.name, s.type)} name={s.name} family={s.family} image={s.image}
              kind={meta ? kindLine(s.type, meta.families[s.family]) : s.type}
              trailing={kind === 'saved' || !saved.some((x) => x.id === s.id) ? <RowMenu place={s} kind={kind} /> : undefined} />
          ))}
        </ul>
      )}
    </div>
  );
}
