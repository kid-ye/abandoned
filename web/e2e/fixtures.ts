// Every test runs against fake outside services: /api/* (our proxy to Photon, Nominatim, OSRM and Mapillary) and
// Wikipedia answer from here, so a slow or broken public server can't fail the suite. The app's own data is real.
import { test as base, type Page } from '@playwright/test';

const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
const BERLIN = { osm_type: 'R', osm_id: 62422, osm_key: 'boundary', osm_value: 'administrative', type: 'state', name: 'Berlin', country: 'Germany', extent: [13.088, 52.675, 13.761, 52.338] };

export async function fakeServices(page: Page) {
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url());
    const q = (url.searchParams.get('q') ?? '').toLowerCase();
    const [, , service, ...rest] = url.pathname.split('/');
    if (service === 'locations') return route.continue();
    if (service === 'photon') {
      const hit = 'berlin'.startsWith(q) && q.length >= 2;
      return route.fulfill(json({ features: hit ? [{ geometry: { coordinates: [13.4, 52.52] }, properties: BERLIN }] : [] }));
    }
    if (service === 'nominatim' && rest[0] === 'search') {
      return route.fulfill(json(q === 'berlin' ? [{ osm_type: 'relation', osm_id: 62422, name: 'Berlin', category: 'boundary', addresstype: 'state',
        boundingbox: ['52.338', '52.675', '13.088', '13.761'], lat: '52.52', lon: '13.40', address: { country: 'Germany' } }] : []));
    }
    if (service === 'nominatim' && rest[0] === 'reverse') {
      return route.fulfill(json({ name: 'Unter den Linden', address: { road: 'Unter den Linden', city: 'Berlin', state: 'Berlin', country: 'Germany' } }));
    }
    if (service === 'nominatim') return route.fulfill(json({ type: 'FeatureCollection', features: [] }));
    if (service === 'osrm') {
      const [a, b] = rest.at(-1)!.split(';').map((p) => p.split(',').map(Number));
      const step = (type: string, name: string, distance: number) => ({ distance, name, maneuver: { type, modifier: 'straight' } });
      const route1 = { distance: 18_000, duration: 1_500, geometry: { coordinates: [a, b] },
        legs: [{ summary: 'Test Road', steps: [step('depart', 'Test Road', 18_000), step('arrive', '', 0)] }] };
      return route.fulfill(json({ code: 'Ok', routes: [route1] }));
    }
    return route.fulfill(json({ data: [] })); // mapillary
  });
  await page.route('https://en.wikipedia.org/**', (route) => route.fulfill({ status: 404, body: '' }));
}

export const test = base.extend<{ fake: void }>({
  fake: [async ({ page }, use) => { await fakeServices(page); await use(); }, { auto: true }],
});
export { expect } from '@playwright/test';
export type { Page } from '@playwright/test';
