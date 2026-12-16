// De zee in de sessieband: reageert op de spanningsschaal (voorproefje, vastleggen, terug).
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const OUT = path.resolve(__dirname, 'shots');
const SEED = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, calmPlace: { place: 'een bankje aan het water', word: 'water' },
  settings: { calm: { cycles: 4, countdown: 0 }, process: { cycles: 4, countdown: 0 }, general: { reveal: false } } };
const wait = (p, ms) => p.waitForTimeout(ms);
const B = async (p, name) => { await wait(p, 470); await p.getByRole('button', { name, exact: true }).first().click(); };
const W = (p, t) => p.locator('.g-msg', { hasText: t }).first().waitFor({ timeout: 15000 });
function check(c, m) { if (!c) throw new Error('check failed: ' + m); }

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1120, height: 760 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => { if (!localStorage.getItem("deining.pcptsd")) localStorage.setItem("deining.pcptsd", JSON.stringify({ at: Date.now(), exposure: false, score: 0 })); }); // 1.4.0: screeningsvragen al beantwoord
  await ctx.addInitScript((d) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); } }, SEED);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(DIST);
  await p.waitForSelector('.home');
  await p.locator('.module', { hasText: 'Tot rust komen' }).click();
  await p.locator('.ex', { hasText: 'Vrij ontspannen' }).click();
  await W(p, 'Hoeveel spanning');
  const band = () => p.evaluate(() => {
    const sc = document.querySelector('.s-scene'), c = document.querySelector('.s-sea');
    const num = (x) => (x === '' || x == null ? null : +x);
    return { v: num(sc.dataset.seaSaved), shown: num(sc.dataset.sea), band: c && c.band ? c.band.state() : null, warmCss: document.querySelector('.s-sky-warm').style.opacity };
  });
  const shot = (name) => p.screenshot({ path: OUT + '/band-' + name + '.png', clip: { x: 0, y: 0, width: 1120, height: 190 } });
  await wait(p, 2500);
  const s0 = await band();
  await shot('0-begin');
  // voorproefje: schuiven naar 9 maakt de zee ruw
  await p.locator('.tick[data-v="9"]').click();
  await wait(p, 4500);
  const s9 = await band();
  await shot('1-spanning-9');
  await p.locator('.tick[data-v="6"]').click();
  await wait(p, 4500);
  await shot('2-spanning-6');
  await p.locator('.tick[data-v="1"]').click();
  await wait(p, 4500);
  const s1 = await band();
  await shot('3-spanning-1');
  await p.locator('.tick[data-v="0"]').click();
  await wait(p, 4500);
  await shot('4-spanning-0');
  await p.locator('.tick[data-v="8"]').click();
  await wait(p, 600);
  await B(p, 'Verder');
  await W(p, 'Hoe lang');
  const sAfter = await band();
  console.log('begin', JSON.stringify(s0), '\n9', JSON.stringify(s9), '\n1', JSON.stringify(s1), '\nna Verder (8)', JSON.stringify(sAfter));
  check(s0.v === null && s0.shown === null, 'begin zonder cijfer');
  check(s9.shown === 9 && s9.v === null && s9.band.storm > 0.8, 'voorproefje 9 maakt storm');
  check(s1.shown === 1 && s1.band.storm < 0.2 && s1.band.warm > 0.3, 'bij 1 glad en warm');
  check(sAfter.v === 8 && sAfter.shown === 8, 'na Verder vastgelegd');
  // performance: tekentijd per frame
  const ms = await p.evaluate(async () => {
    const c = document.querySelector('.s-sea');
    const t0 = performance.now(); let n = 0;
    await new Promise((r) => { const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
    return { fps: n, w: c.width, h: c.height };
  });
  console.log('canvas', JSON.stringify(ms));
  // telefoon: storm en rust
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx2.addInitScript(() => { if (!localStorage.getItem("deining.pcptsd")) localStorage.setItem("deining.pcptsd", JSON.stringify({ at: Date.now(), exposure: false, score: 0 })); }); // 1.4.0: screeningsvragen al beantwoord
  await ctx2.addInitScript((d) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); } }, SEED);
  const m = await ctx2.newPage();
  m.on('pageerror', (e) => errors.push(e.message));
  await m.goto(DIST);
  await m.waitForSelector('.home');
  await m.locator('.module', { hasText: 'Tot rust komen' }).click();
  await m.locator('.ex', { hasText: 'Vrij ontspannen' }).click();
  await W(m, 'Hoeveel spanning');
  for (const v of [9, 2]) {
    await m.locator('.tick[data-v="' + v + '"]').click();
    await wait(m, 4500);
    await m.screenshot({ path: OUT + '/band-m-' + v + '.png', clip: { x: 0, y: 0, width: 390, height: 160 } });
  }
  // terug (Stoppen) zet het voorproefje niet vast
  console.log(errors.length ? 'FOUTEN: ' + errors.join(' | ') : 'geen fouten');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error('TEST FAILED:', e.message); process.exit(1); });
