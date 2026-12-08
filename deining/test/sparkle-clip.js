// Korte voorbeeldfilm van het levende licht: tijd stap voor stap (Playwright-klok), zonder geluid.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const DIR = path.resolve(__dirname, 'shots/clip');
const which = process.argv[2] || 'Verwerken';
fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1120, height: 760 }, deviceScaleFactor: 1 });
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; localStorage.setItem('deining.accepted', JSON.stringify({ at: Date.now(), v: 1 })); });
  await page.clock.install({ time: new Date('2026-12-02T19:00:00') });
  await page.goto(DIST);
  await page.clock.pauseAt(new Date('2026-12-02T19:00:01'));   // tijd loopt alleen als wij hem vooruitzetten
  await page.clock.runFor(1500);
  await page.getByRole('button', { name: 'Instellingen' }).click();
  await page.clock.runFor(500);
  await page.getByRole('tab', { name: which }).click();
  await page.clock.runFor(500);
  await page.click('#pv-try');
  await page.clock.runFor(700);
  for (let f = 0; f < 180; f++) {
    await page.clock.runFor(33);
    await page.screenshot({ path: path.join(DIR, String(f).padStart(4, '0') + '.png'), clip: { x: 0, y: 140, width: 1120, height: 480 } });
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
