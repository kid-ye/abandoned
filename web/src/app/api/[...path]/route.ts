// One cached door to the outside services that still have to be asked live: /api/<service>/<path>?<query>.
// 100k people searching "berlin" cost one upstream call, not 100k: answers are kept in memory here and marked
// cacheable for a CDN in front. Every call gives up after a few seconds, Nominatim gets at most one request a
// second (its usage policy), and the Mapillary token stays on the server.
// ponytail: in-memory cache per server process; a shared store (or the CDN alone) once there are several servers.

import { NextRequest } from 'next/server';
import { lru, nominatimQueue } from '@/lib/serverCache';

const UA = 'LeftBehind/0.1 (map of abandoned places)';
const MLY_TOKEN = process.env.MAPILLARY_TOKEN;

type Service = { base: string; path: RegExp; ttl: number; timeout: number };
const SERVICES: Record<string, Service> = {
  photon: { base: process.env.GEOCODER_URL ?? 'https://photon.komoot.io', path: /^(api|reverse)$/, ttl: 86_400, timeout: 6_000 },
  nominatim: { base: process.env.NOMINATIM_URL ?? 'https://nominatim.openstreetmap.org', path: /^(search|reverse|lookup)$/, ttl: 7 * 86_400, timeout: 10_000 },
  osrm: { base: process.env.ROUTER_URL ?? 'https://routing.openstreetmap.de', path: /^routed-(car|foot|bike)\/route\/v1\/driving\/[-\d.,;]+$/, ttl: 86_400, timeout: 10_000 },
  // Thumbnail URLs Mapillary hands out expire after a while: keep them an hour.
  mapillary: { base: 'https://graph.mapillary.com', path: /^images$/, ttl: 3_600, timeout: 8_000 },
};

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const [name, ...rest] = (await params).path;
  const svc = SERVICES[name];
  const path = rest.join('/');
  if (!svc || !svc.path.test(path)) return Response.json({ error: 'unknown service' }, { status: 404 });
  if (process.env.NODE_ENV === 'production' && process.env.REQUIRE_PRIVATE_GEO_SERVICES === '1' &&
      ((name === 'photon' && !process.env.GEOCODER_URL) || (name === 'nominatim' && !process.env.NOMINATIM_URL) || (name === 'osrm' && !process.env.ROUTER_URL)))
    return Response.json({ error: `${name} provider not configured` }, { status: 503, headers: { 'Cache-Control': 'no-store' } });

  const url = new URL(`${svc.base}/${path}`);
  req.nextUrl.searchParams.forEach((v, k) => k !== 'access_token' && url.searchParams.set(k, v));
  if (name === 'mapillary') {
    if (!MLY_TOKEN) return Response.json({ data: [] });
    url.searchParams.set('access_token', MLY_TOKEN);
  }
  const key = url.toString();

  try {
    const body = await lru.get(key, async () => {
      const call = () => fetch(key, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(svc.timeout) });
      const r = await (name === 'nominatim' ? nominatimQueue(call) : call());
      if (!r.ok) throw new Error(`${name} ${r.status}`);
      return r.text();
    }, svc.ttl * 1000);
    return new Response(body, {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=300, s-maxage=${svc.ttl}` },
    });
  } catch (e) {
    const timedOut = e instanceof Error && e.name === 'TimeoutError';
    return Response.json({ error: `${name} unavailable` }, { status: timedOut ? 504 : 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
