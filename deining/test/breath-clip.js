// Voorbeeldfilm van de ademhalingshulp in 'Vrij ontspannen': wolken, groot woord. Tijd stap voor stap (Playwright-klok).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const DIR = path.resolve(__dirname, 'shots/breath');
fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1120, height: 760 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; localStorage.setItem('deining.accepted', JSON.stringify({ at: Date.now(), v: 1 })); });
  await page.clock.install({ time: new Date('2026-12-02T19:00:00') });
  await page.goto(DIST);
  await page.clock.pauseAt(new Date('2026-12-02T19:00:01'));   // tijd loopt alleen als wij hem vooruitzetten
  await page.clock.runFor(1500);
  const step = async (fn) => { await fn(); await page.clock.runFor(2600); };
  await step(() => page.click('[data-go="calm"]'));
  await step(() => page.click('[data-calm="vrij"]'));
  await step(() => page.getByRole('button', { name: 'Verder', exact: true }).click());
  await step(() => page.getByRole('button', { name: /2 minuten/ }).click());
  await step(() => page.getByRole('button', { name: /Ja, rustig in/ }).click());
  const intro = await page.evaluate(() => document.querySelector('.g-msg').innerText);
  console.log('uitleg:', intro.replace(/\n+/g, ' | '));
  await page.screenshot({ path: path.join(DIR, 'uitleg.png') });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.runFor(200);
  for (let f = 0; f < 330; f++) {          // 11 seconden op 30 beelden per seconde
    await page.clock.runFor(1000 / 30);
    await page.screenshot({ path: path.join(DIR, String(f).padStart(4, '0') + '.png') });
  }
  console.log('fouten:', errors.length ? errors.join(' | ') : 'geen');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
