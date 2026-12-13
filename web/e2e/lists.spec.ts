import { expect, test } from './fixtures';

test('home list: rows, and "Search this area" when not following the map', async ({ page, isMobile }) => {
  test.skip(isMobile, 'panning by mouse drag');
  await page.goto('/#13/52.5163/13.3777');
  await page.getByRole('button', { name: 'Expand side panel' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Places in view' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Results' }).getByRole('link').first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole('checkbox', { name: 'Update results when map moves' }).uncheck();
  const canvas = page.locator('.maplibregl-canvas');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.4, { steps: 8 });
  await page.mouse.up();
  const pill = page.getByRole('button', { name: 'Search this area' });
  await expect(pill).toBeVisible();
  await pill.click();
  await expect(pill).toHaveCount(0);
});

test('saved: save a place, move it to Want to visit, undo', async ({ page }) => {
  await page.goto('/place/kolmanskop-q819123');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status').getByText('Saved')).toBeVisible();
  await page.goto('/saved');
  await expect(page.getByRole('tab', { name: /^Saved · 1/ })).toBeVisible();
  await page.getByRole('button', { name: 'More options for Kolmanskop' }).click();
  await page.getByRole('menuitem', { name: 'Move to Want to visit' }).click();
  await expect(page.getByRole('tab', { name: /^Want to visit · 1/ })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('tab', { name: /^Saved · 1/ })).toBeVisible();
});

test('area: header and results', async ({ page }) => {
  await page.goto('/area/r62422');
  await expect(page.getByRole('heading', { level: 1, name: 'Berlin' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/\d+ abandoned places/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('list', { name: 'Results' }).getByRole('link').first()).toBeVisible();
});
