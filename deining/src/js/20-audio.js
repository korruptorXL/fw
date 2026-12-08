/* ---------- Geluid: tonen links en rechts, glijdende toon, achtergrondgeluid ----------
   Alles wordt live gemaakt met Web Audio, er zijn geen geluidsbestanden nodig. */
const Sound = (() => {
  let ctx = null, master = null, noise = null, brown = null;
  let ambient = null, sweep = null, ambSwell = null;
  const live = new Set();

  function makeNoise(sec, isBrown) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (isBrown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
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
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* niets */ } }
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

  /* Eén tik op tijdstip t (audiotijd), kant -1 = links, 1 = rechts. */
  function hit(t, side, p) {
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
        env(out, t, vol * 0.8, 0.008, L);
        osc('sine', pitch, t, L + 0.01, out);
      }
    }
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

  return { ensure, unlock, now, running, hit, breathCue, closing, startSweep, setSweepPan, setSweepOn, stopSweep, startAmbient, setAmbientLevel, setAmbientSwell, stopAmbient, cancelAll, testLR };
})();
