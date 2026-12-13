import { expect, test } from './fixtures';

test('keyboard: skip link, then search is the first stop; "/" focuses search; Esc closes a place', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no physical keyboard');
  // Fresh page, nothing focused: Tab goes skip link → search box.
  await page.goto('/');
  await expect(page.getByRole('combobox', { name: /search/i })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to list of places' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: /search/i })).toBeFocused();
  // On a place: "/" jumps to search, Esc (outside the search box) closes the place.
  await page.goto('/place/kolmanskop-q819123');
  await expect(page.getByRole('heading', { level: 1, name: 'Kolmanskop' })).toBeVisible();
  await page.locator('#place-title').focus();
  await page.keyboard.press('/');
  await expect(page.getByRole('combobox', { name: /search/i })).toBeFocused();
  await page.locator('#place-title').focus();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/(#.*)?$/);
});

test('phone: Back from a full sheet drops it to half and stays on the place', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout');
  await page.goto('/place/kolmanskop-q819123');
  await expect(page.getByRole('heading', { level: 1, name: 'Kolmanskop' })).toBeVisible();
  await page.getByRole('button', { name: 'Expand panel' }).click();
  await expect(page.getByRole('button', { name: 'Back to map' })).toBeVisible();
  await page.evaluate(() => history.back()); // the phone's Back button
  await expect(page.getByRole('button', { name: 'Back to map' })).toHaveCount(0);
  await expect(page).toHaveURL(/\/place\/kolmanskop-q819123/);
});
