// Test van de verpakte app (Linux-build, zelfde opbouw als de Mac-app): laden de stemmen vanuit app.asar en Resources/voices?
const { _electron: electron } = require('playwright');
const path = require('path');
const fs = require('fs');
const BIN = process.argv[2];
const USERDATA = path.resolve(__dirname, 'electron-userdata-packaged');
fs.rmSync(USERDATA, { recursive: true, force: true });
(async () => {
  const errors = [];
  const app = await electron.launch({ executablePath: BIN, args: ['--no-sandbox', '--lang=nl', '--user-data-dir=' + USERDATA] });
  const win = await app.firstWindow();
  win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  win.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await win.waitForLoadState('domcontentloaded');
  const packaged = await app.evaluate(({ app: a }) => ({ packaged: a.isPackaged, resources: process.resourcesPath, version: a.getVersion() }));
  console.log('app:', JSON.stringify(packaged));
  const r = await win.evaluate(async () => {
    const t = window.deiningNative && window.deiningNative.tts;
    if (!t) return { bridge: false };
    const out = {};
    for (const v of ['pim', 'nathalie']) {
      const t0 = performance.now(); const a = await t.speak(v, 'Fijn dat het rustiger wordt. Blijf erbij.', 0.92);
      const t1 = performance.now(); const b = await t.speak(v, 'Laat het beeld even los.', 0.92);
      out[v] = a && b ? { sec: +(a.samples.length / a.sampleRate).toFixed(2), eersteMs: Math.round(t1 - t0), tweedeMs: Math.round(performance.now() - t1) } : null;
    }
    return out;
  });
  console.log('stemmen:', JSON.stringify(r));
  console.log('fouten:', errors.length ? errors.join(' | ') : 'geen');
  await app.close();
  const ok = packaged.packaged && r.pim && r.nathalie && r.pim.sec > 1 && r.nathalie.sec > 1 && !errors.length;
  console.log(ok ? 'VERPAKT OK' : 'VERPAKT NIET OK');
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
