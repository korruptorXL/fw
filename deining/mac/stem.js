// SPDX-License-Identifier: GPL-3.0-or-later
// Deining-stem: zet tekst om in spraak met de natuurlijke stemmen Pim en Nathalie (Nederlands) en Emma (Brits Engels).
// Draait als apart hulpproces naast de app en praat alleen via berichten met de app
// (tekst erin, geluid eruit). Gebruikt sherpa-onnx (Apache-2.0) en espeak-ng (GPL-3.0)
// voor de uitspraak; daarom staat dit hulpprogramma onder de GPL-3.0.
// Licentieteksten en bronnen: voices/LICENSES.
const os = require('os');
const path = require('path');
const sherpa = require('sherpa-onnx-node');

const DIR = process.argv[2] || path.join(__dirname, 'voices');
const VOICES = { pim: 'pim', nathalie: 'nathalie', emma: 'emma' };
/* Emma is Kokoro v1.0 (int8, 'compact'), stem bf_emma. pace: zo gekozen dat het gewone spreektempo van de app (0,92) even
   rustig is als in de stemproef. Het model zelf spreekt altijd op gewone snelheid (1) en de app rekt het geluid daarna uit:
   vraag je het model om traag te spreken, dan plakt het aan korte zinnen een bijgeluid (gemeten met spraakherkenning). gain: ongeveer even luid als Pim. */
const EMMA = { sid: 21, pace: 0.826, gain: 1.25 };
const isEmma = (v) => v === 'emma';
const engines = {};

function emmaConfig() {
  const d = path.join(DIR, 'emma');
  return {
    model: {
      kokoro: {
        model: path.join(d, 'model.onnx'), voices: path.join(d, 'voices.bin'), tokens: path.join(d, 'tokens.txt'),
        dataDir: path.join(DIR, 'espeak-ng-data'), lexicon: path.join(d, 'lexicon.txt'), lang: 'en-gb-x-rp', lengthScale: 1.0
      },
      numThreads: Number(process.env.DEINING_DRADEN) || Math.min(4, Math.max(2, Math.floor(os.cpus().length / 2))),
      provider: 'cpu',
      debug: false
    },
    maxNumSentences: 1
  };
}

/* Stilte voor en na de zin weghalen; de app bepaalt zelf hoe lang het tussen twee zinnen stil is. */
function trim(x, sr, gain) {
  let top = 0;
  for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i]));
  const e = top / 150;
  let a = 0, b = x.length - 1;
  while (a < b && Math.abs(x[a]) < e) a++;
  while (b > a && Math.abs(x[b]) < e) b--;
  const y = x.slice(Math.max(0, a - Math.round(0.06 * sr)), Math.min(x.length, b + Math.round(0.12 * sr)));
  const g = top * gain > 0.97 ? 0.97 / top : gain;
  for (let i = 0; i < y.length; i++) y[i] *= g;
  return y;
}

/* Langzamer of sneller met dezelfde toonhoogte (WSOLA): stukjes van 40 ms, telkens op de plek waar de golf het best aansluit. */
function stretch(x, sr, tempo) {
  if (Math.abs(tempo - 1) < 0.02) return x;
  const N = 2 * Math.round(0.02 * sr), H = N / 2, S = Math.round(0.009 * sr);
  const len = Math.floor(x.length / tempo), y = new Float32Array(len + N), at = (i) => (i >= 0 && i < x.length ? x[i] : 0);
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  let prev = 0;
  for (let k = 0; k * H < len; k++) {
    const want = Math.round(k * H * tempo);
    let best = want;
    if (k) {
      let top = -Infinity;
      const next = prev + H; /* zo zou de golf vanzelf doorlopen */
      for (let d = -S; d <= S; d += 2) {
        let c = 0, e = 1e-9;
        for (let i = 0; i < N; i += 4) { const a = at(want + d + i); c += a * at(next + i); e += a * a; }
        c /= Math.sqrt(e);
        if (c > top) { top = c; best = want + d; }
      }
    }
    for (let i = 0; i < N; i++) y[k * H + i] += at(best + i) * win[i];
    prev = best;
  }
  return y.slice(0, len);
}

function engine(voice) {
  if (!engines[voice] && isEmma(voice)) engines[voice] = new sherpa.OfflineTts(emmaConfig());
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
  if (isEmma(voice)) {
    const e = engine(voice).generate({ text, sid: EMMA.sid, speed: 1, enableExternalBuffer: false });
    return { sampleRate: e.sampleRate, samples: trim(stretch(e.samples, e.sampleRate, speed * EMMA.pace), e.sampleRate, EMMA.gain) };
  }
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
  const out = speak({ voice: process.argv[3] || 'pim', text: process.argv[4] || 'Hallo. Zo klink ik.', speed: Number(process.argv[6]) || 1 });
  if (process.argv[5]) require('fs').writeFileSync(process.argv[5], Buffer.from(out.samples.buffer));
  console.log(JSON.stringify({ sampleRate: out.sampleRate, seconds: +(out.samples.length / out.sampleRate).toFixed(2) }));
}

module.exports = { speak };
