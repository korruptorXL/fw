/* ---------- Schermen ---------- */

const Journal = {
  all() { const a = Store.get('journal', []); return Array.isArray(a) ? a.filter((e) => e && typeof e === 'object') : []; },
  save(a) { Store.set('journal', a.slice(0, 1000)); },
  add(e) { const a = this.all(); a.unshift(e); this.save(a); },
  update(id, patch) {
    const a = this.all();
    const i = a.findIndex((x) => x.id === id);
    if (i >= 0) { a[i] = Object.assign({}, a[i], patch); this.save(a); }
  },
  remove(id) { this.save(this.all().filter((x) => x.id !== id)); },
  clear() { this.save([]); },
  lastEmdr() { return this.all().find((e) => e.kind === 'emdr' && e.label) || null; }
};

const App = {
  view: null,
  preview: null,
  go(name, params = {}) {
    /* Vloeiende overgang tussen schermen (waar de browser het kan), behalve bij minder beweging. */
    if (!params._vt && document.startViewTransition && livingOn() && this.view && this.view !== 'session' && this.view !== name) {
      try {
        /* De overgang begint pas een tel later. Is er intussen een sessie gestart, dan mag dit scherm die niet wegvegen. */
        const vt = document.startViewTransition(() => { if (!Session.isOpen()) this.go(name, Object.assign({}, params, { _vt: true })); });
        ['ready', 'finished', 'updateCallbackDone'].forEach((k) => { if (vt[k] && vt[k].catch) vt[k].catch(() => { /* overgeslagen */ }); });
        return;
      } catch (e) { /* gewoon doorgaan */ }
    }
    if (this.preview) { this.preview.stop(); this.preview = null; }
    HomeSound.leave();
    Speech.stop();
    const root = $('#app');
    /* Waar je vandaan komt, voor schermen met een knop terug. */
    if (this.view !== name) this.from = this.view;
    this.view = name;
    if (name === 'disclaimer') renderDisclaimer(root, params);
    else if (name === 'calm') renderCalmMenu(root);
    else if (name === 'settings') renderSettings(root, params);
    else if (name === 'journal') renderJournal(root);
    else if (name === 'help') renderHelp(root);
    else if (name === 'examples') renderExamples(root);
    else if (name === 'overview') renderOverview(root, params);
    else { this.view = 'home'; renderHome(root); }
    window.scrollTo(0, 0);
  }
};

const Session = (() => {
  let kind = null, ph = { name: '', idx: null }, isOpen = false;
  /* lit: licht vanuit het verloop (warm, nacht); tens: laatst gegeven spanning, en wat de zee nu laat zien */
  let lit = { w: 0, n: 0 }, tens = { v: null, shown: null }, band = null, quickT = 0;
  /* closing: je bent al aan het afsluiten; audioOnly: deze sessie geen beeld */
  const state = { closing: false, audioOnly: false };
  function open({ kind: k }) {
    kind = k;
    state.closing = false; state.audioOnly = false;
    isOpen = true;
    if (App.preview) { App.preview.stop(); App.preview = null; }
    HomeSound.leave();
    App.view = 'session';
    const root = $('#app');
    root.innerHTML =
      '<section class="session" data-kind="' + k + '">' +
      '<div class="s-scene"><div class="s-sky-warm" aria-hidden="true"></div><div class="s-sky-night" aria-hidden="true"></div><div class="s-top">' +
      '<button type="button" class="icon-btn" id="s-close" aria-label="Sluiten">' + ICON.close + '</button>' +
      '<div class="s-phase"><span id="s-phase-name"></span><span class="s-dots" id="s-dots"></span></div>' +
      '<button type="button" class="icon-btn" id="s-voice" aria-pressed="false" aria-label="Voorlezen"></button>' +
      (k === 'emdr' ? '<button type="button" class="pill" id="s-pause">' + ICON.pause + '<span>Pauze</span></button>' : '') +
      '</div><div class="s-horizon" aria-hidden="true"><i class="s-sun"><i class="s-orb"></i></i></div><canvas class="s-sea" aria-hidden="true"></canvas></div>' +
      '<div class="s-body"><div class="g-msg" tabindex="-1" aria-live="polite"></div><div class="g-input"></div></div>' +
      '<div class="s-actions"></div></section>';
    Guide.mount({ msg: $('.g-msg', root), input: $('.g-input', root), actions: $('.s-actions', root) });
    $('#s-close').addEventListener('click', onClose);
    $('#s-voice').addEventListener('click', toggleVoice);
    const pb = $('#s-pause');
    if (pb) pb.addEventListener('click', onPause);
    syncVoice();
    WakeLock.on();
    if (band) band.destroy();
    band = new SeaBand($('.s-sea', root));
    startGlow();
    tens = { v: null, shown: null };
    light(k === 'calm' ? 0.35 : 0, 0);
  }
  /* Spanning als zeegang: 0 is spiegelglad, 10 is storm. Zonder cijfer: een lichte bries. */
  const stormOf = (v) => (v == null ? 0.3 : clamp(v / 10, 0, 1));
  /* De band tekenen uit het licht van het verloop en de spanning. Een laag cijfer maakt het
     ook warmer; storm dempt de zon en het warme licht. */
  function paint() {
    const sc = $('.s-scene');
    if (!sc) return;
    const v = tens.shown, storm = stormOf(v);
    const sk = clamp((storm - 0.3) / 0.7, 0, 1);
    const calm = v == null ? 0 : 0.5 * Math.pow(1 - clamp(v / 10, 0, 1), 2);
    const w = clamp(Math.max(lit.w, calm), 0, 1) * (1 - 0.65 * sk), n = lit.n;
    const warm = $('.s-sky-warm', sc), night = $('.s-sky-night', sc), sun = $('.s-sun', sc), hz = $('.s-horizon', sc);
    if (warm) warm.style.opacity = w.toFixed(3);
    if (night) night.style.opacity = n.toFixed(3);
    sc.classList.toggle('is-night', n > 0.5);
    if (sun) {
      sun.style.setProperty('--w', w.toFixed(3));
      sun.style.transform = 'translate(-50%, calc(-50% - ' + (w * 7).toFixed(1) + 'px)) scale(' + (1 + w * 0.55).toFixed(3) + ')';
      sun.style.opacity = (1 - 0.72 * sk).toFixed(3);
    }
    if (hz) hz.style.opacity = (1 - 0.5 * sk).toFixed(3);
    sc.dataset.sea = v == null ? '' : String(v);
    sc.dataset.seaSaved = tens.v == null ? '' : String(tens.v);
    if (band) band.set({ storm, warm: w, night: n });
  }
  /* Licht in de band: w = hoe warm en helder (spanning zakt), n = nacht (rustig afsluiten). */
  function light(w, n) {
    lit = { w: clamp(w || 0, 0, 1), n: clamp(n || 0, 0, 1) };
    paint();
  }
  /* Spanning doorgeven aan de zee: tijdens het schuiven als voorproefje, na Verder vast. */
  function sea(v, preview) {
    const val = v == null || v === '' || Number.isNaN(+v) ? null : clamp(Math.round(+v), 0, 10);
    if (preview) { tens.shown = val; quick(); } else { tens.v = val; tens.shown = val; }
    paint();
  }
  /* Terug of overslaan: de zee gaat terug naar het laatst gegeven cijfer. */
  function seaRevert() {
    if (tens.shown === tens.v) return;
    tens.shown = tens.v;
    quick();
    paint();
  }
  /* Tijdens het schuiven volgt het licht sneller dan bij de rustige overgangen van het verloop. */
  function quick() {
    const sc = $('.s-scene');
    if (!sc) return;
    sc.classList.add('s-follow');
    clearTimeout(quickT);
    quickT = setTimeout(() => { const s2 = $('.s-scene'); if (s2) s2.classList.remove('s-follow'); }, 1800);
  }
  function phaseFn(name, idx) {
    ph = { name: name || '', idx: idx == null ? null : idx };
    const n = $('#s-phase-name');
    if (n) n.textContent = ph.name;
    /* 1.7.0: het bootje in de band vaart een stuk verder (of terug); bij een pauze blijft het waar het is. */
    if (kind === 'emdr' && ph.idx != null && band) band.sail(ph.idx, placeScene());
    const d = $('#s-dots');
    if (!d) return;
    if (kind !== 'emdr' || ph.idx == null) { d.innerHTML = ''; d.removeAttribute('aria-label'); return; }
    d.innerHTML = PH.map((p, i) => '<i class="' + (i < ph.idx ? 'done' : i === ph.idx ? 'now' : '') + '"></i>').join('');
    d.setAttribute('role', 'img');
    d.setAttribute('aria-label', 'Stap ' + (ph.idx + 1) + ' van ' + PH.length);
  }
  function syncVoice() {
    const b = $('#s-voice');
    if (!b) return;
    const on = !!Settings.g().speech;
    b.innerHTML = on ? ICON.sound : ICON.mute;
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Voorlezen staat aan' : 'Voorlezen staat uit');
    b.hidden = !Speech.ok;
  }
  function toggleVoice() {
    const g = Settings.g();
    g.speech = !g.speech;
    Settings.save();
    syncVoice();
    if (g.speech) {
      Speech.unlock();
      const m = $('.g-msg');
      if (m) Speech.say(m.innerText.split(/\n+/), true);
    } else Speech.stop();
  }
  async function onClose() {
    if (BLS.isRunning()) return;
    if (kind === 'emdr') {
      const v = await Sheet.open(state.closing ? {
        title: 'Je bent al aan het afsluiten',
        text: 'Nog een paar korte stappen, dan ben je klaar.',
        options: [{ label: 'Verder met afsluiten', value: null, kind: 'primary' }, { label: 'Direct stoppen', value: 'exit' }]
      } : {
        title: 'Wil je stoppen?',
        text: 'Zorgvuldig afsluiten helpt om de rest te laten rusten. Dat duurt een paar minuten.',
        options: [{ label: 'Zorgvuldig afsluiten', value: 'careful', kind: 'primary' }, { label: 'Direct stoppen', value: 'exit' }, { label: 'Toch doorgaan', value: null }]
      });
      if (v === 'careful') Guide.interrupt('close-careful');
      else if (v === 'exit') Guide.interrupt('exit');
    } else {
      const v = await Sheet.open({ title: 'Oefening stoppen?', options: [{ label: 'Stoppen', value: 'exit', kind: 'primary' }, { label: 'Doorgaan', value: null }] });
      if (v === 'exit') Guide.interrupt('exit');
    }
  }
  async function onPause() {
    if (BLS.isRunning()) return;
    const v = await Sheet.open({
      title: 'Pauze', text: 'Wat heb je nodig?',
      options: [
        { label: 'Even ademen', value: 'breathe' }, { label: 'Naar mijn rustige plek', value: 'calmplace' },
        ...(Resources.has() ? [{ label: 'Even bij mijn krachtbron', value: 'resource' }] : []),
        { label: 'Hulp en crisisnummers', value: 'help' }, { label: 'Afsluiten voor nu', value: 'careful' },
        { label: 'Verder', value: null, kind: 'primary' }
      ].filter((o) => o.value !== 'careful' || !state.closing)
    });
    if (v === 'help') {
      await Sheet.open({ title: 'Hulp', html: '<div class="g-box crisis">' + CRISIS_HTML + '</div>', options: [{ label: 'Terug', value: null, kind: 'primary' }] });
      return;
    }
    if (v === 'careful') { Guide.interrupt('close-careful'); return; }
    if (v) Guide.interrupt(v);
  }
  /* Het lichtje boven het gesprek is de begeleider: het licht op in het ritme van de stem,
     en zonder stem kort en zacht terwijl nieuwe tekst opkomt. */
  let glowRaf = 0, glowV = 0, murmurUntil = 0, murmurFrom = 0, shown = '';
  function startGlow() {
    cancelAnimationFrame(glowRaf);
    glowV = 0; shown = '';
    if (!livingOn()) return;
    const sc = $('.s-scene');
    const loop = (now) => {
      if (!sc.isConnected) return;
      glowRaf = requestAnimationFrame(loop);
      if (document.hidden || BLS.isRunning()) return;
      let target = Speech.level();
      if (now < murmurUntil) {
        const u = (now - murmurFrom) / (murmurUntil - murmurFrom);
        target = Math.max(target, Math.sin(Math.PI * u) * (0.35 + 0.15 * Math.sin(now / 160)));
      }
      const k = target > glowV ? 0.35 : 0.08;
      glowV += (target - glowV) * k;
      if (glowV < 0.004) glowV = 0;
      const css = glowV.toFixed(2);
      if (css !== shown) { shown = css; sc.style.setProperty('--v', css); }
    };
    glowRaf = requestAnimationFrame(loop);
  }
  function murmur(sec) { const now = performance.now(); murmurFrom = now; murmurUntil = now + sec * 1000; }
  function voice(on) { const sc = $('.s-scene'); if (sc) sc.classList.toggle('s-speaking', !!on); }
  function end() {
    Speech.stop(); Sheet.close(null); WakeLock.off(); kind = null; isOpen = false;
    cancelAnimationFrame(glowRaf);
    if (band) { band.destroy(); band = null; }
    clearTimeout(quickT);
  }
  return {
    state, open, phase: phaseFn, getPhase: () => Object.assign({}, ph), end, isOpen: () => isOpen, light, sea, seaRevert, murmur, voice,
    seaState: () => ({ v: tens.v, shown: tens.shown, band: band ? band.state() : null })
  };
})();

/* ---------- Beginscherm ---------- */
/* ---------- 1.4.0: terugblik na een dag en na een week ----------
   Na een afgeronde sessie vraagt het beginscherm de volgende dag, en na een week, hoe storend het voorval nu is.
   Studies meten het effect ook pas bij de follow-up; is het weer opgelopen, dan stelt Deining een vervolgsessie voor. */
const FollowUp = {
  later: new Set(),
  dayStart(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); },
  due(now = Date.now()) {
    const all = Journal.all(), roots = new Map();
    /* Werkte je later nog een keer aan hetzelfde voorval, dan hoort de terugblik bij die laatste sessie. */
    all.forEach((e) => { if (e.kind === 'emdr' && e.status === 'afgerond' && e.root) roots.set(e.root, Math.max(roots.get(e.root) || 0, e.startedAt || 0)); });
    for (const e of all) {
      if (e.kind !== 'emdr' || e.status !== 'afgerond' || !e.endedAt) continue;
      if ((roots.get(e.root || e.id) || 0) > (e.startedAt || 0)) continue;
      /* 1.7.0: is het moment van een flashforward geweest, dan vraagt de terugblik daarnaar in plaats van naar het beeld. */
      if (e.eventHow != null || (isDayKey(e.eventAt) && dayKey(now) > e.eventAt)) continue;
      const age = now - e.endedAt, week = parkDay(7, e.endedAt);
      if (age > 30 * 86400000) continue;
      if (this.later.has(e.id)) continue;
      /* 1.8.0: per dag geteld, zodat een seintje in je agenda en de vraag op dezelfde dag vallen. */
      if (e.fu7 == null && now >= week) return { e, kind: 'week' };
      if (e.fu1 == null && e.fu7 == null && now < week && this.dayStart(now) > this.dayStart(e.endedAt)) return { e, kind: 'day' };
    }
    return null;
  },
  save(d, v) {
    const patch = d.kind === 'week' ? { fu7: v, fu7At: Date.now() } : { fu1: v, fu1At: Date.now() };
    if (d.kind === 'week' && d.e.fu1 == null) patch.fu1 = -1;
    Journal.update(d.e.id, patch);
  }
};
function followUpHtml(d) {
  const ago = d.kind === 'week' ? 'Een week geleden' : FollowUp.dayStart(Date.now()) - FollowUp.dayStart(d.e.endedAt) <= 86400000 ? 'Gisteren' : 'Een paar dagen geleden';
  return '<section class="fu" id="fu" aria-labelledby="fu-h"><h3 id="fu-h">Terugblik</h3>' +
    '<p>' + ago + ' werkte je aan ' + esc(d.e.label || 'een voorval') + '. Denk daar even aan. Hoe storend is het nu, van 0 tot 10?</p>' +
    '<div class="ticks" role="group" aria-label="Hoe storend, van 0 tot 10">' + Array.from({ length: 11 }, (_, i) => '<button type="button" data-fu="' + i + '">' + i + '</button>').join('') + '</div>' +
    '<div class="fu-row"><button type="button" class="link-btn" data-fu-later>Nu niet</button><button type="button" class="link-btn" data-fu-never>Niet meer vragen</button></div></section>';
}
function bindFollowUp(root, d) {
  const box = $('#fu', root);
  if (!box) return;
  box.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.fuLater != null) { FollowUp.later.add(d.e.id); box.remove(); return; }
    if (b.dataset.fuNever != null) { Journal.update(d.e.id, { fu1: d.e.fu1 ?? -1, fu7: -1 }); box.remove(); return; }
    if (b.dataset.fu != null) {
      const v = +b.dataset.fu, end = d.e.sudEnd ?? 0;
      FollowUp.save(d, v);
      if (v >= 2 && v > end) {
        box.innerHTML = '<h3>Terugblik</h3><p>Het is weer wat opgelopen: aan het eind was het een ' + end + ', nu een ' + v + '. Dat komt voor. Een vervolgsessie helpt vaak om het af te maken.</p>' +
          '<div class="fu-row"><button type="button" class="btn primary sm" data-fu-go>Verder met dit voorval</button><button type="button" class="btn ghost sm" data-fu-later>Later</button></div>';
        const go = $('[data-fu-go]', box);
        go.addEventListener('click', () => {
          if (!Store.get('accepted', null)) { App.go('disclaimer', { first: true }); return; }
          runProtocol({ followUp: { id: d.e.id, value: v } });
        });
      } else {
        box.innerHTML = '<h3>Terugblik</h3><p>' + (v <= end && v <= 2 ? 'Fijn: het is rustig gebleven. ' : v < end ? 'Het is verder gezakt. ' : 'Het is ongeveer gebleven waar het was. ') + 'Aan het eind was het een ' + end + ', nu een ' + v + '. Het staat in je logboek.</p>';
      }
      /* 1.7.0: na de terugblik van een week ook de kleine stap in het echt. */
      const st = d.kind === 'week' && !$('#rl') ? RealLife.due() : null;
      if (st && st.kind === 'step' && st.e.id === d.e.id) { box.insertAdjacentHTML('afterend', realLifeHtml(st)); bindRealLife(box.parentElement, st); }
    }
  });
}

const HOME_PROFILE = Object.assign({}, PROFILE_DEFAULTS.calm, { bpm: 24, size: 24, glow: 85, shape: 'glow', color: '#ffd7a6', width: 64, trail: false, edgePause: 500, bg: 'sea', mode: 'ball', path: 'horizontal', offsetY: 0 });

function renderHome(root) {
  const last = Journal.lastEmdr();
  /* Hooguit één vraag tegelijk: eerst hoe het moment zelf ging, dan de terugblik, dan de kleine stap. */
  const rl0 = RealLife.due();
  const fu = rl0 && rl0.kind === 'event' ? null : FollowUp.due();
  const rl = fu ? null : rl0;
  /* 1.8.0: iets wat je eerder neerlegde; ook dat is die ene vraag. */
  const pk = rl || fu ? null : Parked.due();
  const wt = Watch.open();
  const lastLine = last
    ? '<span class="m-last">Vorige keer: ' + esc(last.label) + (last.sudStart != null ? ', spanning ' + last.sudStart + ' naar ' + (last.sudEnd ?? '?') : '') + '</span>'
    : '';
  root.innerHTML =
    '<section class="home">' +
    '<header class="home-scene"><canvas id="home-canvas" aria-hidden="true"></canvas>' +
    '<div class="home-head"><div class="brand"><h1>Deining</h1><p>Rust en verwerking met bilaterale stimulatie</p>' + poweredBy('in-sky') + '</div>' +
    '<nav class="home-tools" aria-label="Menu">' +
    '<button type="button" class="tool" data-go="journal" aria-label="Logboek">' + ICON.book + '<span>Logboek</span></button>' +
    '<button type="button" class="tool" data-go="settings" aria-label="Instellingen">' + ICON.sliders + '<span>Instellingen</span></button>' +
    '<button type="button" class="tool" data-go="help" aria-label="Hulp">' + ICON.buoy + '<span>Hulp</span></button>' +
    HomeSound.html() +
    '</nav></div></header>' +
    '<div class="wrap modules">' +
    '<button type="button" class="module" data-go="calm"><span class="m-ico">' + ICON.wave + '</span><h2>Tot rust komen</h2>' +
    '<p>Bij overprikkeling of na een drukke werkdag. Bewegend licht, tonen links en rechts, de vlinderknuffel en meer.</p>' +
    '<span class="m-meta">' + CALM.length + ' oefeningen, 1 tot 15 minuten</span><span class="m-go">' + ICON.chevron + '</span></button>' +
    '<button type="button" class="module emdr" data-start="emdr"><span class="m-ico">' + ICON.lights + '</span><h2>Een klein voorval verwerken</h2>' +
    '<p>Zelf-EMDR voor iets kleins, zoals een vervelend gesprek met een patiënt of collega. Ook voor iets waar je tegen opziet, met flashforward.</p>' +
    '<span class="m-meta">Stap voor stap, 20 tot 45 minuten</span>' + lastLine + '<span class="m-go">' + ICON.chevron + '</span></button>' +
    '</div>' +
    '<p class="wrap modules-note">Twijfel je of iets klein genoeg is om zelf te verwerken? <button type="button" class="link-btn" data-go="examples">Bekijk voorbeelden</button></p>' +
    parkHtml() +
    (pk ? '<div class="wrap">' + parkAskHtml(pk) + '</div>' : '') +
    (rl ? '<div class="wrap">' + realLifeHtml(rl) + '</div>' : '') +
    (fu ? '<div class="wrap">' + followUpHtml(fu) + '</div>' : '') +
    (wt ? '<div class="wrap">' + watchHtml(wt, true) + '</div>' : '') +
    vaultHomeHtml() +
    '<div class="wrap quick"><h3>Meteen beginnen</h3><div class="quick-row">' +
    '<button type="button" class="qbtn" data-calm="vlinder">Vlinderknuffel<span>3 minuten tikken</span></button>' +
    '<button type="button" class="qbtn" data-calm="prikkels">Overprikkeld<span>ogen dicht, tonen</span></button>' +
    '<button type="button" class="qbtn" data-calm="werkdag">Werkdag afsluiten<span>6 minuten</span></button>' +
    (Resources.has() ? '<button type="button" class="qbtn" data-calm="oproep">Krachtbron oproepen<span>1 minuut, voor een lastig moment</span></button>' : '') +
    '</div></div>' +
    '<footer class="wrap foot"><p>Deining is geen therapie, en niet bedoeld voor trauma, jeugdtrauma of suïcidale gedachten. <button type="button" class="link-btn" data-go="disclaimer">Lees waarom</button></p>' +
    '<p>Denk je aan zelfmoord? Bel 113 of gratis 0800-0113. In België: 1813.</p></footer>' +
    '</section>';
  /* 1.6.0: de lucht volgt de echte zon en maan; je rustige plek staat aan de horizon. */
  const sky = Sky.at();
  const prof = Object.assign({}, HOME_PROFILE, { color: sky.orb, glow: sky.stars ? 60 : HOME_PROFILE.glow });
  if (fu) bindFollowUp(root, fu);
  if (rl) bindRealLife(root, rl);
  if (wt) bindWatch(root, wt);
  bindVaultHome(root);
  App.asked = !!(rl || fu || pk);
  bindPark(root);
  if (pk) bindParkAsk(root, pk);
  App.preview = startPreview($('#home-canvas'), prof, { horizon: 0.63, living: livingOn(), birds: livingOn(), palette: 'live', place: placeScene(), residents: livingOn() });
  $('#home-canvas').dataset.sky = Sky.word(sky);
  bindSea($('.home-scene', root), App.preview);
  HomeSound.enter(root, App.preview.renderer);
}

/* ---------- Tot rust komen: overzicht ---------- */
function renderCalmMenu(root) {
  const cp = Store.get('calmPlace', null);
  root.innerHTML =
    '<section class="page calm-menu">' +
    '<header class="page-head wrap"><button type="button" class="back" data-go="home">' + ICON.back + '<span>Terug</span></button>' +
    '<h1>Tot rust komen</h1><p>Kies wat nu past. Alle oefeningen werken met langzame, rustige stimulatie. Je kunt licht, tonen en tempo aanpassen bij <button type="button" class="link-btn" data-go="settings" data-tab="calm">Instellingen</button>.</p></header>' +
    '<div class="wrap ex-grid">' +
    CALM.map((e) => '<button type="button" class="ex" data-calm="' + e.id + '"><span class="ex-ico">' + EX_ICON[e.id] + '</span><span class="ex-t">' + esc(e.name) + '</span><span class="ex-d">' + esc(e.desc) + '</span><span class="ex-m">' + esc(e.mins) + '</span>' + (EVIDENCE[e.id] ? evLabel(EVIDENCE[e.id].level) : '') + '</button>').join('') +
    '</div>' +
    (cp && cp.place ? '<p class="wrap calm-note">Je rustige plek: ' + esc(cp.place) + (cp.word ? ', met het woord ' + esc(cp.word) : '') + '.</p>' : '') +
    evListHtml(CALM.map((e) => [e.id, e.name])) +
    '</section>';
}

/* ---------- Instellingen ---------- */
function ctlSeg(key, label, opts, p) {
  return '<div class="ctl" data-for="' + key + '"><span class="ctl-label">' + esc(label) + '</span><div class="seg" role="group" aria-label="' + esc(label) + '">' +
    opts.map(([v, l]) => '<button type="button" data-key="' + key + '" data-val="' + esc(String(v)) + '" aria-pressed="' + (String(p[key]) === String(v)) + '">' + esc(l) + '</button>').join('') + '</div></div>';
}
function ctlRange(key, label, min, max, step, p, fmt) {
  return '<div class="ctl" data-for="' + key + '"><label class="ctl-label" for="set-' + key + '"><span>' + esc(label) + '</span><b id="out-' + key + '">' + esc(fmt(p[key])) + '</b></label>' +
    '<input type="range" id="set-' + key + '" data-key="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + p[key] + '"></div>';
}
function ctlToggle(key, label, p) {
  return '<div class="ctl row" data-for="' + key + '"><span class="ctl-label" id="lbl-' + key + '">' + esc(label) + '</span><button type="button" class="switch" role="switch" data-switch="' + key + '" aria-checked="' + !!p[key] + '" aria-labelledby="lbl-' + key + '"><i></i></button></div>';
}
function ctlColor(p) {
  return '<div class="ctl" data-for="color"><span class="ctl-label">Kleur</span><div class="swatches">' +
    COLORS.map((c) => '<button type="button" class="sw" data-key="color" data-val="' + c + '" style="--c:' + c + '" aria-pressed="' + (p.color === c) + '" aria-label="Kleur ' + (COLOR_NAMES[c] || c) + '"></button>').join('') +
    '<label class="sw-custom" title="Eigen kleur"><input type="color" id="set-color" data-key="color" value="' + esc(p.color) + '" aria-label="Eigen kleur"></label></div></div>';
}
const FMT = {
  size: (v) => v + ' px', glow: (v) => v + '%', width: (v) => v + '%',
  offsetY: (v) => (+v === 0 ? (EN ? 'centre' : 'midden') : v < 0 ? (EN ? 'higher' : 'hoger') : (EN ? 'lower' : 'lager')),
  edgePause: (v) => (+v === 0 ? (EN ? 'none' : 'geen') : v + ' ms'), brightness: (v) => v + '%',
  pitch: (v) => v + ' Hz', length: (v) => v + ' ms', volume: (v) => v + '%', stereo: (v) => v + '%',
  ambientVolume: (v) => v + '%', hapticMs: (v) => v + ' ms'
};

function renderSettings(root, params) {
  const tab = params.tab || 'process';
  root.innerHTML =
    '<section class="page settings">' +
    '<header class="page-head wrap"><button type="button" class="back" data-go="home">' + ICON.back + '<span>Terug</span></button><h1>Instellingen</h1>' +
    '<p>Stel licht, geluid en tempo in voor elk van de twee onderdelen. Alles wordt alleen op dit apparaat bewaard.</p></header>' +
    '<div class="wrap"><div class="set-tabs" role="tablist" aria-label="Onderdelen">' +
    [['calm', 'Tot rust komen'], ['process', 'Verwerken'], ['general', 'Algemeen']].map(([id, l]) =>
      '<button type="button" role="tab" id="tab-' + id + '" data-tab-sel="' + id + '" aria-controls="set-body" aria-selected="' + (tab === id) + '">' + l + '</button>').join('') +
    '</div></div><div class="wrap set-body" id="set-body" role="tabpanel"></div></section>';
  $$('[data-tab-sel]', root).forEach((b) => b.addEventListener('click', () => {
    if (App.preview) { App.preview.stop(); App.preview = null; }
    $$('[data-tab-sel]', root).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    showTab(b.dataset.tabSel);
  }));
  showTab(tab);
}

function showTab(tab) {
  const body = $('#set-body');
  if (tab === 'general') renderGeneral(body); else renderProfile(body, tab);
}

function renderProfile(body, name) {
  const p = Settings.p(name);
  const presets = PRESETS[name];
  body.innerHTML =
    '<div class="set-grid">' +
    '<div class="set-preview"><div class="pv"><canvas id="pv-canvas" aria-label="Voorbeeld van de stimulatie" role="img"></canvas></div>' +
    '<div class="pv-bar"><span id="pv-info"></span><button type="button" class="btn primary sm" id="pv-try">Probeer een set</button></div></div>' +
    '<div class="set-controls">' +
    '<section class="set-sec"><h2>Voorinstellingen</h2><div class="presets">' +
    presets.map((x, i) => '<button type="button" class="preset" data-preset="' + i + '"><b>' + esc(x.name) + '</b><span>' + esc(x.desc) + '</span></button>').join('') + '</div></section>' +
    '<section class="set-sec"><h2>' + (EN ? 'Visuals' : 'Beeld') + '</h2>' +
    ctlSeg('mode', 'Weergave', OPT.mode, p) + ctlSeg('shape', 'Vorm', OPT.shape, p) + ctlColor(p) +
    ctlRange('size', 'Grootte', 16, 120, 2, p, FMT.size) + ctlRange('glow', 'Gloed', 0, 100, 5, p, FMT.glow) +
    ctlSeg('path', 'Pad', OPT.path, p) + ctlSeg('motion', 'Beweging', OPT.motion, p) +
    ctlRange('width', 'Breedte van de beweging', 40, 100, 2, p, FMT.width) + ctlRange('offsetY', 'Hoogte op het scherm', -60, 60, 5, p, FMT.offsetY) +
    ctlRange('edgePause', 'Even stil aan de zijkant', 0, 400, 20, p, FMT.edgePause) + ctlToggle('trail', 'Spoor achter het licht', p) +
    ctlSeg('bg', 'Achtergrond', OPT.bg, p) + ctlRange('brightness', 'Helderheid van de lichtjes', 30, 100, 5, p, FMT.brightness) +
    '</section>' +
    '<section class="set-sec"><h2>Geluid</h2>' + ctlToggle('soundOn', 'Geluid aan', p) + ctlSeg('sound', 'Klank', OPT.sound, p) +
    ctlRange('pitch', 'Toonhoogte', 60, 1200, 10, p, FMT.pitch) + ctlRange('length', 'Lengte van de toon', 30, 400, 10, p, FMT.length) +
    ctlRange('volume', 'Volume', 0, 100, 5, p, FMT.volume) + ctlRange('stereo', 'Links en rechts uit elkaar', 30, 100, 5, p, FMT.stereo) +
    '<div class="ctl"><button type="button" class="btn ghost sm" id="test-lr">Test links en rechts</button><p class="hint">Met een koptelefoon hoor je de tonen echt links en rechts.</p></div>' +
    ctlSeg('ambient', 'Achtergrondgeluid', OPT.ambient, p) + ctlRange('ambientVolume', 'Volume achtergrond', 0, 100, 5, p, FMT.ambientVolume) +
    '</section>' +
    '<section class="set-sec"><h2>Tempo en set</h2>' +
    ctlRange('bpm', 'Tempo', 20, 240, 2, p, (v) => v + ' per minuut, ' + bpmZone(+v)) +
    '<p class="hint">Hoe vaak per minuut het licht een kant raakt. Rustig (tot 75) is fijn om te ontspannen, standaard (75 tot 135) voor verwerken.</p>' +
    ctlRange('cycles', 'Setlengte', 4, 80, 1, p, (v) => v + ' keer heen en weer, ' + setSeconds(p, +v) + ' s') +
    (name === 'process' ? '<p class="hint">De helpende gedachte versterk je op ditzelfde tempo, maar kort: ongeveer ' + PC_SECONDS + ' seconden, zonder aftellen. Het toekomstfilmpje en het prettige gevoel gaan vanzelf ongeveer half zo snel, en ook kort: ' + INSTALL_CYCLES + ' of ' + FUTURE_PASSES / 2 + ' keer heen en weer. Zo blijven ze helder.</p>' : '') +
    ctlSeg('countdown', 'Aftellen voor een set', OPT.countdown, p) + ctlToggle('fade', 'Zacht beginnen en eindigen', p) +
    '</section>' +
    (name === 'process'
      ? '<section class="set-sec"><h2>Het werkgeheugen meer belasten</h2>' +
        ctlToggle('toneTask', 'Extra taak bij alleen geluid', p) +
        '<p class="hint">Zonder beeld klinkt af en toe een toon hoger dan de rest. Tik dan op het scherm of op de spatiebalk. Alleen tonen horen belast je werkgeheugen minder dan het licht volgen, en werkt daardoor minder sterk. Met een taak erbij komt het dichter bij het effect van oogbewegingen. ' + evLabel('enig') + '</p>' +
        ctlToggle('emdr2', 'Sets in EMDR 2.0-stijl', p) +
        '<p class="hint">Elke set duurt 30 seconden, en vlak ervoor haal je het naarste moment extra scherp voor je. In een studie met 62 deelnemers gaf dat even veel effect met minder sets, maar niet in minder tijd. Een studie met patiënten loopt nog. ' + evLabel('weinig') + '</p>' +
        '</section>'
      : '') +
    (window.deiningNative ? '' : '<section class="set-sec"><h2>Trillen</h2>' + ctlToggle('haptic', 'Trillen bij elke tik', p) +
    (Haptics.supported ? '' : '<p class="hint">Deze browser kan niet trillen. Op Android werkt het meestal wel.</p>') +
    ctlRange('hapticMs', 'Sterkte', 10, 80, 5, p, FMT.hapticMs) + '</section>') +
    '<div class="set-foot"><button type="button" class="btn ghost" id="reset-profile">Dit onderdeel terugzetten</button></div>' +
    '</div></div>';

  const pv = startPreview($('#pv-canvas'), p, { horizon: 0.5, living: name === 'calm' && livingOn(), sparkle: livingOn() });
  App.preview = pv;
  const info = () => {
    $('#pv-info').textContent = p.bpm + ' per minuut, ' + p.cycles + ' keer heen en weer';
    const m = p.mode;
    const show = (k, on) => { const el = $('.ctl[data-for="' + k + '"]', body); if (el) el.hidden = !on; };
    show('shape', m === 'ball'); show('size', m !== 'lightbar' && m !== 'none'); show('glow', m === 'ball');
    show('path', m === 'ball'); show('trail', m === 'ball'); show('edgePause', m !== 'none');
    show('brightness', m === 'lightbar' || m === 'twolights'); show('offsetY', m !== 'none'); show('width', m !== 'none');
    show('color', true); show('pitch', p.sound !== 'click' && p.sound !== 'puff'); show('length', p.sound !== 'sweep' && p.sound !== 'click');
    show('ambientVolume', p.ambient !== 'none'); show('hapticMs', !!p.haptic);
  };
  const apply = () => { Settings.save(); pv.update(p); info(); };
  info();

  body.onchange = null;
  body.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || !body.contains(b)) return;
    if (b.dataset.key && b.dataset.val != null) {
      const key = b.dataset.key;
      const raw = b.dataset.val;
      p[key] = typeof PROFILE_DEFAULTS[name][key] === 'number' ? +raw : raw;
      $$('[data-key="' + key + '"][data-val]', body).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.val === raw)));
      if (key === 'color') { const c = $('#set-color', body); if (c) c.value = raw; }
      apply();
      return;
    }
    if (b.dataset.switch) {
      const key = b.dataset.switch;
      p[key] = !p[key];
      b.setAttribute('aria-checked', String(!!p[key]));
      apply();
      return;
    }
    if (b.dataset.preset != null) {
      Object.assign(p, presets[+b.dataset.preset].set);
      Settings.save();
      pv.stop();
      renderProfile(body, name);
      return;
    }
    if (b.id === 'pv-try') { BLS.run({ profile: p, cycles: Math.min(p.cycles, 8), countdown: 0, meta: 'Proefset', instruction: followText(p) }); return; }
    if (b.id === 'test-lr') { Sound.testLR(p); return; }
    if (b.id === 'reset-profile') {
      Sheet.open({ title: 'Terugzetten?', text: 'De instellingen van dit onderdeel gaan terug naar de standaard.', options: [{ label: 'Terugzetten', value: 'yes', kind: 'primary' }, { label: 'Annuleren', value: null }] })
        .then((v) => { if (v === 'yes') { Settings.resetProfile(name); pv.stop(); renderProfile(body, name); } });
    }
  };
  body.oninput = (e) => {
    const t = e.target;
    if (!t.dataset || !t.dataset.key) return;
    const key = t.dataset.key;
    if (t.type === 'color') {
      p.color = t.value;
      $$('[data-key="color"][data-val]', body).forEach((x) => x.setAttribute('aria-pressed', 'false'));
    } else {
      p[key] = +t.value;
      const out = $('#out-' + key, body);
      if (out) {
        const f = key === 'bpm' ? (v) => v + ' per minuut, ' + bpmZone(+v) : key === 'cycles' ? (v) => v + ' keer heen en weer, ' + setSeconds(p, +v) + ' s' : FMT[key];
        out.textContent = f ? f(p[key]) : String(p[key]);
      }
      if (key === 'bpm') { const oc = $('#out-cycles', body); if (oc) oc.textContent = p.cycles + ' keer heen en weer, ' + setSeconds(p) + ' s'; }
    }
    apply();
  };
}

/* Keuzelijst voor de stem: eerst de natuurlijke stemmen (Mac-app), dan de stemmen van het systeem. */
function voiceOptions(voices) {
  const cur = Speech.currentId();
  const opt = (value, label) => '<option value="' + esc(value) + '"' + (value === cur ? ' selected' : '') + '>' + esc(label) + '</option>';
  const nat = Speech.natural.map((v) => opt(v.id, v.name + ' (' + v.desc + ')')).join('');
  const sys = voices.map((v) => opt(v.voiceURI, v.name + ' (' + v.lang + ')')).join('');
  if (nat) return '<optgroup label="Natuurlijke stemmen">' + nat + '</optgroup>' + (sys ? '<optgroup label="Stemmen van je ' + (ON_MAC ? 'Mac' : 'computer') + '">' + sys + '</optgroup>' : '');
  return sys || '<option value="">Standaardstem</option>';
}

/* Van taal wisselen: bewaren en de app opnieuw laden. Lukt dat niet (sommige weergaven), dan vraagt de app het aan jou. */
function switchLang(l) {
  if (l === LANG) return;
  Speech.stop();
  if (!Store.set('lang', l)) { /* geen opslag (privévenster of vol): na opnieuw laden zou de keuze weg zijn */
    const m = $('#lang-msg');
    if (m) m.textContent = EN ? 'This browser isn’t saving anything right now, so the language can’t be changed.' : 'Deze browser bewaart nu niets, dus de taal kan niet wisselen.';
    return;
  }
  try { sessionStorage.setItem('deining.langBack', App.view); } catch (e) { /* niets */ }
  if (window.deiningNative && window.deiningNative.lang) window.deiningNative.lang(l);
  setTimeout(() => { const m = $('#lang-msg'); if (m) m.textContent = l === 'en' ? 'Reload the page to see Deining in English.' : 'Laad de pagina opnieuw om Deining in het Nederlands te zien.'; }, 1500);
  try { location.reload(); } catch (e) { /* de melding hierboven */ }
}
function padStatus() {
  if (!Pad.supported()) return 'Deze browser kan geen controller aansturen.';
  const n = Pad.name();
  return n ? 'Gevonden: ' + n + '.' : 'Nog geen controller gezien. Sluit hem aan en druk op een knop.';
}
function renderGeneral(body) {
  const g = Settings.g();
  const voices = Speech.voices();
  const cp = Store.get('calmPlace', null);
  const res = Store.get('resources', []);
  const nJ = Journal.all().length;
  body.innerHTML =
    '<div class="gen">' +
    '<section class="set-sec"><h2>Taal / Language</h2><div class="ctl"><div class="seg" role="group" aria-label="Taal / Language">' +
    [['nl', 'Nederlands'], ['en', 'English']].map(([k, n]) => '<button type="button" lang="' + k + '" data-lang="' + k + '" aria-pressed="' + (LANG === k) + '">' + n + '</button>').join('') + '</div><p class="hint" id="lang-msg" role="status"></p></div></section>' +
    '<section class="set-sec"><h2>Voorlezen</h2>' +
    (Speech.ok
      ? ctlToggle('speech', 'Laat de begeleider de tekst voorlezen', g) +
        '<div class="ctl"><label class="ctl-label" for="gen-voice"><span>Stem</span></label><select id="gen-voice">' + voiceOptions(voices) + '</select>' +
        (Speech.natural.length
          ? '<p class="hint">' + (EN
            ? 'Emma is a natural British voice that runs on this computer itself, without the internet. You can also choose one of your computer’s own voices.'
            : 'Pim en Nathalie zijn natuurlijke stemmen die op deze ' + (ON_MAC ? 'Mac' : 'computer') + ' zelf draaien, zonder internet. De stemmen van je ' + (ON_MAC ? 'Mac' : 'computer') + ' kun je ook kiezen.') + '</p>'
          : voices.length ? '' : '<p class="hint">Deze browser heeft geen Nederlandse stem gemeld. Voorlezen gebruikt dan de standaardstem.</p>') + '</div>' +
        ctlRange('rate', 'Spreektempo', 0.7, 1.3, 0.05, g, (v) => Math.round(v * 100) + '%') +
        '<div class="ctl"><button type="button" class="btn ghost sm" id="gen-try-voice">Probeer de stem</button></div>'
      : '<p class="hint">Deze browser kan geen tekst voorlezen.</p>') +
    '</section>' +
    '<section class="set-sec"><h2>Weergave</h2>' + ctlToggle('living', 'Levende zee', g) +
    '<p class="hint">Het licht komt bij elke set op uit zee en gaat aan het eind weer onder, en het water rimpelt waar het omkeert. Golven die met je ademhaling meedeinen, af en toe vogels langs de horizon, en licht dat warmer wordt als je spanning zakt. De zee bovenin volgt je spanningscijfer: hoe hoger, hoe ruwer de zee en hoe donkerder de lucht. Na het afronden komt de zon op. Het lichtje glinstert op het water zoals de zon. Tijdens het verwerken blijft het water zelf stil. Een bootje bovenin vaart mee met de stappen van je sessie. Soms zie je een zeehond, een zeilboot, dolfijnen of een walvis, en ’s nachts staan je sessies als sterren aan de hemel. Of er een dier langskomt, hangt nooit af van je cijfer. Gaat vanzelf uit als je apparaat minder beweging vraagt.</p>' +
    '<p class="hint">Op het beginscherm is er soms ochtendmist, een zachte bui of, heel af en toe, een regenboog. Dat weer is verzonnen uit de datum en heeft niets te maken met het echte weer of met je cijfer. Op je eigen plek aan de horizon zie je het seizoen. Bij eb kun je met je vinger of muis in het zand schrijven. De golven vegen het weer weg, en het wordt nergens bewaard. ' + esc(Tide.text()) + ' En ’s avonds staat er soms een licht in de verte. Tik een ritme in de lucht en het antwoordt.</p>' +
    ctlToggle('reveal', 'Tekst rustig laten verschijnen', g) + ctlToggle('wake', 'Scherm aan laten tijdens oefeningen', g) + '</section>' +
    '<section class="set-sec"><h2>Klanken</h2>' + ctlToggle('waves', 'Golven op de maat bij rust en versterken', g) +
    '<p class="hint">Bij elke tik spoelt er zacht een golf aan aan de kant waar het licht omkeert. Bij verwerken niet: dan blijft het geluid zo eenvoudig mogelijk.</p>' +
    ctlToggle('uiSound', 'Zachte klank bij een keuze', g) +
    ctlToggle('homeSound', 'Beginscherm klinkt vanzelf', g) +
    '<p class="hint">Met de schelp op het beginscherm hoor je waar je bent: golven en een meeuw overdag, een belboei in het donker, krekels op zomeravonden en regen als het regent. Dat geldt voor één keer. Zet je dit aan, dan klinkt het steeds als je Deining opent, vanaf je eerste tik. In een overzicht van onderzoek hielpen natuurgeluiden tegen stress en ergernis: <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8040792" target="_blank" rel="noopener">Buxton e.a. 2021</a>.</p></section>' +
    /* 1.6.0: voelen met een gamecontroller */
    '<section class="set-sec"><h2>Voelen</h2>' + ctlToggle('pad', 'Trillen met een gamecontroller', g) +
    '<p class="hint">Houd een Xbox- of PlayStation-controller in twee handen. Bij elke tik trilt hij afwisselend links en rechts, zoals de tappers van een therapeut. Werkt ook met je ogen dicht. Niet elke browser ondersteunt dit; in Chrome, Edge en de app lukt het meestal.</p>' +
    '<p class="hint" id="pad-status">' + padStatus() + '</p>' +
    ctlRange('padStrength', 'Sterkte', 0.1, 1, 0.05, g, (v) => Math.round(v * 100) + '%') +
    ctlToggle('padSwap', 'Links en rechts omdraaien', g) +
    '<div class="ctl"><button type="button" class="btn ghost sm" id="pad-try">Probeer: links, rechts</button></div></section>' +
    '<section class="set-sec"><h2>Seintje</h2>' +
    (Remind.native() ? ctlToggle('notify', 'Melding als er iets klaarstaat', g) + '<p class="hint">Hooguit één keer per dag, tussen 9 en 21 uur, zolang Deining open is. Ook als het venster op de achtergrond staat. In de melding staat alleen: ' + REMIND_TEXT + '.</p>' : '') +
    '<p class="hint">Na een sessie, en als je iets neerlegt, kun je de momenten om terug te kijken in je agenda zetten. Daar staat nooit in waar het over ging.</p></section>' +
    '<section class="set-sec"><h2>Bewaarde gegevens</h2><p class="hint">Alles staat alleen in deze browser, op dit apparaat. Wis je de browsergegevens, dan is het weg.</p>' +
    '<ul class="data-list">' +
    '<li><span>Rustige plek' + (cp && cp.place ? ': ' + esc(cp.place) : ': nog niet gemaakt') + '</span>' + (cp ? '<button type="button" class="link-btn" data-wipe="calmPlace">Wissen</button>' : '') + '</li>' +
    '<li><span>Krachtbronnen: ' + (Array.isArray(res) ? res.length : 0) + (Resources.all().some((r) => r.what) ? ' (' + esc(Resources.all().filter((r) => r.what).slice(0, 3).map((r) => r.what).join(', ')) + ')' : '') + '</span>' + (Array.isArray(res) && res.length ? '<button type="button" class="link-btn" data-wipe="resources">Wissen</button>' : '') + '</li>' +
    '<li><span>Logboek: ' + nJ + (nJ === 1 ? ' item' : ' items') + '</span>' + (nJ ? '<button type="button" class="link-btn" data-wipe="journal">Wissen</button>' : '') + '</li>' +
    '</ul>' + backupHtml() +
    '<div class="gen-btns"><button type="button" class="btn ghost" id="gen-reset">Alle instellingen terugzetten</button><button type="button" class="btn ghost" id="gen-intro">Uitleg en test opnieuw tonen</button></div>' +
    '</section></div>';

  bindBackup(body, () => renderGeneral(body));
  Speech.onVoices(() => { if (body.isConnected && $('#gen-voice', body) && Speech.voices().length !== voices.length) renderGeneral(body); });
  body.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b || !body.contains(b)) return;
    if (b.dataset.switch) {
      const key = b.dataset.switch;
      g[key] = !g[key];
      b.setAttribute('aria-checked', String(!!g[key]));
      Settings.save();
      if (key === 'speech' && g.speech) Speech.unlock();
      if (key === 'homeSound') HomeSound.on = null;
      if (key === 'living') document.documentElement.classList.toggle('still', !livingOn());
      return;
    }
    if (b.dataset.lang) { switchLang(b.dataset.lang); return; }
    if (b.id === 'pad-try') {
      const st = $('#pad-status', body);
      if (!Pad.pad()) { st.textContent = 'Geen controller gevonden. Sluit hem aan en druk op een knop, dan ziet de app hem.'; return; }
      Pad.tap(-1, 260); setTimeout(() => Pad.tap(1, 260), 700);
      st.textContent = padStatus();
      return;
    }
    if (b.id === 'gen-try-voice') { Speech.unlock(); Speech.say(['Hallo. Zo klink ik. Neem rustig de tijd.'], true); return; }
    if (b.dataset.wipe) {
      const what = { calmPlace: 'je rustige plek', resources: 'je krachtbronnen', journal: 'je hele logboek' }[b.dataset.wipe];
      const v = await Sheet.open({ title: 'Wissen?', text: 'Weet je zeker dat je ' + what + ' wilt wissen? Dit kan niet ongedaan worden.', options: [{ label: 'Wissen', value: 'yes', kind: 'danger' }, { label: 'Annuleren', value: null }] });
      if (v === 'yes') { if (b.dataset.wipe === 'journal') Journal.clear(); else Store.remove(b.dataset.wipe); renderGeneral(body); }
      return;
    }
    if (b.id === 'gen-reset') {
      const v = await Sheet.open({ title: 'Alles terugzetten?', text: 'Alle instellingen voor licht, geluid, tempo en voorlezen gaan terug naar de standaard. Je logboek blijft staan.', options: [{ label: 'Terugzetten', value: 'yes', kind: 'primary' }, { label: 'Annuleren', value: null }] });
      if (v === 'yes') { Settings.resetAll(); renderGeneral(body); }
      return;
    }
    if (b.id === 'gen-intro') {
      Store.remove('introSeen'); Store.remove('testDone');
      b.textContent = 'Gedaan: je ziet de uitleg de volgende keer weer';
      b.disabled = true;
    }
  };
  body.oninput = (e) => {
    const t = e.target;
    if (t.id === 'set-padStrength') { g.padStrength = +t.value; $('#out-padStrength').textContent = Math.round(g.padStrength * 100) + '%'; Settings.save(); return; }
    if (t.id === 'set-rate') { g.rate = +t.value; $('#out-rate').textContent = Math.round(g.rate * 100) + '%'; Settings.save(); }
  };
  body.onchange = (e) => {
    if (e.target.id === 'gen-voice') { g[Speech.key] = e.target.value; Settings.save(); Speech.stop(); Speech.warm(); }
  };
}

/* ---------- Logboek ---------- */
function summaryLine(recent, avg) {
  const nE = recent.filter((e) => e.kind === 'emdr').length, nR = recent.filter((e) => e.kind === 'rust').length;
  const parts = [];
  if (nE) parts.push(nE + ' keer verwerken');
  if (nR) parts.push(nR + (nR === 1 ? (EN ? ' calming exercise' : ' rustoefening') : (EN ? ' calming exercises' : ' rustoefeningen')));
  let line = 'De afgelopen 30 dagen: ' + parts.join(' en ') + '.';
  if (avg != null) {
    const r = Math.round(avg * 10) / 10;
    const txt = (Number.isInteger(r) ? String(r) : EN ? r.toFixed(1) : r.toFixed(1).replace('.', ','));
    line += r > 0 ? ' Gemiddeld zakte je spanning ' + txt + (r === 1 ? ' punt.' : ' punten.') : r < 0 ? ' Gemiddeld steeg je spanning wat. Kijk bij Hulp wanneer het verstandig is om hulp te zoeken.' : ' Gemiddeld bleef je spanning gelijk.';
  }
  return line;
}

function dumbbell(a, b, max, label) {
  if (a == null && b == null) return '';
  const pa = a == null ? null : (a / max) * 100;
  const pb = b == null ? null : (b / max) * 100;
  const lo = Math.min(pa ?? pb, pb ?? pa), hi = Math.max(pa ?? pb, pb ?? pa);
  return '<div class="db"><span class="db-l">' + esc(label) + '</span><div class="db-track">' +
    (pa != null && pb != null ? '<i class="db-line" style="left:' + lo + '%;width:' + (hi - lo) + '%;background:linear-gradient(90deg,' + (a >= b ? 'var(--sea),var(--coral)' : 'var(--coral),var(--sea)') + ')"></i>' : '') +
    (pa != null ? '<i class="db-a" style="left:' + pa + '%"></i>' : '') + (pb != null ? '<i class="db-b" style="left:' + pb + '%"></i>' : '') +
    '</div><span class="db-v">' + (a ?? '?') + ' naar ' + (b ?? '?') + '</span></div>';
}

/* Een klein zeegezicht per sessie: links het begin, rechts het eind. Hoe hoger de spanning, hoe
   hoger de golven en hoe grauwer de lucht; zakt de spanning, dan wordt de zee glad en komt de zon op. */
function seaTile(values, max, id, animal) {
  const vs = (values || []).filter((v) => v != null && !Number.isNaN(+v)).map((v) => clamp(+v, 0, max));
  if (!vs.length) return '';
  if (vs.length === 1) vs.push(vs[0]);
  const W = 320, H = 84, y0 = 54, x0 = 18, x1 = W - 18;
  const end = vs[vs.length - 1] / max, start = vs[0] / max;
  const mixc = (a, b, k) => '#' + [0, 2, 4].map((i) => Math.round(parseInt(a.substr(i + 1, 2), 16) * (1 - k) + parseInt(b.substr(i + 1, 2), 16) * k).toString(16).padStart(2, '0')).join('');
  const sky0 = mixc('#143f4f', '#18262c', end), sky1 = mixc('#e3a876', '#4a5a60', end);
  const seaTop = mixc('#2c5b63', '#22343a', end);
  const amp = (x) => {
    const u = clamp((x - x0) / (x1 - x0), 0, 1) * (vs.length - 1);
    const i = Math.min(vs.length - 2, Math.floor(u)), k = u - i, e = k * k * (3 - 2 * k);
    return 0.6 + 17 * Math.pow((vs[i] * (1 - e) + vs[i + 1] * e) / max, 1.15);
  };
  let d = 'M0 ' + H + ' L0 ' + y0;
  for (let x = 0; x <= W; x += 2) { const a = amp(x); d += ' L' + x + ' ' + (y0 - Math.pow(Math.abs(Math.sin(x / (8 + a * 0.35))), 1.6) * a + a * 0.4).toFixed(1); }
  d += ' L' + W + ' ' + H + ' Z';
  const sunY = y0 - 6 - (1 - end) * 26, sunA = (0.35 + 0.65 * (1 - end)).toFixed(2);
  const lbl = 'Spanning van ' + vs[0] + ' naar ' + vs[vs.length - 1] + (vs.length > 2 ? ', gemeten ' + vs.length + ' keer' : '');
  const gid = 'st' + String(id || Math.random()).replace(/[^a-z0-9]/gi, '').slice(-10);
  return '<svg class="j-sea" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(lbl) + '">' +
    '<defs><linearGradient id="' + gid + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky0 + '"/><stop offset="1" stop-color="' + sky1 + '"/></linearGradient>' +
    '<linearGradient id="' + gid + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + seaTop + '"/><stop offset="1" stop-color="#0b2a33"/></linearGradient>' +
    '<radialGradient id="' + gid + 'g"><stop offset="0" stop-color="#fff3df"/><stop offset=".35" stop-color="#ffd7a6" stop-opacity=".8"/><stop offset="1" stop-color="#ffd7a6" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="' + W + '" height="' + H + '" fill="url(#' + gid + 's)"/>' +
    '<circle cx="' + (W - 54) + '" cy="' + sunY.toFixed(1) + '" r="16" fill="url(#' + gid + 'g)" opacity="' + sunA + '"/>' +
    '<path d="' + d + '" fill="url(#' + gid + 'w)"/>' +
    '<path d="' + d.replace(/^M0 \d+ L/, 'M').replace(/ L\d+ \d+ Z$/, '') + '" fill="none" stroke="rgba(238,243,238,.55)" stroke-width="1.2" vector-effect="non-scaling-stroke"/>' + (animal ? animalMark(animal, W - 104, y0 - 1) : '') +
    '<text x="10" y="18" class="j-sea-n">' + vs[0] + '</text><text x="' + (W - 10) + '" y="18" class="j-sea-n" text-anchor="end">' + vs[vs.length - 1] + '</text></svg>';
}

function renderJournal(root) {
  const all = Journal.all();
  const now = Date.now();
  const recent = all.filter((e) => now - (e.startedAt || 0) < 30 * 86400000);
  const em = recent.filter((e) => e.kind === 'emdr' && e.sudStart != null && e.sudEnd != null);
  const rs = recent.filter((e) => e.kind === 'rust' && e.before != null && e.after != null);
  const drops = em.map((e) => e.sudStart - e.sudEnd).concat(rs.map((e) => e.before - e.after));
  const avg = drops.length ? drops.reduce((x, y) => x + y, 0) / drops.length : null;
  const statusWord = { afgerond: EN ? 'finished' : 'afgerond', 'niet afgerond': 'zorgvuldig afgesloten, nog niet klaar', gestopt: EN ? 'stopped' : 'gestopt' };
  const items = all.map((e) => {
    const when = fmtShort(e.startedAt) + ', ' + fmtTime(e.startedAt);
    if (e.kind === 'emdr') {
      const det = [];
      if (e.type === 'flashforward' && e.ff && e.ff.length) det.push(['Ergste scenario', e.ff[e.ff.length - 1]]);
      if (e.image) det.push([EN ? 'Image' : 'Beeld', e.image]);
      (e.moments || []).forEach((m) => det.push(['Ook verwerkt', (m.image || 'nog een moment') + ' (' + (m.start ?? '?') + ' naar ' + (m.end ?? '?') + ')']));
      if (e.nc) det.push(['Negatieve gedachte', e.nc]);
      if (e.pc) det.push(['Helpende gedachte', e.pc + (e.vocStart != null ? ' (' + e.vocStart + ' naar ' + (e.vocEnd ?? '?') + ' van 7)' : '')]);
      if (e.emotions && e.emotions.length) det.push(['Gevoel', e.emotions.join(', ')]);
      if (e.body && e.body.length) det.push(['Lichaam', e.body.join(', ')]);
      det.push(['Sets', String(e.sets || 0)]);
      if (e.fu1 != null && e.fu1 >= 0) det.push(['Na een dag', 'spanning ' + e.fu1]);
      if (e.fu7 != null && e.fu7 >= 0) det.push(['Na een week', 'spanning ' + e.fu7]);
      if (e.reeval != null && e.reeval >= 0) det.push(['Bij terugblik', 'spanning ' + e.reeval]);
      if (e.away) det.push(['Ver weg', e.away + ' keer tijdens de sets']);
      if (isDayKey(e.eventAt)) det.push(['Datum', keyDate(e.eventAt) + (e.eventHow ? ', ' + EVENT_WORD[e.eventHow] : '')]);
      if (e.step) det.push(['Kleine stap', e.step + (e.stepHow ? ' (' + STEP_WORD[e.stepHow] + ')' : '')]);
      if (e.positive) det.push(['Positief gemerkt', e.positive]);
      if (e.task && e.task.targets) det.push(['Extra taak', e.task.hits + ' van de ' + e.task.targets + ' hogere tonen opgemerkt']);
      if (e.emdr2) det.push(['Soort sets', 'EMDR 2.0-stijl, 30 seconden']);
      (e.notes || []).forEach((n) => det.push([n.final ? 'Notitie' : 'Na set ' + n.set, n.text]));
      return '<li class="j-item"><div class="j-top"><span>' + esc(when) + '</span><span>' + (e.type === 'flashforward' ? 'Flashforward' : 'Verwerken') + ', ' + esc(statusWord[e.status] || e.status || '') + '</span></div>' +
        '<h3>' + esc(e.label || 'Voorval') + '</h3>' + seaTile(sudCourse(e), 10, e.id, e.animal) + dumbbell(e.sudStart, e.sudEnd, 10, 'Spanning') +
        '<details><summary>Details</summary><dl>' + det.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl></details>' +
        (e.sudStart != null ? '<button type="button" class="link-btn j-ov" data-ov-of="' + esc(e.id) + '">Overzicht maken</button>' : '') +
        '<button type="button" class="link-btn j-del" data-del="' + esc(e.id) + '">Verwijderen</button></li>';
    }
    return '<li class="j-item rust"><div class="j-top"><span>' + esc(when) + '</span><span>Tot rust komen</span></div><h3>' + esc(exName(e)) + '</h3>' +
      seaTile([e.before, e.after], 10, e.id, e.animal) + dumbbell(e.before, e.after, 10, 'Spanning') + (e.note ? '<p class="j-note">' + esc(e.note) + '</p>' : '') +
      '<button type="button" class="link-btn j-del" data-del="' + esc(e.id) + '">Verwijderen</button></li>';
  }).join('');
  root.innerHTML =
    '<section class="page journal">' +
    '<header class="page-head wrap"><button type="button" class="back" data-go="home">' + ICON.back + '<span>Terug</span></button><h1>Logboek</h1>' +
    '<p>Hoe je spanning veranderde, per oefening en per sessie. Alles staat alleen op dit apparaat.</p>' +
    (all.length ? '<div class="fu-row j-tools"><button type="button" class="btn ghost sm" data-go="overview">Overzicht maken</button></div>' : '') + '</header>' +
    '<div class="wrap">' +
    (all.length
      ? '<p class="j-sum">' + (recent.length ? summaryLine(recent, avg) : 'Geen sessies in de afgelopen 30 dagen.') + '</p>' +
        Watch.patterns(now).map((p) => watchHtml(p, false)).join('') +
        '<ol class="j-list">' + items + '</ol>'
      : '<div class="empty"><p class="empty-t">Nog niets in je logboek.</p><p>Na een oefening of een sessie zie je hier hoe je spanning veranderde: van het begin, naar het eind.</p><button type="button" class="btn primary" data-go="calm">Begin met een rustoefening</button></div>') +
    '</div></section>';
  $$('.j-ov', root).forEach((b) => b.addEventListener('click', () => App.go('overview', { id: b.dataset.ovOf })));
  $$('.j-del', root).forEach((b) => b.addEventListener('click', async () => {
    const v = await Sheet.open({ title: 'Verwijderen?', text: 'Dit item verdwijnt uit je logboek.', options: [{ label: 'Verwijderen', value: 'yes', kind: 'danger' }, { label: 'Annuleren', value: null }] });
    if (v === 'yes') { Journal.remove(b.dataset.del); renderJournal(root); }
  }));
}

/* ---------- Hulp en bronnen ---------- */
function renderHelp(root) {
  const src = [
    ['Shapiro, F. (2018). EMDR Therapy: Basic Principles, Protocols, and Procedures, 3e druk.', 'Het standaardprotocol in acht fasen, waaronder de rustige of veilige plek.', null],
    ['De Jongh, A. & Ten Broeke, E. Handboek EMDR.', 'Het Nederlandse standaardwerk voor behandelaars.', 'https://www.bol.com/nl/nl/p/handboek-emdr/9200000090425384/'],
    ['Ten Broeke, E., De Jongh, A. & Hornsveld, H. (2023). EMDR-standaardprotocol voor volwassenen.', 'De stappen van het verwerken, en hoe een vervolgsessie begint.', 'https://hornsveldpsychologenpraktijk.com/wp-content/uploads/2023/03/emdr-standaardprotocol-2023-def-dd-23-01-23.pdf'],
    ['Ten Broeke, E., De Jongh, A. & Hornsveld, H. (2025). Flashforward, mental video check en future template.', 'De vaste gedachten bij een flashforward, en het filmpje van de toekomst zonder licht.', 'https://s56a6de1d49806061.jimcontent.com/download/version/1761836663/module/12854440012/name/FF-MVC-FT%202025.pdf'],
    ['De Roos, C., Beer, R., De Jongh, A. & Ten Broeke, E. (2021). EMDR-standaardprotocol voor kinderen en jongeren tot 18 jaar.', 'Openbare versie van het Nederlandse protocol. Hieruit komen het nalopen van de hele herinnering, het versterken met dezelfde soort sets als bij het verwerken, het positief afsluiten en de kleine stap in het echt.', 'https://www.tilburguniversity.edu/sites/default/files/download/TSB%20-%20Department%20of%20Medical%20and%20Clinical%20Psychology%20-%20EMDR%20Standaardprotocol%20KJ%202021%20def.pdf'],
    ['Shapiro, F. (2012). Getting Past Your Past.', 'Zelfhulptechnieken uit de voorbereidingsfase van EMDR.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3662281'],
    ['Jarero, I. & Artigas, L. (2021). The EMDR therapy butterfly hug method for self-administered bilateral stimulation.', 'De vlinderknuffel.', 'https://www.emdria.org/resource/the-emdr-therapy-butterfly-hug-method-for-self-administered-bilateral-stimulation-iberoamerican-journal-of-psychotraumatology-and-dissociation/'],
    ['Shapiro, E. (2007). The Four Elements Exercise. Journal of EMDR Practice and Research, 1(2).', 'De vier elementen.', 'https://www.emdria.org/wp-content/uploads/2024/01/4-Elements-Script_Present-Safety-.pdf'],
    ['Parnell, L. (2008). Tapping In.', 'Krachtbronnen aantikken met bilaterale stimulatie.', 'https://www.soundstrue.com/products/tapping-in-1'],
    ['Logie, R. & De Jongh, A. (2014). The Flashforward Procedure: Confronting the catastrophe. Journal of EMDR Practice and Research, 8(1).', 'Het ergste toekomstbeeld verwerken.', 'https://research.vu.nl/en/publications/the-flashforward-procedure-confronting-the-catastrophe/'],
    ['Van Veen, S., Engelhard, I. & Van den Hout, M. (2016). The effects of eye movements on emotional memories.', 'Werkgeheugen: waarom een drukke taak een herinnering minder heftig maakt.', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4933790/'],
    ['Waterman, L. & Cooper, J. (2020). Self-administered EMDR therapy. BJPsych Open.', 'Over het beperkte onderzoek naar zelf-EMDR en de risico’s.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7576659'],
    ['Grant, M., Lau, R. & DiNardo, J. (2025). Feasibility and potential efficacy of a mobile app series based on EMDR. Journal of EMDR Practice and Research, 19.', 'Een proefstudie met EMDR-apps bij PTSS en pijn, met een wachtlijst als vergelijking. Veel deelnemers haakten af.', SRC.grant[1]],
    ['Pan, D. & Shi, Y. (2026). Pilot randomized evaluation of a remotely supported, EMDR-informed digital adjunct.', 'Een digitale module met online groepsgesprekken, na een voorval op het werk. Dus met begeleiding.', SRC.pan[1]],
    ['Van den Hout, M. e.a. (2012, 2013). Tones inferior to eye movements in the EMDR treatment of PTSD.', 'Alleen tonen werkt minder sterk dan oogbewegingen. Daarom de extra taak bij alleen geluid.', 'https://pubmed.ncbi.nlm.nih.gov/23892070/'],
    ['Van Schie, K. e.a. (2016). Blurring emotional memories using eye movements.', 'Hoe zwaarder de taak, hoe sterker het effect.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4933794'],
    ['Matthijssen, S. e.a. (2021). EMDR 2.0 tegenover gewone EMDR.', 'Even veel effect met minder sets, niet in minder tijd. De keuze voor sets in EMDR 2.0-stijl.', 'https://doaj.org/article/0cf2ea4903c44260ab130b92e8d9448b'],
    ['EMDRIA. Glossary: Dual Attention, Dissociation, Grounding.', 'Met één been in het hier en nu blijven, en aarden als je wegdrijft.', 'https://www.emdria.org/glossary'],
    ['Fisher, J. Adapting EMDR techniques in the treatment of dysregulated or dissociative clients.', 'Eerst aarden en dan kortere sets als iemand ver weg raakt. Geschreven voor therapeuten.', 'https://janinafisher.com/wp-content/uploads/2023/07/ADAPTING-EMDR-TECHNIQUES-IN-THE-TREATMENT-OF-DYSREGULATED-OR-DISSOCIATIVE-CLIENTS.pdf'],
    ['Prins, A. e.a. (2016). The Primary Care PTSD Screen for DSM-5 (PC-PTSD-5).', 'De vijf screeningsvragen voor het verwerken (eigen vertaling). Bij 3 of meer keer ja raadt Deining een therapeut aan.', 'https://www.ptsd.va.gov/professional/assessment/screens/pc-ptsd.asp'],
    ['Hornsveld, H. e.a. (2011). Eye movements during recall of positive memories.', 'Snelle sets maken ook een fijne herinnering vager. Daarom korte sets bij een krachtbron of rustige plek.', 'https://www.emdria.org/?p=55667'],
    ['Balban, M. e.a. (2023). Brief structured respiration practices enhance mood and reduce physiological arousal.', 'Cyclisch zuchten.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947'],
    ['Fincham, G. e.a. (2023). Effect of breathwork on stress and mental health: a meta-analysis.', 'Ademhalingsoefeningen verminderen stress een beetje.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9828383/'],
    ['Manzoni, G. e.a. (2008). Relaxation training for anxiety: a ten-years systematic review with meta-analysis.', 'Spierontspanning en andere ontspanningstraining tegen angst.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2427027/']
  ];
  root.innerHTML =
    '<section class="page help">' +
    '<header class="page-head wrap"><button type="button" class="back" data-go="home">' + ICON.back + '<span>Terug</span></button><h1>Hulp en bronnen</h1></header>' +
    '<div class="wrap help-grid">' +
    '<div class="g-box crisis">' + CRISIS_HTML + '</div>' +
    '<article><h2>Wanneer zoek je hulp?</h2><ul>' +
    '<li>Als je klachten erger worden in plaats van minder, of na een paar dagen niet zakken.</li>' +
    '<li>Als er steeds oudere of grotere herinneringen opkomen.</li>' +
    '<li>Als je slecht slaapt, herbelevingen hebt of dingen gaat vermijden.</li>' +
    '<li>Als je je vaak wazig, verdoofd of onwerkelijk voelt.</li></ul>' +
    '<p>Begin bij je huisarts of de praktijkondersteuner ggz. EMDR-therapeuten vind je in het register van de Vereniging EMDR Nederland, op <a href="https://www.emdr.nl" target="_blank" rel="noopener">emdr.nl</a>.</p>' +
    '<p>Je kunt een overzicht van je sessies meenemen als pdf. Jij kiest wat erin staat.</p><p><button type="button" class="btn ghost sm" data-go="overview">Overzicht maken</button></p></article>' +
    '<article><h2>Hoe werkt het?</h2><p>Als je een nare herinnering voor je haalt en tegelijk iets doet wat je werkgeheugen bezighoudt, zoals een licht volgen of tonen links en rechts horen, wordt de herinnering minder levendig en minder emotioneel. Dat is in veel onderzoek gevonden. Dat geldt ook voor iets fijns: een lange, snelle set maakt ook een prettig beeld vager. Daarom gaan de rustige oefeningen en het prettige gevoel aan het eind met langzame, korte sets, en speel je het filmpje van de toekomst eerst zonder licht of tonen af. De helpende gedachte versterk je op hetzelfde tempo als het verwerken, zoals in het standaardprotocol, maar wel kort.</p>' +
    '<p>Je verwerkt pas echt als je met één been in het hier en nu blijft. Voel je je ver weg, wazig of verdoofd, kies dat dan na de set. Dan aarden we eerst, en gebeurt het vaker, dan raadt Deining aan om af te sluiten.</p>' +
    '<p>Zelf-EMDR is weinig onderzocht. Daarom is Deining alleen bedoeld voor kleine, afgebakende voorvallen, met screeningsvragen vooraf, en zit er veel ruimte in om te pauzeren en zorgvuldig af te sluiten. Na een afgeronde sessie vraagt Deining de volgende dag en na een week hoe het ermee staat. Deining kijkt ook over je sessies heen: zakt een voorval na drie keer nog niet, komt steeds dezelfde gedachte terug of verwerk je erg vaak, dan zegt Deining dat. De keuze blijft altijd aan jou.</p>' +
    '<p>Bij elke rustoefening staat hoe goed die is onderzocht. Het sterkste bewijs voor ontspanning is er voor ademhalingsoefeningen en spierontspanning, niet voor het licht en de tonen zelf.</p></article>' +
    '<article class="wide">' + evListHtml([['emdr', 'Een klein voorval verwerken']].concat(CALM.map((e) => [e.id, e.name]))).replace('class="wrap ev-list"', 'class="ev-list"') + '</article>' +
    '<article><h2>Waar is het voor?</h2><p>Verwerken is bedoeld voor kleine, afgebakende voorvallen. Een goed voorval heeft dit:</p><ul>' +
    EXAMPLES.criteria.map((c) => '<li>' + esc(c) + '</li>').join('') +
    '</ul><p><button type="button" class="btn ghost sm" data-go="examples">Bekijk voorbeelden</button></p></article>' +
    '<article><h2>Begrippen</h2><dl class="terms">' +
    '<dt>Spanning (SUD)</dt><dd>Hoe storend iets voelt, van 0 (neutraal) tot 10 (het ergste).</dd>' +
    '<dt>Negatieve gedachte (NC)</dt><dd>Wat je bij het voorval over jezelf gelooft, zoals: ik schiet tekort.</dd>' +
    '<dt>Helpende gedachte (PC)</dt><dd>Wat je liever over jezelf wilt geloven, zoals: ik ben goed genoeg.</dd>' +
    '<dt>Geloofwaardigheid (VoC)</dt><dd>Hoe waar de helpende gedachte voelt, van 1 tot 7.</dd>' +
    '<dt>Flashforward</dt><dd>Het ergste beeld van iets wat nog moet komen. Dat verwerk je bijna zoals een herinnering, met vaste gedachten: van ‘Ik ben machteloos’ naar ‘Ik kan het aan’.</dd>' +
    '<dt>Bilaterale stimulatie</dt><dd>Afwisselend links en rechts: een licht, tonen, of tikken.</dd></dl></article>' +
    '<article class="wide"><h2>Waar is Deining op gebaseerd?</h2><ul class="src">' +
    src.map(([t, d, u]) => '<li>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(t) + '</a>' : esc(t)) + '<span>' + esc(d) + '</span></li>').join('') +
    '</ul><p class="hint">De instellingen volgen wat gangbare EMDR-apps bieden: vorm, kleur, grootte, pad, lichtbalk, twee lichten, tonen met stereo, achtergrondgeluid, trillen, tempo, setlengte en presets.</p></article>' +
    '<article><h2>Over Deining</h2><p>Alles wat je invult blijft in deze browser, op dit apparaat. Deining verstuurt niets. Wis je de browsergegevens, dan is het weg. Bij Instellingen, Algemeen kun je een reservekopie bewaren en terugzetten.</p>' +
    (Speech.natural.length ? '<p class="hint">Voorlezen met de natuurlijke stemmen Pim en Nathalie gebeurt op deze computer zelf. De stemmen zijn gemaakt met vrij te gebruiken opnames (CC0). De spraak komt van sherpa-onnx (Apache-2.0) met espeak-ng (GPL-3.0) voor de uitspraak, in een apart hulpprogramma. De licenties en bronnen staan in de app, in de map resources/voices/LICENSES.</p>' : '') +
    '<p><button type="button" class="link-btn" data-go="disclaimer">Lees de uitleg en voorwaarden opnieuw</button></p>' + poweredBy('in-help') + '</article>' +
    '</div></section>';
}

/* ---------- Uitleg vooraf ---------- */
function renderDisclaimer(root, params) {
  const first = !!params.first || !Store.get('accepted', null);
  root.innerHTML =
    '<section class="page disclaimer">' +
    '<header class="page-head wrap">' + (first ? '' : '<button type="button" class="back" data-go="home">' + ICON.back + '<span>Terug</span></button>') +
    '<h1>Voordat je begint</h1></header>' +
    '<div class="wrap disc">' +
    '<p class="lead">Deining helpt je tot rust te komen met bilaterale stimulatie: een licht dat links en rechts beweegt, tonen die om de beurt links en rechts klinken, of zelf tikken met de vlinderknuffel.</p>' +
    '<p class="lead">Daarnaast kun je met een zelfhulpversie van het EMDR-protocol een klein, afgebakend voorval verwerken. Denk aan een cliënt die boos werd na je advies, kritiek waar collega’s bij waren, of een ruzie thuis over iets kleins.</p>' +
    '<p><button type="button" class="link-btn" id="disc-ex">Bekijk meer voorbeelden, en wanneer je beter naar een therapeut gaat</button></p>' +
    '<h2>Deining is geen therapie</h2><ul>' +
    '<li>Het vervangt geen behandelaar. Zelf toegepaste EMDR is nog maar weinig onderzocht, en beroepsverenigingen raden aan EMDR met een getrainde therapeut te doen.</li>' +
    '<li><b>Gebruik het verwerken niet</b> bij trauma of PTSS-klachten (zoals herbelevingen of nachtmerries), jeugdtrauma, misbruik of geweld, rouw, suïcidale gedachten, een psychose, bipolaire of dissociatieve klachten, verslaving of in een crisis. Daarvoor is therapie nodig.</li>' +
    '<li>Ben je in behandeling bij een psycholoog of psychiater? Overleg dan eerst met je behandelaar.</li>' +
    '<li>Heb je epilepsie, ben je gevoelig voor lichtflitsen of heb je oogklachten? Gebruik dan de stand Geen beeld, met alleen geluid.</li>' +
    '<li>Gebruik Deining niet in het verkeer, en niet als je direct daarna moet rijden.</li>' +
    '<li>Je kunt altijd stoppen. Worden je klachten erger in plaats van minder, neem dan contact op met je huisarts.</li></ul>' +
    '<div class="g-box crisis">' + CRISIS_HTML + '</div>' +
    '<p>Alles wat je invult blijft op dit apparaat. Er wordt niets verstuurd.</p>' +
    (first
      ? '<label class="check accept" for="disc-ok"><input type="checkbox" id="disc-ok"><span>Ik heb dit gelezen en begrijp dat Deining geen therapie is.</span></label>' +
        '<div class="disc-go"><button type="button" class="btn primary" id="disc-go" disabled>Akkoord, verder</button></div>'
      : '<div class="disc-go"><button type="button" class="btn primary" data-go="home">Terug naar het begin</button></div>') +
    (first ? '<p class="disc-lang"><button type="button" class="link-btn" id="disc-lang" lang="' + (EN ? 'nl' : 'en') + '">' + (EN ? 'Liever in het Nederlands' : 'Switch to English') + '</button></p>' : '') +
    '<div class="disc-brand">' + poweredBy() + '</div>' +
    '</div></section>';
  if (first) $('#disc-lang', root).addEventListener('click', () => switchLang(EN ? 'nl' : 'en'));
  const dx = $('#disc-ex');
  if (dx) dx.addEventListener('click', () => Sheet.open({ title: 'Waar is het voor?', html: examplesSheetHtml(), options: [{ label: 'Terug', value: null, kind: 'primary' }] }));
  if (first) {
    const cb = $('#disc-ok'), go = $('#disc-go');
    cb.addEventListener('change', () => { go.disabled = !cb.checked; });
    go.addEventListener('click', () => { if (!cb.checked) return; Store.set('accepted', { at: Date.now(), v: 1 }); App.go('home'); });
  }
}

/* ---------- Waar is het voor: voorbeelden ---------- */
function shiftHtml(nc) {
  return '<p class="shift"><span class="from">‘' + esc(nc) + '’</span><span class="arrow">' + ICON.arrow + '</span><span class="to">‘' + esc(pairPC(nc)) + '’</span></p>';
}
function exItem(e) {
  return '<li class="ex-item"><p class="ex-title">' + esc(e.title) + '</p>' +
    (e.worst ? '<p class="ex-worst"><span>Ergste beeld:</span> ' + esc(e.worst) + '</p>' : shiftHtml(e.nc)) +
    '<button type="button" class="btn ghost sm" data-start="emdr" data-example="' + esc(e.id) + '">Dit herken ik</button></li>';
}
function renderExamples(root) {
  root.innerHTML =
    '<section class="page examples">' +
    '<header class="page-head wrap"><button type="button" class="back" data-go="home">' + ICON.back + '<span>Terug</span></button>' +
    '<h1>Waar is het voor?</h1><p>Verwerken in Deining is bedoeld voor kleine, afgebakende voorvallen. Bij elk voorbeeld zie je de negatieve gedachte die er vaak bij hoort, en de helpende gedachte waar je naartoe werkt. Herken je iets? Dan begin je meteen met dat voorval.</p></header>' +
    '<div class="wrap">' +
    '<section class="ex-sec"><h2>Zo herken je een goed voorval</h2><ul class="criteria">' + EXAMPLES.criteria.map((c) => '<li>' + esc(c) + '</li>').join('') + '</ul></section>' +
    '<section class="ex-sec"><h2>Op het werk</h2><ul class="ex-list">' + EXAMPLES.werk.map(exItem).join('') + '</ul></section>' +
    '<section class="ex-sec"><h2>Thuis en daarbuiten</h2><ul class="ex-list">' + EXAMPLES.thuis.map(exItem).join('') + '</ul></section>' +
    '<section class="ex-sec"><h2>Iets waar je tegen opziet</h2><p class="ex-lead">Met flashforward verwerk je het ergste beeld van iets wat nog moet komen.</p><ul class="ex-list">' + EXAMPLES.flash.map(exItem).join('') + '</ul></section>' +
    '<section class="ex-sec"><h2>Liever met een therapeut</h2><ul class="not-list">' + EXAMPLES.therapist.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' +
    '<p class="hint">Twijfel je? Begin met een rustoefening, of bespreek het met je huisarts of een EMDR-therapeut.</p></section>' +
    '<div class="ex-cta"><button type="button" class="btn primary" data-start="emdr">Begin met verwerken</button><button type="button" class="btn ghost" data-go="calm">Tot rust komen</button></div>' +
    '</div></section>';
}
