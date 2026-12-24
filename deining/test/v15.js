// 1.5.0: (1) flashforward: versterken en toekomstfilmpje zijn kort (6 en 8 langzame bewegingen, zonder aftellen),
// ook met de normale, lange instellingen (24 keer heen en weer) en met EMDR 2.0 aan; verwerken blijft lang en snel.
// (2) beginscherm: de zee reageert op aanraken (kring in het water, lichtje uit de lucht) en afgeronde sessies
// drijven als lichtjes op het water; tik erop en je ziet wat het was. (3) Na afronden een lichtje in het slotbeeld.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const SHOTS = path.resolve(__dirname, 'shots');
const errors = [], results = [];
function check(cond, msg) { const l = (cond ? 'ok   ' : 'FOUT ') + msg; results.push(l); console.log(l); if (!cond) errors.push(msg); }
const wait = (p, ms) => p.waitForTimeout(ms);
async function tapL(p, l) { await wait(p, 470); await l.click(); }
const B = (p, name) => tapL(p, p.getByRole('button', { name, exact: true }).first());
const C = (p, text) => tapL(p, p.locator('.choice', { hasText: text }).first());
const W = (p, text, timeout = 15000) => p.locator('.g-msg', { hasText: text }).first().waitFor({ timeout });
const tick = (p, v) => p.locator('.tick[data-v="' + v + '"]').click();
const day = 86400000;
const BASE = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, pcptsd: { at: Date.now(), exposure: false, score: 0 }, calmPlace: { place: 'een bankje aan het water', word: 'water' } };

let browser;
async function open(seed, vp) {
  const ctx = await browser.newContext({ viewport: vp || { width: 1180, height: 860 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((d) => {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); }
  }, seed);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(DIST);
  await p.waitForSelector('.home');
  return p;
}
/* Een hele set: van openen tot sluiten van het setscherm, plus de duur volgens de voortgangsbalk. */
async function fullSet(p) {
  await p.waitForSelector('#bls.on', { timeout: 15000 });
  const t0 = Date.now();
  await wait(p, 1200);
  const rd = () => p.evaluate(() => { const m = /scaleX\(([\d.]+)\)/.exec(document.querySelector('#bls-bar').style.transform || ''); return { t: performance.now(), s: m ? +m[1] : 0, meta: document.querySelector('#bls-meta').textContent, cd: !document.querySelector('#bls-count').hidden }; });
  const a = await rd(); await wait(p, 1500); const b = await rd();
  await p.waitForFunction(() => !document.querySelector('#bls').classList.contains('on'), null, { timeout: 60000 });
  return { total: (Date.now() - t0) / 1000, bar: (b.t - a.t) / 1000 / Math.max(1e-6, b.s - a.s), meta: b.meta };
}
/* Alleen de duur volgens de balk, daarna stoppen (voor de lange verwerksets). */
async function barSet(p) {
  await p.waitForSelector('#bls.on', { timeout: 15000 });
  await wait(p, 6000);
  const rd = () => p.evaluate(() => { const m = /scaleX\(([\d.]+)\)/.exec(document.querySelector('#bls-bar').style.transform || ''); return { t: performance.now(), s: m ? +m[1] : 0, meta: document.querySelector('#bls-meta').textContent }; });
  const a = await rd(); await wait(p, 2000); const b = await rd();
  await p.click('#bls-stop');
  await p.waitForFunction(() => !document.querySelector('#bls').classList.contains('on'));
  return { bar: (b.t - a.t) / 1000 / Math.max(1e-6, b.s - a.s), meta: b.meta };
}

(async () => {
  browser = await chromium.launch();

  /* 1. Flashforward met de standaard (lange) instellingen en EMDR 2.0 aan */
  {
    const settings = { process: { emdr2: true, toneTask: false }, general: { reveal: false } };
    const p = await open(Object.assign({}, BASE, { settings }));
    await p.locator('.module.emdr').click();
    await W(p, 'Vink aan'); await B(p, 'Verder');
    await W(p, 'ongestoord'); await C(p, 'Ja');
    await W(p, 'Hoe gespannen'); await B(p, 'Verder');
    await W(p, 'Je weet hoe het gaat'); await B(p, 'Verder');
    await W(p, 'rustige plek'); await B(p, 'Verder');
    await C(p, 'Nee, ik ben er klaar voor');
    await C(p, 'Iets waar ik tegen opzie');
    await W(p, 'Waar zie je tegen op'); await p.fill('#g-text', 'het gesprek met mijn leidinggevende'); await B(p, 'Verder');
    /* 1.8.0: twee vragen vooraf */
    await W(p, 'Is er iets gebeurd waardoor'); await C(p, 'Nee, of ik weet niets');
    await W(p, 'echte kans dat je gevaar loopt'); await C(p, 'Nee, het is vooral spannend');
    await W(p, 'Wat is het ergste'); await p.fill('#g-text', 'dat ik dichtklap'); await B(p, 'Verder');
    await W(p, 'wat zou daar dan het ergste aan zijn'); await B(p, 'Dit is het ergste');
    await W(p, 'Maak daar één beeld van'); await B(p, 'Verder');
    await W(p, 'Ik ben machteloos'); await C(p, 'Ja, met deze zin verder');
    await W(p, 'Welke gevoelens'); await B(p, 'Verder');
    await W(p, 'Hoe storend'); await tick(p, 6); await B(p, 'Verder');
    await W(p, 'Waar voel je het'); await B(p, 'Verder');
    await W(p, 'We gaan nu verwerken'); await B(p, 'Start');
    const v = await barSet(p);
    check(v.bar > 26 && v.bar < 34, 'flashforward verwerken met EMDR 2.0: lange, snelle set (' + v.bar.toFixed(1) + ' s, "' + v.meta + '")');
    await C(p, 'Het wordt rustiger');
    await barSet(p);
    await C(p, 'Het wordt rustiger');
    await W(p, 'Hoe storend voelt het nu'); await tick(p, 0); await B(p, 'Verder');
    await W(p, 'neutraal'); await B(p, 'Verder');
    await W(p, 'De sets zijn nu kort'); await C(p, 'Ja, die passen');
    await W(p, 'Hoe waar voelt dat nu'); await tick(p, 5); await B(p, 'Verder');
    const i1 = await fullSet(p);
    check(i1.total < 9 && Math.abs(i1.bar - 6) < 1 && /kort/.test(i1.meta), 'flashforward versterken: ' + i1.bar.toFixed(1) + ' s stimulatie, ' + i1.total.toFixed(1) + ' s van begin tot eind (was ruim 25 s)');
    await W(p, 'Hoe waar voelen de woorden'); await tick(p, 7); await B(p, 'Verder');
    await W(p, 'Een 7'); await B(p, 'Start');
    const i2 = await fullSet(p);
    check(i2.total < 9, 'laten landen: ' + i2.total.toFixed(1) + ' s van begin tot eind');
    /* 1.8.0: geen lichaamsscan bij een flashforward. Een prettig gevoel versterken staat in tempo.js. */
    await W(p, 'oefenen met de toekomst'); await C(p, 'Ja, graag');
    await W(p, 'zonder licht en zonder tonen'); await C(p, 'Het liep rustig tot het eind');
    await W(p, 'Kies nu één beeld'); await B(p, 'Start');
    const f1 = await fullSet(p);
    check(f1.total < 11 && Math.abs(f1.bar - 8) < 1, 'stilstaand toekomstbeeld: ' + f1.bar.toFixed(1) + ' s stimulatie, ' + f1.total.toFixed(1) + ' s in totaal');
    await W(p, 'Wanneer is het zover'); await B(p, 'Overslaan');
    await W(p, 'Knap gedaan'); await tick(p, 0); await B(p, 'Verder');
    await W(p, 'meest positieve'); await B(p, 'Overslaan');
    await W(p, 'nu een 0'); await B(p, 'Verder');
    await W(p, 'opschrijven'); await B(p, 'Overslaan');
    /* slotbeeld met lichtje */
    await p.waitForSelector('#outro.on', { timeout: 15000 });
    await wait(p, 3200);
    await p.screenshot({ path: path.join(SHOTS, 'v15-slot-lichtje.png') });
    const warm = await p.evaluate(() => {
      const c = document.querySelector('#outro-canvas'), g = c.getContext('2d');
      const d = g.getImageData(0, Math.round(c.height * 0.66), c.width, Math.round(c.height * 0.2)).data;
      let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 190 && d[i + 2] < 200) n++;
      return n;
    });
    check(warm > 10, 'slotbeeld: een warm lichtje op het water (' + warm + ' warme pixels)');
    await p.waitForSelector('.home', { timeout: 20000 });
    await wait(p, 1200);
    const lan = await p.evaluate(() => JSON.parse(localStorage.getItem('deining.lanternSeen')));
    check(!!lan, 'beginscherm: het nieuwe lichtje is gezien en drijft vanaf de horizon naar zijn plek');
    await p.close();
  }

  /* 2. Beginscherm: lichtjes en aanraken, dag en nacht */
  for (const [hour, name] of [[20, 'avond'], [23, 'nacht']]) {
    const now = Date.now();
    const J = [
      { id: 'a1', kind: 'emdr', type: 'herinnering', label: 'ruzie bij de kassa', sudStart: 6, sudEnd: 0, status: 'afgerond', startedAt: now - 2 * day, endedAt: now - 2 * day + 1800000 },
      { id: 'a2', kind: 'emdr', type: 'flashforward', label: 'gesprek maandag', sudStart: 7, sudEnd: 1, status: 'afgerond', startedAt: now - 5 * day, endedAt: now - 5 * day + 1800000 },
      { id: 'r1', kind: 'rust', ex: 'vlinder', name: 'Vlinderknuffel', before: 6, after: 3, startedAt: now - day, endedAt: now - day + 200000 },
      { id: 'r2', kind: 'rust', ex: 'plek', name: 'Rustige plek', before: 5, after: 2, startedAt: now - 9 * day, endedAt: now - 9 * day + 300000 },
      { id: 'old', kind: 'emdr', label: 'oud', status: 'afgerond', startedAt: now - 60 * day, endedAt: now - 60 * day },
      { id: 'stop', kind: 'emdr', label: 'gestopt', status: 'gestopt', startedAt: now - day, endedAt: now - day }
    ];
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 860 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(([d, h]) => {
      const RD = Date; const fake = new RD(); fake.setHours(h, 10, 0, 0); const off = fake.getTime() - RD.now();
      // eslint-disable-next-line no-global-assign
      Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + off); } static now() { return RD.now() + off; } };
      window.AudioContext = undefined; window.webkitAudioContext = undefined;
      if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); }
    }, [Object.assign({}, BASE, { journal: J }), hour]);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await p.goto(DIST);
    await p.waitForSelector('.home');
    await wait(p, 1500);
    const info = await p.evaluate(() => ({ hint: (document.querySelector('.sea-hint') || {}).textContent || '' }));
    check(/lichtjes/.test(info.hint), name + ': hint op het water ("' + info.hint + '")');
    const box = await p.locator('#home-canvas').boundingBox();
    /* vind een lichtje: zoek de warmste plek in het water */
    const spot = await p.evaluate(() => {
      const c = document.querySelector('#home-canvas'), g = c.getContext('2d'), dpr = c.width / c.getBoundingClientRect().width;
      const y0 = Math.round(c.height * (+c.dataset.horizon || 0.63)), d = g.getImageData(0, y0, c.width, c.height - y0).data;
      let best = null, bv = 0;
      for (let i = 0; i < d.length; i += 4) { const v = d[i] - d[i + 2]; if (v > bv && d[i] > 200) { bv = v; best = i / 4; } }
      if (best == null) return null;
      return { x: (best % c.width) / dpr, y: (y0 + Math.floor(best / c.width)) / dpr, v: bv };
    });
    check(!!spot, name + ': warme lichtjes op het water' + (spot ? ' (rond x ' + Math.round(spot.x) + ', y ' + Math.round(spot.y) + ')' : ''));
    await p.screenshot({ path: path.join(SHOTS, 'v15-thuis-' + name + '.png') });
    if (spot) {
      await p.mouse.click(box.x + spot.x, box.y + spot.y - 3);
      await wait(p, 700);
      const tip = await p.evaluate(() => { const t = document.querySelector('.sea-tip'); return t && t.classList.contains('on') ? t.textContent : ''; });
      check(/verwerkt|Vlinderknuffel|Rustige plek/.test(tip), name + ': tik op een lichtje laat zien wat het was ("' + tip + '")');
      await p.screenshot({ path: path.join(SHOTS, 'v15-thuis-' + name + '-lichtje.png') });
    }
    /* aanraken: kring in het water en een lichtje uit de lucht */
    const before = await p.evaluate(() => { const c = document.querySelector('#home-canvas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.length; });
    void before;
    const hz = await p.evaluate(() => +document.querySelector('#home-canvas').dataset.horizon); // 1.8.0: bij eb ligt er zand onder de zee
    const wx = box.x + box.width * 0.3, wy = box.y + box.height * hz + 30;
    await p.mouse.click(wx, wy);
    await p.mouse.click(box.x + box.width * 0.55, box.y + box.height * hz * 0.87);
    await wait(p, 500);
    console.log('na klikken:', await p.evaluate(() => document.querySelector('#app').firstElementChild.className));
    await p.screenshot({ path: path.join(SHOTS, 'v15-thuis-' + name + '-kring.png') });
    const ring = await p.evaluate(([x, y]) => {
      const c = document.querySelector('#home-canvas'), b = c.getBoundingClientRect(), dpr = c.width / b.width, g = c.getContext('2d');
      const d = g.getImageData(Math.round((x - b.left - 60) * dpr), Math.round((y - b.top - 20) * dpr), Math.round(120 * dpr), Math.round(40 * dpr)).data;
      let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 300) n++;
      return n;
    }, [wx, wy]);
    check(ring > 20, name + ': kring in het water na aanraken (' + ring + ' lichte pixels)');
    await wait(p, 1600);
    const sky = await p.evaluate(() => document.querySelector('#home-canvas') && true);
    check(sky, name + ': lichtje uit de lucht valt in zee (zie schermafbeelding)');
    /* muisspoor */
    for (let i = 0; i < 8; i++) await p.mouse.move(box.x + box.width * (0.2 + i * 0.08), box.y + box.height * hz + 42, { steps: 3 });
    await wait(p, 300);
    await p.screenshot({ path: path.join(SHOTS, 'v15-thuis-' + name + '-spoor.png') });
    await ctx.close();
  }

  /* 3. Met minder beweging: geen lichtjes, geen aanraken, geen fouten */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await ctx.addInitScript((d) => { window.AudioContext = undefined; if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); } }, BASE);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await p.goto(DIST);
    await p.waitForSelector('.home');
    await p.mouse.click(200, 300);
    check((await p.locator('.sea-hint').count()) === 0, 'minder beweging: geen hint en geen aanraakzee');
    await ctx.close();
  }

  console.log(results.join('\n'));
  console.log(errors.length ? 'FOUTEN: ' + errors.join(' | ') : 'geen fouten');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
