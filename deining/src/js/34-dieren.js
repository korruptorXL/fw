/* ---------- 1.7.0: leven in en boven de zee ----------
   - Na het afronden komt er soms een dolfijn of walvis langs in het slotbeeld (na zorgvuldig afsluiten alleen de adem
     van een walvis in het maanlicht).
   - Op het beginscherm: een zeehond die naar je tik kijkt, een school vissen en overdag een zeilboot.
   - 's Avonds en 's nachts vormen al je sessies sterren; sessies over hetzelfde voorval zijn met een lijn verbonden.
   - Tijdens een verwerksessie steekt een bootje de zee over, stap voor stap naar je rustige plek of een vuurtoren.
   Vaste regel: of en wat er verschijnt, hangt nooit af van je spanningscijfer. Anders zou een lager cijfer een beloning
   worden, en dan klopt je meting niet meer.
   Alles alleen met 'Levende zee' aan en zonder 'minder beweging'. */

/* ---- Vormen: [soort, x, y, ...] met de kop naar rechts en y omlaag; lengte ongeveer 2 ---- */
const SHAPES = {
  dolfijn: [
    ['M', 1.02, 0.05], ['C', 0.93, 0.0, 0.84, -0.03, 0.76, -0.06], ['C', 0.7, -0.19, 0.48, -0.25, 0.2, -0.25],
    ['C', 0.12, -0.28, 0.02, -0.4, -0.13, -0.47], ['C', -0.1, -0.37, -0.12, -0.28, -0.16, -0.21],
    ['C', -0.42, -0.16, -0.64, -0.07, -0.82, -0.02], ['C', -0.92, -0.06, -1.02, -0.14, -1.14, -0.17], ['C', -1.1, -0.07, -1.05, 0.0, -0.99, 0.03],
    ['C', -1.05, 0.09, -1.09, 0.15, -1.1, 0.22], ['C', -0.98, 0.19, -0.88, 0.11, -0.8, 0.05],
    ['C', -0.55, 0.09, -0.25, 0.2, 0.08, 0.22], ['C', 0.42, 0.22, 0.66, 0.16, 0.8, 0.1], ['C', 0.9, 0.11, 0.98, 0.1, 1.02, 0.05]
  ],
  vin: [['M', 0.4, 0.17], ['C', 0.34, 0.3, 0.2, 0.43, 0.05, 0.47], ['C', 0.1, 0.36, 0.14, 0.27, 0.18, 0.18]],
  /* De staart van een bultrug, van achteren gezien: twee brede bladen met een kerf in het midden. */
  staart: [
    ['M', -0.17, 1.25], ['C', -0.13, 0.8, -0.09, 0.45, -0.07, 0.2], ['C', -0.2, 0.06, -0.56, 0.0, -1.0, -0.26],
    ['C', -0.86, -0.36, -0.52, -0.44, -0.26, -0.36], ['C', -0.14, -0.32, -0.05, -0.27, 0, -0.18],
    ['C', 0.05, -0.27, 0.14, -0.32, 0.26, -0.36], ['C', 0.52, -0.44, 0.86, -0.36, 1.0, -0.26],
    ['C', 0.56, 0.0, 0.2, 0.06, 0.07, 0.2], ['C', 0.09, 0.45, 0.13, 0.8, 0.17, 1.25]
  ],
  rug: [
    ['M', -1.5, 0], ['C', -1.1, -0.16, -0.75, -0.3, -0.42, -0.36], ['C', -0.38, -0.46, -0.28, -0.52, -0.2, -0.5], ['C', -0.2, -0.44, -0.14, -0.4, -0.06, -0.39],
    ['C', 0.4, -0.42, 0.95, -0.3, 1.4, 0]
  ]
};
function tracePath(g, pts, f) {
  g.beginPath();
  pts.forEach(([k, ...v]) => {
    const q = [];
    for (let i = 0; i < v.length; i += 2) q.push(...f(v[i], v[i + 1]));
    if (k === 'M') g.moveTo(...q); else g.bezierCurveTo(...q);
  });
  g.closePath();
}
function pathD(pts, f) {
  return pts.map(([k, ...v]) => { const q = []; for (let i = 0; i < v.length; i += 2) q.push(...f(v[i], v[i + 1]).map((n) => n.toFixed(1))); return k + q.join(' '); }).join('') + 'Z';
}
/* Klein silhouet in het zeegezichtje van het logboek: die dag kwam er een dier langs. */
const ANIMAL_WORD = { dolfijn: (EN ? 'dolphins' : 'dolfijnen'), walvis: 'een walvis', adem: 'de adem van een walvis' };
function animalMark(kind, x, y) {
  if (!ANIMAL_WORD[kind]) return '';
  const t = '<title>In het slotbeeld: ' + ANIMAL_WORD[kind] + '</title>';
  if (kind === 'adem') return '<g class="j-animal">' + t + '<path d="M' + x + ' ' + y + 'c-1-8-3-13-8-16M' + x + ' ' + y + 'c0-9 0-14 1-20M' + x + ' ' + y + 'c1-8 4-12 8-15" fill="none" stroke="rgba(238,243,238,.75)" stroke-width="1.6" stroke-linecap="round"/></g>';
  if (kind === 'walvis') return '<g class="j-animal">' + t + '<path d="' + pathD(SHAPES.staart, (a, b) => [x + a * 13, y - 12 + b * 11]) + '" fill="#0d2731"/></g>';
  const c = Math.cos(-0.5), s = Math.sin(-0.5), f = (a, b) => { const v = b + 0.2 * a * a; return [x + (a * c - v * s) * 13, y - 9 + (a * s + v * c) * 13]; };
  return '<g class="j-animal">' + t + '<path d="' + pathD(SHAPES.dolfijn, f) + pathD(SHAPES.vin, f) + '" fill="#0d2731"/></g>';
}

/* ---- Welk dier in het slotbeeld, en wanneer ----
   Gemiddeld één op de drie keer, de allereerste keer altijd, en uiterlijk na vier keer niets. Na een rustoefening
   meestal dolfijnen, na het verwerken meestal een walvis, maar nooit twee keer achter elkaar hetzelfde. */
const OutroAnimal = {
  chance: 1 / 3, maxMiss: 4,
  pick(kind, night, rnd = Math.random) {
    if (!livingOn()) return null;
    const s = Store.get('outroAnimal', null) || { last: null, miss: 0 };
    if (s.last && s.miss < this.maxMiss && rnd() >= this.chance) { Store.set('outroAnimal', { last: s.last, miss: s.miss + 1 }); return null; }
    const want = night ? 'adem' : kind === 'emdr' ? 'walvis' : 'dolfijn';
    const a = !night && want === s.last ? (want === 'walvis' ? 'dolfijn' : 'walvis') : want;
    Store.set('outroAnimal', { last: a, miss: 0 });
    return a;
  }
};

/* Opspattend water en een kring, op tijdstip age (s) na de klap. */
function paintSplash(g, x, y, s, age, seed, rgb) {
  if (age < 0 || age > 1.9) return;
  const rnd = seeded(1 + (Math.abs(Math.round(seed * 7919)) % 2147483000));
  g.save();
  for (let i = 0; i < 16; i++) {
    const vx = (rnd() - 0.5) * 1.9, vy = 1 + rnd() * 1.5, r = 0.018 + rnd() * 0.03;
    const px = x + vx * age * s, py = y - (vy * age - 2.1 * age * age) * s;
    const a = clamp(1 - age / 1.05, 0, 1);
    if (py > y || a <= 0) continue;
    g.fillStyle = 'rgba(' + rgb + ',' + (0.85 * a).toFixed(3) + ')';
    g.beginPath(); g.arc(px, py, Math.max(0.7, r * s), 0, Math.PI * 2); g.fill();
  }
  g.lineCap = 'round';
  for (let k = 0; k < 2; k++) {
    const u = (age - k * 0.22) / 1.6;
    if (u <= 0 || u >= 1) continue;
    const rx = s * (0.25 + 1.25 * (1 - Math.pow(1 - u, 2)));
    g.strokeStyle = 'rgba(' + rgb + ',' + (0.5 * Math.pow(1 - u, 1.6)).toFixed(3) + ')';
    g.lineWidth = Math.max(0.8, s * 0.03 * (1 - u * 0.5));
    g.beginPath(); g.ellipse(x, y, rx, rx * 0.17, 0, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}

/* ---- De dieren in het slotbeeld ---- */
class SeaVisitor {
  constructor(kind, o) {
    this.kind = kind; this.night = !!o.night; this.dir = (o.dir || (Math.random() < 0.5 ? -1 : 1));
    this.t0 = o.t0 ?? 2.9; this.extra = [];
    this.puff = makeHalo(this.night ? [226, 234, 255] : [255, 246, 236]);
    this.heard = new Set();
  }
  layout(W, H, hz) {
    this.W = W; this.H = H; this.y0 = H * hz;
    const m = Math.min(W, H);
    this.L = clamp(m * 0.105, 40, 104);
    this.F = clamp(m * 0.135, 52, 132);
    /* Dolfijnen: drie dieren, elk twee sprongen, terwijl de groep gestaag langs zwemt. */
    const v = Math.min(this.L * 2.1, W * 0.19), dur = 1.2;
    this.speed = v; this.dur = dur;
    this.pod = [{ at: 0, d: 0.17, k: 1 }, { at: 0.36, d: 0.3, k: 1.12 }, { at: 0.8, d: 0.1, k: 0.8 }];
    this.jumps = [];
    this.pod.forEach((p, i) => [0, 1.95 + i * 0.05].forEach((r, n) => this.jumps.push(this.jump(p, p.at + r, i * 10 + n))));
    /* De walvis komt naast de zon of maan boven, zodat het licht hem omlijnt. */
    this.wx = W * (0.5 - this.dir * (W < 600 ? 0.2 : 0.17));
    this.wy = this.y0 + (H - this.y0) * 0.2;
  }
  jump(p, at, seed) {
    const L = this.L * p.k, D = L * 0.5, h = L * (1.4 + 0.14 * Math.sin(seed)), q = Math.sqrt(1 - D / (h + D));
    return { at, L, D, h, seed, yw: this.y0 + (this.H - this.y0) * p.d, x: this.W / 2 + this.dir * (this.speed * (at - 1.95) - p.at * L * 0.9), u0: (1 - q) / 2, u1: (1 + q) / 2 };
  }
  /* Tot wanneer er iets te zien is (seconden vanaf het begin van het slotbeeld). */
  end() { return this.t0 + (this.kind === 'dolfijn' ? 4.6 : this.kind === 'walvis' ? 6 : 5.4); }
  /* Tik je op het water bij een dier, dan doet het het nog een keer. Eén keer. */
  near(x, y, t) {
    if (t < this.t0 || this.extra.length) return false;
    if (this.kind === 'dolfijn') return Math.abs(x - this.podX(t)) < this.L * 3.2 && y > this.y0 - this.L * 1.6;
    return Math.abs(x - this.wx) < this.F * 1.9 && y > this.y0 - this.F * 1.5;
  }
  podX(t) { return this.W / 2 + this.dir * this.speed * (t - this.t0 - 1.35); }
  encore(t, x) {
    if (this.kind === 'dolfijn') {
      const p = { at: 0, d: 0.34, k: 1.1 }, j = this.jump(p, t - this.t0 + 0.1, 77);
      j.x = clamp(x - this.dir * this.speed * this.dur * 0.5, this.W * 0.12, this.W * 0.88);
      this.extra.push(j);
      return this.dur + 1.2;
    }
    this.extra.push({ at: t - this.t0 + 0.15 });
    return 3;
  }
  draw(g, t, sound) {
    const tt = t - this.t0;
    if (tt < 0) return;
    if (this.kind === 'dolfijn') this.jumps.concat(this.extra).sort((a, b) => a.yw - b.yw).forEach((j) => this.drawJump(g, tt, j, sound));
    else this.drawWhale(g, tt, sound);
  }
  play(key, sound, what, x, k) {
    if (this.heard.has(key)) return;
    this.heard.add(key);
    if (sound) sound(what, clamp((x / this.W) * 2 - 1, -1, 1), k);
  }
  drawJump(g, tt, j, sound) {
    const u = (tt - j.at) / this.dur, rgb = this.night ? '214,226,250' : '255,240,222';
    if (u < 0) return;
    const X = (k) => j.x + this.dir * this.speed * this.dur * k;
    if (u > j.u0) this.play('a' + j.seed, sound, 'splash', X(j.u0), 0.45);
    if (u > j.u1) this.play('b' + j.seed, sound, 'splash', X(j.u1), 0.8);
    paintSplash(g, X(j.u0), j.yw, j.L * 0.62, (u - j.u0) * this.dur, j.seed + 1, rgb);
    paintSplash(g, X(j.u1), j.yw, j.L * 0.95, (u - j.u1) * this.dur, j.seed + 2, rgb);
    if (u >= 1) return;
    const x = X(u), y = j.yw + j.D - (j.h + j.D) * 4 * u * (1 - u);
    const vx = this.speed * this.dur, vy = -(j.h + j.D) * 4 * (1 - 2 * u);
    const ang = Math.atan2(vy, vx) * 0.92, bend = 0.05 + 0.2 * Math.sin(Math.PI * u), L = j.L;
    const ca = Math.cos(ang), sa = Math.sin(ang), dir = this.dir;
    const f = (a, b) => { const v = b + bend * a * a; return [x + dir * (a * ca - v * sa) * L, y + (a * sa + v * ca) * L]; };
    g.save();
    /* spiegeling, vaag en platgedrukt */
    g.save();
    g.beginPath(); g.rect(0, j.yw, this.W, this.H - j.yw); g.clip();
    g.globalAlpha = 0.16;
    g.fillStyle = '#0a222b';
    tracePath(g, SHAPES.dolfijn, (a, b) => { const p = f(a, b); return [p[0], j.yw + (j.yw - p[1]) * 0.45]; }); g.fill();
    g.restore();
    g.beginPath(); g.rect(0, 0, this.W, j.yw); g.clip();
    const top = f(0, -0.3), bot = f(0, 0.25), grd = g.createLinearGradient(top[0], top[1], bot[0], bot[1]);
    grd.addColorStop(0, this.night ? '#1b3240' : '#17343f'); grd.addColorStop(0.55, this.night ? '#142833' : '#1f4450'); grd.addColorStop(1, this.night ? '#2a4653' : '#6f8d8f');
    g.fillStyle = this.night ? '#11242e' : '#15303a';
    tracePath(g, SHAPES.vin, f); g.fill();
    g.fillStyle = grd;
    tracePath(g, SHAPES.dolfijn, f); g.fill();
    g.strokeStyle = 'rgba(' + rgb + ',0.38)'; g.lineWidth = Math.max(0.8, L * 0.018); g.lineJoin = 'round';
    g.stroke();
    const eye = f(0.66, 0.0);
    g.fillStyle = 'rgba(6,16,20,0.85)'; g.beginPath(); g.arc(eye[0], eye[1], Math.max(0.8, L * 0.022), 0, Math.PI * 2); g.fill();
    /* druppels die van de staart vallen */
    const tail = f(-1, 0.05);
    for (let i = 0; i < 5; i++) {
      const a = ((u * 3 + i * 0.21) % 1);
      if (u < j.u0 + 0.05) break;
      g.fillStyle = 'rgba(' + rgb + ',' + (0.6 * (1 - a)).toFixed(3) + ')';
      g.beginPath(); g.arc(tail[0] - dir * a * L * 0.12 * i * 0.4, tail[1] + a * a * L * 0.6, Math.max(0.7, L * 0.014), 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  /* De adem: een pluim die opstijgt, breder wordt en langzaam wegtrekt. */
  drawBlow(g, x, y, age, s, seed) {
    if (age < 0 || age > 3.2) return;
    const rnd = seeded(300 + seed), A = this.night ? 0.2 : 0.42;
    g.save();
    if (this.night) g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 110; i++) {
      /* smal bij het spuitgat, breed en rafelig bovenaan */
      const born = rnd() * 0.65, u = (age - born) / (1.3 + rnd() * 1.2), hi = 0.12 + 1.25 * Math.pow(rnd(), 0.8), sp = (rnd() + rnd() + rnd()) / 1.5 - 1, sz = 0.05 + rnd() * 0.1;
      if (u <= 0 || u >= 1) continue;
      const e = 1 - Math.pow(1 - u, 3), up = hi * e;
      const px = x + (sp * (0.05 + 0.34 * up) + 0.2 * u * u * hi * -this.dir) * s, py = y - (up * 1.3 - 0.16 * u * u) * s, d = (sz + 0.34 * up + 0.12 * u) * s;
      g.globalAlpha = A * Math.min(1, u * 8) * Math.pow(1 - u, 1.7);
      g.drawImage(this.puff, px - d / 2, py - d / 2, d, d);
    }
    g.restore();
  }
  drawBack(g, tt, a, b, x) {
    const u = (tt - a) / (b - a);
    if (u <= 0 || u >= 1) return;
    const e = Math.pow(Math.sin(Math.PI * u), 0.8), F = this.F, y = this.wy, dir = this.dir;
    g.save();
    g.beginPath(); g.rect(0, 0, this.W, y); g.clip();
    const grd = g.createLinearGradient(0, y - F * 0.5, 0, y);
    grd.addColorStop(0, this.night ? '#34506a' : '#294c57'); grd.addColorStop(1, this.night ? '#0c1d28' : '#102b35');
    g.fillStyle = grd;
    tracePath(g, SHAPES.rug, (p, q) => [x + dir * p * F * 0.78, y + (q * 0.95 + 0.52 * (1 - e)) * F]); g.fill();
    g.strokeStyle = this.night ? 'rgba(200,216,246,0.13)' : 'rgba(255,226,190,0.32)'; g.lineWidth = Math.max(0.8, F * (this.night ? 0.03 : 0.014)); g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(' + (this.night ? '206,220,246' : '244,240,228') + ',' + ((this.night ? 0.26 : 0.42) * e).toFixed(3) + ')'; g.lineWidth = 1.3;
    for (let k = 0; k < 2; k++) { g.beginPath(); g.ellipse(x, y + 1, F * (1.0 + 0.28 * k + 0.1 * Math.sin(tt * 2 + k)) * (0.6 + 0.4 * e), F * (0.07 + 0.045 * k), 0, 0.05, Math.PI - 0.05); g.stroke(); }
  }
  drawWhale(g, tt, sound) {
    const F = this.F, y = this.wy, dir = this.dir, x = this.wx + dir * F * 0.1 * tt;
    const blows = [0.5].concat(this.kind === 'adem' ? [2.9] : [], this.extra.map((e) => e.at));
    blows.forEach((b, i) => { if (tt > b) this.play('p' + i, sound, 'blow', x, i ? 0.7 : 1); });
    /* bij alleen de adem blijft de rug laag en donker */
    if (this.kind === 'adem') {
      this.drawBack(g, tt, 0.1, 2.5, x); this.drawBack(g, tt, 2.6, 5, x);
      this.extra.forEach((e) => this.drawBack(g, tt, e.at - 0.3, e.at + 2, x));
      blows.forEach((b, i) => this.drawBlow(g, x + dir * F * 0.62, y - F * 0.12, tt - b, F * 1.05, i));
      return;
    }
    this.drawBack(g, tt, 0, 2.7, x);
    this.extra.forEach((e) => { if (e.at > 5.2) this.drawBack(g, tt, e.at - 0.3, e.at + 2, x); });
    blows.forEach((b, i) => this.drawBlow(g, x + dir * F * 0.62, y - F * 0.2, tt - b, F * 1.15, i));
    /* dan de staart: omhoog, even stil, en rustig weg */
    const s0 = 2.45, up = ease3((tt - s0) / 1.5), down = ease3((tt - s0 - 1.85) / 1.6), k = up * (1 - down);
    if (tt < s0 || k <= 0.001) return;
    const fx = x - dir * F * 0.35, lift = 1.25 * k, open = 0.35 + 0.65 * up - 0.15 * down, tilt = dir * (0.1 - 0.16 * up + 0.1 * down);
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const f = (a, b) => { const px = a * F * 0.95, py = (b * open) * F * 0.95; return [fx + px * ct - py * st, y + F * 1.0 - lift * F * 1.5 + px * st + py * ct]; };
    if (tt > s0 + 0.12) this.play('up', sound, 'splash', fx, 0.4);
    if (down > 0.86) this.play('down', sound, 'splash', fx, 0.7);
    g.save();
    g.save(); g.beginPath(); g.rect(0, y, this.W, this.H - y); g.clip(); g.globalAlpha = 0.18 * k; g.fillStyle = '#08202a';
    tracePath(g, SHAPES.staart, (a, b) => { const p = f(a, b); return [p[0], y + (y - p[1]) * 0.4]; }); g.fill(); g.restore();
    g.beginPath(); g.rect(0, 0, this.W, y); g.clip();
    const grd = g.createLinearGradient(0, y - F * 1.3, 0, y);
    grd.addColorStop(0, '#234853'); grd.addColorStop(1, '#0e2731');
    g.fillStyle = grd;
    tracePath(g, SHAPES.staart, f); g.fill();
    g.strokeStyle = 'rgba(255,226,190,0.42)'; g.lineWidth = Math.max(0.9, F * 0.014); g.lineJoin = 'round'; g.stroke();
    /* water dat van de staart loopt */
    const rnd = seeded(515);
    for (let i = 0; i < 26; i++) {
      const a = (rnd() * 2 - 1) * 0.92, sp = 0.7 + rnd() * 0.9, ph = rnd(), c = ((tt - s0) * sp + ph) % 1;
      const p = f(a, -0.05 - 0.2 * Math.abs(a)), al = (1 - c) * k * (1 - 0.7 * ease3((tt - s0 - 0.6) / 1.8));
      if (al < 0.03) continue;
      const py = p[1] + c * c * F * 0.8;
      g.strokeStyle = 'rgba(255,240,222,' + (0.6 * al).toFixed(3) + ')'; g.lineWidth = Math.max(0.7, F * 0.011);
      g.beginPath(); g.moveTo(p[0], py); g.lineTo(p[0], py + F * (0.02 + 0.07 * c)); g.stroke();
    }
    g.restore();
    paintSplash(g, fx, y, F * 0.6, tt - s0 - 0.1, 41, '255,240,222');
    paintSplash(g, fx, y, F * 0.55, tt - s0 - 3.2, 42, '255,240,222');
  }
}

/* ---- Een zeilbootje, voor de overtocht en op het beginscherm ----
   dir: 1 vaart naar rechts; sail: 0 zeil gestreken tot 1 vol zeil; lit: 0..1 lampje in de mast (als het donker is). */
function paintBoat(g, x, y, s, o) {
  const dir = o.dir || 1, sail = clamp(o.sail ?? 1, 0, 1), t = o.t || 0;
  g.save();
  g.translate(x, y + Math.sin(t * 1.15) * 0.55 * s);
  g.rotate(Math.sin(t * 0.85) * 0.035 + dir * 0.05 * sail);
  g.scale(dir * s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = o.ink; g.strokeStyle = o.ink;
  g.beginPath(); g.moveTo(-7.4, -2.3); g.lineTo(8.2, -2.6); g.quadraticCurveTo(6.6, 0.5, 4.6, 0.8); g.lineTo(-5.4, 0.8); g.quadraticCurveTo(-7, 0.2, -7.4, -2.3); g.closePath(); g.fill();
  g.lineWidth = 0.75;
  g.beginPath(); g.moveTo(0.6, -2.4); g.lineTo(0.6, -16.4); g.stroke();
  g.beginPath(); g.moveTo(0.6, -3.7); g.lineTo(-6.2, -3.5); g.stroke();
  g.fillStyle = o.cloth;
  if (sail > 0.04) {
    const h = 3.9 + 11.6 * sail, w = 6.2 * (0.3 + 0.7 * sail), b = 1.4 * sail;
    g.beginPath(); g.moveTo(0.1, -4 - (h - 3.9)); g.quadraticCurveTo(-w * 0.35 - b, -4 - (h - 3.9) * 0.45, -w, -4); g.lineTo(0.1, -4.1); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(1.1, -3.6 - 10.4 * sail); g.quadraticCurveTo(4.2 * sail + 1 + b * 0.4, -3.6 - 5 * sail, 1.1 + 6 * sail, -3.5); g.lineTo(1.1, -3.7); g.closePath(); g.globalAlpha *= 0.82; g.fill();
    g.globalAlpha = 1;
  } else { g.beginPath(); g.ellipse(-2.8, -4.3, 3.3, 0.8, 0.02, 0, Math.PI * 2); g.fill(); }
  if (o.lit > 0.05) {
    const gl = g.createRadialGradient(0.6, -17, 0, 0.6, -17, 6);
    gl.addColorStop(0, 'rgba(255,220,160,' + (0.75 * o.lit).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = gl; g.fillRect(-6, -23, 13, 12);
    g.fillStyle = 'rgba(255,236,196,' + o.lit.toFixed(3) + ')'; g.beginPath(); g.arc(0.6, -17, 0.8, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

/* ---- De overtocht: het bootje in de band boven een verwerksessie ----
   Elke stap van de sessie is een stuk varen. Terug is terug, tijdens het verwerken ligt het stil met gestreken zeil, en
   bij het afronden komt het altijd aan, ook als het voorval nog niet klaar is. */
const VOYAGE_X = [0.08, 0.17, 0.27, 0.37, 0.63, 0.74, 0.86];
const VOYAGE_STILL = 3;
class Voyage {
  constructor(live, place) { this.live = live; this.place = place || { items: ['vuurtoren'] }; this.i = null; this.x = null; this.to = null; this.sail = 0; this.dir = 1; this.W = 390; }
  /* De laatste stap eindigt vlak voor de kust, hoe breed het scherm ook is. */
  spot(i) { return i === VOYAGE_X.length - 1 ? Math.max(VOYAGE_X[i], 0.945 - 40 / this.W) : VOYAGE_X[i]; }
  go(i) {
    if (i == null || i === this.i) return;
    this.i = clamp(i, 0, VOYAGE_X.length - 1);
    this.to = this.spot(this.i);
    if (this.x == null) this.x = Math.max(0.03, this.to - 0.05);
    if (!this.live) { this.x = this.to; this.sail = this.i === VOYAGE_STILL ? 0 : 1; }
  }
  step(dt) {
    if (this.to == null) return;
    this.to = this.spot(this.i);
    const d = this.to - this.x;
    if (Math.abs(d) > 0.0015) {
      this.dir = d > 0 ? 1 : -1;
      this.x += Math.sign(d) * Math.min(Math.abs(d), dt * clamp(Math.abs(d) * 0.55, 0.008, 0.06));
    } else this.dir = 1;
    const want = this.i === VOYAGE_STILL && Math.abs(d) < 0.02 ? 0 : Math.abs(d) > 0.004 ? 1 : 0.8;
    this.sail += (want - this.sail) * (1 - Math.exp(-dt / 1.1));
  }
  scale(H) { return clamp(H / 112, 0.9, 1.35); }
  paintGoal(g, W, y0, H, t, night) {
    if (this.to == null) return;
    this.W = W;
    if (!this.live) this.x = this.to = this.spot(this.i);
    paintPlace(g, W * 0.945, y0 + 0.5, this.scale(H) * 0.92, this.place, this.live ? t : 1.2, 0.35 + 0.65 * night, 'rgba(8,24,31,' + (0.82 + 0.1 * night).toFixed(2) + ')');
  }
  paintBoat(g, W, y0, H, t, night) {
    if (this.x == null) return;
    const s = this.scale(H), x = this.x * W, y = y0 + 5.5 * s;
    /* spiegeling en, als het vaart, een kort kielzog */
    g.save();
    g.globalAlpha = 0.28; g.fillStyle = 'rgba(6,20,27,0.9)';
    for (let k = 0; k < 4; k++) g.fillRect(x - (6 - k) * s + (this.live ? Math.sin(t * 1.3 + k) : 0) * 0.7, y + (1.6 + k * 2) * s, (12 - 2.4 * k) * s, 0.9 * s);
    const mv = Math.abs(this.to - this.x);
    if (mv > 0.004) {
      g.globalAlpha = clamp(mv * 12, 0.15, 0.6); g.strokeStyle = 'rgba(232,242,238,0.9)'; g.lineWidth = 1;
      [0, 1].forEach((k) => { g.beginPath(); g.moveTo(x - this.dir * (8 + 3 * k) * s, y + (0.6 + 1.8 * k) * s); g.lineTo(x - this.dir * (20 + 7 * k) * s, y + (1 + 2.6 * k) * s); g.stroke(); });
    }
    g.restore();
    paintBoat(g, x, y, s, { dir: this.dir, sail: this.sail, t: this.live ? t : 0, ink: 'rgba(8,24,31,0.94)', cloth: night > 0.5 ? 'rgba(206,218,236,0.86)' : 'rgba(248,232,206,0.92)', lit: night });
  }
}

/* ---- Zeebewoners op het beginscherm ---- */
function paintSeal(g, x, y, s, up, look, dark, t) {
  g.save();
  /* kringen om de nek */
  g.strokeStyle = 'rgba(' + (dark > 0.5 ? '170,206,214' : '226,240,236') + ',' + (0.42 * up).toFixed(3) + ')'; g.lineWidth = Math.max(0.7, 0.7 * s);
  for (let k = 0; k < 2; k++) { g.beginPath(); g.ellipse(x, y + 0.6 * s, (8.4 + 4.4 * k + 0.8 * Math.sin(t * 1.6 + k)) * s, (1.7 + 0.9 * k) * s, 0, 0, Math.PI * 2); g.stroke(); }
  g.beginPath(); g.rect(x - 30 * s, y - 40 * s, 60 * s, 40 * s); g.clip();
  const cy = y - 6.2 * s + (1 - up) * 15 * s + Math.sin(t * 1.3) * 0.35 * s, fx = look * 3.1 * s;
  const skin = g.createLinearGradient(0, cy - 8 * s, 0, y);
  skin.addColorStop(0, mix('#4d6970', '#22353f', dark)); skin.addColorStop(1, mix('#2a444c', '#0f1f28', dark));
  g.fillStyle = skin;
  g.beginPath(); g.moveTo(x - 6.6 * s, y + 9 * s);
  g.bezierCurveTo(x - 7.4 * s, cy - 1 * s, x - 6.4 * s, cy - 7.2 * s, x, cy - 7.4 * s);
  g.bezierCurveTo(x + 6.4 * s, cy - 7.2 * s, x + 7.4 * s, cy - 1 * s, x + 6.6 * s, y + 9 * s); g.closePath(); g.fill();
  /* snuit, neus, snorharen, ogen */
  g.fillStyle = mix('#90a7a6', '#3a4f58', dark);
  g.beginPath(); g.ellipse(x + fx, cy + 1.6 * s, 3.3 * s, 2.3 * s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0c181d';
  g.beginPath(); g.ellipse(x + fx, cy + 0.4 * s, 1.15 * s, 0.75 * s, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(232,240,238,' + (0.4 - 0.15 * dark).toFixed(2) + ')'; g.lineWidth = Math.max(0.4, 0.28 * s);
  [-1, 1].forEach((k) => [0, 1].forEach((i) => { g.beginPath(); g.moveTo(x + fx + k * 1.6 * s, cy + (1.6 + i * 0.7) * s); g.lineTo(x + fx + k * 5.2 * s, cy + (1.1 + i * 1.7) * s); g.stroke(); }));
  const blink = (t % 4.3) < 0.13 ? 0.12 : 1;
  [-1, 1].forEach((k) => {
    const ex = x + fx * 0.8 + k * 2.9 * s, ey = cy - 2.4 * s;
    g.fillStyle = '#091216'; g.beginPath(); g.ellipse(ex, ey, 1.15 * s, 1.25 * s * blink, 0, 0, Math.PI * 2); g.fill();
    if (blink === 1) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(ex + 0.35 * s, ey - 0.45 * s, 0.36 * s, 0, Math.PI * 2); g.fill(); }
  });
  g.restore();
}
/* In de lente en zomer komt er vaker iemand langs. */
function warmSeason(d = new Date()) { const m = d.getMonth(), n = m >= 2 && m <= 7; return (Sky.place || guessPlace())[0] < 0 ? !n : n; }

Object.assign(BlsRenderer.prototype, {
  isDark() { return !!(this.pal && this.pal.stars); },
  gapFor(first) { const g = first ? 7 + Math.random() * 9 : 40 + Math.random() * 45; return warmSeason() ? g * 0.6 : g; },
  /* Laat een bewoner komen: 'zeehond', 'vissen' of 'zeilboot'. */
  visit(kind, t = this.time || 0) {
    const y0 = this.seaY0(), yb = this.waterBottom();
    if (kind === 'zeilboot') { const dir = Math.random() < 0.5 ? 1 : -1; this.sailer = { t0: t, dir, s: clamp(this.W / 900, 0.8, 1.15) * (0.75 + Math.random() * 0.2) }; return; }
    const d = 0.3 + Math.random() * 0.35;
    const o = { kind, t0: t, d, x: this.W * (0.16 + Math.random() * 0.68), look: 0, want: 0, wantT: -9 };
    if (kind === 'zeehond') {
      o.dur = 13 + Math.random() * 5;
      /* niet onder een lichtje opduiken: van een paar plekken de vrijste */
      const room = (x) => Math.min(999, ...(this.lanterns || []).map((L) => Math.abs(L.fx * this.W - x)));
      for (let i = 0; i < 14; i++) { const x = this.W * (0.1 + Math.random() * 0.8); if (room(x) > room(o.x)) o.x = x; }
    }
    else {
      o.dir = Math.random() < 0.5 ? 1 : -1; o.dur = 17; o.x = this.W * (o.dir > 0 ? 0.12 + Math.random() * 0.25 : 0.63 + Math.random() * 0.25);
      o.fish = Array.from({ length: 18 }, () => ({ a: (Math.random() - 0.5) * 2, b: (Math.random() - 0.5) * 2, ph: Math.random() * 6.28, r: 1.4 + Math.random() * 1.6, sx: 0, sy: 0 }));
      o.glint = -9;
    }
    o.y = y0 + Math.max(10, (yb - y0) * (kind === 'vissen' ? 0.45 : d));
    o.s = clamp((0.8 + 0.75 * d) * clamp(this.W / 800, 0.85, 1.25), 0.8, 1.6);
    this.visitor = o; this.lastVisit = kind;
  },
  drawResidents(t) {
    if (!this.residents) return;
    const g = this.g, dark = this.pal && this.pal.night != null ? this.pal.night : 0;
    if (this.nextVisit == null) { this.nextVisit = t + this.gapFor(true); this.nextSail = t + 3 + Math.random() * 20; }
    /* de zeilboot: alleen overdag, ver weg en traag */
    if (this.sailer) {
      const b = this.sailer, x = (b.dir > 0 ? -30 : this.W + 30) + b.dir * (t - b.t0) * Math.max(5, this.W * 0.0085);
      if (x < -40 || x > this.W + 40) { this.sailer = null; this.nextSail = t + this.gapFor(false) * 2; } else {
        const y = this.seaY0() + 2.6 * b.s;
        paintBoat(g, x, y, b.s, { dir: b.dir, sail: 1, t, ink: 'rgba(12,32,41,0.8)', cloth: 'rgba(250,240,222,0.9)', lit: dark });
        b.x = x;
      }
    } else if (t > this.nextSail && this.pal && (this.pal.alt == null || this.pal.alt > 3)) this.visit('zeilboot', t);
    const v = this.visitor;
    if (!v) {
      if (t > this.nextVisit) this.visit(this.isDark() || this.lastVisit === 'vissen' ? 'zeehond' : this.lastVisit === 'zeehond' ? 'vissen' : Math.random() < 0.6 ? 'zeehond' : 'vissen', t);
      return;
    }
    const age = t - v.t0;
    if (age > v.dur) { this.visitor = null; this.nextVisit = t + this.gapFor(false); return; }
    if (v.kind === 'zeehond') {
      const up = ease3(age / 1.5) * (1 - ease3((age - v.dur + 1.5) / 1.5));
      const idle = Math.sin(age * 0.55) * 0.75;
      v.look += ((t - v.wantT < 3.2 ? v.want : idle) - v.look) * 0.06;
      paintSeal(g, v.x, v.y, v.s, up, v.look, dark, t);
      return;
    }
    /* vissen: donkere streepjes onder water; ze blinken om de beurt, en allemaal als je over het water strijkt */
    const fade = Math.min(1, age / 2, (v.dur - age) / 2), rush = Math.max(0, 1 - (t - v.glint) / 1.8);
    v.x += v.dir * (9 + 34 * rush) / 60;
    const R = 30 * v.s;
    g.save(); g.lineCap = 'round';
    v.fish.forEach((f) => {
      const wob = Math.sin(t * 1.7 + f.ph) * 3, spread = 1 + 0.7 * rush;
      const x = v.x + f.a * R * spread + wob, y = v.y + f.b * R * 0.3 * spread + Math.sin(t * 1.1 + f.ph * 2) * 1.4;
      const fl = Math.pow(Math.max(0, Math.sin(t * 1.3 + f.ph)), 10), gl = Math.max(fl * 0.75, rush * (0.5 + 0.5 * Math.sin(t * 14 + f.ph)));
      g.lineWidth = f.r * v.s * 0.8;
      g.strokeStyle = 'rgba(5,24,32,' + (0.42 * fade).toFixed(3) + ')';
      g.beginPath(); g.moveTo(x - 3.4 * v.s, y); g.lineTo(x + 3.4 * v.s, y + wob * 0.12); g.stroke();
      if (gl > 0.03) {
        g.strokeStyle = 'rgba(236,250,246,' + (0.9 * gl * fade).toFixed(3) + ')'; g.lineWidth = f.r * v.s * 0.6;
        g.beginPath(); g.moveTo(x - 2.4 * v.s, y - 0.5); g.lineTo(x + 2.4 * v.s, y - 0.5 + wob * 0.1); g.stroke();
      }
    });
    g.restore();
  },
  /* Een tik of streek over het water: de zeehond kijkt ernaar, de vissen schieten blinkend weg. */
  residentTouch(x, y) {
    const v = this.visitor, t = this.time || 0;
    if (!v) return;
    if (v.kind === 'zeehond') { v.want = clamp((x - v.x) / 90, -1, 1); v.wantT = t; } else if (Math.hypot(x - v.x, (y - v.y) * 2) < 95 * v.s) v.glint = t;
  },

  /* ---- Het sterrenbeeld van je sessies ----
     Elke sessie is een ster op een vaste plek (uit het id). Sessies over hetzelfde voorval staan bij elkaar en zijn
     met een lijn verbonden; vanaf drie wordt het een gesloten figuur. Er staat nergens een teller. */
  setStars(groups, avoid) { this.starGroups = groups || []; this.starAvoid = avoid || []; this.starKey = ''; },
  layoutStars() {
    const W = this.W, Y = this.seaY0(), key = W + 'x' + Math.round(Y) + ':' + this.starAvoid.map((r) => r.map(Math.round).join()).join(';');
    if (this.starKey === key) return;
    this.starKey = key;
    const top = 10, bot = Y * 0.86, R = clamp(Math.min(W * 0.05, Y * 0.17), 20, 52);
    const mx = W * 0.6, my = Y * 0.4;
    const bad = (x, y, m) => Math.hypot(x - mx, y - my) < 34 + m || this.starAvoid.some((r) => x > r[0] - m && x < r[2] + m && y > r[1] - m && y < r[3] + m);
    const taken = []; // sterrenbeelden liggen naast elkaar, zolang er plek is
    this.starList = this.starGroups.map((gr) => {
      const n = gr.items.length, m = n > 1 ? R * 0.9 : 6, rnd = seeded(1 + (idHash('ster' + gr.root) % 2147483000));
      let cx = 0, cy = 0;
      for (let i = 0; i < 40; i++) {
        cx = m + 6 + rnd() * (W - 2 * m - 12); cy = top + m * 0.7 + rnd() * Math.max(8, bot - top - m * 1.3);
        if (!bad(cx, cy, m * (i < 24 ? 1 : 0.4)) && (i >= 30 || !taken.some((q) => Math.hypot(cx - q[0], cy - q[1]) < m + q[2] + (i < 24 ? 18 : 4)))) break;
      }
      taken.push([cx, cy, m]);
      const a0 = rnd() * 6.283;
      const st = gr.items.map((e, i) => {
        const r2 = seeded(1 + (idHash(e.id) % 2147483000)), ang = a0 + (i / Math.max(2, n)) * 6.283 + (r2() - 0.5) * 0.7, rr = n > 1 ? R * (0.62 + 0.38 * r2()) * (n > 7 ? 1.25 : 1) : 0;
        return { e, x: cx + Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr * 0.72, big: e.kind === 'emdr', ph: r2() * 6.28, rate: 0.5 + r2() * 0.8 };
      });
      return { root: gr.root, st };
    });
  },
  starLight() { const a = this.pal && this.pal.alt; return a == null ? 0 : clamp((1 - a) / 8, 0, 1); },
  drawStars(t) {
    const a = this.starLight();
    if (!this.starGroups || !this.starGroups.length || a < 0.02) return;
    this.layoutStars();
    const g = this.g;
    g.save();
    this.starList.forEach((gr) => {
      const hot = this.starHot && this.starHot.root === gr.root ? clamp(1 - (t - this.starHot.t - 2.6) / 1.2, 0, 1) : 0;
      if (gr.st.length > 1) {
        g.strokeStyle = 'rgba(206,222,255,' + ((0.2 + 0.4 * hot) * a).toFixed(3) + ')'; g.lineWidth = 0.8;
        g.beginPath(); gr.st.forEach((s, i) => (i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y)));
        if (gr.st.length > 2) g.closePath();
        g.stroke();
      }
      gr.st.forEach((s) => {
        const tw = 0.72 + 0.28 * Math.sin(t * s.rate + s.ph), r = s.big ? 1.75 : 1.05, c = s.big ? '255,238,206' : '206,240,228';
        const R = (s.big ? 8 : 4.5) * (1 + 0.6 * hot), gl = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, R);
        gl.addColorStop(0, 'rgba(' + c + ',' + ((s.big ? 0.5 : 0.36) * tw * a).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(' + c + ',0)');
        g.fillStyle = gl; g.fillRect(s.x - R, s.y - R, R * 2, R * 2);
        g.fillStyle = 'rgba(' + c + ',' + (a * (0.75 + 0.25 * tw)).toFixed(3) + ')';
        g.beginPath(); g.arc(s.x, s.y, r * (1 + 0.25 * hot), 0, Math.PI * 2); g.fill();
      });
    });
    g.restore();
  },
  starAt(x, y) {
    if (this.starLight() < 0.25 || !this.starList) return null;
    let best = null, bd = 17;
    this.starList.forEach((gr) => gr.st.forEach((s) => { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = { s, root: gr.root, n: gr.st.length }; } }));
    if (best) { this.starHot = { root: best.root, t: this.time || 0 }; best.low = Math.max(...this.starList.find((gr) => gr.root === best.root).st.map((s) => s.y)); }
    return best;
  }
});

/* De sessies als sterren: verwerksessies per voorval, en elke rustoefening als klein los sterretje. */
function starsFromJournal() {
  const all = Journal.all().slice(0, 400);
  const em = all.filter((e) => e && e.kind === 'emdr' && e.sudStart != null && e.status !== 'gestopt');
  const groups = eventGroups(em).map((g) => ({ root: g.items[0].root || g.items[0].id, items: g.items }));
  /* Oudste eerst: een nieuwe sessie zoekt dan een vrije plek, en de sterren die er al stonden blijven staan. */
  return groups.concat(all.filter((e) => e && e.kind === 'rust').slice(0, 150).map((e) => ({ root: e.id, items: [e] })))
    .sort((a, b) => (a.items[0].startedAt || 0) - (b.items[0].startedAt || 0));
}
function starText(hit) {
  const e = hit.s.e, d = longDate(e.endedAt || e.startedAt);
  if (e.kind === 'rust') return exName(e) + ', ' + d + '.';
  return (e.label ? '‘' + e.label + '’' : 'Een voorval') + ', ' + d + '.' + (hit.n > 1 ? (EN ? ' One of your ' + hit.n + ' sessions about this.' : ' Eén van je ' + hit.n + ' sessies hierover.') : '');
}
