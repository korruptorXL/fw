// 1.7.0: overzicht en reservekopie, stap in het echt, wachter, wegdrijven, hele voorval, scherper maken, dieren,
// zeebewoners, sterrenbeeld en overtocht. Met ONLY=1,2 draai je losse delen (zie de nummers onderaan).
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
const boat = (p) => p.evaluate(() => document.querySelector('.s-sea').band.state());

const PARTS = {
  /* Een hele sessie: SUD 2 scherper, 0, hele voorval met een extra moment, versterken op tempo, kleine stap, positief slot, walvis. */
  1: async (T) => {
    const p = await T.open({});
    await toTarget(p, 6, { sharp: async () => {
      await W(p, 'Hoe storend'); await tick(p, 2); await B(p, 'Verder');
      await W(p, 'vrij laag'); await p.screenshot({ path: SHOTS + '/v17-scherper.png' });
      T.check(await p.locator('.choice').count() === 3, 'bij een 2: scherper maken, een ander moment, of gewoon verder');
      await C(p, 'Het beeld scherper maken');
      await W(p, 'zo scherp mogelijk'); await B(p, 'Ik heb het');
    } });
    const b0 = await boat(p);
    T.check(b0.leg === 3 && b0.boat > 0.1, 'het bootje vaart mee tot het doelwit (stap ' + b0.leg + ', ' + b0.boat.toFixed(2) + ')');
    await B(p, 'Start'); await set(p); await C(p, 'Het wordt rustiger'); await set(p); await C(p, 'Het wordt rustiger');
    await W(p, 'Hoe storend voelt het nu'); await tick(p, 0); await B(p, 'Verder');
    await W(p, 'Dit beeld voelt neutraal'); await B(p, 'Verder');
    await W(p, 'hele voorval langs'); await C(p, 'Ja, er is nog een moment');
    await W(p, 'Zet het filmpje stil'); await p.fill('#g-text', 'de stilte erna'); await B(p, 'Verder');
    await W(p, 'Hoe storend voelt dat moment'); await tick(p, 3); await B(p, 'Verder');
    await B(p, 'Start'); await set(p); await C(p, 'Het wordt rustiger'); await set(p); await C(p, 'Het wordt rustiger');
    await W(p, 'Hoe storend voelt het nu'); await tick(p, 0); await B(p, 'Verder');
    await W(p, 'neutraal'); await B(p, 'Verder');
    await W(p, 'nog eens langs'); await C(p, 'Nee, het voelt overal rustig');
    await W(p, 'De sets zijn nu kort'); await C(p, 'Die past');
    const b1 = await boat(p);
    T.check(b1.leg === 4, 'na het verwerken vaart het bootje door (stap ' + b1.leg + ')');
    await W(p, 'Hoe waar voelt dat nu'); await tick(p, 6); await B(p, 'Verder');
    const inst = await set(p);
    T.check(/, kort \|/.test(inst), 'versterken: korte set op verwerktempo: ' + inst);
    await W(p, 'Hoe waar voelen'); await tick(p, 7); await B(p, 'Verder'); await W(p, 'Een 7'); await B(p, 'Start'); await set(p);
    await C(p, 'Nee, het voelt rustig'); await C(p, 'Nee, afronden');
    await W(p, 'kleine stap'); await p.screenshot({ path: SHOTS + '/v17-kleine-stap.png' });
    await p.fill('#g-text', 'morgen gewoon gedag zeggen'); await B(p, 'Verder');
    await W(p, 'Knap gedaan'); await tick(p, 0); await B(p, 'Verder');
    await W(p, 'meest positieve'); await p.fill('#g-text', 'dat ik rustig kan blijven'); await B(p, 'Start');
    const pos = await set(p);
    T.check(/dat ik rustig kan blijven/.test(pos) && /kort, langzaam/.test(pos), 'positief slot met één korte, langzame set: ' + pos);
    await W(p, 'nu een 0'); await B(p, 'Verder');
    await W(p, 'opschrijven');
    await wait(p, 470); const t0 = Date.now(); await p.getByRole('button', { name: 'Overslaan', exact: true }).click();
    await p.waitForSelector('#outro.on');
    T.check(await p.getAttribute('#outro', 'data-animal') === 'walvis', 'de eerste keer na verwerken komt er altijd een walvis');
    await wait(p, 6300); await p.screenshot({ path: SHOTS + '/v17-walvis.png' });
    await p.waitForSelector('.home', { timeout: 15000 });
    const dur = (Date.now() - t0) / 1000;
    T.check(dur > 8 && dur < 12, 'slotbeeld met dier duurt ' + dur.toFixed(1) + ' s');
    const j = (await store(p, 'journal'))[0];
    T.check(j.step === 'morgen gewoon gedag zeggen' && j.positive === 'dat ik rustig kan blijven' && j.animal === 'walvis' && j.root === j.id, 'logboek: stap, positief, dier en groep bewaard');
    T.check(j.moments.length === 1 && j.moments[0].image === 'de stilte erna' && j.moments[0].start === 3 && j.moments[0].end === 0, 'logboek: extra moment 3 naar 0 ' + JSON.stringify(j.moments));
    T.check(j.sudEnd === 0 && j.vocEnd === 7, 'logboek: spanning en geloofwaardigheid kloppen');
  },
  /* Wegdrijven: eerst hier en nu, tweede keer het advies om te stoppen, dan zorgvuldig afsluiten met alleen de adem van een walvis. */
  2: async (T) => {
    const p = await T.open({}, { ctx: { viewport: { width: 390, height: 844 } } });
    await toTarget(p, 6);
    await B(p, 'Start'); await set(p); await C(p, 'Ik voel me ver weg');
    await W(p, 'We stoppen even met verwerken'); await p.screenshot({ path: SHOTS + '/v17-ver-weg.png' });
    T.check(/Houd je ogen open/.test(await p.innerText('.session')), 'ver weg: eerst terug naar hier en nu');
    await B(p, 'Gedaan'); await W(p, 'Ben je er weer bij'); await C(p, 'Nog niet helemaal');
    await W(p, 'wat steviger'); await B(p, 'Gedaan'); await W(p, 'Ben je er weer bij'); await C(p, 'Ja, ik ben er weer');
    await W(p, 'kortere en langzamere set'); await B(p, 'Verder');
    const light = await set(p);
    T.check(/kort, lichter/.test(light) && /Ogen open/.test(light), 'daarna een kortere, lichtere set met open ogen: ' + light);
    await C(p, 'Ik voel me ver weg'); await W(p, 'We stoppen even met verwerken'); await B(p, 'Gedaan'); await C(p, 'Ja, ik ben er weer');
    await W(p, 'Je dreef nog een keer weg');
    T.check(await p.locator('.choice').first().innerText().then((x) => /Zorgvuldig afsluiten/.test(x) && /aanbevolen/.test(x)), 'tweede keer: het advies is om af te sluiten');
    await C(p, 'Zorgvuldig afsluiten');
    await W(p, 'Zorgvuldig afsluiten'); await B(p, 'Verder');
    await W(p, 'bergplaats'); await vessel(p); await B(p, 'Verder'); await C(p, 'Het zit erin');
    await W(p, 'rustige plek'); await B(p, 'Start'); await set(p);
    await W(p, 'meest positieve'); await p.fill('#g-text', 'dat ik op tijd stopte'); await B(p, 'Verder');
    await W(p, 'Hoeveel spanning voel je nu'); await tick(p, 3); await B(p, 'Verder');
    await W(p, 'huisarts');
    T.check(await p.getByRole('button', { name: 'Overzicht maken' }).count() === 1, 'na twee keer ver weg: advies en een knop voor het overzicht');
    const bt = await boat(p); T.check(bt.leg === 6, 'ook bij stoppen komt het bootje aan (stap ' + bt.leg + ')');
    await B(p, 'Overzicht maken');
    await p.waitForSelector('#outro.on.is-night');
    T.check(await p.getAttribute('#outro', 'data-animal') === 'adem', 'na zorgvuldig afsluiten alleen de adem van een walvis');
    await wait(p, 4600); await p.screenshot({ path: SHOTS + '/v17-adem.png' });
    await p.mouse.click(40, 60);
    await p.waitForSelector('.page.overview', { timeout: 6000 });
    await p.waitForSelector('#outro', { state: 'hidden' });
    const txt = await p.innerText('#ov-paper');
    T.check(/meldde de gebruiker ver weg/.test(txt) && /2 keer gemeld/.test(txt), 'overzicht noemt het wegraken');
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    T.check(over <= 0, 'overzicht past op een telefoon (' + over + ' px over)');
    await p.screenshot({ path: SHOTS + '/v17-overzicht-m.png', fullPage: true });
    const j = (await store(p, 'journal'))[0];
    T.check(j.away === 2 && j.positive === 'dat ik op tijd stopte' && j.status === 'niet afgerond' && j.animal === 'adem', 'logboek: ' + j.away + ' keer ver weg, positief en dier bewaard');
  },
  /* De wachter: patronen, begrepen, vandaag al verwerkt. */
  3: async (T) => {
    const open = { status: 'niet afgerond', fu1: -1, fu7: -1 };
    const J = [em('a3', 3, 'de boze man', Object.assign({ root: 'a1', sudEnd: 5 }, open)), em('a2', 10, 'de boze man', Object.assign({ root: 'a1', sudEnd: 5 }, open)), em('a1', 20, 'de boze man', Object.assign({ sudEnd: 6 }, open)), em('b1', 12, 'kritiek op mijn brief'), em('c1', 14, 'een klacht'), em('t1', 0.02, 'vandaag', { nc: 'Ik kan het niet', status: 'gestopt' })];
    const p = await T.open({ journal: J });
    const card = () => p.locator('#watch');
    const t = await card().innerText();
    T.check(/zakt niet goed/.test(t) && /3 keer aan ‘de boze man’/.test(t) && /nog een 5/.test(t), 'drie sessies, nog een 5: kaart op het beginscherm');
    await p.locator('[data-watch-ok]').click();
    T.check(await card().count() === 0, 'Begrepen haalt de kaart weg');
    await p.reload(); await p.waitForSelector('.home');
    const t2 = await card().innerText();
    T.check(/Steeds dezelfde gedachte/.test(t2) && /Bij 3 verschillende voorvallen/.test(t2), 'daarna het tweede patroon: dezelfde gedachte');
    await p.locator('[data-watch-ok]').click(); await p.reload(); await p.waitForSelector('.home');
    T.check(await card().count() === 0, 'begrepen patronen komen niet terug');
    await p.click('[data-go="journal"]'); await p.waitForSelector('.page.journal');
    T.check(await p.locator('.journal .watch').count() === 2, 'in het logboek blijven beide patronen staan');
    await p.locator('.back').click(); await p.waitForSelector('.home');
    await p.locator('.module.emdr').click(); await W(p, 'Je hebt vandaag al verwerkt');
    await p.screenshot({ path: SHOTS + '/v17-vandaag-al.png' });
    await C(p, 'Morgen verder'); await p.waitForSelector('.home');
    T.check(true, 'vandaag al verwerkt: benoemd, met een keuze');
    /* geen patroon bij sessies die gewoon zakken */
    const q = await T.open({ journal: [em('x1', 5, 'een'), em('x2', 9, 'twee', { nc: 'Ik ben machteloos' }), em('x3', 12, 'drie', { nc: 'Ik ben niet veilig' })] });
    T.check(await q.locator('#watch').count() === 0, 'drie sessies die gewoon zakten geven geen melding');
  },
  /* Het echte leven: datum van een flashforward, en de kleine stap na een week. */
  4: async (T) => {
    const p = await T.open({ journal: [em('f1', 5, 'de presentatie', { type: 'flashforward', ff: ['Ik klap dicht'], eventAt: key(1), fu7: null, nc: 'Ik kan het niet aan', pc: 'Ik kan het aan' })] });
    const t = await p.innerText('#rl'); await p.screenshot({ path: SHOTS + '/v17-hoe-ging-het.png' });
    T.check(/Hoe ging het\?/.test(t) && /‘de presentatie’/.test(t) && await p.locator('#fu').count() === 0, 'de dag erna één vraag: hoe ging het in het echt');
    await p.locator('[data-rl="mis"]').click();
    await p.locator('[data-rl-go]').click();
    await W(p, 'Vink aan'); await B(p, 'Verder'); await C(p, 'Ja'); await W(p, 'Hoe gespannen'); await B(p, 'Verder');
    await W(p, 'Je weet hoe het gaat'); await B(p, 'Verder'); await W(p, 'rustige plek'); await B(p, 'Verder'); await C(p, 'Nee, ik ben er klaar voor');
    await wait(p, 700);
    const v = await p.locator('#g-text').inputValue().catch(() => '');
    const m = await p.innerText('.g-msg');
    T.check(v === 'de presentatie' || /de presentatie/.test(m), 'ging het mis: verwerken als herinnering, met de naam al ingevuld');
    await wait(p, 470); await p.click('#s-close'); await p.locator('#sheet.on .btn', { hasText: 'Direct stoppen' }).click(); await p.waitForSelector('.home');
    const j = (await store(p, 'journal'))[0];
    T.check(j.eventHow === 'mis' && await p.locator('#rl').count() === 0, 'antwoord bewaard, en niet nog eens gevraagd');
    const q = await T.open({ journal: [em('h1', 8, 'de boze man', { fu1: 0, fu7: null, step: 'gedag zeggen' })] });
    await q.locator('[data-fu="1"]').click();
    const t2 = await q.innerText('#rl');
    T.check(/‘gedag zeggen’/.test(t2), 'na de terugblik van een week komt de kleine stap');
    await q.locator('[data-rl="ja"]').click();
    T.check((await store(q, 'journal'))[0].stepHow === 'ja', 'antwoord op de kleine stap bewaard');
    const r = await T.open({ journal: [em('g1', 5, 'het examen', { type: 'flashforward', eventAt: key(-3), fu7: null, fu1: 0 })] });
    T.check(await r.locator('#rl').count() === 0, 'vóór de datum wordt er niets gevraagd');
  },
  /* Overzicht als pdf, en de reservekopie heen en terug. */
  5: async (T) => {
    const J = [em('a1', 2, 'gesprek met “Zoë” – 100% (echt) \\ raar 😀', { notes: [{ set: 2, text: 'GEHEIME NOTITIE', final: false }], away: 1, moments: [{ image: 'de stilte erna', start: 4, end: 0 }] }), em('b1', 6, 'een klacht', { nc: 'Łódź: ' + 'heellangwoord'.repeat(14) }), rust('r1', 3)];
    for (let i = 0; i < 9; i++) J.push(em('n' + i + 'x', 10 + i, 'voorval ' + i, { nc: 'Gedachte ' + i }));
    const p = await T.open({ journal: J, pcptsd: { at: Date.now(), exposure: true, score: 2 }, vaults: [{ id: 'v1', at: 5, kind: 'fles', word: 'werk' }] });
    await p.click('[data-go="journal"]'); await p.waitForSelector('.page.journal'); await p.locator('.j-tools .btn').click(); await p.waitForSelector('.page.overview');
    const t = await p.innerText('#ov-paper');
    T.check(/11 sessies over 11 voorvallen/.test(t) && /PC-PTSD-5/.test(t) && !/GEHEIME/.test(t) && !/Vlinderknuffel/.test(t), 'standaard: sessies en vragenlijst wel, notities en rustoefeningen niet');
    await p.fill('#ov-name', 'Test Persoon, 1 januari 1980');
    await p.locator('[data-ov="notes"]').check(); await p.locator('[data-ov="rest"]').check(); await p.locator('[data-ov="thoughts"]').uncheck();
    const t2 = await p.innerText('#ov-paper');
    T.check(/GEHEIME NOTITIE/.test(t2) && /Vlinderknuffel/.test(t2) && !/Gedachte 3/.test(t2) && /Test Persoon/.test(t2), 'keuzes werken meteen door in het voorbeeld');
    await p.locator('[data-ov="thoughts"]').check();
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#ov-pdf')]);
    const f = SHOTS + '/v17-overzicht.pdf'; await dl.saveAs(f);
    const raw = fs.readFileSync(f, 'latin1');
    T.check(raw.startsWith('%PDF-1.4') && /%%EOF\s*$/.test(raw) && !/[\x80-\xff]/.test(raw), 'pdf: geldig begin en eind, alleen ASCII (' + raw.length + ' bytes)');
    const x = +/startxref\n(\d+)/.exec(raw)[1], n = +/xref\n0 (\d+)/.exec(raw.slice(x))[1];
    const rows = raw.slice(x).split('\n').slice(3, 2 + n);
    T.check(raw.slice(x, x + 4) === 'xref' && rows.every((r, i) => raw.startsWith((i + 1) + ' 0 obj', +r.slice(0, 10))), 'pdf: alle ' + rows.length + ' verwijzingen kloppen');
    T.check((raw.match(/\/Type \/Page /g) || []).length > 2 && !/Test Persoon/.test(JSON.stringify(await p.evaluate(() => Object.values(localStorage)))), 'pdf: meer pagina\'s; je naam wordt niet bewaard');
    T.check(/\\\(echt\\\)/.test(raw) && /\\\\/.test(raw), 'pdf: haakjes en schuine streep goed weggeschreven');
    /* reservekopie */
    await p.locator('.back').click(); await p.waitForSelector('.page.journal'); await p.locator('.back').click(); await p.waitForSelector('.home');
    await p.click('.tool[data-go="settings"]'); await p.click('#tab-general');
    const [d2] = await Promise.all([p.waitForEvent('download'), p.click('#bk-save')]);
    const bk = SHOTS + '/v17-kopie.json'; await d2.saveAs(bk);
    const kop = JSON.parse(fs.readFileSync(bk, 'utf8'));
    T.check(kop.app === 'deining' && kop.data.journal.length === 12 && !('accepted' in kop.data) && !('draft' in kop.data), 'reservekopie: logboek erin, akkoord en halve sessie niet');
    const q = await T.open({ journal: [em('z9z', 1, 'staat hier al')], calmPlace: null });
    await q.click('.tool[data-go="settings"]'); await q.click('#tab-general');
    await q.setInputFiles('#bk-file', bk); await q.locator('#sheet.on .btn', { hasText: 'Samenvoegen' }).click(); await wait(q, 300);
    const jq = await store(q, 'journal');
    T.check(jq.length === 13 && jq[0].id === 'z9z' && (await store(q, 'calmPlace')).word === 'water' && (await store(q, 'vaults')).length === 1, 'samenvoegen: alles erbij, eigen gegevens blijven (' + jq.length + ')');
    T.check(jq.find((e) => e.id === 'a1').label === J[0].label && JSON.stringify(jq.find((e) => e.id === 'a1').moments) === JSON.stringify(J[0].moments), 'samenvoegen: inhoud ongewijzigd');
    await q.setInputFiles('#bk-file', bk); await q.locator('#sheet.on .btn', { hasText: 'Samenvoegen' }).click(); await wait(q, 300);
    T.check((await store(q, 'journal')).length === 13 && /stond al/.test(await q.innerText('#bk-msg')), 'nog een keer samenvoegen geeft geen dubbele items');
    await q.setInputFiles('#bk-file', bk); await q.locator('#sheet.on .btn', { hasText: 'Vervangen' }).click(); await wait(q, 350); await q.locator('#sheet.on .btn', { hasText: 'Vervangen' }).click(); await wait(q, 300);
    T.check((await store(q, 'journal')).length === 12, 'vervangen, met extra bevestiging: alleen de kopie blijft over');
    /* een vreemd of kwaadaardig bestand */
    const evil = SHOTS + '/v17-fout.json';
    fs.writeFileSync(evil, JSON.stringify({ app: 'deining', v: 1, at: 1, data: { journal: [{ id: '"><img src=x onerror=window.__pwn=1>', kind: 'emdr', label: '<img src=x onerror="window.__pwn=1">', sudStart: '<img src=x onerror="window.__pwn=1">', sudEnd: 99, startedAt: Date.now() - 5000, endedAt: Date.now(), sets: '<b>', animal: '<svg>', eventAt: '"><script>' }, 5, null], settings: { process: { bpm: 'x', color: '"><img>' } }, vaults: [{ id: '<i>', kind: 'bom', word: '<img src=x onerror="window.__pwn=1">' }], onbekend: 1 } }));
    await q.setInputFiles('#bk-file', evil); await q.locator('#sheet.on .btn', { hasText: 'Samenvoegen' }).click(); await wait(q, 300);
    await q.locator('.back').click(); await q.waitForSelector('.home'); await q.click('.tool[data-go="journal"]'); await q.waitForSelector('.page.journal'); await wait(q, 400);
    const bad = (await store(q, 'journal'))[0];
    T.check(await q.evaluate(() => window.__pwn === undefined) && bad.sudStart === null && bad.sudEnd === 10 && bad.sets === 0 && !bad.animal && !bad.eventAt, 'vreemde inhoud in een kopie wordt gezeefd en nooit uitgevoerd');
    fs.writeFileSync(evil, '{"iets":"anders"}');
    await q.locator('.back').click(); await q.waitForSelector('.home'); await q.click('.tool[data-go="settings"]'); await q.click('#tab-general');
    await q.setInputFiles('#bk-file', evil); await wait(q, 300);
    T.check(/geen reservekopie/.test(await q.innerText('#bk-msg')), 'een ander bestand wordt geweigerd, zonder iets te veranderen');
    fs.unlinkSync(evil);
  },
  /* Bewaren binnen claude.ai: via de downloads van de pagina zelf. */
  6: async (T) => {
    for (const [mode, re] of [['ok', /klaar om te bewaren/], ['declined', /Niet bewaard/], ['null', /In deze weergave/]]) {
      const p = await T.open({ journal: [em('a1', 2, 'een klacht')] }, { init: (m) => {
        window.__saved = [];
        window.claude = { use: async (n) => (m === 'null' || n !== 'downloads' ? null : { save: async (r) => { if (m === 'declined') throw { code: 'declined', message: 'x' }; window.__saved.push([r.filename, await r.data.text()]); return { status: 'saved' }; } }) };
      }, arg: mode });
      await p.click('.tool[data-go="journal"]'); await p.waitForSelector('.page.journal'); await p.locator('.j-ov').first().click(); await p.waitForSelector('#ov-pdf'); await wait(p, 200);
      await p.click('#ov-pdf'); await wait(p, 500);
      const msg = await p.innerText('#ov-msg'), s = await p.evaluate(() => window.__saved);
      T.check(re.test(msg) && (mode !== 'ok' || (/^deining-overzicht-\d{4}-\d\d-\d\d\.pdf$/.test(s[0][0]) && s[0][1].startsWith('%PDF'))), 'claude.ai, ' + mode + ': ' + msg);
    }
  },
  /* Dieren in het slotbeeld: kans, afwisseling, nooit afhankelijk van het cijfer, nog een keer met een tik. */
  7: async (T) => {
    const p = await T.open({}, { init: () => { Math.random = () => 0.5; } });
    const calm = async (before, after) => {
      await p.locator('.ex', { hasText: 'Vrij ontspannen' }).click();
      await W(p, 'Hoeveel spanning'); await tick(p, before); await B(p, 'Verder'); await C(p, 'Tot ik zelf stop'); await C(p, 'Nee, alleen het licht'); await B(p, 'Start'); await set(p);
      await W(p, 'Hoeveel spanning voel je nu'); await tick(p, after); await B(p, 'Verder'); await wait(p, 470); await p.getByRole('button', { name: 'Afronden', exact: true }).click();
      await p.waitForSelector('#outro.on'); return p.getAttribute('#outro', 'data-animal');
    };
    await p.locator('.module', { hasText: 'Tot rust komen' }).click(); await p.waitForSelector('.ex-grid');
    const a1 = await calm(5, 8);
    T.check(a1 === 'dolfijn', 'na een rustoefening dolfijnen, ook als de spanning steeg');
    await wait(p, 3500); await p.screenshot({ path: SHOTS + '/v17-dolfijnen.png' });
    const t0 = Date.now();
    await wait(p, 3000);
    /* tik op het water bij de groep: nog een sprong, en het slotbeeld loopt door */
    await p.mouse.click(900, 560); await wait(p, 300);
    T.check(await p.locator('#outro.on').count() === 1 && await p.locator('.ex-grid').count() === 0, 'tik bij de dolfijnen: nog een sprong in plaats van overslaan');
    await p.mouse.click(200, 80); await p.waitForSelector('.ex-grid', { timeout: 2500 });
    T.check(Date.now() - t0 < 6000, 'tik ergens anders: overslaan');
    await p.waitForSelector('#outro', { state: 'hidden' });
    const a2 = await calm(7, 1);
    T.check(a2 === '', 'bij toeval boven één op drie: geen dier, ook niet bij een grote daling');
    await p.mouse.click(200, 80).catch(() => {}); await p.waitForSelector('.ex-grid', { timeout: 9000 });
    const st = await store(p, 'outroAnimal');
    T.check(st.last === 'dolfijn' && st.miss === 1, 'gemiste beurt geteld');
    const j = await store(p, 'journal');
    T.check(j[1].animal === 'dolfijn' && !j[0].animal, 'het dier staat bij de juiste oefening in het logboek');
    /* na vier keer niets toch, en dan niet twee keer hetzelfde */
    const q = await T.open({ outroAnimal: { last: 'dolfijn', miss: 4 } }, { init: () => { Math.random = () => 0.9; } });
    await q.locator('.module', { hasText: 'Tot rust komen' }).click(); await q.locator('.ex', { hasText: 'Vrij ontspannen' }).click();
    await W(q, 'Hoeveel spanning'); await B(q, 'Verder'); await C(q, 'Tot ik zelf stop'); await C(q, 'Nee, alleen het licht'); await B(q, 'Start'); await set(q);
    await W(q, 'Hoeveel spanning voel je nu'); await B(q, 'Verder'); await B(q, 'Afronden'); await q.waitForSelector('#outro.on');
    T.check(await q.getAttribute('#outro', 'data-animal') === 'walvis', 'na vier keer niets altijd een dier, en niet twee keer hetzelfde');
    /* minder beweging: nooit */
    const r = await T.open({}, { ctx: { reducedMotion: 'reduce' } });
    await r.locator('.module', { hasText: 'Tot rust komen' }).click(); await r.locator('.ex', { hasText: 'Vrij ontspannen' }).click();
    await W(r, 'Hoeveel spanning'); await B(r, 'Verder'); await C(r, 'Tot ik zelf stop'); await C(r, 'Nee, alleen'); await B(r, 'Start'); await set(r, 800);
    await W(r, 'Hoeveel spanning voel je nu'); await B(r, 'Verder'); await B(r, 'Afronden'); await r.waitForSelector('#outro.on');
    T.check(await r.getAttribute('#outro', 'data-animal') === '' && !(await store(r, 'outroAnimal')), 'bij minder beweging geen dieren');
  },
  /* Beginscherm: sterrenbeeld 's nachts, zeehond en vissen, zeilboot overdag. */
  8: async (T) => {
    const J = [em('a3', 3, 'de boze man', { root: 'a1' }), em('a2', 10, 'de boze man', { root: 'a1' }), em('a1', 20, 'de boze man'), em('s1', 8, 'gestopt', { status: 'gestopt' }), rust('r1', 1), rust('r2', 45)];
    const night = new Date(); night.setHours(23, 30, 0, 0);
    const count = (p, y0, y1) => p.evaluate(([a, b]) => { const c = document.querySelector('#home-canvas'), g = c.getContext('2d'), d = g.getImageData(Math.round(c.width * 0.35), Math.round(c.height * a), Math.round(c.width * 0.6), Math.round(c.height * (b - a))).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 225 && d[i + 1] > 215 && d[i] >= d[i + 2]) n++; return n; }, [y0, y1]);
    const p = await T.open({ journal: J }, { init: (t) => { const D = Date; const off = t - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; }, arg: night.getTime() });
    await wait(p, 900);
    const e = await T.open({ journal: [] }, { init: (t) => { const D = Date; const off = t - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; }, arg: night.getTime() });
    await wait(e, 900);
    const n1 = await count(p, 0.02, 0.5), n0 = await count(e, 0.02, 0.5);
    T.check(n1 > n0 + 8, 'nacht: eigen sterren aan de hemel (' + n1 + ' tegenover ' + n0 + ' warme pixels zonder sessies)');
    await p.screenshot({ path: SHOTS + '/v17-sterren.png', clip: { x: 0, y: 0, width: 1280, height: 470 } });
    /* alle plekken aftikken tot er een ster antwoordt */
    const hit = await p.evaluate(async () => {
      const c = document.querySelector('#home-canvas'), b = c.getBoundingClientRect(), out = new Set();
      for (let y = 12; y < b.height * 0.58; y += 14) for (let x = 20; x < b.width - 20; x += 14) {
        const el = document.elementFromPoint(b.left + x, b.top + y); if (!el || el.closest('button, a, nav')) continue;
        const tip = document.querySelector('.sea-tip'); tip.textContent = '';
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: b.left + x, clientY: b.top + y }));
        if (tip.textContent) out.add(tip.textContent);
      }
      return [...out];
    });
    T.check(hit.filter((x) => /‘de boze man’/.test(x) && /Eén van je 3 sessies/.test(x)).length === 3 && hit.filter((x) => /Vlinderknuffel/.test(x)).length === 2, 'elke ster vertelt wat het was: ' + hit.length + ' verschillende: ' + hit.join(' | '));
    T.check(!hit.some((x) => /gestopt/.test(x)), 'een gestopte sessie wordt geen ster');
  }
};

(async () => {
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const only = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(PARTS);
  let bad = 0;
  await Promise.all(only.map(async (k) => {
    const T = part(k);
    try { await PARTS[k](T); } catch (e) { T.errors.push(e.message); T.lines.push('FOUT ' + k + ': ' + e.stack.split('\n').filter((l, i) => i === 0 || /v17\.js|waiting for/.test(l)).slice(0, 5).join(' ')); }
    bad += T.errors.length;
    console.log(T.lines.join('\n'));
  }));
  console.log(bad ? bad + ' fouten' : 'geen fouten');
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
