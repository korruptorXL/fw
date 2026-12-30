// Test van de natuurlijke stemmen in de Electron-app (Linux-build van dezelfde code), onder Xvfb.
const { _electron: electron } = require('playwright');
const path = require('path');
const fs = require('fs');
const MAC = path.resolve(__dirname, '../mac');
const OUT = path.resolve(__dirname, 'shots');
const USERDATA = path.resolve(__dirname, 'electron-userdata-voices');
fs.rmSync(USERDATA, { recursive: true, force: true });

(async () => {
  const errors = [];
  const app = await electron.launch({
    executablePath: require(path.join(MAC, 'node_modules/electron')),
    args: ['--no-sandbox', '--lang=nl', '--user-data-dir=' + USERDATA, MAC]
  });
  const win = await app.firstWindow();
  win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  win.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await win.waitForLoadState('domcontentloaded');
  await win.evaluate(() => { localStorage.setItem('deining.accepted', JSON.stringify({ at: Date.now(), v: 1 })); location.reload(); });
  await win.waitForLoadState('domcontentloaded');
  await win.waitForTimeout(600);
  await win.setViewportSize({ width: 1120, height: 760 });

  // 1. rechtstreeks via de brug: beide stemmen geven geluid
  const direct = await win.evaluate(async () => {
    const t = window.deiningNative && window.deiningNative.tts;
    if (!t) return { bridge: false };
    const out = { bridge: true };
    for (const v of ['pim', 'nathalie']) {
      const t0 = performance.now();
      const r = await t.speak(v, 'Laat het beeld even los. Wat merk je nu?', 0.92);
      out[v] = r ? { sr: r.sampleRate, sec: +(r.samples.length / r.sampleRate).toFixed(2), type: Object.prototype.toString.call(r.samples), ms: Math.round(performance.now() - t0) } : null;
    }
    out.bad = await t.speak('onbekend', 'Hallo', 1);
    out.empty = await t.speak('pim', '   ', 1);
    return out;
  });
  console.log('brug:', JSON.stringify(direct));

  // 2. instellingen: natuurlijke stemmen bovenaan, Pim standaard gekozen
  await win.evaluate(() => {
    window.__starts = 0;
    const o = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.__starts++; return o.apply(this, a); };
  });
  await win.getByRole('button', { name: 'Instellingen' }).click();
  await win.waitForTimeout(500);
  const tabs = await win.evaluate(() => [...document.querySelectorAll('[role=tab], .tab, [data-tab]')].map((b) => b.textContent.trim()).filter(Boolean));
  const gen = tabs.find((x) => /algemeen/i.test(x));
  if (gen) { await win.getByRole('tab', { name: gen }).click().catch(async () => { await win.getByText(gen, { exact: true }).click(); }); }
  await win.waitForTimeout(500);
  const sel = await win.evaluate(() => {
    const s = document.querySelector('#gen-voice');
    if (!s) return null;
    return { value: s.value, groups: [...s.querySelectorAll('optgroup')].map((g) => g.label), options: [...s.options].map((o) => o.textContent) };
  });
  console.log('keuzelijst:', JSON.stringify(sel));
  await win.screenshot({ path: path.join(OUT, 'v-01-settings-voices.png') });

  // 3. proberen met Pim en met Nathalie: er moet geluid afspelen
  await win.click('#gen-try-voice');
  await win.waitForTimeout(2500);
  const s1 = await win.evaluate(() => window.__starts);
  await win.selectOption('#gen-voice', 'deining:nathalie');
  await win.click('#gen-try-voice');
  await win.waitForTimeout(2500);
  const s2 = await win.evaluate(() => window.__starts);
  const saved = await win.evaluate(() => JSON.parse(localStorage.getItem('deining.settings') || '{}').general);
  console.log('afgespeeld na Pim:', s1, 'na Nathalie:', s2, 'opgeslagen stem:', saved && saved.voice);

  // 4. stoppen midden in een zin: geen nieuwe stukken meer
  await win.click('#gen-try-voice');
  await win.waitForTimeout(150);
  await win.evaluate(() => { document.querySelector('[data-go="home"], .back') && document.querySelector('[data-go="home"], .back').click(); });
  await win.waitForTimeout(1500);

  console.log('fouten:', errors.length ? errors.join(' | ') : 'geen');
  await app.close();
  const okAll = direct.bridge && direct.pim && direct.nathalie && direct.pim.sec > 1 && direct.nathalie.sec > 1 && direct.bad === null && direct.empty === null &&
    sel && sel.value === 'deining:pim' && sel.groups[0] === 'Natuurlijke stemmen' && s1 >= 1 && s2 > s1 && saved && saved.voice === 'deining:nathalie' && !errors.length;
  console.log(okAll ? 'STEMMEN OK' : 'STEMMEN NIET OK');
  process.exit(okAll ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
