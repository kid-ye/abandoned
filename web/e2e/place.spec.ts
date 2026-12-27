import { expect, test } from './fixtures';

const KOLMANSKOP = '/place/kolmanskop-q819123';

test('place: carousel arrows, photo viewer, keyboard and Esc', async ({ page, isMobile }) => {
  await page.goto(KOLMANSKOP);
  const carousel = page.getByRole('region', { name: 'Photos of Kolmanskop' });
  await expect(carousel).toBeVisible({ timeout: 20_000 });
  await expect(carousel.getByText(/(^|· )1 \/ \d+(?: here)?$/)).toBeVisible({ timeout: 20_000 });
  if (!isMobile) {
    await carousel.hover();
    await carousel.getByRole('button', { name: 'Next photo' }).click();
    await expect(carousel.getByText(/(^|· )2 \/ \d+(?: here)?$/)).toBeVisible();
  }
  await carousel.getByRole('button', { name: 'See photos' }).click();
  await expect(page).toHaveURL(/\/photos\?i=\d+/);
  const viewer = page.getByRole('dialog', { name: 'Photos of Kolmanskop' });
  await expect(viewer).toBeVisible();
  const counter = viewer.getByText(/^\d+ \/ \d+$/);
  const before = await counter.textContent();
  await viewer.getByRole('button', { name: 'Next photo' }).click();
  await expect(counter).not.toHaveText(before!);
  await expect(page).toHaveURL(/i=\d+/);
  if (!isMobile) {
    await page.keyboard.press('ArrowLeft');
    await expect(counter).toHaveText(before!);
  }
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/place\/kolmanskop-q819123(#.*)?$/);
  await expect(viewer).toHaveCount(0);
});

test('place: opening it adds it to Recents', async ({ page }) => {
  await page.goto(KOLMANSKOP);
  await expect(page.getByRole('heading', { level: 1, name: 'Kolmanskop' })).toBeVisible();
  await page.goto('/recents');
  await expect(page.getByRole('link', { name: /Kolmanskop/ }).first()).toBeVisible();
});

test('map: hovering a pin shows a card', async ({ page, isMobile }) => {
  test.skip(isMobile, 'hover is a mouse gesture');
  await page.goto('/#14/-26.7019/15.23185');
  const canvas = page.locator('.maplibregl-canvas');
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(4000);
  // Find a rendered pin and hover it.
  const pt = await page.evaluate(() => {
    const m = (window as unknown as { __lbMap?: { queryRenderedFeatures: (o: object) => { geometry: { coordinates: number[] } }[]; project: (c: number[]) => { x: number; y: number } } }).__lbMap;
    const f = m?.queryRenderedFeatures({ layers: ['places-pin'] })[0];
    return f ? m!.project(f.geometry.coordinates) : null;
  });
  test.skip(!pt, 'no pin rendered in view');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + pt!.x, box.y + pt!.y);
  await expect(page.getByText('Click for details')).toBeVisible({ timeout: 5000 });
});
