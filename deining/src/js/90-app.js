/* ---------- Start ---------- */
function onGlobalClick(e) {
  const t = e.target.closest('[data-go],[data-calm],[data-start]');
  if (!t || !$('#app').contains(t)) return;
  if (t.dataset.go) { App.go(t.dataset.go, t.dataset.tab ? { tab: t.dataset.tab } : {}); return; }
  if (!Store.get('accepted', null)) { App.go('disclaimer', { first: true }); return; }
  if (t.dataset.calm) { runCalm(t.dataset.calm); return; }
  if (t.dataset.start === 'emdr') runProtocol({ example: t.dataset.example || null });
}

/* Kleine reacties: een zachte lichtvlek waar je drukt, en een zachte klank bij een keuze. */
const GLOW_SEL = '.btn,.choice,.tick,.chip,.tool,.pill,.cog,.bls-btn';
function onPressGlow(e) {
  const t = e.target.closest(GLOW_SEL);
  if (!t || !livingOn() || t.disabled) return;
  const r = t.getBoundingClientRect();
  t.style.setProperty('--gx', (e.clientX - r.left).toFixed(0) + 'px');
  t.style.setProperty('--gy', (e.clientY - r.top).toFixed(0) + 'px');
  t.classList.remove('glow'); void t.offsetWidth; t.classList.add('glow');
  clearTimeout(t._glowT);
  t._glowT = setTimeout(() => t.classList.remove('glow'), 700);
}
function onPickSound(e) {
  if (!Settings.g().uiSound || BLS.isRunning()) return;
  const t = e.target.closest('.choice,.tick,.chip,.btn.primary,.cog');
  if (!t || t.disabled) return;
  if (t.classList.contains('tick')) Sound.ui('pick', +t.dataset.v);
  else if (t.classList.contains('btn')) Sound.ui('go');
  else Sound.ui('pick');
}

function boot(data) {
  document.documentElement.lang = LANG;
  if (EN) {
    if (document.title === 'Deining Zelf-EMDR') document.title = 'Deining Self-EMDR';
    $('#bls-paused').textContent = 'Paused';
  }
  if (window.deiningNative && window.deiningNative.lang) window.deiningNative.lang(LANG);
  if (window.deiningNative && window.deiningNative.mac) {
    document.documentElement.classList.add('mac-app');
    if (window.deiningNative.translucent) document.documentElement.classList.add('translucent');
    const strip = document.createElement('div');
    strip.className = 'drag-strip';
    document.body.appendChild(strip);
  }
  Settings.load();
  document.documentElement.classList.toggle('still', !livingOn());
  BLS.mount();
  Sheet.mount();
  const unlock = () => {
    Sound.unlock();
    if (Settings.g().speech) Speech.unlock();
    document.removeEventListener('pointerdown', unlock, true);
    document.removeEventListener('keydown', unlock, true);
  };
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);
  document.addEventListener('click', onGlobalClick);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) WakeLock.acquire(); });
  /* 1.8.0: staat het beginscherm al een tijd open en is er intussen iets om op terug te kijken, dan verschijnt de vraag als je terugkomt. */
  window.addEventListener('focus', () => { if (App.view === 'home' && !App.asked && !$('.fu') && !Sheet.isOpen() && !Session.isOpen() && Remind.waiting()) App.go('home'); });
  document.addEventListener('pointerdown', onPressGlow);
  document.addEventListener('click', onPickSound);
  /* Mac-app: snelstart vanuit de menubalk of het Dock */
  if (window.deiningNative && typeof window.deiningNative.onGo === 'function') {
    window.deiningNative.onGo((where) => {
      if (BLS.isRunning() || Session.isOpen()) return;
      Sheet.close(null);
      if (!Store.get('accepted', null)) { App.go('disclaimer', { first: true }); return; }
      if (where && where.calm) runCalm(where.calm);
      else if (where && where.view) App.go(where.view);
    });
  }
  if (Settings.g().speech) setTimeout(() => Speech.warm(), 1500);
  Remind.start();
  const views = ['home', 'calm', 'settings', 'journal', 'help', 'examples', 'overview'];
  if (!Store.get('accepted', null)) App.go('disclaimer', { first: true });
  else {
    /* Net van taal gewisseld: terug naar waar je was. */
    let back = null;
    try { back = sessionStorage.getItem('deining.langBack'); sessionStorage.removeItem('deining.langBack'); } catch (e) { /* niets */ }
    if (back === 'settings') App.go('settings', { tab: 'general' });
    else App.go(data && views.includes(data.view) ? data.view : 'home');
  }
  try {
    if (window.claude && window.claude.hot && window.claude.hot.snapshot) {
      window.claude.hot.snapshot(() => ({ view: App.view === 'session' ? 'home' : App.view }));
    }
  } catch (e) { /* niets */ }
}

if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(boot);
else boot((window.claude && window.claude.hot && window.claude.hot.data) || {});
