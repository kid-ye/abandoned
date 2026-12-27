'use client';

import { useEffect, useState } from 'react';

export function useLocations(ids: string[]) {
  const key = ids.slice(0, 5).join(',');
  const [labels, setLabels] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/locations?ids=' + encodeURIComponent(key), { signal: controller.signal });
        if (res.ok) setLabels(await res.json());
      } catch { /* Coordinates still disambiguate when offline. */ }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key]);
  return labels;
}
