// 1.4.0: extra taak bij alleen geluid, EMDR 2.0-sets, terugblik na een dag en een week, PC-PTSD-5,
// cyclisch zuchten, spierontspanning links/rechts, korte sets bij krachtbron en rustige plek, bewijs-labels.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const SHOTS = path.resolve(__dirname, 'shots');
const errors = [], results = [];
function check(cond, msg) { results.push((cond ? 'ok   ' : 'FOUT ') + msg); if (!cond) errors.push(msg); }
const wait = (p, ms) => p.waitForTimeout(ms);
async function tapL(p, l) { await wait(p, 470); await l.click(); }
const B = (p, name) => tapL(p, p.getByRole('button', { name, exact: true }).first());
const C = (p, text) => tapL(p, p.locator('.choice', { hasText: text }).first());
const W = (p, text, timeout = 15000) => p.locator('.g-msg', { hasText: text }).first().waitFor({ timeout });
const tick = (p, v) => p.locator('.tick[data-v="' + v + '"]').click();
const day = 86400000;
const PC_OK = { at: Date.now(), exposure: false, score: 0 };
const BASE = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, calmPlace: { place: 'een bankje aan het water', word: 'water' } };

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
const store = (p, k) => p.evaluate((key) => JSON.parse(localStorage.getItem('deining.' + key)), k);

/* Van het beginscherm tot de eerste set van het verwerken. */
async function toFirstSet(p, { pcDone = true } = {}) {
  await p.locator('.module.emdr').click();
  await W(p, 'Vink aan'); await B(p, 'Verder');
  if (!pcDone) { await W(p, 'Heb je ooit zoiets meegemaakt'); await C(p, 'Nee'); }
  await W(p, 'ongestoord'); await C(p, 'Ja');
  await W(p, 'Hoe gespannen'); await B(p, 'Verder');
  await W(p, 'Je weet hoe het gaat'); await B(p, 'Verder');
  await W(p, 'rustige plek'); await B(p, 'Verder');
  await C(p, 'Nee, ik ben er klaar voor');
  await C(p, 'Iets wat gebeurd is');
  await W(p, 'Waar gaat het over');
  await p.locator('.chip[data-ex="w1"]').click(); await B(p, 'Verder');
  await C(p, 'Ja');
  await W(p, 'welk moment is nu het naarst'); await B(p, 'Verder');
  await W(p, 'hoort erbij'); await p.locator('.cog-suggest .cog').click(); await B(p, 'Verder');
  await W(p, 'liever over jezelf'); await p.locator('.cog-suggest .cog').click(); await B(p, 'Verder');
  await W(p, 'Hoe waar voelt dat nu'); await B(p, 'Verder');
  await W(p, 'Welke gevoelens'); await B(p, 'Verder');
  await W(p, 'Hoe storend'); await tick(p, 6); await B(p, 'Verder');
  await W(p, 'Waar voel je het'); await B(p, 'Verder');
  await W(p, 'We gaan nu verwerken');
}
const blsText = (p) => p.evaluate(() => ({ instr: document.querySelector('#bls-instr').textContent, meta: document.querySelector('#bls-meta').textContent, word: document.querySelector('#bls-breath').textContent, on: document.querySelector('#bls').classList.contains('on') }));
const barAt = (p) => p.evaluate(() => { const m = /scaleX\(([\d.]+)\)/.exec(document.querySelector('#bls-bar').style.transform || ''); return { t: performance.now(), s: m ? +m[1] : 0 }; });

(async () => {
  require('fs').mkdirSync(SHOTS, { recursive: true });
  browser = await chromium.launch();

  /* 9. Bewijs-labels bij de rustoefeningen, en 6 en 7 in het menu */
  {
    const p = await open(Object.assign({ pcptsd: PC_OK }, BASE));
    await p.locator('.module', { hasText: 'Tot rust komen' }).click();
    await p.waitForSelector('.ex-grid');
    await wait(p, 600);
    const cards = await p.$$eval('.ex', (els) => els.map((e) => [e.dataset.calm, (e.querySelector('.ev') || {}).textContent]));
    check(cards.length === 10, '10 rustoefeningen in het menu');
    const lab = Object.fromEntries(cards);
    check(lab.pmr === 'Goed onderzocht' && lab.zuchten === 'Enig onderzoek' && lab.vlinder === 'Weinig onderzoek' && lab.kracht === 'Weinig onderzoek', 'labels: spierontspanning goed, zuchten enig, vlinder en krachtbron weinig');
    check((await p.locator('.ev-list details').count()) === 10, 'uitklaplijst met bron per oefening');
    await p.locator('.ev-list details[data-ev="zuchten"] summary').click();
    check(await p.locator('.ev-list details[data-ev="zuchten"] a', { hasText: 'Balban' }).isVisible(), 'bron Balban zichtbaar na uitklappen');
    await p.screenshot({ path: path.join(SHOTS, 'v14-menu.png'), fullPage: true });

    /* 6. Cyclisch zuchten */
    await p.locator('.ex[data-calm="zuchten"]').click();
    await W(p, 'Hoeveel spanning'); await B(p, 'Verder');
    await W(p, 'twee keer in'); await B(p, 'Start');
    await p.waitForSelector('#bls.on');
    const words = [];
    for (let i = 0; i < 12; i++) { await wait(p, 450); const w = (await blsText(p)).word; if (words[words.length - 1] !== w) words.push(w); }
    check(words.includes('Adem in') && words.includes('Nog een beetje in') && words.includes('Lang uit') && words.indexOf('Adem in') < words.indexOf('Lang uit'), 'zuchten: in, nog een beetje in, lang uit (' + words.join(' / ') + ')');
    const z = await blsText(p);
    check(/Twee keer in door je neus/.test(z.instr) && /\d:\d\d/.test(z.meta), 'zuchten: instructie en klok (' + z.meta + ')');
    await p.screenshot({ path: path.join(SHOTS, 'v14-zuchten.png') });
    await p.click('#bls-stop');
    await W(p, 'Hoeveel spanning voel je nu'); await B(p, 'Verder');
    await W(p, 'twee keer in, lang uit'); await B(p, 'Afronden');
    await p.waitForSelector('.calm-menu', { timeout: 20000 });
    const jz = (await store(p, 'journal'))[0];
    check(jz.ex === 'zuchten', 'zuchten in het logboek');

    /* 7. Spierontspanning links en rechts */
    await wait(p, 600);
    await p.locator('.ex[data-calm="pmr"]').click();
    await W(p, 'Hoeveel spanning'); await B(p, 'Verder');
    await W(p, 'helft van je kracht'); await B(p, 'Start');
    await p.waitForSelector('#bls.on');
    const seen = [];
    for (let i = 0; i < 26; i++) { await wait(p, 500); const t = await blsText(p); const k = t.word + ' | ' + t.instr; if (seen[seen.length - 1] !== k) seen.push(k); }
    const all = seen.join(' // ');
    check(/Linkerhand/.test(all) && /Span aan … 3/.test(all) && /Laat los/.test(all), 'spierontspanning: linkerhand, aanspannen met tellen, loslaten');
    check(/Rechterhand/.test(all) || seen.length > 5, 'spierontspanning loopt door naar de volgende stap');
    await p.screenshot({ path: path.join(SHOTS, 'v14-pmr.png') });
    await p.click('#bls-pause');
    const w1 = (await blsText(p)).word; await wait(p, 1500);
    check((await blsText(p)).word === w1, 'pauze houdt de oefening stil');
    await p.click('#bls-stop');
    await W(p, 'Hoeveel spanning voel je nu'); await B(p, 'Verder');
    await B(p, 'Afronden');
    await p.waitForSelector('.calm-menu', { timeout: 20000 });

    /* 8. Rustige plek: korte sets en de vraag of het beeld even helder bleef; vager -> zonder stimulatie */
    await wait(p, 600);
    await p.locator('.ex[data-calm="plek"]').click();
    await W(p, 'Je rustige plek'); await B(p, 'Beginnen');
    await W(p, 'Welke plek'); await B(p, 'Verder'); await W(p, 'beetje zien'); await B(p, 'Liever niet');
    await W(p, 'Ga er in gedachten'); await B(p, 'Ik ben er');
    await W(p, 'Welk gevoel'); await B(p, 'Verder');
    await W(p, 'Waar voel je dat'); await B(p, 'Verder');
    await W(p, 'korte, langzame set'); await B(p, 'Start');
    await p.waitForSelector('#bls.on');
    await wait(p, 1500);
    const ps = await blsText(p);
    const a = await barAt(p); await wait(p, 1500); const b = await barAt(p);
    const dur = (b.t - a.t) / 1000 / Math.max(1e-6, b.s - a.s);
    check(/Korte set/.test(ps.meta) && dur > 4.5 && dur < 8, 'rustige plek: korte set van 3 keer heen en weer, 1.5.0 (' + dur.toFixed(1) + ' s bij 60 per minuut)');
    await p.click('#bls-stop');
    await W(p, 'Even helder, of helderder');
    await C(p, 'Vager');
    await W(p, 'stoppen we met de stimulatie');
    check(true, 'vager: verder zonder licht en tonen');
    await B(p, 'Verder');
    await W(p, 'Welk woord'); await B(p, 'Verder');
    await W(p, 'Zeg het woord');
    check((await p.getByRole('button', { name: 'Start', exact: true }).count()) === 0, 'sleutelwoord daarna ook zonder set');
    await p.context().close();
  }

  /* 5. PC-PTSD-5: bij 3 keer ja geen zelf-verwerken */
  {
    const p = await open(BASE, { width: 390, height: 844 });
    await p.locator('.module.emdr').click();
    await W(p, 'Vink aan'); await B(p, 'Verder');
    await W(p, 'Heb je ooit zoiets meegemaakt');
    await p.screenshot({ path: path.join(SHOTS, 'v14-pcptsd.png') });
    await C(p, 'Ja');
    for (const ans of ['Ja', 'Ja', 'Nee', 'Ja', 'Nee']) { await W(p, 'afgelopen maand'); await C(p, ans); }
    await W(p, 'geen diagnose');
    const pc = await store(p, 'pcptsd');
    check(pc.score === 3 && pc.exposure === true, 'PC-PTSD-5: score 3 bewaard');
    check(await p.getByRole('button', { name: 'Tot rust komen', exact: true }).isVisible(), 'doorverwijzing met de rustige oefeningen als alternatief');
    await B(p, 'Naar het begin');
    await p.waitForSelector('.home', { timeout: 15000 });
    /* Een positieve screening vraagt de volgende keer opnieuw */
    await wait(p, 500);
    await p.locator('.module.emdr').click();
    await W(p, 'Vink aan'); await B(p, 'Verder');
    await W(p, 'Heb je ooit zoiets meegemaakt');
    check(true, 'na een positieve uitslag worden de vragen opnieuw gesteld');
    await C(p, 'Nee');
    await W(p, 'ongestoord');
    check((await store(p, 'pcptsd')).score === 0, 'geen schokkende gebeurtenis: gewoon verder');
    await p.context().close();
  }

  /* 1. Extra taak bij alleen geluid, en 2. EMDR 2.0-sets */
  {
    const p = await open(Object.assign({ pcptsd: PC_OK, settings: { process: { mode: 'none', cycles: 12, countdown: 0, emdr2: true, bpm: 120 }, general: { reveal: false } } }, BASE));
    await toFirstSet(p);
    const intro = await p.locator('.g-msg').last().textContent();
    check(/30 seconden/.test(intro) && /toon hoger/.test(intro), 'uitleg vooraf over 30 seconden en de extra taak');
    await B(p, 'Start');
    await p.waitForSelector('#bls-count:not([hidden])', { timeout: 5000 });
    check(/naarste moment zo scherp/.test((await blsText(p)).instr), 'EMDR 2.0: tijdens het aftellen het naarste moment scherp voor je halen');
    await p.waitForSelector('#bls-count[hidden]', { state: 'attached', timeout: 8000 });
    await wait(p, 1500);
    const t1 = await blsText(p);
    check(/met taak/.test(t1.meta) && /Tik bij een hogere toon/.test(t1.instr), 'set met taak: ' + t1.meta);
    const a = await barAt(p); await wait(p, 2000); const b = await barAt(p);
    const dur = (b.t - a.t) / 1000 / Math.max(1e-6, b.s - a.s);
    check(dur > 26 && dur < 34, 'EMDR 2.0: set van ongeveer 30 seconden (' + dur.toFixed(1) + ' s)');
    await p.keyboard.press('Space');
    await wait(p, 120);
    const tapOn = await p.evaluate(() => document.querySelector('#bls-tap').classList.contains('on'));
    check(tapOn && (await blsText(p)).on, 'spatiebalk telt als tik en stopt de set niet');
    await p.mouse.click(600, 400);
    await wait(p, 300);
    check((await blsText(p)).on, 'tik op het scherm stopt de set ook niet');
    await p.screenshot({ path: path.join(SHOTS, 'v14-taak.png') });
    await p.keyboard.press('Escape');
    await W(p, 'Er komt iets anders op').catch(() => {});
    await p.locator('.choice', { hasText: 'Er komt iets anders op' }).waitFor();
    const d = await store(p, 'draft');
    check(d.taskStats && d.taskStats.falseAlarms >= 1, 'tikken worden bijgehouden (' + JSON.stringify(d.taskStats) + ')');
    await p.context().close();
  }

  /* 1. Met beeld: de taak als keuze als het vastzit */
  {
    const p = await open(Object.assign({ pcptsd: PC_OK, settings: { process: { cycles: 4, countdown: 0 }, general: { reveal: false } } }, BASE), { width: 390, height: 844 });
    await toFirstSet(p);
    check(!/toon hoger/.test(await p.locator('.g-msg').last().textContent()), 'met beeld geen taak vooraf');
    await B(p, 'Start');
    for (let i = 0; i < 2; i++) {
      await p.waitForSelector('#bls.on'); await wait(p, 900);
      check(!/met taak/.test((await blsText(p)).meta), 'set ' + (i + 1) + ' zonder taak');
      await p.click('#bls-stop');
      await C(p, 'Het blijft hetzelfde');
    }
    await W(p, 'Wat wil je proberen');
    await C(p, 'Een extra taak erbij');
    await W(p, 'iets extra’s te doen'); await B(p, 'Start');
    await p.waitForSelector('#bls.on'); await wait(p, 900);
    check(/met taak/.test((await blsText(p)).meta), 'na de keuze: set met taak');
    await p.click('#bls-stop');
    await p.context().close();
  }

  /* 4. Terugblik na een dag (met vervolgsessie) en na een week */
  {
    const now = Date.now();
    const J = [{ id: 'd1', kind: 'emdr', type: 'herinnering', label: 'ruzie bij de kassa', image: 'de kassa', nc: 'Ik schiet tekort', pc: 'Ik ben goed genoeg', sudStart: 6, sudEnd: 1, sets: 8, status: 'afgerond', startedAt: now - day - 2 * 3600000, endedAt: now - day - 3600000 }];
    const p = await open(Object.assign({ pcptsd: PC_OK, journal: J, settings: { process: { cycles: 4, countdown: 0 }, general: { reveal: false } } }, BASE));
    await p.waitForSelector('#fu');
    check(/Gisteren werkte je aan ruzie bij de kassa/.test(await p.locator('#fu').textContent()), 'terugblik op het beginscherm, de dag erna');
    await p.screenshot({ path: path.join(SHOTS, 'v14-terugblik.png') });
    await p.locator('#fu [data-fu="4"]').click();
    check(/weer wat opgelopen/.test(await p.locator('#fu').textContent()), 'opgelopen: vervolgsessie voorgesteld');
    check((await store(p, 'journal'))[0].fu1 === 4, 'cijfer na een dag in het logboek');
    await p.locator('[data-fu-go]').click();
    await W(p, 'Vink aan');
    check((await p.locator('.g-msg', { hasText: 'Terugblik' }).count()) === 0, 'het cijfer wordt niet nog eens gevraagd');
    await B(p, 'Verder');
    await W(p, 'ongestoord'); await C(p, 'Ja');
    await W(p, 'Hoe gespannen'); await B(p, 'Verder');
    await W(p, 'Je weet hoe het gaat'); await B(p, 'Verder');
    await W(p, 'rustige plek'); await B(p, 'Verder');
    await C(p, 'Nee, ik ben er klaar voor');
    await W(p, 'We gaan verder met ruzie bij de kassa');
    check(true, 'vervolgsessie gaat verder met hetzelfde voorval');
    await p.context().close();

    const J2 = [{ id: 'w1', kind: 'emdr', type: 'herinnering', label: 'lastig telefoontje', sudStart: 5, sudEnd: 0, sets: 6, status: 'afgerond', startedAt: now - 8 * day, endedAt: now - 8 * day + 1800000, fu1: 0 }];
    const q = await open(Object.assign({ pcptsd: PC_OK, journal: J2 }, BASE));
    await q.waitForSelector('#fu');
    check(/Een week geleden werkte je aan lastig telefoontje/.test(await q.locator('#fu').textContent()), 'terugblik na een week');
    await q.locator('#fu [data-fu="0"]').click();
    check(/rustig gebleven/.test(await q.locator('#fu').textContent()), 'rustig gebleven: geen vervolgsessie');
    const e = (await store(q, 'journal'))[0];
    check(e.fu7 === 0, 'cijfer na een week in het logboek');
    await q.reload(); await q.waitForSelector('.home'); await wait(q, 300);
    check((await q.locator('#fu').count()) === 0, 'daarna geen terugblik meer');
    await q.locator('.tool[data-go="journal"]').click();
    await q.waitForSelector('.page.journal');
    await q.locator('.j-item details summary').first().click();
    check(/Na een week/.test(await q.locator('.j-item dl').first().textContent()), 'logboek toont de terugblik');
    await q.context().close();

    const J3 = [{ id: 'n1', kind: 'emdr', label: 'iets', sudStart: 5, sudEnd: 0, status: 'afgerond', startedAt: now - 3600000, endedAt: now - 1800000 }];
    const r = await open(Object.assign({ pcptsd: PC_OK, journal: J3 }, BASE));
    await wait(r, 300);
    check((await r.locator('#fu').count()) === 0, 'op de dag zelf nog geen terugblik');
    await r.context().close();
  }

  /* Instellingen en hulp */
  {
    const p = await open(Object.assign({ pcptsd: PC_OK }, BASE));
    await p.locator('.tool[data-go="settings"]').click();
    await p.waitForSelector('.page.settings');
    await wait(p, 400);
    check(await p.locator('[data-switch="toneTask"]').count() === 1 && await p.locator('[data-switch="emdr2"]').count() === 1, 'twee nieuwe schakelaars bij Verwerken');
    check((await p.locator('[data-switch="toneTask"]').getAttribute('aria-checked')) === 'true' && (await p.locator('[data-switch="emdr2"]').getAttribute('aria-checked')) === 'false', 'taak standaard aan, EMDR 2.0 standaard uit');
    await p.click('#tab-calm'); await wait(p, 300);
    check(await p.locator('[data-switch="emdr2"]').count() === 0, 'niet bij Tot rust komen');
    await p.click('.back'); await p.waitForSelector('.home'); await wait(p, 500);
    await p.locator('.tool[data-go="help"]').click();
    await p.waitForSelector('.page.help');
    const h = await p.locator('.page.help').textContent();
    check(/PC-PTSD-5/.test(h) && /Matthijssen/.test(h) && /Hornsveld/.test(h) && /Hoe goed is het onderzocht/.test(h), 'bronnen en bewijslijst op de hulppagina');
    await p.context().close();
  }

  console.log(results.join('\n'));
  console.log(errors.length ? 'FOUTEN: ' + errors.join(' | ') : 'geen fouten');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); console.log(results.join('\n')); process.exit(1); });
