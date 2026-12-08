// Deining als Mac-app: één venster met de web-app, Nederlandse menu's,
// externe links in de browser, en het scherm aan tijdens oefeningen.
const { app, BrowserWindow, Menu, shell, ipcMain, powerSaveBlocker, nativeTheme, utilityProcess } = require('electron');
const path = require('path');

app.setName('Deining');
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
let blocker = null;
const external = (url) => /^(https?|mailto|tel):/i.test(url);

function stopBlocker() {
  if (blocker != null && powerSaveBlocker.isStarted(blocker)) powerSaveBlocker.stop(blocker);
  blocker = null;
}

function createWindow() {
  nativeTheme.themeSource = 'dark';
  const mac = process.platform === 'darwin';
  win = new BrowserWindow({
    width: 1120,
    height: 800,
    minWidth: 380,
    minHeight: 600,
    show: false,
    title: 'Deining',
    backgroundColor: '#0d2b33',
    titleBarStyle: mac ? 'hidden' : 'default',
    trafficLightPosition: { x: 16, y: 13 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      autoplayPolicy: 'no-user-gesture-required'
    }
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (external(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith('file:')) return;
    e.preventDefault();
    if (external(url)) shell.openExternal(url);
  });
  win.on('closed', () => { win = null; stopBlocker(); });
  win.loadFile(path.join(__dirname, 'web', 'index.html'));
}

/* Natuurlijke stemmen (Pim en Nathalie): een apart hulpproces maakt het geluid, helemaal op deze Mac.
   Tekst gaat erin, geluid komt eruit; er gaat niets naar internet. */
const VOICE_IDS = ['pim', 'nathalie'];
let stem = null;
let stemSeq = 0;
const stemWaiting = new Map();
function voicesDir() { return app.isPackaged ? path.join(process.resourcesPath, 'voices') : path.join(__dirname, 'voices'); }
function stemProcess() {
  if (stem) return stem;
  stem = utilityProcess.fork(path.join(__dirname, 'stem.js'), [voicesDir()], { serviceName: 'Deining-stem', stdio: 'ignore' });
  stem.on('message', (m) => {
    const w = m && stemWaiting.get(m.id);
    if (!w) return;
    stemWaiting.delete(m.id);
    if (m.error) w.resolve(null); else w.resolve({ sampleRate: m.sampleRate, samples: m.samples });
  });
  stem.on('exit', () => {
    stem = null;
    for (const w of stemWaiting.values()) w.resolve(null);
    stemWaiting.clear();
  });
  return stem;
}
ipcMain.handle('deining:tts', (_e, req) => {
  const voice = req && VOICE_IDS.includes(req.voice) ? req.voice : null;
  const text = req && typeof req.text === 'string' ? req.text.slice(0, 1200).trim() : '';
  const speed = Math.min(1.5, Math.max(0.5, Number(req && req.speed) || 1));
  if (!voice || !text) return null;
  const id = ++stemSeq;
  return new Promise((resolve) => {
    stemWaiting.set(id, { resolve });
    try { stemProcess().postMessage({ id, voice, text, speed }); } catch (err) { stemWaiting.delete(id); resolve(null); }
  });
});

ipcMain.on('deining:wake', (_e, on) => {
  if (on) {
    if (blocker == null || !powerSaveBlocker.isStarted(blocker)) blocker = powerSaveBlocker.start('prevent-display-sleep');
  } else stopBlocker();
});

function buildMenu() {
  const template = [
    { label: 'Deining', submenu: [
      { role: 'about', label: 'Over Deining' },
      { type: 'separator' },
      { role: 'hide', label: 'Verberg Deining' },
      { role: 'hideOthers', label: 'Verberg andere' },
      { role: 'unhide', label: 'Toon alles' },
      { type: 'separator' },
      { role: 'quit', label: 'Stop Deining' }
    ] },
    { label: 'Wijzig', submenu: [
      { role: 'undo', label: 'Herstel' },
      { role: 'redo', label: 'Opnieuw' },
      { type: 'separator' },
      { role: 'cut', label: 'Knip' },
      { role: 'copy', label: 'Kopieer' },
      { role: 'paste', label: 'Plak' },
      { role: 'selectAll', label: 'Selecteer alles' }
    ] },
    { label: 'Weergave', submenu: [
      { role: 'resetZoom', label: 'Ware grootte' },
      { role: 'zoomIn', label: 'Zoom in' },
      { role: 'zoomOut', label: 'Zoom uit' },
      { type: 'separator' },
      { role: 'togglefullscreen', label: 'Schermvullende weergave' }
    ] },
    { label: 'Venster', submenu: [
      { role: 'minimize', label: 'Minimaliseer' },
      { role: 'zoom', label: 'Zoom' },
      { type: 'separator' },
      { role: 'front', label: 'Alles naar voorgrond' }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { if (stem) { try { stem.kill(); } catch (err) { /* niets */ } } });
app.on('activate', () => { if (!win) createWindow(); });

app.whenReady().then(() => {
  app.setAboutPanelOptions({
    applicationName: 'Deining',
    applicationVersion: app.getVersion(),
    copyright: 'Powered by Incentiv medisch advies. Geen therapie. Alles wat je invult blijft op deze Mac.'
  });
  buildMenu();
  createWindow();
});
