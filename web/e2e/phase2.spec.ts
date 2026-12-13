import { expect, test } from './fixtures';

const SHOTS = process.env.SHOTS_DIR; // set to save screenshots for a visual check

const BERLIN = '/#13/52.5163/13.3777';
const DIRECTIONS = '/directions?from=Alexanderplatz@52.52190,13.41320&to=Spionagetunnel@52.41266,13.52515';

test('right-click menu → What’s here shows an address and coordinates', async ({ page, isMobile }) => {
  test.skip(isMobile, 'right-click is a desktop gesture; long-press is covered by the same menu');
  await page.goto(BERLIN);
  const canvas = page.locator('.maplibregl-canvas');
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(1500);
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.65, box.y + box.height * 0.5, { button: 'right' });
  const menu = page.getByRole('menu', { name: /Menu for/ });
  await expect(menu).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Measure distance' })).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/context-menu.png` });
  await page.getByRole('menuitem', { name: 'What’s here?' }).click();
  await expect(page).toHaveURL(/\/here\?at=/);
  // Google-style dropped-pin card over the map; clicking it opens the panel.
  const card = page.getByRole('button', { name: /^Open details for .*\d+\.\d{5}, \d+\.\d{5}/ });
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });
});

test('keyboard opens the map menu with Shift+F10 and Escape closes it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no physical keyboard');
  await page.goto(BERLIN);
  await page.waitForTimeout(1500);
  await page.locator('.maplibregl-canvas').focus();
  await page.keyboard.press('Shift+F10');
  await expect(page.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Directions from here' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('directions: drive route with time, steps and other modes', async ({ page }) => {
  await page.goto(DIRECTIONS);
  await expect(page.getByRole('heading', { name: 'Directions' })).toBeVisible();
  const options = page.getByRole('radiogroup', { name: 'Route options' });
  await expect(options).toBeVisible({ timeout: 20_000 });
  await expect(options.getByRole('radio').first()).toContainText(/\d+ min/);
  await page.getByRole('button', { name: 'Details' }).click();
  await expect(page.getByRole('region', { name: 'Steps' }).getByRole('listitem').first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Google Maps/ })).toHaveAttribute('href', /google\.com\/maps\/dir/);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/directions-${test.info().project.name}.png` });
  await page.getByRole('radio', { name: /Walk/ }).click();
  await expect(page).toHaveURL(/mode=foot/);
  await expect(options.getByRole('radio').first()).toContainText(/(\d+ h|\d+ min)/, { timeout: 20_000 });
});

test('place → Directions pre-fills the destination', async ({ page }) => {
  await page.goto('/place/spionagetunnel-operation-gold-stopwatch-q427974');
  await page.getByRole('link', { name: 'Directions' }).click();
  await expect(page).toHaveURL(/\/directions\?to=/);
  await expect(page.getByRole('combobox', { name: 'To' })).toHaveValue(/Spionagetunnel/);
});

test('measure distance from the menu, then add a point', async ({ page, isMobile }) => {
  test.skip(isMobile, 'uses right-click');
  await page.goto(BERLIN);
  await page.waitForTimeout(1500);
  const box = (await page.locator('.maplibregl-canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Measure distance' }).click();
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.5);
  await expect(page.getByRole('region', { name: 'Measure distance' })).toContainText(/Total distance: [\d.]+ (m|km)/);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/measure.png` });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Measure distance' })).toHaveCount(0);
});

test('nearby: places within a radius, nearest first', async ({ page }) => {
  await page.goto('/nearby?at=52.51630,13.37770&km=10');
  await expect(page.getByRole('heading', { name: 'Abandoned places nearby' })).toBeVisible();
  await expect(page.getByText(/\d+ within 10 km · nearest/)).toBeVisible({ timeout: 20_000 });
  await page.getByRole('radio', { name: '25 km' }).click();
  await expect(page).toHaveURL(/km=25/);
});

test('share dialog shows a link and a QR code', async ({ page }) => {
  await page.goto('/place/spionagetunnel-operation-gold-stopwatch-q427974');
  await page.getByRole('button', { name: 'Share' }).click();
  const dialog = page.getByRole('dialog', { name: /Share/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('img', { name: /QR code/ })).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Link' })).toHaveValue(/\/place\/spionagetunnel-operation-gold-stopwatch-q427974$/);
});
