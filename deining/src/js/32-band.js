/* ---------- De zee in de band boven een sessie ----------
   Ze reageert op je spanning. Bij een hoog cijfer wordt de lucht donker, trekken er wolken
   samen en wordt de zee ruw, met schuimkoppen. Bij een laag cijfer wordt het water glad en
   glinstert het zonlicht erop. De lucht, het warme licht en de nacht zijn CSS-lagen eronder;
   dit canvas tekent de wolken, de golven en de glinstering erover. */

const BAND_HZ = 0.644;

/* Donkere wolk: wazige bolletjes met een lichte rand bovenop en een donkere onderkant. */
function makeStormCloud(w, h, rnd, scale) {
  const blur = Math.max(2, h * 0.08);
  const padX = Math.ceil(blur * 3 + w * 0.08), padT = Math.ceil(blur * 3 + h * 0.5), padB = Math.ceil(blur * 3 + h * 0.2);
  const fw = w + padX * 2, fh = h + padT + padB;
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.ceil(fw * scale)); cv.height = Math.max(2, Math.ceil(fh * scale));
  const g = cv.getContext('2d');
  g.scale(scale, scale);
  g.translate(padX, padT);
  try { g.filter = 'blur(' + blur.toFixed(1) + 'px)'; } catch (e) { /* oudere browsers: zonder waas */ }
  const n = 8 + Math.floor(rnd() * 5);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const x = w * (0.1 + 0.8 * u) + (rnd() - 0.5) * w * 0.08;
    const r = h * (0.24 + 0.3 * Math.sin(Math.PI * u) + rnd() * 0.1);
    const y = h * 0.66 - r * (0.3 + rnd() * 0.3);
    const grd = g.createRadialGradient(x, y - r * 0.25, r * 0.1, x, y, r);
    grd.addColorStop(0, 'rgba(62,78,86,0.92)');
    grd.addColorStop(0.65, 'rgba(44,58,66,0.6)');
    grd.addColorStop(1, 'rgba(44,58,66,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.filter = 'none';
  g.globalCompositeOperation = 'source-atop';
  const tint = g.createLinearGradient(0, -padT, 0, h + padB);
  tint.addColorStop(0, 'rgba(170,186,192,0.30)');
  tint.addColorStop((padT + h * 0.35) / fh, 'rgba(120,136,142,0.08)');
  tint.addColorStop(1, 'rgba(10,18,24,0.55)');
  g.fillStyle = tint; g.fillRect(-padX, -padT, fw, fh);
  return { cv, fw, fh, ax: padX + w / 2, ay: padT + h / 2 };
}

class SeaBand {
  constructor(canvas) {
    this.c = canvas;
    canvas.band = this;
    this.g = canvas.getContext('2d');
    this.W = 0; this.H = 0; this.dpr = 1;
    /* storm: 0 spiegelglad tot 1 storm; warm: zonlicht op het water; night: maanlicht */
    this.target = { storm: 0.3, warm: 0, night: 0 };
    this.cur = Object.assign({}, this.target);
    this.rows = []; this.clouds = []; this.glints = [];
    this.cloudOff = 0; this.t = 2; this.prev = 0; this.lastDraw = 0;
    this.raf = 0; this.dead = false;
    this.live = livingOn();
    this.voyage = null;
    this.ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (this.resize()) this.paint(); }) : null;
    if (this.ro) this.ro.observe(canvas);
    this.resize();
    this.paint();
    if (this.live) this.raf = requestAnimationFrame((n) => this.loop(n));
  }
  set(o) {
    Object.assign(this.target, o);
    if (!this.live) { Object.assign(this.cur, this.target); this.paint(); }
  }
  state() { return Object.assign({}, this.cur, this.voyage ? { boat: this.voyage.x, leg: this.voyage.i } : null); }
  /* 1.7.0: het bootje van de overtocht. i = de stap van de sessie (0 tot en met 6). */
  sail(i, place) {
    if (!this.voyage) this.voyage = new Voyage(this.live, place);
    this.voyage.go(i);
    if (!this.live) this.paint();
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
  build() {
    const W = this.W, H = this.H, rnd = seeded(5150);
    const y0 = H * BAND_HZ;
    /* golfrijen in perspectief: ver weg klein en traag, dichtbij groter en sneller */
    this.rows = [];
    const R = 9, dens = Math.max(0.7, W / 700);
    for (let r = 0; r < R; r++) {
      const d = (r + 0.6) / R;
      const n = Math.round((5 + 9 * (1 - d)) * dens * 2.6);
      const crests = [];
      for (let i = 0; i < n; i++) {
        crests.push({
          x: rnd(), len: 0.6 + rnd() * 0.8, amp: 0.6 + rnd() * 0.6, th: rnd(), cap: rnd(),
          ph: rnd() * 6.283, ph2: rnd() * 6.283, rate: 0.3 + rnd() * 0.5, crate: 0.5 + rnd() * 0.6, cph: rnd() * 6.283
        });
      }
      this.rows.push({ d, y: y0 + 2 + (H - y0 - 2) * Math.pow(d, 1.45), off: rnd() * W, crests, bob: 0.9 + rnd() * 0.8 });
    }
    /* wolken: acht brede wolken hoog in de lucht, vier laag boven de horizon (die schuiven voor de zon) */
    const scale = Math.min(this.dpr, 1.5);
    this.clouds = [];
    for (let i = 0; i < 12; i++) {
      const low = i >= 8;
      const asp = low ? 0.16 + rnd() * 0.06 : 0.2 + rnd() * 0.08;
      let w = W * (low ? 0.28 + rnd() * 0.18 : 0.24 + rnd() * 0.2), h = w * asp;
      const maxH = H * (low ? 0.2 : 0.42);
      if (h > maxH) { h = maxH; w = h / asp; }
      this.clouds.push({
        sp: makeStormCloud(w, h, rnd, scale), low,
        x: (low ? (i - 8) / 4 : i / 8) + (rnd() - 0.5) * 0.1,
        y: low ? H * (0.5 + rnd() * 0.07) : H * (0.08 + rnd() * 0.3),
        depth: 0.55 + rnd() * 0.45, ph: rnd() * 6.283
      });
    }
    /* glinstering van de zon (of de maan) op het water */
    this.glints = [];
    for (let i = 0; i < 90; i++) {
      this.glints.push({ d: Math.pow(rnd(), 0.8), off: rnd() * 2 - 1, len: 0.5 + rnd() * 0.9, rate: 1.2 + rnd() * 2.6, ph: rnd() * 6.283, drift: 0.3 + rnd() * 0.6, dph: rnd() * 6.283 });
    }
  }
  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    if (this.ro) this.ro.disconnect();
  }
  loop(now) {
    if (this.dead) return;
    if (!this.c.isConnected) { this.destroy(); return; }
    this.raf = requestAnimationFrame((n) => this.loop(n));
    if (now - this.lastDraw < 30) return;
    const dt = this.prev ? Math.min(0.1, (now - this.prev) / 1000) : 0;
    this.prev = now; this.lastDraw = now;
    /* onder een set ligt de band verborgen: dan niet tekenen */
    if (document.hidden || BLS.isRunning()) return;
    this.step(dt);
    this.paint();
  }
  step(dt) {
    const k = (tau) => 1 - Math.exp(-dt / tau);
    const c = this.cur, T = this.target;
    c.storm += (T.storm - c.storm) * k(0.9);
    c.warm += (T.warm - c.warm) * k(1.6);
    c.night += (T.night - c.night) * k(1.6);
    this.t += dt;
    const s = c.storm;
    this.rows.forEach((row) => { row.off += dt * (2 + 10 * row.d) * (0.5 + 2 * s); });
    this.cloudOff += dt * (2 + 14 * s);
    if (this.voyage) this.voyage.step(dt);
  }
  paint() {
    const g = this.g, W = this.W, H = this.H, dpr = this.dpr;
    if (!W || !H) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.c.width, this.c.height);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { storm: s, warm, night } = this.cur;
    const y0 = H * BAND_HZ;
    const sk = clamp((s - 0.3) / 0.7, 0, 1);
    if (sk > 0.005) {
      /* donkere lucht en donker water */
      const sky = g.createLinearGradient(0, 0, 0, y0);
      sky.addColorStop(0, 'rgba(9,18,24,' + (0.62 * sk).toFixed(3) + ')');
      sky.addColorStop(0.6, 'rgba(18,30,38,' + (0.5 * sk).toFixed(3) + ')');
      sky.addColorStop(1, 'rgba(48,60,66,' + (0.46 * sk).toFixed(3) + ')');
      g.fillStyle = sky; g.fillRect(0, 0, W, y0 + 1);
      const sea = g.createLinearGradient(0, y0, 0, H);
      sea.addColorStop(0, 'rgba(14,26,32,' + (0.42 * sk).toFixed(3) + ')');
      sea.addColorStop(1, 'rgba(5,14,19,' + (0.55 * sk).toFixed(3) + ')');
      g.fillStyle = sea; g.fillRect(0, y0, W, H - y0);
    }
    this.paintClouds(s, night);
    this.paintGlitter(warm * (1 - clamp((s - 0.12) / 0.38, 0, 1)), night);
    if (this.voyage) this.voyage.paintGoal(g, W, y0, H, this.t, night);
    this.paintWaves(s, night);
    g.globalAlpha = 1;
    if (this.voyage) this.voyage.paintBoat(g, W, y0, H, this.t, night);
  }
  paintClouds(s, night) {
    const a = clamp((s - 0.38) / 0.42, 0, 1), aLow = clamp((s - 0.55) / 0.35, 0, 1);
    if (a <= 0.003) return;
    const g = this.g, W = this.W, pad = W * 0.25, span = W + pad * 2;
    for (const c of this.clouds) {
      const al = (c.low ? aLow * 0.85 : a * (0.6 + 0.4 * c.depth)) * (1 - 0.3 * night);
      if (al <= 0.003) continue;
      const x = ((((c.x * span) - this.cloudOff * (0.5 + 0.7 * c.depth)) % span) + span) % span - pad;
      const y = c.y + (this.live ? Math.sin(this.t * 0.2 + c.ph) * 1.2 : 0);
      const sp = c.sp;
      g.globalAlpha = Math.min(1, al);
      g.drawImage(sp.cv, x - sp.ax, y - sp.ay, sp.fw, sp.fh);
    }
    g.globalAlpha = 1;
  }
  paintGlitter(G, night) {
    if (G < 0.02) return;
    const g = this.g, W = this.W, H = this.H, t = this.t, x0 = W / 2, y0 = H * BAND_HZ + 1, depth = H - y0;
    const col = night > 0.5 ? '226,232,252' : '255,226,186';
    g.save();
    g.globalCompositeOperation = 'lighter';
    /* zachte gloed op het water, recht onder de zon */
    g.save(); g.translate(x0, y0); g.scale(1, 0.32);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 70);
    glow.addColorStop(0, 'rgba(' + col + ',' + (0.22 * G).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(' + col + ',0)');
    g.fillStyle = glow; g.fillRect(-70, -70, 140, 140);
    g.restore();
    g.fillStyle = 'rgb(' + col + ')';
    for (const s of this.glints) {
      const y = y0 + Math.pow(s.d, 1.25) * depth;
      const spread = 6 + s.d * 46;
      const x = x0 + s.off * spread + (this.live ? Math.sin(t * s.drift + s.dph) * 2 * (0.3 + s.d) : 0);
      const tw = Math.max(0, Math.sin(t * s.rate + s.ph));
      const a = this.live ? tw * tw * tw : 0.35;
      const fall = Math.pow(1 - s.d, 0.8) * Math.exp(-s.off * s.off * 1.8);
      const A = (0.12 + 0.75 * a) * fall * G;
      if (A < 0.015) continue;
      const w = (3 + s.d * 12) * s.len * (0.7 + 0.6 * a);
      g.globalAlpha = Math.min(1, A);
      g.fillRect(x - w / 2, y, w, 1 + s.d * 0.8);
    }
    g.restore();
  }
  paintWaves(s, night) {
    const g = this.g, W = this.W, t = this.t, pad = 60, span = W + pad * 2;
    const thr = 0.32 + 0.68 * s;
    const capK = clamp((s - 0.45) * 2.2, 0, 1);
    const col = 'rgb(' + (night > 0.5 ? '196,212,236' : '214,236,232') + ')';
    const As = Math.pow(s, 1.3);
    g.lineCap = 'round';
    for (const row of this.rows) {
      const d = row.d;
      const lw = 0.7 + 1.1 * d + 0.3 * s;
      const baseA = (0.16 + 0.14 * (1 - d)) * (0.8 + 0.7 * s);
      for (const c of row.crests) {
        const v = clamp((thr - c.th) / 0.12 + 0.5, 0, 1);
        if (v <= 0) continue;
        const L = c.len * (6 + 22 * d) * (1 + 0.5 * s);
        const A = As * (0.6 + 4.2 * d) * c.amp;
        const x = ((((c.x * span) - row.off) % span) + span) % span - pad;
        const y = row.y + (this.live ? Math.sin(t * row.bob + c.ph) * s * (0.3 + 2 * d) : 0);
        const life = this.live ? 0.55 + 0.45 * Math.sin(t * c.rate + c.ph2) : 0.8;
        const al = v * life * baseA;
        if (al < 0.01) continue;
        g.globalAlpha = Math.min(1, al);
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(x - L / 2, y);
        if (A < 0.35) g.lineTo(x + L / 2, y);
        else g.quadraticCurveTo(x - L * 0.12, y - A * 2, x + L / 2, y + A * 0.1);
        g.stroke();
        /* schuimkop op de top van de golf, die breekt en weer verdwijnt */
        if (capK > 0 && c.cap < capK) {
          const cyc = this.live ? Math.max(0, Math.sin(t * c.crate + c.cph)) : 0.7;
          const ca = v * cyc * cyc * capK * (0.3 + 0.45 * d);
          if (ca > 0.02) {
            g.globalAlpha = Math.min(1, ca);
            g.strokeStyle = 'rgb(246,250,250)';
            g.lineWidth = lw + 0.6 + 0.8 * d;
            g.beginPath();
            g.moveTo(x - L * 0.3, y - A * 0.85);
            g.quadraticCurveTo(x - L * 0.14, y - A * 1.95, x + L * 0.06, y - A * 0.9);
            g.stroke();
            g.fillStyle = 'rgb(240,246,246)';
            for (let k = 0; k < 3; k++) {
              g.globalAlpha = Math.min(1, ca * (0.55 - k * 0.14));
              g.fillRect(x + L * (0.14 + 0.13 * k), y - A * (0.55 - 0.15 * k) + (k % 2 ? 1 : -0.5), 1.3, 1.3);
            }
          }
        }
      }
    }
    g.globalAlpha = 1;
  }
}
