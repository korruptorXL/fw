// Deining als app voor de Mac en voor Windows: één venster met de web-app, menu's in het Nederlands of Engels,
// externe links in de browser, en het scherm aan tijdens oefeningen.
const { app, BrowserWindow, Menu, Tray, nativeImage, shell, ipcMain, session, powerSaveBlocker, nativeTheme, utilityProcess, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const MAC = process.platform === 'darwin', WIN = process.platform === 'win32';
/* De pagina kiest de taal (Instellingen, of bij de eerste start de taal van de computer) en geeft die door. */
let lang = 'nl';
const t = (nl, en) => (lang === 'en' ? en : nl);

app.setName('Deining');
if (WIN) app.setAppUserModelId('nl.deining.app');
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
let tray = null;
let blocker = null;
/* Doorschijnend venster, behalve als 'Verminder transparantie' aan staat in Toegankelijkheid. */
const translucent = () => MAC && !nativeTheme.prefersReducedTransparency;
ipcMain.on('deining:translucent', (e) => { e.returnValue = translucent(); });
const external = (url) => /^(https?|mailto|tel):/i.test(url);

function stopBlocker() {
  if (blocker != null && powerSaveBlocker.isStarted(blocker)) powerSaveBlocker.stop(blocker);
  blocker = null;
}

function createWindow() {
  nativeTheme.themeSource = 'dark';
  win = new BrowserWindow({
    width: 1120,
    height: 800,
    minWidth: 380,
    minHeight: 600,
    show: false,
    title: 'Deining',
    backgroundColor: translucent() ? '#00000000' : '#0d2b33',
    vibrancy: translucent() ? 'under-window' : undefined,
    visualEffectState: 'active',
    titleBarStyle: MAC ? 'hidden' : 'default',
    autoHideMenuBar: !MAC, /* op Windows komt het menu met Alt */
    icon: MAC ? undefined : path.join(__dirname, 'icon-256.png'),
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
  win.on('focus', () => badge(''));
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

/* Natuurlijke stemmen (Pim en Nathalie, en Emma in het Engels): een apart hulpproces maakt het geluid, helemaal op deze
   computer. Tekst gaat erin, geluid komt eruit; er gaat niets naar internet. */
const VOICE_IDS = ['pim', 'nathalie', 'emma'];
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
function synth(voice, text, speed) {
  const id = ++stemSeq;
  return new Promise((resolve) => {
    stemWaiting.set(id, { resolve });
    try { stemProcess().postMessage({ id, voice, text, speed }); } catch (err) { stemWaiting.delete(id); resolve(null); }
  });
}
/* Emma is zwaarder. De vaste zinnen zijn daarom vooraf gemaakt (tools/zinnen.js). De rest gaat één voor één naar het
   hulpproces, zodat wat niet meer nodig is uit de rij kan. Wat gemaakt is, blijft zolang de app open is in het geheugen;
   er komt niets op schijf, want het kan om je eigen woorden gaan. */
const lineFile = (text) => path.join(voicesDir(), 'emma', 'zinnen', crypto.createHash('sha1').update(text).digest('hex').slice(0, 20) + '.ogg');
const made = new Map();
let queue = [], busy = false;
async function nextInQueue() {
  if (busy || !queue.length) return;
  busy = true;
  const q = queue.shift();
  let res = made.get(q.key) || null;
  if (!res) {
    res = await synth('emma', q.text, q.speed);
    if (res) { made.set(q.key, res); if (made.size > 40) made.delete(made.keys().next().value); }
  }
  busy = false;
  q.resolve(res);
  nextInQueue();
}
ipcMain.handle('deining:tts', async (_e, req) => {
  const voice = req && VOICE_IDS.includes(req.voice) ? req.voice : null;
  const text = req && typeof req.text === 'string' ? req.text.slice(0, 1200).trim() : '';
  const speed = Math.min(1.5, Math.max(0.4, Number(req && req.speed) || 1));
  if (!voice || !text) return null;
  if (voice !== 'emma') return synth(voice, text, speed);
  try { return { file: fs.readFileSync(lineFile(text)) }; } catch (err) { /* niet vooraf gemaakt */ }
  return new Promise((resolve) => { queue.push({ key: speed + '|' + text, text, speed, resolve }); nextInQueue(); });
});
ipcMain.on('deining:tts-cancel', () => { const q = queue; queue = []; q.forEach((x) => x.resolve(null)); });
ipcMain.on('deining:tts-warm', (_e, voice) => { if (VOICE_IDS.includes(voice)) synth(voice, voice === 'emma' ? 'Ready.' : 'Hallo.', 1); });

ipcMain.on('deining:wake', (_e, on) => {
  if (on) {
    if (blocker == null || !powerSaveBlocker.isStarted(blocker)) blocker = powerSaveBlocker.start('prevent-display-sleep');
  } else stopBlocker();
});

/* 1.8.0: een seintje dat er iets klaarstaat om op terug te kijken. De tekst staat vast en zegt nooit waar het over ging.
   macOS toont alleen meldingen van ondertekende apps (UNNotification); lukt het niet, dan blijft het bolletje op het
   Dock-icoon over. Windows toont meldingen alleen van apps met een snelkoppeling in het startmenu; daarom gaat het daar via
   het icoon naast de klok, met een stip op de taakbalk. */
let note = null;
function badge(text) {
  if (app.dock) app.dock.setBadge(text);
  if (WIN && win) {
    win.setOverlayIcon(text ? nativeImage.createFromPath(path.join(__dirname, 'stip.png')) : null, text ? t('Even terugkijken', 'Time to look back') : '');
    win.flashFrame(!!text && !win.isFocused());
  }
}
ipcMain.on('deining:notify', () => {
  badge('1');
  try {
    const body = t('Even terugkijken', 'Time to look back');
    if (WIN) { if (tray) tray.displayBalloon({ title: 'Deining', content: body, iconType: 'custom', icon: nativeImage.createFromPath(path.join(__dirname, 'icon-256.png')), noSound: true }); return; }
    if (!Notification.isSupported()) return;
    note = new Notification({ title: 'Deining', body, silent: true });
    note.on('click', () => { note = null; goTo({ view: 'home' }); });
    note.on('failed', () => { note = null; });
    note.show();
  } catch (err) { /* alleen het bolletje */ }
});

/* Snelstart: vanuit de menubalk en het Dock (Windows: het icoon naast de klok en de taakbalk) meteen een oefening of het logboek. */
const quick = () => [
  { label: t('Vrij ontspannen', 'Just relax'), go: { calm: 'vrij' } },
  { label: t('Vlinderknuffel', 'Butterfly hug'), go: { calm: 'vlinder' } },
  { label: t('Rustige plek', 'Calm place'), go: { calm: 'plek' } },
  { label: t('Cyclisch zuchten', 'Cyclic sighing'), go: { calm: 'zuchten' } },
  { label: t('Spierontspanning', 'Muscle relaxation'), go: { calm: 'pmr' } },
  { label: t('Overprikkeld', 'Overstimulated'), go: { calm: 'prikkels' } },
  { label: t('Krachtbron oproepen', 'Call on a source of strength'), go: { calm: 'oproep' } },
  { label: t('Werkdag afsluiten', 'Switch off from work'), go: { calm: 'werkdag' } }
];
function goTo(where) {
  const send = () => { if (win && where) win.webContents.send('deining:go', where); };
  if (!win) { createWindow(); win.webContents.once('did-finish-load', () => setTimeout(send, 400)); return; }
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
  send();
}
/* Uit de takenlijst op de Windows-taakbalk: Deining.exe --go=calm:vrij */
function goArg(argv) {
  const m = /^--go=(calm|view):([a-z]{1,20})$/.exec((argv || []).find((x) => x.startsWith('--go=')) || '');
  return m ? { [m[1]]: m[2] } : null;
}
function quickItems() {
  return [
    ...quick().map((q) => ({ label: q.label, click: () => goTo(q.go) })),
    { type: 'separator' },
    { label: t('Logboek', 'Journal'), click: () => goTo({ view: 'journal' }) }
  ];
}
function buildTray() {
  if (!tray) {
    const img = nativeImage.createFromPath(path.join(__dirname, MAC ? 'trayTemplate.png' : WIN ? 'icon.ico' : 'icon-256.png'));
    if (img.isEmpty()) return;
    if (MAC) img.setTemplateImage(true);
    tray = new Tray(img);
    tray.setToolTip('Deining');
    if (WIN) {
      tray.on('click', () => goTo(null));
      tray.on('balloon-click', () => goTo({ view: 'home' }));
    }
  }
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Deining', click: () => goTo({ view: 'home' }) },
    { type: 'separator' },
    { label: t('Tot rust komen', 'Find calm'), enabled: false },
    ...quickItems(),
    { type: 'separator' },
    { role: 'quit', label: MAC ? t('Stop Deining', 'Quit Deining') : t('Deining afsluiten', 'Exit Deining') }
  ]));
  if (app.dock) app.dock.setMenu(Menu.buildFromTemplate(quickItems()));
  if (WIN) {
    app.setUserTasks([...quick(), { label: t('Logboek', 'Journal'), go: { view: 'journal' } }].map((q) => ({
      program: process.execPath, arguments: '--go=' + Object.entries(q.go)[0].join(':'), iconPath: process.execPath, iconIndex: 0, title: q.label, description: q.label
    })));
  }
}

function buildMenu() {
  const edit = [
    { role: 'undo', label: MAC ? t('Herstel', 'Undo') : t('Ongedaan maken', 'Undo') },
    { role: 'redo', label: t('Opnieuw', 'Redo') },
    { type: 'separator' },
    { role: 'cut', label: MAC ? t('Knip', 'Cut') : t('Knippen', 'Cut') },
    { role: 'copy', label: MAC ? t('Kopieer', 'Copy') : t('Kopiëren', 'Copy') },
    { role: 'paste', label: MAC ? t('Plak', 'Paste') : t('Plakken', 'Paste') },
    { role: 'selectAll', label: MAC ? t('Selecteer alles', 'Select All') : t('Alles selecteren', 'Select all') }
  ];
  const view = [
    { role: 'resetZoom', label: t('Ware grootte', 'Actual Size') },
    { role: 'zoomIn', label: t('Zoom in', 'Zoom In') },
    { role: 'zoomOut', label: t('Zoom uit', 'Zoom Out') },
    { type: 'separator' },
    { role: 'togglefullscreen', label: MAC ? t('Schermvullende weergave', 'Full Screen') : t('Volledig scherm', 'Full screen') }
  ];
  const template = MAC ? [
    { label: 'Deining', submenu: [
      { role: 'about', label: t('Over Deining', 'About Deining') },
      { type: 'separator' },
      { role: 'hide', label: t('Verberg Deining', 'Hide Deining') },
      { role: 'hideOthers', label: t('Verberg andere', 'Hide Others') },
      { role: 'unhide', label: t('Toon alles', 'Show All') },
      { type: 'separator' },
      { role: 'quit', label: t('Stop Deining', 'Quit Deining') }
    ] },
    { label: t('Wijzig', 'Edit'), submenu: edit },
    { label: t('Weergave', 'View'), submenu: view },
    { label: t('Venster', 'Window'), submenu: [
      { role: 'minimize', label: t('Minimaliseer', 'Minimise') },
      { role: 'zoom', label: 'Zoom' },
      { type: 'separator' },
      { role: 'front', label: t('Alles naar voorgrond', 'Bring All to Front') }
    ] }
  ] : [
    { label: 'Deining', submenu: [
      { role: 'about', label: t('Over Deining', 'About Deining') },
      { type: 'separator' },
      { role: 'quit', label: t('Afsluiten', 'Exit') }
    ] },
    { label: t('Bewerken', 'Edit'), submenu: edit },
    { label: t('Beeld', 'View'), submenu: view }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function applyLanguage() {
  app.setAboutPanelOptions({
    applicationName: 'Deining',
    applicationVersion: app.getVersion(),
    iconPath: MAC ? undefined : path.join(__dirname, 'icon-256.png'),
    copyright: 'Powered by Incentiv medisch advies. ' + (MAC
      ? t('Geen therapie. Alles wat je invult blijft op deze Mac.', 'Not therapy. Everything you enter stays on this Mac.')
      : t('Geen therapie. Alles wat je invult blijft op deze computer.', 'Not therapy. Everything you enter stays on this computer.'))
  });
  buildMenu();
  try { buildTray(); } catch (err) { /* geen icoon in de menubalk, de app werkt gewoon */ }
}
ipcMain.on('deining:lang', (_e, l) => {
  const next = l === 'en' ? 'en' : 'nl';
  if (next === lang) return;
  lang = next;
  applyLanguage();
});

app.on('second-instance', (_e, argv) => {
  const go = goArg(argv);
  if (go || !win) { goTo(go); return; }
  if (win.isMinimized()) win.restore();
  win.focus();
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { if (stem) { try { stem.kill(); } catch (err) { /* niets */ } } });
app.on('activate', () => { if (!win) createWindow(); });

app.whenReady().then(() => {
  lang = /^nl/i.test(app.getLocale()) ? 'nl' : 'en';
  applyLanguage();
  /* Buiten de Mac haalt Chromium anders woordenlijsten voor de spellingcontrole van internet; de app gebruikt die niet. */
  if (!MAC) session.defaultSession.setSpellCheckerLanguages([]);
  const go = goArg(process.argv);
  if (go) goTo(go); else createWindow();
});
