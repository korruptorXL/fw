// 1.6.0: (1) de lucht op het beginscherm volgt de echte zon en maan (vloeiend, per seizoen anders);
// (2) je rustige plek als silhouet aan de horizon, samengesteld in de oefening Rustige plek;
// (3) de bergplaats: een fles, kistje of kluis zinkt in zee, en je kunt het later bovenhalen;
// (4) voelen met een gamecontroller: de motoren trillen afwisselend links en rechts;
// (5) verwerken: de lucht kleurt mee met je laatste spanningscijfer (alleen kleur).
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const SHOTS = path.resolve(__dirname, 'shots');
const errors = [], results = [];
function check(cond, msg) { const l = (cond ? 'ok   ' : 'FOUT ') + msg; results.push(l); console.log(l); if (!cond) errors.push(msg); }
const wait = (p, ms) => p.waitForTimeout(ms);
async function tapL(p, l) { await wait(p, 470); await l.click(); }
const B = (p, name) => tapL(p, p.getByRole('button', { name, exact: true }).first());
const W = (p, text, timeout = 15000) => p.locator('.g-msg', { hasText: text }).first().waitFor({ timeout });
const BASE = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, pcptsd: { at: Date.now(), exposure: false, score: 0 } };
const SCENE = { items: ['eiland', 'vuurtoren', 'boot'], light: 'avond' };

let browser;
async function open(seed, o = {}) {
  const ctx = await browser.newContext({ viewport: o.vp || { width: 1180, height: 860 }, deviceScaleFactor: 1, timezoneId: 'Europe/Amsterdam' });
  await ctx.addInitScript((d) => {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); }
  }, seed);
  if (o.pad) {
    await ctx.addInitScript(() => {
      window.__rumble = [];
      const pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', connected: true, index: 0, buttons: [], axes: [],
        vibrationActuator: { playEffect: (type, p) => { window.__rumble.push({ type, strong: p.strongMagnitude, weak: p.weakMagnitude, t: performance.now() }); return Promise.resolve('complete'); } } };
      navigator.getGamepads = () => [pad, null, null, null];
    });
  }
  const p = await ctx.newPage();
  if (o.time) await p.clock.setFixedTime(new Date(o.time));
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(DIST);
  await p.waitForSelector('.home');
  return p;
}
/* Gemiddelde helderheid van een stukje van het beginscherm-canvas. */
const lum = (p, fx, fy, w, h) => p.evaluate(([fx, fy, w, h]) => {
  const c = document.querySelector('#home-canvas'), g = c.getContext('2d');
  const d = g.getImageData(Math.round(c.width * fx - w / 2), Math.round(c.height * (fy === 0.63 ? +c.dataset.horizon || fy : fy) - h), w, h).data;
  let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3;
  return s / (d.length / 4);
}, [fx, fy, w, h]);

(async () => {
  browser = await chromium.launch();

  /* 1. De lucht: middag in december, schemering, nacht met maan, en een zomeravond */
  {
    const cases = [
      ['2026-12-18T12:30:00+01:00', /lage zon/, 'decembermiddag: de zon blijft laag'],
      ['2026-12-18T16:45:00+01:00', /schemering|gouden uur/, 'decemberavond 16:45: schemering'],
      ['2026-12-24T23:00:00+01:00', /nacht/, 'nacht'],
      ['2026-06-21T21:40:00+02:00', /gouden uur|schemering/, 'zomeravond 21:40: nog licht'],
      ['2026-06-21T14:00:00+02:00', /^dag$/, 'zomermiddag: volle dag'],
      ['2026-12-19T08:30:00+01:00', /ochtendgloren|schemering/, 'wintermorgen 8:30: ochtendgloren']
    ];
    const tops = [];
    for (const [time, re, label] of cases) {
      const p = await open(BASE, { time });
      await wait(p, 900);
      const w = await p.evaluate(() => document.querySelector('#home-canvas').dataset.sky);
      check(re.test(w), label + ' (' + w + ')');
      tops.push(await lum(p, 0.5, 0.15, 40, 20));
      await p.screenshot({ path: path.join(SHOTS, 'v16-lucht-' + time.slice(0, 16).replace(/[:T]/g, '-') + '.png') });
      await p.context().close();
    }
    check(tops[2] < tops[0] - 20 && tops[2] < tops[4] - 20, 'de nacht is donkerder dan overdag (' + tops.map((x) => x.toFixed(0)).join(', ') + ')');
  }

  /* 2. Rustige plek aan de horizon (beginscherm), met en zonder plek */
  {
    /* 1.8.0: in december ligt er sneeuw op je plek. Het silhouet zelf blijft donker, dus we tellen donkere punten. */
    const dark = (p) => p.evaluate(() => { const c = document.querySelector('#home-canvas'), y = Math.round(c.height * +c.dataset.horizon), d = c.getContext('2d').getImageData(Math.round(c.width * 0.86), y - 30, Math.round(c.width * 0.05), 29).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 170) n++; return n; });
    const time = '2026-12-18T15:30:00+01:00';
    const a = await open(Object.assign({}, BASE, { calmPlace: { place: 'het strand', word: 'zee' } }), { time });
    await wait(a, 900);
    const la = await lum(a, 0.885, 0.63, 60, 30), da = await dark(a);
    await a.context().close();
    const b = await open(Object.assign({}, BASE, { calmPlace: { place: 'het strand', word: 'zee', scene: SCENE } }), { time });
    await wait(b, 900);
    const lb = await lum(b, 0.885, 0.63, 60, 30);
    const db = await dark(b);
    await b.screenshot({ path: path.join(SHOTS, 'v16-plek-home.png') });
    check(db > da + 150, 'je plek staat als silhouet aan de horizon (' + da + ' naar ' + db + ' donkere punten, helderheid ' + la.toFixed(0) + ' naar ' + lb.toFixed(0) + ')');
    await b.context().close();

    /* samenstellen in de oefening */
    const p = await open(Object.assign({}, BASE, { settings: { general: { reveal: false } } }), { time: '2026-12-18T20:30:00+01:00' });
    await p.locator('.module', { hasText: 'Tot rust komen' }).click();
    await p.locator('.ex[data-calm="plek"]').click();
    await W(p, 'Je rustige plek'); await B(p, 'Beginnen');
    await W(p, 'Welke plek'); await p.fill('#g-text', 'een eiland met een vuurtoren'); await B(p, 'Verder');
    await W(p, 'beetje zien');
    for (const id of ['eiland', 'vuurtoren', 'huisje', 'boot']) await tapL(p, p.locator('[data-item="' + id + '"]'));
    await tapL(p, p.locator('[data-light="avond"]'));
    await wait(p, 600);
    const pv = await p.evaluate(() => { const c = document.querySelector('.kit-pv'); return c && c.width > 50; });
    check(pv, 'voorbeeld van je plek tekent mee');
    await p.screenshot({ path: path.join(SHOTS, 'v16-plek-kiezen.png') });
    await B(p, 'Verder');
    /* 1.7.1: bewaren pas aan het eind van de oefening */
    await W(p, 'Ga er in gedachten naartoe'); await B(p, 'Ik ben er');
    await W(p, 'Welk gevoel'); await B(p, 'Verder');
    await W(p, 'Waar voel je dat'); await B(p, 'Verder');
    await W(p, 'Houd het beeld'); await B(p, 'Start');
    await p.waitForSelector('#bls.on'); await wait(p, 400); await p.click('#bls-stop');
    await W(p, 'Hoe is het beeld'); await tapL(p, p.locator('.choice', { hasText: 'Vager' }));
    await W(p, 'Zonder licht'); await B(p, 'Verder');
    await W(p, 'Welk woord'); await p.fill('#g-text', 'rust'); await B(p, 'Verder');
    await W(p, 'Zeg het woord'); await B(p, 'Verder');
    await W(p, 'Wil je oefenen');
    const cp = await p.evaluate(() => JSON.parse(localStorage.getItem('deining.calmPlace') || 'null'));
    check(cp && cp.scene && cp.scene.items.join() === 'eiland,vuurtoren,huisje,boot' && cp.scene.light === 'avond', 'plek bewaard: ' + JSON.stringify(cp && cp.scene));
    await p.context().close();
  }

  /* 3. De bergplaats: na een onderbroken sessie zinkt het kistje; daarna op het beginscherm en bovenhalen */
  {
    const draft = { id: 'd1', startedAt: Date.now() - 3600000, type: 'memory', label: 'gesprek met de buurman', image: '', nc: '', pc: '', emotions: [], body: [], sudStart: 6, sudNow: 5, sudEnd: null, sudHistory: [6, 5], vocStart: null, vocNow: null, vocEnd: null, sets: 1, notes: [], status: 'bezig', heavier: false, audioOnly: false, ffChain: [] };
    const p = await open(Object.assign({}, BASE, { draft, settings: { general: { reveal: false } } }));
    await p.locator('.module.emdr').click();
    await W(p, 'Eerst even afronden'); await B(p, 'Verder');
    await W(p, 'bergplaats');
    const dis = await p.getByRole('button', { name: 'Verder', exact: true }).first().isDisabled();
    check(dis, 'Verder pas na het opbergen');
    await tapL(p, p.locator('[data-kind="fles"]'));
    await p.fill('#g-vword', 'de buurman');
    await tapL(p, p.locator('#g-vclose'));
    await wait(p, 2200);
    await p.screenshot({ path: path.join(SHOTS, 'v16-bergplaats-zinkt.png') });
    await p.waitForSelector('.v-done:not([hidden])', { timeout: 15000 });
    const v = await p.evaluate(() => JSON.parse(localStorage.getItem('deining.vaults') || '[]'));
    check(v.length === 1 && v[0].kind === 'fles' && v[0].word === 'de buurman', 'fles bewaard in de bergplaats');
    await B(p, 'Verder');
    await p.goto(DIST); await p.waitForSelector('.home');
    const vh = await p.locator('#vault-home').textContent();
    check(/fles/.test(vh), 'beginscherm: ' + vh.replace(/\s+/g, ' ').slice(0, 80));
    await p.screenshot({ path: path.join(SHOTS, 'v16-bergplaats-home.png'), fullPage: true });
    await tapL(p, p.locator('[data-vault-open]'));
    await tapL(p, p.locator('.sheet button', { hasText: 'de buurman' }).first());
    await tapL(p, p.locator('.sheet button', { hasText: 'Nu verwerken' }).first());
    await p.waitForSelector('.g-msg', { timeout: 15000 });
    const left = await p.evaluate(() => JSON.parse(localStorage.getItem('deining.vaults') || '[]'));
    check(left.length === 1, 'bovengehaald: het blijft liggen tot het verwerken echt begint (zie v171.js)');
    await p.context().close();
  }

  /* 4. Gamecontroller: afwisselend de zware (links) en lichte (rechts) motor */
  {
    const p = await open(Object.assign({}, BASE, { settings: { general: { reveal: false, pad: true, padStrength: 0.8 } } }), { pad: true });
    await p.locator('.module', { hasText: 'Tot rust komen' }).click();
    await p.locator('.ex', { hasText: 'Overprikkeld' }).click();
    await W(p, 'Even alles zachter'); await B(p, 'Start');
    await p.waitForSelector('#bls.on');
    await wait(p, 6000);
    await p.click('#bls-stop');
    const r = await p.evaluate(() => window.__rumble);
    const sides = r.map((x) => (x.strong > 0 ? 'L' : 'R')).join('');
    check(r.length >= 3 && /^(LR)+L?$|^(RL)+R?$/.test(sides) && r.every((x) => x.type === 'dual-rumble' && Math.max(x.strong, x.weak) === 0.8), 'controller trilt om en om: ' + sides);
    await p.goto(DIST); await p.waitForSelector('.home');
    await p.locator('[data-go="settings"]').first().click();
    await p.locator('[data-tab-sel="general"]').click();
    await p.waitForSelector('#pad-status');
    const st = await p.locator('#pad-status').textContent();
    check(/Xbox/.test(st), 'instellingen zien de controller: ' + st);
    await p.screenshot({ path: path.join(SHOTS, 'v16-voelen-instellingen.png'), fullPage: true });
    await p.context().close();
  }

  await browser.close();
  console.log(errors.length ? '\n' + errors.length + ' fout(en):\n' + errors.join('\n') : '\ngeen fouten');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
