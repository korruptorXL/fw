/* Draait een bestaande test op de Engelse build: node -r ./test/engels.js test/flow.js
   De tests zoeken knoppen en vragen op Nederlandse tekst. Dit hulpstuk vertaalt die zoekteksten met src/i18n/en.json, en
   zoekt na elke klik naar Nederlandse woorden die op het scherm zijn blijven staan (NEDERLANDS: ...). Controles die in de
   test zelf op Nederlandse tekst vergelijken, kunnen hier onterecht zakken; die lees je na. */
const fs = require('fs'), path = require('path');
const D = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/i18n/en.json'), 'utf8'));
const pairs = [];
for (const k of Object.keys(D)) if (k !== 'zelfde') for (const [a, b] of Object.entries(D[k])) pairs.push([a, b]);
const esc = (s) => s.split(/\{\w+\}/).map(esc1).join('.*');
const esc1 = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
const strip = (s) => s.replace(/<[^>]+>/g, '').trim();
const unknown = new Set();
function tr(s, exact) {
  if (typeof s !== 'string' || !/[a-z]{2}/i.test(s)) return s;
  const full = pairs.filter(([a]) => a === s).map((x) => x[1]);
  let hit = full.length ? full : pairs.filter(([a]) => a.toLowerCase().includes(s.toLowerCase())).map((x) => x[1]);
  if (!hit.length && /\d/.test(s)) { /* zin met getallen erin: zoek op het langste stuk tekst */
    const part = s.split(/\s*\d+\s*/).sort((a, b) => b.length - a.length)[0];
    if (part.length > 4) return tr(part, false);
  }
  if (!hit.length) { if (!D.zelfde.includes(s) && !unknown.has(s)) { unknown.add(s); console.log('ONVERTAALD zoekwoord: ' + s); } return s; }
  hit = [...new Set(hit.map(strip).filter((x) => x.length > 1))];
  const or = '(?:' + hit.map(esc).join('|') + ')';
  return new RegExp(exact && full.length ? '^\\s*' + or + '\\s*$' : or, exact ? '' : 'i');
}
/* losse vertalingen van een stukje tekst, zonder de stukken met een ingevuld woord */
const texts = (s) => [...new Set(pairs.filter(([a]) => a.toLowerCase().includes(s.toLowerCase())).map((x) => strip(x[1]).split(/\{\w+\}/).sort((a, b) => b.length - a.length)[0].trim()).filter((x) => x.length > 1))];
const opt = (o) => { if (!o) return o; const n = Object.assign({}, o); if (n.hasText) n.hasText = tr(n.hasText); if (typeof n.name === 'string') { n.name = tr(n.name, n.exact); if (n.name instanceof RegExp) delete n.exact; } return n; };
const filled = new Set(), dutch = new Map();
/* Alleen woorden die in het Engels niet bestaan. */
const scan = () => {
  const re = /(^|[^\p{L}])(het|een|je|jij|jou|jouw|niet|wat|voor|zijn|naar|deze|dit|maar|ook|geen|hoe|nog|met|bij|wordt|kun|kunt|weer|heb|hebt|ik|dan|als|sessies?|spanning|oefening|minuten|tikken|verder|terug|zee|uur|vandaag|gisteren)($|[^\p{L}])/iu;
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const p = w.currentNode.parentElement; if (p && !/^(SCRIPT|STYLE)$/.test(p.tagName) && re.test(w.currentNode.data)) out.push(w.currentNode.data.trim()); }
  document.querySelectorAll('[aria-label],[title],[placeholder],[alt]').forEach((e) => ['aria-label', 'title', 'placeholder', 'alt'].forEach((a) => { const v = e.getAttribute(a); if (v && re.test(v)) out.push(a + '=' + v); }));
  return out;
};
async function check(page) {
  try { for (const x of await page.evaluate(scan)) if (![...filled].some((f) => x.includes(f)) && !dutch.has(x)) { dutch.set(x, 1); console.log('NEDERLANDS: ' + x.slice(0, 200)); } } catch (e) { /* pagina dicht */ }
}
function patch(page) {
  const P = Object.getPrototypeOf(page);
  if (P.__en) return; P.__en = true;
  const L = Object.getPrototypeOf(page.locator('body'));
  for (const O of [P, L]) {
    const loc = O.locator; O.locator = function (s, o) { return loc.call(this, s, opt(o)); };
    const role = O.getByRole; O.getByRole = function (r, o) { return role.call(this, r, opt(o)); };
    const txt = O.getByText; O.getByText = function (t, o) { const x = tr(t, o && o.exact); return txt.call(this, x, x instanceof RegExp ? undefined : o); };
    const fill = O.fill; O.fill = function (...a) { filled.add(a[O === P ? 1 : 0]); return fill.apply(this, a); };
    const click = O.click; O.click = async function (...a) { const pg = O === P ? this : this.page(); await check(pg); return click.apply(this, a); };
  }
  /* wachten op tekst in de pagina: probeer elke mogelijke vertaling */
  const wf = P.waitForFunction; P.waitForFunction = function (fn, arg, o) {
    const alts = typeof arg === 'string' ? texts(arg) : [];
    if (!alts.length) return wf.call(this, fn, arg, o);
    return Promise.any(alts.slice(0, 12).map((x) => wf.call(this, fn, x, o))).catch((e) => { throw e.errors[0]; });
  };
  const go = P.goto; P.goto = function (u, o) { return go.call(this, u.replace('/test.html', '/test-en.html'), o); };
}
const pw = require('playwright');
const launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async (o) => {
  const b = await launch(o), C = Object.getPrototypeOf(b);
  if (!C.__en) {
    C.__en = true;
    const nc = C.newContext; C.newContext = async function (...a) {
      const c = await nc.apply(this, a), K = Object.getPrototypeOf(c);
      if (!K.__en) { K.__en = true; const np = K.newPage; K.newPage = async function (...x) { const p = await np.apply(this, x); patch(p); return p; }; }
      return c;
    };
    const np = C.newPage; C.newPage = async function (...x) { const p = await np.apply(this, x); patch(p); return p; };
  }
  return b;
};

/* s.includes('Nederlandse tekst') klopt ook als de Engelse versie ervan erin staat. */
const inc = String.prototype.includes;
let inside = false;
const memo = new Map();
String.prototype.includes = function (x, i) {
  if (inc.call(this, x, i) || inside || typeof x !== 'string' || x.length < 4 || !/[a-z]{3}/.test(x) || this.length > 4000) return inc.call(this, x, i);
  inside = true;
  if (!memo.has(x)) memo.set(x, texts(x).filter((y) => y.length > 4));
  inside = false;
  return memo.get(x).some((y) => inc.call(this, y));
};
/* /Terugblik|Vink aan/ in de test wordt /Terugblik|Vink aan|Look back|.../. */
const Module = require('module'), acorn = require('acorn'), walk = require('acorn-walk');
const compile = Module.prototype._compile;
Module.prototype._compile = function (code, file) {
  if (path.dirname(file) !== __dirname || file === __filename) return compile.call(this, code, file);
  const edits = [];
  walk.full(acorn.parse(code, { ecmaVersion: 2023, allowHashBang: true }), (n) => {
    if (n.type !== 'Literal' || !n.regex || /[()[\]]/.test(n.regex.pattern)) return;
    const more = n.regex.pattern.split('|').map((x) => x.replace(/^\^|\$$/g, '')).filter((x) => /^[\p{L}\p{N} ,.’‘]{4,}$/u.test(x)).flatMap((x) => texts(x).slice(0, 30)).filter((y) => y.length > 3);
    if (more.length) edits.push([n.start, n.end, '/' + n.regex.pattern + '|' + [...new Set(more)].map((y) => esc1(y).replace(/\//g, '\\/')).join('|') + '/' + n.regex.flags]);
  });
  edits.sort((a, b) => b[0] - a[0]).forEach(([a, b, t]) => { code = code.slice(0, a) + t + code.slice(b); });
  return compile.call(this, code, file);
};
