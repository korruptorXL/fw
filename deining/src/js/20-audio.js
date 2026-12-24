/* ---------- Geluid: tonen links en rechts, glijdende toon, achtergrondgeluid ----------
   Alles wordt live gemaakt met Web Audio, er zijn geen geluidsbestanden nodig. */
const Sound = (() => {
  let ctx = null, master = null, noise = null, brown = null;
  let ambient = null, sweep = null, ambSwell = null;
  const live = new Set();

  function makeNoise(sec, isBrown) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    /* 1.8.0: het begin loopt over in het einde, anders tikt de lus elke paar tellen zacht. */
    const fade = isBrown ? Math.floor(ctx.sampleRate * 0.4) : 0;
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len + fade; i++) {
        const w = Math.random() * 2 - 1;
        let v = w;
        if (isBrown) { last = (last + 0.02 * w) / 1.02; v = last * 3.5; }
        if (i < len) d[i] = v;
        else { const k = (i - len) / fade; d[i - len] = d[i - len] * Math.sqrt(k) + v * Math.sqrt(1 - k); }
      }
    }
    return buf;
  }

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { ctx = null; return null; }
      master = ctx.createGain();
      master.gain.value = 1;
      master.connect(ctx.destination);
      noise = makeNoise(2, false);
      brown = makeNoise(4, true);
    }
    /* 'interrupted' komt voor op iPhone en iPad, bijvoorbeeld na een telefoontje. */
    if (ctx.state !== 'running' && ctx.state !== 'closed') { try { const r = ctx.resume(); if (r && r.catch) r.catch(() => { /* niets */ }); } catch (e) { /* niets */ } }
    return ctx;
  }

  /* Eerste tik ergens op de pagina: audio ontgrendelen (nodig op iOS). */
  function unlock() {
    const c = ensure();
    if (!c) return;
    try {
      const b = c.createBuffer(1, 1, 22050);
      const s = c.createBufferSource();
      s.buffer = b; s.connect(c.destination); s.start(0);
    } catch (e) { /* niets */ }
  }

  const now = () => (ctx ? ctx.currentTime : performance.now() / 1000);
  const running = () => !!ctx && ctx.state === 'running';

  function panNode(pan) {
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; return p; }
    const p = ctx.createPanner();
    p.panningModel = 'equalpower';
    p.setPosition(pan, 0, 1 - Math.abs(pan));
    return p;
  }
  function track(node) { live.add(node); node.onended = () => live.delete(node); }
  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }
  function osc(type, freq, t, dur, dest) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.connect(dest); o.start(t); o.stop(t + dur + 0.06); track(o);
    return o;
  }
  function noiseSrc(t, dur, dest) {
    const s = ctx.createBufferSource();
    s.buffer = noise; s.connect(dest);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.06); track(s);
    return s;
  }
  function biquad(type, f, q) {
    const b = ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f; if (q) b.Q.value = q;
    return b;
  }

  /* Eén tik op tijdstip t (audiotijd), kant -1 = links, 1 = rechts.
     mood kleurt de zachte toon: helder bij verwerken, een warme klokklank bij versterken. */
  function hit(t, side, p, mood) {
    if (!ctx || !p.soundOn || p.sound === 'sweep') return;
    t = Math.max(t, ctx.currentTime + 0.005);
    const pan = clamp(side * (p.stereo / 100), -1, 1);
    const vol = (p.volume / 100) * 0.9;
    const L = Math.max(0.03, p.length / 1000);
    const pitch = p.pitch;
    const out = ctx.createGain();
    const pn = panNode(pan);
    out.connect(pn); pn.connect(master);
    switch (p.sound) {
      case 'click': {
        const f = biquad('bandpass', Math.min(pitch * 5, 9000), 0.9);
        f.connect(out); env(out, t, vol * 1.3, 0.001, 0.028); noiseSrc(t, 0.045, f);
        break;
      }
      case 'drop': {
        env(out, t, vol * 0.9, 0.004, Math.max(L, 0.08));
        const o = osc('sine', pitch * 0.6, t, Math.max(L, 0.08), out);
        o.frequency.exponentialRampToValueAtTime(pitch * 1.5, t + 0.05);
        break;
      }
      case 'wood': {
        env(out, t, vol * 0.9, 0.002, 0.075);
        osc('triangle', pitch * 1.2, t, 0.1, out);
        const f = biquad('bandpass', pitch * 2.5, 6);
        const g2 = ctx.createGain(); g2.gain.value = 0.5;
        f.connect(g2); g2.connect(out); noiseSrc(t, 0.03, f);
        break;
      }
      case 'chime': {
        const decay = clamp(L * 5, 0.6, 1.8);
        [[1, 1], [2.76, 0.4], [5.4, 0.18]].forEach(([m, a]) => {
          const g = ctx.createGain(); g.connect(out); env(g, t, vol * 0.55 * a, 0.004, decay / m ** 0.3);
          osc('sine', pitch * m, t, decay, g);
        });
        out.gain.value = 1;
        break;
      }
      case 'drum': {
        const base = Math.max(pitch, 50);
        env(out, t, vol * 1.2, 0.004, Math.max(L, 0.16));
        const o = osc('sine', base * 1.6, t, Math.max(L, 0.16), out);
        o.frequency.exponentialRampToValueAtTime(base * 0.8, t + 0.12);
        break;
      }
      case 'puff': {
        const f = biquad('lowpass', 900);
        f.connect(out); env(out, t, vol * 1.4, 0.02, Math.max(L, 0.12)); noiseSrc(t, Math.max(L, 0.12) + 0.05, f);
        break;
      }
      default: { /* zachte toon */
        if (mood === 'install') {
          /* warme klok: grondtoon met zachte boventonen die lang nazingen */
          const decay = clamp(L * 4.5, 0.45, 1.1);
          out.gain.value = 1;
          [[1, 1], [2, 0.22], [3.01, 0.07]].forEach(([m, a]) => {
            const g = ctx.createGain(); g.connect(out); env(g, t, vol * 0.62 * a, 0.006, decay / m ** 0.4);
            osc('sine', pitch * m, t, decay, g);
          });
        } else if (mood === 'process') {
          /* helder: korte toon met een vleugje octaaf, goed te volgen in een snel tempo */
          env(out, t, vol * 0.8, 0.004, L);
          osc('sine', pitch, t, L + 0.01, out);
          const g = ctx.createGain(); g.gain.value = 0.14; g.connect(out);
          osc('sine', pitch * 2, t, L * 0.6 + 0.01, g);
        } else {
          env(out, t, vol * 0.8, 0.008, L);
          osc('sine', pitch, t, L + 0.01, out);
        }
      }
    }
  }

  /* Een golf die aanspoelt aan de kant waar het licht omkeert: zacht ruisend water, op de maat. */
  function swash(t, side, p, hp) {
    if (!ctx) return;
    const att = 0.14, st = Math.max(ctx.currentTime + 0.005, t - att);
    const dec = clamp(hp * 0.9, 0.35, 1.5);
    const vol = Math.max(0.0003, (p.volume / 100) * 0.3);
    const s = ctx.createBufferSource();
    s.buffer = brown;
    const lp = biquad('lowpass', 900);
    lp.frequency.setValueAtTime(420, st);
    lp.frequency.linearRampToValueAtTime(1100, t);
    lp.frequency.exponentialRampToValueAtTime(380, t + dec);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(vol, Math.max(st + 0.02, t));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    const pn = panNode(clamp(side * 0.75 * (p.stereo / 100), -1, 1));
    s.connect(lp); lp.connect(g); g.connect(pn); pn.connect(master);
    s.start(st, Math.random() * 2); s.stop(t + dec + 0.1); track(s);
  }
  /* Kleine klanken bij het kiezen: 'pick' (een keuze of een cijfer, v kleurt de toonhoogte) en 'go' (verder). */
  function ui(kind, v) {
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.01, vol = 0.045;
    const notes = kind === 'go' ? [[587.33, 0], [880, 0.07]] : [[v == null ? 784 : 880 - v * 26, 0]];
    notes.forEach(([f, d]) => {
      const g = ctx.createGain();
      g.connect(master);
      env(g, t + d, vol, 0.006, kind === 'go' ? 0.42 : 0.22);
      osc('sine', f, t + d, 0.45, g);
      const g2 = ctx.createGain(); g2.gain.value = 0.18; g2.connect(g);
      osc('sine', f * 2.01, t + d, 0.3, g2);
    });
  }

  function startSweep(p, t) {
    if (!ctx) return;
    stopSweep(0.05);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = p.pitch;
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = p.pitch / 2;
    const g2 = ctx.createGain(); g2.gain.value = 0.15;
    const lp = biquad('lowpass', 1800);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (p.volume / 100) * 0.35), t + 0.4);
    const pn = panNode(-1 * (p.stereo / 100));
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(pn); pn.connect(master);
    o.start(t); o2.start(t);
    sweep = { o, o2, g, pn, width: p.stereo / 100, level: (p.volume / 100) * 0.35 };
  }
  function setSweepPan(x) {
    if (!sweep || !ctx) return;
    const v = clamp(x * sweep.width, -1, 1);
    if (sweep.pn.pan) sweep.pn.pan.setTargetAtTime(v, ctx.currentTime, 0.02);
    else sweep.pn.setPosition(v, 0, 1 - Math.abs(v));
  }
  function setSweepOn(on) {
    if (!sweep || !ctx) return;
    sweep.g.gain.setTargetAtTime(on ? sweep.level : 0.0001, ctx.currentTime, 0.08);
  }
  function stopSweep(fade = 0.3) {
    if (!sweep || !ctx) return;
    const s = sweep; sweep = null;
    const t = ctx.currentTime;
    try {
      s.g.gain.cancelScheduledValues(t);
      s.g.gain.setTargetAtTime(0.0001, t, fade / 4);
      s.o.stop(t + fade + 0.1); s.o2.stop(t + fade + 0.1);
    } catch (e) { /* niets */ }
  }

  function startAmbient(type, volume, opts = {}) {
    stopAmbient(0.3);
    if (!ctx || !type || type === 'none') return;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (volume / 100) * 0.5), t + 1.5);
    g.connect(master);
    const nodes = [];
    const src = ctx.createBufferSource(); src.loop = true;
    if (type === 'sea') {
      src.buffer = brown;
      const lp = biquad('lowpass', 620);
      const swell = ctx.createGain(); swell.gain.value = 0.5;
      if (!opts.breath) {
        const depth = ctx.createGain(); depth.gain.value = 0.48;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.085;
        lfo.connect(depth); depth.connect(swell.gain);
        lfo.start(t); nodes.push(lfo);
      }
      src.connect(lp); lp.connect(swell); swell.connect(g);
      ambSwell = swell;
      nodes.lp = lp;
    } else if (type === 'rain') {
      src.buffer = noise;
      const hp = biquad('highpass', 900), lp = biquad('lowpass', 6500);
      const lvl = ctx.createGain(); lvl.gain.value = 0.32;
      const swell = ctx.createGain(); swell.gain.value = 1;
      src.connect(hp); hp.connect(lp); lp.connect(lvl); lvl.connect(swell); swell.connect(g);
      ambSwell = swell;
    } else {
      src.buffer = brown;
      const lp = biquad('lowpass', 1100);
      const swell = ctx.createGain(); swell.gain.value = 1;
      src.connect(lp); lp.connect(swell); swell.connect(g);
      ambSwell = swell;
    }
    src.start(t); nodes.push(src);
    ambient = { g, nodes, level: Math.max(0.0002, (volume / 100) * 0.5), type, breath: !!opts.breath, swell: ambSwell, lp: nodes.lp || null };
  }
  /* Bij ademhalingsbegeleiding: de zee zwelt aan bij inademen, zakt bij uitademen. */
  function setAmbientSwell(f) {
    if (!ambient || !ambient.breath || !ambient.swell || !ctx) return;
    const v = ambient.type === 'sea' ? 0.08 + 0.92 * f : 0.7 + 0.3 * f;
    ambient.swell.gain.setTargetAtTime(v, ctx.currentTime, 0.25);
    if (ambient.lp) ambient.lp.frequency.setTargetAtTime(360 + 760 * f, ctx.currentTime, 0.3);
  }
  /* Ademhalingshulp: een zachte stijgende toon bij inademen, een dalende bij uitademen. In het midden, niet links of rechts. */
  function breathCue(t, kind, volume) {
    if (!ctx) return;
    const v = Math.max(0.0003, ((volume ?? 55) / 100) * 0.14);
    const notes = kind === 'in' ? [[523.25, 0], [659.25, 0.17]] : [[392.0, 0], [329.63, 0.24]];
    notes.forEach(([f, d]) => {
      const st = Math.max(ctx.currentTime, t + d);
      const o = ctx.createOscillator(), o2 = ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      o2.type = 'sine'; o2.frequency.value = f * 2.01;
      const g = ctx.createGain(), g2 = ctx.createGain();
      g2.gain.value = 0.16;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(v, st + (kind === 'in' ? 0.06 : 0.1));
      g.gain.exponentialRampToValueAtTime(0.0001, st + (kind === 'in' ? 1.7 : 2.4));
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
      o.start(st); o2.start(st); o.stop(st + 2.6); o2.stop(st + 2.6);
      track(o); track(o2);
    });
  }
  /* Zacht slotakkoord bij het afsluitmoment: opgaand bij zonsopgang, lager en trager 's nachts. */
  function closing(kind, volume) {
    if (!ctx) return;
    const v = Math.max(0.0003, ((volume ?? 55) / 100) * 0.075);
    const notes = kind === 'night'
      ? [[440.0, 0.25], [554.37, 0.85], [659.25, 1.45]]
      : [[587.33, 0.45], [739.99, 0.8], [880.0, 1.15], [1174.66, 1.6]];
    notes.forEach(([f, d], i) => {
      const st = ctx.currentTime + d;
      const o = ctx.createOscillator(), o2 = ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      o2.type = 'sine'; o2.frequency.value = f * 2.01;
      const g = ctx.createGain(), g2 = ctx.createGain();
      g2.gain.value = 0.12;
      const pk = Math.max(0.0003, v * (kind === 'night' ? 0.9 : 1 - i * 0.12));
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(pk, st + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 3.2);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
      o.start(st); o2.start(st); o.stop(st + 3.4); o2.stop(st + 3.4);
      track(o); track(o2);
    });
  }
  /* 1.7.0: een zachte plons, en de adem van een walvis (slotbeeld). */
  function burst(pan, dur, vol, f0, f1, q, att) {
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.01, s = ctx.createBufferSource(), bp = biquad('bandpass', f0), g = ctx.createGain(), pn = panNode(clamp(pan * 0.7, -1, 1));
    s.buffer = noise; bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, vol), t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp); bp.connect(g); g.connect(pn); pn.connect(master);
    s.start(t, Math.random()); s.stop(t + dur + 0.05); track(s);
  }
  function splash(pan, k, volume) { const v = ((volume ?? 55) / 100) * 0.16 * k; burst(pan, 0.75, v, 1500, 420, 0.6, 0.02); burst(pan, 0.4, v * 0.5, 3200, 1400, 0.8, 0.012); }
  function blow(pan, k, volume) { const v = ((volume ?? 55) / 100) * 0.2 * k; burst(pan, 1.5, v, 900, 260, 0.5, 0.09); burst(pan, 0.9, v * 0.35, 2600, 900, 0.6, 0.06); }
  function setAmbientLevel(frac) {
    if (!ambient || !ctx) return;
    ambient.g.gain.setTargetAtTime(Math.max(0.0001, ambient.level * frac), ctx.currentTime, 0.2);
  }
  function stopAmbient(fade = 0.9) {
    if (!ambient || !ctx) return;
    const a = ambient; ambient = null;
    const t = ctx.currentTime;
    try {
      a.g.gain.cancelScheduledValues(t);
      a.g.gain.setTargetAtTime(0.0001, t, fade / 4);
      a.nodes.forEach((n) => { try { n.stop(t + fade + 0.2); } catch (e) { /* niets */ } });
    } catch (e) { /* niets */ }
  }

  /* Een zachte toon die van de ene naar de andere kant glijdt (cyclisch zuchten: de lange uitademing).
     Ook te gebruiken op één plek (from = to), voor het loslaten bij spierontspanning. */
  function glide(t, from, to, dur, o = {}) {
    if (!ctx) return;
    t = Math.max(t, ctx.currentTime + 0.01);
    const vol = ((o.volume ?? 55) / 100) * (o.level ?? 0.22);
    const f0 = o.f0 || 330, f1 = o.f1 || f0;
    const width = (o.stereo ?? 100) / 100;
    const pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const g = ctx.createGain();
    const lp = biquad('lowpass', 1400);
    lp.connect(g);
    if (pn) {
      pn.pan.setValueAtTime(clamp(from * width, -1, 1), t);
      pn.pan.linearRampToValueAtTime(clamp(to * width, -1, 1), t + dur);
      g.connect(pn); pn.connect(master);
    } else g.connect(master);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(0.6, dur * 0.2));
    g.gain.setValueAtTime(Math.max(0.0002, vol), t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    [[1, 1, 'sine'], [2.003, 0.12, 'sine'], [0.5, 0.25, 'triangle']].forEach(([m, a, type]) => {
      const og = ctx.createGain(); og.gain.value = a; og.connect(lp);
      const x = ctx.createOscillator(); x.type = type;
      x.frequency.setValueAtTime(f0 * m, t);
      x.frequency.exponentialRampToValueAtTime(f1 * m, t + dur);
      x.connect(og); x.start(t); x.stop(t + dur + 0.08); track(x);
    });
  }
  /* Eén zachte tel aan één kant (spierontspanning: aanspannen). */
  function count(t, side, o = {}) {
    if (!ctx) return;
    hit(t, side, { soundOn: true, sound: 'tone', pitch: o.pitch || 392, length: 140, volume: o.volume ?? 55, stereo: o.stereo ?? 100 }, 'calm');
  }

  /* 1.8.0: hoe het op het beginscherm klinkt. Twee zachte golven die om de beurt aanrollen, links en rechts, met wat wind.
     info() vertelt om de seconde wat er te zien is: nacht, regen, een meeuw in beeld, krekels. */
  let shore = null;
  function startShore(info) {
    stopShore(0.2);
    if (!ctx) return;
    const t = ctx.currentTime, g = ctx.createGain(), nodes = [];
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.55, t + 2.5);
    g.connect(master);
    const loop = (buf, at) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(t, at); nodes.push(s); return s; };
    const lfo = (freq, depth, param, phase) => {
      const o = ctx.createOscillator(), d = ctx.createGain();
      o.frequency.value = freq; d.gain.value = depth; o.connect(d); d.connect(param); o.start(t + (phase || 0)); nodes.push(o);
    };
    [[-0.55, 0.083, 0], [0.55, 0.069, 3.4]].forEach(([pan, f, ph], i) => {
      const pn = panNode(pan), sw = ctx.createGain(), low = biquad('highpass', 95), lp = biquad('lowpass', 640), hp = biquad('bandpass', 1900, 0.45), hiss = ctx.createGain();
      sw.gain.value = 0.24; lfo(f, 0.19, sw.gain, ph);
      hiss.gain.value = 0.021; lfo(f, 0.019, hiss.gain, ph + 0.8);
      loop(brown, i * 1.7).connect(low); low.connect(lp); lp.connect(sw); sw.connect(pn);
      loop(noise, i * 0.9).connect(hp); hp.connect(hiss); hiss.connect(pn);
      pn.connect(g);
    });
    const wind = ctx.createGain(), wb = biquad('bandpass', 420, 0.8), wp = panNode(0.2);
    wind.gain.value = 0.014; lfo(0.037, 0.01, wind.gain, 0); lfo(0.023, 130, wb.frequency, 2);
    loop(noise, 0.4).connect(wb); wb.connect(wind); wind.connect(wp); wp.connect(g);
    const rain = ctx.createGain(), rh = biquad('highpass', 1100), rl = biquad('lowpass', 6200);
    rain.gain.value = 0; loop(noise, 1.1).connect(rh); rh.connect(rl); rl.connect(rain); rain.connect(g);
    const s = shore = { g, nodes, rain, timer: 0, gullAt: t + 6 + Math.random() * 8, bellAt: t + 4 + Math.random() * 5, criAt: t + 3 };
    const tick = () => {
      if (shore !== s || ctx.state !== 'running') return;
      const now = ctx.currentTime, i = info() || {};
      s.rain.gain.setTargetAtTime(0.075 * (i.rain || 0), now, 1.5);
      if (i.night < 0.5 && now > s.gullAt && !(i.rain > 0.2)) {
        const seen = i.gull != null;
        gull(now + 0.05, seen ? i.gull * 0.85 : Math.random() * 1.6 - 0.8, seen ? 1 : 0.55, g);
        s.gullAt = now + (seen ? 7 + Math.random() * 5 : 22 + Math.random() * 30);
      } else if (i.gull != null && s.gullAt - now > 6) s.gullAt = now + 1 + Math.random() * 3;
      if (i.night >= 0.5 && now > s.bellAt) { bell(now + 0.05, -0.75, g); s.bellAt = now + 11 + Math.random() * 13; }
      if (i.crickets && now > s.criAt) { crickets(now + 0.05, 0.72, g); s.criAt = now + 6 + Math.random() * 4; }
    };
    s.timer = setInterval(tick, 1000);
    tick();
  }
  function stopShore(fade = 0.8) {
    if (!shore || !ctx) return;
    const s = shore, t = ctx.currentTime; shore = null;
    clearInterval(s.timer);
    try {
      s.g.gain.cancelScheduledValues(t);
      s.g.gain.setTargetAtTime(0, t, Math.max(0.02, fade / 4));
      s.nodes.forEach((n) => { try { n.stop(t + fade + 0.3); } catch (e) { /* niets */ } });
      setTimeout(() => { try { s.g.disconnect(); } catch (e) { /* niets */ } }, (fade + 0.6) * 1000);
    } catch (e) { /* niets */ }
  }
  /* Een meeuw ver weg: een paar roepen die elk omhoog en weer omlaag gaan. */
  function gull(t, pan, k, dest) {
    const pn = panNode(clamp(pan, -1, 1)), far = biquad('lowpass', 2700), n = 2 + Math.floor(Math.random() * 3), f0 = 820 + Math.random() * 120;
    far.connect(pn); pn.connect(dest);
    let at = t;
    for (let i = 0; i < n; i++) {
      const dur = (i ? 0.26 : 0.42) + Math.random() * 0.08, g = ctx.createGain(), bp = biquad('bandpass', 1650, 1.1);
      bp.connect(g); g.connect(far);
      env(g, at, 0.12 * k * (1 - i * 0.14), 0.05, dur);
      const o = osc('sawtooth', f0, at, dur, bp);
      o.frequency.linearRampToValueAtTime(f0 * 1.5, at + dur * 0.28);
      o.frequency.linearRampToValueAtTime(f0 * 0.95, at + dur);
      at += dur + 0.12 + Math.random() * 0.1;
    }
  }
  /* Een belboei: een of twee zachte slagen, zoals de deining hem laat luiden. */
  function bell(t, pan, dest) {
    const pn = panNode(pan), far = biquad('lowpass', 2400);
    far.connect(pn); pn.connect(dest);
    const hits = Math.random() < 0.6 ? [0, 0.8 + Math.random() * 0.6] : [0];
    hits.forEach((d, i) => [[1, 1, 3.2], [2.01, 0.45, 2.2], [2.76, 0.3, 1.6], [4.07, 0.12, 0.9]].forEach(([m, a, dec]) => {
      const g = ctx.createGain(); g.connect(far); env(g, t + d, 0.085 * a * (i ? 0.6 : 1), 0.006, dec); osc('sine', 466 * m, t + d, dec, g);
    }));
  }
  /* Krekels in het gras bij je plek: groepjes van drie hoge tikjes. */
  function crickets(t, pan, dest) {
    const pn = panNode(pan); pn.connect(dest);
    let at = t;
    const n = 5 + Math.floor(Math.random() * 5), f = 4100 + Math.random() * 300;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3; j++) { const g = ctx.createGain(); g.connect(pn); env(g, at + j * 0.036, 0.03, 0.007, 0.02); osc('sine', f, at + j * 0.036, 0.03, g); }
      at += 0.52 + Math.random() * 0.12;
    }
  }

  function cancelAll() {
    live.forEach((n) => { try { n.stop(); } catch (e) { /* niets */ } });
    live.clear();
  }

  /* Test: eerst links, dan rechts. */
  function testLR(p) {
    const c = ensure();
    if (!c) return false;
    const q = Object.assign({}, p, { soundOn: true, sound: p.sound === 'sweep' ? 'tone' : p.sound });
    const t = c.currentTime + 0.08;
    hit(t, -1, q); hit(t + 0.7, 1, q); hit(t + 1.4, -1, q); hit(t + 2.1, 1, q);
    return true;
  }

  return { ensure, unlock, now, running, hit, swash, ui, breathCue, closing, splash, blow, glide, count, startSweep, setSweepPan, setSweepOn, stopSweep, startAmbient, setAmbientLevel, setAmbientSwell, stopAmbient, startShore, stopShore, cancelAll, testLR };
})();
