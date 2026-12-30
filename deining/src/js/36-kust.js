/* ---------- 1.8.0: weer en seizoenen, zand, een licht dat antwoordt, en hoe het klinkt ----------
   Alleen op het beginscherm.
   - Weer: soms ochtendmist die optrekt, een zachte bui met kringen op het water, heel af en toe een regenboog.
     Nooit onweer. Het weer is verzonnen uit de datum: geen internet, geen locatie, en het hangt nooit af van je cijfer.
   - Seizoenen: bloesem, vallend blad of sneeuw op je eigen plek aan de horizon.
   - Zand: bij eb komt er een strook nat strand vrij waar je in kunt schrijven. De golven vegen het weer weg.
     Eb en vloed lopen in het ritme van de maan. Wat je schrijft, wordt nergens bewaard.
   - Een licht in de verte: tik 's avonds een ritme in de lucht en het knippert hetzelfde ritme terug.
   - Luisteren: de schelp laat horen waar je bent.
   Alles wat beweegt alleen met 'Levende zee' aan en zonder 'minder beweging'. */

const kustNow = () => (Sky.override ? new Date(Sky.override) : new Date());
/* Zacht in en uit: 0 voor a, 1 vanaf b, 1 tot c, 0 na d. */
const hump = (x, a, b, c, d) => clamp(Math.min((x - a) / Math.max(1e-6, b - a), (d - x) / Math.max(1e-6, d - c)), 0, 1);
const hourOf = (d) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
/* Een vast getal tussen 0 en 1 bij een woord: elke keer hetzelfde. */
const luck = (s) => (Math.imul(idHash(s) ^ (idHash(s) >>> 15), 2246822519) >>> 0) / 4294967296;

/* ---- Seizoen ---- */
/* Dag van het jaar, op het zuidelijk halfrond een half jaar verschoven. In de tropen is er geen seizoen. */
function seasonAt(d) {
  const lat = (Sky.place || (Sky.place = guessPlace()))[0];
  if (Math.abs(lat) < 23.5) return { id: 'geen', k: 0 };
  let n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12) - new Date(d.getFullYear(), 0, 1, 12)) / 86400000);
  if (lat < 0) n = (n + 182) % 365;
  const winter = Math.max(hump(n, 334, 342, 366, 367), hump(n, -2, -1, 50, 60));
  if (winter > 0) return { id: 'winter', k: winter };
  const lente = hump(n, 78, 92, 132, 146);
  if (lente > 0) return { id: 'lente', k: lente };
  const herfst = hump(n, 268, 286, 322, 334);
  if (herfst > 0) return { id: 'herfst', k: herfst };
  return { id: n >= 60 && n < 152 ? 'lente' : n < 244 ? 'zomer' : 'herfst', k: 0 };
}

/* ---- Weer ---- */
const Weather = {
  cache: {},
  plan(d) {
    const key = dayKey(d.getTime());
    if (this.cache[key]) return this.cache[key];
    const r = (n) => luck('weer' + n + key), m = d.getMonth(), se = seasonAt(d);
    const mist = r('m') < (m >= 8 || m <= 2 ? 0.45 : 0.25) ? { from: 4.5, full: 5.5, lift: 8 + r('l') * 1.4, gone: 10 + r('g') * 1.6, k: 0.6 + 0.4 * r('k') } : null;
    const showers = [], n = r('b') < 0.5 ? (r('n') < 0.5 ? 2 : 1) : 0;
    for (let i = 0; i < n; i++) {
      const from = 7 + r('f' + i) * 15, dur = 0.7 + r('d' + i) * 1.1;
      showers.push({ from, to: from + dur, k: 0.5 + 0.5 * r('s' + i), snow: se.id === 'winter' && r('w' + i) < 0.6, bow: r('r' + i) < 0.34 });
    }
    return (this.cache[key] = { mist, showers });
  },
  /* Hoeveel mist, regen, sneeuw en regenboog er op dit moment is, elk van 0 tot 1. */
  at(d) {
    const p = this.plan(d), h = hourOf(d), o = { mist: 0, rain: 0, snow: 0, bow: 0 };
    if (p.mist) o.mist = p.mist.k * hump(h, p.mist.from, p.mist.full, p.mist.lift, p.mist.gone);
    p.showers.forEach((s) => { const k = s.k * hump(h, s.from, s.from + 0.12, s.to - 0.15, s.to); if (s.snow) o.snow = Math.max(o.snow, k); else o.rain = Math.max(o.rain, k); });
    /* Een regenboog kan alleen vlak na een regenbui, met de zon niet te hoog. */
    if (o.rain < 0.05 && o.snow < 0.05) {
      const [lat, lon] = Sky.place || (Sky.place = guessPlace()), alt = sunAltitude(d, lat, lon);
      if (alt > 3 && alt < 42) p.showers.forEach((s) => { if (s.bow && !s.snow) o.bow = Math.max(o.bow, hump(h, s.to - 0.05, s.to + 0.06, s.to + 0.25, s.to + 0.45)); });
    }
    return o;
  },
  word(w) { return w.snow > 0.05 ? 'sneeuw' : w.rain > 0.05 ? 'regen' : w.bow > 0.05 ? 'regenboog' : w.mist > 0.05 ? 'mist' : 'helder'; }
};

/* ---- Eb en vloed ----
   Het water staat hoog als de maan het hoogst staat, en ruim twaalf uur later weer. Bij nieuwe en volle maan is het
   verschil groter. Een verzonnen strand: dit zijn geen echte getijden voor een plek. */
const Tide = {
  level(d) {
    const lon = (Sky.place || (Sky.place = guessPlace()))[1], ph = moonPhase(d).phase;
    const h = d.getUTCHours() + d.getUTCMinutes() / 60 + lon / 15;
    return (0.8 + 0.2 * Math.cos(4 * Math.PI * ph)) * Math.cos((2 * Math.PI * (h - 12 - 24 * ph)) / 12);
  },
  /* Hoe ver het strand vrij ligt: 0 is vloed, 1 is de laagste eb. */
  ebb(d) { return clamp((-this.level(d) - 0.15) / 0.75, 0, 1); },
  /* Een nummer per eb, zodat er per eb iets anders op het zand kan liggen. */
  number(d) { return Math.floor(d.getTime() / 44714000); },
  /* Het eerstvolgende moment dat het zand vrijkomt of weer onderloopt. */
  turn(d) {
    const dry = this.ebb(d) > 0;
    for (let i = 1; i < 90; i++) { const x = new Date(d.getTime() + i * 600000); if (this.ebb(x) > 0 !== dry) return x; }
    return null;
  },
  text(d = kustNow()) {
    const t = this.turn(d), at = t ? t.getHours() + '.' + String(t.getMinutes() - (t.getMinutes() % 10)).padStart(2, '0') : '';
    if (EN) return this.ebb(d) > 0 ? 'The tide is out now' + (at ? ', until about ' + at.replace('.', ':') + '.' : '.') : 'The tide is in now.' + (at ? ' It goes out again at about ' + at.replace('.', ':') + '.' : '');
    return this.ebb(d) > 0 ? 'Nu is het eb' + (at ? ', tot ongeveer ' + at + ' uur.' : '.') : 'Nu is het vloed.' + (at ? ' Vanaf ongeveer ' + at + ' uur is het weer eb.' : '');
  }
};

/* ---- Seizoen op je eigen plek ----
   Kleine accenten boven op het silhouet. at: waar het land, de boomkruin en de daken staan. */
function paintSeason(g, at, s, se, t, dark) {
  if (!se || se.k < 0.02) return;
  const dim = 1 - 0.5 * dark, { top, hw, bx, crown, roofs } = at;
  const dots = (pts, r, col) => { g.fillStyle = col; pts.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }); };
  g.save();
  g.globalAlpha = se.k * dim;
  if (se.id === 'winter') {
    g.fillStyle = g.strokeStyle = '#eef4f6';
    if (hw) {
      g.lineWidth = 1.5 * s; g.beginPath();
      for (let i = 0; i <= 12; i++) { const u = -0.86 + (1.72 * i) / 12, x = bx + u * hw, y = top(u) + 0.2 * s; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
    if (crown) { [[-5, -1.4], [-1.6, -4], [2.4, -3.6], [5, -1]].forEach(([dx, dy]) => { g.beginPath(); g.ellipse(crown.x + dx * s * 0.8, crown.y + dy * s, 2.7 * s, 1.1 * s, 0, 0, Math.PI * 2); g.fill(); }); }
    g.lineWidth = 1.5 * s;
    roofs.forEach((q) => { g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); });
  } else if (se.id === 'lente' || se.id === 'herfst') {
    const col = se.id === 'lente' ? ['#f6cdd6', '#fbe6ea'] : ['#dd9350', '#c8693f'];
    if (crown) {
      [[-6, 0.4], [-3.4, -1.8], [-0.6, -3.6], [2.4, -2.6], [5.4, 0.2], [0.8, 0], [-2.6, 1], [3.4, 1.2]].forEach(([dx, dy], i) => dots([[crown.x + dx * s * 0.8, crown.y + dy * s]], 1.15 * s, col[i % 2]));
      /* af en toe laat er één los */
      const u = (t % 11) / 6;
      if (u < 1) { g.globalAlpha = se.k * dim * Math.min(1, (1 - u) * 3); dots([[crown.x + (4 + u * 13 + Math.sin(u * 9) * 2.4) * s, crown.y + (1 + u * 12) * s]], 0.95 * s, col[0]); }
    } else if (hw) dots([-0.7, -0.45, -0.2, 0.12, 0.4, 0.66].map((u) => [bx + u * hw, top(u) - 0.7 * s]), 0.95 * s, col[0]);
  }
  g.restore();
}

/* ---- Tekenen ---- */
let MIST = null;
function mistSprite() {
  if (MIST) return MIST;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.scale(1, 0.25);
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, 'rgba(226,234,236,0.9)'); r.addColorStop(0.5, 'rgba(226,234,236,0.42)'); r.addColorStop(1, 'rgba(226,234,236,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  return (MIST = c);
}
const RAINBOW = [[0, '150,120,220'], [0.2, '110,150,235'], [0.4, '120,210,190'], [0.58, '175,220,130'], [0.76, '250,220,130'], [0.9, '246,170,110'], [1, '236,120,110']];
const SAND_INK = '#1f1711';
const SAND_P = 10.5; // zoveel seconden duurt het tot de volgende golf over het zand

Object.assign(BlsRenderer.prototype, {
  /* Het beginscherm zet de kust aan. sand: hoogte van de strook in punten. */
  setCoast(o) {
    this.coast = o; this.sandH = 0; this.sandC = null; this.strokes = 0; this.stroke = null; this.strokeEnd = -99; this.sandSeen = false;
    this.wave = null; this.lastSand = 0; this.far = o && o.far ? { taps: [], play: [], seen: 0 } : null;
    this.refreshCoast();
  },
  refreshCoast() { const d = kustNow(); this.weather = Weather.at(d); this.season = seasonAt(d); },
  /* Een buiige of mistige lucht is wat grijzer. 's Nachts blijft hij donker. */
  coastPal(pal) {
    this.refreshCoast();
    const w = this.weather, k = (Math.max(w.rain, w.snow) * 0.6 + w.mist * 0.35) * (1 - (pal.night || 0));
    if (k < 0.02) return pal;
    return Object.assign(mixPal(pal, PALETTES.grey, k), { alt: pal.alt, night: pal.night, rising: pal.rising, moon: pal.moon });
  },
  drawBow(t) {
    const k = this.weather.bow;
    if (k < 0.02) return;
    const g = this.g, y0 = this.seaY0(), R = Math.min(y0 * 0.92, this.W * 0.42), x = this.W * 0.6, b = Math.max(9, R * 0.075);
    const gr = g.createRadialGradient(x, y0 + R * 0.12, R - b, x, y0 + R * 0.12, R);
    gr.addColorStop(0, 'rgba(150,120,220,0)');
    RAINBOW.forEach(([p, c]) => gr.addColorStop(0.08 + p * 0.84, 'rgba(' + c + ',' + (0.3 * k * (0.92 + 0.08 * Math.sin(t * 0.5))).toFixed(3) + ')'));
    gr.addColorStop(1, 'rgba(236,120,110,0)');
    g.save(); g.beginPath(); g.rect(0, 0, this.W, y0); g.clip();
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x - R, y0 - R, R * 2, R); g.restore();
  },
  drawMist(t) {
    const k = this.weather.mist;
    if (k < 0.02) return;
    const g = this.g, W = this.W, y0 = this.seaY0(), sp = mistSprite(), lift = (1 - k) * 22;
    const hz = g.createLinearGradient(0, y0 - 44 - lift, 0, y0 + 26);
    hz.addColorStop(0, 'rgba(222,231,234,0)'); hz.addColorStop(0.62, 'rgba(222,231,234,' + (0.42 * k).toFixed(3) + ')'); hz.addColorStop(1, 'rgba(222,231,234,0)');
    g.globalAlpha = 1; g.fillStyle = hz; g.fillRect(0, y0 - 44 - lift, W, 70 + lift);
    for (let i = 0; i < 6; i++) {
      const w = W * (0.55 + 0.12 * (i % 3)), h = 34 + 9 * (i % 4), dir = i % 2 ? 1 : -1;
      const span = W + w, x = ((((i * 0.37 + dir * t * (0.0035 + 0.0008 * i)) % 1) + 1) % 1) * span - w / 2;
      g.globalAlpha = k * (0.34 + 0.1 * Math.sin(t * 0.2 + i * 1.9));
      g.drawImage(sp, x - w / 2, y0 - h * 0.62 - lift * (0.6 + 0.2 * i) + Math.sin(t * 0.13 + i) * 3 + (i % 3) * 7, w, h);
    }
    g.globalAlpha = 1;
  },
  /* Elke druppel en vlok heeft zijn eigen plek en tijd, berekend uit de klok. Regen valt zacht en maakt kringen. */
  drawFall(t) {
    const w = this.weather, g = this.g, W = this.W, y0 = this.seaY0(), yb = this.waterBottom();
    const rnd = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
    g.save(); g.lineCap = 'round';
    if (w.rain > 0.03) {
      const col = this.pal && this.pal.stars ? '190,214,226' : '226,238,240', n = Math.round((W / 17) * w.rain);
      for (let i = 0; i < n; i++) {
        const T = 1.7 + rnd(i, 1) * 1.1, q = t / T + rnd(i, 2), idx = Math.floor(q), u = q - idx;
        const x = rnd(i, idx + 3) * W, ty = y0 + 4 + Math.pow(rnd(i, idx + 9), 0.8) * (yb - y0 - 6);
        if (u < 0.5) {
          const y = (u / 0.5) * ty;
          g.strokeStyle = 'rgba(' + col + ',' + (0.3 * w.rain).toFixed(3) + ')'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(x + 1.2, y - 9); g.lineTo(x, y); g.stroke();
        } else {
          const v = (u - 0.5) / 0.5, d = (ty - y0) / Math.max(1, yb - y0), r = (1.5 + v * 7) * (0.7 + 0.7 * d);
          g.strokeStyle = 'rgba(' + col + ',' + (0.5 * (1 - v) * (0.5 + 0.5 * w.rain)).toFixed(3) + ')'; g.lineWidth = 0.9;
          g.beginPath(); g.ellipse(x, ty, r, r * 0.27, 0, 0, Math.PI * 2); g.stroke();
        }
      }
    }
    if (w.snow > 0.03) {
      const n = Math.round((W / 13) * w.snow);
      for (let i = 0; i < n; i++) {
        const T = 9 + rnd(i, 1) * 6, q = t / T + rnd(i, 2), idx = Math.floor(q), u = q - idx, near = rnd(i, 5);
        const ty = y0 + near * (yb - y0), y = u * ty, x = rnd(i, idx + 3) * W + Math.sin(t * 0.7 + i) * (5 + 6 * near);
        g.fillStyle = 'rgba(244,248,250,' + ((0.5 + 0.35 * near) * Math.min(1, (1 - u) * 8) * clamp(w.snow + 0.3, 0, 1)).toFixed(3) + ')';
        g.beginPath(); g.arc(x, y, 0.8 + near * 1.1, 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
  },
  /* Bloesem of blad dat langzaam voorbijdrijft. */
  drawDrift(t) {
    const se = this.season;
    if (!se || se.k < 0.05 || (se.id !== 'lente' && se.id !== 'herfst')) return;
    const g = this.g, W = this.W, y0 = this.seaY0(), h = this.waterBottom() - y0, dim = 1 - 0.55 * ((this.pal && this.pal.night) || 0);
    const col = se.id === 'lente' ? ['#f4ccd5', '#fae3e8'] : ['#d58a48', '#b96439'];
    for (let i = 0; i < 5; i++) {
      const d = 0.2 + 0.68 * luck('drijf' + i), x = ((luck('x' + i) + t / (260 + 60 * i)) % 1.1 - 0.05) * W, y = y0 + d * h + Math.sin(t * 0.8 + i * 2) * 1.2, s = 0.7 + 0.8 * d;
      g.save(); g.translate(x, y); g.rotate(Math.sin(t * 0.21 + i * 1.7) * 0.5); g.globalAlpha = 0.85 * se.k * dim; g.fillStyle = col[i % 2];
      g.beginPath();
      if (se.id === 'lente') g.ellipse(0, 0, 2.3 * s, 1 * s, 0, 0, Math.PI * 2);
      else { g.moveTo(-3.6 * s, 0); g.quadraticCurveTo(0, -2 * s, 3.8 * s, 0); g.quadraticCurveTo(0, 1.5 * s, -3.6 * s, 0); }
      g.fill(); g.restore();
    }
  },

  /* ---- Zand ---- */
  sandTop() { return this.waterBottom(); },
  sandCanvas() {
    const h = Math.ceil(this.sandH + 6), dpr = this.dpr;
    if (!this.sandC || this.sandC.width !== Math.round(this.W * dpr) || this.sandC.height !== Math.round(h * dpr)) {
      const c = document.createElement('canvas');
      c.width = Math.round(this.W * dpr); c.height = Math.round(h * dpr);
      this.sandC = c; this.strokes = 0; this.stroke = null;
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
      this.sandFind();
    }
    return this.sandC.getContext('2d');
  },
  carve(pts, w) {
    const g = this.sandCanvas();
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = SAND_INK; g.lineWidth = w; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (pts.length === 1) g.lineTo(pts[0][0] + 0.01, pts[0][1]);
    g.stroke(); g.restore();
  },
  /* Wat er in het zand staat, als geul: donker van binnen, met een lichte rand linksboven. */
  drawMarks(y) {
    const g = this.g, c = this.sandC, h = c.height / this.dpr;
    if (!this.sandT || this.sandT.width !== c.width || this.sandT.height !== c.height) { this.sandT = document.createElement('canvas'); this.sandT.width = c.width; this.sandT.height = c.height; }
    const x = this.sandT.getContext('2d'), o = this.dpr;
    x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, c.width, c.height); x.drawImage(c, -1.2 * o, -1.5 * o);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff4dd'; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-out'; x.drawImage(c, 0, 0);
    g.globalAlpha = 0.42 - 0.12 * ((this.pal && this.pal.night) || 0); g.drawImage(this.sandT, 0, y, this.W, h);
    g.globalAlpha = 0.46; g.drawImage(c, 0, y, this.W, h);
    g.globalAlpha = 1;
  },
  /* Soms ligt er een schelp, of liep er een vogel voorbij. Welke, dat hoort bij deze eb. */
  sandFind() {
    const n = Tide.number(kustNow()), r = luck('eb' + n), h = this.sandH, W = this.W;
    this.shell = null;
    if (r < 0.4) this.shell = { x: W * (0.12 + 0.7 * luck('schelp' + n)), y: h * (0.42 + 0.3 * luck('sy' + n)), a: luck('sa' + n) * 1.2 - 0.6 };
    else if (r < 0.75) {
      const g = this.sandC.getContext('2d'), x0 = W * (0.1 + 0.55 * luck('vogel' + n)), up = luck('vu' + n) < 0.5 ? 1 : -1;
      g.save(); g.strokeStyle = SAND_INK; g.lineWidth = 1.2; g.lineCap = 'round';
      for (let i = 0; i < 11; i++) {
        const x = x0 + i * 13, y = h * 0.56 + up * (i - 5) * h * 0.035 + (i % 2 ? 3.4 : -3.4);
        g.beginPath();
        [[5, -2.4], [6, 0], [5, 2.4], [-2.4, 0]].forEach(([dx, dy]) => { g.moveTo(x, y); g.lineTo(x + dx, y + dy); });
        g.stroke();
      }
      g.restore();
    }
  },
  sandAt(y) { return this.sandH > 0 && y > this.sandTop() + 2 && y < this.sandTop() + this.sandH + 4; },
  shellAt(x, y) { const s = this.shell; return !!s && this.sandH > 0 && Math.hypot(s.x - x, s.y + this.sandTop() - y) < 20; },
  sandDown(x, y) { this.stroke = [x, y - this.sandTop()]; this.strokes++; this.strokeEnd = this.time || 0; this.fullWaves = 0; this.carve([this.stroke], 5.5); },
  sandMove(x, y) {
    if (!this.stroke) return;
    const q = [x, clamp(y - this.sandTop(), 3, this.sandH + 4)];
    if (Math.hypot(q[0] - this.stroke[0], q[1] - this.stroke[1]) < 1.6) return;
    this.carve([this.stroke, q], 5.5); this.stroke = q; this.strokeEnd = this.time || 0;
  },
  sandUp() { this.stroke = null; this.strokeEnd = this.time || 0; },
  /* Hoe ver de golf nu over het zand ligt, 0 tot 1. Terwijl je schrijft blijft hij weg; daarna komt hij helemaal. */
  swashAt(t) {
    const n = Math.floor(t / SAND_P), u = t / SAND_P - n;
    if (!this.wave || this.wave.n !== n) {
      const quiet = t - this.strokeEnd, busy = this.stroke || (this.strokes > 0 && quiet < 2.5);
      if (this.wave && this.wave.full && this.strokes > 0) { this.fullWaves = (this.fullWaves || 0) + 1; }
      this.wave = { n, full: !busy && this.strokes > 0, r: busy ? 0.1 : this.strokes > 0 ? 1.06 : 0.2 + 0.4 * luck('golf' + n) };
    }
    if ((this.stroke || t - this.strokeEnd < 1) && this.strokes > 0 && u < 0.2) { this.wave.r = 0.1; this.wave.full = false; }
    return this.wave.r * (u < 0.34 ? ease3(u / 0.34) : 1 - ease3((u - 0.34) / 0.66));
  },
  drawSand(t) {
    if (!this.sandH) return;
    const g = this.g, W = this.W, y = this.sandTop(), h = this.sandH, pal = this.pal || PALETTES.evening, night = pal.night || 0;
    const sand = lerpNums(hexRgb('#a8967c'), numsOf(pal.sea[2]), 0.24 + 0.5 * night), wet = lerpNums(sand, numsOf(pal.sea[1]), 0.5);
    const cs = (c, a) => 'rgba(' + c.slice(0, 3).map(Math.round).join(',') + ',' + a + ')';
    const gr = g.createLinearGradient(0, y - 3, 0, y + h);
    gr.addColorStop(0, cs(wet, 1)); gr.addColorStop(0.45, cs(lerpNums(wet, sand, 0.6), 1)); gr.addColorStop(1, cs(sand, 1));
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, y - 2, W, this.H - y + 2);
    this.sandCanvas();
    this.drawMarks(y);
    if (this.shell) this.drawShell(this.shell.x, y + this.shell.y, this.shell.a, 1 - 0.45 * night);
    /* De golf die het zand op loopt: een dun laagje water met een randje schuim. */
    const f = this.swashAt(t), edge = f * h;
    if (this.strokes > 0 || f > 0.4) {
      const c = this.sandC.getContext('2d'), dt = clamp(t - (this.lastSand || t), 0, 0.1);
      if (edge > 2 && dt > 0) { c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,' + Math.max(0.03, Math.min(0.5, dt * 1.1)).toFixed(3) + ')'; c.fillRect(0, 0, W, edge); c.restore(); }
      if (this.fullWaves >= 2) { c.clearRect(0, 0, W, h + 8); this.strokes = 0; this.fullWaves = 0; }
    }
    this.lastSand = t;
    const line = (off) => { g.moveTo(0, y + edge + off + 2 * Math.sin(t * 0.6)); for (let x = 0; x <= W + 24; x += 24) g.lineTo(x, y + edge + off + Math.sin(x * 0.021 + t * 0.5) * (1.4 + 3 * f) + Math.sin(x * 0.053 - t * 0.33) * 1.3); };
    g.beginPath(); line(0); g.lineTo(W + 24, y - 3); g.lineTo(0, y - 3); g.closePath();
    const wg = g.createLinearGradient(0, y - 3, 0, y + edge + 4), sea = numsOf(pal.sea[1]);
    wg.addColorStop(0, cs(sea, 0.92)); wg.addColorStop(1, cs(sea, 0.4)); g.fillStyle = wg; g.fill();
    g.strokeStyle = 'rgba(' + pal.wave + ',' + (0.55 - 0.2 * night).toFixed(2) + ')'; g.lineWidth = 1.6; g.beginPath(); line(0); g.stroke();
    g.strokeStyle = 'rgba(' + pal.wave + ',0.16)'; g.lineWidth = 4; g.beginPath(); line(-3); g.stroke();
  },
  drawShell(x, y, a, dim) {
    const g = this.g;
    const c = (h) => 'rgb(' + hexRgb(h).map((v) => Math.round(v * dim)).join(',') + ')';
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = 'rgba(38,29,22,0.32)'; g.beginPath(); g.ellipse(1, 5.4, 8, 2.2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = c('#efe0cd'); g.beginPath(); g.moveTo(0, 5.5); g.bezierCurveTo(-4, 4, -9, 0, -7.4, -3.4); g.bezierCurveTo(-5, -7.4, 5, -7.4, 7.4, -3.4); g.bezierCurveTo(9, 0, 4, 4, 0, 5.5); g.fill();
    g.strokeStyle = 'rgba(150,108,84,0.55)'; g.lineWidth = 0.8;
    [-5, -2.6, 0, 2.6, 5].forEach((dx) => { g.beginPath(); g.moveTo(0, 5); g.quadraticCurveTo(dx * 0.7, 0, dx, -5 + Math.abs(dx) * 0.25); g.stroke(); });
    g.restore();
  },

  /* ---- Het licht in de verte ---- */
  farX() { return Math.max(17, this.W * 0.036); },
  /* Antwoord over 'over' seconden: hetzelfde ritme, nooit sneller dan ruim twee keer per seconde. Geeft de tijden terug. */
  farAnswer(taps, over) {
    const f = this.far;
    if (!f || !taps.length) return [];
    let at = (this.time || 0) + over, prev = null;
    f.play = taps.map((q) => { if (prev != null) at += clamp(q.t - prev, 0.42, 1.8); prev = q.t; return { t: at, side: q.side }; });
    return f.play.map((q) => ({ in: q.t - (this.time || 0), side: q.side }));
  },
  drawFar(t) {
    const f = this.far;
    if (!f) return;
    const g = this.g, x0 = this.farX(), y = this.seaY0() - 2.5;
    let k = 0, side = 0;
    f.play.forEach((q) => { const e = Math.exp(-Math.pow((t - q.t) / 0.17, 2)); if (e > k) { k = e; side = q.side; } });
    if (f.play.length && t > f.play[f.play.length - 1].t + 1.5) f.play = [];
    const busy = f.play.length > 0, a = busy ? 0.24 + 0.66 * k : 0.52 + 0.12 * shimmer(t * 0.8, 2);
    const x = x0 + side * 9 * Math.min(1, k * 1.6), R = 10 + 12 * k;
    const gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, 'rgba(255,232,190,' + a.toFixed(3) + ')'); gr.addColorStop(0.3, 'rgba(255,214,160,' + (a * 0.45).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,205,150,0)');
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R * 2);
    g.fillStyle = 'rgba(255,246,226,' + Math.min(1, a + 0.12).toFixed(3) + ')'; g.beginPath(); g.arc(x, y, 1.5, 0, Math.PI * 2); g.fill();
    for (let j = 0; j < 5; j++) { g.fillStyle = 'rgba(255,214,160,' + (a * 0.3 * (1 - j / 5)).toFixed(3) + ')'; const w = 5 - j * 0.7; g.fillRect(x - w / 2 + Math.sin(t * 1.3 + j) * 1.1, y + 5 + j * 3.4, w, 1); }
  }
});

/* ---- Op het beginscherm ---- */
/* 's Avonds soms (drie van de vijf avonden), vanaf dat de zon onder is. De nacht hoort bij de avond ervoor. */
function farTonight(d) { return Sky.at(d).alt < -1 && luck('verlicht' + dayKey(d.getTime() - 8 * 3600000)) < 0.6; }

/* Zet de kust klaar. Bij eb wordt de zee onderaan een strook langer; de horizon blijft op dezelfde hoogte staan. */
function bindCoast(scene, r) {
  const d = kustNow(), eb = Tide.ebb(d), small = window.innerWidth <= 700;
  const h = eb > 0 ? Math.round((small ? 50 : 58) + (small ? 22 : 38) * eb) : 0;
  r.setCoast({ far: farTonight(d) });
  scene.classList.toggle('eb', h > 0);
  scene.style.setProperty('--zand', h + 'px');
  let pad = null;
  const fit = () => {
    r.resize();
    const H = Math.max(1, r.H);
    r.sandH = h; r.horizon = (0.63 * (H - h)) / H; r.dirty = true;
    r.c.dataset.horizon = r.horizon.toFixed(4);
    if (pad) { pad.style.top = r.sandTop() + 'px'; pad.style.height = h + 'px'; }
  };
  Object.assign(r.c.dataset, { zand: h, weer: Weather.word(r.weather), seizoen: r.season.id, licht: r.far ? '1' : '' });
  if (h) {
    pad = document.createElement('div');
    pad.className = 'sand-pad'; pad.setAttribute('aria-hidden', 'true');
    scene.appendChild(pad);
    const at = (e) => { const b = r.c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    let id = null;
    pad.addEventListener('pointerdown', (e) => {
      if (e.button || id != null) return;
      e.stopPropagation();
      const [x, y] = at(e);
      $$('.sea-hint', scene).forEach((q) => q.classList.add('gone'));
      if (r.shellAt(x, y)) { HomeSound.toggle(); return; }
      id = e.pointerId;
      try { pad.setPointerCapture(id); } catch (err) { /* niets */ }
      r.sandDown(x, y); Store.set('sandHint', 9);
    });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (l.length ? l : [e]).forEach((q) => { const [x, y] = at(q); r.sandMove(x, y); }); });
    const up = (e) => { if (e.pointerId === id) { id = null; r.sandUp(); } };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  }
  return fit;
}
/* De regel onder de lucht, als er iets te ontdekken valt. Hooguit twee keer. */
function coastHint(r) {
  if (r.far && Store.get('farHint', 0) < 2) { Store.set('farHint', Store.get('farHint', 0) + 1); return 'Tik een ritme in de lucht. Het licht in de verte antwoordt.'; }
  if (r.sandH && Store.get('sandHint', 0) < 2) { Store.set('sandHint', Store.get('sandHint', 0) + 1); return 'Het is eb. Je kunt in het zand schrijven.'; }
  return '';
}
/* Tikken in de avondlucht: onthouden, en even na de laatste tik antwoorden. */
function farListener(r) {
  let timer = 0;
  const tone = (wait, side, low) => {
    if (!Settings.g().uiSound || !Sound.ensure()) return;
    Sound.hit(Sound.now() + 0.01 + wait, side, { soundOn: true, sound: 'tone', pitch: low ? 392 : 523.25, length: 260, volume: low ? 12 : 9, stereo: 85 }, 'install');
  };
  return (x) => {
    const f = r.far, side = x < r.W / 2 ? -1 : 1;
    if (!f) return;
    Store.set('farHint', 9);
    f.taps = f.taps.concat({ t: r.time || 0, side }).slice(-8);
    tone(0, side, true);
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!r.c.isConnected) return;
      const l = r.farAnswer(f.taps, 0.5);
      f.taps = [];
      l.forEach((q) => tone(q.in, q.side, false));
    }, 1400);
  };
}

/* ---- Hoe het hier klinkt ----
   De schelp zet het geluid aan voor deze keer. Wie het altijd wil, zet het aan bij Instellingen. */
const HomeSound = {
  on: null, r: null, playing: false,
  html() { return '<button type="button" class="tool shell" id="home-shell" aria-pressed="' + this.wanted() + '" aria-label="Luister waar je bent">' + ICON.shell + '<span>Luister</span></button>'; },
  wanted() { return this.on == null ? !!Settings.g().homeSound : this.on; },
  enter(root, r) {
    this.r = r;
    const b = $('#home-shell', root);
    if (b) b.addEventListener('click', () => this.toggle());
    if (this.wanted()) this.start();
  },
  leave() { this.r = null; this.stop(0.8); },
  toggle() {
    this.on = !this.wanted();
    const b = $('#home-shell');
    if (b) b.setAttribute('aria-pressed', String(this.on));
    if (this.on) this.start(); else this.stop(1.2);
  },
  start() { if (!this.r || document.hidden || !Sound.ensure()) return; this.playing = true; Sound.startShore(() => this.scene()); },
  stop(fade) { if (!this.playing) return; this.playing = false; Sound.stopShore(fade); },
  /* Wat er te horen is, hoort bij wat er te zien is. */
  scene() {
    const r = this.r, d = kustNow(), night = Sky.at(d).night, w = (r && r.weather) || { rain: 0, snow: 0 }, m = d.getMonth();
    const south = (Sky.place || guessPlace())[0] < 0, warm = Math.abs((Sky.place || guessPlace())[0]) < 23.5 || (south ? m <= 3 || m >= 10 : m >= 4 && m <= 9);
    let gull = null;
    if (r && r.flock && r.W) { const x = r.flock.x0 + r.flock.dir * r.flock.speed * ((r.time || 0) - r.flock.t0); if (x > 0 && x < r.W) gull = (x / r.W) * 2 - 1; }
    return { night, rain: w.rain, snow: w.snow, gull, crickets: warm && night > 0.4 && w.rain < 0.2, eb: !!(r && r.sandH) };
  }
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) HomeSound.stop(0.4);
  else if (HomeSound.r && HomeSound.wanted()) HomeSound.start();
});
