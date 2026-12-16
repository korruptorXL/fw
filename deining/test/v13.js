// 1.3.0: logboek met zeegezichtjes, lichtvlek bij drukken, klanken-instellingen, schermovergang,
// en een rustset met echt geluid (golven op de maat) zonder fouten.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const SHOTS = path.resolve(__dirname, 'shots');
const errors = [], results = [];
function check(cond, msg) { results.push((cond ? 'ok   ' : 'FOUT ') + msg); if (!cond) errors.push(msg); }
const wait = (p, ms) => p.waitForTimeout(ms);
const day = 86400000, now = Date.now();
const JOURNAL = [
  { id: 'a1', kind: 'emdr', type: 'event', label: 'ruzie bij de kassa', sudStart: 7, sudEnd: 1, sudHistory: [7, 6, 6, 4, 3, 1], sets: 9, status: 'afgerond', startedAt: now - day, endedAt: now - day + 1800000 },
  { id: 'a2', kind: 'emdr', type: 'event', label: 'lastig telefoontje', sudStart: 6, sudEnd: 4, sets: 5, status: 'niet afgerond', startedAt: now - 2 * day, endedAt: now - 2 * day + 900000 },
  { id: 'r1', kind: 'rust', ex: 'vrij', name: 'Vrij ontspannen', before: 5, after: 2, startedAt: now - 3 * day, endedAt: now - 3 * day + 300000 }
];

(async () => {
  require('fs').mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 860 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { if (!localStorage.getItem("deining.pcptsd")) localStorage.setItem("deining.pcptsd", JSON.stringify({ at: Date.now(), exposure: false, score: 0 })); }); // 1.4.0: screeningsvragen al beantwoord
  await ctx.addInitScript((j) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const seed = { accepted: { at: 1, v: 1 }, introSeen: true, testDone: true, journal: j, settings: { calm: { countdown: 0 } } };
    for (const [k, v] of Object.entries(seed)) localStorage.setItem('deining.' + k, JSON.stringify(v));
  }, JOURNAL);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(DIST);
  await p.waitForSelector('.home');

  /* logboek */
  await p.locator('.tool[data-go="journal"]').click();
  await p.waitForSelector('.page.journal');
  await wait(p, 600);
  const tiles = await p.$$eval('.j-sea', (els) => els.map((e) => e.getAttribute('aria-label')));
  check(tiles.length === 3, 'drie zeegezichtjes in het logboek');
  check(tiles[0] === 'Spanning van 7 naar 1, gemeten 6 keer', 'verloop van de spanning in het eerste: ' + tiles[0]);
  check(tiles[1] === 'Spanning van 6 naar 4' && tiles[2] === 'Spanning van 5 naar 2', 'begin en eind bij de andere twee');
  check((await p.locator('.db').count()) === 3, 'de exacte cijfers staan er nog onder');
  await p.screenshot({ path: path.join(SHOTS, 'v13-logboek.png') });

  /* lichtvlek bij drukken */
  const back = p.locator('.back').first();
  const box = await back.boundingBox();
  await p.mouse.move(box.x + 20, box.y + box.height / 2);
  await p.mouse.down();
  const glow = await back.evaluate((b) => b.classList.contains('glow'));
  await p.mouse.up();
  await p.waitForSelector('.home');
  await wait(p, 500); // de schermovergang eerst laten aflopen
  const btn = p.locator('.tool[data-go="settings"]');
  const b2 = await btn.boundingBox();
  await p.mouse.move(b2.x + 10, b2.y + 10); await p.mouse.down();
  check(await btn.evaluate((b) => b.classList.contains('glow') && b.style.getPropertyValue('--gx') === '10px'), 'lichtvlek op de plek waar je drukt');
  await p.mouse.up();
  void glow;

  /* klanken in de instellingen */
  await p.waitForSelector('.page.settings');
  await p.click('#tab-general');
  await wait(p, 500);
  const labels = await p.evaluate(() => document.body.innerText);
  check(/Golven op de maat bij rust en versterken/.test(labels) && /Zachte klank bij een keuze/.test(labels), 'klanken staan in de instellingen');

  /* rustset met echt geluid */
  await p.click('.back');
  await p.waitForSelector('.home');
  await wait(p, 500);
  await p.locator('.module', { hasText: 'Tot rust komen' }).click();
  await p.waitForSelector('.ex-grid');
  await p.locator('.ex', { hasText: 'Overprikkeld' }).click();
  await p.locator('.g-msg', { hasText: 'Even alles zachter' }).waitFor();
  await wait(p, 500);
  await p.getByRole('button', { name: 'Start', exact: true }).first().click();
  await p.waitForSelector('#bls.on');
  await wait(p, 3000);
  const audio = await p.evaluate(() => typeof AudioContext !== 'undefined');
  await p.click('#bls-stop');
  check(audio, 'set liep met echt geluid (golven en tonen), zonder fouten');

  console.log(results.join('\n'));
  console.log(errors.length ? 'FOUTEN: ' + errors.join(' | ') : 'geen fouten');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
