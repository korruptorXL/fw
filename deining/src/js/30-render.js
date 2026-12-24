/* ---------- Beeld: het licht dat over de horizon beweegt ---------- */

/* Positie op tijdstip t (seconden). Een 'half' is één beweging van de ene naar de andere kant;
   bij elke half hoort één tik. bpm = aantal tikken per minuut. */
function motion(t, p) {
  const hp = 60 / p.bpm;
  const k = Math.max(0, Math.floor(t / hp));
  const u = t / hp - k;
  const from = k % 2 === 0 ? -1 : 1;
  const to = -from;
  if (p.motion === 'jump') {
    const f = k === 0 ? 1 : Math.min(1, (u * hp) / 0.09);
    return { x: from, prev: to, fade: f, k, u };
  }
  if (p.path === 'infinity') {
    const th = Math.PI * (k + u);
    return { x: -Math.cos(th), y8: Math.sin(2 * th) / 2, k, u, fade: 1 };
  }
  const dwell = Math.min((p.edgePause || 0) / 1000, hp * 0.45);
  const q = dwell / hp;
  const v = clamp((u - q / 2) / (1 - q), 0, 1);
  const e = p.motion === 'linear' ? v : (1 - Math.cos(Math.PI * v)) / 2;
  return { x: from + (to - from) * e, k, u, fade: 1 };
}

/* Moment waarop het licht kant k bereikt (daar klinkt de tik). */
function hitTime(k, p) {
  if (k === 0) return 0;
  const hp = 60 / p.bpm;
  const dwell = (p.motion === 'jump' || p.path === 'infinity') ? 0 : Math.min((p.edgePause || 0) / 1000, hp * 0.45);
  return k * hp - dwell / 2;
}

const SOLID_BG = {
  night: ['#0b1d24', '#081519'],
  black: ['#000000', '#000000'],
  mist: ['#3b4e56', '#2c3c43'],
  day: ['#e9f0f1', '#d4e0e3']
};

/* Paletten voor de zee. De sets gebruiken altijd de avond; het beginscherm volgt de klok. */
const PALETTES = {
  evening: { sky: ['#0b2b38', '#1b4855', '#3b6b70'], glow: [255, 200, 150, 0.30], sea: ['#184753', '#0e3540', '#071f27'], line: 'rgba(255,230,205,0.38)', wave: '214,236,232', orb: '#ffd7a6' },
  morning: { sky: ['#123a4f', '#3e6f80', '#b39a8a'], glow: [255, 214, 176, 0.34], sea: ['#2a5a66', '#164452', '#0a2731'], line: 'rgba(255,236,214,0.45)', wave: '226,240,238', orb: '#ffdcb0' },
  day: { sky: ['#123f52', '#2f6878', '#7da7aa'], glow: [255, 244, 220, 0.20], sea: ['#215763', '#123f4b', '#082730'], line: 'rgba(240,248,245,0.42)', wave: '230,244,242', orb: '#fff1d6' },
  /* Versterken: dezelfde avond, maar warmer en gouden, voor een helpende gedachte of een fijn beeld. */
  golden: { sky: ['#123447', '#3d5a63', '#a77c5e'], glow: [255, 186, 112, 0.46], sea: ['#21505a', '#123b45', '#082029'], line: 'rgba(255,214,160,0.5)', wave: '240,226,205', orb: '#ffd08a' },
  night: { sky: ['#040c17', '#0a1d2c', '#15303d'], glow: [190, 205, 255, 0.10], sea: ['#0d2833', '#081c24', '#040e13'], line: 'rgba(200,215,255,0.22)', wave: '190,210,235', orb: '#ece8dc', stars: true },
  /* 1.6.0: bewolkt en grijzig, voor een hoog spanningscijfer tijdens het verwerken. Nooit stormachtig. */
  grey: { sky: ['#1b2e35', '#36494e', '#5a6a6b'], glow: [205, 210, 210, 0.12], sea: ['#21414a', '#153138', '#091c21'], line: 'rgba(214,222,222,0.3)', wave: '204,214,214', orb: '#ebe4d6' }
};
/* 1.6.0: verwerken krijgt een lucht die meegaat met je laatste spanningscijfer: bij een hoog cijfer
   grijzer en bewolkt, bij een laag cijfer warmer en lichter. Alleen kleur, geen extra beweging. */
function processPalette(sud) {
  if (sud == null) return PALETTES.evening;
  const v = clamp(sud, 0, 10);
  if (v > 5) return mixPal(PALETTES.evening, PALETTES.grey, 0.75 * ((v - 5) / 5));
  return mixPal(PALETTES.evening, PALETTES.golden, 0.6 * ((5 - v) / 5));
}
function paletteNow(d) {
  const h = (d || new Date()).getHours();
  return h >= 22 || h < 6 ? 'night' : h < 10 ? 'morning' : h < 17 ? 'day' : 'evening';
}
function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/* Lucht, gloed, eventueel sterren, en de kale zee (zonder golfjes). */
function paintSky(g, W, H, hz, pal) {
  const y0 = Math.round(H * hz);
  const sky = g.createLinearGradient(0, 0, 0, y0);
  sky.addColorStop(0, pal.sky[0]); sky.addColorStop(0.65, pal.sky[1]); sky.addColorStop(1, pal.sky[2]);
  g.fillStyle = sky; g.fillRect(0, 0, W, y0 + 1);
  const [r, gr, b, a] = pal.glow;
  const glow = g.createRadialGradient(W * 0.5, y0, 0, W * 0.5, y0, Math.max(W, H) * 0.6);
  glow.addColorStop(0, 'rgba(' + r + ',' + gr + ',' + b + ',' + a + ')');
  glow.addColorStop(0.35, 'rgba(' + r + ',' + gr + ',' + b + ',' + (a / 3).toFixed(3) + ')');
  glow.addColorStop(1, 'rgba(' + r + ',' + gr + ',' + b + ',0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, y0);
  if (pal.stars) {
    const rnd = seeded(4242);
    const n = Math.round((W * y0) / 2600);
    for (let i = 0; i < n; i++) {
      const x = rnd() * W, y = rnd() * y0 * 0.86, al = 0.25 + rnd() * 0.6, sz = rnd() < 0.12 ? 1.6 : 1;
      g.fillStyle = 'rgba(235,240,255,' + al.toFixed(2) + ')';
      g.fillRect(x, y, sz, sz);
    }
  }
  const sea = g.createLinearGradient(0, y0, 0, H);
  sea.addColorStop(0, pal.sea[0]); sea.addColorStop(0.35, pal.sea[1]); sea.addColorStop(1, pal.sea[2]);
  g.fillStyle = sea; g.fillRect(0, y0, W, H - y0);
}
function paintHorizon(g, W, H, hz, pal) {
  g.fillStyle = pal.line;
  g.fillRect(0, Math.round(H * hz) - 0.5, W, 1);
}
/* Golfstreepjes in de diepteband [d0, d1). shift schuift ze omhoog (voor een laag die later zakt);
   met wrap worden ze naadloos herhaald, zodat de laag eindeloos kan opschuiven. */
function paintWaves(g, W, H, hz, pal, d0, d1, shift, wrap) {
  const y0 = Math.round(H * hz);
  const rnd = seeded(12345 + Math.round(d0 * 1000));
  const rows = Math.max(6, Math.round((H - y0) / 7));
  const copies = wrap ? [-1, 0, 1, 2] : [0];
  for (let i = 1; i < rows; i++) {
    const d = i / rows;
    if (d < d0 || d >= d1) continue;
    const y = y0 + Math.pow(d, 1.6) * (H - y0) - shift;
    const count = Math.round((4 + (1 - d) * 10) * Math.max(0.6, W / 900));
    g.strokeStyle = 'rgba(' + pal.wave + ',' + (0.05 + (1 - d) * 0.07).toFixed(3) + ')';
    g.lineWidth = 0.6 + d * 1.2;
    g.beginPath();
    for (let j = 0; j < count; j++) {
      const len = (8 + rnd() * 30) * (0.5 + d * 1.8);
      const x = rnd() * W;
      copies.forEach((c) => { g.moveTo(x + c * W, y); g.lineTo(x + len + c * W, y); });
    }
    g.stroke();
  }
}
/* Drie lagen deining: ver weg traag en vlak, dichtbij sneller en met meer op en neer. */
const WAVE_BANDS = [
  { d0: 0, d1: 0.24, speed: 2.4, amp: 0.8, ph: 0 },
  { d0: 0.24, d1: 0.56, speed: 5.2, amp: 2.2, ph: 0.7 },
  { d0: 0.56, d1: 1.01, speed: 9.5, amp: 4.6, ph: 1.4 }
];

function makeSprite(shape, color, size, glow, dpr) {
  const S = size * dpr;
  const pad = S * (0.35 + (0.9 * glow) / 100);
  const dim = Math.ceil(S + pad * 2 + 4);
  const cv = document.createElement('canvas');
  cv.width = cv.height = dim;
  const g = cv.getContext('2d');
  const c = dim / 2;
  if (glow > 0) {
    const R = S / 2 + pad;
    const grd = g.createRadialGradient(c, c, S * 0.25, c, c, R);
    grd.addColorStop(0, rgba(color, (0.5 * glow) / 100));
    grd.addColorStop(0.5, rgba(color, (0.16 * glow) / 100));
    grd.addColorStop(1, rgba(color, 0));
    g.fillStyle = grd; g.fillRect(0, 0, dim, dim);
  }
  g.save(); g.translate(c, c);
  const r = S / 2;
  switch (shape) {
    case 'glow': {
      const grd = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.05);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.28, mix(color, '#ffffff', 0.35));
      grd.addColorStop(0.62, rgba(color, 0.75)); grd.addColorStop(1, rgba(color, 0));
      g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r * 1.05, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'ring': {
      g.strokeStyle = color; g.lineWidth = r * 0.28;
      g.beginPath(); g.arc(0, 0, r * 0.82, 0, Math.PI * 2); g.stroke();
      break;
    }
    case 'star': {
      g.fillStyle = color; g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? r : r * 0.45;
        g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath(); g.fill();
      break;
    }
    case 'heart': {
      g.fillStyle = color; g.beginPath();
      g.moveTo(0, r * 0.9);
      g.bezierCurveTo(-r * 1.3, r * 0.05, -r * 0.75, -r * 1.0, 0, -r * 0.45);
      g.bezierCurveTo(r * 0.75, -r * 1.0, r * 1.3, r * 0.05, 0, r * 0.9);
      g.fill();
      break;
    }
    case 'butterfly': {
      g.fillStyle = color;
      [-1, 1].forEach((sx) => {
        g.save(); g.scale(sx, 1);
        g.beginPath(); g.ellipse(r * 0.48, -r * 0.3, r * 0.5, r * 0.36, -0.5, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(r * 0.36, r * 0.34, r * 0.34, r * 0.26, 0.6, 0, Math.PI * 2); g.fill();
        g.restore();
      });
      g.fillStyle = mix(color, '#1a2a30', 0.55);
      g.beginPath(); g.ellipse(0, 0, r * 0.09, r * 0.62, 0, 0, Math.PI * 2); g.fill();
      break;
    }
    default: {
      const grd = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      grd.addColorStop(0, mix(color, '#ffffff', 0.55)); grd.addColorStop(1, color);
      g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    }
  }
  g.restore();
  return { cv, dim };
}

/* Glinstering op het water onder het licht, zoals maanlicht op zee. */
function makeReflection(color, size, H, dpr) {
  const w = Math.ceil(size * 2.2 * dpr);
  const h = Math.ceil(Math.min(H * 0.85, 360) * dpr);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = Math.max(1, h);
  const g = cv.getContext('2d');
  let s = 777;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const step = 3 * dpr;
  const rows = Math.floor(h / step);
  for (let i = 0; i < rows; i++) {
    const d = i / rows;
    const ww = w * (0.25 + rnd() * 0.5) * (1 - d * 0.6);
    const x = (w - ww) / 2 + (rnd() - 0.5) * w * 0.25 * d;
    g.fillStyle = rgba(color, ((1 - d) * (1 - d) * 0.55).toFixed(3));
    g.fillRect(x, i * step, ww, Math.max(1, 1.4 * dpr));
  }
  return { cv, w, h };
}

/* Zacht schijnsel, voor de ademende gloed rond het licht. */
function makeHalo(rgb) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const c = rgb.join(',');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(' + c + ',0.55)');
  grd.addColorStop(0.35, 'rgba(' + c + ',0.2)');
  grd.addColorStop(1, 'rgba(' + c + ',0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return cv;
}
/* Klein sterretje voor de felste glinsteringen op het water. */
function makeGlint(rgb) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const c = rgb.join(',');
  const dot = g.createRadialGradient(32, 32, 0, 32, 32, 14);
  dot.addColorStop(0, 'rgba(255,255,255,0.95)'); dot.addColorStop(0.4, 'rgba(' + c + ',0.5)'); dot.addColorStop(1, 'rgba(' + c + ',0)');
  g.fillStyle = dot; g.fillRect(0, 0, 64, 64);
  [[1, 0], [0, 1]].forEach(([dx, dy]) => {
    const ln = g.createLinearGradient(32 - dx * 30, 32 - dy * 30, 32 + dx * 30, 32 + dy * 30);
    ln.addColorStop(0, 'rgba(' + c + ',0)'); ln.addColorStop(0.5, 'rgba(255,255,255,0.8)'); ln.addColorStop(1, 'rgba(' + c + ',0)');
    g.strokeStyle = ln; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(32 - dx * 30, 32 - dy * 30); g.lineTo(32 + dx * 30, 32 + dy * 30); g.stroke();
  });
  return cv;
}
/* Een zachte wolk: overlappende, wazige bolletjes, aan de onderkant warm aangelicht.
   Het vak heeft ruim marge rondom, zodat bolletjes en waas nergens strak worden afgesneden. */
function makeCloudSprite(w, h, rnd, warm, scale) {
  const blur = Math.max(2, h * 0.06);
  const padX = Math.ceil(blur * 3 + w * 0.08), padT = Math.ceil(blur * 3 + h * 0.5), padB = Math.ceil(blur * 3 + h * 0.12);
  const fw = w + padX * 2, fh = h + padT + padB;
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.ceil(fw * scale)); cv.height = Math.max(2, Math.ceil(fh * scale));
  const g = cv.getContext('2d');
  g.scale(scale, scale);
  g.translate(padX, padT);
  try { g.filter = 'blur(' + blur.toFixed(1) + 'px)'; } catch (e) { /* oudere browsers: zonder waas */ }
  const n = 9 + Math.floor(rnd() * 6);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const x = w * (0.14 + 0.72 * u) + (rnd() - 0.5) * w * 0.08;
    const r = h * (0.2 + 0.26 * Math.sin(Math.PI * u) + rnd() * 0.08);
    const y = h * 0.62 - r * (0.35 + rnd() * 0.3);
    const grd = g.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r);
    grd.addColorStop(0, 'rgba(240,244,246,0.62)');
    grd.addColorStop(0.6, 'rgba(226,234,238,0.32)');
    grd.addColorStop(1, 'rgba(226,234,238,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.filter = 'none';
  g.globalCompositeOperation = 'source-atop';
  const tint = g.createLinearGradient(0, -padT, 0, h + padB);
  tint.addColorStop(0, 'rgba(255,255,255,0.10)');
  tint.addColorStop((padT + h * 0.55) / fh, 'rgba(' + warm.join(',') + ',0.05)');
  tint.addColorStop(1, 'rgba(' + warm.join(',') + ',0.42)');
  g.fillStyle = tint; g.fillRect(-padX, -padT, fw, fh);
  return { cv, fw, fh, ax: padX + w / 2, ay: padT + h / 2 };
}

/* Rustige, niet-herhalende beweging tussen 0 en 1 (som van sinussen). */
function shimmer(t, a) { return 0.5 + 0.25 * Math.sin(t * 1.7 + a) + 0.15 * Math.sin(t * 2.93 + a * 2.1 + 1.3) + 0.1 * Math.sin(t * 4.31 + a * 0.7 + 0.7); }

class BlsRenderer {
  constructor(canvas, opts = {}) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.horizon = opts.horizon ?? 0.5;
    this.p = null; this.W = 0; this.H = 0; this.dpr = 1;
    this.dirty = true; this.lastX = -1;
    this.bgCanvas = document.createElement('canvas');
    this.living = !!opts.living; this.birds = !!opts.birds; this.palName = opts.palette || 'evening';
    this.sparkleOn = !!opts.sparkle;
    this.cloudsOn = !!opts.clouds;
    this.flock = null; this.nextFlock = 7 + Math.random() * 4;
    this.layers = [];
    /* mood: 'calm' (tot rust komen), 'process' (verwerken: rustig decor), 'install' (versterken: warm en gouden).
       emerge: 1 = licht boven water, 0 = onder water (opkomen en ondergaan). hush: 0..1, de zee wordt stil en donker.
       hold: tijdstip waarop de beweging stilstaat (na de laatste heen-en-weer). */
    this.mood = 'calm'; this.emerge = 1; this.hush = 0; this.hold = null; this.lastHit = Infinity; this.extraRipples = []; this.fixedX = null;
    /* 1.6.0: place = je rustige plek aan de horizon; placeGrow = in zoveel seconden vaar je ernaartoe;
       sud = laatste spanningscijfer (kleurt de lucht bij verwerken); placeX = waar de plek staat (deel van de breedte). */
    this.residents = !!opts.residents;
    this.place = opts.place || null; this.placeGrow = 0; this.placeX = opts.placeX || 0.88; this.sud = null; this.skyStamp = 0;
  }
  configure(p) { this.p = Object.assign({}, p); this.dirty = true; }
  setScene(o) {
    if (o.living !== undefined) this.living = !!o.living;
    if (o.birds !== undefined) this.birds = !!o.birds;
    if (o.sparkle !== undefined) this.sparkleOn = !!o.sparkle;
    if (o.clouds !== undefined) this.cloudsOn = !!o.clouds;
    if (o.palette) this.palName = o.palette;
    if (o.mood) this.mood = o.mood;
    this.place = o.place || null; this.placeGrow = o.placeGrow || 0;
    this.sud = o.sud ?? null;
    this.emerge = 1; this.hush = 0; this.hold = null; this.lastHit = Infinity; this.extraRipples = []; this.fixedX = null;
    this.flock = null;
    this.dirty = true;
  }
  resize() {
    const r = this.c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
    if (W !== this.W || H !== this.H || dpr !== this.dpr) {
      this.W = W; this.H = H; this.dpr = dpr;
      this.c.width = Math.round(W * dpr); this.c.height = Math.round(H * dpr);
      this.dirty = true;
    }
  }
  geom() {
    const p = this.p, W = this.W, H = this.H;
    const cx = W / 2;
    const cy = H * this.horizon + ((p.offsetY || 0) / 100) * (H / 2);
    const ax = Math.max(10, (W / 2) * (p.width / 100) - p.size * 0.7);
    const ay = Math.min(H * 0.3, ax * 0.55);
    return { cx, cy, ax, ay };
  }
  prepare() {
    if (!this.dirty || !this.p) return;
    this.dirty = false;
    const p = this.p, dpr = this.dpr, W = this.W, H = this.H;
    const bc = this.bgCanvas;
    bc.width = Math.round(W * dpr); bc.height = Math.round(H * dpr);
    const g = bc.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = this.palName === 'live' ? Sky.at() : this.palName === 'process' ? processPalette(this.sud) : (PALETTES[this.palName] || PALETTES.evening);
    const sky = this.coast && this.palName === 'live' ? this.coastPal(pal) : pal;
    this.pal = sky;
    this.skyStamp = performance.now();
    this.layers = [];
    this.twinkle = [];
    const live = this.living && p.bg === 'sea';
    if (p.bg === 'sea') {
      paintSky(g, W, H, this.horizon, sky);
      if (!live) paintWaves(g, W, H, this.horizon, sky, 0, 1.01, 0, false);
      paintHorizon(g, W, H, this.horizon, sky);
      if (live) this.makeLayers(sky);
      if (sky.stars) { const rnd = seeded(99); for (let i = 0; i < 9; i++) this.twinkle.push({ x: rnd() * W, y: rnd() * H * this.horizon * 0.8, ph: rnd() * 6.3, rate: 0.6 + rnd() * 0.9 }); }
    } else {
      const [a, b] = SOLID_BG[p.bg] || SOLID_BG.night;
      const grd = g.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, a); grd.addColorStop(1, b);
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
    }
    this.sprite = makeSprite(p.shape, p.color, p.size, p.glow, dpr);
    this.reflect = p.bg === 'sea' && p.mode === 'ball' && p.path === 'horizontal' && Math.abs(p.offsetY || 0) < 5;
    if (this.reflect) this.refl = makeReflection(p.color, p.size, H - H * this.horizon, dpr);
    const round = !p.shape || p.shape === 'circle' || p.shape === 'glow';
    this.sparkle = this.sparkleOn && this.reflect && round;
    if (this.sparkle) this.makeSparkle();
    if (this.cloudsOn) this.makeClouds();
    this.motes = null;
    if (this.mood === 'install' && p.bg === 'sea' && this.living) this.makeMotes();
    const { ax } = this.geom();
    if (p.mode === 'lightbar') {
      let n = clamp(Math.round((ax * 2) / 34), 9, 27);
      if (n % 2 === 0) n += 1;
      this.barN = n;
      const r = clamp(((ax * 2) / (n - 1)) * 0.32, 4, 12);
      this.ledOff = makeSprite('circle', mix(p.color, '#0b1d24', 0.78), r * 2, 0, dpr);
      this.ledOn = makeSprite('glow', p.color, r * 2.3, 80, dpr);
    }
    if (p.mode === 'twolights') {
      this.twoOff = makeSprite('circle', mix(p.color, '#0b1d24', 0.8), p.size, 0, dpr);
      this.twoOn = makeSprite('glow', p.color, p.size * 1.15, Math.max(50, p.glow), dpr);
    }
  }
  /* Wolken als ademhalingshulp: ze komen samen bij inademen en waaien weg bij uitademen.
     Ze blijven boven de baan van het licht, zodat ze het volgen niet hinderen. */
  makeClouds() {
    const W = this.W, H = this.H, rnd = seeded(2027);
    const warm = this.p.bg === 'sea' && this.pal ? this.pal.glow.slice(0, 3) : [255, 214, 176];
    const scale = Math.min(this.dpr, 1.5);
    const top = H * this.horizon;
    this.clouds = [];
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const asp = 0.3 + rnd() * 0.12;
      let w = Math.max(140, W * (0.17 + rnd() * 0.15)), h = w * asp;
      if (h > H * 0.13) { h = H * 0.13; w = h / asp; }
      const gy = top * (0.3 + rnd() * 0.2);
      this.clouds.push({
        cv: makeCloudSprite(w, h, rnd, warm, scale), w, h, side,
        gx: W / 2 + side * W * (0.03 + rnd() * 0.24), gy,
        ox: side * W * (0.6 + rnd() * 0.25), oy: -top * (0.04 + rnd() * 0.08),
        ph: rnd() * Math.PI * 2, depth: 0.65 + rnd() * 0.35
      });
    }
  }
  drawClouds(t, bf) {
    if (!this.clouds) return;
    const g = this.g, still = reducedMotion();
    const k = clamp(bf, 0, 1);
    for (const c of this.clouds) {
      const kk = still ? 1 : k;
      const x = c.gx + c.ox * (1 - kk) + (still ? 0 : Math.sin(t * 0.07 + c.ph) * this.W * 0.008);
      const y = c.gy + c.oy * (1 - kk);
      const sx = still ? 1 : 1 + 0.45 * (1 - k), sy = still ? 1 : 0.8 + 0.2 * k;
      const sp = c.cv;
      g.globalAlpha = Math.min(1, (0.1 + 0.62 * k) * c.depth);
      g.drawImage(sp.cv, x - sp.ax * sx, y - sp.ay * sy, sp.fw * sx, sp.fh * sy);
    }
    g.globalAlpha = 1;
  }
  /* Het licht leeft zoals de zon boven zee: een ademende gloed, vage stralen en een glinsterpad op het water. */
  makeSparkle() {
    const p = this.p, H = this.H, y0 = H * this.horizon;
    let base = hexRgb(p.color);
    if (this.mood === 'install') base = base.map((v, i) => Math.round(v + ([255, 196, 120][i] - v) * 0.55));
    this.spRgb = base.map((v) => Math.round(v + (255 - v) * 0.45));
    this.halo = makeHalo(base.map((v) => Math.round(v + (255 - v) * 0.3)));
    this.glintStar = makeGlint(this.spRgb);
    this.glintDepth = Math.min((H - y0) * 0.85, 360);
    const rnd = seeded(4242);
    this.glints = [];
    for (let i = 0; i < 230; i++) {
      this.glints.push({
        d: Math.pow(rnd(), 0.85), off: rnd() * 2 - 1, len: 0.35 + rnd() * 0.9,
        rate: 1.3 + rnd() * 2.8, ph: rnd() * Math.PI * 2, drift: 0.25 + rnd() * 0.6, dph: rnd() * Math.PI * 2
      });
    }
  }
  drawGlints(t, x, cy, alpha) {
    const g = this.g, size = this.p.size, top = cy + size * 0.42, depth = this.glintDepth, c = this.spRgb.join(',');
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const s of this.glints) {
      const y = top + Math.pow(s.d, 1.35) * depth;
      const spread = size * (0.3 + s.d * 2.3);
      const gx = x + s.off * spread + Math.sin(t * s.drift + s.dph) * size * 0.12 * (0.3 + s.d);
      const tw = Math.max(0, Math.sin(t * s.rate + s.ph));
      const a = tw * tw * tw * tw;
      const fall = Math.pow(1 - s.d, 1.6) * Math.exp(-s.off * s.off * 1.6);
      const A = (0.11 + 0.8 * a) * fall * alpha;
      if (A < 0.012) continue;
      const w = size * s.len * (0.3 + s.d * 0.9) * (0.75 + 0.5 * a), h = 1 + s.d * 1.6;
      g.globalAlpha = Math.min(1, A);
      g.fillStyle = 'rgba(' + c + ',1)';
      g.fillRect(gx - w / 2, y, w, h);
      if (a > 0.72 && fall > 0.28) {
        const k = size * (0.45 + 0.4 * s.d);
        g.globalAlpha = Math.min(1, A * (a - 0.72) * 3.6);
        g.drawImage(this.glintStar, gx - k / 2, y + h / 2 - k / 2, k, k);
      }
    }
    g.restore();
  }
  drawHalo(t, x, y, alpha) {
    const g = this.g, n = shimmer(t, 0), D = this.p.size * 3.2 * (1 + 0.05 * (shimmer(t, 2.4) - 0.5));
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.min(1, alpha * (0.12 + 0.22 * n));
    g.drawImage(this.halo, x - D / 2, y - D / 2, D, D);
    g.restore();
  }
  drawRays(t, x, y, alpha) {
    const g = this.g, r = this.p.size * 0.5, c = this.spRgb.join(',');
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(x, y);
    g.lineCap = 'round';
    g.lineWidth = Math.max(1, r * 0.08);
    for (let i = 0; i < 6; i++) {
      const ang = t * 0.12 + (i * Math.PI) / 3 + (i % 2) * 0.17;
      const fl = shimmer(t * 0.8, i * 1.9);
      const L = r * (2.2 + 1.8 * fl) * (i % 2 ? 0.65 : 1);
      const ex = Math.cos(ang) * L, ey = Math.sin(ang) * L;
      const ln = g.createLinearGradient(0, 0, ex, ey);
      ln.addColorStop(0, 'rgba(' + c + ',' + (0.26 * fl * alpha).toFixed(3) + ')');
      ln.addColorStop(1, 'rgba(' + c + ',0)');
      g.strokeStyle = ln;
      g.beginPath(); g.moveTo(Math.cos(ang) * r * 0.55, Math.sin(ang) * r * 0.55); g.lineTo(ex, ey); g.stroke();
    }
    g.restore();
  }
  /* Versterken: gouden stofjes die traag boven het water opstijgen, rond het midden, ver van de baan van het licht. */
  makeMotes() {
    const rnd = seeded(808);
    this.motes = [];
    for (let i = 0; i < 34; i++) {
      this.motes.push({ x: rnd() * 2 - 1, y: rnd(), rate: 0.02 + rnd() * 0.03, sway: 0.4 + rnd() * 0.8, ph: rnd() * 6.283, tw: 0.6 + rnd() * 1.2, s: 0.7 + rnd() * 1.1 });
    }
  }
  drawMotes(t) {
    if (!this.motes) return;
    const g = this.g, W = this.W, y0 = this.H * this.horizon, span = Math.min(y0 * 0.42, 220);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgb(255,188,104)';
    for (const m of this.motes) {
      const u = (m.y + t * m.rate) % 1;
      const x = W / 2 + m.x * W * 0.46 + Math.sin(t * 0.3 * m.sway + m.ph) * 14;
      const y = y0 - 6 - u * span;
      const life = Math.sin(Math.PI * u);
      const a = life * (0.18 + 0.5 * Math.pow(Math.max(0, Math.sin(t * m.tw + m.ph)), 3)) * (1 - this.hush);
      if (a < 0.02) continue;
      g.globalAlpha = Math.min(1, a);
      g.beginPath(); g.arc(x, y, m.s, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  /* Bij elke tik raakt het licht het water: een rimpeling die uitdijt en vervaagt. Ze hoort bij de tik,
     dus ze ligt precies op het moment en de plek waar het licht omkeert. */
  drawRipples(t, cx, cy, ax, ay, alpha) {
    const p = this.p, hp = 60 / p.bpm;
    const life = clamp(hp * 1.1, 0.5, 1.15);
    const water = this.reflect;
    const list = [];
    const tm = this.hold != null ? Math.min(t, this.hold) : t;
    let k = Math.max(0, Math.floor(tm / hp) + 1);
    for (let guard = 0; guard < 8 && k >= 0; guard++, k--) {
      const ht = hitTime(k, p);
      if (ht > tm + 1e-6 || ht >= this.lastHit) continue;
      if (t - ht > life) break;
      list.push({ age: (t - ht) / life, x: k === 0 ? -1 : (k - 1) % 2 === 0 ? 1 : -1 });
    }
    this.extraRipples.forEach((r) => { const a = (t - r.t) / (life * 1.4); if (a >= 0 && a < 1) list.push({ age: a, x: r.x, big: true }); });
    if (!list.length) return;
    const g = this.g, size = p.size, c = hexRgb(p.color).map((v) => Math.round(v + (255 - v) * 0.35)).join(',');
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const r of list) {
      const [x, y] = this.pathPos({ x: r.x, y8: 0 }, cx, cy, ax, ay);
      for (let ring = 0; ring < 2; ring++) {
        const u = r.age - ring * 0.18;
        if (u <= 0 || u >= 1) continue;
        const e = 1 - Math.pow(1 - u, 2.2);
        const fade = Math.pow(1 - u, 1.8) * (ring ? 0.55 : 1) * (r.big ? 1.2 : 1);
        g.strokeStyle = 'rgba(' + c + ',' + (0.5 * fade * alpha).toFixed(3) + ')';
        g.lineWidth = Math.max(0.8, size * 0.035) * (1.4 - u * 0.6);
        g.beginPath();
        if (water) {
          const rx = size * (0.35 + e * (r.big ? 2.1 : 1.5)), ry = rx * 0.2;
          g.ellipse(x, cy + size * 0.46, rx, ry, 0, 0, Math.PI * 2);
        } else {
          g.arc(x, y, size * (0.55 + e * 0.9), 0, Math.PI * 2);
        }
        g.stroke();
      }
    }
    g.restore();
  }
  /* Een kort, zacht spoor achter het licht: het oog ziet waar het vandaan komt. */
  drawStreak(t, cx, cy, ax, ay, alpha) {
    const p = this.p, g = this.g, n = 10, span = Math.min(0.13, (60 / p.bpm) * 0.24);
    const c = hexRgb(p.color).map((v) => Math.round(v + (255 - v) * 0.25)).join(',');
    const tm = (x) => (this.hold != null ? Math.min(x, this.hold) : x);
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push(this.pathPos(motion(Math.max(0, tm(t - (span * i) / n)), p), cx, cy, ax, ay));
    const [hx, hy] = pts[0], [ex, ey] = pts[n];
    if (Math.hypot(hx - ex, hy - ey) < p.size * 0.3) return;
    const grd = g.createLinearGradient(hx, hy, ex, ey);
    grd.addColorStop(0, 'rgba(' + c + ',' + (0.34 * alpha).toFixed(3) + ')');
    grd.addColorStop(1, 'rgba(' + c + ',0)');
    g.save();
    g.strokeStyle = grd;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.lineWidth = p.size * 0.3;
    g.beginPath(); g.moveTo(hx, hy);
    for (let i = 1; i <= n; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.stroke();
    g.restore();
  }
  makeLayers(pal) {
    const W = this.W, H = this.H, y0 = H * this.horizon, ld = Math.min(this.dpr, 1.5);
    WAVE_BANDS.forEach((b) => {
      const top = Math.floor(y0 + Math.pow(b.d0, 1.6) * (H - y0) - b.amp - 2);
      const bot = Math.ceil(y0 + Math.pow(Math.min(1, b.d1), 1.6) * (H - y0) + b.amp + 3);
      const h = Math.max(2, bot - top);
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(W * 2 * ld); cv.height = Math.ceil(h * ld);
      const g = cv.getContext('2d');
      g.setTransform(ld, 0, 0, ld, 0, 0);
      g.translate(0, -top);
      paintWaves(g, W, H, this.horizon, pal, b.d0, b.d1, 0, true);
      this.layers.push({ cv, top, h, speed: b.speed, amp: b.amp, ph: b.ph });
    });
    const gc = document.createElement('canvas');
    gc.width = 128; gc.height = 128;
    const gg = gc.getContext('2d');
    const [r, gr, bl] = pal.glow;
    const grd = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(' + r + ',' + gr + ',' + bl + ',0.55)');
    grd.addColorStop(0.55, 'rgba(' + r + ',' + gr + ',' + bl + ',0.16)');
    grd.addColorStop(1, 'rgba(' + r + ',' + gr + ',' + bl + ',0)');
    gg.fillStyle = grd; gg.fillRect(0, 0, 128, 128);
    this.glowSprite = gc;
  }
  drawLiving(t, breath) {
    const g = this.g, W = this.W;
    if (this.layers.length) {
      if (breath != null && this.glowSprite) {
        const gw = W * 0.9, gh = this.H * 0.32, y0 = this.H * this.horizon;
        g.globalAlpha = 0.12 + 0.4 * breath;
        g.drawImage(this.glowSprite, W / 2 - gw / 2, y0 - gh / 2, gw, gh);
      }
      g.globalAlpha = 1;
      this.layers.forEach((L) => {
        const o = (((t * L.speed) % W) + W) % W;
        const sw = breath != null ? (breath - 0.5) * 2 : Math.sin((2 * Math.PI * t) / 9.5 + L.ph);
        g.drawImage(L.cv, -o, L.top - sw * L.amp * (1 - 0.75 * this.hush), W * 2, L.h);
      });
    }
    if (this.twinkle && this.twinkle.length) {
      this.twinkle.forEach((st) => {
        g.globalAlpha = 0.25 + 0.7 * Math.abs(Math.sin(t * st.rate + st.ph));
        g.fillStyle = '#f2f5ff';
        g.fillRect(st.x, st.y, 1.6, 1.6);
      });
      g.globalAlpha = 1;
    }
  }
  /* 1.6.0: de maan in de echte fase, hoog aan de hemel. */
  drawSkyExtras(t) {
    const m = this.pal && this.pal.moon;
    if (!m) return;
    const y0 = this.H * this.horizon;
    paintMoon(this.g, this.W * 0.6, y0 * 0.4, clamp(Math.min(this.W, this.H) * 0.022, 6, 13), m, t);
  }
  /* 1.6.0: je rustige plek aan de horizon. Tijdens een set met placeGrow vaar je er langzaam naartoe. */
  drawPlace(t) {
    if (!this.place) return;
    const pal = this.pal || {};
    const W = this.W, y0 = this.H * this.horizon;
    let s = clamp(W / 700, 0.75, 1.35), x = W * this.placeX;
    if (this.placeGrow > 0 && !reducedMotion()) {
      const k = clamp(t / this.placeGrow, 0, 1), e = k * k * (3 - 2 * k);
      s *= 1 + 1.1 * e; x -= W * 0.04 * e;
    }
    const dark = pal.alt != null ? clamp((6 - pal.alt) / 14, 0, 1) : pal.stars ? 1 : this.palName === 'evening' || this.palName === 'process' ? 0.45 : this.palName === 'golden' ? 0.3 : 0.1;
    const ink = pal.stars ? 'rgba(2,8,14,0.9)' : 'rgba(10,26,34,0.78)';
    paintPlace(this.g, x, y0, s, this.place, t, dark, ink, this.coast ? this.season : null);
  }
  /* Af en toe een paar meeuwen als silhouet langs de horizon, ver weg en traag. */
  drawBirds(t) {
    if (!this.birds || (this.pal && this.pal.stars)) return;
    const W = this.W, y0 = this.H * this.horizon;
    if (!this.flock) {
      if (t < this.nextFlock) return;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const n = 2 + Math.floor(Math.random() * 3);
      const sc = 0.8 + Math.random() * 0.45;
      const birds = [];
      for (let i = 0; i < n; i++) {
        birds.push({
          dx: -dir * i * (15 + Math.random() * 10) * sc,
          dy: (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (3 + Math.random() * 3) * sc,
          ph: Math.random() * 6.28, rate: 2 + Math.random() * 0.8, glide: Math.random() * 6.28, s: (6 + Math.random() * 2.5) * sc
        });
      }
      this.flock = { t0: t, dir, baseY: y0 - (11 + Math.random() * 13), speed: W / (19 + Math.random() * 8), birds, x0: dir > 0 ? -50 : W + 50 };
    }
    const f = this.flock;
    const x = f.x0 + f.dir * f.speed * (t - f.t0);
    if ((f.dir > 0 && x > W + 160) || (f.dir < 0 && x < -160) || t < f.t0) {
      this.flock = null;
      this.nextFlock = t + 50 + Math.random() * 60;
      return;
    }
    const g = this.g;
    g.save();
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(8,24,32,0.62)';
    g.lineWidth = 1.5; g.lineCap = 'round'; g.lineJoin = 'round';
    f.birds.forEach((b) => {
      const bx = x + b.dx, by = f.baseY + b.dy + Math.sin(t * 0.9 + b.ph) * 2;
      const gliding = Math.sin(t * 0.35 + b.glide) > 0.55;
      const flap = gliding ? 0.15 : Math.sin(t * b.rate * Math.PI * 2 + b.ph);
      const sz = b.s, tip = -flap * sz * 0.45;
      g.beginPath();
      g.moveTo(bx - sz, by + tip);
      g.quadraticCurveTo(bx - sz * 0.45, by - sz * 0.35 - tip * 0.3, bx, by);
      g.quadraticCurveTo(bx + sz * 0.45, by - sz * 0.35 - tip * 0.3, bx + sz, by + tip);
      g.stroke();
    });
    g.restore();
  }
  stampSprite(sp, x, y, a, sx = 1) {
    if (a <= 0.003) return;
    const d = sp.dim / this.dpr;
    this.g.globalAlpha = Math.min(1, a);
    this.g.drawImage(sp.cv, x - (d * sx) / 2, y - d / 2, d * sx, d);
  }
  pathPos(m, cx, cy, ax, ay) {
    const x = m.x;
    switch (this.p.path) {
      case 'diagUp': return [cx + x * ax, cy - x * ay];
      case 'diagDown': return [cx + x * ax, cy + x * ay];
      case 'arc': return [cx + x * ax, cy - (1 - x * x) * ay * 0.9];
      case 'infinity': return [cx + x * ax, cy + (m.y8 || 0) * ay * 1.3];
      default: return [cx + x * ax, cy];
    }
  }
  draw(t, alpha = 1, breath = null) {
    if (!this.p || !this.W) return;
    /* De echte lucht verschuift langzaam: om de minuut opnieuw tekenen. */
    if (this.palName === 'live' && performance.now() - this.skyStamp > 60000) this.dirty = true;
    this.prepare();
    const g = this.g, p = this.p, dpr = this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(this.bgCanvas, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.time = t;
    if (p.bg === 'sea') {
      const coast = !!this.coast;
      this.drawSkyExtras(t); this.drawStars(t);
      if (coast) this.drawBow(t);
      this.drawLiving(t, breath); this.drawPlace(t); this.drawBirds(t);
      if (coast) { this.drawFar(t); this.drawMist(t); this.drawSand(t); this.drawDrift(t); }
      this.drawMotes(t); this.drawResidents(t); this.drawLanterns(t);
      if (coast) this.drawFall(t);
      this.drawTouches(t);
    }
    if (this.cloudsOn && breath != null && p.mode !== 'none') this.drawClouds(t, breath);
    if (this.hush > 0.002) {
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(3,12,16,' + (0.5 * this.hush).toFixed(3) + ')';
      g.fillRect(0, 0, this.W, this.H);
    }
    const tm = this.hold != null ? Math.min(t, this.hold) : t;
    /* Bij een begeleide oefening (cyclisch zuchten, spierontspanning) bepaalt de oefening zelf waar het licht staat. */
    const fx = this.fixedX;
    const m = fx != null ? { x: fx, prev: fx, k: fx < 0 ? 0 : 1, u: 0.2, fade: 1 } : motion(tm, p);
    this.lastX = m.x;
    const { cx, cy, ax, ay } = this.geom();
    if (p.mode === 'none') this.drawNone(m, alpha);
    else if (p.mode === 'lightbar') this.drawBar(m, alpha, cx, cy, ax);
    else if (p.mode === 'twolights') this.drawTwo(m, alpha, cx, cy, ax);
    else this.drawBall(t, m, alpha, cx, cy, ax, ay);
    g.globalAlpha = 1;
  }
  /* Levende extra's (rimpeling, spoor) alleen met 'Levende zee' aan en zonder 'minder beweging'. */
  lively() { return livingOn(); }
  drawBall(t, m, alpha, cx, cy, ax, ay) {
    const p = this.p;
    const flap = p.shape === 'butterfly' ? 0.62 + 0.38 * Math.abs(Math.cos(t * 7)) : 1;
    if (p.motion === 'jump') {
      const [x1, y1] = this.pathPos({ x: m.prev, y8: 0 }, cx, cy, ax, ay);
      const [x2, y2] = this.pathPos({ x: m.x, y8: 0 }, cx, cy, ax, ay);
      if (m.fade < 1) this.stampSprite(this.sprite, x1, y1, alpha * (1 - m.fade), flap);
      this.stampSprite(this.sprite, x2, y2, alpha * m.fade, flap);
      return;
    }
    if (p.trail && this.fixedX == null) {
      for (let i = 5; i >= 1; i--) {
        const mm = motion(Math.max(0, t - i * 0.04), p);
        const [x, y] = this.pathPos(mm, cx, cy, ax, ay);
        this.stampSprite(this.sprite, x, y, alpha * (0.2 - i * 0.03), flap);
      }
    }
    let [x, y] = this.pathPos(m, cx, cy, ax, ay);
    const em = this.emerge, lively = this.lively();
    if (lively) this.drawRipples(t, cx, cy, ax, ay, alpha);
    if (em < 0.999) {
      /* Opkomen uit zee (of ondergaan): het licht schuift omhoog door de waterlijn. */
      const e = em * em * (3 - 2 * em);
      alpha *= Math.min(1, e * 1.4);
      if (this.p.bg === 'sea') y += (1 - e) * p.size * 0.95;
    } else if (lively && p.motion !== 'jump' && !p.trail && this.fixedX == null) {
      this.drawStreak(t, cx, cy, ax, ay, alpha);
    }
    if (this.reflect && this.refl) {
      const k = this.living ? 1 + 0.07 * Math.sin(t * 1.3) : 1;
      const rw = (this.refl.w / this.dpr) * k, rh = this.refl.h / this.dpr;
      this.g.globalAlpha = (this.sparkle ? 0.26 : this.living ? 0.44 + 0.08 * Math.sin(t * 2.1) : 0.5) * alpha;
      this.g.drawImage(this.refl.cv, x - rw / 2, cy + p.size * 0.45, rw, rh);
      if (this.sparkle) this.drawGlints(t, x, cy, alpha);
    }
    const clipped = em < 0.999 && p.bg === 'sea';
    if (clipped) { this.g.save(); this.g.beginPath(); this.g.rect(0, 0, this.W, cy + p.size * 0.12); this.g.clip(); }
    if (this.sparkle) this.drawHalo(t, x, y, alpha);
    this.stampSprite(this.sprite, x, y, alpha, flap);
    if (this.sparkle) this.drawRays(t, x, y, alpha);
    if (clipped) this.g.restore();
    this.g.globalAlpha = 1;
  }
  drawBar(m, alpha, cx, cy, ax) {
    alpha *= this.emerge;
    const n = this.barN, bright = this.p.brightness / 100;
    for (let i = 0; i < n; i++) {
      const xi = -1 + (2 * i) / (n - 1);
      const X = cx + xi * ax;
      this.stampSprite(this.ledOff, X, cy, 1);
      let inten;
      if (this.p.motion === 'jump') {
        const on = (i === 0 && m.x < 0) || (i === n - 1 && m.x > 0);
        const prev = (i === 0 && m.prev < 0) || (i === n - 1 && m.prev > 0);
        inten = (on ? m.fade : 0) + (prev ? 1 - m.fade : 0);
      } else {
        inten = Math.max(0, 1 - Math.abs(xi - m.x) / ((2 / (n - 1)) * 1.25));
      }
      if (inten > 0.01) this.stampSprite(this.ledOn, X, cy, alpha * inten * bright);
    }
  }
  drawTwo(m, alpha, cx, cy, ax) {
    alpha *= this.emerge;
    let L, R;
    if (this.p.motion === 'jump') {
      L = m.x < 0 ? m.fade : 1 - m.fade;
      R = 1 - L;
    } else {
      L = Math.pow((1 - m.x) / 2, 1.8);
      R = Math.pow((1 + m.x) / 2, 1.8);
    }
    const bright = this.p.brightness / 100;
    const xl = cx - ax, xr = cx + ax;
    this.stampSprite(this.twoOff, xl, cy, 1);
    this.stampSprite(this.twoOff, xr, cy, 1);
    this.stampSprite(this.twoOn, xl, cy, alpha * L * bright);
    this.stampSprite(this.twoOn, xr, cy, alpha * R * bright);
  }
  drawNone(m, alpha) {
    const g = this.g, W = this.W, H = this.H;
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.fillRect(0, 0, W, H);
    const side = m.k % 2 === 0 ? -1 : 1;
    const env = Math.max(0, 1 - m.u * 2.2);
    if (env <= 0) return;
    const x = side < 0 ? 0 : W;
    const grd = g.createRadialGradient(x, H / 2, 0, x, H / 2, H * 0.6);
    grd.addColorStop(0, rgba(this.p.color, (0.16 * env * alpha).toFixed(3)));
    grd.addColorStop(1, rgba(this.p.color, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
  }
}

/* Doorlopende voorvertoning (instellingen, beginscherm). Zonder geluid. */
function startPreview(canvas, profile, opts = {}) {
  const r = new BlsRenderer(canvas, { horizon: opts.horizon ?? 0.5, living: !!opts.living, birds: !!opts.birds, palette: opts.palette, sparkle: opts.sparkle ?? !!opts.living, place: opts.place, placeX: opts.placeX, residents: opts.residents });
  let stopped = false, raf = 0;
  const t0 = performance.now();
  r.configure(profile);
  const still = opts.still || reducedMotion();
  const drawStill = () => { r.resize(); r.draw((60 / r.p.bpm) * 0.5, 1); };
  const ro = new ResizeObserver(() => { r.resize(); if (still) drawStill(); });
  ro.observe(canvas);
  r.resize();
  const loop = (now) => {
    if (stopped) return;
    if (!document.hidden) r.draw((now - t0) / 1000, 1);
    raf = requestAnimationFrame(loop);
  };
  if (still) drawStill(); else raf = requestAnimationFrame(loop);
  return {
    renderer: r,
    update(p) { r.configure(p); if (still) drawStill(); },
    stop() { stopped = true; cancelAnimationFrame(raf); ro.disconnect(); }
  };
}
