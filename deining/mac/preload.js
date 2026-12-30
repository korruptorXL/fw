// Brug tussen de pagina en de app: alleen wat nodig is.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deiningNative', {
  mac: process.platform === 'darwin',
  win: process.platform === 'win32',
  // taal van de menu's, het snelmenu en de melding: 'nl' of 'en'
  lang: (l) => ipcRenderer.send('deining:lang', l === 'en' ? 'en' : 'nl'),
  wake: (on) => ipcRenderer.send('deining:wake', !!on),
  // doorschijnend venster (niet als 'Verminder transparantie' aan staat)
  translucent: !!ipcRenderer.sendSync('deining:translucent'),
  // snelstart vanuit de menubalk of het Dock: { calm: 'vrij' } of { view: 'journal' }
  onGo: (cb) => ipcRenderer.on('deining:go', (_e, where) => cb(where && typeof where === 'object' ? { calm: where.calm ? String(where.calm) : undefined, view: where.view ? String(where.view) : undefined } : null)),
  // melding dat er iets klaarstaat om op terug te kijken (de tekst staat vast in de app)
  notify: () => ipcRenderer.send('deining:notify'),
  // natuurlijke stemmen: geeft { sampleRate, samples } terug, { file } bij een vooraf gemaakte zin, of null als het niet lukt
  tts: {
    voices: ['pim', 'nathalie', 'emma'],
    warm: (voice) => ipcRenderer.send('deining:tts-warm', String(voice)),
    cancel: () => ipcRenderer.send('deining:tts-cancel'),
    speak: (voice, text, speed) => ipcRenderer.invoke('deining:tts', { voice: String(voice), text: String(text), speed: Number(speed) || 1 })
  }
});
