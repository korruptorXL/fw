/* Maakt vooraf alle vaste Engelse zinnen van de begeleider met de stem Emma: mac/voices/emma/zinnen/<sleutel>.ogg.
   Zo hapert de begeleiding niet op een langzame computer; alleen zinnen met eigen woorden maakt de app ter plekke.
   Nodig: de stemmen in mac/voices (zie README) en ffmpeg met libopus.
   Gebruik: node tools/zinnen.js          (maakt wat ontbreekt, ruimt op wat niet meer bestaat)
            node tools/zinnen.js --lijst  (laat alleen de zinnen zien) */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const { execFileSync, fork } = require('child_process');
const { run } = require('./vertaal.js');
const root = path.resolve(__dirname, '..'), OUT = path.join(root, 'mac/voices/emma/zinnen');
const key = (t) => crypto.createHash('sha1').update(t).digest('hex').slice(0, 20); /* zelfde als in mac/main.js */

if (process.argv[2] === '--maak') {
  process.argv[2] = path.join(root, 'mac/voices');
  const { speak } = require('../mac/stem.js');
  process.on('message', (t) => {
    if (!t) process.exit(0);
    const a = speak({ voice: 'emma', text: t, speed: 0.92 }), f = path.join(OUT, key(t) + '.ogg');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(a.sampleRate), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libopus', '-b:a', '40k', '-application', 'voip', f + '.deel.ogg'], { input: Buffer.from(a.samples.buffer, a.samples.byteOffset, a.samples.byteLength) });
    fs.renameSync(f + '.deel.ogg', f);
    process.send(t);
  });
} else {
  /* Dezelfde zinsplitser als in de app */
  const src = fs.readFileSync(path.join(root, 'src/js/50-guide.js'), 'utf8');
  const sentences = new Function(src.match(/function sentences\(t\) \{.*\}\n/)[0] + 'return sentences;')();
  const FILES = ['35-bls.js', '40-content.js', '50-guide.js', '55-kracht.js', '60-calm.js', '70-protocol.js', '77-neerleggen.js'];
  const SKIP = ['label', 'hint', 'ph', 'placeholder', 'aria', 'low', 'high', 'mins', 'desc', 'otherPlaceholder', 'suggestLabel', 'moment', 'worst'];
  const set = new Set();
  const add = (t) => { set.add(t); const x = t.replace(/\b([Ff])ollow the light\b( with your eyes)?/g, (_, v) => (v === 'F' ? 'L' : 'l') + 'isten to the tones'); set.add(x); };
  const made = run(path.join(root, 'src/js'), path.join(root, 'src/i18n/en.json'));
  /* De vaste gedachten en plekken in het lichaam, om in te vullen in zinnen als 'Say in your mind: {nc}.' */
  const L = new Function('EN', made.out['40-content.js'].match(/const LISTS = \{[\s\S]*?\n\};/)[0] + 'return LISTS;')(true);
  const pairs = L.cognitions.flatMap((g) => g.items);
  const FILL = { nc: pairs.map((x) => x[0]), pc: pairs.map((x) => x[1]).concat('I can handle this'), body: L.body.map((x) => x.toLowerCase()) };
  const fill = (s) => {
    const names = s.match(/\{\w+\}/g) || [];
    if (names.length === 1 && FILL[names[0].slice(1, -1)]) FILL[names[0].slice(1, -1)].forEach((v) => add(s.replace(names[0], () => v)));
  };
  for (const x of made.texts) {
    const own = FILES.includes(x.file) && !SKIP.includes(x.key), voiceTest = x.en.startsWith('Hello. This is how I sound');
    if ((!own && !voiceTest) || /[<>]/.test(x.en)) continue;
    if (/^e\.g\./.test(x.en)) continue;
    const first = /^\s*[A-Z‘]/.test(x.en);
    sentences(x.en.replace(/\s+/g, ' ').trim()).forEach((s, i) => {
      if (i === 0 && !first) return;                                 /* het staartje van een zin */
      if (/[{}]/.test(s)) { fill(s); return; }                       /* eigen woorden, of een van de vaste gedachten */
      if (!/[.?!…][’”)]*$/.test(s) && !(x.key === 'title' && x.whole)) return; /* geen hele zin */
      add(s);
    });
  }
  /* Zinnen die de app uit losse stukjes maakt */
  ['0 is neutral, 10 is the worst you can imagine.', 'Think once more of the event.', 'Think once more of the worst image.', 'How is the image of your place now?', 'How is the image now?'].forEach(add);
  ['Think of the event, and say in your mind: {pc}.', 'Think of the worst image, and say in your mind: {pc}.'].forEach(fill);
  add('Pause it, and add the words: I can handle this.');
  for (let a = 0; a <= 10; a++) {
    add('Your tension stayed at ' + a + '.');
    for (let b = 0; b < a; b++) { add('Your tension went down from ' + a + ' to ' + b + '.'); add('It has gone down from ' + a + ' to ' + b + '.'); }
  }
  const all = [...set];
  if (process.argv[2] === '--lijst') { console.log(all.join('\n')); process.exit(0); }
  fs.mkdirSync(OUT, { recursive: true });
  const want = new Set(all.map((t) => key(t) + '.ogg'));
  fs.readdirSync(OUT).forEach((f) => { if (!want.has(f)) fs.unlinkSync(path.join(OUT, f)); });
  const todo = all.filter((t) => !fs.existsSync(path.join(OUT, key(t) + '.ogg')));
  console.log(all.length + ' zinnen, ' + todo.length + ' te maken');
  let left = todo.length;
  for (let i = 0; i < Math.min(os.cpus().length, left); i++) {
    const w = fork(__filename, ['--maak'], { env: Object.assign({}, process.env, { DEINING_DRADEN: '1' }) });
    const next = () => w.send(todo.length ? todo.shift() : null);
    w.on('message', () => { if (--left % 50 === 0) console.log('nog ' + left); next(); });
    w.on('exit', (c) => { if (c) { console.error('hulpproces gestopt met code ' + c); process.exitCode = 1; } });
    next();
  }
}
