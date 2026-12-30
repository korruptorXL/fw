/* De Engelse app in Electron (Linux-build van dezelfde code), onder Xvfb: Emma met vooraf gemaakte zinnen en zinnen met
   eigen woorden, stoppen, menu's in de goede taal, en van taal wisselen zonder iets kwijt te raken.
   Met een pad erbij test hij een verpakte Linux-build: node test/voices-en.js <pad-naar-Deining> */
const { _electron: electron } = require('playwright');
const path = require('path'), fs = require('fs');
const MAC = path.resolve(__dirname, '../mac'), OUT = path.resolve(__dirname, 'shots'), BIN = process.argv[2];
const USERDATA = path.resolve(__dirname, 'electron-userdata-en' + (BIN ? '-verpakt' : ''));
fs.rmSync(USERDATA, { recursive: true, force: true });
let bad = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FOUT ') + what); if (!ok) bad++; };
(async () => {
  const errors = [];
  const app = await electron.launch({ executablePath: BIN || require(path.join(MAC, 'node_modules/electron')), args: ['--no-sandbox', '--lang=en-GB', '--user-data-dir=' + USERDATA].concat(BIN ? [] : [MAC]) });
  const win = await app.firstWindow();
  win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  win.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await win.waitForSelector('#disc-ok');
  const menu = () => app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.map((i) => i.label).join(','));
  check(await win.evaluate(() => document.documentElement.lang) === 'en', 'eerste start volgt de taal van de computer: Engels');
  check(/Edit,View/.test(await menu()), 'menu in het Engels: ' + await menu());
  await win.setViewportSize({ width: 1120, height: 760 });
  await win.screenshot({ path: OUT + '/en-01-start.png' });
  await win.check('#disc-ok'); await win.waitForTimeout(500); await win.locator('.btn.primary').first().click();
  await win.waitForSelector('.home'); await win.waitForTimeout(800);
  await win.screenshot({ path: OUT + '/en-02-home.png' });

  const r = await win.evaluate(async () => {
    const T = deiningNative.tts, o = {}, one = async (t) => { const t0 = performance.now(), a = await T.speak('emma', t, 0.92); return a && { file: a.file ? a.file.length : 0, sec: a.samples ? +(a.samples.length / a.sampleRate).toFixed(2) : 0, ms: Math.round(performance.now() - t0) }; };
    o.vast = await one('Take a breather.'); o.eigen = await one('Think of the meeting on Tuesday.'); o.nogeens = await one('Think of the meeting on Tuesday.');
    const a = one('This one is being made right now, and it is quite a long sentence.'), b = one('This one is still waiting.'); await new Promise((x) => setTimeout(x, 50)); T.cancel();
    o.wacht = await b; await a; return o;
  });
  console.log('     ' + JSON.stringify(r));
  check(r.vast && r.vast.file > 1000 && r.vast.ms < 200, 'vaste zin komt meteen, uit een bestand');
  check(r.eigen && r.eigen.sec > 1, 'zin met eigen woorden wordt gemaakt');
  check(r.nogeens && r.nogeens.ms < 100, 'dezelfde zin nog eens: uit het geheugen');
  check(r.wacht === null, 'na stoppen worden wachtende zinnen niet meer gemaakt');

  /* Voorlezen in de app zelf: wat klinkt er, en komt er geluid uit? */
  await win.evaluate(() => {
    window.__log = [];
    const o = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { const a = this; __log.push('bestand'); a.addEventListener('ended', () => __log.push('klaar')); a.addEventListener('error', () => __log.push('mislukt')); return o.call(a); };
  });
  await win.locator('.tool[data-go="settings"]').click(); await win.click('#tab-general'); await win.waitForTimeout(400);
  const voice = await win.evaluate(() => { const s = document.querySelector('#gen-voice'); return s && [s.value, s.options[0].textContent]; });
  check(voice && voice[0] === 'deining:emma', 'Emma staat vooraan en is gekozen: ' + JSON.stringify(voice));
  await win.screenshot({ path: OUT + '/en-03-settings.png' });
  await win.click('#gen-try-voice'); await win.waitForTimeout(6000);
  const log = await win.evaluate(() => __log);
  check(log.filter((x) => x === 'klaar').length >= 2 && !log.includes('mislukt'), 'proefzin klinkt: ' + log.join(' '));

  /* Van taal wisselen */
  await win.evaluate(() => localStorage.setItem('deining.journal', JSON.stringify([{ id: 'a1', type: 'rust', title: 'Butterfly hug', ex: 'vlinder', before: 6, after: 3, date: Date.now() - 864e5 }])));
  await win.locator('[data-lang="nl"]').click(); await win.waitForTimeout(1500);
  const nl = await win.evaluate(() => ({ lang: document.documentElement.lang, text: document.body.innerText, n: JSON.parse(localStorage.getItem('deining.journal')).length, voice: (document.querySelector('#gen-voice') || {}).value }));
  check(nl.lang === 'nl' && /Instellingen/.test(nl.text), 'naar Nederlands, en terug in Instellingen');
  check(nl.voice === 'deining:pim' && nl.n === 1, 'Nederlandse stem en logboek zijn er nog');
  check(/Bewerken|Wijzig/.test(await menu()), 'menu in het Nederlands: ' + await menu());
  await win.locator('[data-lang="en"]').click(); await win.waitForTimeout(1500);
  check(await win.evaluate(() => document.documentElement.lang) === 'en' && /Edit/.test(await menu()), 'en weer terug naar Engels');
  check(!errors.length, 'geen fouten' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await app.close();
  console.log(bad ? 'ENGELS NIET OK' : 'ENGELS OK'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
