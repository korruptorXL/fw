/* ---------- Start ---------- */
function onGlobalClick(e) {
  const t = e.target.closest('[data-go],[data-calm],[data-start]');
  if (!t || !$('#app').contains(t)) return;
  if (t.dataset.go) { App.go(t.dataset.go, t.dataset.tab ? { tab: t.dataset.tab } : {}); return; }
  if (!Store.get('accepted', null)) { App.go('disclaimer', { first: true }); return; }
  if (t.dataset.calm) { runCalm(t.dataset.calm); return; }
  if (t.dataset.start === 'emdr') runProtocol({ example: t.dataset.example || null });
}

function boot(data) {
  document.documentElement.lang = 'nl';
  if (window.deiningNative && window.deiningNative.mac) {
    document.documentElement.classList.add('mac-app');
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
  if (Settings.g().speech) setTimeout(() => Speech.warm(), 1500);
  const views = ['home', 'calm', 'settings', 'journal', 'help', 'examples'];
  if (!Store.get('accepted', null)) App.go('disclaimer', { first: true });
  else App.go(data && views.includes(data.view) ? data.view : 'home');
  try {
    if (window.claude && window.claude.hot && window.claude.hot.snapshot) {
      window.claude.hot.snapshot(() => ({ view: App.view === 'session' ? 'home' : App.view }));
    }
  } catch (e) { /* niets */ }
}

if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(boot);
else boot((window.claude && window.claude.hot && window.claude.hot.data) || {});
