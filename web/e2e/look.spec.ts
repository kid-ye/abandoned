import { test } from './fixtures';
const S = 'C:/Users/yeezy/AppData/Local/Temp/claude/5e1f73a488c1b974/1a70d800-4828-4682-9e6d-ec69f87d0ff8/scratchpad/shots';
for (const [name, url] of [['berlin', '/#14/52.5163/13.3777'], ['berlin-z11', '/#11/52.51/13.40'], ['world', '/']] as const) {
  test(`look ${name}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop' || !process.env.LOOK, 'set LOOK=1 to capture review screenshots');
    await page.goto(url);
    await page.waitForTimeout(6000);
    await page.screenshot({ path: `${S}/ui1-${name}.png` });
  });
}
test('look dark', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop' || !process.env.LOOK, 'set LOOK=1 to capture review screenshots');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/#14/52.5163/13.3777');
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${S}/ui1-dark.png` });
});

test('look place', async ({ page }, info) => {
  test.skip(!process.env.LOOK, 'set LOOK=1 to capture review screenshots');
  await page.goto('/place/kolmanskop-q819123');
  await page.waitForTimeout(7000);
  await page.screenshot({ path: `${S}/ui3-place-${info.project.name}.png` });
  if (info.project.name === 'desktop') {
    await page.locator('#panel-content').evaluate((el) => el.scrollBy(0, 700));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${S}/ui3-place-scrolled.png` });
  }
  await page.goto('/place/kolmanskop-q819123/photos?i=2');
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${S}/ui3-viewer-${info.project.name}.png` });
});

test('look lists', async ({ page }, info) => {
  test.skip(!process.env.LOOK || info.project.name !== 'desktop', 'set LOOK=1 to capture review screenshots');
  await page.goto('/area/r62422');
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${S}/ui4-area.png` });
});
