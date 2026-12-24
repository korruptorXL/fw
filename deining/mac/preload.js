// Brug tussen de pagina en de app: alleen wat nodig is.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deiningNative', {
  mac: process.platform === 'darwin',
  wake: (on) => ipcRenderer.send('deining:wake', !!on),
  // doorschijnend venster (niet als 'Verminder transparantie' aan staat)
  translucent: !!ipcRenderer.sendSync('deining:translucent'),
  // snelstart vanuit de menubalk of het Dock: { calm: 'vrij' } of { view: 'journal' }
  onGo: (cb) => ipcRenderer.on('deining:go', (_e, where) => cb(where && typeof where === 'object' ? { calm: where.calm ? String(where.calm) : undefined, view: where.view ? String(where.view) : undefined } : null)),
  // melding dat er iets klaarstaat om op terug te kijken (de tekst staat vast in de app)
  notify: () => ipcRenderer.send('deining:notify'),
  // natuurlijke stemmen: geeft { sampleRate, samples } terug, of null als het niet lukt
  tts: {
    voices: ['pim', 'nathalie'],
    speak: (voice, text, speed) => ipcRenderer.invoke('deining:tts', { voice: String(voice), text: String(text), speed: Number(speed) || 1 })
  }
});
