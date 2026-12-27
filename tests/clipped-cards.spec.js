const { test, expect, setText, settle, setRange, addCard, exportPng, inspectPng } = require('./helpers');

const LONG = 'This is a really long titlecard line that nobody has wrapped yet and keeps going past the canvas edge';
const size = (page) => page.evaluate(() => __tt.S.size);

test.describe('cards that run past the canvas', () => {
  test('the bottom bar warns, Fit to canvas makes the exported card whole, and undo brings the Scale back', async ({ app: { page } }) => {
    const msg = page.locator('#info #clipMsg');
    await setText(page, 'Short');
    await expect(msg).toBeHidden();
    const barHeight = async () => (await page.locator('#info').boundingBox()).height, bar = await barHeight();
    await setText(page, LONG);
    await expect(msg).toContainText('bigger than the canvas');
    expect(await barHeight()).toBe(bar);   // the canvas doesn't jump when the warning appears
    const before = await size(page);
    await msg.getByRole('button', { name: 'Fit to canvas' }).click();
    await settle(page);
    expect(await size(page)).toBeLessThan(before);
    await expect(msg).toBeHidden();
    const { buffer } = await exportPng(page);
    const { w, results: [b] } = await inspectPng(page, buffer, [{ type: 'bbox' }]);
    expect(b.x0).toBeGreaterThan(0); expect(b.x1).toBeLessThan(w - 1);
    await page.click('#undo'); await settle(page);
    expect(await size(page)).toBe(before);
    await expect(msg).toContainText('bigger than the canvas');
  });

  test('cards sharing the style are fitted together; a card with its own style alone', async ({ app: { page } }) => {
    await setText(page, LONG);
    await addCard(page, LONG + ' and then some more');
    await page.click('#clipMsg button'); await settle(page);
    await page.locator('#cardList button').first().click(); await settle(page);
    await expect(page.locator('#clipMsg')).toBeHidden();
    const shared = await size(page);
    await page.check('#cardOwn'); await setRange(page, 'size', 120);
    await page.click('#clipMsg button'); await settle(page);
    expect(await size(page)).toBeLessThan(120);
    await page.locator('#cardList button').nth(1).click(); await settle(page);
    expect(await size(page)).toBe(shared);
  });

  test('a card that fits but sits past the edge is told to move, not offered a smaller Scale', async ({ app: { page } }) => {
    await setText(page, 'Short');
    await page.fill('#offX', '900'); await settle(page);
    await expect(page.locator('#clipMsg')).toContainText('X / Y offset');
    await expect(page.locator('#clipMsg button')).toHaveCount(0);
    await page.fill('#offX', '0');
    await page.fill('#nudges input[data-i="0"][data-a="y"]', '-700'); await settle(page);   // the text leaves, the box stays
    await expect(page.locator('#clipMsg')).toContainText('nudge');
    await page.check('#tight'); await settle(page);   // a tight crop has no canvas to run past
    await expect(page.locator('#clipMsg')).toBeHidden();
  });

  test('the export dialog marks the cut-off cards, and Download PNG says so', async ({ app: { page } }) => {
    await setText(page, 'Short');
    await addCard(page, LONG);
    await Promise.all([page.waitForEvent('download'), page.click('#export')]);
    await expect(page.locator('#toast')).toContainText('cut off');
    await page.click('#batchOpen');
    await expect(page.locator('#bClip')).toContainText('1 card runs past');
    await expect(page.locator('.bitem .cut')).toHaveCount(1);
    await expect(page.locator('.bitem').nth(1).locator('.cut')).toBeVisible();
  });
});

test('an empty card can\'t be downloaded as a blank PNG', async ({ app: { page } }) => {
  const b = page.locator('#export');
  await setText(page, '');
  await expect(b).toBeDisabled();
  await expect(b).toHaveText('Type some text first');
  await setText(page, 'Hi');
  await expect(b).toBeEnabled();
  await expect(b).toHaveText('Download PNG');
});
