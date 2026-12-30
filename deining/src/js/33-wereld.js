/* ---------- 1.6.0: een wereld die meeleeft ----------
   - De lucht volgt de echte zon en maan, met vloeiende overgangen (schemering, gouden uur, blauw uur).
     Geen locatie nodig: de tijdzone van het apparaat geeft een benadering van waar je bent.
   - Je eigen rustige plek als silhouet aan de horizon (eiland, vuurtoren, huisje, bootje, duin).
   - De bergplaats: een fles, kistje of kluis dat in zee zinkt, en dat je later weer kunt bovenhalen.
   - Voelen met een gamecontroller: de motoren trillen afwisselend links en rechts. */

/* ---- Zon en maan ---- */
const TZ_PLACES = {
  'Europe/Amsterdam': [52.37, 4.9], 'Europe/Brussels': [50.85, 4.35], 'Europe/Luxembourg': [49.61, 6.13],
  'Europe/London': [51.5, -0.12], 'Europe/Dublin': [53.35, -6.26], 'Europe/Paris': [48.86, 2.35], 'Europe/Berlin': [52.52, 13.4],
  'Europe/Madrid': [40.42, -3.7], 'Europe/Lisbon': [38.72, -9.14], 'Europe/Rome': [41.9, 12.5], 'Europe/Copenhagen': [55.68, 12.57],
  'Europe/Oslo': [59.91, 10.75], 'Europe/Stockholm': [59.33, 18.07], 'Europe/Zurich': [47.37, 8.54], 'Europe/Vienna': [48.21, 16.37],
  'America/Curacao': [12.11, -68.93], 'America/Aruba': [12.52, -70.03], 'America/Kralendijk': [12.15, -68.27],
  'America/Paramaribo': [5.85, -55.2], 'America/New_York': [40.71, -74.0], 'America/Los_Angeles': [34.05, -118.24],
  'Atlantic/Canary': [28.1, -15.4], 'Asia/Jakarta': [-6.2, 106.85], 'Australia/Sydney': [-33.87, 151.2]
};
function guessPlace() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (TZ_PLACES[tz]) return TZ_PLACES[tz];
  } catch (e) { /* niets */ }
  /* Anders: lengtegraad uit de wintertijd-afwijking, breedte zoals in de Benelux. */
  const off = new Date(new Date().getFullYear(), 0, 1).getTimezoneOffset();
  return [50, clamp((-off / 60) * 15, -180, 180)];
}
const D2R = Math.PI / 180;
/* Hoogte van de zon in graden (benadering, enkele tienden van een graad nauwkeurig). */
function sunAltitude(date, lat, lon) {
  const d = date.getTime() / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * d) * D2R;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R;
  const e = (23.439 - 0.00000036 * d) * D2R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
  const H = (gmst * 15 + lon) * D2R - ra;
  const la = lat * D2R;
  return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)) / D2R;
}
/* Fase van de maan: 0 nieuw, 0,5 vol. illum = verlicht deel. */
function moonPhase(date) {
  const syn = 29.530588853;
  const age = (((date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % syn + syn) % syn;
  const phase = age / syn;
  return { phase, illum: (1 - Math.cos(2 * Math.PI * phase)) / 2, waxing: phase < 0.5 };
}

/* Kleuren mengen: hex of rgb(a)-tekst, en de getallenlijstjes van de paletten. */
function numsOf(c) {
  if (Array.isArray(c)) return c.slice();
  if (typeof c === 'string' && c[0] === '#') return hexRgb(c);
  return String(c).match(/[\d.]+/g).map(Number);
}
function lerpNums(a, b, t) { return a.map((v, i) => v + ((b[i] ?? v) - v) * t); }
function toHex(n) { return '#' + n.slice(0, 3).map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''); }
function mixPal(A, B, t) {
  if (t <= 0) return Object.assign({}, A);
  if (t >= 1) return Object.assign({}, B);
  const hx = (a, b) => toHex(lerpNums(numsOf(a), numsOf(b), t));
  const ln = lerpNums(numsOf(A.line), numsOf(B.line), t);
  const wv = lerpNums(numsOf(A.wave), numsOf(B.wave), t).map(Math.round);
  return {
    sky: A.sky.map((c, i) => hx(c, B.sky[i])),
    sea: A.sea.map((c, i) => hx(c, B.sea[i])),
    glow: lerpNums(A.glow, B.glow, t).map((v, i) => (i < 3 ? Math.round(v) : +v.toFixed(3))),
    line: 'rgba(' + ln.slice(0, 3).map(Math.round).join(',') + ',' + (+ln[3]).toFixed(3) + ')',
    wave: wv.join(','),
    orb: hx(A.orb, B.orb),
    stars: t < 0.5 ? !!A.stars : !!B.stars
  };
}
/* De lucht van dit moment. Om de minuut opnieuw berekend; test kan een tijd meegeven. */
const Sky = {
  override: null,
  place: null,
  at(date) {
    const d = date || (this.override ? new Date(this.override) : new Date());
    const [lat, lon] = this.place || (this.place = guessPlace());
    const alt = sunAltitude(d, lat, lon);
    const rising = sunAltitude(new Date(d.getTime() + 600000), lat, lon) > alt;
    const low = rising ? PALETTES.morning : PALETTES.evening;
    let pal, night = 0;
    if (alt <= -10) { pal = PALETTES.night; night = 1; }
    else if (alt < -2) { const t = (alt + 10) / 8; pal = mixPal(PALETTES.night, low, t * t * (3 - 2 * t)); night = 1 - t; }
    else if (alt < 8) pal = mixPal(low, low, 0);
    else if (alt < 24) { const t = (alt - 8) / 16; pal = mixPal(low, PALETTES.day, t * t * (3 - 2 * t)); }
    else pal = Object.assign({}, PALETTES.day);
    pal.alt = alt; pal.night = night; pal.rising = rising;
    /* De maan: alleen als het donker genoeg is. */
    if (alt < -4) pal.moon = Object.assign(moonPhase(d), { a: clamp((-4 - alt) / 6, 0, 1) });
    return pal;
  },
  /* Een woord voor het licht, voor tests en de hulptekst. */
  word(pal) {
    const a = pal.alt;
    return a <= -10 ? 'nacht' : a < -2 ? 'schemering' : a < 8 ? (pal.rising ? 'ochtendgloren' : 'gouden uur') : a < 24 ? 'lage zon' : 'dag';
  }
};

/* Maan met de echte fase. Op het noordelijk halfrond is een wassende maan rechts verlicht. */
function paintMoon(g, x, y, r, m, t) {
  if (!m || m.a <= 0.01) return;
  g.save();
  const halo = g.createRadialGradient(x, y, r * 0.6, x, y, r * 5);
  halo.addColorStop(0, 'rgba(235,238,255,' + (0.16 * m.a * Math.max(0.25, m.illum)).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(235,238,255,0)');
  g.fillStyle = halo; g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  g.globalAlpha = m.a;
  g.fillStyle = 'rgba(180,192,214,0.10)';
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.translate(x, y);
  if (!m.waxing) g.scale(-1, 1);
  const k = Math.cos(2 * Math.PI * m.phase);
  g.fillStyle = '#eef0f6';
  g.beginPath();
  g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
  g.ellipse(0, 0, Math.max(0.01, r * Math.abs(k)), r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
  g.fill();
  g.restore();
}

/* ---- Je rustige plek als silhouet ---- */
const PLACE_ITEMS = [
  { id: 'eiland', label: 'Eilandje met een boom' },
  { id: 'vuurtoren', label: 'Vuurtoren' },
  { id: 'huisje', label: 'Strandhuisje' },
  { id: 'boot', label: 'Bootje voor anker' },
  { id: 'duin', label: 'Duin met helmgras' }
];
const PLACE_LIGHTS = [
  { id: 'ochtend', label: 'Ochtend', pal: 'morning' },
  { id: 'middag', label: 'Middag', pal: 'day' },
  { id: 'avond', label: 'Avond', pal: 'evening' }
];
function placeScene() {
  const cp = Store.get('calmPlace', null);
  const sc = cp && cp.scene;
  return sc && Array.isArray(sc.items) && sc.items.length ? sc : null;
}
function placePalette(sc) {
  const l = PLACE_LIGHTS.find((x) => sc && x.id === sc.light);
  return l ? l.pal : 'evening';
}
/* Tekent de plek met de voet op de horizon, rechts van het midden. s = schaal (1 = ver weg),
   dark = 0..1 hoe donker het is (lichtjes gaan dan aan). */
function paintPlace(g, x, y, s, sc, t, dark, ink, season) {
  if (!sc) return;
  const items = sc.items;
  const has = (id) => items.includes(id);
  const col = ink || 'rgba(10,26,34,0.78)';
  g.save();
  g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
  const land = has('eiland') || has('duin') || has('vuurtoren') || has('huisje');
  const roofs = []; // voor het seizoen: waar sneeuw kan liggen
  let crown = null;
  const w = (has('duin') ? 46 : 30) + (has('huisje') ? 10 : 0) + (has('vuurtoren') ? 6 : 0);
  const bx = has('boot') && land ? x - 10 * s : x;
  if (land) {
    const hw = (w / 2) * s, hh = (has('duin') ? 9 : 6) * s;
    g.beginPath();
    g.moveTo(bx - hw, y + 0.5);
    g.bezierCurveTo(bx - hw * 0.55, y - hh * 1.1, bx + hw * 0.35, y - hh * 1.2, bx + hw, y + 0.5);
    g.closePath(); g.fill();
    if (has('duin')) {
      g.lineWidth = Math.max(0.6, 0.7 * s);
      for (let i = 0; i < 9; i++) {
        const u = -0.7 + (1.4 * i) / 8, gx = bx + u * hw, gy = y - hh * (1 - u * u) * 0.95;
        const sw = Math.sin(t * 0.8 + i) * 1.2 * s;
        g.beginPath(); g.moveTo(gx, gy + 1); g.lineTo(gx + sw + (i % 2 ? 1.5 : -1.5) * s, gy - 5 * s); g.stroke();
      }
    }
  }
  let cx = bx - (w / 2) * s * 0.45;
  const top = (u) => y - (has('duin') ? 9 : 6) * s * (1 - u * u) * 0.95;
  if (has('eiland')) {
    const tx = bx - (w / 2) * s * 0.35, ty = top(-0.35) + 1;
    const sway = Math.sin(t * 0.6) * 0.6 * s;
    g.lineWidth = Math.max(0.8, 1.3 * s);
    g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + 1 * s, ty - 6 * s, tx + sway, ty - 11 * s); g.stroke();
    [[-6, 0.5], [-2, -2], [3, -1.5], [6, 1], [0, -3.2]].forEach(([dx, dy]) => {
      g.beginPath(); g.ellipse(tx + sway + dx * s * 0.8, ty - 12 * s + dy * s, 3.6 * s, 2.6 * s, 0, 0, Math.PI * 2); g.fill();
    });
    crown = { x: tx + sway, y: ty - 12 * s };
    cx = tx + 8 * s;
  }
  if (has('huisje')) {
    const hx = bx + (has('vuurtoren') ? -2 : 4) * s, hy = top(0.1) + 0.5;
    g.beginPath();
    g.moveTo(hx - 5 * s, hy); g.lineTo(hx - 5 * s, hy - 5.5 * s); g.lineTo(hx, hy - 9 * s); g.lineTo(hx + 5 * s, hy - 5.5 * s); g.lineTo(hx + 5 * s, hy);
    g.closePath(); g.fill();
    roofs.push([[hx - 5 * s, hy - 5.7 * s], [hx, hy - 9.2 * s], [hx + 5 * s, hy - 5.7 * s]]);
    if (dark > 0.05) {
      const fl = 0.85 + 0.15 * Math.sin(t * 2.3);
      g.fillStyle = 'rgba(255,206,140,' + (0.9 * dark * fl).toFixed(3) + ')';
      g.fillRect(hx - 1.6 * s, hy - 4.4 * s, 2.4 * s, 2.2 * s);
      g.fillStyle = col;
    }
  }
  if (has('vuurtoren')) {
    const lx = bx + (w / 2) * s * 0.5, ly = top(0.5) + 1;
    g.beginPath();
    g.moveTo(lx - 2.6 * s, ly); g.lineTo(lx - 1.6 * s, ly - 17 * s); g.lineTo(lx + 1.6 * s, ly - 17 * s); g.lineTo(lx + 2.6 * s, ly);
    g.closePath(); g.fill();
    g.fillRect(lx - 2.3 * s, ly - 20 * s, 4.6 * s, 3 * s);
    g.beginPath(); g.moveTo(lx - 2.6 * s, ly - 20 * s); g.lineTo(lx, ly - 22.5 * s); g.lineTo(lx + 2.6 * s, ly - 20 * s); g.fill();
    roofs.push([[lx - 2.4 * s, ly - 20.3 * s], [lx, ly - 22.7 * s], [lx + 2.4 * s, ly - 20.3 * s]]);
    /* Het licht draait: een zachte bundel die heen en weer zwaait, sterker als het donker is. */
    const lamp = 0.25 + 0.75 * dark;
    const ph = Math.sin(t * 0.9);
    const beam = g.createRadialGradient(lx, ly - 18.5 * s, 0, lx, ly - 18.5 * s, 46 * s);
    beam.addColorStop(0, 'rgba(255,232,170,' + (0.5 * lamp).toFixed(3) + ')');
    beam.addColorStop(1, 'rgba(255,232,170,0)');
    g.fillStyle = beam;
    g.beginPath(); g.moveTo(lx, ly - 18.5 * s);
    const dir = ph > 0 ? 1 : -1, open = 0.08 + 0.1 * Math.abs(ph);
    g.arc(lx, ly - 18.5 * s, 46 * s, (dir > 0 ? 0 : Math.PI) - open, (dir > 0 ? 0 : Math.PI) + open);
    g.closePath(); g.globalAlpha = Math.abs(ph); g.fill(); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,236,190,' + (0.55 + 0.45 * lamp).toFixed(3) + ')';
    g.beginPath(); g.arc(lx, ly - 18.5 * s, 1.3 * s, 0, Math.PI * 2); g.fill();
    g.fillStyle = col;
  }
  if (has('boot')) {
    const ox = land ? bx + (w / 2) * s + 14 * s : x, oy = y + 2.2 * s + Math.sin(t * 1.1) * 0.7 * s;
    const tilt = Math.sin(t * 0.9) * 0.05;
    g.save(); g.translate(ox, oy); g.rotate(tilt);
    g.beginPath(); g.moveTo(-7 * s, -2 * s); g.lineTo(7 * s, -2 * s); g.lineTo(5 * s, 0.6 * s); g.lineTo(-5 * s, 0.6 * s); g.closePath(); g.fill();
    g.lineWidth = Math.max(0.6, 0.8 * s);
    g.beginPath(); g.moveTo(0, -2 * s); g.lineTo(0, -14 * s); g.stroke();
    g.beginPath(); g.moveTo(0.6 * s, -13 * s); g.lineTo(6.5 * s, -3.4 * s); g.lineTo(0.6 * s, -3.4 * s); g.closePath();
    g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
    if (dark > 0.05) { g.fillStyle = 'rgba(255,214,150,' + (0.85 * dark).toFixed(3) + ')'; g.beginPath(); g.arc(0, -14.5 * s, 0.9 * s, 0, Math.PI * 2); g.fill(); }
    g.restore();
    roofs.push([[ox - 6.4 * s, oy - 2.3 * s], [ox - 1.4 * s, oy - 2.3 * s]]);
  }
  paintSeason(g, { top, hw: land ? (w / 2) * s : 0, bx, crown, roofs }, s, season, t, dark);
  g.restore();
}

/* ---- De bergplaats ---- */
const VAULT_KINDS = [
  { id: 'fles', label: 'Een fles met een kurk' },
  { id: 'kist', label: 'Een houten kistje' },
  { id: 'kluis', label: 'Een kluis' }
];
const Vault = {
  all() { const v = Store.get('vaults', []); return Array.isArray(v) ? v : []; },
  /* 1.8.0: sud (cijfer bij het neerleggen), askAt (wanneer het beginscherm ernaar vraagt), asks (hoe vaak al) en src. */
  add(o) { const v = this.all(); v.push(Object.assign({ id: uid(), at: Date.now() }, o)); Store.set('vaults', v); },
  take(id) { const v = this.all(), it = v.find((x) => x.id === id); Store.set('vaults', v.filter((x) => x.id !== id)); return it; }
};
/* Een vat tekenen, met deksel dat dichtgaat (lid 0 open, 1 dicht). */
function paintVessel(g, kind, x, y, s, lid) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.lineWidth = 1.6; g.lineJoin = 'round'; g.lineCap = 'round';
  if (kind === 'fles') {
    g.fillStyle = 'rgba(160,214,196,0.35)'; g.strokeStyle = 'rgba(214,240,230,0.9)';
    g.beginPath();
    g.moveTo(-9, 16); g.lineTo(-9, -2); g.quadraticCurveTo(-9, -9, -4, -11); g.lineTo(-4, -18); g.lineTo(4, -18); g.lineTo(4, -11);
    g.quadraticCurveTo(9, -9, 9, -2); g.lineTo(9, 16); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,240,214,0.85)'; g.fillRect(-5, 0, 10, 8);
    const cy = -18 - 10 * (1 - lid);
    g.fillStyle = '#b48a5e'; g.fillRect(-3.6, cy - 5, 7.2, 6);
  } else if (kind === 'kist') {
    g.fillStyle = '#8a6a4a'; g.strokeStyle = '#d8b88e';
    g.beginPath(); g.rect(-14, -4, 28, 18); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-14, 4); g.lineTo(14, 4); g.stroke();
    g.save(); g.translate(-14, -4); g.rotate(-1.9 * (1 - lid));
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -6); g.quadraticCurveTo(14, -12, 28, -6); g.lineTo(28, 0); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.fillStyle = '#e8cf9a'; g.fillRect(-2, -2, 4, 5);
  } else {
    g.fillStyle = '#56656c'; g.strokeStyle = '#c3d0d4';
    g.beginPath(); g.rect(-14, -14, 28, 28); g.fill(); g.stroke();
    g.save(); g.translate(-14, 0); g.scale(Math.max(0.05, lid), 1);
    g.fillStyle = '#6c7c83'; g.beginPath(); g.rect(1, -12, 26, 24); g.fill(); g.stroke();
    g.restore();
    if (lid > 0.9) {
      g.strokeStyle = '#e4ecee';
      g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.stroke();
      const a = (lid - 0.9) * 10 * Math.PI;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 5, Math.sin(a) * 5); g.stroke();
    }
  }
  g.restore();
}
/* Het zinken: deksel dicht, even dobberen, dan langzaam naar beneden met belletjes. Duurt ongeveer 4 s. */
function playVessel(canvas, kind, onDone) {
  const g = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.clientWidth || 300, H = canvas.clientHeight || 150;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const wl = H * 0.34, still = reducedMotion();
  const bubbles = [];
  const T = still ? 0.6 : 4.2;
  const t0 = performance.now();
  let raf = 0, clicked = false, gone = false;
  function frame(now) {
    const t = (now - t0) / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const sky = g.createLinearGradient(0, 0, 0, wl);
    sky.addColorStop(0, '#0d2c39'); sky.addColorStop(1, '#2f5a63');
    g.fillStyle = sky; g.fillRect(0, 0, W, wl);
    const lid = still ? 1 : clamp(t / 0.7, 0, 1);
    if (lid >= 1 && !clicked) { clicked = true; try { Sound.ui('pick', 3); } catch (e) { /* niets */ } }
    const sink = still ? 1 : clamp((t - 1.3) / 2.6, 0, 1);
    const e = sink * sink * (3 - 2 * sink);
    const bob = still ? 0 : Math.sin(t * 3) * 2 * (1 - sink);
    const y = wl - 6 + bob + e * (H - wl + 40);
    const sc = 1 - 0.35 * e;
    g.globalAlpha = 1 - 0.75 * e;
    paintVessel(g, kind, W / 2, y, sc * Math.min(1.6, H / 90), lid);
    g.globalAlpha = 1;
    /* Water over het vat heen, steeds dieper en donkerder. */
    const sea = g.createLinearGradient(0, wl, 0, H);
    sea.addColorStop(0, 'rgba(24,71,83,0.72)'); sea.addColorStop(1, 'rgba(5,24,31,0.96)');
    g.fillStyle = sea;
    g.beginPath(); g.moveTo(0, wl);
    for (let xx = 0; xx <= W; xx += 8) g.lineTo(xx, wl + Math.sin(xx / 22 + t * 2) * 1.6 * (still ? 0 : 1));
    g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    if (!still && sink > 0 && sink < 1 && Math.random() < 0.35) bubbles.push({ x: W / 2 + (Math.random() - 0.5) * 16, y, r: 1 + Math.random() * 2.2, v: 18 + Math.random() * 20, b: t });
    g.strokeStyle = 'rgba(214,240,232,0.7)'; g.lineWidth = 1;
    for (const b of bubbles) {
      const by = b.y - (t - b.b) * b.v;
      if (by < wl) continue;
      g.beginPath(); g.arc(b.x + Math.sin((t - b.b) * 5) * 2, by, b.r, 0, Math.PI * 2); g.stroke();
    }
    if (t < T + 0.4) raf = requestAnimationFrame(frame);
    else if (!gone) { gone = true; onDone(); }
  }
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}

/* ---- Voelen met een gamecontroller ----
   Een controller heeft een zware (laagfrequente) en een lichte motor. Bij de meeste controllers zit de zware
   in de linkerhandgreep. Links = zware motor, rechts = lichte motor; met 'Wissel' draai je dat om. */
const Pad = {
  pad() {
    try {
      const list = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of list) if (p && p.connected && p.vibrationActuator) return p;
    } catch (e) { /* niets */ }
    return null;
  },
  supported() { return typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'; },
  name() { const p = this.pad(); return p ? p.id.replace(/\(.*?\)/g, '').trim() || 'controller' : ''; },
  on() { return !!Settings.g().pad; },
  tap(side, ms) {
    const p = this.pad();
    if (!p) return false;
    const g = Settings.g(), k = clamp(+g.padStrength || 0.6, 0.1, 1);
    const left = (side < 0) !== !!g.padSwap;
    try {
      p.vibrationActuator.playEffect('dual-rumble', { startDelay: 0, duration: ms || 70, strongMagnitude: left ? k : 0, weakMagnitude: left ? 0 : k });
    } catch (e) { return false; }
    return true;
  }
};

/* Op het beginscherm: wat er in je bergplaats ligt. Je kunt het later bovenhalen om te verwerken. */
const VAULT_NAMES = EN ? { fles: ['bottle'], kist: ['wooden box'], kluis: ['safe'] } : { fles: ['fles', 'flessen'], kist: ['kistje', 'kistjes'], kluis: ['kluis', 'kluizen'] };
function vaultName(it) { return (VAULT_NAMES[it.kind] || VAULT_NAMES.kist)[0]; }
function vaultHomeHtml() {
  const v = Vault.all();
  if (!v.length) return '';
  const first = v.reduce((a, b) => (a.at < b.at ? a : b));
  const what = v.length === 1 ? (EN ? 'There is a ' : 'Er ligt een ') + vaultName(v[0]) : (EN ? 'There are ' : 'Er liggen ') + v.length + (EN ? ' things' : ' dingen');
  return '<div class="wrap"><section class="vault-home" id="vault-home" aria-labelledby="vh-h"><h3 id="vh-h">Je bergplaats</h3>' +
    '<p>' + what + ' in je bergplaats, sinds ' + fmtShort(first.at) + '. Het mag daar blijven liggen tot je eraan wilt werken.</p>' +
    '<div class="fu-row"><button type="button" class="link-btn" data-vault-open>Bekijken</button></div></section></div>';
}
function bindVaultHome(root) {
  const box = $('#vault-home', root);
  if (!box) return;
  $('[data-vault-open]', box).addEventListener('click', async () => {
    const v = Vault.all();
    const pick = await Sheet.open({
      title: 'Je bergplaats',
      text: 'Kies wat je wilt bovenhalen. Je hoeft niets: alles mag blijven liggen.',
      options: v.map((it) => ({ label: (it.word ? it.word : 'Zonder naam') + ' (' + vaultName(it) + ', ' + fmtShort(it.at) + ')', value: it.id })).concat([{ label: 'Laten liggen', value: null }])
    });
    if (!pick) return;
    const it = v.find((x) => x.id === pick);
    const act = await Sheet.open({
      title: 'Bovenhalen',
      text: 'Wil je hier nu aan werken? Dan begin je een sessie om het te verwerken. Je kunt het ook weggooien als het niet meer nodig is.',
      options: [{ label: 'Nu verwerken', value: 'go', kind: 'primary' }, { label: 'Weggooien, het is niet meer nodig', value: 'drop' }, { label: 'Laten liggen', value: null }]
    });
    if (act === 'drop') { Vault.take(pick); App.go('home'); return; }
    if (act === 'go') {
      if (!Store.get('accepted', null)) { App.go('disclaimer', { first: true }); return; }
      /* Het gaat pas uit de bergplaats als het verwerken echt begint; stop je bij de vragen vooraf, dan ligt het er nog. */
      runProtocol({ label: it && it.word ? it.word : '', vault: pick });
    }
  });
}
