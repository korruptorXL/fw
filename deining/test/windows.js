/* Proef op de Windows-app via de poort voor foutzoeken (ook onder Wine): start Deining.exe met --remote-debugging-port=9333
   en draai dan node test/windows.js [poort]. */
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.resolve(__dirname, 'shots');
(async () => {
  let b; for (let i = 0; i < 40 && !b; i++) b = await chromium.connectOverCDP('http://127.0.0.1:' + (process.argv[2] || 9333)).catch(() => new Promise((r) => setTimeout(r, 1000)));
  const page = b.contexts()[0].pages()[0], errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.waitForSelector('#disc-ok, .home');
  console.log('app:', await page.evaluate(() => JSON.stringify({ title: document.title, win: deiningNative.win, mac: deiningNative.mac, translucent: deiningNative.translucent, lang: document.documentElement.lang, ua: navigator.userAgent.slice(0, 60), font: document.fonts.check('16px Figtree') })));
  if (await page.locator('#disc-ok').count()) { await page.screenshot({ path: OUT + '/w-01.png' }); await page.check('#disc-ok'); await page.waitForTimeout(500); await page.locator('.btn.primary').first().click(); }
  await page.waitForSelector('.home'); await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + '/w-02-home.png' });
  const tts = await page.evaluate(async () => {
    const o = {}, T = deiningNative.tts;
    for (const [k, v, t] of [['vast', 'emma', 'Ready.'], ['vast2', 'emma', 'Take a breather.'], ['eigen', 'emma', 'Think of the meeting on Tuesday.'], ['pim', 'pim', 'Laat het beeld even los.'], ['nathalie', 'nathalie', 'Laat het beeld even los.']]) {
      const t0 = performance.now(), r = await T.speak(v, t, 0.92);
      o[k] = r && { file: r.file ? r.file.length : 0, sec: r.samples ? +(r.samples.length / r.sampleRate).toFixed(2) : 0, ms: Math.round(performance.now() - t0) };
    }
    return o;
  });
  console.log('stemmen:', JSON.stringify(tts));
  const ok = tts.eigen && tts.eigen.sec > 1 && tts.pim && tts.nathalie && !errors.length;
  console.log('fouten:', errors.join(' | ') || 'geen'); console.log(ok ? 'WINDOWS OK' : 'WINDOWS NIET OK');
  await b.close(); process.exit(ok ? 0 : 1);
})();
