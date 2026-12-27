const { test, expect } = require('./helpers');

const box = (page, sel) => page.locator(sel).boundingBox();
const zoomPct = async (page) => parseInt(await page.locator('#zoomPct').textContent(), 10);

// Small windows, which is also what a zoomed-in browser is (1440 px at 200% is 720 px wide).
test.describe('small windows', () => {
  test.use({ expandUi: false });
  const resize = async (page, width, height) => { await page.setViewportSize({ width, height }); await page.evaluate(() => __tt.renderNow()); };

  test('up to 1000 px the panels start hidden, open over the preview without squeezing it, and the saved choice is left alone', async ({ app: { page } }) => {
    await resize(page, 768, 1024);
    await expect(page.locator('#panels')).toBeHidden();
    const z = await zoomPct(page);
    expect(z).toBeGreaterThan(15);   // it was 5%, the minimum, under the panels
    await page.click('#panelsToggle');
    await expect(page.locator('#fp_export')).toBeVisible();
    expect(await zoomPct(page)).toBe(z);
    expect(await page.evaluate(() => localStorage.getItem('opentitlecard.panels'))).toBeNull();
    await resize(page, 1440, 900);
    await expect(page.locator('#panels')).toBeVisible();
    await resize(page, 768, 1024);
    await expect(page.locator('#panels')).toBeHidden();
  });

  for (const [w, h] of [[375, 812], [720, 450], [320, 640]]) {
    test(`at ${w} × ${h} the page is one column with nothing cut off sideways, and Download PNG works`, async ({ app: { page } }) => {
      await resize(page, w, h);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      const [view, cv, text, cards] = await Promise.all(['.view', '#cv', '#text', '#fp_cards'].map((s) => box(page, s)));
      expect(cv.x).toBeGreaterThanOrEqual(0);
      expect(cv.x + cv.width).toBeLessThanOrEqual(w);
      expect(cv.width).toBeGreaterThan(Math.min(w * 0.8, 300));   // a short window is limited by its height
      expect(text.y).toBeGreaterThanOrEqual(view.y + view.height);
      expect(cards.y).toBeGreaterThan(text.y + text.height);
      await page.click('#fph_export');
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
      expect(dl.suggestedFilename()).toMatch(/\.png$/);
    });
  }

  test('a phone hides nothing even if the panels were hidden on a wide screen', async ({ app: { page } }) => {
    await page.click('#panelsToggle');
    await expect(page.locator('#panels')).toBeHidden();
    await resize(page, 375, 812);
    await expect(page.locator('#panels')).toBeVisible();
    await resize(page, 1440, 900);
    await expect(page.locator('#panels')).toBeHidden();
  });
});
