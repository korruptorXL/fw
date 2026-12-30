/* ---------- De begeleider: praat met je tussen de sets ---------- */

const Speech = (() => {
  const sys = typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
  /* In de app draaien natuurlijke stemmen op de computer zelf: Pim en Nathalie, en in het Engels Emma. */
  const bridge = window.deiningNative && window.deiningNative.tts && typeof window.deiningNative.tts.speak === 'function' ? window.deiningNative.tts : null;
  const NATURAL = !bridge ? [] : EN ? [
    { id: 'deining:emma', key: 'emma', name: 'Emma', desc: 'woman, British' }
  ] : [
    { id: 'deining:pim', key: 'pim', name: 'Pim', desc: 'man' },
    { id: 'deining:nathalie', key: 'nathalie', name: 'Nathalie', desc: 'vrouw, Vlaams' }
  ];
  /* Per taal een eigen keuze, zodat wisselen van taal je stem niet kwijtraakt. */
  const VOICE_KEY = EN ? 'voiceEn' : 'voice';
  const ok = sys || NATURAL.length > 0;
  let voices = [];
  let onChange = null;
  let token = 0, src = null, ctx = null, out = null, an = null, anBuf = null;
  /* Wie meeluistert (de begeleider): welk tekstdeel er nu klinkt, en hoe luid (voor het lichtje). */
  let listener = null, speaking = false, part = -1, bump = 0;
  function emit(on, i) {
    speaking = on; part = on ? i : -1;
    if (on) bump = performance.now();
    if (listener) { try { listener({ speaking, part }); } catch (e) { /* niets */ } }
  }
  /* 0..1: luidheid van de stem. Natuurlijke stemmen meten we echt; bij systeemstemmen een zachte golf. */
  function level() {
    if (!speaking) return 0;
    if (an && src) {
      an.getFloatTimeDomainData(anBuf);
      let sum = 0;
      for (let i = 0; i < anBuf.length; i++) sum += anBuf[i] * anBuf[i];
      return clamp(Math.sqrt(sum / anBuf.length) * 5.5, 0, 1);
    }
    const t = performance.now() / 1000, since = (performance.now() - bump) / 1000;
    return clamp(0.32 + 0.22 * Math.abs(Math.sin(t * 6.1)) * (0.6 + 0.4 * Math.sin(t * 1.7)) + 0.3 * Math.exp(-since * 4), 0, 1);
  }
  function load() {
    if (sys) { try { voices = window.speechSynthesis.getVoices().filter((v) => (EN ? /^en([-_]|$)/i : /^nl([-_]|$)/i).test(v.lang)); } catch (e) { voices = []; } }
    if (onChange) { try { onChange(); } catch (e) { /* niets */ } }
  }
  if (sys) {
    load();
    try { window.speechSynthesis.addEventListener('voiceschanged', load); } catch (e) { /* oudere browsers */ }
  }
  /* De gekozen stem: een natuurlijke stem (Mac-app) of een stem van het systeem. */
  function currentId() {
    const id = Settings.g()[VOICE_KEY] || '';
    if (NATURAL.some((v) => v.id === id)) return id;
    if (voices.some((v) => v.voiceURI === id)) return id;
    return NATURAL.length ? NATURAL[0].id : (voice() ? voice().voiceURI : '');
  }
  function voice() {
    const id = Settings.g()[VOICE_KEY];
    return voices.find((v) => v.voiceURI === id) || voices.find((v) => (EN ? /en[-_]GB/i : /nl[-_]NL/i).test(v.lang)) || voices[0] || null;
  }
  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination); } catch (e) { ctx = null; return null; }
      try { an = ctx.createAnalyser(); an.fftSize = 512; anBuf = new Float32Array(an.fftSize); an.connect(out); } catch (e) { an = null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* niets */ } }
    return ctx;
  }
  function stop() {
    token++;
    if (bridge && bridge.cancel) { try { bridge.cancel(); } catch (e) { /* niets */ } }
    if (src) { try { src.onended = null; src.stop(); } catch (e) { /* niets */ } src = null; }
    if (sys) { try { window.speechSynthesis.cancel(); } catch (e) { /* niets */ } }
    if (speaking) emit(false);
  }
  function play(res, my) {
    return new Promise((resolve) => {
      const c = audio();
      if (!c || my !== token || !res || !res.samples || !res.samples.length) { resolve(); return; }
      const data = res.samples instanceof Float32Array ? res.samples : new Float32Array(res.samples);
      const buf = c.createBuffer(1, data.length, res.sampleRate || 22050);
      buf.copyToChannel(data, 0);
      const s = c.createBufferSource();
      s.buffer = buf;
      s.connect(an || out);
      s.onended = () => { if (src === s) src = null; resolve(); };
      src = s;
      s.start();
    });
  }
  /* Emma spreekt per zin: de meeste zinnen zijn vooraf gemaakt (tools/zinnen.js) en klinken dan meteen. Alleen een zin met
     jouw eigen woorden wordt ter plekke gemaakt, terwijl de zinnen ervoor klinken. */
  function sentences(t) { return (String(t).replace(/([a-z])\.(?=[a-z]{2})/gi, (_, c) => c + ' dot ').match(/\S.*?(?:[.?!…]+[’”)]*(?=\s|$)|$)/g) || []).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x)); }
  /* Vooraf gemaakt geluid (opus) afspelen. Bij een ander spreektempo blijft de toonhoogte gelijk. */
  function playFile(bytes, my) {
    return new Promise((resolve) => {
      const c = audio();
      if (!c || my !== token) { resolve(true); return; }
      const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/ogg' }));
      const a = new Audio(url);
      let node = null, end = false;
      const done = (ok) => { if (end) return; end = true; if (src === h) src = null; URL.revokeObjectURL(url); try { if (node) node.disconnect(); } catch (e) { /* niets */ } resolve(ok); };
      const h = { onended: null, stop() { a.pause(); done(true); } };
      a.preservesPitch = true;
      a.playbackRate = clamp(Settings.g().rate || 1, 0.5, 1.5);
      a.onended = () => done(true);
      a.onerror = () => done(false);
      try { node = c.createMediaElementSource(a); node.connect(an || out); } catch (e) { /* dan rechtstreeks */ }
      src = h;
      a.play().catch(() => done(false));
    });
  }
  async function sayNatural(items, key, my) {
    const split = key === 'emma', list = [];
    items.forEach((x) => { const s = split ? sentences(x.t) : [x.t]; s.forEach((t, k) => list.push({ t, i: x.i, gap: k < s.length - 1 ? (/…$/.test(t) ? 800 : 380) : split ? 650 : 320 })); });
    if (!list.length) return;
    const speed = (Settings.g().rate || 1) * 0.92;
    /* Bij Emma vragen we alles meteen aan: wat klaarligt komt direct, de rest wordt op volgorde gemaakt. */
    const got = [];
    const ask = (i) => { if (i < list.length && !got[i]) got[i] = Promise.resolve(bridge.speak(key, list[i].t, speed)).catch(() => null); };
    if (split) list.forEach((_, i) => ask(i)); else ask(0);
    for (let i = 0; i < list.length; i++) {
      ask(i);
      /* Op een trage computer kan een zin met eigen woorden te laat komen. Dan leest de stem verder met de volgende. */
      const res = split ? await Promise.race([got[i], sleep(15000).then(() => 'laat')]) : await got[i];
      if (my !== token) return;
      ask(i + 1);
      if (res === 'laat') continue;
      if (!res && i === 0) { saySystem(items); return; }
      emit(true, list[i].i);
      if (res && res.file) { if (!(await playFile(res.file, my)) && my === token && i === 0) { saySystem(items); return; } } else await play(res, my);
      if (my !== token) return;
      if (i + 1 < list.length) await sleep(list[i].gap / (Settings.g().rate || 1));
    }
    if (my === token) emit(false);
  }
  function saySystem(items) {
    if (!sys) return;
    const v = voice(), my = token;
    items.forEach(({ t: text, i }, k) => {
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.onstart = () => { if (my === token) emit(true, i); };
        u.onboundary = () => { bump = performance.now(); };
        if (k === items.length - 1) u.onend = () => { if (my === token) emit(false); };
        u.lang = v ? v.lang : LOCALE;
        if (v) u.voice = v;
        u.rate = Settings.g().rate || 1;
        window.speechSynthesis.speak(u);
      } catch (e) { /* niets */ }
    });
  }
  function say(parts, force) {
    if (!ok || (!Settings.g().speech && !force)) return;
    stop();
    /* i = plek in de oorspronkelijke lijst, zodat de begeleider weet welk stuk tekst er klinkt */
    const list = [].concat(parts).map((t, i) => ({ t: String(t || '').replace(/\s+/g, ' ').trim(), i })).filter((x) => x.t);
    if (!list.length) return;
    const nat = NATURAL.find((v) => v.id === currentId());
    if (nat) { sayNatural(list, nat.key, token).catch(() => { /* niets */ }); return; }
    saySystem(list);
  }
  /* Laad de gekozen natuurlijke stem alvast, zodat de eerste zin niet op zich laat wachten. */
  let warmed = '';
  function warm() {
    const nat = NATURAL.find((v) => v.id === currentId());
    if (!nat || warmed === nat.key) return;
    warmed = nat.key;
    try { bridge.warm(nat.key); } catch (e) { warmed = ''; }
  }
  function unlock() {
    if (NATURAL.length) { audio(); warm(); }
    if (!sys) return;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } catch (e) { /* niets */ }
  }
  /* Zou say() nu echt voorlezen? */
  const willSpeak = () => ok && !!Settings.g().speech;
  return { ok, natural: NATURAL, key: VOICE_KEY, say, stop, level, willSpeak, onState: (f) => { listener = f; }, speaking: () => speaking, unlock, warm, load, currentId, voices: () => voices, onVoices: (f) => { onChange = f; } };
})();

/* Paneel onderin voor keuzes en bevestigingen (de sandbox kent geen confirm()). */
const Sheet = (() => {
  let root, resolver = null;
  function mount() {
    root = $('#sheet');
    $('.sheet-back', root).addEventListener('click', () => close(null));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && resolver) close(null); });
  }
  function open({ title, text, html, options }) {
    if (resolver) close(null);
    return new Promise((res) => {
      resolver = res;
      const card = $('.sheet-card', root);
      card.innerHTML = '<h2 id="sheet-title">' + esc(title) + '</h2>' +
        (text ? '<p>' + esc(text) + '</p>' : '') + (html || '') +
        '<div class="sheet-opts">' + options.map((o, i) => '<button type="button" class="btn ' + (o.kind || 'ghost') + '" data-i="' + i + '">' + esc(o.label) + '</button>').join('') + '</div>';
      $$('[data-i]', card).forEach((b) => b.addEventListener('click', () => close(options[+b.dataset.i].value)));
      root.hidden = false;
      requestAnimationFrame(() => root.classList.add('on'));
      const first = $('[data-i]', card);
      if (first) first.focus({ preventScroll: true });
    });
  }
  function close(v) {
    if (!resolver) return;
    const r = resolver; resolver = null;
    root.classList.remove('on');
    setTimeout(() => { if (!resolver) root.hidden = true; }, 230);
    r(v);
  }
  return { mount, open, close, isOpen: () => !!resolver };
})();

const SCALES = {
  sud: {
    aria: 'Hoe storend, van 0 tot 10', low: (EN ? '0 neutral' : '0 neutraal'), high: '10 het ergste',
    word: (v) => (EN
      ? (v === 0 ? 'neutral' : v <= 2 ? 'a little' : v <= 4 ? 'noticeable' : v <= 6 ? 'quite a lot' : v <= 8 ? 'very' : 'extremely')
      : (v === 0 ? 'neutraal' : v <= 2 ? 'een beetje' : v <= 4 ? 'merkbaar' : v <= 6 ? 'behoorlijk' : v <= 8 ? 'erg' : 'heel erg'))
  },
  voc: {
    aria: 'Hoe waar, van 1 tot 7', low: '1 helemaal niet waar', high: '7 helemaal waar',
    word: (v) => ['', 'helemaal niet waar', 'nauwelijks waar', 'een beetje waar', 'half waar', 'grotendeels waar', 'bijna helemaal waar', 'helemaal waar'][v] || ''
  },
  stress: {
    aria: 'Spanning, van 0 tot 10', low: (EN ? '0 relaxed' : '0 ontspannen'), high: '10 heel gespannen',
    word: (v) => (v === 0 ? 'helemaal ontspannen' : v <= 2 ? (EN ? 'relaxed' : 'ontspannen') : v <= 4 ? 'een beetje gespannen' : v <= 6 ? (EN ? 'tense' : 'gespannen') : v <= 8 ? 'erg gespannen' : 'heel erg gespannen')
  }
};

/* Schalen waarbij de zee meebeweegt: hoe storend iets is, en hoeveel spanning je voelt. */
const seaKind = (k) => k === 'sud' || k === 'stress';

const Guide = (() => {
  let refs = null, pending = null, step = null, st = {};
  /* Een tweede tik op dezelfde plek, vlak na de eerste, hoort bij een dubbeltik: die slaat het volgende scherm niet over. */
  let lastTap = { t: -1e9, x: -999, y: -999 };
  function tapOk(ev) {
    const x = ev && typeof ev.clientX === 'number' ? ev.clientX : -999;
    const y = ev && typeof ev.clientY === 'number' ? ev.clientY : -999;
    const now = performance.now();
    if (now - lastTap.t < 450 && Math.abs(x - lastTap.x) < 40 && Math.abs(y - lastTap.y) < 40) return false;
    lastTap = { t: now, x, y };
    return true;
  }

  function mount(r) {
    refs = r;
    refs.msg.addEventListener('click', revealAll);
  }
  function revealAll() {
    if (!refs) return;
    [refs.msg, refs.input, refs.actions].forEach((n) => n.classList.remove('reveal'));
    release(Infinity);
  }
  /* Meelezen: tijdens het voorlezen komt elk stuk tekst op zodra het klinkt, en licht het stuk
     dat nu klinkt iets op. Valt de stem weg, dan komt de rest na een ruime tijd vanzelf. */
  let holdT = [];
  function release(upTo) {
    if (!refs) return;
    $$('[data-say]', refs.msg).forEach((el) => {
      if (+el.dataset.say <= upTo && el.classList.contains('hold')) { el.classList.remove('hold'); el.classList.add('rise'); }
    });
    if (upTo === Infinity) { holdT.forEach(clearTimeout); holdT = []; }
  }
  function onSpeech({ speaking, part }) {
    if (!refs) return;
    const msg = refs.msg;
    msg.classList.toggle('speaking', speaking);
    $$('[data-say]', msg).forEach((el) => el.classList.toggle('said', speaking && +el.dataset.say === part));
    if (speaking) release(part); else release(Infinity);
    if (typeof Session !== 'undefined' && Session.voice) Session.voice(speaking);
  }
  Speech.onState(onSpeech);
  function ask(s) {
    if (pending) { const p = pending; pending = null; p.reject(new Signal('replaced')); }
    return new Promise((resolve, reject) => { pending = { resolve, reject }; render(s); });
  }
  function settle(result) {
    if (!pending) return;
    const p = pending; pending = null;
    st.token = null;
    Speech.stop();
    p.resolve(result);
  }
  /* Na een pauze komt dezelfde vraag terug. Wat je al had ingevuld of aangevinkt, blijft dan staan. */
  function keep() {
    const inp = step && step.input;
    if (!inp) return;
    if (inp.note) inp.noteValue = noteVal();
    if (inp.type === 'vessel') { inp.stored = st.value || null; const w = $('#g-vword', refs.input); if (w) inp.word = w.value; } else if (inp.type !== 'choices') { inp.value = st.value; inp.kept = true; }
    if (inp.type === 'text' && inp.examples) inp.exampleValue = st.example;
  }
  function interrupt(kind) {
    if (!pending) return false;
    const p = pending; pending = null;
    if (kind === 'breathe' || kind === 'calmplace' || kind === 'resource') keep();
    st.token = null;
    Speech.stop();
    if (step && step.input && step.input.type === 'scale' && seaKind(step.input.kind)) Session.seaRevert();
    p.reject(new Signal(kind));
    return true;
  }

  /* Zachte overgang: de vorige tekst ebt weg (een stil afdrukje dat vervaagt en wegzakt),
     terwijl de nieuwe tekst uit de mist opkomt. Het afdrukje is onzichtbaar voor schermlezers
     en niet aan te klikken. */
  let ghostEl = null, ghostT = 0;
  function ghost(msg) {
    if (ghostEl) { ghostEl.remove(); ghostEl = null; clearTimeout(ghostT); }
    const body = msg.parentNode;
    if (!body || !msg.childElementCount) return false;
    const r = msg.getBoundingClientRect(), br = body.getBoundingClientRect();
    if (!r.height) return false;
    const gh = document.createElement('div');
    gh.className = 'g-ghost';
    gh.setAttribute('aria-hidden', 'true');
    gh.inert = true;
    gh.innerHTML = msg.innerHTML;
    /* wat nog niet zichtbaar was, blijft onzichtbaar */
    Array.from(msg.children).forEach((c, k) => { const o = getComputedStyle(c).opacity; if (gh.children[k]) gh.children[k].style.opacity = o; });
    $$('[id]', gh).forEach((n) => n.removeAttribute('id'));
    gh.style.left = (r.left - br.left).toFixed(1) + 'px';
    gh.style.top = (r.top - br.top).toFixed(1) + 'px';
    gh.style.width = r.width.toFixed(1) + 'px';
    body.appendChild(gh);
    ghostEl = gh;
    ghostT = setTimeout(() => { gh.remove(); if (ghostEl === gh) ghostEl = null; }, 560);
    return true;
  }

  function render(s) {
    step = s;
    st = { value: null, token: {} };
    const { msg, input, actions } = refs;
    const vars = s.vars || {};
    const paras = [].concat(s.text || []).filter(Boolean);
    const reveal = Settings.g().reveal && !reducedMotion();
    const ebb = reveal && ghost(msg);
    const d0 = ebb ? 0.22 : 0;
    let i = 0, html = '';
    /* data-say: plek in de lijst die voorgelezen wordt (titel, alinea's, citaat, slot) */
    const after = [].concat(s.textAfter || []).filter(Boolean);
    const sq = 1 + paras.length, sa = sq + (s.quote ? 1 : 0);
    if (s.title) html += '<h2 class="g-title" data-say="0" style="--i:' + i++ + '">' + esc(s.title) + '</h2>';
    if (s.picture && PICTURES[s.picture]) html += '<div class="g-pic" style="--i:' + i++ + '">' + PICTURES[s.picture] + '</div>';
    paras.forEach((p, k) => { html += '<p class="g-p" data-say="' + (1 + k) + '" style="--i:' + i++ + '">' + tpl(p, vars) + '</p>'; });
    if (s.quote) html += '<blockquote class="g-quote" data-say="' + sq + '" style="--i:' + i++ + '">' + esc(s.quote) + '</blockquote>';
    after.forEach((p, k) => { html += '<p class="g-p" data-say="' + (sa + k) + '" style="--i:' + i++ + '">' + tpl(p, vars) + '</p>'; });
    if (s.list) html += '<ul class="g-list" style="--i:' + i++ + '">' + s.list.map((li) => '<li>' + tpl(li, vars) + '</li>').join('') + '</ul>';
    if (s.box) html += '<div class="g-box ' + (s.box.tone || '') + '" style="--i:' + i++ + '">' + s.box.html + '</div>';
    msg.innerHTML = html;
    msg.classList.remove('speaking');
    holdT.forEach(clearTimeout); holdT = [];
    /* Met voorlezen aan: de eerste zin komt meteen, de rest op het moment dat hij klinkt. */
    const follow = reveal && Speech.willSpeak();
    if (follow) {
      const said = $$('[data-say]', msg);
      let at = 1.6;
      said.forEach((el, k) => {
        if (k === 0) return;
        el.classList.add('hold');
        at += 1.2 + (said[k - 1].textContent.length * 0.075) / (Settings.g().rate || 1);
        const n = +el.dataset.say;
        holdT.push(setTimeout(() => release(n), at * 1300));
      });
    }
    const d = (reveal ? Math.min(i, 6) * 0.38 + d0 : 0).toFixed(2) + 's';
    [msg, input, actions].forEach((n) => { n.classList.remove('reveal'); n.style.setProperty('--d', d); n.style.setProperty('--d0', d0 + 's'); });
    void msg.offsetWidth;
    if (reveal) [msg, input, actions].forEach((n) => n.classList.add('reveal'));
    renderInput(s, vars);
    renderActions(s);
    window.scrollTo(0, 0);
    try { msg.focus({ preventScroll: true }); } catch (e) { /* niets */ }
    Speech.say([s.title].concat(paras.map((p) => tplPlain(p, vars)), s.quote ? [s.quote] : [], after.map((p) => tplPlain(p, vars))));
    /* Zonder stem 'spreekt' het lichtje toch even mee terwijl de tekst opkomt. */
    if (!Speech.willSpeak() && typeof Session !== 'undefined' && Session.murmur) Session.murmur(reveal ? Math.min(i, 6) * 0.38 + 0.9 : 0.6);
  }

  function noteHtml(inp) {
    if (!inp.note) return '';
    return '<div class="note"><button type="button" class="link-btn" id="g-note-toggle" aria-expanded="false">+ Kort noteren wat er opkwam</button>' +
      '<input id="g-note" type="text" maxlength="160" autocomplete="off" placeholder="een paar woorden, alleen voor jezelf" hidden></div>';
  }
  function bindNote(box, value) {
    const t = $('#g-note-toggle', box), f = $('#g-note', box);
    if (!t) return;
    t.addEventListener('click', () => { f.hidden = false; t.hidden = true; f.focus(); });
    if (value) { f.value = value; f.hidden = false; t.hidden = true; }
  }
  const noteVal = () => { const f = refs && $('#g-note', refs.input); return f && f.value.trim() ? f.value.trim() : ''; };

  function renderInput(s, vars) {
    const box = refs.input;
    box.innerHTML = '';
    const inp = s.input;
    if (!inp) return;
    switch (inp.type) {
      case 'choices': {
        box.innerHTML = '<div class="choices">' + inp.options.map((o, idx) =>
          '<button type="button" class="choice' + (o.tone ? ' ' + o.tone : '') + '" data-i="' + idx + '"><span class="c-l">' + tpl(o.label, vars) + '</span>' +
          (o.hint ? '<span class="c-h">' + tpl(o.hint, vars) + '</span>' : '') + '</button>').join('') + '</div>' + noteHtml(inp);
        $$('.choice', box).forEach((b) => b.addEventListener('click', (ev) => { if (!tapOk(ev)) return; settle({ action: 'choice', value: inp.options[+b.dataset.i].value, note: noteVal() }); }));
        bindNote(box, inp.noteValue);
        break;
      }
      case 'scale': {
        const min = inp.min ?? 0, max = inp.max ?? 10;
        const v0 = clamp(inp.value ?? Math.round((min + max) / 2), min, max);
        const d = SCALES[inp.kind] || SCALES.sud;
        st.value = v0;
        let ticks = '';
        for (let v = min; v <= max; v++) ticks += '<button type="button" class="tick" data-v="' + v + '" aria-label="' + v + '">' + v + '</button>';
        box.innerHTML = '<div class="scale" data-kind="' + esc(inp.kind || 'sud') + '">' +
          '<div class="scale-top"><output id="g-scale-out" class="scale-val" for="g-scale">' + v0 + '</output><span class="scale-word" id="g-scale-word"></span></div>' +
          '<input id="g-scale" type="range" min="' + min + '" max="' + max + '" step="1" value="' + v0 + '" aria-label="' + esc(d.aria) + '">' +
          '<div class="scale-ticks">' + ticks + '</div>' +
          '<div class="scale-ends"><span>' + esc(d.low) + '</span><span>' + esc(d.high) + '</span></div></div>';
        const r = $('#g-scale', box), out = $('#g-scale-out', box), word = $('#g-scale-word', box);
        /* Bij spanning en storend volgt de zee in de band je cijfer terwijl je schuift. */
        const seaOn = seaKind(inp.kind);
        const upd = (user) => {
          st.value = +r.value;
          out.textContent = r.value;
          word.textContent = d.word(+r.value);
          r.style.setProperty('--fill', (((r.value - min) / (max - min)) * 100).toFixed(1) + '%');
          $$('.tick', box).forEach((t) => t.classList.toggle('on', +t.dataset.v === +r.value));
          if (user && seaOn) Session.sea(+r.value, true);
        };
        r.addEventListener('input', () => upd(true));
        $$('.tick', box).forEach((t) => t.addEventListener('click', () => { r.value = t.dataset.v; upd(true); }));
        upd(!!inp.kept);
        break;
      }
      case 'text': {
        box.innerHTML = (inp.label ? '<label class="f-label" for="g-text">' + esc(inp.label) + '</label>' : '') +
          (inp.multiline
            ? '<textarea id="g-text" rows="3" maxlength="' + (inp.max || 600) + '" placeholder="' + esc(inp.placeholder || '') + '"></textarea>'
            : '<input id="g-text" type="text" autocomplete="off" maxlength="' + (inp.max || 140) + '" placeholder="' + esc(inp.placeholder || '') + '">') +
          (inp.examples
            ? '<div class="ex-chips"><p class="ex-chips-lead">Of tik een voorbeeld aan, en pas het aan als dat nodig is</p>' +
              inp.examples.map((g) => '<h3>' + esc(g.group) + '</h3><div class="chips">' +
                g.items.map((e) => '<button type="button" class="chip sm" data-ex="' + esc(e.id) + '" aria-pressed="' + (e.id === inp.exampleValue) + '">' + esc(e.label) + '</button>').join('') + '</div>').join('') + '</div>'
            : '');
        const f = $('#g-text', box);
        f.value = inp.value || '';
        st.value = f.value;
        st.example = inp.exampleValue || null;
        const exChips = $$('.chip[data-ex]', box);
        f.addEventListener('input', () => {
          st.value = f.value;
          if (!f.value.trim()) { st.example = null; exChips.forEach((x) => x.setAttribute('aria-pressed', 'false')); }
          validate();
        });
        f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !inp.multiline) { e.preventDefault(); primary(); } });
        if (inp.examples) {
          const all = inp.examples.reduce((acc, g) => acc.concat(g.items), []);
          exChips.forEach((b) => b.addEventListener('click', () => {
            const e = all.find((x) => x.id === b.dataset.ex);
            if (!e) return;
            f.value = e.label; st.value = e.label; st.example = e.id;
            exChips.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            validate();
          }));
        }
        break;
      }
      /* 1.7.0: een datum kiezen (wanneer is het zover?) */
      case 'date': {
        box.innerHTML = '<label class="f-label" for="g-date">Datum</label><input id="g-date" type="date" min="' + esc(inp.min || '') + '" value="' + esc(inp.value || '') + '">';
        const f = $('#g-date', box);
        st.value = f.value;
        const upd = () => { st.value = f.value; };
        f.addEventListener('input', upd); f.addEventListener('change', upd);
        break;
      }
      case 'chips': {
        /* Eigen woorden horen in het invulveld, zodat je ze kunt aanpassen of weghalen. */
        const own0 = inp.other ? (inp.value || []).filter((o) => !inp.options.includes(o)).join(', ') : '';
        const sel = new Set((inp.value || []).filter((o) => !inp.other || inp.options.includes(o)));
        const sync = () => {
          const other = $('#g-other', box);
          const arr = Array.from(sel);
          if (other && other.value.trim()) arr.push(other.value.trim());
          st.value = arr;
          validate();
        };
        box.innerHTML = '<div class="chips" role="group">' + inp.options.map((o, idx) =>
          '<button type="button" class="chip" aria-pressed="' + sel.has(o) + '" data-i="' + idx + '">' + esc(o) + '</button>').join('') + '</div>' +
          (inp.other ? '<label class="f-label" for="g-other">Anders, namelijk</label><input id="g-other" type="text" maxlength="60" autocomplete="off" placeholder="' + esc(inp.otherPlaceholder || 'in je eigen woorden') + '">' : '');
        $$('.chip', box).forEach((b) => b.addEventListener('click', () => {
          const o = inp.options[+b.dataset.i];
          if (inp.single) { sel.clear(); $$('.chip', box).forEach((x) => x.setAttribute('aria-pressed', 'false')); }
          if (sel.has(o)) { sel.delete(o); b.setAttribute('aria-pressed', 'false'); } else { sel.add(o); b.setAttribute('aria-pressed', 'true'); }
          sync();
        }));
        const other = $('#g-other', box);
        if (other) { other.value = own0; other.addEventListener('input', sync); }
        sync();
        break;
      }
      case 'cognition': {
        const idx = inp.mode === 'pc' ? 1 : 0;
        let html = '';
        if (inp.suggest) html += '<div class="cog-suggest"><span class="f-label">' + esc(inp.suggestLabel || 'Past bij jouw negatieve gedachte') + '</span><div class="cogs"><button type="button" class="cog" data-t="' + esc(inp.suggest) + '" aria-pressed="false">' + esc(inp.suggest) + '</button></div></div>';
        html += LISTS.cognitions.map((g) => '<div class="cog-group"><h3>' + esc(g.group) + '</h3><div class="cogs">' +
          g.items.map((it) => '<button type="button" class="cog" data-t="' + esc(it[idx]) + '" aria-pressed="false">' + esc(it[idx]) + '</button>').join('') + '</div></div>').join('');
        html += '<label class="f-label" for="g-own">Of in je eigen woorden</label><input id="g-own" type="text" maxlength="90" autocomplete="off" placeholder="' + (inp.mode === 'pc' ? 'bijv. Ik mag het laten rusten' : 'bijv. Ik word niet gezien') + '">';
        box.innerHTML = html;
        const own = $('#g-own', box);
        const mark = (text) => $$('.cog', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === text)));
        $$('.cog', box).forEach((b) => b.addEventListener('click', () => { own.value = ''; st.value = b.dataset.t; mark(b.dataset.t); validate(); }));
        own.addEventListener('input', () => { st.value = own.value.trim(); mark('\u0000'); validate(); });
        own.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); primary(); } });
        if (inp.value) {
          const hit = $$('.cog', box).some((b) => b.dataset.t === inp.value);
          if (hit) mark(inp.value); else own.value = inp.value;
          st.value = inp.value;
        }
        break;
      }
      case 'checklist': {
        st.value = (inp.value || []).slice();
        box.innerHTML = '<div class="checks">' + inp.items.map((it) =>
          '<label class="check" for="chk-' + it.id + '"><input type="checkbox" id="chk-' + it.id + '" value="' + it.id + '"' + (st.value.includes(it.id) ? ' checked' : '') + '><span>' + esc(it.label) + '</span></label>').join('') + '</div>';
        $$('input', box).forEach((c) => c.addEventListener('change', () => { st.value = $$('input:checked', box).map((x) => x.value); }));
        break;
      }
      case 'breath': {
        box.innerHTML = '<div class="breath"><div class="breath-ring" id="g-ring"><span class="breath-word" id="g-bword">Adem rustig</span></div><p class="breath-count" id="g-bcount"></p></div>';
        const token = st.token;
        const ring = $('#g-ring', box), word = $('#g-bword', box), cnt = $('#g-bcount', box);
        const n = inp.breaths || 5, bi = inp.inhale || 4, bo = inp.exhale || 6;
        (async () => {
          await sleep(700);
          for (let b = 1; b <= n; b++) {
            if (st.token !== token) return;
            cnt.textContent = 'Ademhaling ' + b + ' van ' + n;
            word.textContent = 'Adem in';
            ring.style.transitionDuration = bi + 's'; ring.classList.add('in');
            await sleep(bi * 1000);
            if (st.token !== token) return;
            word.textContent = 'Adem uit';
            ring.style.transitionDuration = bo + 's'; ring.classList.remove('in');
            await sleep(bo * 1000);
          }
          if (st.token !== token) return;
          if (inp.auto) settle({ action: 'next', value: null });
          else { word.textContent = 'Goed zo'; cnt.textContent = ''; }
        })();
        break;
      }
      /* 1.6.0: de bergplaats als klein ritueel: kies een fles, kistje of kluis, geef het eventueel een woord,
         doe het dicht en zie het zinken. Verder kan pas als het opgeborgen is. */
      case 'vessel': {
        let kind = 'kist';
        box.innerHTML = '<div class="vessel"><div class="chips v-kinds" role="group" aria-label="Je bergplaats">' +
          VAULT_KINDS.map((k) => '<button type="button" class="chip" data-kind="' + k.id + '" aria-pressed="' + (k.id === kind) + '">' + esc(k.label) + '</button>').join('') + '</div>' +
          '<label class="f-label" for="g-vword">Een woord voor wat erin gaat (mag leeg blijven)</label>' +
          '<input id="g-vword" type="text" maxlength="60" autocomplete="off" placeholder="bijv. het gesprek van vanmiddag" value="' + esc(inp.word || '') + '">' +
          '<canvas class="v-sea" aria-hidden="true" hidden></canvas><p class="v-done" hidden>Opgeborgen. Het ligt veilig onder water, tot jij het weer bovenhaalt.</p>' +
          '<button type="button" class="btn primary sm v-close" id="g-vclose">Dichtdoen en laten zakken</button></div>';
        $$('[data-kind]', box).forEach((b) => b.addEventListener('click', () => {
          kind = b.dataset.kind;
          $$('[data-kind]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        }));
        if (inp.stored) {
          $$('.v-kinds, .f-label, #g-vword, #g-vclose', box).forEach((x) => { x.hidden = true; });
          st.value = inp.stored;
          $('.v-done', box).hidden = false;
          break;
        }
        const token = st.token;
        $('#g-vclose', box).addEventListener('click', (ev) => {
          if (!tapOk(ev)) return;
          const word = $('#g-vword', box).value.trim();
          $$('.v-kinds, .f-label, #g-vword, #g-vclose', box).forEach((x) => { x.hidden = true; });
          const cv = $('.v-sea', box);
          cv.hidden = false;
          playVessel(cv, kind, () => {
            if (st.token !== token) return;
            Vault.add({ kind, word });
            st.value = { kind, word };
            $('.v-done', box).hidden = false;
            validate();
          });
        });
        break;
      }
      /* 1.6.0: je rustige plek samenstellen, met een levend voorbeeld erboven. */
      case 'placeKit': {
        const v0 = inp.value && Array.isArray(inp.value.items) ? inp.value : { items: [], light: 'avond' };
        const sel = new Set(v0.items);
        let light = v0.light || 'avond';
        const sync = () => { st.value = { items: PLACE_ITEMS.map((x) => x.id).filter((id) => sel.has(id)), light }; validate(); };
        box.innerHTML = '<div class="kit"><canvas class="kit-pv" aria-hidden="true"></canvas>' +
          '<div class="chips" role="group" aria-label="Wat hoort bij je plek">' + PLACE_ITEMS.map((o) => '<button type="button" class="chip" data-item="' + o.id + '" aria-pressed="' + sel.has(o.id) + '">' + esc(o.label) + '</button>').join('') + '</div>' +
          '<p class="f-label">Licht</p><div class="chips" role="group" aria-label="Licht">' + PLACE_LIGHTS.map((o) => '<button type="button" class="chip" data-light="' + o.id + '" aria-pressed="' + (o.id === light) + '">' + esc(o.label) + '</button>').join('') + '</div></div>';
        $$('[data-item]', box).forEach((b) => b.addEventListener('click', () => {
          const id = b.dataset.item;
          if (sel.has(id)) sel.delete(id); else sel.add(id);
          b.setAttribute('aria-pressed', String(sel.has(id)));
          sync();
        }));
        $$('[data-light]', box).forEach((b) => b.addEventListener('click', () => {
          light = b.dataset.light;
          $$('[data-light]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          sync();
        }));
        sync();
        const cv = $('.kit-pv', box), token = st.token, t0 = performance.now();
        const paint = (now) => {
          if (st.token !== token || !cv.isConnected) return;
          const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth || 320, H = cv.clientHeight || 110;
          if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
          const g = cv.getContext('2d');
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
          const lt = PLACE_LIGHTS.find((x) => x.id === light) || PLACE_LIGHTS[2], pal = PALETTES[lt.pal];
          paintSky(g, W, H, 0.66, pal); paintWaves(g, W, H, 0.66, pal, 0, 1.01, 0, false); paintHorizon(g, W, H, 0.66, pal);
          paintPlace(g, W * 0.5, H * 0.66, clamp(W / 260, 1.1, 2), st.value, (now - t0) / 1000, light === 'avond' ? 0.45 : light === 'ochtend' ? 0.12 : 0);
          if (!reducedMotion()) requestAnimationFrame(paint);
        };
        requestAnimationFrame(paint);
        break;
      }
      case 'timer': {
        const secs = inp.seconds || 20;
        box.innerHTML = '<div class="timer"><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="t-bg" cx="22" cy="22" r="19"/><circle class="t-fg" cx="22" cy="22" r="19" style="animation-duration:' + secs + 's"/></svg><span id="g-tleft">' + secs + '</span></div>';
        const token = st.token, left = $('#g-tleft', box);
        (async () => {
          for (let s2 = secs - 1; s2 >= 0; s2--) {
            await sleep(1000);
            if (st.token !== token) return;
            left.textContent = s2 > 0 ? String(s2) : '✓';
          }
        })();
        break;
      }
      default: break;
    }
  }

  function renderActions(s) {
    const box = refs.actions;
    box.innerHTML = '';
    const acts = s.actions || [];
    acts.forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ' + (a.kind || 'ghost');
      b.textContent = a.label;
      b.addEventListener('click', (ev) => { if (!tapOk(ev)) return; onAction(a); });
      box.appendChild(b);
    });
    box.hidden = !acts.length;
    validate();
  }
  function collect() {
    const inp = step && step.input;
    if (!inp) return null;
    if (inp.type === 'text' || inp.type === 'cognition') return String(st.value || '').trim();
    return st.value;
  }
  function valid() {
    const inp = step && step.input;
    if (!inp || !(inp.required || inp.type === 'vessel')) return true;
    const v = collect();
    return Array.isArray(v) ? v.length > 0 : v != null && String(v).trim() !== '';
  }
  function validate() {
    const ok = valid();
    $$('.btn.primary', refs.actions).forEach((b) => { b.disabled = !ok; });
  }
  function onAction(a) {
    if (a.kind === 'primary' && !valid()) return;
    const inp = step && step.input;
    if (inp && inp.type === 'scale' && seaKind(inp.kind)) {
      if (a.kind === 'primary') Session.sea(collect()); else Session.seaRevert();
    }
    settle({ action: a.value, value: collect(), note: noteVal(), example: st.example || null });
  }
  function primary() {
    const a = ((step && step.actions) || []).find((x) => x.kind === 'primary');
    if (a) onAction(a);
  }

  return { mount, ask, interrupt, isWaiting: () => !!pending };
})();

const A = {
  next: (label = 'Verder') => ({ label, value: 'next', kind: 'primary' }),
  start: (label = 'Start') => ({ label, value: 'start', kind: 'primary' }),
  back: () => ({ label: 'Vorige', value: 'back', kind: 'ghost' }),
  skip: (label = 'Overslaan') => ({ label, value: 'skip', kind: 'ghost' })
};

/* Elke vraag loopt via ask(): pauze-signalen (even ademen, rustige plek) worden hier
   afgehandeld, daarna wordt dezelfde vraag opnieuw gesteld. Afsluiten gaat door naar de flow. */
async function ask(s) {
  for (;;) {
    try { return await Guide.ask(s); } catch (e) {
      if (!(e instanceof Signal)) throw e;
      if (e.kind === 'breathe') { await miniBreathing(); continue; }
      if (e.kind === 'calmplace') { await miniCalmPlace(); continue; }
      if (e.kind === 'resource') { await miniResource(); continue; }
      if (e.kind === 'again') continue;
      throw e;
    }
  }
}

async function miniBreathing() {
  const prev = Session.getPhase();
  Session.phase('Pauze');
  await ask({
    text: ['Even pauze. Adem rustig in door je neus, en langzaam uit door je mond.', 'Je hoeft nu niets.'],
    input: { type: 'breath', inhale: 4, exhale: 6, breaths: 6 },
    actions: [A.next('Klaar')]
  });
  Session.phase(prev.name, prev.idx);
}

async function miniCalmPlace() {
  const prev = Session.getPhase();
  Session.phase('Pauze');
  const cp = Store.get('calmPlace', null);
  await ask({
    text: cp && cp.place
      ? ['Ga naar je rustige plek: {place}.', cp.word ? 'Zeg in gedachten {word}, en voel hoe de rust terugkomt.' : 'Voel hoe de rust terugkomt.', 'Druk op Start voor een korte, langzame set.']
      : ['Denk aan een plek waar je je rustig voelt, echt of verzonnen. Kijk rond: wat zie je, wat hoor je?', 'Druk op Start voor een korte, langzame set.'],
    vars: cp ? { place: cp.place, word: cp.word } : {},
    actions: [A.start()]
  });
  /* Koos je voor alleen geluid (bijvoorbeeld bij epilepsie), dan geldt dat ook in de pauze. */
  const calm = calmProfile(Session.state);
  await BLS.run({ living: true, profile: calm, cycles: Math.max(6, calm.cycles), instruction: 'Rustig. Voel je plek.', countdown: 0 });
  Session.phase(prev.name, prev.idx);
}
