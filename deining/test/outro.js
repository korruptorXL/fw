// Afsluitmoment: zonsopgang na een rustoefening, nacht na zorgvuldig afsluiten, overslaan met een tik.
const { chromium } = require('playwright');
const path = require('path');

/* 1.6.0: de bergplaats is een klein ritueel: dichtdoen, laten zakken, dan pas Verder. */
async function VESSEL(p) { await p.waitForSelector('#g-vclose'); await p.waitForTimeout(470); await p.click('#g-vclose'); await p.waitForSelector('.v-done:not([hidden])', { timeout: 15000 }); }
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const OUT = path.resolve(__dirname, 'shots');
const SEED = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, calmPlace: { place: 'een bankje aan het water', word: 'water' },
  settings: { calm: { cycles: 4, countdown: 0 }, process: { cycles: 4, countdown: 0 }, general: { reveal: false } } };
const wait = (p, ms) => p.waitForTimeout(ms);
const B = async (p, name) => { await wait(p, 470); await p.getByRole('button', { name, exact: true }).first().click(); };
const C = async (p, t) => { await wait(p, 470); await p.locator('.choice', { hasText: t }).first().click(); };
const W = (p, t) => p.locator('.g-msg', { hasText: t }).first().waitFor({ timeout: 15000 });
async function stopSet(p, ms = 400) { await p.waitForSelector('#bls.on'); await wait(p, ms); await p.click('#bls-stop'); await p.waitForFunction(() => !document.querySelector('#bls').classList.contains('on')); }
function check(c, m) { if (!c) throw new Error('check failed: ' + m); }

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  async function page(vp, extra = {}) {
    const ctx = await browser.newContext(Object.assign({ viewport: vp, deviceScaleFactor: 1 }, extra));
    await ctx.addInitScript(() => { if (!localStorage.getItem("deining.pcptsd")) localStorage.setItem("deining.pcptsd", JSON.stringify({ at: Date.now(), exposure: false, score: 0 })); }); // 1.4.0: screeningsvragen al beantwoord
    await ctx.addInitScript((d) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); } }, SEED);
    /* 1.7.0: soms komt er een dier langs, en dan duurt het slotbeeld langer. Hier zonder dier; de dieren zitten in v17.js. */
    await ctx.addInitScript(() => { Math.random = () => 0.99; if (!localStorage.getItem('deining.outroAnimal')) localStorage.setItem('deining.outroAnimal', JSON.stringify({ last: 'dolfijn', miss: 0 })); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(DIST);
    await p.waitForSelector('.home');
    return p;
  }
  async function vrij(p, before, after) {
    if (await p.locator('.home').count()) await p.locator('.module', { hasText: 'Tot rust komen' }).click();
    await p.locator('.ex', { hasText: 'Vrij ontspannen' }).click();
    await W(p, 'Hoeveel spanning'); await p.locator('.tick[data-v="' + before + '"]').click(); await B(p, 'Verder');
    await C(p, 'Tot ik zelf stop'); await C(p, 'Nee, alleen het licht');
    await B(p, 'Start'); await stopSet(p, 600);
    await W(p, 'Hoeveel spanning voel je nu'); await p.locator('.tick[data-v="' + after + '"]').click(); await B(p, 'Verder');
  }

  // 1. Zonsopgang na Vrij ontspannen (spanning 7 naar 2), beelden van het verloop
  const d = await page({ width: 1280, height: 800 });
  await vrij(d, 7, 2);
  await wait(d, 470);
  const t0 = Date.now();
  await d.getByRole('button', { name: 'Afronden', exact: true }).click();
  await d.waitForSelector('#outro.on');
  for (const s of [0.4, 1.6, 2.8, 4.0, 5.2]) {
    await wait(d, Math.max(0, s * 1000 - (Date.now() - t0)));
    await d.screenshot({ path: OUT + '/outro-zon-' + s.toFixed(1) + 's.png' });
  }
  const line = await d.textContent('#outro-line');
  await d.waitForSelector('.ex-grid', { timeout: 10000 });
  const tEnd = (Date.now() - t0) / 1000;
  await d.waitForSelector('#outro', { state: 'hidden', timeout: 5000 });
  const j = await d.evaluate(() => JSON.parse(localStorage.getItem('deining.journal') || '[]'));
  console.log('zonsopgang: zin "' + line + '", terug in menu na', tEnd.toFixed(1), 's, logboek', j.length);
  check(line === 'Neem deze rust mee.', 'slotzin rust');
  check(tEnd > 5 && tEnd < 8, 'duur afsluitmoment');
  check(j.length === 1 && j[0].after === 2, 'logboek bewaard');

  // 2. Overslaan met een tik
  await vrij(d, 3, 5);
  await wait(d, 470);
  const t1 = Date.now();
  await d.getByRole('button', { name: 'Afronden', exact: true }).click();
  await d.waitForSelector('#outro.on');
  const line2 = await d.textContent('#outro-line');
  await wait(d, 900);
  await d.mouse.click(640, 400);
  await d.waitForSelector('.ex-grid', { timeout: 5000 });
  const tSkip = (Date.now() - t1) / 1000;
  console.log('overslaan: zin "' + line2 + '", terug na', tSkip.toFixed(1), 's');
  check(line2 === 'Goed dat je even voor jezelf zorgde.', 'slotzin bij gestegen spanning');
  check(tSkip < 2.5, 'overslaan werkt');

  // 3. Telefoon, met storm aan het eind (spanning 8): wolken trekken weg
  const m = await page({ width: 390, height: 844 }, { deviceScaleFactor: 2 });
  await vrij(m, 6, 8);
  await wait(m, 470);
  const t2 = Date.now();
  await m.getByRole('button', { name: 'Afronden', exact: true }).click();
  await m.waitForSelector('#outro.on');
  for (const s of [0.6, 3.0, 5.0]) {
    await wait(m, Math.max(0, s * 1000 - (Date.now() - t2)));
    await m.screenshot({ path: OUT + '/outro-m-' + s.toFixed(1) + 's.png' });
  }
  await m.waitForSelector('.ex-grid', { timeout: 10000 });

  // 4. Minder beweging: stil eindbeeld, korter
  const r = await page({ width: 1280, height: 800 }, { reducedMotion: 'reduce' });
  await vrij(r, 5, 3);
  await wait(r, 470);
  const t3 = Date.now();
  await r.getByRole('button', { name: 'Afronden', exact: true }).click();
  await r.waitForSelector('#outro.on');
  await wait(r, 700);
  await r.screenshot({ path: OUT + '/outro-stil.png' });
  await r.waitForSelector('.ex-grid', { timeout: 10000 });
  const tStill = (Date.now() - t3) / 1000;
  console.log('minder beweging: terug na', tStill.toFixed(1), 's');
  check(tStill < 4.5, 'kort bij minder beweging');

  // 5. Nacht na zorgvuldig afsluiten (EMDR)
  const n = await page({ width: 1280, height: 800 });
  await n.locator('.module.emdr').click();
  await W(n, 'Vink aan'); await B(n, 'Verder'); await C(n, 'Ja');
  await W(n, 'Hoe gespannen'); await B(n, 'Verder');
  await W(n, 'Je weet hoe het gaat'); await B(n, 'Verder');
  await W(n, 'rustige plek'); await B(n, 'Verder');
  await C(n, 'Nee, ik ben er klaar voor');
  await C(n, 'Iets wat gebeurd is');
  await W(n, 'Waar gaat het over'); await n.locator('.chip[data-ex="w1"]').click(); await B(n, 'Verder');
  await C(n, 'Ja'); await W(n, 'welk moment'); await B(n, 'Verder');
  await W(n, 'hoort erbij'); await n.locator('.cog-suggest .cog').click(); await B(n, 'Verder');
  await W(n, 'liever over jezelf'); await n.locator('.cog-suggest .cog').click(); await B(n, 'Verder');
  await W(n, 'Hoe waar voelt dat nu'); await B(n, 'Verder');
  await W(n, 'Welke gevoelens'); await B(n, 'Verder');
  await W(n, 'Hoe storend'); await n.locator('.tick[data-v="6"]').click(); await B(n, 'Verder');
  await W(n, 'Waar voel je het'); await B(n, 'Verder');
  await W(n, 'We gaan nu verwerken');
  await wait(n, 470); await n.click('#s-close'); await n.locator('#sheet.on .btn', { hasText: 'Zorgvuldig afsluiten' }).click();
  await W(n, 'Zorgvuldig afsluiten'); await B(n, 'Verder');
  await W(n, 'bergplaats'); await VESSEL(n); await B(n, 'Verder');
  await C(n, 'Het zit erin');
  await W(n, 'rustige plek'); await B(n, 'Start'); await stopSet(n);
  await W(n, 'meest positieve'); await B(n, 'Overslaan');
  await W(n, 'Hoeveel spanning voel je nu'); await n.locator('.tick[data-v="2"]').click(); await B(n, 'Verder');
  await W(n, 'Ik vraag je dan hoe het ermee staat');
  await wait(n, 470);
  const t4 = Date.now();
  await n.getByRole('button', { name: 'Afronden', exact: true }).click();
  await n.waitForSelector('#outro.on');
  for (const s of [1.0, 4.6]) {
    await wait(n, Math.max(0, s * 1000 - (Date.now() - t4)));
    await n.screenshot({ path: OUT + '/outro-nacht-' + s.toFixed(1) + 's.png' });
  }
  const line3 = await n.textContent('#outro-line');
  await n.waitForSelector('.home', { timeout: 10000 });
  console.log('nacht: zin "' + line3 + '"');
  check(line3 === 'Laat de rest maar rusten. Tot de volgende keer.', 'slotzin nacht');

  console.log(errors.length ? 'FOUTEN: ' + errors.join(' | ') : 'geen fouten');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error('TEST FAILED:', e.message); process.exit(1); });
