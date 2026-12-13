'use client';
// Saved places on this device (localStorage). Phase 3 syncs these to an account.

import { useEffect, useState } from 'react';

export type SavedList = 'saved' | 'want';
export const LISTS: { id: SavedList; label: string }[] = [{ id: 'saved', label: 'Saved' }, { id: 'want', label: 'Want to visit' }];
export type SavedPlace = {
  id: string; name: string; type: string; family: number; lon: number; lat: number; image?: string;
  /** Which list it's in; missing = 'saved' (older entries). */
  list?: SavedList;
};

const KEY = 'lb-saved';
const EVENT = 'lb-saved-change';

function read(): SavedPlace[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

function write(list: SavedPlace[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function toggleSaved(p: SavedPlace) {
  const list = read();
  write(list.some((s) => s.id === p.id) ? list.filter((s) => s.id !== p.id) : [p, ...list]);
}

export function moveSaved(id: string, to: SavedList) {
  write(read().map((s) => (s.id === id ? { ...s, list: to } : s)));
}

export function useSaved(): SavedPlace[] {
  const [list, setList] = useState<SavedPlace[]>([]);
  useEffect(() => {
    const sync = () => setList(read());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync); // other tabs
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return list;
}
