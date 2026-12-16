// De begeleider (1.2.0): met voorlezen aan komt elke alinea op zodra hij klinkt, licht het stuk dat klinkt op,
// en gloeit het lichtje boven het gesprek mee met de stem. Zonder stem 'spreekt' het lichtje kort mee.
// De systeemstem is hier nagebootst: elke zin duurt 1,2 seconde.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const SHOTS = path.resolve(__dirname, 'shots');
const errors = [], results = [];
function check(cond, msg) { results.push((cond ? 'ok   ' : 'FOUT ') + msg); if (!cond) errors.push(msg); }
const wait = (p, ms) => p.waitForTimeout(ms);

async function open(browser, speech) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { if (!localStorage.getItem("deining.pcptsd")) localStorage.setItem("deining.pcptsd", JSON.stringify({ at: Date.now(), exposure: false, score: 0 })); }); // 1.4.0: screeningsvragen al beantwoord
  await ctx.addInitScript((speech) => {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    const seed = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, settings: { general: { speech, reveal: true } } };
    for (const [k, v] of Object.entries(seed)) localStorage.setItem('deining.' + k, JSON.stringify(v));
    /* nagebootste systeemstem */
    let queue = [], busy = false, timer = 0;
    window.__said = [];
    function next() {
      const u = queue.shift();
      if (!u) { busy = false; return; }
      busy = true;
      window.__said.push(u.text);
      if (u.onstart) u.onstart();
      timer = setTimeout(() => { if (u.onend) u.onend(); next(); }, u.text.trim() ? 1200 : 10);
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, writable: true, value: function (text) { this.text = text; } });
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices: () => [{ lang: 'nl-NL', voiceURI: 'nl', name: 'Test' }],
      addEventListener() {},
      speak(u) { queue.push(u); if (!busy) next(); },
      cancel() { queue = []; clearTimeout(timer); busy = false; }
    } });
  }, speech);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(DIST);
  await p.waitForSelector('.home');
  await p.locator('.module.emdr').click();
  await p.waitForSelector('.g-msg [data-say]');
  return p;
}
const state = (p) => p.evaluate(() => {
  const els = [...document.querySelectorAll('.g-msg [data-say]')];
  return {
    n: els.length,
    hold: els.filter((e) => e.classList.contains('hold')).length,
    said: els.findIndex((e) => e.classList.contains('said')),
    speaking: document.querySelector('.g-msg').classList.contains('speaking'),
    v: +(getComputedStyle(document.querySelector('.s-scene')).getPropertyValue('--v') || 0)
  };
});

(async () => {
  require('fs').mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();

  const p = await open(browser, true);
  await wait(p, 300);
  const a = await state(p);
  check(a.n >= 2 && a.hold >= 1, 'met stem: eerst ' + a.hold + ' van ' + a.n + ' stukken tekst nog verborgen');
  check(a.speaking && a.said === 0, 'het eerste stuk klinkt en licht op');
  await wait(p, 300);
  const a2 = await state(p);
  check(a2.v > 0.1, 'lichtje gloeit mee met de stem (' + a2.v + ')');
  await p.screenshot({ path: path.join(SHOTS, 'meelezen-1.png') });
  await wait(p, 1300);
  const b = await state(p);
  check(b.said === 1 && b.hold === Math.max(0, a.hold - 1), 'tweede stuk komt op zodra het klinkt (' + b.hold + ' nog verborgen)');
  await p.screenshot({ path: path.join(SHOTS, 'meelezen-2.png') });
  await wait(p, 1300 * a.n + 1500);
  const c = await state(p);
  check(c.hold === 0 && !c.speaking && c.said === -1, 'na het voorlezen staat alles er, niets meer opgelicht');
  await wait(p, 1200);
  check((await state(p)).v === 0, 'lichtje is weer rustig');

  /* zonder stem: alles komt zoals altijd op, het lichtje 'spreekt' even mee */
  const q = await open(browser, false);
  await wait(q, 500);
  const d = await state(q);
  check(d.hold === 0 && !d.speaking, 'zonder stem: niets wordt vastgehouden');
  check(d.v > 0.05, 'zonder stem gloeit het lichtje kort mee (' + d.v + ')');
  await wait(q, 4000);
  check((await state(q)).v === 0, 'daarna rust het lichtje weer');

  /* tik op de tekst: alles meteen zichtbaar */
  const r = await open(browser, true);
  await wait(r, 200);
  await r.locator('.g-msg').click();
  await wait(r, 100);
  check((await state(r)).hold === 0, 'tik op de tekst laat meteen alles zien');

  console.log(results.join('\n'));
  console.log(errors.length ? 'FOUTEN: ' + errors.join(' | ') : 'geen fouten');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
