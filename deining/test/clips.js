// Voorbeeldfilmpjes van versie 1.1.4: de zee volgt je spanning, het afsluitmoment (dag en nacht),
// en de zachte overgangen tussen de vragen. De tijd loopt beeld voor beeld (Playwright-klok);
// CSS-animaties worden met de Web Animations API op dezelfde klok gezet.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const ROOT = path.resolve(__dirname, 'shots/clips');
const OUTDIR = process.env.CLIPS_OUT || path.resolve(__dirname, 'shots');
const FPS = 30;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;

const SEED = { accepted: { at: 1, v: 1 }, testDone: true, calmPlace: { place: 'een bankje aan het water', word: 'water' } };

async function newPage(browser, seed, settings) {
  const page = await browser.newPage({ viewport: { width: 1120, height: 760 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(([d, s]) => {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    if (!sessionStorage.getItem('s')) {
      sessionStorage.setItem('s', '1');
      for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v));
      if (s) localStorage.setItem('deining.settings', JSON.stringify(s));
    }
    /* CSS-animaties op de filmklok */
    window.__anims = new Map();
    window.__sync = (vt) => {
      for (const a of document.getAnimations()) {
        if (!window.__anims.has(a)) window.__anims.set(a, vt);
        try { a.pause(); a.currentTime = Math.max(0, vt - window.__anims.get(a)); } catch (e) { /* niets */ }
      }
    };
  }, [Object.assign({}, SEED, seed || {}), settings || null]);
  await page.clock.install({ time: new Date('2026-12-03T19:00:00') });
  await page.goto(DIST);
  page.errors = errors;
  return page;
}
const wait = (p, ms) => p.waitForTimeout(ms);
async function realStep(p, fn, ms = 900) { await fn(); await wait(p, ms); }

/* Neem een stuk op: per beeld de klok vooruit, CSS bijzetten, schermafbeelding. acts: {frame: fn} */
async function record(page, name, seconds, acts = {}) {
  const dir = path.join(ROOT, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(new Date(now + 200));
  const n = Math.round(seconds * FPS);
  for (let f = 0; f < n; f++) {
    if (acts[f]) await acts[f]();
    await page.clock.runFor(1000 / FPS);
    await page.evaluate((vt) => window.__sync(vt), (f * 1000) / FPS);
    await page.screenshot({ path: path.join(dir, String(f).padStart(4, '0') + '.png') });
  }
  await page.evaluate(() => { for (const a of document.getAnimations()) { try { a.play(); } catch (e) { /* niets */ } } window.__anims.clear(); });
  await page.clock.resume();
  const out = path.join(OUTDIR, name + '.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-movflags', '+faststart', out]);
  console.log('klaar:', out);
  return out;
}

/* schuif de spanningsschaal geleidelijk van a naar b, verdeeld over beelden f0..f1 */
function slide(page, box, a, b, f0, f1, acts) {
  const x = (v) => box.x + 10 + ((box.width - 20) * v) / 10;
  const y = box.y + box.height / 2;
  acts[f0] = async () => { await page.mouse.move(x(a), y); await page.mouse.down(); };
  for (let f = f0 + 1; f <= f1; f++) {
    const k = (f - f0) / (f1 - f0);
    const prev = acts[f];
    acts[f] = async () => { if (prev) await prev(); await page.mouse.move(x(a + (b - a) * k), y); };
  }
  const end = acts[f1];
  acts[f1] = async () => { await end(); await page.mouse.up(); };
}

(async () => {
  const browser = await chromium.launch();
  const all = [];

  /* 1. De zee volgt je spanning */
  if (!ONLY || ONLY.includes('zee')) {
    const p = await newPage(browser, { introSeen: true }, { general: { reveal: false } });
    await p.waitForSelector('.home');
    await realStep(p, () => p.click('[data-go="calm"]'));
    await realStep(p, () => p.click('[data-calm="vrij"]'), 2500);
    const box = await p.locator('#g-scale').boundingBox();
    const acts = {};
    slide(p, box, 5, 9, 30, 75, acts);
    slide(p, box, 9, 1, 165, 255, acts);
    await record(p, 'zee-volgt-spanning', 12.5, acts);
    all.push(...p.errors);
    await p.close();
  }

  /* 2. Afsluitmoment na een rustoefening */
  if (!ONLY || ONLY.includes('zon')) {
    const p = await newPage(browser, { introSeen: true }, { calm: { cycles: 4, countdown: 0 }, general: { reveal: false } });
    await p.waitForSelector('.home');
    await realStep(p, () => p.click('[data-go="calm"]'));
    await realStep(p, () => p.click('[data-calm="vrij"]'));
    await realStep(p, () => p.locator('.tick[data-v="7"]').click(), 300);
    await realStep(p, () => p.getByRole('button', { name: 'Verder', exact: true }).click());
    await realStep(p, () => p.locator('.choice', { hasText: 'Tot ik zelf stop' }).click());
    await realStep(p, () => p.locator('.choice', { hasText: 'Nee, alleen het licht' }).click());
    await realStep(p, () => p.getByRole('button', { name: 'Start', exact: true }).click(), 2500);
    await realStep(p, () => p.click('#bls-stop'), 1500);
    await realStep(p, () => p.locator('.tick[data-v="2"]').click(), 2500);
    await realStep(p, () => p.getByRole('button', { name: 'Verder', exact: true }).click(), 1500);
    const btn = await p.getByRole('button', { name: 'Afronden', exact: true }).boundingBox();
    const acts = { 24: async () => { await p.mouse.click(btn.x + btn.width / 2, btn.y + btn.height / 2); } };
    await record(p, 'afsluitmoment-zonsopgang', 8.5, acts);
    all.push(...p.errors);
    await p.close();
  }

  /* 3. Afsluitmoment 's nachts, na zorgvuldig afsluiten */
  if (!ONLY || ONLY.includes('nacht')) {
    const p = await newPage(browser, { introSeen: true }, { calm: { cycles: 4, countdown: 0 }, process: { cycles: 4, countdown: 0 }, general: { reveal: false } });
    await p.waitForSelector('.home');
    const B = (name, ms) => realStep(p, () => p.getByRole('button', { name, exact: true }).first().click(), ms);
    const C = (t, ms) => realStep(p, () => p.locator('.choice', { hasText: t }).first().click(), ms);
    await realStep(p, () => p.click('.module.emdr'));
    await B('Verder'); await C('Ja'); await B('Verder'); await B('Verder'); await B('Verder');
    await C('Nee, ik ben er klaar voor'); await C('Iets wat gebeurd is');
    await realStep(p, () => p.locator('.chip[data-ex="w1"]').click(), 300); await B('Verder');
    await C('Ja'); await B('Verder');
    await realStep(p, () => p.locator('.cog-suggest .cog').click(), 300); await B('Verder');
    await realStep(p, () => p.locator('.cog-suggest .cog').click(), 300); await B('Verder');
    await B('Verder'); await B('Verder');
    await realStep(p, () => p.locator('.tick[data-v="6"]').click(), 300); await B('Verder');
    await B('Verder');
    await realStep(p, () => p.click('#s-close'), 700);
    await realStep(p, () => p.locator('#sheet.on .btn', { hasText: 'Zorgvuldig afsluiten' }).click());
    await B('Verder'); await B('Verder'); await C('Het zit erin');
    await B('Start', 2500);
    await realStep(p, () => p.click('#bls-stop'), 1500);
    await realStep(p, () => p.locator('.tick[data-v="2"]').click(), 300);
    await B('Verder', 5000);
    const btn = await p.getByRole('button', { name: 'Afronden', exact: true }).boundingBox();
    const acts = { 24: async () => { await p.mouse.click(btn.x + btn.width / 2, btn.y + btn.height / 2); } };
    await record(p, 'afsluitmoment-nacht', 8.5, acts);
    all.push(...p.errors);
    await p.close();
  }

  /* 4. Zachte overgangen tussen de vragen (standaardinstelling: tekst rustig laten verschijnen) */
  if (!ONLY || ONLY.includes('overgang')) {
    const p = await newPage(browser, {}, null);
    await p.waitForSelector('.home');
    await realStep(p, () => p.click('.module.emdr'), 600);
    const at = async (sel) => { const b = await p.locator(sel).first().boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
    const acts = {
      110: () => at('.s-actions .btn.primary'),
      225: () => at('.s-actions .btn.primary'),
      300: () => at('.choice >> nth=0')
    };
    await record(p, 'zachte-overgangen', 13, acts);
    all.push(...p.errors);
    await p.close();
  }

  console.log(all.length ? 'FOUTEN: ' + all.join(' | ') : 'geen fouten');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
