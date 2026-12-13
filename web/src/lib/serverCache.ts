// Server-side helpers for the /api proxy: a small expiring cache that also merges identical calls in flight,
// and a queue that spaces requests out (Nominatim allows one a second).

export function makeCache(max = 5000) {
  const store = new Map<string, { until: number; value: Promise<string> }>();
  return {
    get(key: string, load: () => Promise<string>, ttlMs: number): Promise<string> {
      const hit = store.get(key);
      if (hit && hit.until > Date.now()) {
        store.delete(key); store.set(key, hit); // most recently used goes to the back
        return hit.value;
      }
      const value = load();
      value.catch(() => store.delete(key)); // failures aren't cached
      store.set(key, { until: Date.now() + ttlMs, value });
      if (store.size > max) store.delete(store.keys().next().value!);
      return value;
    },
  };
}

export function makeQueue(gapMs: number) {
  let next = Promise.resolve();
  return <T>(call: () => Promise<T>): Promise<T> => {
    const run = next.then(call);
    next = run.then(() => undefined, () => undefined).then(() => new Promise((r) => setTimeout(r, gapMs)));
    return run;
  };
}

export const lru = makeCache();
export const nominatimQueue = makeQueue(1000);
