// SPDX-License-Identifier: GPL-3.0-or-later
// Deining-stem: zet tekst om in spraak met de natuurlijke stemmen Pim en Nathalie.
// Draait als apart hulpproces naast de app en praat alleen via berichten met de app
// (tekst erin, geluid eruit). Gebruikt sherpa-onnx (Apache-2.0) en espeak-ng (GPL-3.0)
// voor de Nederlandse uitspraak; daarom staat dit hulpprogramma onder de GPL-3.0.
// Licentieteksten en bronnen: voices/LICENSES.
const path = require('path');
const sherpa = require('sherpa-onnx-node');

const DIR = process.argv[2] || path.join(__dirname, 'voices');
const VOICES = { pim: 'pim', nathalie: 'nathalie' };
const engines = {};

function engine(voice) {
  if (!engines[voice]) {
    engines[voice] = new sherpa.OfflineTts({
      model: {
        vits: {
          model: path.join(DIR, voice, 'model.onnx'),
          tokens: path.join(DIR, voice, 'tokens.txt'),
          dataDir: path.join(DIR, 'espeak-ng-data'),
          noiseScale: 0.667,
          noiseScaleW: 0.8,
          lengthScale: 1.0
        },
        numThreads: 2,
        provider: 'cpu',
        debug: false
      },
      maxNumSentences: 1
    });
  }
  return engines[voice];
}

function speak(m) {
  const voice = VOICES[m.voice];
  if (!voice) throw new Error('onbekende stem');
  const text = String(m.text || '').slice(0, 1200);
  const speed = Math.min(1.5, Math.max(0.5, Number(m.speed) || 1));
  // enableExternalBuffer: false, want Electron staat geen geheugen van buiten V8 toe
  const a = engine(voice).generate({ text, sid: 0, speed, enableExternalBuffer: false });
  return { sampleRate: a.sampleRate, samples: a.samples };
}

if (process.parentPort) {
  // als hulpproces van de app (Electron utilityProcess)
  process.parentPort.on('message', (e) => {
    const m = (e && e.data) || {};
    try {
      process.parentPort.postMessage(Object.assign({ id: m.id }, speak(m)));
    } catch (err) {
      process.parentPort.postMessage({ id: m.id, error: String((err && err.message) || err) });
    }
  });
} else if (require.main === module) {
  // los te testen: node stem.js <map met stemmen> <stem> <tekst> <uit.raw>
  const out = speak({ voice: process.argv[3] || 'pim', text: process.argv[4] || 'Hallo. Zo klink ik.', speed: 1 });
  if (process.argv[5]) require('fs').writeFileSync(process.argv[5], Buffer.from(out.samples.buffer));
  console.log(JSON.stringify({ sampleRate: out.sampleRate, seconds: +(out.samples.length / out.sampleRate).toFixed(2) }));
}

module.exports = { speak };
