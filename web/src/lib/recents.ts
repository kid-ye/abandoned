'use client';
// Recently opened places on this device (localStorage), newest first: rail thumbnails, search dropdown, Recents page.

import { useEffect, useState } from 'react';
import type { SavedPlace } from './saved';

export type RecentPlace = SavedPlace;
const KEY = 'lb-recents';
const EVENT = 'lb-recents-change';
const MAX = 20;

function read(): RecentPlace[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

export function addRecent(p: RecentPlace) {
  const list = [p, ...read().filter((r) => r.id !== p.id)].slice(0, MAX);
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function clearRecents() {
  try { localStorage.removeItem(KEY); } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function useRecents(): RecentPlace[] {
  const [list, setList] = useState<RecentPlace[]>([]);
  useEffect(() => {
    const sync = () => setList(read());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  return list;
}
