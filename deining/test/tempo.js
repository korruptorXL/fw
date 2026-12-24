// Tempo per soort set: verwerken gaat snel, het versterken van de helpende gedachte en het toekomstbeeld langzaam en kort.
// 1.5.0: versterken is 6 langzame bewegingen (ca. 6 s, zonder aftellen), het toekomstfilmpje 8 (ca. 8 s);
// van Start tot het scherm weer dicht is duurt een versterkset hooguit 9 seconden (was ruim 25).
// Iets wat dwarszit tijdens het versterken, en spanning in het toekomstbeeld, worden weer snel verwerkt.
// De duur van een set lezen we af aan de voortgangsbalk; het label 'langzaam' staat bij de set.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const FAST = { calm: { cycles: 4, countdown: 0 }, process: { cycles: 4, countdown: 0 }, general: { reveal: false } };
const SEED = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, calmPlace: { place: 'een bankje aan het water', word: 'water' }, settings: FAST };

const wait = (p, ms) => p.waitForTimeout(ms);
async function tapL(p, l) { await wait(p, 470); await l.click(); }
const B = (p, name) => tapL(p, p.getByRole('button', { name, exact: true }).first());
const C = (p, text) => tapL(p, p.locator('.choice', { hasText: text }).first());
const W = (p, text, timeout = 15000) => p.locator('.g-msg', { hasText: text }).first().waitFor({ timeout });
const tick = (p, v) => p.locator('.tick[data-v="' + v + '"]').click();
const errors = [];
const results = [];
function check(cond, msg) { results.push((cond ? 'ok   ' : 'FOUT ') + msg); if (!cond) errors.push(msg); }

/* Meet een lopende set: geschatte duur in seconden (uit de voortgangsbalk) en het label. Stopt de set daarna. */
async function measure(p) {
  try {
    await p.waitForSelector('#bls.on', { timeout: 10000 });
  } catch (e) {
    const msg = await p.evaluate(() => [...document.querySelectorAll('.g-msg')].map((x) => x.textContent).join(' / '));
    throw new Error('geen set gestart; scherm: ' + msg);
  }
  // Eerst komt het licht op uit zee (hooguit 1,2 s); daarna loopt de voortgangsbalk.
  await wait(p, 1500);
  const read = () => p.evaluate(() => {
    const m = /scaleX\(([\d.]+)\)/.exec(document.querySelector('#bls-bar').style.transform || '');
    return { t: performance.now(), s: m ? +m[1] : 0, meta: document.querySelector('#bls-meta').textContent };
  });
  const a = await read();
  await wait(p, 1500);
  const b = await read();
  await p.click('#bls-stop');
  /* De volgende set kan meteen beginnen (zonder Start); dan verandert het setnummer zonder dat het scherm sluit. */
  await p.waitForFunction((m) => !document.querySelector('#bls').classList.contains('on') || document.querySelector('#bls-meta').textContent !== m, b.meta);
  const dur = (b.t - a.t) / 1000 / Math.max(1e-6, b.s - a.s);
  return { dur: Math.round(dur * 10) / 10, meta: b.meta };
}
/* slow: false (verwerken, ca. 4 s in deze test), 'pc' (helpende gedachte: kort, op verwerktempo, ca. 6 s; vanaf 1.7.0)
   of 'film' (toekomstfilmpje, langzaam, ca. 8 s) */
function expectSet(label, m, slow) {
  const want = slow === 'film' ? 8 : slow ? 6 : 4;
  const okDur = Math.abs(m.dur - want) < 1.1;
  const okTag = (slow === 'film') === /langzaam/.test(m.meta) && (slow === 'pc') === /, kort$/.test(m.meta);
  check(okDur && okTag, label + ': ' + m.dur + ' s, "' + m.meta + '" (verwacht ' + (slow === 'film' ? 'kort en langzaam' : slow ? 'kort, op verwerktempo' : 'snel') + ', ca. ' + want + ' s)');
}
/* Een set helemaal laten lopen en de tijd meten van het openen tot het sluiten van het setscherm. */
async function measureFull(p) {
  await p.waitForSelector('#bls.on', { timeout: 10000 });
  const t0 = Date.now();
  const meta = await p.evaluate(() => document.querySelector('#bls-meta').textContent);
  await p.waitForFunction(() => !document.querySelector('#bls').classList.contains('on'), null, { timeout: 30000 });
  return { total: (Date.now() - t0) / 1000, meta };
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { if (!localStorage.getItem("deining.pcptsd")) localStorage.setItem("deining.pcptsd", JSON.stringify({ at: Date.now(), exposure: false, score: 0 })); }); // 1.4.0: screeningsvragen al beantwoord
  await ctx.addInitScript((d) => {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); }
  }, SEED);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(DIST);
  await p.waitForSelector('.home');

  /* Naar het verwerken van een voorval */
  await p.locator('.module.emdr').click();
  await W(p, 'Vink aan'); await B(p, 'Verder');
  await C(p, 'Ja');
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
  await W(p, 'We gaan nu verwerken'); await B(p, 'Start');

  expectSet('verwerken, set 1', await measure(p), false);
  await C(p, 'Het wordt rustiger');
  expectSet('verwerken, set 2', await measure(p), false);
  await C(p, 'Het wordt rustiger');
  await W(p, 'Hoe storend voelt het nu'); await tick(p, 0); await B(p, 'Verder');
  await W(p, 'neutraal'); await B(p, 'Verder');

  /* Versterken van de helpende gedachte */
  await W(p, 'hele voorval langs'); await C(p, 'Nee, het voelt overal rustig');
  await W(p, 'De sets zijn nu kort');
  await C(p, 'Die past');
  await W(p, 'Hoe waar voelt dat nu'); await tick(p, 6); await B(p, 'Verder');
  expectSet('versterken, set 1', await measure(p), 'pc');
  await W(p, 'Hoe waar voelen de woorden'); await tick(p, 6); await B(p, 'Verder');
  expectSet('versterken, set 2', await measure(p), 'pc');
  await W(p, 'Hoe waar voelen de woorden'); await tick(p, 6); await B(p, 'Verder');
  await W(p, 'Wat maakt het een 6'); await C(p, 'Er zit nog iets dwars');
  await W(p, 'Wat zit er dwars'); await p.fill('#g-text', 'een stemmetje dat zegt: ja maar'); await B(p, 'Start');
  expectSet('iets wat dwarszit (verwerken)', await measure(p), false);
  await W(p, 'Hoe waar voelen de woorden'); await tick(p, 7); await B(p, 'Verder');
  await W(p, 'Een 7'); await B(p, 'Start');
  const full = await measureFull(p);
  check(full.total < 9 && full.total > 5 && /kort/.test(full.meta) && !/langzaam/.test(full.meta), 'laten landen, hele set van Start tot dicht: ' + full.total.toFixed(1) + ' s (verwacht 6 tot 9 s, zonder aftellen)');

  /* Lichaam en toekomstbeeld */
  await C(p, 'Ik voel juist iets prettigs');
  await W(p, 'Laten we dat versterken'); await B(p, 'Start');
  const pl = await measureFull(p);
  check(pl.total < 9 && /kort, langzaam/.test(pl.meta), 'prettig gevoel in de lichaamsscan, hele set: ' + pl.total.toFixed(1) + ' s');
  await C(p, 'Ja, graag');
  /* 1.8.0: het filmpje zelf gaat zonder licht; alleen spanning krijgt een set, en tot slot één stilstaand beeld */
  await W(p, 'zonder licht en zonder tonen');
  await wait(p, 1500);
  check(!(await p.evaluate(() => document.querySelector('#bls').classList.contains('on'))), 'toekomstfilmpje: geen set');
  await C(p, 'Er kwam spanning op');
  await W(p, 'Zet het filmpje stil'); await B(p, 'Start');
  expectSet('spanning in het toekomstfilmpje (verwerken)', await measure(p), false);
  await W(p, 'speel het filmpje opnieuw af'); await C(p, 'Het liep rustig tot het eind');
  await W(p, 'Kies nu één beeld'); await B(p, 'Start');
  expectSet('stilstaand toekomstbeeld', await measure(p), 'film');
  await W(p, 'kleine stap'); await B(p, 'Overslaan');
  await W(p, 'Knap gedaan'); await tick(p, 0); await B(p, 'Verder');
  await W(p, 'meest positieve'); await B(p, 'Overslaan');
  await W(p, 'nu een 0'); await B(p, 'Verder');
  await W(p, 'opschrijven'); await B(p, 'Overslaan');
  await p.waitForSelector('.home', { timeout: 20000 });
  const j = JSON.parse(await p.evaluate(() => localStorage.getItem('deining.journal')))[0];
  check(j.status === 'afgerond' && j.vocEnd === 7 && j.future === 'goed', 'logboek: ' + j.status + ', voc ' + j.vocStart + ' naar ' + j.vocEnd + ', toekomst ' + j.future);

  /* Uitleg in de instellingen */
  await p.click('[data-go="settings"]');
  await p.waitForSelector('#set-bpm');
  const hint = await p.locator('.hint', { hasText: 'half zo snel' }).count();
  check(hint === 1, 'uitleg bij Verwerken in de instellingen');
  await p.click('#tab-calm');
  await wait(p, 300);
  check((await p.locator('.hint', { hasText: 'half zo snel' }).count()) === 0, 'die uitleg staat niet bij Tot rust komen');

  console.log(results.join('\n'));
  console.log(errors.length ? 'FOUTEN: ' + errors.join(' | ') : 'geen fouten');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
