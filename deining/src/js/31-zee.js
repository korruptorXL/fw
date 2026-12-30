/* ---------- 1.5.0: een zee die op je reageert, met lichtjes van wat je deed ----------
   Op het beginscherm kun je de zee aanraken. Tik op het water en er gaat een kring door het water; 's nachts
   licht het op, zoals zeevonk (lichtgevend plankton). Tik in de lucht en er valt een lichtje in zee. Met de muis
   laat je een zacht spoor van kringetjes na.
   Elke afgeronde sessie van de afgelopen 30 dagen drijft als een lichtje op het water: een warme lantaarn voor
   een verwerkt voorval, een klein zeeglas-lichtje voor een rustoefening. Een nieuw lichtje drijft vanaf de horizon
   naar zijn plek. Tik erop en je ziet wat het was.
   Alles alleen met 'Levende zee' aan en zonder 'minder beweging'. */

const LANTERN_DAYS = 30, LANTERN_MAX = 12;
function idHash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

function lanternsFromJournal(now) {
  now = now || Date.now();
  const seen = Store.get('lanternSeen', null);
  return Journal.all()
    .filter((e) => e && e.endedAt && now - e.endedAt < LANTERN_DAYS * 86400000 && (e.kind === 'rust' || (e.kind === 'emdr' && e.status === 'afgerond')))
    .slice(0, LANTERN_MAX)
    .map((e) => ({ id: e.id, kind: e.kind, entry: e, fresh: now - e.endedAt < 15 * 60000 && seen !== e.id }));
}

function lanternText(e) {
  const ago = () => { const a = new Date(e.endedAt || Date.now()), b = new Date(); a.setHours(12, 0, 0, 0); b.setHours(12, 0, 0, 0); const d = Math.round((b - a) / 86400000); return d <= 0 ? (EN ? 'today' : 'vandaag') : d === 1 ? (EN ? 'yesterday' : 'gisteren') : d + ' dagen geleden'; };
  const when = ago();
  if (e.kind === 'emdr') {
    const sud = e.sudStart != null && e.sudEnd != null ? ', spanning ' + e.sudStart + ' naar ' + e.sudEnd : '';
    return (e.label ? '‘' + e.label + '’' : 'Een voorval') + (EN ? ' processed' : ' verwerkt') + sud + ', ' + when + '.';
  }
  return exName(e) + ', ' + when + '.';
}

/* Eén lichtje op het water: spiegeling, gloed, en een papieren lantaarn (big) of een klein rond lichtje. */
function paintLantern(g, x, y, s, a, fl, big, night, t) {
  const c = (big ? [255, 196, 120] : [180, 240, 220]).join(',');
  const rh = 26 * s, rg = g.createLinearGradient(0, y, 0, y + rh);
  rg.addColorStop(0, 'rgba(' + c + ',' + (0.42 * a * fl).toFixed(3) + ')');
  rg.addColorStop(1, 'rgba(' + c + ',0)');
  g.globalAlpha = 1; g.fillStyle = rg;
  for (let j = 0; j < 8; j++) {
    const yy = y + 2 + (j * rh) / 8, ww = (8 - j) * 0.9 * s * (0.7 + 0.3 * Math.sin(t * 2.3 + j * 1.7));
    g.fillRect(x - ww / 2 + Math.sin(t * 1.1 + j) * 0.8 * s, yy, ww, Math.max(0.8, rh / 16));
  }
  const R = (night ? 26 : 18) * s, gl = g.createRadialGradient(x, y - 3 * s, 0, x, y - 3 * s, R);
  gl.addColorStop(0, 'rgba(' + c + ',' + ((night ? 0.5 : 0.34) * a * fl).toFixed(3) + ')');
  gl.addColorStop(1, 'rgba(' + c + ',0)');
  g.fillStyle = gl; g.fillRect(x - R, y - 3 * s - R, R * 2, R * 2);
  g.globalAlpha = a;
  if (big) {
    const w = 5.2 * s, h = 6.4 * s;
    g.fillStyle = 'rgba(255,214,150,0.95)';
    g.beginPath(); g.moveTo(x - w * 0.42, y - h); g.lineTo(x + w * 0.42, y - h); g.lineTo(x + w / 2, y); g.lineTo(x - w / 2, y); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,248,226,' + (0.75 * fl).toFixed(3) + ')';
    g.fillRect(x - w * 0.16, y - h * 0.72, w * 0.32, h * 0.5);
    g.fillStyle = 'rgba(40,30,24,0.55)';
    g.fillRect(x - w * 0.5, y - 0.6, w, 1.2);
  } else {
    g.fillStyle = 'rgba(236,255,248,' + (0.9 * fl).toFixed(3) + ')';
    g.beginPath(); g.arc(x, y - 1.6 * s, 1.9 * s, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

Object.assign(BlsRenderer.prototype, {
  seaY0() { return this.H * this.horizon; },
  /* Onderkant van het zichtbare water (op het beginscherm schuiven de kaarten over de zee heen). */
  waterBottom() { return clamp((this.visBottom || this.H) - (this.sandH || 0), this.seaY0() + 30, this.H); },
  /* Aanraking: kring in het water, of een lichtje dat uit de lucht in zee valt. strength 0..1. */
  touch(x, y, strength = 1) {
    const t = this.time || 0, y0 = this.seaY0();
    this.touches = (this.touches || []).filter((r) => t - r.t0 < 3.2).slice(-24);
    if (y > y0 + 3) { this.touches.push({ x, y, t0: t, s: strength, seed: Math.random() * 1000 }); this.residentTouch(x, y); }
    else {
      const ty = y0 + (this.waterBottom() - y0) * (0.25 + Math.random() * 0.5);
      (this.falling = this.falling || []).push({ x, y: Math.max(8, y), ty, t0: t, dur: 0.9 + ((ty - y) / this.H) * 0.9 });
    }
    return y > y0 + 3 ? 'water' : 'sky';
  },
  drawTouches(t) {
    const g = this.g, y0 = this.seaY0(), H = this.H, night = !!(this.pal && this.pal.stars);
    const wave = night ? '130,255,222' : (this.pal ? this.pal.wave : '214,236,232');
    if (this.falling && this.falling.length) {
      this.falling = this.falling.filter((f) => {
        const k = (t - f.t0) / f.dur;
        if (k >= 1) { (this.touches = this.touches || []).push({ x: f.x, y: f.ty, t0: f.t0 + f.dur, s: 0.9, seed: f.x }); return false; }
        const e = k * k, y = f.y + (f.ty - f.y) * e;
        const grd = g.createRadialGradient(f.x, y, 0, f.x, y, 10);
        grd.addColorStop(0, 'rgba(255,246,226,' + (0.95 - 0.3 * k).toFixed(3) + ')');
        grd.addColorStop(1, 'rgba(255,220,170,0)');
        g.globalAlpha = 1; g.fillStyle = grd; g.fillRect(f.x - 10, y - 10, 20, 20);
        /* een kort staartje */
        g.strokeStyle = 'rgba(255,240,215,' + (0.35 * (1 - k)).toFixed(3) + ')'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(f.x, y); g.lineTo(f.x, y - 18 - 30 * k); g.stroke();
        return true;
      });
    }
    if (!this.touches || !this.touches.length) return;
    const LIFE = 2.6;
    g.save();
    g.lineCap = 'round';
    for (const r of this.touches) {
      const d = clamp((r.y - y0) / Math.max(1, this.waterBottom() - y0), 0, 1), persp = 0.7 + 0.8 * d;
      for (let k = 0; k < 3; k++) {
        const age = t - r.t0 - k * 0.3;
        if (age < 0 || age > LIFE) continue;
        const f = age / LIFE, rx = (8 + age * 64) * persp * (0.6 + 0.4 * r.s), ry = rx * 0.24;
        const a = Math.pow(1 - f, 1.4) * (0.8 - k * 0.18) * r.s;
        if (night) {
          g.strokeStyle = 'rgba(' + wave + ',' + (a * 0.35).toFixed(3) + ')'; g.lineWidth = 5 * persp;
          g.beginPath(); g.ellipse(r.x, r.y, rx, ry, 0, 0, Math.PI * 2); g.stroke();
        }
        g.strokeStyle = 'rgba(' + wave + ',' + a.toFixed(3) + ')'; g.lineWidth = Math.max(0.8, 1.6 * persp * (1 - f * 0.5));
        g.beginPath(); g.ellipse(r.x, r.y, rx, ry, 0, 0, Math.PI * 2); g.stroke();
      }
      /* zeevonk: 's nachts lichten puntjes op rond de kring; overdag wat glinstering */
      const age = t - r.t0;
      if (age >= 0 && age < LIFE * 0.85) {
        const rnd = seeded(1 + Math.floor(r.seed * 1000) % 2147483646), n = night ? 16 : 7;
        const rx = (8 + age * 64) * persp * (0.6 + 0.4 * r.s);
        for (let i = 0; i < n; i++) {
          const ang = rnd() * Math.PI * 2, rr = rx * (0.55 + rnd() * 0.5), fl = 0.5 + 0.5 * Math.sin(t * (6 + rnd() * 6) + i);
          const a = (1 - age / (LIFE * 0.85)) * fl * (night ? 0.9 : 0.5) * r.s;
          g.fillStyle = night ? 'rgba(150,255,230,' + a.toFixed(3) + ')' : 'rgba(255,250,236,' + a.toFixed(3) + ')';
          const sz = (night ? 1.8 : 1.3) * persp;
          g.fillRect(r.x + Math.cos(ang) * rr - sz / 2, r.y + Math.sin(ang) * rr * 0.24 - sz / 2, sz, sz);
        }
      }
    }
    g.restore();
    if (t - this.touches[this.touches.length - 1].t0 > 3.2) this.touches = [];
  },
  /* Lichtjes: plek en grootte volgen uit het id, zodat ze elke keer op dezelfde plek drijven. */
  setLanterns(list) {
    const W = this.W || 400;
    this.lanterns = (list || []).map((l, i) => {
      const h = idHash(l.id);
      const d = 0.1 + ((h >>> 8) % 1000) / 1000 * 0.42;
      return Object.assign({}, l, {
        fx: 0.07 + ((h % 997) / 997) * 0.86, d, ph: ((h >>> 4) % 628) / 100,
        big: l.kind === 'emdr', born: l.fresh ? null : -100, i
      });
    });
    void W;
  },
  lanternPos(L, t) {
    const W = this.W, y0 = this.seaY0(), yb = this.waterBottom();
    let u = (L.d - 0.1) / 0.42, fx = L.fx, a = 1;
    if (L.born == null) L.born = t;
    const k = clamp((t - L.born) / 7, 0, 1), e = 1 - Math.pow(1 - k, 3);
    if (k < 1) { u = u * e; fx = 0.5 + (L.fx - 0.5) * e; a = Math.min(1, k * 3); }
    const s = (0.75 + 0.9 * u) * (k < 1 ? 0.5 + 0.5 * e : 1);
    const x = fx * W + Math.sin(t * 0.045 + L.ph) * W * 0.018;
    const y = y0 + 5 + Math.pow(u, 1.15) * Math.max(4, yb - y0 - 16) + Math.sin(t * 0.9 + L.ph) * 1.3 * s;
    return { x, y, s: s * (L.big ? 1.4 : 0.9), a, arriving: k < 1 };
  },
  drawLanterns(t) {
    if (!this.lanterns || !this.lanterns.length) return;
    const g = this.g, night = !!(this.pal && this.pal.stars);
    const order = this.lanterns.slice().sort((a, b) => a.d - b.d);
    for (const L of order) {
      const P = this.lanternPos(L, t);
      paintLantern(g, P.x, P.y, P.s, P.a, 0.85 + 0.15 * shimmer(t * 1.4, L.ph), L.big, night, t + L.ph);
    }
  },
  lanternAt(x, y) {
    if (!this.lanterns) return null;
    const t = this.time || 0;
    let best = null, bd = Infinity;
    for (const L of this.lanterns) {
      const P = this.lanternPos(L, t), dd = Math.hypot(P.x - x, (P.y - 3 * P.s - y) * 1.3);
      if (dd < Math.max(18, 16 * P.s) && dd < bd) { bd = dd; best = { L, P }; }
    }
    return best;
  }
});

/* Beginscherm: aanraken, muisspoor, lichtjes en een kleine hint de eerste paar keer. */
function bindSea(scene, pv) {
  const r = pv && pv.renderer;
  if (!scene || !r || !livingOn()) return;
  /* 1.8.0: weer, zand en het licht in de verte (36-kust.js) */
  const fit = bindCoast(scene, r), farTap = farListener(r);
  const band = () => {
    const m = $('.modules'), cb = r.c.getBoundingClientRect();
    r.visBottom = m ? m.getBoundingClientRect().top - cb.top - 4 : null;
    fit();
    if (hint) hint.style.top = Math.max(8, r.seaY0() - 34) + 'px';
    /* Sterren niet achter de titel en de knoppen. */
    r.starAvoid = $$('.brand h1, .brand p, .brand .powered, .home-tools', scene).map((el) => { const q = document.createRange(); q.selectNodeContents(el); const b = q.getBoundingClientRect(); return [b.left - cb.left - 8, b.top - cb.top - 6, b.right - cb.left + 8, b.bottom - cb.top + 6]; });
  };
  let hint = null;
  const list = lanternsFromJournal();
  r.setLanterns(list);
  r.setStars(starsFromJournal());
  const fresh = list.find((l) => l.fresh);
  if (fresh) Store.set('lanternSeen', fresh.id);
  const tip = document.createElement('p');
  tip.className = 'sea-tip'; tip.hidden = true; tip.setAttribute('aria-live', 'polite');
  scene.appendChild(tip);
  let tipTimer = 0;
  const shown = Store.get('seaHint', 0);
  const extra = shown < 3 ? '' : coastHint(r);
  if (shown < 3 || extra) {
    if (!extra) Store.set('seaHint', shown + 1);
    const h = hint = document.createElement('p');
    h.className = 'sea-hint';
    h.textContent = extra || (list.length ? 'Raak het water aan. De lichtjes zijn wat je de afgelopen weken deed.' : 'Raak het water aan.');
    scene.appendChild(h);
    setTimeout(() => h.classList.add('gone'), 6000);
  }
  band();
  new ResizeObserver(band).observe(scene);
  const local = (e) => { const b = r.c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const plink = (x, kind) => {
    if (!Settings.g().uiSound) return;
    const a = Sound.ensure();
    if (!a) return;
    const side = clamp((x / Math.max(1, r.W)) * 2 - 1, -1, 1);
    Sound.hit(Sound.now() + (kind === 'sky' ? 1.0 : 0.01), side, { soundOn: true, sound: 'drop', pitch: 480 + Math.random() * 260, length: 150, volume: 26, stereo: 60 }, 'calm');
  };
  scene.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, nav')) return;
    const [x, y] = local(e);
    /* Het titelblok is breder dan de woorden: naast de letters is gewoon lucht. */
    if (e.target.closest('.brand') && r.starAvoid.some((b) => x > b[0] && x < b[2] && y > b[1] && y < b[3])) return;
    const hit = r.lanternAt(x, y);
    if (hint) hint.classList.add('gone');
    const say = (text, px, py) => {
      tip.textContent = text;
      tip.hidden = false;
      tip.style.left = clamp(px, 120, r.W - 120) + 'px';
      tip.style.top = Math.max(8, py) + 'px';
      tip.classList.remove('on'); void tip.offsetWidth; tip.classList.add('on');
      clearTimeout(tipTimer); tipTimer = setTimeout(() => tip.classList.remove('on'), 3800);
    };
    if (hit) {
      r.touch(hit.P.x, hit.P.y + 2, 0.7);
      say(lanternText(hit.L.entry), hit.P.x, hit.P.y - 54 * Math.max(0.6, hit.P.s));
      plink(x, 'water');
      return;
    }
    const star = y < r.seaY0() ? r.starAt(x, y) : null;
    if (star) { say(starText(star), star.s.x, star.low + 12); return; }
    const kind = r.touch(x, y, 1);
    /* Staat er een licht in de verte, dan is een tik in de lucht het begin van een ritme. */
    if (kind === 'sky' && r.far) farTap(x); else plink(x, kind);
  });
  let last = null;
  scene.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.target.closest('button, a, nav, .sand-pad')) return;
    const [x, y] = local(e);
    if (y < r.seaY0() + 6) return;
    const t = r.time || 0;
    if (last && (Math.hypot(x - last[0], y - last[1]) < 34 || t - last[2] < 0.12)) return;
    last = [x, y, t];
    r.touch(x, y, 0.4);
  });
}
