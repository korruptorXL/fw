// Test van de Electron-app (Linux-build van dezelfde code) via Playwright, onder Xvfb.
const { _electron: electron } = require('playwright');
const path = require('path');
const fs = require('fs');
const MAC = path.resolve(__dirname, '../mac');
const OUT = path.resolve(__dirname, 'shots');
const USERDATA = path.resolve(__dirname, 'electron-userdata');
fs.rmSync(USERDATA, { recursive: true, force: true });

async function launch() {
  const app = await electron.launch({
    executablePath: require(path.join(MAC, 'node_modules/electron')),
    args: ['--no-sandbox', '--user-data-dir=' + USERDATA, MAC]
  });
  const win = await app.firstWindow();
  await win.waitForLoadState('domcontentloaded');
  return { app, win };
}

(async () => {
  const errors = [];
  let { app, win } = await launch();
  win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  win.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await win.setViewportSize({ width: 1120, height: 760 });
  const info = await win.evaluate(async () => {
    await document.fonts.ready;
    return {
      title: document.title,
      bridge: !!window.deiningNative, mac: window.deiningNative && window.deiningNative.mac,
      figtree: document.fonts.check('16px Figtree'), newsreader: document.fonts.check('24px Newsreader'),
      url: location.protocol
    };
  });
  console.log('window:', JSON.stringify(info));
  const size = await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; return { bounds: w.getBounds(), min: w.getMinimumSize(), bg: w.getBackgroundColor() }; });
  console.log('native window:', JSON.stringify(size));

  await win.check('#disc-ok');
  await win.waitForTimeout(470); await win.getByRole('button', { name: 'Akkoord, verder', exact: true }).click();
  await win.waitForSelector('.home');

  // Rustoefening: wake lock via de app-brug
  await win.locator('.module', { hasText: 'Tot rust komen' }).click();
  await win.locator('.ex', { hasText: 'Vrij ontspannen' }).click();
  await win.locator('.tick[data-v="6"]').click();
  await win.waitForTimeout(470); await win.getByRole('button', { name: 'Verder', exact: true }).click();
  await win.waitForTimeout(470); await win.locator('.choice', { hasText: 'Tot ik zelf stop' }).click();
  await win.waitForTimeout(470); await win.locator('.choice', { hasText: 'Nee, alleen' }).click();
  await win.waitForTimeout(470); await win.getByRole('button', { name: 'Start', exact: true }).click();
  await win.waitForSelector('#bls.on');
  await win.waitForTimeout(1500);
  const blocking = await app.evaluate(({ powerSaveBlocker }) => {
    for (let i = 0; i < 20; i++) if (powerSaveBlocker.isStarted(i)) return true;
    return false;
  });
  console.log('display sleep blocked during exercise:', blocking);
  await win.screenshot({ path: OUT + '/e-01-bls.png' });
  await win.click('#bls-stop');
  await win.locator('.tick[data-v="3"]').click();
  await win.waitForTimeout(470); await win.getByRole('button', { name: 'Verder', exact: true }).click();
  await win.waitForTimeout(470); await win.getByRole('button', { name: 'Afronden', exact: true }).click();
  await win.waitForSelector('.ex-grid');
  await win.waitForTimeout(300);
  const released = await app.evaluate(({ powerSaveBlocker }) => {
    for (let i = 0; i < 20; i++) if (powerSaveBlocker.isStarted(i)) return false;
    return true;
  });
  console.log('display sleep released after exercise:', released);

  // Externe link mag het venster niet wegnavigeren
  await win.waitForTimeout(470); await win.getByRole('button', { name: 'Terug', exact: true }).click();
  await win.locator('.tool[data-go="help"]').click();
  await win.locator('a[href="https://www.emdr.nl"]').first().click();
  await win.waitForTimeout(800);
  console.log('after external link, still on:', await win.evaluate(() => location.protocol + ' ' + !!document.querySelector('.help')));

  // Mac-weergave nabootsen: ruimte voor de vensterknoppen en een sleepstrook
  await win.evaluate(() => {
    document.documentElement.classList.add('mac-app');
    const s = document.createElement('div'); s.className = 'drag-strip'; document.body.appendChild(s);
  });
  await win.waitForTimeout(470); await win.getByRole('button', { name: 'Terug', exact: true }).click();
  await win.waitForSelector('.home');
  await win.waitForTimeout(900);
  await win.screenshot({ path: OUT + '/e-02-home-mac.png' });
  await win.locator('.module.emdr').click();
  await win.locator('.g-msg', { hasText: 'zelfhulpversie' }).waitFor();
  await win.screenshot({ path: OUT + '/e-03-session-mac.png' });
  await app.close();

  // Opnieuw starten: gegevens moeten bewaard zijn
  ({ app, win } = await launch());
  await win.waitForSelector('.home, #disc-ok');
  const persisted = await win.evaluate(() => ({ home: !!document.querySelector('.home'), journal: JSON.parse(localStorage.getItem('deining.journal') || '[]').length }));
  console.log('after restart:', JSON.stringify(persisted));
  await win.locator('.tool[data-go="settings"]').click();
  await win.click('#pv-try');
  await win.waitForSelector('#bls.on'); await win.waitForTimeout(800);
  await win.click('#bls-stop');
  await win.waitForTimeout(400);
  const freed = await app.evaluate(({ powerSaveBlocker }) => { for (let i = 0; i < 40; i++) if (powerSaveBlocker.isStarted(i)) return false; return true; });
  console.log('display sleep released after test set in settings:', freed);
  await app.close();
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
})().catch((e) => { console.error('TEST FAILED:', e.message); process.exit(1); });
