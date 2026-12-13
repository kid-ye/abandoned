import { expect, test, type Page } from './fixtures';

// Screenshot baselines for the UI chrome (THEME.md §9). The map canvas and photos come from the network, so
// they're masked; everything else must match. Update after an intended change: npx playwright test visual -u
const masks = (page: Page) => [page.locator('.maplibregl-canvas'), page.locator('img'), page.locator('.maplibregl-ctrl-attrib')];

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
}

test('home', async ({ page }) => {
  await page.goto('/#5/51/10');
  await settle(page);
  await expect(page).toHaveScreenshot('home.png', { mask: masks(page), maxDiffPixelRatio: 0.02 });
});

test('place', async ({ page }) => {
  await page.goto('/place/kolmanskop-q819123');
  await expect(page.getByRole('heading', { level: 1, name: 'Kolmanskop' })).toBeVisible();
  await settle(page);
  // Only the stable parts: photos, region and nearby cards come from live services.
  await expect(page.locator('article header')).toHaveScreenshot('place-header.png', { mask: [page.locator('article header p').nth(1)], maxDiffPixelRatio: 0.02 });
  await expect(page.getByRole('tablist', { name: 'Place details' })).toHaveScreenshot('place-tabs.png', { maxDiffPixelRatio: 0.02 });
  await expect(page.getByRole('list', { name: 'Actions' })).toHaveScreenshot('place-actions.png', { maxDiffPixelRatio: 0.02 });
});

test('directions', async ({ page }) => {
  await page.goto('/directions?from=Alexanderplatz@52.52190,13.41320&to=Spionagetunnel@52.41266,13.52515');
  await expect(page.getByRole('radiogroup', { name: 'Route options' })).toBeVisible({ timeout: 20_000 });
  await settle(page);
  // Route options and steps come from the live routing service; compare the stable controls only.
  await expect(page.getByRole('radiogroup', { name: 'Travel mode' })).toHaveScreenshot('directions-modes.png', { maxDiffPixelRatio: 0.02 });
});
