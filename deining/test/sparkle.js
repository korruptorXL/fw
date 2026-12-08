// Beeldcontrole: het levende licht (gloed, stralen, glinsterpad) in een verwerkset, een rustset en op het beginscherm.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const OUT = path.resolve(__dirname, 'shots');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1120, height: 760 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(DIST);
  await page.evaluate(() => { localStorage.setItem('deining.accepted', JSON.stringify({ at: Date.now(), v: 1 })); location.reload(); });
  await page.waitForTimeout(1500);
  // beginscherm: de zon boven zee
  for (const i of [0, 1]) { await page.screenshot({ path: path.join(OUT, `sp-home-${i}.png`), clip: { x: 360, y: 120, width: 400, height: 300 } }); await page.waitForTimeout(450); }
  // verwerkset (Proefset in Instellingen > Verwerken)
  await page.getByRole('button', { name: 'Instellingen' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('tab', { name: 'Verwerken' }).click();
  await page.waitForTimeout(400);
  await page.click('#pv-try');
  for (const [i, ms] of [[0, 1300], [1, 520], [2, 610]]) {
    await page.waitForTimeout(ms);
    await page.screenshot({ path: path.join(OUT, `sp-set-${i}.png`) });
  }
  // rustset (Instellingen > Tot rust komen)
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  await page.getByRole('tab', { name: 'Tot rust komen' }).click();
  await page.waitForTimeout(400);
  await page.click('#pv-try');
  for (const [i, ms] of [[0, 1700], [1, 700]]) { await page.waitForTimeout(ms); await page.screenshot({ path: path.join(OUT, `sp-calm-${i}.png`) }); }
  console.log('fouten:', errors.length ? errors.join(' | ') : 'geen');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
