// Schermafbeeldingen van de plekken met het Incentiv-logo.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const OUT = path.resolve(__dirname, 'shots');
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function page(vp, accepted) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 });
    if (accepted) await ctx.addInitScript(() => localStorage.setItem('deining.accepted', '{"at":1,"v":1}'));
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(DIST);
    return p;
  }
  const m = await page({ width: 390, height: 844 }, false);
  await m.waitForSelector('#disc-ok');
  await m.screenshot({ path: OUT + '/b-01-disclaimer-phone.png', fullPage: true });
  const mh = await page({ width: 390, height: 844 }, true);
  await mh.waitForSelector('.home'); await mh.waitForTimeout(800);
  await mh.screenshot({ path: OUT + '/b-02-home-phone.png' });
  const d = await page({ width: 1280, height: 800 }, true);
  await d.waitForSelector('.home'); await d.waitForTimeout(800);
  await d.screenshot({ path: OUT + '/b-03-home-desktop.png' });
  await d.locator('.tool[data-go="help"]').click();
  await d.locator('.powered.in-help').scrollIntoViewIfNeeded();
  await d.screenshot({ path: OUT + '/b-04-help-desktop.png' });
  const logoOk = await d.evaluate(() => { const i = document.querySelector('.powered-logo'); return i && i.complete && i.naturalWidth; });
  console.log('logo natural width:', logoOk);
  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no errors');
  await browser.close();
})();
