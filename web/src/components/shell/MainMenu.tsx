'use client';
// ☰ drawer (THEME.md §5.16): Saved, Recents, theme, add a missing place, data credits.

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useRecents } from '@/lib/recents';
import { useSaved } from '@/lib/saved';
import type { ThemeChoice } from '@/lib/theme';
import { useApp } from '@/components/shell/AppState';
import Icon from '@/components/ui/Icon';

export default function MainMenu({ onClose }: { onClose: () => void }) {
  const { theme, setTheme, meta } = useApp();
  const saved = useSaved();
  const recents = useRecents();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const close = () => ref.current?.close();

  const themes: [ThemeChoice, string, 'contrast' | 'light_mode' | 'dark_mode'][] = [
    ['auto', 'Auto', 'contrast'], ['light', 'Light', 'light_mode'], ['dark', 'Dark', 'dark_mode'],
  ];
  const row = 'flex h-12 items-center gap-6 px-6 t-body-md text-fg hover:bg-surface-dim';

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && close()} aria-label="Menu"
      className="m-0 h-dvh max-h-none w-[min(320px,86vw)] max-w-none bg-surface p-0 text-fg shadow-e3 backdrop:bg-[var(--scrim)]">
      <div className="flex h-full flex-col">
        <div className="flex h-16 items-center justify-between pr-3 pl-6">
          <span className="t-title-lg">Left Behind</span>
          <button type="button" onClick={close} aria-label="Close menu"
            className="grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="close" /></button>
        </div>
        {meta && <p className="-mt-2 px-6 pb-3 text-fg2 t-body-sm">{meta.total.toLocaleString()} abandoned places worldwide</p>}

        <nav className="border-t border-outline py-2">
          <Link href="/saved" onClick={close} className={row}>
            <Icon name="bookmark" className="text-fg2" /> <span className="flex-1">Saved</span>
            <span className="text-fg2 t-body-sm">{saved.length || ''}</span>
          </Link>
          <Link href="/recents" onClick={close} className={row}>
            <Icon name="history" className="text-fg2" /> <span className="flex-1">Recents</span>
            <span className="text-fg2 t-body-sm">{recents.length || ''}</span>
          </Link>
          <a href="https://wiki.openstreetmap.org/wiki/Lifecycle_prefix" target="_blank" rel="noopener" className={row}>
            <Icon name="add_location_alt" className="text-fg2" /> Add a missing place
          </a>
        </nav>

        <fieldset className="border-t border-outline px-6 py-4">
          <legend className="sr-only">Theme</legend>
          <p aria-hidden className="mb-3 text-fg2 t-label-lg">Theme</p>
          <div className="flex overflow-hidden rounded-full border border-outline">
            {themes.map(([value, label, icon], i) => (
              <label key={value}
                className={`flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 t-label-lg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${i ? 'border-l border-outline' : ''} ${theme === value ? 'bg-primary-container text-on-primary-container' : 'text-fg hover:bg-surface-dim'}`}>
                <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} className="sr-only" />
                <Icon name={theme === value ? 'check' : icon} size={18} /> {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-auto border-t border-outline px-6 py-4 text-fg2 t-body-sm">
          <p className="mb-2 flex gap-2"><Icon name="warning" size={16} className="mt-px" />
            Most of these places are private, unstable or both. Look from a distance and don&apos;t trespass.</p>
          <p>
            Data © <a className="text-primary hover:underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> (ODbL),{' '}
            <a className="text-primary hover:underline" href="https://www.wikidata.org">Wikidata</a> (CC0),{' '}
            <a className="text-primary hover:underline" href="https://www.geonames.org">GeoNames</a> (CC BY 4.0). Photos from Wikimedia Commons and Mapillary.
            Search by Photon and Nominatim. Map tiles by OpenFreeMap.{meta && <> Updated {meta.updated}.</>}
          </p>
        </div>
      </div>
    </dialog>
  );
}
