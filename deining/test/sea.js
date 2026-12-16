// Levende zee: klok, vogels, ademende golven, licht in de sessieband.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const OUT = path.resolve(__dirname, 'shots');
const SEED = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, calmPlace: { place: 'een bankje aan het water', word: 'water' },
  settings: { calm: { cycles: 4, countdown: 0 }, process: { cycles: 4, countdown: 0 }, general: { reveal: false } } };
const wait = (p, ms) => p.waitForTimeout(ms);
async function tapL(p, l) { await wait(p, 470); await l.click(); }
const B = (p, n) => tapL(p, p.getByRole('button', { name: n, exact: true }).first());
const C = (p, t) => tapL(p, p.locator('.choice', { hasText: t }).first());
const W = (p, t) => p.locator('.g-msg', { hasText: t }).first().waitFor({ timeout: 15000 });
async function stopSet(p, ms = 400) { await p.waitForSelector('#bls.on'); await wait(p, ms); await p.click('#bls-stop'); await p.waitForFunction(() => !document.querySelector('#bls').classList.contains('on')); }
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  async function page(vp, hour) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { if (!localStorage.getItem("deining.pcptsd")) localStorage.setItem("deining.pcptsd", JSON.stringify({ at: Date.now(), exposure: false, score: 0 })); }); // 1.4.0: screeningsvragen al beantwoord
    await ctx.addInitScript((d) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); } }, SEED);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    if (hour != null) await p.clock.setFixedTime(new Date(2026, 11, 2, hour, 30));
    await p.goto(DIST);
    return p;
  }
  // Klok: vier dagdelen op het beginscherm
  for (const [h, name] of [[8, 'ochtend'], [13, 'dag'], [19, 'avond'], [23, 'nacht']]) {
    const p = await page({ width: 1280, height: 800 }, h);
    await p.waitForSelector('.home'); await wait(p, 1500);
    await p.screenshot({ path: OUT + '/sea-home-' + name + '.png', clip: { x: 0, y: 0, width: 1280, height: 420 } });
    await p.context().close();
  }
  // Vogels: na een paar seconden steken ze over
  const d = await page({ width: 1280, height: 800 }, 19);
  await d.waitForSelector('.home');
  for (const s of [12, 16, 20]) { await wait(d, s === 12 ? 12000 : 4000); await d.screenshot({ path: OUT + '/sea-birds-' + s + 's.png', clip: { x: 0, y: 120, width: 1280, height: 260 } }); }
  // Ademende golven bij Vrij ontspannen
  await d.locator('.module', { hasText: 'Tot rust komen' }).click();
  await d.locator('.ex', { hasText: 'Vrij ontspannen' }).click();
  await W(d, 'Hoeveel spanning'); await B(d, 'Verder');
  await C(d, 'Tot ik zelf stop'); await C(d, 'Ja, rustig in');
  await B(d, 'Start');
  await d.waitForSelector('#bls.on');
  const t0 = Date.now();
  await wait(d, 3900 - (Date.now() - t0)); await d.screenshot({ path: OUT + '/sea-breath-in.png' });
  await wait(d, 9000 - (Date.now() - t0)); await d.screenshot({ path: OUT + '/sea-breath-out.png' });
  await d.click('#bls-stop');
  await W(d, 'Hoeveel spanning voel je nu'); await B(d, 'Verder'); await B(d, 'Afronden');
  await d.waitForSelector('.ex-grid');
  // Licht in de sessie: van schemer naar warm, en nacht bij afsluiten
  const m = await page({ width: 390, height: 844 }, null);
  await m.waitForSelector('.home');
  await m.locator('.module.emdr').click();
  await W(m, 'Vink aan'); await B(m, 'Verder'); await C(m, 'Ja');
  await W(m, 'Hoe gespannen'); await B(m, 'Verder');
  await W(m, 'Je weet hoe het gaat'); await B(m, 'Verder');
  await W(m, 'rustige plek'); await B(m, 'Verder');
  await C(m, 'Nee, ik ben er klaar voor');
  await C(m, 'Iets wat gebeurd is');
  await W(m, 'Waar gaat het over'); await m.locator('.chip[data-ex="w1"]').click(); await B(m, 'Verder');
  await C(m, 'Ja'); await W(m, 'welk moment'); await B(m, 'Verder');
  await W(m, 'hoort erbij'); await m.locator('.cog-suggest .cog').click(); await B(m, 'Verder');
  await W(m, 'liever over jezelf'); await m.locator('.cog-suggest .cog').click(); await B(m, 'Verder');
  await W(m, 'Hoe waar voelt dat nu'); await B(m, 'Verder');
  await W(m, 'Welke gevoelens'); await B(m, 'Verder');
  await W(m, 'Hoe storend'); await m.locator('.tick[data-v="6"]').click(); await B(m, 'Verder');
  await W(m, 'Waar voel je het'); await B(m, 'Verder');
  await W(m, 'We gaan nu verwerken');
  await m.screenshot({ path: OUT + '/sea-band-0.png', clip: { x: 0, y: 0, width: 390, height: 200 } });
  await B(m, 'Start'); await stopSet(m); await C(m, 'Het wordt rustiger');
  await stopSet(m); await C(m, 'Het wordt rustiger');
  await W(m, 'Hoe storend voelt het nu'); await m.locator('.tick[data-v="2"]').click(); await B(m, 'Verder');
  await W(m, 'naarst'); await wait(m, 4300);
  const warm = await m.evaluate(() => document.querySelector('.s-sky-warm').style.opacity);
  await m.screenshot({ path: OUT + '/sea-band-half.png', clip: { x: 0, y: 0, width: 390, height: 200 } });
  await wait(m, 470); await m.click('#s-close'); await m.locator('#sheet.on .btn', { hasText: 'Zorgvuldig afsluiten' }).click();
  await W(m, 'Zorgvuldig afsluiten'); await wait(m, 4300);
  const night = await m.evaluate(() => [document.querySelector('.s-sky-night').style.opacity, document.querySelector('.s-scene').classList.contains('is-night')]);
  await m.screenshot({ path: OUT + '/sea-band-night.png', clip: { x: 0, y: 0, width: 390, height: 200 } });
  console.log('warm after SUD 6→2:', warm, '| night on careful close:', JSON.stringify(night));
  // Levende zee uit: geen vogels, stille golven
  const s = await page({ width: 390, height: 844 }, 19);
  await s.waitForSelector('.home');
  await s.locator('.tool[data-go="settings"]').click(); await s.click('#tab-general');
  await s.locator('.switch[data-switch="living"]').click();
  const still = await s.evaluate(() => [document.documentElement.classList.contains('still'), JSON.parse(localStorage.getItem('deining.settings')).general.living]);
  console.log('living off → html.still, saved:', JSON.stringify(still));
  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no errors');
  await browser.close();
})().catch((e) => { console.error('TEST FAILED:', e.message); process.exit(1); });
