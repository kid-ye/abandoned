import { test, expect } from './fixtures';

test('small phone keeps actions and save feedback clear of tabs', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'small phone layout');
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/place/kolmanskop-q819123');
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await expect.soft(save).toBeInViewport({ ratio: 1, timeout: 3000 });
  await save.click();
  const undo = page.getByRole('button', { name: 'Undo' });
  await expect(undo).toBeVisible();
  const panel = await page.getByRole('complementary', { name: 'Places panel' }).boundingBox();
  const feedback = await undo.locator('..').boundingBox();
  expect.soft(feedback!.y + feedback!.height).toBeLessThanOrEqual(panel!.y);
  await undo.click();
  await expect(save).toHaveAttribute('aria-pressed', 'false');
});

test('direct coordinate link opens at neighborhood zoom', async ({ page }) => {
  await page.goto('/here?at=52.51630,13.37770');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect.poll(() => Number(new URL(page.url()).hash.slice(1).split('/')[0]), { timeout: 8000 }).toBeGreaterThanOrEqual(14);
});

test('filter reset stays reachable after scrolling categories', async ({ page }) => {
  await page.goto('/#13/52.5163/13.3777');
  await page.getByRole('button', { name: /Ruins/ }).click();
  const filters = page.getByRole('list', { name: 'Filter by type of place' });
  await filters.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  const clear = page.getByRole('button', { name: 'Clear', exact: true });
  await expect(clear).toBeInViewport({ ratio: 1 });
  await clear.click();
  await expect(page.getByRole('button', { name: /Ruins/ })).toHaveAttribute('aria-pressed', 'false');
});

test('route failure can be retried without reentering endpoints', async ({ page }) => {
  await page.route('**/api/osrm/**', (route) => route.fulfill({ status: 503 }));
  await page.goto('/directions?from=Alexanderplatz@52.52190,13.41320&to=Spionagetunnel@52.41266,13.52515');
  const retry = page.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await page.unroute('**/api/osrm/**');
  await retry.click();
  await expect(page.getByRole('radiogroup', { name: 'Route options' })).toBeVisible();
});

test('empty saved list returns to map', async ({ page }) => {
  await page.goto('/saved');
  await page.getByRole('button', { name: 'Explore the map' }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/');
});

test('location labels are bounded and read from local data', async ({ request }) => {
  const response = await request.get('/api/locations?ids=q819123');
  expect((await response.json()).q819123).toContain('Namibia');
  expect((await request.get('/api/locations?ids=invalid')).status()).toBe(400);
});

test('late map initialization leaves the selected tab and focus alone', async ({ page }) => {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() === 'image') await new Promise((resolve) => setTimeout(resolve, 1800));
    await route.fallback();
  });
  await page.goto('/place/kolmanskop-q819123', { waitUntil: 'domcontentloaded' });
  const photos = page.getByRole('tab', { name: 'Photos' });
  await photos.click();
  await page.locator('.maplibregl-canvas').waitFor();
  await expect(photos).toHaveAttribute('aria-selected', 'true');
  await expect(photos).toBeFocused();
});

test('Rajasthan scrolls past the highlights to every matching place', async ({ page }) => {
  await page.goto('/area/r1942920#9.45/26.9873/71.1187');
  const list = page.getByRole('list', { name: 'Results' });
  const links = list.getByRole('link');
  await expect(links.nth(7)).toBeAttached();
  const count = await page.getByText(/^[\d,]+ abandoned places$/).innerText();
  const total = Number(count.split(' ')[0].replaceAll(',', ''));
  while (await links.count() < total) {
    const before = await links.count();
    await links.last().scrollIntoViewIfNeeded();
    await expect.poll(() => links.count()).toBeGreaterThan(before);
  }
  await expect(links).toHaveCount(total);
  expect(await links.evaluateAll((nodes) => new Set(nodes.map((n) => n.getAttribute('href'))).size)).toBe(total);
  await expect(page.getByText(/Zoom in to see them all/)).toHaveCount(0);
});
