// Test van de voorbeelden: overzichtspagina, starten vanuit een voorbeeld, knopjes in de sessie, paneel.
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/test.html');
const OUT = path.resolve(__dirname, 'shots');
const seed = {
  accepted: { at: 1, v: 1 }, introSeen: true, testDone: true,
  calmPlace: { place: 'een bankje aan het water', word: 'water' },
  settings: { calm: { cycles: 4, countdown: 0 }, process: { cycles: 4, countdown: 0 }, general: { reveal: false } }
};
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  async function open(vp, s) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { if (!localStorage.getItem("deining.pcptsd")) localStorage.setItem("deining.pcptsd", JSON.stringify({ at: Date.now(), exposure: false, score: 0 })); }); // 1.4.0: screeningsvragen al beantwoord
    await ctx.addInitScript((d) => { if (d && !sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem('deining.' + k, JSON.stringify(v)); } }, s);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(DIST);
    return p;
  }
  const btn = (p, n) => { const l = p.getByRole('button', { name: n, exact: true }).first(); return { click: async () => { await p.waitForTimeout(470); await l.click(); } }; };
  const choice = (p, t) => { const l = p.locator('.choice', { hasText: t }).first(); return { click: async () => { await p.waitForTimeout(470); await l.click(); } }; };
  const waitText = (p, t) => p.locator('.g-msg', { hasText: t }).first().waitFor({ timeout: 15000 });
  async function toAssess(p) {
    await waitText(p, 'Vink aan'); await btn(p, 'Verder').click();
    await choice(p, 'Ja').click();
    await waitText(p, 'Hoe gespannen'); await btn(p, 'Verder').click();
    await waitText(p, 'Je weet hoe het gaat'); await btn(p, 'Verder').click();
    await waitText(p, 'rustige plek'); await btn(p, 'Verder').click();
    await choice(p, 'Nee, ik ben er klaar voor').click();
  }

  const m = await open({ width: 390, height: 844 }, seed);
  await m.waitForSelector('.home');
  await btn(m, 'Bekijk voorbeelden').click();
  await m.waitForSelector('.examples');
  await m.screenshot({ path: OUT + '/x-01-examples-phone.png', fullPage: true });
  await m.locator('.ex-item', { hasText: 'boos na je advies' }).getByRole('button', { name: 'Dit herken ik' }).click();
  await toAssess(m);
  await waitText(m, 'Waar gaat het over');
  const label = await m.inputValue('#g-text');
  const pressed = await m.locator('.chip[data-ex="w1"]').getAttribute('aria-pressed');
  console.log('prefilled label:', label, '| chip pressed:', pressed);
  await m.screenshot({ path: OUT + '/x-02-label-chips.png', fullPage: true });
  await btn(m, 'Verder').click();
  await choice(m, 'Ja').click();
  await waitText(m, 'welk moment is nu het naarst');
  console.log('image placeholder:', await m.getAttribute('#g-text', 'placeholder'));
  await btn(m, 'Verder').click();
  await waitText(m, 'negatieve gedachte over jezelf');
  console.log('nc suggestion:', (await m.locator('.cog-suggest').innerText()).replace(/\n/g, ' / '));
  await m.locator('.cog-suggest .cog').click();
  await m.screenshot({ path: OUT + '/x-03-nc-suggest.png' });
  await btn(m, 'Verder').click();
  await waitText(m, 'liever over jezelf');
  console.log('pc suggestion:', (await m.locator('.cog-suggest').innerText()).replace(/\n/g, ' / '));
  await m.click('#s-close');
  await btn(m, 'Direct stoppen').click();
  await m.waitForSelector('.home');

  // Gewoon starten: paneel met voorbeelden bij de keuze, daarna flashforward met voorbeeldknopjes
  await m.locator('.module.emdr').click();
  await toAssess(m);
  await waitText(m, 'Waar wil je aan werken');
  await btn(m, 'Bekijk voorbeelden').click();
  await m.waitForSelector('#sheet.on .ex-sheet');
  await m.screenshot({ path: OUT + '/x-04-sheet.png' });
  await m.locator('#sheet').getByRole('button', { name: 'Terug', exact: true }).click();
  await choice(m, 'Iets waar ik tegen opzie').click();
  await waitText(m, 'Waar zie je tegen op');
  await m.locator('.chip[data-ex="f2"]').click();
  console.log('flash label:', await m.inputValue('#g-text'));
  await btn(m, 'Verder').click();
  /* 1.8.0: twee vragen vooraf */
  await waitText(m, 'Is er iets gebeurd waardoor'); await m.waitForTimeout(500); await m.locator('.choice', { hasText: 'Nee, of ik weet niets' }).click();
  await waitText(m, 'echte kans dat je gevaar loopt'); await m.waitForTimeout(500); await m.locator('.choice', { hasText: 'Nee, het is vooral spannend' }).click();
  await waitText(m, 'Wat is het ergste');
  console.log('worst placeholder:', await m.getAttribute('#g-text', 'placeholder'));
  await m.click('#s-close');
  await btn(m, 'Direct stoppen').click();
  await m.waitForSelector('.home');

  // Uitleg vooraf: paneel met voorbeelden
  const n = await open({ width: 390, height: 844 }, { settings: seed.settings });
  await n.waitForSelector('#disc-ex');
  await n.click('#disc-ex');
  await n.waitForSelector('#sheet.on .ex-sheet');
  console.log('disclaimer sheet ok');

  const d = await open({ width: 1280, height: 800 }, seed);
  await d.waitForSelector('.home');
  await btn(d, 'Bekijk voorbeelden').click();
  await d.waitForSelector('.examples');
  await d.screenshot({ path: OUT + '/x-05-examples-desktop.png', fullPage: true });
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log('overflow phone:', overflow);
  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no errors');
  await browser.close();
})().catch((e) => { console.error('TEST FAILED:', e.message); process.exit(1); });
