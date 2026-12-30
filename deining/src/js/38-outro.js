/* ---------- Afsluitmoment ----------
   Na het afronden een paar seconden rust: de zon komt op, het water wordt glad en een paar
   meeuwen vliegen weg. Na zorgvuldig afsluiten is het nacht: de maan komt op boven stil water
   en de sterren komen tevoorschijn. Tikken, klikken of een toets slaat het over. */

const OUTRO_DAWN = { sky: ['#1b4558', '#5d8790', '#e4b089'], glow: [255, 204, 150, 0.5], sea: ['#3b6a72', '#1e4e59', '#0c2f38'], line: 'rgba(255,236,214,0.5)', wave: '232,242,238' };
const ease3 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (a, b, k) => a + (b - a) * k;

class OutroScene {
  constructor(canvas, o = {}) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.night = o.mode === 'night';
    this.storm = clamp(o.storm ?? 0.3, 0, 1);
    this.hz = 0.62;
    this.lantern = !!o.lantern;
    /* 1.7.0: soms komt er een dier langs (34-dieren.js). */
    this.visitor = o.animal ? new SeaVisitor(o.animal, { night: this.night, dir: o.dir }) : null;
    this.onSound = o.onSound || null;
    this.W = 0; this.H = 0; this.dpr = 1;
  }
  resize() {
    const r = this.c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
    if (W === this.W && H === this.H && dpr === this.dpr) return false;
    this.W = W; this.H = H; this.dpr = dpr;
    this.c.width = Math.round(W * dpr); this.c.height = Math.round(H * dpr);
    this.build();
    return true;
  }
  paintBg(pal) {
    const cv = document.createElement('canvas');
    cv.width = Math.round(this.W * this.dpr); cv.height = Math.round(this.H * this.dpr);
    const g = cv.getContext('2d');
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    paintSky(g, this.W, this.H, this.hz, pal);
    paintHorizon(g, this.W, this.H, this.hz, pal);
    return cv;
  }
  build() {
    const W = this.W, H = this.H, dpr = this.dpr, y0 = H * this.hz, rnd = seeded(808);
    const night = this.night;
    if (this.visitor) this.visitor.layout(W, H, this.hz);
    this.bgA = this.paintBg(night ? PALETTES.night : PALETTES.evening);
    this.bgB = night ? null : this.paintBg(OUTRO_DAWN);
    /* golfjes in drie lagen, zoals op het beginscherm */
    const ld = Math.min(dpr, 1.5), pal = night ? PALETTES.night : PALETTES.evening;
    this.layers = WAVE_BANDS.map((b) => {
      const top = Math.floor(y0 + Math.pow(b.d0, 1.6) * (H - y0) - b.amp * 3 - 2);
      const bot = Math.ceil(y0 + Math.pow(Math.min(1, b.d1), 1.6) * (H - y0) + b.amp * 3 + 3);
      const h = Math.max(2, bot - top);
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(W * 2 * ld); cv.height = Math.ceil(h * ld);
      const g = cv.getContext('2d');
      g.setTransform(ld, 0, 0, ld, 0, 0);
      g.translate(0, -top);
      paintWaves(g, W, H, this.hz, pal, b.d0, b.d1, 0, true);
      return { cv, top, h, speed: b.speed, amp: b.amp, ph: b.ph };
    });
    /* zon of maan, met gloed en een glinsterpad op het water */
    const S = clamp(Math.min(W, H) * 0.075, 30, 70);
    this.S = S;
    this.sunA = makeSprite('glow', night ? '#e6e1d2' : '#ffb27a', S, 90, dpr);
    this.sunB = makeSprite('glow', night ? '#f6f3ea' : '#ffe9c8', S, 90, dpr);
    const glintRgb = night ? [226, 232, 252] : [255, 226, 186];
    this.glintRgb = glintRgb.join(',');
    this.halo = makeHalo(night ? [214, 224, 255] : [255, 210, 160]);
    this.glintStar = makeGlint(glintRgb);
    this.glints = [];
    for (let i = 0; i < 260; i++) {
      this.glints.push({ d: Math.pow(rnd(), 0.85), off: rnd() * 2 - 1, len: 0.35 + rnd() * 0.9, rate: 1.3 + rnd() * 2.8, ph: rnd() * 6.283, drift: 0.25 + rnd() * 0.6, dph: rnd() * 6.283 });
    }
    /* meeuwen die wegvliegen (alleen bij zonsopgang) */
    const bs = clamp((W / 1280) * 11, 7, 12);
    this.birds = night ? [] : [0, 1, 2, 3, 4].map((i) => ({
      x: W * (0.3 + rnd() * 0.12) + i * bs * 2.2, y: y0 - H * (0.04 + rnd() * 0.05),
      delay: i * 0.18 + rnd() * 0.25, vx: W * (0.1 + rnd() * 0.05), vy: H * (0.035 + rnd() * 0.03),
      s: bs * (0.85 + rnd() * 0.3), ph: rnd() * 6.283, rate: 2.2 + rnd() * 0.8
    }));
    /* sterren die tevoorschijn komen (alleen 's nachts) */
    this.stars = [];
    if (night) for (let i = 0; i < 40; i++) this.stars.push({ x: rnd() * W, y: rnd() * y0 * 0.85, ph: rnd() * 6.283, rate: 0.6 + rnd() * 1.1, s: rnd() < 0.2 ? 1.8 : 1.2 });
    /* wolken van de spanning die wegdrijven */
    const scale = Math.min(dpr, 1.5);
    this.clouds = [];
    if (this.storm > 0.35) {
      for (let i = 0; i < 8; i++) {
        const asp = 0.2 + rnd() * 0.08;
        let w = W * (0.22 + rnd() * 0.18), h = w * asp;
        if (h > H * 0.14) { h = H * 0.14; w = h / asp; }
        const side = i % 2 === 0 ? -1 : 1;
        this.clouds.push({ sp: makeStormCloud(w, h, rnd, scale), x: W * (0.06 + (i / 8) * 0.9), y: y0 * (0.15 + rnd() * 0.55), side, sp2: 0.6 + rnd() * 0.6 });
      }
    }
  }
  /* 0..1: hoe ver de zon is opgekomen en het water tot rust is gekomen */
  progress(t) { return ease3((t - 0.35) / 3.9); }
  draw(t) {
    const g = this.g, W = this.W, H = this.H, dpr = this.dpr;
    if (!W || !H || !this.bgA) return;
    const y0 = H * this.hz, p = this.progress(t), night = this.night;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.drawImage(this.bgA, 0, 0);
    if (this.bgB) { g.globalAlpha = p; g.drawImage(this.bgB, 0, 0); g.globalAlpha = 1; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* sterren */
    if (this.stars.length) {
      g.fillStyle = '#f2f5ff';
      this.stars.forEach((st) => {
        g.globalAlpha = p * (0.3 + 0.65 * Math.abs(Math.sin(t * st.rate + st.ph)));
        g.fillRect(st.x, st.y, st.s, st.s);
      });
      g.globalAlpha = 1;
    }
    /* de spanning trekt weg: donkere sluier en wolken verdwijnen */
    const sv = clamp((this.storm - 0.3) / 0.7, 0, 1) * (1 - ease3(p * 1.4));
    if (sv > 0.005) {
      const sky = g.createLinearGradient(0, 0, 0, y0);
      sky.addColorStop(0, 'rgba(9,18,24,' + (0.55 * sv).toFixed(3) + ')');
      sky.addColorStop(1, 'rgba(48,60,66,' + (0.4 * sv).toFixed(3) + ')');
      g.fillStyle = sky; g.fillRect(0, 0, W, y0);
      g.fillStyle = 'rgba(6,16,22,' + (0.4 * sv).toFixed(3) + ')';
      g.fillRect(0, y0, W, H - y0);
    }
    if (this.clouds.length) {
      const k = ease3(p * 1.25);
      this.clouds.forEach((c) => {
        const a = (1 - k) * (0.5 + 0.4 * clamp((this.storm - 0.35) / 0.5, 0, 1));
        if (a <= 0.005) return;
        const x = c.x + c.side * W * 0.55 * k * c.sp2;
        g.globalAlpha = a;
        g.drawImage(c.sp.cv, x - c.sp.ax, c.y - c.sp.ay, c.sp.fw, c.sp.fh);
      });
      g.globalAlpha = 1;
    }
    /* zon of maan komt op */
    const S = this.S, sx = W / 2, sy = lerp(y0 + S * 0.18, H * 0.3, p);
    const glowR = Math.max(W, H) * 0.42;
    const sg = g.createRadialGradient(sx, sy, 0, sx, sy, glowR);
    const gc = night ? '205,215,255' : '255,200,145';
    sg.addColorStop(0, 'rgba(' + gc + ',' + ((night ? 0.1 : 0.22) * (0.35 + 0.65 * p)).toFixed(3) + ')');
    sg.addColorStop(1, 'rgba(' + gc + ',0)');
    g.fillStyle = sg; g.fillRect(0, 0, W, y0);
    const D = S * (3.2 + 2 * p);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = (0.22 + 0.3 * p) * (0.85 + 0.15 * shimmer(t, 0.4));
    g.drawImage(this.halo, sx - D / 2, sy - D / 2, D, D);
    g.restore();
    g.save();
    g.beginPath(); g.rect(0, 0, W, y0); g.clip();
    const da = this.sunA.dim / dpr, db = this.sunB.dim / dpr;
    g.globalAlpha = 1;
    g.drawImage(this.sunA.cv, sx - da / 2, sy - da / 2, da, da);
    g.globalAlpha = p;
    g.drawImage(this.sunB.cv, sx - db / 2, sy - db / 2, db, db);
    g.restore();
    g.globalAlpha = 1;
    /* het water wordt glad: minder op en neer, trager, zachter */
    const calm = 1 - p;
    const ampK = (0.5 + 2 * this.storm) * calm + 0.15;
    this.layers.forEach((L) => {
      const o = (((t * L.speed * (0.4 + 0.8 * calm)) % W) + W) % W;
      const sw = Math.sin((2 * Math.PI * t) / 6.5 + L.ph);
      g.globalAlpha = 0.45 + 0.55 * calm;
      g.drawImage(L.cv, -o, L.top - sw * L.amp * ampK, W * 2, L.h);
    });
    g.globalAlpha = 1;
    this.drawGlitter(t, sx, sy, p);
    /* 1.5.0: na afronden zet je een lichtje op het water; het drijft rustig naar de zon. Thuis drijft het verder. */
    if (this.lantern) {
      const k = ease3(clamp((t - 0.6) / 6, 0, 1)), d = lerp(0.5, 0.2, k);
      const ls = 0.45 + 1.35 * d;
      const lx = lerp(W * 0.42, sx, k * 0.6), ly = y0 + Math.pow(d, 1.25) * (H - y0) + Math.sin(t * 0.9) * 1.3 * ls;
      paintLantern(g, lx, ly, ls * 1.25, clamp(t / 0.8, 0, 1), 0.85 + 0.15 * shimmer(t * 1.4, 1), true, night, t);
    }
    if (this.visitor) this.visitor.draw(g, t, this.onSound);
    this.drawBirds(t);
  }
  drawGlitter(t, x, sy, p) {
    const g = this.g, H = this.H, y0 = H * this.hz, S = this.S, depth = H - y0, c = this.glintRgb;
    const G = (0.3 + 0.7 * p) * (this.night ? 0.75 : 1);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgb(' + c + ')';
    for (const s of this.glints) {
      const y = y0 + 2 + Math.pow(s.d, 1.3) * depth;
      const spread = S * (0.25 + s.d * 2.6) * (1.15 - 0.3 * p);
      const gx = x + s.off * spread + Math.sin(t * s.drift + s.dph) * S * 0.1 * (0.3 + s.d);
      const tw = Math.max(0, Math.sin(t * s.rate + s.ph));
      const a = tw * tw * tw * tw;
      const fall = Math.pow(1 - s.d, 1.3) * Math.exp(-s.off * s.off * 1.6);
      const A = (0.1 + 0.8 * a) * fall * G;
      if (A < 0.012) continue;
      const w = S * s.len * (0.3 + s.d * 0.9) * (0.75 + 0.5 * a), h = 1 + s.d * 1.6;
      g.globalAlpha = Math.min(1, A);
      g.fillRect(gx - w / 2, y, w, h);
      if (a > 0.75 && fall > 0.3) {
        const k = S * (0.4 + 0.4 * s.d);
        g.globalAlpha = Math.min(1, A * (a - 0.75) * 3.6);
        g.drawImage(this.glintStar, gx - k / 2, y + h / 2 - k / 2, k, k);
      }
    }
    g.restore();
  }
  drawBirds(t) {
    if (!this.birds.length) return;
    const g = this.g, W = this.W;
    g.save();
    g.strokeStyle = 'rgba(8,24,32,0.62)';
    g.lineCap = 'round'; g.lineJoin = 'round';
    this.birds.forEach((b) => {
      const u = Math.max(0, t - 0.8 - b.delay);
      /* opstijgen: eerst traag, dan sneller, en kleiner naarmate ze verder weg zijn */
      const x = b.x + b.vx * (u + 0.18 * u * u);
      const y = b.y - b.vy * (u + 0.25 * u * u) + Math.sin(t * 0.9 + b.ph) * 2;
      const far = clamp(u / 4.2, 0, 1);
      const sz = b.s * (1 - 0.5 * far);
      const fade = 1 - clamp((t - 4.6) / 0.9, 0, 1);
      if (x > W + 40 || fade <= 0) return;
      const flap = Math.sin(t * b.rate * Math.PI * 2 + b.ph), tip = -flap * sz * 0.45;
      g.globalAlpha = fade;
      g.lineWidth = Math.max(1, 1.6 * (1 - 0.4 * far));
      g.beginPath();
      g.moveTo(x - sz, y + tip);
      g.quadraticCurveTo(x - sz * 0.45, y - sz * 0.35 - tip * 0.3, x, y);
      g.quadraticCurveTo(x + sz * 0.45, y - sz * 0.35 - tip * 0.3, x + sz, y + tip);
      g.stroke();
    });
    g.restore();
  }
}

const Outro = (() => {
  let el = null, cv, lineEl, skipEl, scene = null, raf = 0, ro = null, done = null, timers = [], gen = 0;
  let active = false, canSkip = false, still = false, t0 = 0, endT = 0, endAt = 0;
  function mount() {
    el = $('#outro'); cv = $('#outro-canvas'); lineEl = $('#outro-line'); skipEl = $('#outro-skip');
    /* Tik je bij het dier, dan komt het nog één keer. Ergens anders tikken slaat het slotbeeld over. */
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!again(e)) skip(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); skip(); } });
    ro = new ResizeObserver(() => { if (scene && scene.resize() && still) scene.draw(99); });
    ro.observe(cv);
  }
  function again(e) {
    if (!active || !canSkip || !done || !scene || !scene.visitor) return false;
    const b = cv.getBoundingClientRect(), t = (performance.now() - t0) / 1000, x = e.clientX - b.left, y = e.clientY - b.top;
    if (!scene.visitor.near(x, y, t)) return false;
    const more = scene.visitor.encore(t, x);
    clearTimeout(endT);
    endT = setTimeout(finish, Math.max(endAt - performance.now(), more * 1000 + 700));
    return true;
  }
  function skip() { if (active && canSkip) finish(); }
  function finish() {
    timers.forEach(clearTimeout); timers = []; clearTimeout(endT);
    if (!done) return;
    const d = done; done = null;
    d();
  }
  function loop(now) {
    if (!active || !scene) return;
    scene.draw((now - t0) / 1000);
    raf = requestAnimationFrame(loop);
  }
  /* Een zacht slotakkoord, alleen als de tonen bij de rustoefeningen aan staan. */
  function chime(night) {
    const p = Settings.p('calm');
    if (!p.soundOn) return;
    if (!Sound.ensure()) return;
    Sound.closing(night ? 'night' : 'dawn', p.volume);
  }
  /* Water en adem van het dier: zacht, en alleen als tonen én kleine klanken aan staan. */
  function animalSound(what, pan, k) {
    const p = Settings.p('calm');
    if (!p.soundOn || !Settings.g().uiSound) return;
    if (what === 'blow') Sound.blow(pan, k, p.volume); else Sound.splash(pan, k, p.volume);
  }
  /* o: mode ('sunrise' of 'night'), line (korte zin), storm (spanning 0..1 aan het eind), animal ('dolfijn', 'walvis', 'adem' of niets) */
  function play(o = {}) {
    if (!el) mount();
    if (active) return Promise.resolve();
    const my = ++gen;
    active = true; canSkip = false;
    still = !livingOn();
    const night = o.mode === 'night';
    scene = new OutroScene(cv, { mode: night ? 'night' : 'sunrise', storm: o.storm, lantern: !!o.lantern, animal: still ? null : o.animal, onSound: animalSound });
    el.dataset.animal = scene.visitor ? o.animal : '';
    lineEl.textContent = o.line || '';
    lineEl.classList.remove('show'); skipEl.classList.remove('show');
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    skipEl.textContent = (coarse ? (EN ? 'Tap' : 'Tik') : 'Klik') + ' om verder te gaan';
    el.classList.toggle('is-night', night);
    el.hidden = false;
    scene.resize();
    t0 = performance.now();
    if (still) scene.draw(99);
    else { scene.draw(0); raf = requestAnimationFrame(loop); }
    requestAnimationFrame(() => { if (gen === my) el.classList.add('on'); });
    try { el.focus({ preventScroll: true }); } catch (e) { /* niets */ }
    chime(night);
    return new Promise((res) => {
      done = res;
      timers.push(setTimeout(() => { canSkip = true; }, 600));
      timers.push(setTimeout(() => lineEl.classList.add('show'), still ? 150 : 2300));
      timers.push(setTimeout(() => skipEl.classList.add('show'), still ? 600 : 1800));
      const total = still ? 2800 : scene.visitor ? Math.round(scene.visitor.end() * 1000) + 700 : 5600;
      endAt = performance.now() + total;
      endT = setTimeout(finish, total);
    });
  }
  /* Na het wisselen van scherm: het moment zacht laten verdwijnen. */
  function leave() {
    if (!active || !el) return;
    finish();
    const my = gen;
    el.classList.remove('on');
    setTimeout(() => {
      if (gen !== my) return;
      active = false;
      cancelAnimationFrame(raf);
      el.hidden = true;
      scene = null;
      lineEl.classList.remove('show'); skipEl.classList.remove('show');
    }, reducedMotion() ? 350 : 800);
  }
  return { play, leave, isActive: () => active };
})();

/* De spanning zoals de zee die het laatst liet zien, als zeegang 0..1. */
function seaStorm() {
  const s = Session.seaState();
  return s.v == null ? 0.3 : clamp(s.v / 10, 0, 1);
}

/* Korte slotzin bij het afsluitmoment. */
function outroLine(kind, before, after) {
  if (kind === 'night') return 'Laat de rest maar rusten. Tot de volgende keer.';
  if (kind === 'emdr') return 'Goed gedaan. Gun jezelf nu even rust.';
  if (before != null && after != null && after > before) return 'Goed dat je even voor jezelf zorgde.';
  return 'Neem deze rust mee.';
}
