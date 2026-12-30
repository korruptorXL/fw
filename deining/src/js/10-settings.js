/* ---------- Instellingen ----------
   Twee profielen: 'calm' (tot rust komen: traag, korte sets) en 'process' (verwerken: sneller, langere sets).
   De opties volgen wat gangbare EMDR-apps bieden: vorm, kleur, grootte, pad, beweging, lichtbalk,
   twee lichten, tonen met stereo, achtergrondgeluid, trillen, tempo, setlengte, aftellen en presets. */

const PROFILE_DEFAULTS = {
  calm: {
    mode: 'ball', shape: 'glow', size: 46, color: '#ffd7a6', glow: 70, path: 'horizontal', motion: 'smooth',
    width: 84, offsetY: 0, edgePause: 120, trail: true, bg: 'sea', brightness: 90,
    soundOn: true, sound: 'tone', pitch: 330, length: 180, volume: 55, stereo: 100,
    ambient: 'sea', ambientVolume: 30,
    bpm: 60, cycles: 8, countdown: 0, fade: true,
    haptic: false, hapticMs: 25
  },
  process: {
    mode: 'ball', shape: 'circle', size: 40, color: '#bff0de', glow: 45, path: 'horizontal', motion: 'smooth',
    width: 90, offsetY: 0, edgePause: 0, trail: false, bg: 'sea', brightness: 95,
    soundOn: true, sound: 'tone', pitch: 440, length: 110, volume: 60, stereo: 100,
    ambient: 'none', ambientVolume: 25,
    bpm: 120, cycles: 24, countdown: 3, fade: true,
    haptic: false, hapticMs: 20,
    /* 1.4.0: extra taak bij alleen geluid (tik bij een hogere toon), en sets in EMDR 2.0-stijl (30 seconden, eerst de spanning opzoeken) */
    toneTask: true, emdr2: false
  }
};

const GENERAL_DEFAULTS = { speech: false, voice: '', voiceEn: '', rate: 1, reveal: true, wake: true, living: true, waves: true, uiSound: true, pad: false, padStrength: 0.6, padSwap: false,
  /* 1.8.0: geluid op het beginscherm, en een melding van de Mac-app als er iets klaarstaat. Allebei standaard uit. */
  homeSound: false, notify: false };

const PRESETS = {
  calm: [
    { id: 'zacht', name: 'Zacht licht', desc: 'Warme gloed op de horizon, zachte toon, zee', set: { mode: 'ball', shape: 'glow', color: '#ffd7a6', bpm: 60, sound: 'tone', pitch: 330, length: 180, ambient: 'sea', motion: 'smooth', edgePause: 120, trail: true, soundOn: true, bg: 'sea', path: 'horizontal' } },
    { id: 'vlinder', name: 'Vlinder', desc: 'Fladderende vlinder, druppels', set: { mode: 'ball', shape: 'butterfly', color: '#c9b6ff', size: 52, bpm: 56, sound: 'drop', pitch: 520, length: 160, ambient: 'none', motion: 'smooth', edgePause: 80, trail: false, soundOn: true, path: 'arc' } },
    { id: 'ogen-dicht', name: 'Ogen dicht', desc: 'Geen beeld, druppels en regen', set: { mode: 'none', bpm: 54, sound: 'drop', pitch: 480, length: 160, ambient: 'rain', soundOn: true } },
    { id: 'hartslag', name: 'Hartslag', desc: 'Twee lichten, zachte trom op rusttempo', set: { mode: 'twolights', color: '#ff9e8a', bpm: 58, sound: 'drum', pitch: 90, length: 220, ambient: 'brown', soundOn: true, motion: 'smooth' } }
  ],
  process: [
    { id: 'standaard', name: 'Standaard', desc: 'Bol, 120 per minuut, zachte toon', set: { mode: 'ball', shape: 'circle', color: '#bff0de', size: 40, bpm: 120, sound: 'tone', pitch: 440, length: 110, path: 'horizontal', motion: 'smooth', ambient: 'none', cycles: 24, soundOn: true, bg: 'sea' } },
    { id: 'lichtbalk', name: 'Lichtbalk', desc: 'Rij lampjes, korte tikken', set: { mode: 'lightbar', color: '#ffd7a6', bpm: 120, sound: 'click', pitch: 700, length: 40, soundOn: true, bg: 'night' } },
    { id: 'twee-lichten', name: 'Twee lichten', desc: 'Links en rechts om de beurt, houtblok', set: { mode: 'twolights', color: '#9cc9ff', bpm: 110, sound: 'wood', pitch: 600, length: 80, soundOn: true, bg: 'night' } },
    { id: 'intensief', name: 'Intensief', desc: 'Sneller, wisselend pad, tikken', set: { mode: 'ball', shape: 'circle', bpm: 160, sound: 'click', pitch: 800, length: 40, path: 'alternate', motion: 'smooth', soundOn: true } },
    { id: 'alleen-geluid', name: 'Alleen geluid', desc: 'Ogen dicht, tonen links en rechts', set: { mode: 'none', bpm: 120, sound: 'tone', pitch: 520, length: 90, soundOn: true } }
  ]
};

const OPT = {
  mode: [['ball', 'Bewegend licht'], ['lightbar', 'Lichtbalk'], ['twolights', 'Twee lichten'], ['none', 'Geen beeld']],
  shape: [['circle', 'Bol'], ['glow', 'Gloed'], ['ring', 'Ring'], ['star', 'Ster'], ['heart', 'Hart'], ['butterfly', 'Vlinder']],
  path: [['horizontal', 'Horizontaal'], ['diagUp', 'Schuin omhoog'], ['diagDown', 'Schuin omlaag'], ['arc', 'Boog'], ['infinity', 'Liggende acht'], ['alternate', 'Wisselend']],
  motion: [['smooth', 'Vloeiend'], ['linear', 'Gelijkmatig'], ['jump', 'Springend']],
  bg: [['sea', 'Zee'], ['night', 'Nacht'], ['black', 'Zwart'], ['mist', 'Mist'], ['day', 'Licht']],
  sound: [['tone', 'Zachte toon'], ['click', 'Tik'], ['drop', 'Druppel'], ['wood', 'Houtblok'], ['chime', 'Klokje'], ['drum', 'Zachte trom'], ['puff', 'Ruisje'], ['sweep', 'Glijdende toon']],
  ambient: [['none', 'Geen'], ['sea', 'Zee'], ['rain', 'Regen'], ['brown', 'Zacht ruisen']],
  countdown: [[0, 'Geen'], [3, (EN ? '3 counts' : '3 tellen')], [5, (EN ? '5 counts' : '5 tellen')]]
};

const COLORS = ['#ffd7a6', '#bff0de', '#f4f7f5', '#9cc9ff', '#c9b6ff', '#ff9e8a', '#ffe58a', '#a8e6a1'];
const COLOR_NAMES = EN
  ? { '#ffd7a6': 'warm light', '#bff0de': 'sea glass', '#f4f7f5': 'white', '#9cc9ff': 'sky blue', '#c9b6ff': 'lavender', '#ff9e8a': 'coral', '#ffe58a': 'yellow', '#a8e6a1': 'green' }
  : { '#ffd7a6': 'warm licht', '#bff0de': 'zeeglas', '#f4f7f5': 'wit', '#9cc9ff': 'hemelsblauw', '#c9b6ff': 'lavendel', '#ff9e8a': 'koraal', '#ffe58a': 'geel', '#a8e6a1': 'groen' };

/* Grenzen per getal, zodat oude of beschadigde instellingen nooit een set laten vastlopen. */
const RANGES = {
  size: [16, 120], glow: [0, 100], width: [40, 100], offsetY: [-60, 60], edgePause: [0, 400], brightness: [30, 100],
  pitch: [60, 1200], length: [30, 400], volume: [0, 100], stereo: [30, 100], ambientVolume: [0, 100],
  bpm: [20, 240], cycles: [4, 80], countdown: [0, 5], hapticMs: [10, 80], rate: [0.7, 1.3], padStrength: [0.1, 1]
};
function sanitize(saved, def) {
  const out = {};
  const src = saved && typeof saved === 'object' ? saved : {};
  Object.keys(def).forEach((k) => {
    const d = def[k], v = src[k];
    if (typeof d === 'number') {
      const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? +v : NaN;
      out[k] = Number.isFinite(n) ? clamp(n, (RANGES[k] || [-Infinity])[0], (RANGES[k] || [0, Infinity])[1]) : d;
    } else if (typeof d === 'boolean') out[k] = typeof v === 'boolean' ? v : d;
    else if (k === 'color') out[k] = typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
    else if (OPT[k]) out[k] = OPT[k].some(([o]) => String(o) === String(v)) ? v : d;
    else out[k] = typeof v === 'string' ? v : d;
  });
  return out;
}

const Settings = {
  data: null,
  load() {
    const s = Store.get('settings', null) || {};
    this.data = {
      calm: sanitize(s.calm, PROFILE_DEFAULTS.calm),
      process: sanitize(s.process, PROFILE_DEFAULTS.process),
      general: sanitize(s.general, GENERAL_DEFAULTS)
    };
  },
  save() { Store.set('settings', this.data); },
  p(name) { return this.data[name]; },
  g() { return this.data ? this.data.general : GENERAL_DEFAULTS; },
  resetProfile(name) { this.data[name] = Object.assign({}, PROFILE_DEFAULTS[name]); this.save(); },
  resetAll() {
    this.data = {
      calm: Object.assign({}, PROFILE_DEFAULTS.calm),
      process: Object.assign({}, PROFILE_DEFAULTS.process),
      general: Object.assign({}, GENERAL_DEFAULTS)
    };
    this.save();
  }
};

/* Levende zee: golven, vogels en licht dat meebeweegt. Uit als het apparaat minder beweging vraagt. */
function livingOn() { return !!Settings.g().living && !reducedMotion(); }

function bpmZone(bpm) { return EN ? (bpm < 75 ? 'calm' : bpm <= 135 ? 'standard' : 'fast') : bpm < 75 ? 'rustig' : bpm <= 135 ? 'standaard' : 'snel'; }
function setSeconds(p, cycles) { return Math.round(((cycles ?? p.cycles) * 2 * 60) / p.bpm); }

/* Zonder beeld valt er geen licht te volgen: dezelfde zin, maar dan over de tonen. */
function forMode(p, str) {
  if (EN) return p.mode !== 'none' ? str : String(str).replace(/\b([Ff])ollow the light\b( with your eyes)?/g, (_, v) => (v === 'F' ? 'L' : 'l') + 'isten to the tones');
  return p.mode !== 'none' ? str : String(str).replace(/\b([Vv])olg het licht\b( met je ogen)?/g, (_, v) => (v === 'V' ? 'L' : 'l') + 'uister naar de tonen');
}

/* Wat zeg je tegen iemand bij deze weergave? */
function followText(p) {
  if (p.mode === 'none') return 'Ogen dicht. Luister naar de tonen.';
  if (p.mode === 'lightbar' || p.mode === 'twolights') return 'Volg de lichtjes met je ogen.';
  return 'Volg het licht met je ogen.';
}
