/* ---------- Taal ----------
   Eén app, twee talen. De teksten staan in de broncode in het Nederlands. Bij het bouwen zet tools/vertaal.js er het
   Engels naast (zie src/i18n/en.json). De taal ligt vast zolang de pagina open is; wisselen laadt de app opnieuw.
   Eerste keer: de taal van het apparaat. Wie al gegevens van voor 1.9 heeft, houdt Nederlands. */
const LANG = (() => {
  if (window.DEINING_LANG) return window.DEINING_LANG === 'en' ? 'en' : 'nl'; /* voor de tests */
  let v = null, old = false;
  try {
    v = JSON.parse(localStorage.getItem('deining.lang') || 'null');
    old = ['accepted', 'settings', 'journal'].some((k) => localStorage.getItem('deining.' + k) != null);
  } catch (e) { v = null; }
  if (v !== 'nl' && v !== 'en') {
    v = old || /^nl/i.test(navigator.language || 'nl') ? 'nl' : 'en';
    try { localStorage.setItem('deining.lang', JSON.stringify(v)); } catch (e) { /* niets */ }
  }
  return v;
})();
const EN = LANG === 'en';
const LOCALE = EN ? 'en-GB' : 'nl-NL';
/* Hoe heet het apparaat in de tekst? Alleen in de app zelf doet dat ertoe. */
const ON_MAC = !!(window.deiningNative && window.deiningNative.mac);

/* ---------- Hulpfuncties ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cap = (s) => { const t = String(s ?? ''); return t.charAt(0).toUpperCase() + t.slice(1); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/* Sjabloon met woorden van de gebruiker: {naam} wordt veilig ingevoegd en gemarkeerd. */
function tpl(str, vars = {}) {
  return esc(str).replace(/\{(\w+)\}/g, (_, k) => {
    const v = vars[k];
    if (v == null || v === '') return '';
    return '<q class="own">' + esc(v) + '</q>';
  });
}
/* Zelfde sjabloon als platte tekst, voor voorlezen en voor de tekst tijdens een set. */
function tplPlain(str, vars = {}) {
  return String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? '' : String(vars[k])));
}

/* Opslag in localStorage. Is die geblokkeerd (privévenster), dan onthoudt de app het voor deze sessie in het geheugen. */
const Store = {
  prefix: 'deining.',
  mem: {},
  /* Sleutels waarvan het bewaren mislukte (opslag vol): dan is het geheugen nieuwer dan wat er in localStorage staat. */
  stale: new Set(),
  get(key, fallback) {
    let v = null;
    if (!this.stale.has(key)) { try { v = localStorage.getItem(this.prefix + key); } catch (e) { v = null; } }
    if (v == null && Object.prototype.hasOwnProperty.call(this.mem, key)) v = this.mem[key];
    if (v == null) return fallback;
    try { return JSON.parse(v); } catch (e) { return fallback; }
  },
  set(key, val) {
    const json = JSON.stringify(val);
    this.mem[key] = json;
    try { localStorage.setItem(this.prefix + key, json); this.stale.delete(key); return true; } catch (e) { this.stale.add(key); return false; }
  },
  remove(key) {
    delete this.mem[key];
    this.stale.delete(key);
    try { localStorage.removeItem(this.prefix + key); } catch (e) { /* niets */ }
  }
};

/* Signaal om een begeleide flow te onderbreken (pauze, afsluiten, stoppen). */
class Signal extends Error {
  constructor(kind, data) { super(kind); this.kind = kind; this.data = data; }
}

const WakeLock = {
  lock: null, want: false, busy: false,
  native(on) { try { if (window.deiningNative && window.deiningNative.wake) window.deiningNative.wake(on); } catch (e) { /* niets */ } },
  async on() {
    this.want = !!Settings.g().wake;
    if (this.want) this.native(true);
    await this.acquire();
  },
  /* De browser laat het slot los zodra de pagina uit beeld is. Kom je terug, dan vragen we het opnieuw (zie 90-app.js). */
  async acquire() {
    if (!this.want || this.lock || this.busy || document.hidden || !('wakeLock' in navigator)) return;
    this.busy = true;
    try {
      const l = await navigator.wakeLock.request('screen');
      if (!this.want) { try { await l.release(); } catch (e) { /* niets */ } } else {
        this.lock = l;
        if (l.addEventListener) l.addEventListener('release', () => { if (this.lock === l) this.lock = null; });
      }
    } catch (e) { this.lock = null; }
    this.busy = false;
  },
  async off() {
    this.want = false;
    this.native(false);
    try { if (this.lock) await this.lock.release(); } catch (e) { /* niets */ }
    this.lock = null;
  }
};

const Haptics = {
  supported: typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function',
  buzz(ms) { try { if (this.supported) navigator.vibrate(ms); } catch (e) { /* niets */ } }
};

const fmtDay = (ts) => new Date(ts).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = (ts) => new Date(ts).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
/* Een dag als 'jjjj-mm-dd' in de eigen tijdzone (voor de datum van een flashforward). */
function dayKey(ts) { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const isDayKey = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s + 'T12:00:00').getTime());
const fmtTime = (ts) => new Date(ts).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

/* Kleuren */
function hexRgb(hex) {
  let h = String(hex || '#ffffff').replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; };
function mix(hex, hex2, t) {
  const a = hexRgb(hex), b = hexRgb(hex2);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
}

/* Kleine SVG-iconen, lijnstijl */
const ICON = {
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/></svg>',
  buoy: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/><path d="M6.4 6.4l3.4 3.4M14.2 14.2l3.4 3.4M17.6 6.4l-3.4 3.4M9.8 14.2l-3.4 3.4"/></svg>',
  shell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19.5C7 17.5 3.5 13 4.6 8.8 5.6 5.4 9 4 12 4s6.4 1.4 7.4 4.8c1.1 4.2-2.4 8.7-7.4 10.7z"/><path d="M12 19.5V4M12 19.5 8 5M12 19.5 16 5"/></svg>',
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/></svg>',
  mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10z"/><path d="M17 10l4 4M21 10l-4 4"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>',
  wave: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 3 2"/><path d="M3 18c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 3 2"/><circle cx="12" cy="7" r="2.4"/></svg>',
  lights: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="2.5"/><circle cx="18.5" cy="12" r="2.5"/><path d="M9.5 12h5" stroke-dasharray="1.5 2"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
};
