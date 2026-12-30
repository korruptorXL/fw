/* Zet naast elke Nederlandse tekst in src/js het Engels: 'Verder' wordt (EN?"Continue":'Verder').
   Gebruik: node tools/vertaal.js <map met js> <en.json>   (geeft { bestandsnaam: code } als JSON op stdout)
   De vertalingen staan in src/i18n/en.json:
     "*"            Nederlands -> Engels, voor alle bestanden
     "<bestand>.js" idem, maar alleen voor dat bestand (gaat voor)
     "zelfde"       teksten die in beide talen gelijk zijn, of geen tekst zijn
   Teksten met html worden per stukje vertaald: alles buiten de tags, en aria-label, placeholder, title en alt.
   Staat er in de broncode al (EN ? ... : ...), dan blijft dat zoals het is. Ontbreekt er een vertaling, dan stopt de bouw. */
const fs = require('fs'), path = require('path');
const acorn = require('acorn'), walk = require('acorn-walk');

const HTML = /<[a-zA-Z/]|">|\/>/;
const ATTR = /((?:aria-label|placeholder|title|alt)=")([^"]*)/g;
/* Knip een tekst in stukken: { t } is te vertalen, { c } blijft staan. */
function pieces(v) {
  const out = [];
  const text = (s) => { const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/); out.push({ c: m[1] }); if (m[2]) out.push({ t: m[2] }); out.push({ c: m[3] }); };
  const tag = (s) => {
    let i = 0, m; ATTR.lastIndex = 0;
    while ((m = ATTR.exec(s))) { out.push({ c: s.slice(i, m.index) + m[1] }); if (m[2]) text(m[2]); i = m.index + m[0].length; }
    out.push({ c: s.slice(i) });
  };
  if (!HTML.test(v) && !/="[^"]*$/.test(v)) { text(v); return out; }
  if (!/[<>]/.test(v)) { tag(v); return out; } /* een los stukje van een tag */
  let rest = v;
  const head = v.match(/^[^<>]*"[^<>]*>/); /* begint midden in een tag */
  if (head && !/^[^"]*</.test(v)) { tag(head[0]); rest = v.slice(head[0].length); }
  const re = /<[^>]*>|<[^>]*$|[^<]+/g; let m;
  while ((m = re.exec(rest))) { if (m[0][0] === '<') tag(m[0]); else text(m[0]); }
  return out;
}
const wordy = (t) => /[a-zA-Z]{2}/.test(t);
/* Lijkt dit op een zin of een opschrift (en niet op een id, een kleur of een css-klasse)? */
const prose = (t) => /[A-Za-zà-ÿ]{2,}[ ,.?!:…]/.test(t) || /^[A-Z][a-zà-ÿ]+$/.test(t);
const isEN = (n) => n && n.type === 'Identifier' && n.name === 'EN';

function run(dir, dictFile) {
  const D = JSON.parse(fs.readFileSync(dictFile, 'utf8')), all = D['*'], same = new Set(D.zelfde);
  const out = {}, missing = [], used = new Set(), texts = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js')).sort()) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8'), own = D[f] || {}, edits = [];
    walk.fullAncestor(acorn.parse(src, { ecmaVersion: 2023, locations: true }), (n, _s, anc) => {
      if (n.type === 'TemplateElement' && wordy(n.value.cooked) && prose(n.value.cooked)) missing.push(f + ':' + n.loc.start.line + ' sjabloontekst (`...`) wordt niet vertaald, gebruik losse teksten');
      if (n.type !== 'Literal' || typeof n.value !== 'string' || !wordy(n.value)) return;
      const p = anc[anc.length - 2];
      if (p.type === 'Property' && p.key === n && !p.computed) return;
      for (let i = anc.length - 2; i >= 0; i--) if (anc[i].type === 'ConditionalExpression' && isEN(anc[i].test) || anc[i].type === 'IfStatement' && isEN(anc[i].test)) return;
      /* Losse korte woorden zonder spatie eromheen ('en', 'of') zijn hier sleutels, geen stukjes zin. */
      if (/^[a-z]{1,8}$/.test(n.value) && !Object.prototype.hasOwnProperty.call(own, n.value)) return;
      let hit = false, en = '';
      for (const x of pieces(n.value)) {
        if (x.c !== undefined) { en += x.c; continue; }
        const t = Object.prototype.hasOwnProperty.call(own, x.t) ? own[x.t] : Object.prototype.hasOwnProperty.call(all, x.t) ? all[x.t] : null;
        if (t != null) { hit = true; used.add(x.t); en = /^[?.,;:]/.test(t) && !/^[?.,;:]/.test(x.t) ? en.trimEnd() + t : en + t; continue; }
        en += x.t;
        if (wordy(x.t) && prose(x.t) && !same.has(x.t) && !/^https:\/\/\S+$/.test(x.t)) missing.push(f + ':' + n.loc.start.line + ' ' + JSON.stringify(x.t));
      }
      if (hit) texts.push({ file: f, line: n.loc.start.line, en, key: (anc.slice().reverse().find((x) => x.type === 'Property') || { key: {} }).key.name, whole: p.type !== 'BinaryExpression' });
      if (hit && en !== n.value) edits.push([n.start, n.end, '(EN?' + JSON.stringify(en) + ':' + src.slice(n.start, n.end) + ')']);
    });
    let s = src;
    edits.sort((a, b) => b[0] - a[0]).forEach(([a, b, t]) => { s = s.slice(0, a) + t + s.slice(b); });
    out[f] = s;
  }
  const stale = Object.keys(all).filter((k) => !used.has(k));
  return { out, missing, stale, texts };
}
module.exports = { run, pieces };
if (require.main === module) {
  const r = run(process.argv[2], process.argv[3]);
  if (r.stale.length) console.error('Let op, niet meer gebruikt in en.json:\n  ' + r.stale.join('\n  '));
  if (r.missing.length) { console.error('Zonder Engelse vertaling (zet ze in src/i18n/en.json):\n  ' + r.missing.join('\n  ')); process.exit(1); }
  process.stdout.write(JSON.stringify(r.out));
}
