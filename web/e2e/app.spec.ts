import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

const PLACE = '/place/spionagetunnel-operation-gold-stopwatch-q427974';

async function seriousA11yIssues(page: import('@playwright/test').Page) {
  const r = await new AxeBuilder({ page }).exclude('.maplibregl-canvas').analyze();
  return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.help}`);
}

test('home: search box, category chips and map load', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('combobox', { name: /search/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Ruins/ })).toBeVisible();
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  expect(await seriousA11yIssues(page)).toEqual([]);
});

test('search an area by keyboard and list its places', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('combobox', { name: /search/i });
  await box.fill('berlin');
  // Enter goes to the best area match: Photon's first suggestion, or a Nominatim lookup when Photon is down.
  await box.press('Enter');
  await expect(page).toHaveURL(/\/area\/r62422/, { timeout: 20_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Berlin' })).toBeVisible();
  await expect(page.getByText(/\d+ abandoned places/)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('a[href^="/place/"]').first()).toBeVisible();
});

test('place page: server title, tabs by keyboard, save', async ({ page }) => {
  await page.goto(PLACE);
  await expect(page).toHaveTitle(/Spionagetunnel Operation/);
  await expect(page.getByRole('heading', { level: 1, name: /Spionagetunnel/ })).toBeVisible();
  const overview = page.getByRole('tab', { name: 'Overview' });
  await overview.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Photos' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Saved' })).toHaveAttribute('aria-pressed', 'true');
  expect(await seriousA11yIssues(page)).toEqual([]);
});

test('unknown place shows a helpful not-found message', async ({ page }) => {
  const res = await page.goto('/place/nothing-here-q1');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Place not found' })).toBeVisible();
});
