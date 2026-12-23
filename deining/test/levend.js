// Levendiger sets (1.2.0): het licht komt op uit zee, rimpelt bij elke tik, laat een kort spoor na en gaat aan
// het eind weer onder. Verwerken heeft een rustig decor, versterken een warm, gouden decor.
// Maakt schermafbeeldingen in test/shots/levend-*.png en controleert de kleur van het decor.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const FAST = { calm: { cycles: 4, countdown: 0 }, process: { cycles: 4, countdown: 0 }, general: { reveal: false } };
const SEED = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, calmPlace: { place: 'een bankje aan het water', word: 'water' }, settings: FAST };
const SHOTS = path.resolve(__dirname, 'shots');
const wait = (p, ms) => p.waitForTimeout(ms);
async function tapL(p, l) { await wait(p, 470); await l.click(); }
const B = (p, name) => tapL(p, p.getByRole('button', { name, exact: true }).first());
const C = (p, text) => tapL(p, p.locator('.choice', { hasText: text }).first());
const W = (p, text, timeout = 15000) => p.locator('.g-msg', { hasText: text }).first().waitFor({ timeout });
const tick = (p, v) => p.locator('.tick[data-v="' + v + '"]').click();
const errors = [], results = [];
function check(cond, msg) { results.push((cond ? 'ok   ' : 'FOUT ') + msg); if (!cond) errors.push(msg); }

/* Gemiddelde kleur van de lucht en de helderheid van het licht in beeld. */
const sample = (p) => p.evaluate(() => {
  const c = document.querySelector('#bls-canvas'), g = c.getContext('2d');
  const sky = g.getImageData(0, Math.round(c.height * 0.38), c.width, 4).data;
  let r = 0, b = 0, n = 0;
  for (let i = 0; i < sky.length; i += 4) { r += sky[i]; b += sky[i + 2]; n++; }
  const row = g.getImageData(0, Math.round(c.height * 0.5) - 2, c.width, 4).data;
  let peak = 0;
  for (let i = 0; i < row.length; i += 4) peak = Math.max(peak, row[i] + row[i + 1] + row[i + 2]);
  return { r: r / n, b: b / n, peak };
});

async function shootSet(p, name, slow) {
  await p.waitForSelector('#bls.on', { timeout: 10000 });
  const t0 = Date.now();
  await wait(p, 250);
  const rising = await sample(p);
  await p.screenshot({ path: path.join(SHOTS, 'levend-' + name + '-opkomen.png') });
  await wait(p, slow ? 2600 : 1400);
  const mid = await sample(p);
  await p.screenshot({ path: path.join(SHOTS, 'levend-' + name + '-midden.png') });
  const total = (slow ? 0.8 + 6 : 0.7 + 4) * 1000; // 1.5.0: versterken is 6 langzame bewegingen
  await wait(p, Math.max(0, total - (Date.now() - t0) + 350));
  const stillOn = await p.evaluate(() => document.querySelector('#bls').classList.contains('on'));
  await p.screenshot({ path: path.join(SHOTS, 'levend-' + name + '-ondergaan.png') });
  check(stillOn, name + ': het licht gaat nog onder na de laatste tik');
  check(rising.peak < mid.peak, name + ': licht komt op (helderheid ' + rising.peak + ' naar ' + mid.peak + ')');
  await p.waitForFunction(() => !document.querySelector('#bls').classList.contains('on'), null, { timeout: 5000 });
  return mid;
}

(async () => {
  require('fs').mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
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
  const proc = await shootSet(p, 'verwerken', false);
  await C(p, 'Het wordt rustiger');
  await p.waitForSelector('#bls.on', { timeout: 10000 });
  await p.click('#bls-stop');
  await p.waitForFunction(() => !document.querySelector('#bls').classList.contains('on'));
  await C(p, 'Het wordt rustiger');
  await W(p, 'Hoe storend voelt het nu'); await tick(p, 0); await B(p, 'Verder');
  await W(p, 'neutraal'); await B(p, 'Verder');
  await W(p, 'hele voorval langs'); await C(p, 'Nee, het voelt overal rustig');
  await W(p, 'De sets zijn nu kort');
  await C(p, 'Die past');
  await W(p, 'Hoe waar voelt dat nu'); await tick(p, 6); await B(p, 'Verder');
  const inst = await shootSet(p, 'versterken', true);
  check(inst.r - inst.b > proc.r - proc.b + 8, 'versterken is warmer dan verwerken (rood-blauw ' + Math.round(proc.r - proc.b) + ' naar ' + Math.round(inst.r - inst.b) + ')');

  console.log(results.join('\n'));
  console.log(errors.length ? 'FOUTEN: ' + errors.join(' | ') : 'geen fouten');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
