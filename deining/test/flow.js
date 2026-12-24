// End-to-end test van Deining in headless Chromium.
const { chromium } = require('playwright');
const path = require('path');

const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const OUT = path.resolve(__dirname, 'shots');
const fs = require('fs');
fs.mkdirSync(OUT, { recursive: true });

const fast = {
  calm: { cycles: 4, countdown: 0 },
  process: { cycles: 4, countdown: 0 },
  general: { reveal: false }
};

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  async function newPage(viewport, seed) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { if (!localStorage.getItem("deining.pcptsd")) localStorage.setItem("deining.pcptsd", JSON.stringify({ at: Date.now(), exposure: false, score: 0 })); }); // 1.4.0: screeningsvragen al beantwoord
    await ctx.addInitScript((s) => {
      if (s && !sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        for (const [k, v] of Object.entries(s)) localStorage.setItem('deining.' + k, JSON.stringify(v));
      }
    }, seed || null);
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(DIST);
    return page;
  }
  const btn = (page, name) => { const l = page.getByRole('button', { name, exact: true }).first(); return { click: async () => { await page.waitForTimeout(470); await l.click(); } }; };
  const choice = (page, text) => { const l = page.locator('.choice', { hasText: text }).first(); return { click: async () => { await page.waitForTimeout(470); await l.click(); }, waitFor: (o) => l.waitFor(o) }; };
  async function waitText(page, text, timeout = 20000) {
    await page.locator('.g-msg', { hasText: text }).first().waitFor({ timeout });
  }
  async function waitSetDone(page) {
    await page.waitForSelector('#bls.on', { timeout: 5000 });
    await page.waitForFunction(() => !document.querySelector('#bls').classList.contains('on'), null, { timeout: 30000 });
  }
  const tick = (page, v) => page.locator('.tick[data-v="' + v + '"]').click();

  /* ---------- Telefoon ---------- */
  const m = await newPage({ width: 390, height: 844 }, { settings: fast });
  await m.waitForSelector('#disc-ok');
  await m.screenshot({ path: OUT + '/m-01-disclaimer.png', fullPage: false });
  await m.check('#disc-ok');
  await btn(m, 'Akkoord, verder').click();
  await m.waitForSelector('.home');
  await m.waitForTimeout(1200);
  await m.screenshot({ path: OUT + '/m-02-home.png' });

  // Tot rust komen: vrij ontspannen
  await m.locator('.module', { hasText: 'Tot rust komen' }).click();
  await m.waitForSelector('.ex-grid');
  await m.screenshot({ path: OUT + '/m-03-calm-menu.png', fullPage: true });
  await m.locator('.ex', { hasText: 'Vrij ontspannen' }).click();
  await waitText(m, 'Hoeveel spanning');
  await tick(m, 7);
  await m.screenshot({ path: OUT + '/m-04-scale.png' });
  await btn(m, 'Verder').click();
  await choice(m, 'Tot ik zelf stop').click();
  await choice(m, 'Ja, rustig in').click();
  await btn(m, 'Start').click();
  await m.waitForSelector('#bls.on');
  await m.waitForTimeout(2600);
  await m.screenshot({ path: OUT + '/m-05-bls-calm.png' });
  await m.click('#bls-stop');
  await waitText(m, 'Hoeveel spanning voel je nu');
  await tick(m, 4);
  await btn(m, 'Verder').click();
  await waitText(m, 'zakte van 7 naar 4');
  await btn(m, 'Afronden').click();
  await m.waitForSelector('.ex-grid');

  // Vlinderknuffel: alleen de instructie bekijken
  await m.locator('.ex', { hasText: 'Vlinderknuffel' }).click();
  await waitText(m, 'Hoeveel spanning');
  await btn(m, 'Verder').click();
  await waitText(m, 'Kruis je armen');
  await m.screenshot({ path: OUT + '/m-06-vlinder.png', fullPage: true });
  await m.click('#s-close');
  await btn(m, 'Stoppen').click();
  await m.waitForSelector('.ex-grid');

  // Verwerken
  await btn(m, 'Terug').click();
  await m.waitForSelector('.home');
  await m.locator('.module.emdr').click();
  await waitText(m, 'zelfhulpversie');
  await m.screenshot({ path: OUT + '/m-07-emdr-intro.png' });
  await btn(m, 'Verder').click();
  await waitText(m, 'Vink aan');
  await m.screenshot({ path: OUT + '/m-08-screening.png', fullPage: true });
  await btn(m, 'Verder').click();
  await choice(m, 'Ja').click();
  await waitText(m, 'Hoe gespannen');
  await btn(m, 'Verder').click();
  await waitText(m, 'werkgeheugen');
  await btn(m, 'Verder').click();
  await waitText(m, 'treinreis');
  await btn(m, 'Duidelijk').click();
  await choice(m, 'Ja, kort').click();
  await m.fill('#g-text', 'een bankje aan het water');
  await btn(m, 'Verder').click();
  await btn(m, 'Start').click();
  await waitSetDone(m);
  await choice(m, 'Ja').click();
  await m.fill('#g-text', 'water');
  await btn(m, 'Verder').click();
  await waitText(m, 'testen');
  await btn(m, 'Test').click();
  await waitSetDone(m);
  await choice(m, 'Prettig zo').click();
  await choice(m, 'Iets wat gebeurd is').click();
  await m.fill('#g-text', 'gesprek met een boze patiënt');
  await btn(m, 'Verder').click();
  await choice(m, 'Ja').click();
  await m.fill('#g-text', 'het moment dat hij ging schreeuwen');
  await btn(m, 'Verder').click();
  await waitText(m, 'negatieve gedachte');
  await m.locator('.cog', { hasText: 'Ik schiet tekort' }).first().click();
  await m.screenshot({ path: OUT + '/m-09-nc.png', fullPage: true });
  await btn(m, 'Verder').click();
  await waitText(m, 'liever over jezelf');
  await m.locator('.cog-suggest .cog').click();
  await btn(m, 'Verder').click();
  await waitText(m, 'Hoe waar voelt dat nu');
  await tick(m, 3);
  await btn(m, 'Verder').click();
  await m.locator('.chip', { hasText: 'Schaamte' }).click();
  await m.locator('.chip', { hasText: 'Onzekerheid' }).click();
  await btn(m, 'Verder').click();
  await waitText(m, 'Hoe storend');
  await tick(m, 6);
  await btn(m, 'Verder').click();
  await m.locator('.chip', { hasText: 'Borst' }).click();
  await btn(m, 'Verder').click();
  await waitText(m, 'We gaan nu verwerken');
  await m.screenshot({ path: OUT + '/m-10-desens-intro.png' });
  await btn(m, 'Start').click();
  await m.waitForSelector('#bls.on');
  await m.waitForTimeout(1500);
  await m.screenshot({ path: OUT + '/m-11-bls-process.png' });
  await waitSetDone(m);
  await m.locator('.choice').first().waitFor();
  await m.screenshot({ path: OUT + '/m-12-after-set.png', fullPage: true });
  await choice(m, 'Het blijft hetzelfde').click();
  await waitSetDone(m);
  await choice(m, 'Het blijft hetzelfde').click();
  await waitText(m, 'Wat wil je proberen');
  await choice(m, 'Geef me een vraag').click();
  await m.waitForSelector('.g-quote');
  await m.screenshot({ path: OUT + '/m-13-interweave.png' });
  await btn(m, 'Start').click();
  await waitSetDone(m);
  await choice(m, 'Het wordt rustiger').click();
  await waitSetDone(m);
  await choice(m, 'Het wordt rustiger').click();
  await waitText(m, 'Hoe storend voelt het nu');
  await tick(m, 0);
  await btn(m, 'Verder').click();
  await waitText(m, 'neutraal');
  await btn(m, 'Verder').click();
  await waitText(m, 'hele voorval langs');
  await choice(m, 'Nee, het voelt overal rustig').click();
  await choice(m, 'Die past').click();
  await waitText(m, 'Hoe waar voelt dat nu');
  await tick(m, 6);
  await btn(m, 'Verder').click();
  await waitSetDone(m);
  await waitText(m, 'Hoe waar voelen de woorden');
  await tick(m, 7);
  await btn(m, 'Verder').click();
  await waitText(m, 'Nog één set');
  await btn(m, 'Start').click();
  await waitSetDone(m);
  await choice(m, 'Nee, het voelt rustig').click();
  await choice(m, 'Nee, afronden').click();
  await waitText(m, 'kleine stap');
  await m.fill('#g-text', 'die collega gewoon gedag zeggen');
  await btn(m, 'Verder').click();
  await waitText(m, 'Knap gedaan');
  await tick(m, 1);
  await btn(m, 'Verder').click();
  await waitText(m, 'meest positieve');
  await m.fill('#g-text', 'dat ik rustig kan blijven');
  await btn(m, 'Start').click();
  await waitSetDone(m);
  await waitText(m, 'Bij de start was het een 6, nu een 1');
  await m.screenshot({ path: OUT + '/m-14-close.png', fullPage: true });
  await btn(m, 'Verder').click();
  await m.fill('#g-text', 'Ik zie nu dat zijn boosheid niet over mij ging.');
  await btn(m, 'Opslaan en afronden').click();
  await m.waitForSelector('.home');
  await m.screenshot({ path: OUT + '/m-15-home-after.png' });

  // Logboek
  await m.locator('.tool[data-go="journal"]').click();
  await m.waitForSelector('.j-list');
  await m.locator('.j-item details').first().locator('summary').click();
  await m.screenshot({ path: OUT + '/m-16-journal.png', fullPage: true });
  await btn(m, 'Terug').click();

  // Terugblik bij een nieuwe sessie, daarna zorgvuldig afsluiten
  await m.locator('.module.emdr').click();
  await waitText(m, 'Je hebt vandaag al verwerkt'); // 1.7.0: de wachter
  await choice(m, 'Toch nu verwerken').click();
  await waitText(m, 'Terugblik');
  await m.screenshot({ path: OUT + '/m-17-reeval.png' });
  await tick(m, 3);
  await btn(m, 'Verder').click();
  await choice(m, 'Ja, verder met dit voorval').click();
  await waitText(m, 'Vink aan');
  await btn(m, 'Verder').click();
  await choice(m, 'Ja').click();
  await btn(m, 'Verder').click();
  await waitText(m, 'Je weet hoe het gaat');
  await btn(m, 'Verder').click();
  await waitText(m, 'rustige plek');
  await btn(m, 'Verder').click();
  await choice(m, 'Nee, ik ben er klaar voor').click();
  await choice(m, 'Ja, dat klopt').click();
  await waitText(m, 'Waar in je lichaam voel je het nu'); // 1.8.0: de plek van nu, zonder de helpende gedachte
  await btn(m, 'Verder').click();
  await btn(m, 'Start').click();
  await waitSetDone(m);
  await choice(m, 'Er komt iets groots of ouds op').click();
  await waitText(m, 'verder dan een klein voorval');
  await choice(m, 'Rustig afsluiten').click();
  await waitText(m, 'Zorgvuldig afsluiten');
  await btn(m, 'Verder').click();
  await waitText(m, 'bergplaats');
  await m.click('#g-vclose');
  await m.waitForSelector('.v-done:not([hidden])', { timeout: 15000 });
  await btn(m, 'Verder').click();
  await choice(m, 'Het zit erin').click();
  await btn(m, 'Start').click();
  await waitSetDone(m);
  await waitText(m, 'meest positieve');
  await btn(m, 'Overslaan').click();
  await waitText(m, 'Hoeveel spanning voel je nu');
  await btn(m, 'Verder').click();
  await waitText(m, 'register op emdr.nl');
  await m.screenshot({ path: OUT + '/m-18-referral.png', fullPage: true });
  await btn(m, 'Afronden').click();
  await m.waitForSelector('.home');

  // Instellingen
  await m.locator('.tool[data-go="settings"]').click();
  await m.waitForSelector('#pv-canvas');
  await m.locator('.preset', { hasText: 'Lichtbalk' }).click();
  await m.waitForTimeout(600);
  await m.screenshot({ path: OUT + '/m-19-settings-lightbar.png' });
  await m.locator('.seg button', { hasText: 'Bewegend licht' }).click();
  await m.locator('.seg button', { hasText: 'Vlinder' }).click();
  await m.locator('.seg button', { hasText: 'Liggende acht' }).click();
  await m.locator('#set-size').fill('70');
  await m.waitForTimeout(700);
  await m.screenshot({ path: OUT + '/m-20-settings-butterfly.png' });
  await btn(m, 'Probeer een set').click();
  await m.waitForTimeout(1200);
  await m.screenshot({ path: OUT + '/m-21-try-set.png' });
  await m.click('#bls-stop');
  await m.locator('#tab-general').click();
  await m.screenshot({ path: OUT + '/m-22-settings-general.png', fullPage: true });
  await btn(m, 'Terug').click();
  await m.locator('.tool[data-go="help"]').click();
  await m.screenshot({ path: OUT + '/m-23-help.png', fullPage: true });

  // Opslag gecontroleerd
  const stored = await m.evaluate(() => JSON.parse(localStorage.getItem('deining.journal') || '[]').map((e) => [e.kind, e.label || e.name, e.status || '', e.sudStart, e.sudEnd, e.before, e.after]));
  console.log('journal:', JSON.stringify(stored));

  /* ---------- Laptop ---------- */
  const d = await newPage({ width: 1280, height: 800 }, { settings: fast, accepted: { at: 1, v: 1 } });
  await d.waitForSelector('.home');
  await d.waitForTimeout(1500);
  await d.screenshot({ path: OUT + '/d-01-home.png' });
  await d.locator('.module.emdr').click();
  await waitText(d, 'zelfhulpversie');
  await btn(d, 'Verder').click();
  await waitText(d, 'Vink aan');
  await d.screenshot({ path: OUT + '/d-02-screening.png' });
  await d.locator('#chk-suicide').check();
  await btn(d, 'Verder').click();
  await waitText(d, 'Je hoeft dit niet alleen');
  await d.screenshot({ path: OUT + '/d-03-crisis.png' });
  await btn(d, 'Naar het begin').click();
  await d.waitForSelector('.home');
  await d.locator('.tool[data-go="settings"]').click();
  await d.waitForSelector('#pv-canvas');
  await d.waitForTimeout(800);
  await d.screenshot({ path: OUT + '/d-04-settings.png' });
  await d.locator('.qbtn').first().waitFor({ state: 'detached' }).catch(() => {});

  /* ---------- Breedte 700 ---------- */
  const t = await newPage({ width: 700, height: 900 }, { settings: fast, accepted: { at: 1, v: 1 } });
  await t.waitForSelector('.home');
  await t.waitForTimeout(1000);
  await t.screenshot({ path: OUT + '/t-01-home.png', fullPage: true });
  const overflow = await t.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const overflowM = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log('horizontal overflow 700px:', overflow, ' 390px:', overflowM);

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
  await browser.close();
})().catch((e) => { console.error('TEST FAILED:', e.message); process.exit(1); });
