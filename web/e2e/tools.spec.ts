import { expect, test } from './fixtures';

const DIRECTIONS = '/directions?from=Alexanderplatz@52.52190,13.41320&to=Spionagetunnel@52.41266,13.52515';

test('directions: every mode shows its time, routes get callouts on the map', async ({ page }) => {
  await page.goto(DIRECTIONS);
  const modes = page.getByRole('radiogroup', { name: 'Travel mode' });
  await expect(modes.getByRole('radio', { name: /^Drive, \d+/ })).toBeVisible({ timeout: 20_000 });
  await expect(modes.getByRole('radio', { name: /^Walk, \d+/ })).toBeVisible({ timeout: 20_000 });
  await expect(modes.getByRole('radio', { name: /^Cycle, \d+/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /^Route 1: \d+/ })).toBeVisible();
});

test('measure: click a point to remove it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'uses right-click');
  await page.goto('/#13/52.5163/13.3777');
  await page.waitForTimeout(1500);
  const canvas = page.locator('.maplibregl-canvas');
  const box = (await canvas.boundingBox())!;
  const a = { x: box.x + box.width * 0.55, y: box.y + box.height * 0.5 };
  const b = { x: box.x + box.width * 0.8, y: box.y + box.height * 0.5 };
  await page.mouse.click(a.x, a.y, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Measure distance' }).click();
  await page.mouse.click(b.x, b.y);
  const card = page.getByRole('region', { name: 'Measure distance' });
  await expect(card).toContainText(/Total distance: [\d.]+ (m|km) \([\d.]+ mi\)/);
  await page.waitForTimeout(300);
  await page.mouse.click(b.x, b.y); // on the second point → removes it
  await expect(card).toContainText('Click on the map to add to your path');
});
