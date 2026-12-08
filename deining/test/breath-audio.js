// Controle van de ademhalingshulp in geluid: zachte tonen bij elke wissel en de stem de eerste drie keer.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1120, height: 760 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('deining.accepted', JSON.stringify({ at: Date.now(), v: 1 }));
    localStorage.setItem('deining.settings', JSON.stringify({ general: { speech: true } }));
    window.__osc = []; window.__said = [];
    const o = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) { window.__osc.push([Math.round(this.frequency.value * 100) / 100, +(when || 0).toFixed(2), this.context.currentTime]); return o.apply(this, arguments); };
    if (window.speechSynthesis) { const sp = window.speechSynthesis.speak.bind(window.speechSynthesis); window.speechSynthesis.speak = (u) => { window.__said.push([u.text, performance.now()]); return sp(u); }; }
  });
  await page.goto(DIST);
  await page.waitForTimeout(1200);
  const step = async (fn) => { await fn(); await page.waitForTimeout(2600); };
  await step(() => page.click('[data-go="calm"]'));
  await step(() => page.click('[data-calm="vrij"]'));
  await step(() => page.getByRole('button', { name: 'Verder', exact: true }).click());
  await step(() => page.getByRole('button', { name: /2 minuten/ }).click());
  await step(() => page.getByRole('button', { name: /Ja, rustig in/ }).click());
  await page.evaluate(() => { window.__osc = []; window.__said = []; window.__t0 = performance.now(); });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.waitForTimeout(21500);
  const r = await page.evaluate(() => ({ osc: window.__osc, said: window.__said.map(([t, ms]) => [t, +((ms - window.__t0) / 1000).toFixed(1)]), state: (window.__osc[0] || [])[2] }));
  const cues = r.osc.filter(([f]) => f === 523.25 || f === 392);
  const t0 = cues.length ? cues[0][1] : 0;
  console.log('ademtonen (Hz @ s):', cues.map(([f, w]) => f + '@' + (w - t0).toFixed(2)).join('  '));
  console.log('stem:', JSON.stringify(r.said.filter(([t]) => /Adem/.test(t))));
  console.log('fouten:', errors.length ? errors.join(' | ') : 'geen');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
