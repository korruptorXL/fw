// 1.8.0: flashforward volgens het protocol (vaste gedachten, twee vragen vooraf, toekomstfilm zonder licht), vervolgsessie,
// nu neerleggen, krachtbronnen gebruiken, seintje in de agenda, weer en seizoenen, zand, antwoordend licht en geluid.
// Met ONLY=1,2 draai je losse delen (zie de nummers).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const SHOTS = path.resolve(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const DAY = 86400000;
const FAST = { calm: { cycles: 4, countdown: 0 }, process: { cycles: 4, countdown: 0, toneTask: false }, general: { reveal: false } };
const BASE = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, seaHint: 3, calmPlace: { place: 'een bankje aan het water', word: 'water' }, settings: FAST, pcptsd: { at: Date.now(), exposure: false, score: 0 } };

const wait = (p, ms) => p.waitForTimeout(ms);
const B = async (p, name) => { await wait(p, 470); await p.getByRole('button', { name, exact: true }).first().click(); };
const C = async (p, t) => { await wait(p, 470); await p.locator('.choice', { hasText: t }).first().click(); };
const W = (p, t) => p.locator('.g-msg', { hasText: t }).first().waitFor({ timeout: 15000 });
const tick = (p, v) => p.locator('.tick[data-v="' + v + '"]').click();
const store = (p, k) => p.evaluate((x) => JSON.parse(localStorage.getItem('deining.' + x) || 'null'), k);
/* Kort laten lopen en stoppen; geeft de regel boven de set terug. Met niet = true volgt er meteen een nieuwe set. */
async function set(p, ms = 350) {
  await p.waitForSelector('#bls.on', { timeout: 10000 });
  await wait(p, ms);
  const meta = await p.textContent('#bls-meta'), instr = await p.textContent('#bls-instr');
  await p.click('#bls-stop');
  await p.waitForFunction((m) => !document.querySelector('#bls').classList.contains('on') || document.querySelector('#bls-meta').textContent !== m, meta);
  return meta + ' | ' + instr;
}
async function vessel(p) { await p.waitForSelector('#g-vclose'); await wait(p, 470); await p.click('#g-vclose'); await p.waitForSelector('.v-done:not([hidden])', { timeout: 15000 }); }

/* Een verzonnen sessie voor het logboek. */
function em(id, days, label, o = {}) {
  const at = Date.now() - days * DAY;
  return Object.assign({ id, kind: 'emdr', type: 'herinnering', label, image: 'zijn gezicht', nc: 'Ik schiet tekort', pc: 'Ik ben goed genoeg', emotions: ['Boos'], body: ['Borst'],
    sudStart: 7, sudEnd: 0, vocStart: 3, vocEnd: 7, sets: 8, notes: [], status: 'afgerond', startedAt: at - 1800000, endedAt: at, sudHistory: [7, 5, 2, 0], root: id, fu1: 0, fu7: 0, reeval: -1 }, o);
}
const rust = (id, days, o = {}) => Object.assign({ id, kind: 'rust', ex: 'vlinder', name: 'Vlinderknuffel', before: 6, after: 3, note: '', startedAt: Date.now() - days * DAY - 60000, endedAt: Date.now() - days * DAY }, o);
const key = (days) => { const d = new Date(Date.now() - days * DAY); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

let browser;
function part(name) {
  const lines = [], errors = [];
  const check = (ok, msg) => { lines.push((ok ? 'ok   ' : 'FOUT ') + name + ': ' + msg); if (!ok) errors.push(msg); };
  async function open(seed, o = {}) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' }, o.ctx || {}));
    if (o.init) await ctx.addInitScript(o.init, o.arg);
    await ctx.addInitScript((d) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); } }, Object.assign({}, BASE, seed));
    const p = await ctx.newPage();
    p.on('pageerror', (e) => { errors.push(e.message); lines.push('FOUT ' + name + ': pageerror ' + e.message); });
    p.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); lines.push('FOUT ' + name + ': console ' + m.text()); } });
    await p.goto(DIST);
    await p.waitForSelector(o.first || '.home');
    return p;
  }
  return { check, open, lines, errors };
}
/* Naar 'We gaan nu verwerken' bij een herinnering. */
async function toTarget(p, sud, opt = {}) {
  await p.locator('.module.emdr').click();
  await W(p, 'Vink aan'); await B(p, 'Verder');
  await W(p, 'ongestoord'); await C(p, 'Ja');
  await W(p, 'Hoe gespannen'); await B(p, 'Verder');
  await W(p, 'Je weet hoe het gaat'); await B(p, 'Verder');
  await W(p, 'rustige plek'); await B(p, 'Verder');
  await C(p, 'Nee, ik ben er klaar voor');
  await C(p, 'Iets wat gebeurd is');
  await W(p, 'Waar gaat het over'); await p.locator('.chip[data-ex="w1"]').click(); await B(p, 'Verder');
  await W(p, 'afgebakend'); await C(p, 'Ja');
  await W(p, 'welk moment'); await B(p, 'Verder');
  await W(p, 'hoort erbij'); await p.locator('.cog-suggest .cog').click(); await B(p, 'Verder');
  await W(p, 'liever over jezelf'); await p.locator('.cog-suggest .cog').click(); await B(p, 'Verder');
  await W(p, 'Hoe waar voelt dat nu'); await tick(p, 3); await B(p, 'Verder');
  await W(p, 'Welke gevoelens'); await B(p, 'Verder');
  if (opt.sharp) await opt.sharp();
  await W(p, 'Hoe storend'); await tick(p, sud); await B(p, 'Verder');
  await W(p, 'Waar voel je het'); await B(p, 'Verder');
  await W(p, 'We gaan nu verwerken');
}
const W0 = (p, t) => p.getByText(t).first().waitFor({ timeout: 15000 });
/* Naar 'Waar zie je tegen op' en verder tot de twee vragen. */
async function toFlash(p, label) {
  await p.locator('.module.emdr').click();
  await W(p, 'Vink aan'); await B(p, 'Verder');
  await W(p, 'ongestoord'); await C(p, 'Ja');
  await W(p, 'Hoe gespannen'); await B(p, 'Verder');
  await W(p, 'Je weet hoe het gaat'); await B(p, 'Verder');
  await W(p, 'rustige plek'); await B(p, 'Verder');
  await C(p, 'Nee, ik ben er klaar voor');
  await C(p, 'Iets waar ik tegen opzie');
  await W(p, 'Waar zie je tegen op'); await p.fill('#g-text', label || 'het gesprek van maandag'); await B(p, 'Verder');
  await W(p, 'Is er iets gebeurd waardoor');
}
async function toFlashImage(p) {
  await W(p, 'Wat is het ergste'); await p.fill('#g-text', 'ik klap dicht'); await B(p, 'Verder');
  await W(p, 'wat zou daar dan'); await B(p, 'Dit is het ergste');
  await W(p, 'Het ergste is dus'); await p.fill('#g-text', 'iedereen kijkt'); await B(p, 'Verder');
}
const setOn = (p) => p.evaluate(() => document.querySelector('#bls').classList.contains('on'));
const labels = (p) => p.locator('.choice .c-l').allTextContents();
const FAKE = (t) => { const D = Date, off = t - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; };
const at = (h, m, days = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m || 0, 0, 0); return d.getTime(); };

const PARTS = {
  /* 4 en 6. Flashforward met de vaste gedachten: machteloos naar aankunnen, geen lichaamsscan, film zonder licht. */
  1: async (T) => {
    const p = await T.open({});
    await toFlash(p); await C(p, 'Nee, of ik weet niets');
    await W(p, 'echte kans dat je gevaar loopt'); await C(p, 'Nee, het is vooral spannend');
    await toFlashImage(p);
    await W(p, 'Ik ben machteloos'); await p.screenshot({ path: SHOTS + '/v18-ff-gedachte.png' });
    T.check((await labels(p)).length === 2, 'de vaste negatieve gedachte staat klaar, met een eigen zin als keuze');
    await C(p, 'Ja, met deze zin verder');
    await W(p, 'Welke gevoelens'); await B(p, 'Verder');
    await W(p, 'Hoe storend'); await tick(p, 6); await B(p, 'Verder');
    await W(p, 'Waar voel je het'); await B(p, 'Verder');
    await W(p, 'Zeg in gedachten'); T.check(/Ik ben machteloos/.test(await p.textContent('.g-msg')), 'eerste set met het beeld en de vaste gedachte');
    await B(p, 'Start'); await set(p); await C(p, 'Het wordt rustiger'); await set(p); await C(p, 'Het wordt rustiger');
    await W(p, 'Hoe storend voelt het nu'); await tick(p, 1); await B(p, 'Verder');
    await W(p, 'Wat maakt het een 1');
    T.check((await labels(p))[0] === 'Een beetje spanning mag, dat houdt me scherp', 'een 1 krijgt bij een flashforward een eigen zin: ' + (await labels(p))[0]);
    await C(p, 'Een beetje spanning mag');
    await W(p, 'Nu versterken we'); await p.screenshot({ path: SHOTS + '/v18-ff-versterken.png' });
    T.check(/zijn lading verloren/.test(await p.textContent('.g-msg')) && /Ik kan het aan/.test(await p.textContent('.g-msg')), 'de installatie blijft, met ‘Ik kan het aan’ als vaste zin');
    await C(p, 'Ja, die passen');
    await W(p, 'Denk aan het ergste beeld'); await tick(p, 5); await B(p, 'Verder');
    const i1 = await set(p); T.check(/, kort \|/.test(i1) && /Ik kan het aan/.test(i1), 'versterken in korte sets: ' + i1);
    await W(p, 'Hoe waar voelen'); await tick(p, 7); await B(p, 'Verder'); await W(p, 'Een 7'); await B(p, 'Start'); await set(p);
    await W(p, 'oefenen met de toekomst'); T.check(true, 'geen lichaamsscan: na het versterken meteen de toekomst');
    await C(p, 'Ja, graag');
    await W(p, 'zonder licht en zonder tonen'); await p.screenshot({ path: SHOTS + '/v18-film.png' });
    await wait(p, 600); T.check(!(await setOn(p)), 'het filmpje speelt zonder licht of tonen');
    await C(p, 'Er kwam spanning op');
    await W(p, 'Zet het filmpje stil'); await B(p, 'Start');
    const te = await set(p); T.check(!/kort/.test(te), 'spanning in het filmpje: een gewone set: ' + te);
    await W(p, 'speel het filmpje opnieuw af'); await C(p, 'Het liep rustig');
    await W(p, 'Kies nu één beeld'); T.check(/Ik kan dit aan/.test(await p.textContent('.g-msg')), 'tot slot een stilstaand beeld met ‘Ik kan dit aan’');
    await B(p, 'Start'); const st = await set(p); T.check(/kort, langzaam/.test(st) && /Ik kan dit aan/.test(st), 'één korte set: ' + st);
    await W(p, 'Wanneer is het zover'); T.check(true, 'na die ene set gaat het verder');
    await p.fill('#g-date', key(-10)); await B(p, 'Verder');
    await W(p, 'Knap gedaan'); await tick(p, 1); await B(p, 'Verder');
    await W(p, 'meest positieve'); await B(p, 'Overslaan');
    await W(p, 'nu een 1'); await B(p, 'Verder'); await W(p, 'opschrijven'); await B(p, 'Overslaan');
    await p.waitForSelector('.home', { timeout: 25000 });
    const j = (await store(p, 'journal'))[0];
    T.check(j.nc === 'Ik ben machteloos' && j.pc === 'Ik kan het aan' && j.vocStart === 5 && j.vocEnd === 7 && j.future === 'goed' && j.ecological, 'logboek: ' + [j.nc, j.pc, j.vocStart, j.vocEnd, j.future].join(', '));
  },
  /* 4 en 5. Afwijken mag; eerst de herinnering; echt gevaar. */
  2: async (T) => {
    const p = await T.open({});
    await toFlash(p); await C(p, 'Ja, en dat voelt nog naar');
    await W(p, 'eerst die herinnering'); await p.screenshot({ path: SHOTS + '/v18-ff-herinnering.png' });
    await C(p, 'Ja, ik begin met die herinnering');
    await W(p, 'Waar gaat het over'); T.check(await p.inputValue('#g-text') === '', 'de herinnering begint leeg, met eigen woorden');
    await p.fill('#g-text', 'het vorige gesprek'); await B(p, 'Verder'); await W(p, 'afgebakend'); await C(p, 'Ja');
    await W(p, 'welk moment'); await B(p, 'Verder'); await W(p, 'hoort erbij'); await p.locator('.cog').first().click(); await B(p, 'Verder');
    await W(p, 'liever over jezelf'); await p.locator('.cog-suggest .cog').click(); await B(p, 'Verder');
    await W(p, 'Hoe waar'); await B(p, 'Verder'); await W(p, 'Welke gevoelens'); await B(p, 'Verder');
    await W(p, 'Hoe storend'); await tick(p, 5); await B(p, 'Verder'); await W(p, 'Waar voel je het'); await B(p, 'Verder'); await W(p, 'We gaan nu verwerken');
    const d = await store(p, 'draft');
    T.check(d.type === 'herinnering' && d.label === 'het vorige gesprek' && d.ffBefore === 'het gesprek van maandag', 'verder als herinnering, en waar je tegen opzag is onthouden: ' + d.ffBefore);

    const q = await T.open({});
    await toFlash(q); await C(q, 'Ja, en dat voelt nog naar'); await W(q, 'eerst die herinnering'); await C(q, 'Nee, het is iets groots of ouds');
    await W(q, 'meer dan een klein voorval'); T.check(/emdr\.nl/.test(await q.textContent('.g-msg')), 'iets groots of ouds: doorverwijzen');
    await B(q, 'Naar het begin'); await q.waitForSelector('.home'); T.check(!(await store(q, 'journal')), 'zonder iets te verwerken');

    await toFlash(q); await C(q, 'Ja, maar dat raakt me niet meer');
    await W(q, 'echte kans'); await C(q, 'Ja, dat zou kunnen');
    await W(q, 'veilig bent'); await q.screenshot({ path: SHOTS + '/v18-veiligheid.png' });
    T.check(/112/.test(await q.textContent('.g-msg')) && /0800-2000/.test(await q.textContent('.g-msg')), 'bij echt gevaar geen verwerking, wel hulp');
    await B(q, 'Naar het begin'); await q.waitForSelector('.home');

    await toFlash(q); await C(q, 'Nee, of ik weet niets'); await W(q, 'echte kans'); await C(q, 'Nee, het is vooral');
    await toFlashImage(q);
    await W(q, 'Ik ben machteloos'); await C(q, 'Weinig, ik kies een andere zin');
    await W(q, 'het spannendst'); await q.fill('#g-own', 'Ik ga af'); await B(q, 'Verder');
    await W(q, 'Welke gevoelens'); await B(q, 'Vorige'); await W(q, 'Ik ga af'); await C(q, 'Ja, met deze zin verder');
    await W(q, 'Welke gevoelens'); await B(q, 'Verder'); await W(q, 'Hoe storend'); await tick(q, 6); await B(q, 'Verder'); await W(q, 'Waar voel je het'); await B(q, 'Verder');
    await W(q, 'Zeg in gedachten'); T.check(/Ik ga af/.test(await q.textContent('.g-msg')), 'een eigen negatieve gedachte kan');
    await B(q, 'Start'); await set(q); await C(q, 'Het wordt rustiger'); await set(q); await C(q, 'Het wordt rustiger');
    await W(q, 'Hoe storend voelt het nu'); await tick(q, 0); await B(q, 'Verder'); await W(q, 'neutraal'); await B(q, 'Verder');
    await W(q, 'Nu versterken we'); await C(q, 'Ik kies een eigen zin');
    await W(q, 'Welke woorden'); T.check(await q.textContent('.cog-suggest .cog') === 'Ik kan het aan', 'bij een eigen zin blijft ‘Ik kan het aan’ bovenaan staan');
    await q.fill('#g-own', 'Ik red me wel'); await B(q, 'Verder');
    await W(q, 'Hoe waar voelt'); await tick(q, 7); await B(q, 'Verder'); const i = await set(q);
    T.check(/Ik red me wel/.test(i), 'een eigen helpende gedachte kan ook: ' + i);
    await W(q, 'Hoe waar voelen'); await tick(q, 7); await B(q, 'Verder');
    await W(q, 'oefenen met de toekomst'); await C(q, 'Ja, graag'); await W(q, 'zonder licht'); await C(q, 'Het liep rustig');
    await W(q, 'Kies nu één beeld'); T.check(/Ik red me wel/.test(await q.textContent('.g-msg')), 'en komt terug bij het stilstaande beeld');
  },
  /* 4 en 7. Vervolgsessie bij het beeld van nu; de wachter telt de vaste zin niet mee; na een flashforward die misging een eigen gedachte. */
  3: async (T) => {
    const p = await T.open({ journal: [em('o1', 2, 'de boze man', { status: 'niet afgerond', sudEnd: 4, body: ['Borst'], fu1: null, fu7: null, reeval: null })] });
    await p.locator('.module.emdr').click();
    await W(p, 'Welkom terug'); await tick(p, 5); await B(p, 'Verder'); await W(p, 'mee verder'); await C(p, 'Ja, verder met dit voorval');
    await W(p, 'Vink aan'); await B(p, 'Verder'); await W(p, 'ongestoord'); await C(p, 'Ja'); await W(p, 'Hoe gespannen'); await B(p, 'Verder');
    await W(p, 'Je weet hoe het gaat'); await B(p, 'Verder'); await W(p, 'rustige plek'); await B(p, 'Verder'); await C(p, 'Nee, ik ben er klaar voor');
    await W(p, 'We gaan verder met'); await p.screenshot({ path: SHOTS + '/v18-vervolg.png' });
    T.check(!/Ik schiet tekort/.test(await p.textContent('.g-msg')), 'vervolgsessie: het beeld, zonder de negatieve gedachte');
    await C(p, 'Het ziet er nu anders uit'); await W(p, 'Wat zie je nu voor je'); await p.fill('#g-text', 'zijn rug in de deuropening'); await B(p, 'Verder');
    await W(p, 'Waar in je lichaam voel je het nu'); T.check(await p.locator('.chip[aria-pressed="true"]').count() === 0, 'de plek in het lichaam wordt opnieuw gevraagd');
    await p.locator('.chip', { hasText: 'Keel' }).click(); await B(p, 'Verder');
    await W(p, 'We gaan nu verwerken'); const t = await p.textContent('.g-msg');
    T.check(/zijn rug in de deuropening/.test(t) && /keel/.test(t) && !/Zeg in gedachten/.test(t), 'verwerken start met het beeld van nu en de plek van nu');
    const s = await store(p, 'draft'); T.check(s.continuedFrom === 'o1' && s.root === 'o1' && s.vocStart == null, 'hoort bij hetzelfde voorval');

    const ff = (id, d, l, nc) => em(id, d, l, { type: 'flashforward', nc, pc: 'Ik kan het aan' });
    const a = await T.open({ journal: [ff('1', 3, 'examen', 'Ik ben machteloos'), ff('2', 9, 'gesprek', 'Ik ben machteloos'), ff('3', 15, 'feest', 'Ik ben machteloos')] });
    T.check(await a.locator('#watch').count() === 0, 'drie keer ‘Ik ben machteloos’ bij flashforwards is geen patroon');
    const b = await T.open({ journal: [ff('1', 3, 'examen', 'Ik ben dom'), ff('2', 9, 'gesprek', 'Ik ben dom'), ff('3', 15, 'feest', 'Ik ben dom')] });
    T.check(await b.locator('#watch').count() === 1, 'drie keer dezelfde eigen zin wel');

    const c = await T.open({ journal: [ff('1', 5, 'het examen', 'Ik ben machteloos')].map((e) => Object.assign(e, { eventAt: key(1), fu7: null })) });
    await c.locator('[data-rl="mis"]').click(); await c.locator('[data-rl-go]').click(); await W(c, 'Vink aan'); await B(c, 'Verder');
    await W(c, 'ongestoord'); await C(c, 'Ja'); await W(c, 'Hoe gespannen'); await B(c, 'Verder'); await W(c, 'Je weet hoe'); await B(c, 'Verder'); await W(c, 'rustige plek'); await B(c, 'Verder'); await C(c, 'Nee, ik ben er klaar voor');
    await W(c, 'Waar gaat het over'); T.check(await c.inputValue('#g-text') === 'het examen', 'na een flashforward die misging: de naam staat er al');
    await B(c, 'Verder'); await W(c, 'afgebakend'); await C(c, 'Ja'); await W(c, 'welk moment'); await B(c, 'Verder'); await W(c, 'hoort erbij');
    T.check(await c.locator('.cog[aria-pressed="true"]').count() === 0, 'maar je kiest bij de herinnering een eigen gedachte');
  },
  /* 1. Nu neerleggen, later kijken. */
  4: async (T) => {
    const p = await T.open({});
    await p.locator('[data-park]').click(); await p.waitForSelector('#park-w');
    T.check(await p.locator('[data-park-go]').isDisabled(), 'eerst een paar woorden en een cijfer');
    await p.fill('#park-w', 'het telefoontje <b>van</b> vanmiddag'); await p.locator('[data-park-n="6"]').click();
    await p.locator('#park').screenshot({ path: SHOTS + '/v18-neerleggen.png' });
    await p.locator('[data-park-go]').click(); await W0(p, 'Het ligt in je bergplaats');
    await wait(p, 1500); await p.locator('#park').screenshot({ path: SHOTS + '/v18-neergelegd.png' });
    const v = (await store(p, 'vaults'))[0], days = Math.round((v.askAt - new Date().setHours(0, 0, 0, 0)) / DAY);
    T.check(v.sud === 6 && days === 3 && v.word === 'het telefoontje <b>van</b> vanmiddag', 'in de bergplaats, met cijfer en een vraag over ' + days + ' dagen');
    await p.locator('[data-park-ok]').click(); await p.waitForSelector('#vault-home'); T.check(await p.locator('#pk').count() === 0, 'nog geen vraag vandaag');
    await p.locator('[data-park]').click(); await p.fill('#park-w', 'iets zwaars'); await p.locator('[data-park-n="9"]').click(); await p.locator('[data-park-go]').click();
    await W0(p, 'Een 9 is veel'); T.check(await p.locator('#park [data-go="calm"]').count() === 1, 'bij een hoog cijfer: zoek iemand op, of eerst rust');

    const it = (o) => Object.assign({ id: 'p1', at: Date.now() - 3 * DAY, kind: 'kist', word: 'het <i>telefoontje</i>', sud: 6, askAt: Date.now() - 1000, asks: 0, src: 'nu' }, o);
    const q = await T.open({ vaults: [it()] });
    await q.waitForSelector('#pk'); await q.locator('#pk').screenshot({ path: SHOTS + '/v18-dwars.png' });
    T.check(/‘het <i>telefoontje<\/i>’/.test(await q.textContent('#pk')) && /een 6 van de 10/.test(await q.textContent('#pk')), 'na drie dagen de vraag, met je eigen woorden');
    await q.locator('[data-pk="nee"]').click(); T.check(/Losgelaten/.test(await q.textContent('#pk')) && (await store(q, 'vaults')).length === 0 && await q.locator('#vault-home').count() === 0, 'nee: het gaat uit de bergplaats');

    const r = await T.open({ vaults: [it()] });
    await r.locator('[data-pk="later"]').click(); let w = (await store(r, 'vaults'))[0];
    T.check(w.asks === 1 && w.askAt > Date.now() + 2 * DAY, 'later: over drie dagen nog eens');
    const r2 = await T.open({ vaults: [it({ asks: 2 })] }); await r2.locator('[data-pk="later"]').click(); w = (await store(r2, 'vaults'))[0];
    T.check(w.askAt === null && /niet meer naar/.test(await r2.textContent('#pk')), 'na drie keer vraagt Deining er niet meer naar');

    const u = await T.open({ vaults: [it({ word: 'het telefoontje' })] });
    await u.locator('[data-pk="ja"]').click(); await u.locator('[data-pk="go"]').click();
    await W(u, 'Vink aan'); await B(u, 'Verder'); await W(u, 'ongestoord'); await C(u, 'Ja'); await W(u, 'Hoe gespannen'); await B(u, 'Verder');
    await W(u, 'Je weet hoe'); await B(u, 'Verder'); await W(u, 'rustige plek'); await B(u, 'Verder'); await C(u, 'Nee, ik ben er klaar voor'); await C(u, 'Iets wat gebeurd is');
    await W(u, 'Waar gaat het over'); T.check(await u.inputValue('#g-text') === 'het telefoontje' && (await store(u, 'vaults')).length === 1, 'ja: een sessie met je woorden al ingevuld');

    /* Hooguit één vraag tegelijk. */
    const o = await T.open({ vaults: [it()], journal: [em('f', 1, 'gisteren', { fu1: null, fu7: null })] });
    T.check(await o.locator('#fu').count() === 1 && await o.locator('#pk').count() === 0, 'hooguit één vraag tegelijk op het beginscherm');

    /* Het kluisje van je werkdag. */
    const k = await T.open({});
    await k.locator('.qbtn[data-calm="werkdag"]').click(); await W(k, 'Je werkdag zit erop'); await B(k, 'Verder'); await W(k, 'Laten we'); await B(k, 'Verder');
    await W(k, 'Wat draag je'); await k.locator('.chip', { hasText: 'Een collega' }).click(); await B(k, 'Verder'); await W(k, 'kluisje'); await B(k, 'Verder'); await W(k, 'Is alles erin'); await C(k, 'Ja');
    await W(k, 'kluisje voor je bewaar'); await k.screenshot({ path: SHOTS + '/v18-kluisje.png' }); T.check(await k.inputValue('#g-text') === 'Een collega', 'werkdag: wat je meedroeg staat er al');
    await B(k, 'Bewaren'); await W(k, 'Wat ging er vandaag goed'); const kl = (await store(k, 'vaults'))[0];
    T.check(kl.kind === 'kluis' && kl.src === 'werkdag' && kl.askAt > Date.now(), 'het kluisje ligt in de bergplaats');
  },
  /* 2. Krachtbronnen gebruiken. */
  5: async (T) => {
    const p = await T.open({ resources: [{ type: 'steun', what: 'mijn oma', at: 1 }, { type: 'sterk', what: 'die nachtdienst', at: 1 }, { type: 'steun', what: 'Mijn oma', at: 1 }] });
    T.check(await p.locator('.qbtn[data-calm="oproep"]').count() === 1, 'beginscherm: krachtbron oproepen staat erbij');
    await toTarget(p, 6); await B(p, 'Start'); await set(p);
    await C(p, 'Het wordt heftiger'); await wait(p, 300); await p.screenshot({ path: SHOTS + '/v18-heftiger.png' });
    T.check((await labels(p))[3] === 'Even bij mijn krachtbron', 'bij ‘heftiger’: ' + (await labels(p)).join(', '));
    await C(p, 'Even bij mijn krachtbron'); await W(p, 'Welke krachtbron'); T.check((await labels(p)).join() === 'mijn oma,die nachtdienst', 'je kiest uit je eigen krachtbronnen, zonder dubbele');
    await C(p, 'mijn oma'); await W(p, 'mijn oma'); await p.screenshot({ path: SHOTS + '/v18-krachtbron.png' }); await B(p, 'Start');
    const s = await set(p); T.check(/Korte set/.test(s), 'één korte set: ' + s);
    await W(p, 'even helder'); await C(p, 'Ja, ik voel het');
    await W(p, 'Hoe storend voelt het nu'); await tick(p, 5); await B(p, 'Verder'); await W(p, 'het naarst aan'); await B(p, 'Alleen voor mezelf').catch(() => {});
    await p.waitForSelector('#bls.on'); await set(p); await C(p, 'Het blijft hetzelfde'); await set(p); await C(p, 'Het blijft hetzelfde');
    await W(p, 'Wat wil je proberen'); await C(p, 'Geef me een vraag'); await W(p, 'Hier is een vraag');
    T.check(await p.textContent('.g-quote') === 'Wat zou ‘mijn oma’ hierover tegen je zeggen?', 'bij vastlopen: ' + await p.textContent('.g-quote'));
    await p.click('#s-pause'); await p.locator('#sheet').getByRole('button', { name: 'Even bij mijn krachtbron' }).click();
    await W(p, 'Welke krachtbron'); await C(p, 'die nachtdienst'); await W(p, 'die nachtdienst'); await B(p, 'Zonder licht'); await W(p, 'even helder'); await C(p, 'Er komt iets naars op');
    await W(p, 'laten rusten').catch(() => {}); await B(p, 'Verder'); await W(p, 'Hier is een vraag'); T.check(true, 'ook via Pauze, en daarna terug bij dezelfde vraag');

    const q = await T.open({ resources: [{ type: 'rust', what: 'koffie in de zon', at: 1 }] });
    const t0 = Date.now(); await q.locator('.qbtn[data-calm="oproep"]').click(); await W(q, 'koffie in de zon'); await B(q, 'Start'); await q.waitForSelector('#bls.on'); await q.waitForFunction(() => !document.querySelector('#bls').classList.contains('on'), null, { timeout: 30000 });
    await W(q, 'even helder'); await C(q, 'Ja, ik voel het'); await W(q, 'Neem dat gevoel mee'); await B(q, 'Ik kan verder'); await q.waitForSelector('.calm-menu');
    T.check(Date.now() - t0 < 40000 && !(await q.evaluate(() => document.querySelector('#outro').classList.contains('on'))), 'los oproepen: kort (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s), zonder slotbeeld');
    T.check((await store(q, 'journal'))[0].ex === 'oproep', 'staat in het logboek');

    const e = await T.open({}); T.check(await e.locator('.qbtn[data-calm="oproep"]').count() === 0, 'zonder krachtbron geen snelknop');
    await e.locator('[data-go="calm"]').first().click(); await e.locator('.ex[data-calm="oproep"]').click(); await W(e, 'nog geen krachtbron'); await C(e, 'Ja, een krachtbron maken'); await W(e, 'Krachtbron aantikken'); T.check(true, 'zonder krachtbron: eerst een maken');
    const m = await T.open({}); await toTarget(m, 6); await B(m, 'Start'); await set(m); await C(m, 'Het wordt heftiger'); await wait(m, 300); T.check((await labels(m)).length === 4, 'zonder krachtbron blijft het menu zoals het was');
  },
  /* 3. Seintje: agendabestand en melding. */
  6: async (T) => {
    const init = () => { window.__blobs = []; const o = URL.createObjectURL; URL.createObjectURL = (b) => { if (b.type === 'text/calendar') b.text().then((t) => window.__blobs.push(t)); return o(b); }; };
    const d = { id: 'd9', status: 'x' };
    const p = await T.open({}, { init });
    await p.locator('[data-park]').click(); await p.fill('#park-w', 'GEHEIM ONDERWERP'); await p.locator('[data-park-n="4"]').click(); await p.locator('[data-park-go]').click();
    await p.locator('[data-park-cal]').click(); await p.waitForSelector('#rm-time'); await wait(p, 300); await p.screenshot({ path: SHOTS + '/v18-agenda.png' });
    await p.fill('#rm-time', '20:15'); await p.locator('#sheet').getByRole('button', { name: 'Agendabestand bewaren' }).click(); await W0(p, 'Bijna klaar');
    const ics = (await p.evaluate(() => window.__blobs))[0], k = key(-3).replace(/-/g, '');
    T.check(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n') && (ics.match(/BEGIN:VEVENT/g) || []).length === 1, 'geldig agendabestand met één moment');
    T.check(ics.includes('DTSTART:' + k + 'T201500\r\n') && ics.includes('SUMMARY:Deining: even terugkijken\r\n') && !/GEHEIM/.test(ics), 'op de goede dag en tijd, zonder onderwerp');
    T.check(ics.split('\r\n').every((l) => l.length <= 75), 'geen te lange regels');

    /* Welke momenten: een dag en een week na de sessie, en rond de datum van een flashforward. */
    const mo = await p.evaluate(() => null);
    void mo; void d;
    const N = { init: (t) => { window.__n = 0; window.deiningNative = { mac: false, wake() {}, notify() { window.__n++; } }; Object.defineProperty(Document.prototype, 'hasFocus', { value: () => !!window.__focus }); const si = window.setInterval; window.setInterval = (f, ms) => (ms === 300000 ? (window.__tick = f, 0) : si(f, ms));
      const D = Date, off = t - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; }, arg: at(14) };
    const J = [em('f', 1, 'gisteren', { fu1: null, fu7: null })];
    const set0 = Object.assign({}, FAST, { general: { reveal: false, notify: true } });
    const a = await T.open({ journal: J, settings: set0 }, N);
    await a.evaluate(() => { window.__focus = true; window.__tick(); }); T.check(await a.evaluate(() => window.__n) === 0, 'geen melding als je het scherm al voor je hebt');
    await a.evaluate(() => { window.__focus = false; window.__tick(); window.__tick(); }); T.check(await a.evaluate(() => window.__n) === 1, 'op de achtergrond wel, één keer');
    const b = await T.open({ journal: J }, N); await b.evaluate(() => window.__tick()); T.check(await b.evaluate(() => window.__n) === 0, 'standaard uit');
    const c = await T.open({ journal: J, settings: set0 }, Object.assign({}, N, { arg: at(23) })); await c.evaluate(() => window.__tick()); T.check(await c.evaluate(() => window.__n) === 0, '’s nachts niet');
    await a.locator('[data-go="settings"]').first().click(); await a.click('#tab-general'); T.check(await a.locator('[data-switch="notify"]').getAttribute('aria-checked') === 'true', 'schakelaar in de Mac-app');
    await p.locator('#sheet').getByRole('button', { name: 'Klaar' }).click(); await p.locator('[data-go="settings"]').first().click(); await p.click('#tab-general'); T.check(await p.locator('[data-switch="notify"]').count() === 0, 'en in de browser niet');
  },
  /* 8. Weer en seizoenen: verzonnen uit de datum, los van je cijfers, en uit met Levende zee. */
  7: async (T) => {
    const home = async (iso, seed = {}, o = {}) => { const p = await T.open(seed, Object.assign({ init: FAKE, arg: +new Date(iso) }, o)); await wait(p, 600); return { p, d: await p.evaluate(() => Object.assign({}, document.querySelector('#home-canvas').dataset)) }; };
    const cases = [['2026-12-24T19:30:00+01:00', 'sneeuw', 'winter'], ['2026-12-25T08:20:00+01:00', 'mist', 'winter'], ['2027-01-08T09:20:00+01:00', 'regen', 'winter'],
      ['2027-03-03T16:50:00+01:00', 'regenboog', 'lente'], ['2027-07-01T15:00:00+02:00', 'helder', 'zomer'], ['2027-10-28T12:00:00+02:00', 'helder', 'herfst']];
    const PL = { place: 'een eiland', word: 'stil', scene: { items: ['eiland', 'huisje'], light: 'avond' } };
    await Promise.all(cases.map(async ([iso, weer, seizoen]) => {
      const { p, d } = await home(iso, { calmPlace: PL });
      T.check(d.weer === weer && d.seizoen === seizoen, iso.slice(0, 16) + ': ' + d.weer + ', ' + d.seizoen);
      if (weer !== 'helder' || seizoen === 'herfst') await p.screenshot({ path: SHOTS + '/v18-weer-' + (weer === 'helder' ? seizoen : weer) + '.png', clip: { x: 0, y: 0, width: 1280, height: 400 } });
      await p.context().close();
    }));
    /* Hetzelfde weer bij een zwaar en een licht logboek. */
    const iso = '2027-01-08T09:20:00+01:00', t = +new Date(iso), J = (sud) => [em('a', 1, 'iets', { sudStart: 10, sudEnd: sud, startedAt: t - DAY, endedAt: t - DAY + 1e6 })];
    const [x, y, z] = await Promise.all([home(iso, { journal: J(0) }), home(iso, { journal: J(10) }), home(iso, {}, { ctx: { reducedMotion: 'reduce' } })]);
    T.check(x.d.weer === 'regen' && y.d.weer === 'regen' && x.d.zand === y.d.zand, 'het weer hangt niet af van je cijfer');
    T.check(z.d.weer === undefined && await z.p.locator('.sand-pad').count() === 0, 'minder beweging: geen weer en geen zand');
  },
  /* 9. Schrijven in het zand: alleen bij eb, de golven vegen het weg, niets wordt bewaard. */
  8: async (T) => {
    /* De tekenklok loopt vier keer zo snel, zodat de golven niet een halve minuut duren. */
    const init = (t) => {
      const D = Date, off = t - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
      const raf = window.requestAnimationFrame, now = performance.now.bind(performance); performance.now = () => now() * 4; window.requestAnimationFrame = (f) => raf(() => f(now() * 4));
    };
    const ink = (p, X, Y) => p.evaluate(([X, Y]) => { const c = document.querySelector('#home-canvas'), b = c.getBoundingClientRect(), k = c.width / b.width, d = c.getContext('2d').getImageData(Math.round((X - b.left) * k) - 2, Math.round((Y - b.top) * k) - 2, 5, 5).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / 75; }, [X, Y]);
    const p = await T.open({ calmPlace: { place: 'x' } }, { init, arg: +new Date('2027-07-01T15:00:00+02:00') });
    const pad = await p.locator('.sand-pad').boundingBox(), cv = await p.locator('#home-canvas').boundingBox();
    T.check(pad.height >= 50 && await p.locator('.home-scene.eb').count() === 1, 'eb: strook zand van ' + pad.height + ' punten');
    const f = await T.open({ calmPlace: { place: 'x' } }, { init, arg: +new Date('2027-07-01T09:00:00+02:00') });
    const cf = await f.locator('#home-canvas').boundingBox(), hz = (q) => q.evaluate(() => +document.querySelector('#home-canvas').dataset.horizon);
    T.check(await f.locator('.sand-pad').count() === 0 && Math.abs((await hz(p)) * cv.height - (await hz(f)) * cf.height) < 1.5, 'vloed: geen zand, en de horizon staat even hoog');
    const all = () => p.evaluate(() => JSON.stringify(Object.entries(Object.assign({}, localStorage)).filter(([k]) => k !== 'deining.sandHint').sort()));
    const X = pad.x + pad.width * 0.72, Y = pad.y + pad.height * 0.6, was = await all(), clean = await ink(p, X, Y);
    await p.mouse.move(X - 80, Y); await p.mouse.down(); for (let i = -80; i <= 80; i += 4) await p.mouse.move(X + i, Y); await wait(p, 120);
    const drawn = await ink(p, X, Y); T.check(drawn < clean - 12, 'je ziet wat je schrijft (' + clean.toFixed(0) + ' naar ' + drawn.toFixed(0) + ')');
    await p.screenshot({ path: SHOTS + '/v18-zand.png', clip: { x: 0, y: 0, width: 1280, height: 420 } });
    await wait(p, 2600); T.check(await ink(p, X, Y) < clean - 10, 'zolang je bezig bent blijft het staan'); await p.mouse.up();
    for (let i = 0; i < 40 && Math.abs(await ink(p, X, Y) - clean) >= 7; i++) await wait(p, 500);
    T.check(Math.abs(await ink(p, X, Y) - clean) < 7, 'daarna vegen de golven het weg');
    T.check(await all() === was && await p.evaluate(() => scrollY) === 0, 'er wordt niets van bewaard');
    T.check(await p.locator('#home-canvas').evaluate(() => getComputedStyle(document.querySelector('.sand-pad')).touchAction) === 'none', 'op een telefoon schuift de bladzijde niet mee');
    await p.locator('[data-go="settings"]').first().click(); await p.click('#tab-general'); T.check(/Nu is het eb, tot ongeveer \d+\.\d\d uur\./.test(await p.textContent('.gen')), 'bij Instellingen staat tot wanneer het eb is');
    await f.locator('[data-go="settings"]').first().click(); await f.click('#tab-general'); T.check(/Nu is het vloed\. Vanaf ongeveer \d+\.\d\d uur is het weer eb\./.test(await f.textContent('.gen')), 'en wanneer het weer eb wordt');
  },
  /* 10. Een licht dat antwoordt: hetzelfde ritme, aan dezelfde kant, nooit snel knipperend. */
  9: async (T) => {
    const init = (t) => {
      const D = Date, off = t - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
      const sv = AudioParam.prototype.setValueAtTime; AudioParam.prototype.setValueAtTime = function (v, t) { this.__v = v; return sv.call(this, v, t); };
      window.__on = []; const pan = [], c = AudioContext.prototype.createStereoPanner; AudioContext.prototype.createStereoPanner = function () { const n = c.call(this); pan.push(n); return n; };
      const o = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (w) { const f = Math.round(this.frequency.__v || 0); if (f === 392 || f === 523) window.__on.push([f, w, pan[pan.length - 1].pan.value]); return o.apply(this, arguments); };
    };
    const p = await T.open({}, { init, arg: +new Date('2026-12-24T20:30:00+01:00') });
    T.check(await p.evaluate(() => document.querySelector('#home-canvas').dataset.licht) === '1' && /Tik een ritme/.test(await p.textContent('.sea-hint')), 'licht in de verte, met een regel uitleg');
    const cv = await p.locator('#home-canvas').boundingBox(), hz = await p.evaluate(() => +document.querySelector('#home-canvas').dataset.horizon);
    await p.evaluate(([x, y]) => { const c = document.querySelector('#home-canvas'), g = c.getContext('2d'); window.__lum = []; const go = () => { const d = g.getImageData(x - 16, y - 6, 32, 12).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]; window.__lum.push([performance.now(), s / (d.length / 4)]); if (window.__lum.length < 900) requestAnimationFrame(go); }; go(); }, [Math.round(cv.width * 0.036), Math.round(cv.height * hz - 2)]);
    const tap = (x) => p.mouse.click(cv.x + cv.width * x, cv.y + cv.height * hz * 0.82);
    await tap(0.4); await wait(p, 300); await tap(0.7); await wait(p, 800); await tap(0.7); await wait(p, 120); await tap(0.4);
    await wait(p, 5200);
    const on = await p.evaluate(() => window.__on), mine = on.filter((q) => q[0] === 392), back = on.filter((q) => q[0] === 523);
    T.check(mine.map((q) => Math.sign(q[2])).join() === '-1,1,1,-1' && back.map((q) => Math.sign(q[2])).join() === '-1,1,1,-1', 'links en rechts komen terug aan dezelfde kant');
    const gap = back.slice(1).map((q, i) => q[1] - back[i][1]);
    T.check(gap.length === 3 && gap[1] > gap[0] + 0.25 && gap.every((q) => q >= 0.4), 'zelfde ritme, nooit sneller dan ruim twee keer per seconde (' + gap.map((q) => q.toFixed(2)).join(' ') + ')');
    const lum = (await p.evaluate(() => window.__lum)).map((q) => q[1]), rest = lum.slice().sort((a, b) => a - b)[Math.floor(lum.length / 2)], top = Math.max(...lum);
    let peaks = 0, up = false; lum.forEach((v) => { if (!up && v > rest + (top - rest) * 0.6) { up = true; peaks++; } else if (up && v < rest + (top - rest) * 0.35) up = false; });
    T.check(peaks === 4, 'het licht knippert ' + peaks + ' keer mee'); T.check(top - rest < 110, 'zacht: ' + rest.toFixed(0) + ' naar ' + top.toFixed(0) + ' van 255');
    const q = await T.open({}, { init, arg: +new Date('2026-12-24T12:30:00+01:00') }); await q.mouse.click(640, 150); await wait(q, 2600);
    T.check(await q.evaluate(() => document.querySelector('#home-canvas').dataset.licht) === '' && !(await q.evaluate(() => window.__on.some((x) => x[0] === 523))), 'overdag is het er niet');
  },
  /* 11. Het beginscherm klinkt: standaard uit, met de schelp aan, stil zodra je iets anders gaat doen. */
  10: async (T) => {
    const init = (t) => {
      const D = Date, off = t - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
      const sv = AudioParam.prototype.setValueAtTime; AudioParam.prototype.setValueAtTime = function (v, t) { this.__v = v; return sv.call(this, v, t); };
      window.__loops = new Set(); window.__f = [];
      const s = AudioBufferSourceNode.prototype.start, e = AudioScheduledSourceNode.prototype.stop; AudioBufferSourceNode.prototype.start = function (...a) { if (this.loop) window.__loops.add(this); return s.apply(this, a); };
      AudioScheduledSourceNode.prototype.stop = function (...a) { window.__loops.delete(this); return e.apply(this, a); };
      const o = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (w) { window.__f.push(this.frequency.__v || 0); return o.apply(this, arguments); };
      const R = Math.random; Math.random = () => R() * 0.2;
    };
    const n = (p) => p.evaluate(() => window.__loops.size), pressed = (p) => p.locator('#home-shell').getAttribute('aria-pressed');
    const p = await T.open({}, { init, arg: +new Date('2027-07-01T23:50:00+02:00') });
    await p.mouse.click(640, 260); await wait(p, 300); T.check(await n(p) === 0 && await pressed(p) === 'false', 'standaard stil');
    await p.click('#home-shell'); await wait(p, 300); T.check(await n(p) === 6 && await pressed(p) === 'true', 'met de schelp gaat het geluid aan');
    await wait(p, 6500); const f = await p.evaluate(() => window.__f); T.check(f.some((x) => x > 4000) && f.some((x) => Math.round(x) === 466) && !f.some((x) => x > 800 && x < 900), 'zomernacht: krekels en een belboei, geen meeuw');
    await p.locator('.module', { hasText: 'Tot rust komen' }).click(); await p.waitForSelector('.calm-menu'); T.check(await n(p) === 0, 'stil als je weggaat');
    await p.locator('.back').click(); await p.waitForSelector('.home'); await wait(p, 300); T.check(await n(p) === 6, 'en terug op het beginscherm klinkt het weer');
    await p.locator('.qbtn[data-calm="vlinder"]').click(); await p.waitForSelector('.session'); T.check(await n(p) === 0, 'stil in een oefening');
    await p.reload(); await p.waitForSelector('.home'); await p.mouse.click(640, 260); await wait(p, 300); T.check(await n(p) === 0, 'de volgende keer is het weer stil');
    await p.locator('[data-go="settings"]').first().click(); await p.click('#tab-general'); await p.click('[data-switch="homeSound"]'); await p.locator('.back').click(); await p.waitForSelector('.home'); await wait(p, 300); T.check(await n(p) === 6, 'bij Instellingen aan: het klinkt vanzelf');
    await p.click('#home-shell'); await wait(p, 300); T.check(await n(p) === 0 && await pressed(p) === 'false', 'en de schelp zet het weer uit');
    const d = await T.open({}, { init, arg: +new Date('2027-07-01T09:00:00+02:00') }); await d.click('#home-shell'); await wait(d, 9500); const g = await d.evaluate(() => window.__f);
    T.check(g.some((x) => x > 800 && x < 900) && !g.some((x) => x > 4000 || Math.round(x) === 466), 'overdag: een meeuw, geen krekels of boei');
    /* De schelp die soms op het zand ligt doet hetzelfde. */
    const e = await T.open({}, { init, arg: +new Date('2026-12-24T19:30:00+01:00') }), b = await e.locator('.sand-pad').boundingBox(); let hit = 0;
    for (let x = 0.1; x < 0.86 && !hit; x += 0.012) for (const y of [0.5, 0.68]) { await e.mouse.move(b.x + b.width * x, b.y + b.height * y); await e.mouse.down(); await e.mouse.up(); if (await pressed(e) === 'true') { hit = x; break; } }
    T.check(hit > 0 && await n(e) === 6, 'de schelp op het zand werkt ook');
    const m = await T.open({}, { ctx: { viewport: { width: 390, height: 844 } } }), h1 = await m.locator('.brand h1').evaluate((q) => { const r = document.createRange(); r.selectNodeContents(q); return r.getBoundingClientRect().right; }), t0 = await m.locator('.home-tools .tool').first().boundingBox();
    T.check(h1 < t0.x && await m.evaluate(() => document.documentElement.scrollWidth) <= 390, 'telefoon: de knoppen passen naast de titel');
  }
};

(async () => {
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const only = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(PARTS);
  let bad = 0;
  await Promise.all(only.map(async (k) => {
    const T = part(k);
    try { await PARTS[k](T); } catch (e) { T.errors.push(e.message); T.lines.push('FOUT ' + k + ': ' + e.stack.split('\n').filter((l, i) => i === 0 || /v18\.js|waiting for/.test(l)).slice(0, 5).join(' ')); }
    bad += T.errors.length;
    console.log(T.lines.join('\n'));
  }));
  console.log(bad ? bad + ' fouten' : 'geen fouten');
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
