// Bugronde: routes die de andere tests niet raken. Elk scenario los, met PASS/FAIL.
const { chromium } = require('playwright');
const path = require('path');

/* 1.6.0: de bergplaats is een klein ritueel: dichtdoen, laten zakken, dan pas Verder. */
async function VESSEL(p) { await p.waitForSelector('#g-vclose'); await p.waitForTimeout(470); await p.click('#g-vclose'); await p.waitForSelector('.v-done:not([hidden])', { timeout: 15000 }); }
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const OUT = path.resolve(__dirname, 'shots');
const FAST = { calm: { cycles: 4, countdown: 0 }, process: { cycles: 4, countdown: 0 }, general: { reveal: false } };
const SEED = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, calmPlace: { place: 'een bankje aan het water', word: 'water' }, settings: FAST };

const wait = (p, ms) => p.waitForTimeout(ms);
async function tapL(p, l) { await wait(p, 470); await l.click(); }
const B = (p, name) => tapL(p, p.getByRole('button', { name, exact: true }).first());
const C = (p, text) => tapL(p, p.locator('.choice', { hasText: text }).first());
const W = (p, text, timeout = 15000) => p.locator('.g-msg', { hasText: text }).first().waitFor({ timeout });
const tick = (p, v) => p.locator('.tick[data-v="' + v + '"]').click();
const chip = (p, text) => p.locator('.chip', { hasText: text }).first().click();
async function stopSet(p, ms = 400) {
  await p.waitForSelector('#bls.on', { timeout: 10000 });
  await wait(p, ms);
  await p.click('#bls-stop');
  await p.waitForFunction(() => !document.querySelector('#bls').classList.contains('on'));
}
const journal = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('deining.journal') || '[]'));
function check(cond, msg) { if (!cond) throw new Error('check failed: ' + msg); }

async function toAssess(p) {
  await p.waitForFunction(() => /Terugblik|Vink aan|Eerst even afronden/.test((document.querySelector('.g-msg') || {}).textContent || ''), null, { timeout: 15000 });
  if (await p.locator('.g-msg', { hasText: 'Terugblik' }).count()) await B(p, 'Overslaan');
  await W(p, 'Vink aan'); await B(p, 'Verder');
  await C(p, 'Ja');
  await W(p, 'Hoe gespannen'); await B(p, 'Verder');
  await W(p, 'Je weet hoe het gaat'); await B(p, 'Verder');
  await W(p, 'rustige plek'); await B(p, 'Verder');
  await C(p, 'Nee, ik ben er klaar voor');
}
async function memoryTarget(p, exId, sud) {
  await C(p, 'Iets wat gebeurd is');
  await W(p, 'Waar gaat het over');
  await p.locator('.chip[data-ex="' + exId + '"]').click();
  await B(p, 'Verder');
  await C(p, 'Ja');
  await W(p, 'welk moment is nu het naarst'); await B(p, 'Verder');
  await W(p, 'hoort erbij'); await p.locator('.cog-suggest .cog').click(); await B(p, 'Verder');
  await W(p, 'liever over jezelf'); await p.locator('.cog-suggest .cog').click(); await B(p, 'Verder');
  await W(p, 'Hoe waar voelt dat nu'); await B(p, 'Verder');
  await W(p, 'Welke gevoelens'); await B(p, 'Verder');
  await W(p, 'Hoe storend'); await tick(p, sud); await B(p, 'Verder');
  await W(p, 'Waar voel je het'); await B(p, 'Verder');
  await W(p, 'We gaan nu verwerken');
}

const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const results = [];
  async function scenario(name, opts, fn) {
    if (ONLY && !ONLY.includes(name[0])) return;
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }, opts.ctx || {}));
    await ctx.addInitScript(() => { if (!localStorage.getItem("deining.pcptsd")) localStorage.setItem("deining.pcptsd", JSON.stringify({ at: Date.now(), exposure: false, score: 0 })); }); // 1.4.0: screeningsvragen al beantwoord
    if (opts.init) await ctx.addInitScript(opts.init);
    if (opts.seed !== null) {
      await ctx.addInitScript((d) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); } }, opts.seed || SEED);
    }
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    const t0 = Date.now();
    try {
      await p.goto(DIST);
      const note = await fn(p);
      results.push([errs.length ? 'FAIL' : 'PASS', name, ((Date.now() - t0) / 1000).toFixed(0) + 's', (note || '') + (errs.length ? ' | ' + errs.join(' | ') : '')]);
    } catch (e) {
      try { await p.screenshot({ path: OUT + '/fail-' + name.replace(/\W+/g, '-') + '.png' }); } catch (e2) { /* niets */ }
      results.push(['FAIL', name, ((Date.now() - t0) / 1000).toFixed(0) + 's', e.message.split('\n')[0] + (errs.length ? ' | ' + errs.join(' | ') : '')]);
    }
    await ctx.close();
  }

  await scenario('A flashforward volledig, met helpende gedachte en toekomstbeeld', {}, async (p) => {
    await p.waitForSelector('.home');
    await p.locator('.module.emdr').click();
    await toAssess(p);
    await C(p, 'Iets waar ik tegen opzie');
    await W(p, 'Waar zie je tegen op');
    await p.locator('.chip[data-ex="f1"]').click(); await B(p, 'Verder');
    /* 1.8.0: twee vragen vooraf */
    await W(p, 'Is er iets gebeurd waardoor'); await C(p, 'Nee, of ik weet niets');
    await W(p, 'echte kans dat je gevaar loopt'); await C(p, 'Nee, het is vooral spannend');
    await W(p, 'Wat is het ergste'); await p.fill('#g-text', 'de cliënt staat op en schreeuwt'); await B(p, 'Verder');
    await W(p, 'wat zou daar dan het ergste aan zijn'); await p.fill('#g-text', 'dan sta ik voor schut'); await B(p, 'Verder');
    await W(p, 'En wat zou daar dan weer'); await B(p, 'Dit is het ergste');
    await W(p, 'Het ergste is dus'); await p.fill('#g-text', 'iedereen kijkt naar mij'); await B(p, 'Verder');
    await W(p, 'Ik ben machteloos'); await C(p, 'Ja, met deze zin verder');
    await W(p, 'Welke gevoelens'); await chip(p, 'Angst'); await B(p, 'Verder');
    await W(p, 'Hoe storend'); await tick(p, 6); await B(p, 'Verder');
    await W(p, 'Waar voel je het'); await chip(p, 'Borst'); await B(p, 'Verder');
    await W(p, 'We gaan nu verwerken'); await B(p, 'Start');
    await stopSet(p); await C(p, 'Het wordt rustiger');
    await stopSet(p); await C(p, 'Het wordt rustiger');
    await W(p, 'Hoe storend voelt het nu'); await tick(p, 0); await B(p, 'Verder');
    await W(p, 'neutraal'); await B(p, 'Verder');
    await W(p, 'Nu versterken we'); await C(p, 'Ja, die passen');
    await W(p, 'Hoe waar voelt dat nu'); await tick(p, 5); await B(p, 'Verder');
    await stopSet(p);
    await W(p, 'Hoe waar voelen de woorden'); await tick(p, 7); await B(p, 'Verder');
    await W(p, 'Een 7'); await B(p, 'Start'); await stopSet(p);
    /* 1.8.0: geen lichaamsscan bij een flashforward; het filmpje zonder licht, dan één stilstaand beeld */
    await W(p, 'oefenen met de toekomst'); await C(p, 'Ja, graag');
    await W(p, 'zonder licht en zonder tonen'); await C(p, 'Het liep rustig tot het eind');
    await W(p, 'Kies nu één beeld'); await B(p, 'Start'); await stopSet(p);
    await W(p, 'Wanneer is het zover'); await B(p, 'Overslaan'); // 1.7.0: de datum van een flashforward
    await W(p, 'Knap gedaan'); await tick(p, 0); await B(p, 'Verder');
    await W(p, 'meest positieve'); await B(p, 'Overslaan');
    await W(p, 'Bij de start was het een 6, nu een 0'); await B(p, 'Verder');
    await W(p, 'opschrijven'); await B(p, 'Overslaan');
    await p.waitForSelector('.home');
    const j = (await journal(p))[0];
    check(j.type === 'flashforward' && j.status === 'afgerond', 'type/status ' + j.type + '/' + j.status);
    check(j.ff && j.ff.length === 2, 'ff chain ' + JSON.stringify(j.ff));
    check(j.vocStart === 5 && j.vocEnd === 7 && j.future === 'goed', 'voc/future ' + j.vocStart + '/' + j.vocEnd + '/' + j.future);
    check(/^(Ik kan het aan|I can handle it)$/.test(j.pc) && /^(Ik ben machteloos|I am powerless)$/.test(j.nc), 'nc/pc ' + j.nc + '/' + j.pc);
    return 'sets=' + j.sets;
  });

  await scenario('B vastlopen, zwaarder, heftiger, pauze via de balk, oud voorval', {}, async (p) => {
    await p.waitForSelector('.home');
    await p.locator('.module.emdr').click();
    await toAssess(p);
    await memoryTarget(p, 'w2', 5);
    await B(p, 'Start'); await stopSet(p); await C(p, 'Het blijft hetzelfde');
    await stopSet(p); await C(p, 'Het blijft hetzelfde');
    await W(p, 'Wat wil je proberen'); await C(p, 'Maak het wat zwaarder');
    await W(p, 'We maken de taak zwaarder'); await B(p, 'Start');
    await p.waitForSelector('#bls.on'); await wait(p, 300);
    const meta = await p.textContent('#bls-meta');
    check(/zwaarder|harder/.test(meta), 'meta toont zwaarder: ' + meta);
    await p.click('#bls-stop');
    await C(p, 'Het wordt heftiger'); await C(p, 'Doorgaan');
    await stopSet(p); await C(p, 'Het wordt heftiger');
    await W(p, 'een paar keer heftiger'); await C(p, 'Even ademen');
    await W(p, 'Even pauze'); await B(p, 'Klaar');
    await W(p, 'Klaar om verder te gaan'); await B(p, 'Verder');
    await stopSet(p);
    await p.locator('.choice', { hasText: 'Er komt iets anders op' }).waitFor();
    await wait(p, 470); await p.click('#s-pause');
    await p.locator('#sheet.on .btn', { hasText: 'Even ademen' }).click();
    await W(p, 'Even pauze'); await B(p, 'Klaar');
    await p.locator('.choice', { hasText: 'Er komt iets groots of ouds op' }).waitFor();
    await C(p, 'Er komt iets groots of ouds op');
    await C(p, 'Rustig afsluiten');
    await W(p, 'Zorgvuldig afsluiten'); await B(p, 'Verder');
    await W(p, 'bergplaats'); await VESSEL(p); await B(p, 'Verder');
    await C(p, 'Het zit erin');
    await W(p, 'rustige plek'); await B(p, 'Start'); await stopSet(p);
    await W(p, 'meest positieve'); await B(p, 'Overslaan');
    await W(p, 'Hoeveel spanning voel je nu'); await B(p, 'Verder');
    await W(p, 'register op emdr.nl'); await B(p, 'Afronden');
    await p.waitForSelector('.home');
    const j = (await journal(p))[0];
    check(j.status === 'niet afgerond' && j.referral === true, 'status/referral ' + j.status + '/' + j.referral);
    return 'sets=' + j.sets;
  });

  await scenario('C terug van de eerste vraag naar de keuze herinnering of flashforward', {}, async (p) => {
    await p.waitForSelector('.home');
    await p.locator('.module.emdr').click();
    await toAssess(p);
    await C(p, 'Iets wat gebeurd is');
    await W(p, 'Waar gaat het over'); await p.locator('.chip[data-ex="w1"]').click();
    await B(p, 'Vorige');
    await W(p, 'Waar wil je aan werken'); await C(p, 'Iets waar ik tegen opzie');
    await W(p, 'Waar zie je tegen op');
    const v = await p.inputValue('#g-text');
    check(v === '', 'label leeg na wissel van soort: "' + v + '"');
    await wait(p, 470); await p.click('#s-close'); await p.locator('#sheet.on .btn', { hasText: 'Direct stoppen' }).click();
    await p.waitForSelector('.home');
  });

  await scenario('D dubbeltik op Verder slaat geen scherm over', {}, async (p) => {
    await p.waitForSelector('.home');
    await p.locator('.module.emdr').click();
    await W(p, 'Vink aan'); await B(p, 'Verder');
    await C(p, 'Ja');
    await W(p, 'Hoe gespannen'); await wait(p, 470);
    await p.getByRole('button', { name: 'Verder', exact: true }).first().dblclick();
    await wait(p, 900);
    const txt = await p.textContent('.g-msg');
    check(/Je weet hoe het gaat/.test(txt), 'na dubbeltik staat er: ' + txt.slice(0, 60));
    await wait(p, 470); await p.click('#s-close'); await p.locator('#sheet.on .btn', { hasText: 'Direct stoppen' }).click();
  });

  await scenario('E aftellen, pauze en hervatten tijdens een set', { seed: Object.assign({}, SEED, { settings: { calm: { cycles: 4, countdown: 0 }, process: { cycles: 8, countdown: 3 }, general: { reveal: false } } }) }, async (p) => {
    await p.waitForSelector('.home');
    await p.locator('.module.emdr').click();
    await toAssess(p);
    await memoryTarget(p, 'w3', 5);
    await B(p, 'Start');
    await p.waitForSelector('#bls-count:not([hidden])');
    const fs = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#bls-count')).fontSize));
    check(fs > 80, 'aftellen groot in beeld, font-size ' + fs);
    await p.screenshot({ path: OUT + '/bug-countdown.png' });
    await p.waitForSelector('#bls-count', { state: 'hidden', timeout: 5000 });
    await wait(p, 500);
    await p.click('#bls-pause');
    check(await p.isVisible('#bls-paused'), 'gepauzeerd zichtbaar');
    const label = await p.textContent('#bls-pause');
    check(/Verder/.test(label), 'pauzeknop wordt Verder: ' + label);
    await wait(p, 600);
    await p.click('#bls-pause');
    check(!(await p.isVisible('#bls-paused')), 'na hervatten weg');
    await wait(p, 400);
    await p.click('#bls-stop');
    await p.locator('.choice', { hasText: 'Er komt iets anders op' }).waitFor();
    return 'countdown ' + fs + 'px';
  });

  await scenario('F alle rustoefeningen tot het eind', {}, async (p) => {
    await p.waitForSelector('.home');
    const open = async (name) => { await p.locator('.module', { hasText: 'Tot rust komen' }).click(); await p.locator('.ex', { hasText: name }).click(); };
    // Vlinderknuffel
    await open('Vlinderknuffel'); await W(p, 'Hoeveel spanning'); await B(p, 'Verder');
    await W(p, 'Kruis je armen'); await B(p, 'Start, 1 minuut'); await stopSet(p);
    await C(p, 'Rustiger'); await B(p, 'Nog een rondje'); await stopSet(p);
    await C(p, 'Het is goed zo'); await W(p, 'Hoeveel spanning voel je nu'); await B(p, 'Verder'); await B(p, 'Afronden');
    await p.waitForSelector('.ex-grid'); await B(p, 'Terug');
    // Rustige plek
    await open('Rustige plek'); await W(p, 'We maken een plek'); await B(p, 'Beginnen');
    await W(p, 'Welke plek'); await p.fill('#g-text', 'het strand'); await B(p, 'Verder'); await W(p, 'beetje zien'); await B(p, 'Liever niet');
    await W(p, 'Ga er in gedachten naartoe'); await B(p, 'Ik ben er');
    await W(p, 'Welk gevoel'); await chip(p, 'Rust'); await B(p, 'Verder');
    await W(p, 'Waar voel je dat'); await chip(p, 'Borst'); await B(p, 'Verder');
    await B(p, 'Start'); await stopSet(p); await C(p, 'Prettig');
    await W(p, 'Nog een korte set'); await B(p, 'Start'); await stopSet(p); await C(p, 'Prettig');
    await W(p, 'Welk woord'); await p.fill('#g-text', 'zee'); await B(p, 'Verder');
    await W(p, 'Zeg het woord'); await B(p, 'Start'); await stopSet(p);
    await C(p, 'Het lukte'); await W(p, 'is bewaard'); await B(p, 'Afronden');
    await p.waitForSelector('.ex-grid'); await B(p, 'Terug');
    // Vier elementen
    await open('Vier elementen'); await W(p, 'Waar zit je nu'); await B(p, 'Verder');
    await W(p, 'Aarde'); await B(p, 'Verder'); await W(p, 'Lucht'); await B(p, 'Verder'); await W(p, 'Water'); await B(p, 'Verder');
    await W(p, 'Vuur'); await B(p, 'Start'); await stopSet(p);
    await W(p, 'Hoeveel spanning voel je nu'); await B(p, 'Verder'); await B(p, 'Afronden');
    await p.waitForSelector('.ex-grid'); await B(p, 'Terug');
    // Krachtbron
    await open('Krachtbron aantikken'); await C(p, 'Een moment van rust of geluk');
    await W(p, 'Welk moment'); await B(p, 'Liever niet opschrijven');
    await W(p, 'zo levendig mogelijk'); await B(p, 'Start'); await stopSet(p);
    await C(p, 'Goed zo'); await C(p, 'Nee, het is goed zo'); await W(p, 'Tip'); await B(p, 'Afronden');
    await p.waitForSelector('.ex-grid'); await B(p, 'Terug');
    // Werkdag afsluiten
    await open('Werkdag afsluiten'); await W(p, 'Je werkdag zit erop'); await B(p, 'Verder');
    await W(p, 'Aankomen'); await B(p, 'Verder');
    await W(p, 'Wat draag je'); await chip(p, 'Werkdruk'); await B(p, 'Verder');
    await W(p, 'kluisje'); await B(p, 'Verder'); await C(p, 'Ja');
    await W(p, 'kluisje voor je bewaar'); await B(p, 'Niet bewaren'); // 1.8.0
    await W(p, 'Wat ging er vandaag goed'); await p.fill('#g-text', 'een collega die hielp'); await B(p, 'Verder');
    await W(p, 'Haal dat moment'); await B(p, 'Start'); await stopSet(p);
    await W(p, 'Loslaten'); await B(p, 'Verder');
    await W(p, 'vanavond'); await chip(p, 'Wandelen'); await B(p, 'Verder');
    await W(p, 'Hoeveel spanning voel je nu'); await B(p, 'Verder'); await B(p, 'Afronden');
    await p.waitForSelector('.ex-grid'); await B(p, 'Terug');
    // Overprikkeld
    await open('Overprikkeld'); await W(p, 'Even alles zachter'); await B(p, 'Start'); await stopSet(p);
    await C(p, 'Het gaat beter'); await p.waitForSelector('.ex-grid');
    const j = await journal(p);
    const names = j.map((e) => e.name);
    check(j.length === 6, 'zes rustoefeningen in het logboek, er zijn er ' + j.length + ': ' + names.join(', '));
    const cp = await p.evaluate(() => JSON.parse(localStorage.getItem('deining.calmPlace')));
    check(cp.place === 'het strand' && cp.word === 'zee', 'rustige plek bewaard');
    return names.join(', ');
  });

  await scenario('G instellingen: alle knoppen, schuiven, presets en wissen', {}, async (p) => {
    await p.waitForSelector('.home');
    await p.locator('.tool[data-go="settings"]').click();
    for (const tab of ['process', 'calm']) {
      await p.click('#tab-' + tab);
      await p.waitForSelector('#pv-canvas');
      const nPresets = await p.locator('.preset').count();
      for (let i = 0; i < nPresets; i++) await p.locator('.preset').nth(i).click();
      const segs = p.locator('.seg button:visible');
      const nSegs = await segs.count();
      for (let i = 0; i < nSegs; i++) { const b = segs.nth(i); if (await b.isVisible()) await b.click(); }
      for (const sw of await p.locator('.switch:visible').all()) { await sw.click(); await sw.click(); }
      for (const r of await p.locator('input[type=range]:visible').all()) {
        const [mn, mx] = await r.evaluate((e) => [e.min, e.max]);
        await r.fill(mn); await r.fill(mx);
      }
      await p.locator('.sw').nth(3).click();
      await p.fill('#set-color', '#33aa77');
      await p.click('#test-lr');
      await p.click('#pv-try'); await stopSet(p, 300);
      await p.click('#reset-profile'); await p.locator('#sheet.on .btn', { hasText: 'Terugzetten' }).click();
      await p.waitForSelector('#pv-canvas');
    }
    await p.click('#tab-general');
    for (const sw of await p.locator('.switch').all()) { await sw.click(); await sw.click(); }
    await p.locator('#set-rate').fill('1.2');
    await p.click('#gen-intro');
    await p.click('#gen-reset'); await p.locator('#sheet.on .btn', { hasText: 'Terugzetten' }).click();
    const s = await p.evaluate(() => JSON.parse(localStorage.getItem('deining.settings')));
    check(s.process.bpm === 120 && s.calm.bpm === 60, 'na terugzetten standaard tempo');
    return 'presets en knoppen zonder fouten';
  });

  await scenario('H geblokkeerde opslag (privévenster)', {
    seed: null,
    init: () => {
      const boom = () => { throw new DOMException('blocked', 'SecurityError'); };
      Storage.prototype.getItem = boom; Storage.prototype.setItem = boom; Storage.prototype.removeItem = boom;
    }
  }, async (p) => {
    await p.waitForSelector('#disc-ok');
    await p.check('#disc-ok'); await B(p, 'Akkoord, verder');
    await p.waitForSelector('.home');
    await p.locator('.module', { hasText: 'Tot rust komen' }).click();
    await p.waitForSelector('.ex-grid', { timeout: 4000 });
    await p.locator('.ex', { hasText: 'Overprikkeld' }).click();
    await W(p, 'Even alles zachter'); await B(p, 'Start'); await stopSet(p);
    await C(p, 'Het gaat beter'); await p.waitForSelector('.ex-grid');
    await B(p, 'Terug'); await p.locator('.tool[data-go="journal"]').click();
    await p.waitForSelector('.page.journal'); // schermwissel loopt via een vloeiende overgang
    const n = await p.locator('.j-item').count();
    check(n === 1, 'logboek houdt het voor deze sessie vast: ' + n);
  });

  await scenario('I beschadigde instellingen', {
    seed: { accepted: { at: 1, v: 1 }, settings: { process: { bpm: 'abc', mode: 'xyz', cycles: -5, color: 'red', volume: 900, sound: 42 }, calm: null, general: { rate: 'snel', speech: 'ja' } } }
  }, async (p) => {
    await p.waitForSelector('.home');
    await p.locator('.tool[data-go="settings"]').click();
    await p.waitForSelector('#pv-canvas');
    const vals = await p.evaluate(() => ({ bpm: document.querySelector('#set-bpm').value, cycles: document.querySelector('#set-cycles').value, vol: document.querySelector('#set-volume').value }));
    check(vals.bpm === '120' && vals.cycles === '4' && vals.vol === '100', 'opgeschoond: ' + JSON.stringify(vals));
    await p.click('#pv-try');
    await p.waitForSelector('#bls.on'); await wait(p, 800);
    await p.click('#bls-stop');
    return JSON.stringify(vals);
  });

  await scenario('J minder beweging (toegankelijkheid)', { ctx: { reducedMotion: 'reduce' } }, async (p) => {
    await p.waitForSelector('.home');
    await p.locator('.module', { hasText: 'Tot rust komen' }).click();
    await p.locator('.ex', { hasText: 'Vrij ontspannen' }).click();
    await W(p, 'Hoeveel spanning'); await B(p, 'Verder');
    await C(p, 'Tot ik zelf stop'); await C(p, 'Nee, alleen');
    await B(p, 'Start'); await stopSet(p, 800);
    await W(p, 'Hoeveel spanning voel je nu'); await B(p, 'Verder'); await B(p, 'Afronden');
    await p.waitForSelector('.ex-grid');
  });

  await scenario('K tijdwaarschuwing na 45 minuten, dan zorgvuldig afsluiten', {}, async (p) => {
    const t0 = Date.parse('2026-12-01T19:00:00Z');
    await p.clock.setFixedTime(t0);
    await p.waitForSelector('.home');
    await p.locator('.module.emdr').click();
    await toAssess(p);
    await memoryTarget(p, 'w4', 5);
    await B(p, 'Start'); await stopSet(p); await C(p, 'Er komt iets anders op');
    await stopSet(p);
    await p.clock.setFixedTime(t0 + 46 * 60000);
    await C(p, 'Er komt iets anders op');
    await W(p, 'We zijn nu 46 minuten bezig');
    await B(p, 'Afsluiten voor nu');
    await W(p, 'Zorgvuldig afsluiten'); await B(p, 'Verder');
    await W(p, 'bergplaats'); await VESSEL(p); await B(p, 'Verder');
    await C(p, 'Het zit erin');
    await W(p, 'rustige plek'); await B(p, 'Start'); await stopSet(p);
    await W(p, 'meest positieve'); await B(p, 'Overslaan');
    await W(p, 'Hoeveel spanning voel je nu'); await B(p, 'Verder');
    await W(p, 'Ik vraag je dan hoe het ermee staat'); await B(p, 'Afronden');
    await p.waitForSelector('.home');
    const j = (await journal(p))[0];
    check(j.status === 'niet afgerond', 'status ' + j.status);
  });

  await scenario('L app midden in een sessie gesloten: volgende keer eerst afronden', {}, async (p) => {
    await p.waitForSelector('.home');
    await p.locator('.module.emdr').click();
    await toAssess(p);
    await memoryTarget(p, 'w5', 6);
    await B(p, 'Start'); await stopSet(p);
    await p.locator('.choice', { hasText: 'Er komt iets anders op' }).waitFor();
    const draft = await p.evaluate(() => JSON.parse(localStorage.getItem('deining.draft') || 'null'));
    check(draft && draft.status === 'bezig' && draft.sets === 1, 'concept bewaard');
    await p.reload();
    await p.waitForSelector('.home');
    await p.locator('.module.emdr').click();
    await W(p, 'Eerst even afronden'); await B(p, 'Verder');
    await W(p, 'bergplaats'); await VESSEL(p); await B(p, 'Verder');
    await W(p, 'Terugblik');
    const j = (await journal(p))[0];
    check(j.status === 'niet afgerond' && /klacht/.test(j.label), 'afgebroken sessie in logboek: ' + j.status + ' ' + j.label);
    const left = await p.evaluate(() => localStorage.getItem('deining.draft'));
    check(left === null, 'concept opgeruimd');
    await B(p, 'Overslaan');
    await W(p, 'Vink aan');
    await wait(p, 470); await p.click('#s-close'); await p.locator('#sheet.on .btn', { hasText: 'Direct stoppen' }).click();
  });

  await browser.close();
  console.log('\n' + results.map((r) => r.join('  ')).join('\n'));
  console.log('\n' + results.filter((r) => r[0] === 'PASS').length + ' van ' + results.length + ' geslaagd');
})().catch((e) => { console.error('TEST CRASHED:', e); process.exit(1); });
