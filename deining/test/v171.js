// 1.7.1: één proef per herstelde fout. ONLY=1,2 draait losse proeven; DIST=<pad> test een andere build.
// De meeste proeven lopen met een versnelde klok (tien keer), zodat hele sessies kort duren.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const DIST = 'file://' + path.resolve(process.env.DIST || path.join(__dirname, '../dist/test.html'));
const SHOTS = path.resolve(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const DAY = 86400000;
const BASE = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, seaHint: 3, calmPlace: { place: 'een bankje', word: 'water' }, settings: { calm: { cycles: 4, countdown: 0 }, process: { cycles: 4, countdown: 0 }, general: { reveal: false } }, pcptsd: { at: Date.now(), exposure: false, score: 0 } };
const FAST = () => {
  delete window.AudioContext; delete window.webkitAudioContext;
  const S = 10, pn = performance.now.bind(performance), st = setTimeout.bind(window), si = setInterval.bind(window), raf = requestAnimationFrame.bind(window);
  performance.now = () => pn() * S;
  window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / S, ...a);
  window.setInterval = (f, ms, ...a) => si(f, Math.max(4, (ms || 0) / S), ...a);
  window.requestAnimationFrame = (f) => raf((t) => f(t * S));
  const dn = Date.now; window.__off = 0; Date.now = () => dn() + window.__off;
};
function check(c, m) { if (!c) throw new Error(m); }
const em = (id, ago, label, o) => Object.assign({ id, kind: 'emdr', type: 'herinnering', label, nc: 'nc ' + id, pc: 'pc', sudStart: 6, sudEnd: 0, sets: 5, status: 'afgerond', startedAt: Date.now() - ago * DAY - 3600000, endedAt: Date.now() - ago * DAY, root: id, notes: [], emotions: [], body: [], reeval: 0, fu1: 0, fu7: 0 }, o);
const draft = (o) => Object.assign({ id: 'oud1', startedAt: Date.now() - 3 * DAY, type: 'herinnering', label: 'gesprek met de buurman', image: '', nc: 'x', pc: 'y', emotions: [], body: [], sudStart: 6, sudNow: 5, sudEnd: null, sudHistory: [{ t: Date.now() - 3 * DAY + 600000, v: 6 }], sets: 2, notes: [], status: 'bezig', ffChain: [] }, o);

const msg = (p) => p.evaluate(() => (document.querySelector('.g-msg') || {}).textContent || '');
const W = (p, t) => p.locator('.g-msg', { hasText: t }).first().waitFor({ timeout: 8000 });
const tap = async (p, l) => { await p.waitForTimeout(60); await l.click(); };
const B = (p, n) => tap(p, p.locator('.s-actions').getByRole('button', { name: n, exact: true }));
const C = (p, t) => tap(p, p.locator('.choice', { hasText: t }).first());
const S = (p, t) => p.locator('#sheet.on .btn', { hasText: t }).first().click();
const tick = (p, v) => p.locator('.tick[data-v="' + v + '"]').click();
const store = (p, k) => p.evaluate((x) => JSON.parse(localStorage.getItem('deining.' + x) || 'null'), k);
/* Loopt de sessie door tot een tekst verschijnt. rules: [[tekst, actie]]; anders de eerste keuze of de hoofdknop. */
async function until(p, stop, rules = [], max = 220) {
  for (let i = 0; i < max; i++) {
    const s = await p.evaluate(() => { const b = document.querySelector('#bls'); return !b.hidden ? (b.classList.contains('on') ? 'BLS' : '') : (document.querySelector('.g-msg') || {}).textContent || ''; });
    if (s === 'BLS') { await p.evaluate(() => document.querySelector('#bls-stop').click()); await p.waitForTimeout(30); continue; }
    if (!s) { await p.waitForTimeout(30); continue; }
    if (s.includes(stop)) return;
    await p.waitForTimeout(50);
    const r = rules.find(([t]) => s.includes(t));
    if (r) { await r[1](p); await p.waitForTimeout(20); continue; }
    await p.evaluate(() => {
      const f = document.querySelector('#g-text'); if (f && !f.value) { f.value = 'iets'; f.dispatchEvent(new Event('input', { bubbles: true })); }
      const v = document.querySelector('#g-vclose'); if (v && !v.hidden) { v.click(); return; }
      const cog = document.querySelector('.cog'); if (cog && !document.querySelector('.cog[aria-pressed="true"]')) cog.click();
      const c = document.querySelector('.choice') || document.querySelector('.s-actions .primary:not(:disabled)');
      if (c) c.click();
    });
    await p.waitForTimeout(20);
  }
  throw new Error('kwam niet bij "' + stop + '", wel: ' + (await msg(p)).slice(0, 120));
}
const start = (p) => p.locator('.module.emdr').click();

const T = {
  1: ['een halve sessie gaat niet verloren als je stopt bij het afronden ervan', async (open) => {
    for (const how of ['Direct stoppen', 'Zorgvuldig afsluiten']) {
      const p = await open({ draft: draft() });
      await start(p); await W(p, 'Eerst even afronden');
      await p.click('#s-close'); await S(p, how);
      if (how !== 'Direct stoppen') { await W(p, 'Prima'); await B(p, 'Naar het begin'); }
      await p.waitForSelector('.home');
      const d = await store(p, 'draft');
      check(d && d.id === 'oud1', how + ': de halve sessie is weg');
      await start(p); await until(p, 'Vink aan', [['Terugblik', (q) => B(q, 'Overslaan')]]);
      const j = await store(p, 'journal');
      check(j.length === 1 && j[0].status === 'niet afgerond' && Date.now() - j[0].endedAt > 2 * DAY, 'in het logboek, met de dag van toen');
    }
  }],
  2: ['na een pauze staan je antwoorden er nog, ook bij de veiligheidsvragen', async (open) => {
    const p = await open({});
    const pause = async () => { await p.click('#s-pause'); await S(p, 'Even ademen'); await W(p, 'Even pauze'); await B(p, 'Klaar'); };
    await start(p); await W(p, 'Vink aan');
    await p.check('#chk-suicide'); await pause(); await W(p, 'Vink aan');
    check(await p.isChecked('#chk-suicide'), 'het vinkje bij gedachten aan de dood is weg');
    await B(p, 'Verder'); await W(p, 'niet alleen'); await B(p, 'Naar het begin'); await p.waitForSelector('.home');
    await start(p); await until(p, 'Waar gaat het over');
    await p.fill('#g-text', 'mijn eigen woorden'); await pause(); await W(p, 'Waar gaat het over');
    check(await p.inputValue('#g-text') === 'mijn eigen woorden', 'tekst weg na pauze');
    await until(p, 'Welke gevoelens');
    await p.fill('#g-other', 'Heimwee'); await B(p, 'Verder'); await W(p, 'Hoe storend');
    await tick(p, 7); await pause(); await W(p, 'Hoe storend');
    check(await p.inputValue('#g-scale') === '7', 'cijfer weg na pauze');
    await B(p, 'Vorige'); await W(p, 'Welke gevoelens');
    check(await p.inputValue('#g-other') === 'Heimwee', 'eigen gevoel niet meer te zien of aan te passen');
    await p.fill('#g-other', 'Spijt'); await until(p, 'We gaan nu verwerken');
    check((await store(p, 'draft')).emotions.join() === 'Spijt', 'oud gevoel bleef staan');
  }],
  3: ['alleen geluid geldt ook in de pauze (epilepsie)', async (open) => {
    const p = await open({});
    await start(p); await W(p, 'Vink aan'); await p.check('#chk-licht'); await B(p, 'Verder');
    await C(p, 'Alleen geluid'); await until(p, 'Hoe gespannen');
    await p.click('#s-pause'); await S(p, 'rustige plek'); await W(p, 'Ga naar je rustige plek'); await B(p, 'Start');
    await p.waitForSelector('#bls.on');
    check(await p.evaluate(() => document.querySelector('#bls').classList.contains('eyes-closed')), 'bewegend licht in de pauze');
    await p.click('#bls-stop');
    await until(p, 'We gaan nu verwerken'); await p.click('#s-close'); await S(p, 'Zorgvuldig');
    await until(p, 'Ga nu naar je rustige plek');
    check(!/het licht|the light/.test(await msg(p)) && /tonen|tones/.test(await msg(p)), 'tekst vraagt om een licht dat er niet is: ' + await msg(p));
  }],
  4: ['een plek waar iets naars bij opkomt vervangt je rustige plek niet', async (open) => {
    const p = await open({});
    await p.click('[data-go="calm"]'); await p.click('[data-calm="plek"]');
    await until(p, 'Welke plek'); await p.fill('#g-text', 'het oude huis'); await B(p, 'Verder');
    await W(p, 'een beetje zien'); await p.click('[data-item="huisje"]'); await B(p, 'Verder');
    await until(p, 'Hoe is het beeld'); await C(p, 'iets naars'); await C(p, 'Stoppen'); await p.waitForSelector('.calm-menu');
    const c = await store(p, 'calmPlace');
    check(c.place === 'een bankje' && c.word === 'water', 'bewaard: ' + JSON.stringify(c));
    await p.click('[data-calm="plek"]'); await until(p, 'Welke plek'); await p.fill('#g-text', 'de $& duinen'); await B(p, 'Verder');
    await W(p, 'een beetje zien'); await p.click('[data-item="duin"]'); await B(p, 'Verder');
    await until(p, 'is bewaard', [['Hoe is het beeld', (q) => C(q, 'Vager')], ['Zonder licht', async (q) => { check((await msg(q)).includes('de $& duinen'), 'plek verkeerd ingevuld'); await B(q, 'Verder'); }]]);
    const d = await store(p, 'calmPlace');
    check(d.place === 'de $& duinen' && d.scene.items.join() === 'duin', 'nieuwe plek wel bewaard');
  }],
  5: ['bovengehaald, maar niet verwerkt: het blijft in de bergplaats', async (open) => {
    const p = await open({ vaults: [{ id: 'v1', at: 5, kind: 'fles', word: 'de buurman' }] });
    const haal = async () => { await p.click('[data-vault-open]'); await S(p, 'de buurman'); await S(p, 'Nu verwerken'); await W(p, 'Vink aan'); };
    await haal(); await p.check('#chk-middelen'); await B(p, 'Verder'); await W(p, 'ander moment'); await B(p, 'Naar het begin');
    await p.waitForSelector('.home');
    check((await store(p, 'vaults')).length === 1, 'weg na een stop bij de vragen vooraf');
    await haal(); await until(p, 'We gaan nu verwerken');
    check((await store(p, 'vaults')).length === 0 && (await store(p, 'draft')).label === 'de buurman', 'bij het verwerken wel uit de bergplaats');
  }],
  6: ['van herinnering naar flashforward: niets van de herinnering blijft hangen', async (open) => {
    const p = await open({});
    await start(p); await until(p, 'Hoe storend');
    for (let i = 0; i < 9 && !/Waar wil je aan/.test(await msg(p)); i++) { const b = p.locator('.s-actions .btn', { hasText: 'Vorige' }); await tap(p, b); await p.waitForTimeout(40); }
    await C(p, 'tegen opzie');
    await until(p, 'We gaan nu verwerken');
    const d = await store(p, 'draft');
    check(d.type === 'flashforward' && !d.pc && d.nc === 'Ik ben machteloos' && d.vocStart == null /* 1.8.0: vaste gedachte bij een flashforward */, 'oude gedachten: ' + d.nc + ' / ' + d.pc + ' / ' + d.vocStart);
  }],
  7: ['nog één set is echt nog één set', async (open) => {
    const p = await open({});
    await start(p); await until(p, 'We gaan nu verwerken'); await p.evaluate(() => { window.__off = 66 * 60000; });
    await B(p, 'Start'); await W(p, 'meer dan een uur'); await B(p, 'Nog één set');
    await until(p, 'laatste set', [['minuten bezig', () => { throw new Error('na 65 minuten nog de melding van 45'); }]], 12);
    await B(p, 'Afsluiten'); await W(p, 'Zorgvuldig afsluiten');
  }],
  8: ['reservekopie vervangen ruimt ook een halve sessie op, en vraagt altijd door', async (open) => {
    const f = path.join(SHOTS, 'v171-kopie.json');
    fs.writeFileSync(f, JSON.stringify({ app: 'deining', v: 1, at: 1, data: { journal: [em('k1', 40, 'uit de kopie')] } }));
    const p = await open({ draft: draft() });
    await p.click('.tool[data-go="settings"]'); await p.click('#tab-general');
    await p.setInputFiles('#bk-file', f); await S(p, 'Vervangen'); await p.locator('#sheet.on', { hasText: 'Alles hier vervangen' }).waitFor(); await S(p, 'Vervangen');
    await p.waitForFunction(() => /teruggezet/.test(document.querySelector('#bk-msg').textContent));
    check(await store(p, 'draft') === null && (await store(p, 'journal')).length === 1, 'halve sessie staat er nog');
    fs.unlinkSync(f);
  }],
  9: ['opslag vol: wat je net deed, blijft in deze sessie zichtbaar', async (open) => {
    const p = await open({ journal: [em('a1', 3, 'eerder')] });
    await p.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'deining.journal') throw new DOMException('vol', 'QuotaExceededError'); return o.call(this, k, v); }; });
    await p.click('[data-calm="prikkels"]'); await until(p, 'Hoe is het nu'); await C(p, 'Het gaat beter');
    await p.waitForSelector('.calm-menu'); await p.click('.back'); await p.waitForSelector('.home'); await p.click('.tool[data-go="journal"]'); await p.waitForSelector('.page.journal');
    check(await p.locator('.j-item').count() === 2, 'nieuw item ontbreekt');
  }],
  10: ['scherm blijft ook aan nadat je even weg was', async (open) => {
    const p = await open({}, { init: () => {
      window.__wl = { n: 0, on: 0 }; let hid = false;
      Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.__wl.n++; window.__wl.on++; const l = new EventTarget(); let open = true; l.release = async () => { if (open) { open = false; window.__wl.on--; l.dispatchEvent(new Event('release')); } }; window.__wl.last = l; return l; } } });
      Object.defineProperty(document, 'hidden', { get: () => hid });
      window.__hide = async (h) => { hid = h; if (h) await window.__wl.last.release(); document.dispatchEvent(new Event('visibilitychange')); };
    } });
    await p.click('[data-calm="prikkels"]'); await W(p, 'zachter'); await B(p, 'Start'); await p.waitForSelector('#bls.on');
    await p.evaluate(() => window.__hide(true)); await p.evaluate(() => window.__hide(false)); await p.waitForTimeout(50);
    check(await p.evaluate(() => window.__wl.on) === 1, 'slot niet opnieuw gevraagd');
    await p.click('#bls-stop'); await C(p, 'Het gaat beter'); await p.waitForSelector('.calm-menu'); await p.waitForTimeout(50);
    check(await p.evaluate(() => window.__wl.on) === 0, 'slot blijft hangen na de oefening');
  }],
  11: ['pauze tijdens het aftellen wacht echt', async (open) => {
    const p = await open({ settings: { process: { cycles: 4, countdown: 3 } } }, { slow: true });
    await p.click('.tool[data-go="settings"]'); await p.waitForSelector('#pv-try');
    /* een echte set met aftellen: via het verwerken */
    await p.click('.back'); await p.waitForSelector('.home'); await start(p); await until(p, 'We gaan nu verwerken', [], 400);
    await p.waitForTimeout(500); await B(p, 'Start'); await p.waitForSelector('#bls-count:not([hidden])');
    await p.click('#bls-pause'); await p.waitForTimeout(3200);
    check(await p.isVisible('#bls-count') && await p.isVisible('#bls-paused'), 'de set begon toch');
    await p.click('#bls-pause'); await p.waitForFunction(() => document.querySelector('#bls-count').hidden && !document.querySelector('#bls').hidden, null, { timeout: 4000 });
    await W(p, /\S/); await p.waitForFunction(() => document.querySelector('#bls').hidden, null, { timeout: 9000 });
  }],
  12: ['valt het geluid weg tijdens een set, dan loopt het licht door', async (open) => {
    const p = await open({}, { slow: true, init: () => { const A = window.AudioContext; window.__ac = []; window.AudioContext = class extends A { constructor(...a) { super(...a); window.__ac.push(this); } }; } });
    await p.click('.tool[data-go="settings"]'); await p.waitForSelector('#pv-try'); await p.click('#pv-try'); await p.waitForSelector('#bls.on'); await p.waitForTimeout(1500);
    await p.evaluate(() => Promise.all(window.__ac.map((a) => a.suspend())));
    await p.waitForFunction(() => document.querySelector('#bls').hidden, null, { timeout: 9000 });
  }],
  13: ['na het laatste cijfer is stoppen gewoon afgerond, en afsluiten begint niet opnieuw', async (open) => {
    const zero = [['Hoe storend voelt het nu', async (q) => { await tick(q, 0); await B(q, 'Verder'); }], ['merk je nu', (q) => C(q, 'rustiger')], ['Hoe waar voelen', async (q) => { await tick(q, 7); await B(q, 'Verder'); }]];
    const go = [['We gaan nu verwerken', (q) => B(q, 'Start')], ['Hoe storend is het nu', async (q) => { await tick(q, 0); await B(q, 'Verder'); }]];
    const after = ['Wat komt', 'Wat valt', 'Wat is er nu?', 'Wat merk'].map((t) => [t, (q) => C(q, 'rustiger')]);
    const p = await open({});
    await start(p); await until(p, 'We gaan nu verwerken'); await until(p, 'meest positieve', zero.concat(after, go), 400);
    await p.click('#s-close'); check(await p.locator('#sheet.on', { hasText: 'al aan het afsluiten' }).count() === 1, 'biedt opnieuw afsluiten aan');
    await S(p, 'Direct stoppen'); await p.waitForSelector('.home');
    const j = (await store(p, 'journal'))[0];
    check(j.status === 'afgerond' && j.sudEnd === 0, 'status ' + j.status);
    const q = await open({ draft: draft({ done: true, sudEnd: 1 }) });
    await start(q); await q.waitForSelector('.g-msg'); await q.waitForTimeout(100);
    check((await store(q, 'journal'))[0].status === 'afgerond' && !/Eerst even afronden/.test(await msg(q)), 'app dicht na het laatste cijfer: toch nog afronden');
    const r = await open({});
    await start(r); await until(r, 'We gaan nu verwerken'); await r.click('#s-close'); await S(r, 'Zorgvuldig'); await until(r, 'Is het opgeborgen');
    await r.click('#s-pause'); check(await r.locator('#sheet.on .btn', { hasText: 'Afsluiten voor nu' }).count() === 0, 'afsluiten terwijl je al afsluit'); await S(r, 'Verder');
    await until(r, 'Tot de volgende keer'); check((await store(r, 'vaults')).length === 1, 'dubbel in de bergplaats');
  }],
  14: ['terugblik en wachter kijken naar de laatste sessie en het laatste cijfer', async (open) => {
    const p = await open({ journal: [em('b2', 6, 'de klacht', { root: 'b1', fu7: null, fu1: 0 }), em('b1', 8, 'de klacht', { fu7: null, fu1: 3 })] });
    check(await p.locator('#fu').count() === 0, 'vraagt nog naar de eerste sessie');
    const q = await open({ journal: [em('c1', 1, 'de klacht', { sudEnd: 5, fu1: null, fu7: null, reeval: null })] });
    await q.locator('[data-fu="5"]').click(); check(!/Fijn/.test(await q.innerText('#fu')), 'zegt "Fijn" bij een 5');
    const now = Date.now();
    const s = (id, ago, o) => em(id, ago, 'het overleg', Object.assign({ root: 's1', sudEnd: 1, fu7: null }, o));
    const r = await open({ journal: [s('s3', 2, { fu1: 1, fu1At: now - DAY, reeval: null }), s('s2', 12, { fu1: 1, fu1At: now - 11 * DAY, reeval: 7, reevalAt: now - 2 * DAY }), s('s1', 22, { fu1: 1, fu1At: now - 21 * DAY, reeval: 6, reevalAt: now - 12 * DAY })] });
    check(await r.locator('#watch').count() === 1 && /weer op/.test(await r.innerText('#watch')), 'de wachter mist dat het steeds weer oploopt');
  }],
  15: ['een datum die al geweest is wordt niet bewaard', async (open) => {
    const p = await open({ journal: [em('f1', 3, 'het examen', { type: 'flashforward', eventAt: new Date(Date.now() - DAY).toLocaleDateString('sv') })] });
    await p.locator('[data-rl="niet"]').click(); await p.fill('#rl-date', '2020-01-01'); await p.locator('[data-rl-date]').click(); await p.waitForTimeout(50);
    check((await store(p, 'journal'))[0].eventAt > '2026', 'oude datum bewaard');
  }],
  16: ['snel na elkaar tikken: een sessie die net begon wordt niet weggeveegd', async (open) => {
    const p = await open({}, { slow: true });
    await p.evaluate(() => { document.querySelector('[data-go="calm"]').click(); document.querySelector('[data-start="emdr"]').click(); });
    await p.waitForTimeout(700);
    check(await p.locator('.session').count() === 1, 'sessie weg');
    await W(p, 'Vink aan');
  }],
  17: ['blijft er steeds iets naars opkomen, dan sluit de sessie zorgvuldig af', async (open) => {
    const p = await open({});
    await start(p); await until(p, 'We gaan nu verwerken');
    await until(p, 'Er blijft iets opkomen', [['Hoe storend voelt het nu', async (q) => { await tick(q, 0); await B(q, 'Verder'); }], ['Hoe waar voelen', (q) => B(q, 'Er komt iets naars op')]].concat(['Wat komt', 'Wat valt', 'Wat is er nu?', 'Wat merk'].map((t) => [t, (q) => C(q, 'rustiger')])), 400);
    await B(p, 'Afsluiten'); await W(p, 'Zorgvuldig afsluiten');
  }]
};

(async () => {
  const only = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(T);
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  let bad = 0;
  const queue = only.slice();
  await Promise.all([0, 1, 2].map(async () => {
    for (let k; (k = queue.shift());) {
      const errs = [], ctxs = [];
      const open = async (seed, o = {}) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
        ctxs.push(ctx);
        if (!o.slow) await ctx.addInitScript(FAST);
        if (o.init) await ctx.addInitScript(o.init);
        await ctx.addInitScript((d) => { if (!sessionStorage.s) { sessionStorage.s = 1; for (const [a, b] of Object.entries(d)) if (b != null) localStorage.setItem('deining.' + a, JSON.stringify(b)); } }, Object.assign({}, BASE, seed));
        const p = await ctx.newPage();
        p.setDefaultTimeout(8000);
        p.on('pageerror', (e) => errs.push(e.message));
        await p.goto(DIST); await p.waitForSelector('.home');
        return p;
      };
      let e1 = '';
      try { await T[k][1](open); if (errs.length) e1 = 'fout in de pagina: ' + errs[0]; } catch (e) { e1 = e.message.split('\n')[0]; }
      if (e1) bad++;
      console.log((e1 ? 'FAIL ' : 'PASS ') + k + ' ' + T[k][0] + (e1 ? ': ' + e1 : ''));
      for (const c of ctxs) await c.close();
    }
  }));
  await browser.close();
  console.log(bad ? bad + ' FOUT' : 'Alles goed');
  process.exit(bad ? 1 : 0);
})();
