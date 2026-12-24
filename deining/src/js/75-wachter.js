/* ---------- 1.7.0: over sessies heen kijken, en na het moment zelf ----------
   De wachter let op drie patronen die je in één sessie niet ziet, en benoemt ze rustig:
   1. het zakt niet: na drie sessies over hetzelfde voorval nog 4 of hoger, of het loopt steeds weer op;
   2. steeds dezelfde gedachte: drie verschillende voorvallen met dezelfde negatieve gedachte;
   3. te vaak: vandaag al verwerkt, of vier keer of meer in een week.
   Hij blokkeert nooit. De grenzen zijn een voorzichtige keuze van Deining, geen onderzochte afkapwaarden.
   Daarnaast de terugblik op het echte leven: de datum van een flashforward en de kleine stap na een herinnering. */

const WATCH = { sessions: 3, sud: 4, sameNc: 3, ncDays: 90, perWeek: 4, stuckDays: 120 };
const DAY = 86400000;
const normText = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/* Sessies waarin echt verwerkt is (er was een spanningscijfer en minstens één set). */
function workedSessions() { return Journal.all().filter((e) => e && e.kind === 'emdr' && e.sudStart != null && (e.sets || 0) > 0); }
/* Vervolgsessies horen bij elkaar via root; bij oudere sessies (voor 1.7.0) via dezelfde naam. */
function eventGroups(list) {
  const groups = [], byKey = new Map();
  list.slice().sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0)).forEach((e) => {
    const keys = ['r:' + (e.root || e.id), 'i:' + e.id].concat(normText(e.label) ? ['l:' + normText(e.label)] : []);
    let g = keys.map((k) => byKey.get(k)).find(Boolean);
    if (!g) { g = { items: [] }; groups.push(g); }
    g.items.push(e);
    keys.concat('r:' + e.id).forEach((k) => { if (!byKey.has(k)) byKey.set(k, g); });
  });
  return groups;
}
const lastSud = (e) => (e.sudEnd != null ? e.sudEnd : e.sudStart);
/* Later cijfer over een sessie: na een dag, bij de volgende sessie of na een week. Het laatst gegeven cijfer telt. */
function laterSud(e) {
  let best = null;
  [[e.fu1, e.fu1At], [e.reeval, e.reevalAt], [e.fu7, e.fu7At]].forEach(([v, at]) => { if (v != null && v >= 0 && (!best || (at || 0) >= best.at)) best = { v, at: at || 0 }; });
  return best ? best.v : undefined;
}

const Watch = {
  /* De patronen van nu. key verandert als er iets bij komt, zodat 'Begrepen' alleen dit geldt. */
  patterns(now = Date.now()) {
    const out = [], all = workedSessions();
    eventGroups(all.filter((e) => now - (e.startedAt || 0) < WATCH.stuckDays * DAY)).forEach((g) => {
      const n = g.items.length;
      if (n < WATCH.sessions) return;
      const last = g.items[n - 1], later = laterSud(last), cur = later != null ? later : lastSud(last);
      const rises = g.items.filter((e) => { const v = laterSud(e); return v != null && v >= lastSud(e) + 2; }).length;
      if (cur < WATCH.sud && rises < 2) return;
      out.push({
        kind: 'stuck', key: 'stuck:' + (last.root || last.id) + ':' + n, ids: g.items.map((e) => e.id),
        title: 'Dit voorval zakt niet goed',
        text: 'Je werkte ' + n + ' keer aan ' + quoteOr(last.label, 'hetzelfde voorval') + '. ' +
          (cur >= WATCH.sud ? 'De spanning is nog een ' + cur + '.' : 'Na een sessie loopt de spanning steeds weer op.') +
          ' Dan is het vaak geen klein voorval meer. Een therapeut kan met je kijken wat er nog onder zit. Dat ligt niet aan jou.',
        report: 'Na ' + n + ' sessies over ' + quoteOr(last.label, 'hetzelfde voorval') + (cur >= WATCH.sud ? ' is de spanning nog ' + cur + '.' : ' loopt de spanning na de sessies steeds weer op.')
      });
    });
    const byNc = new Map();
    eventGroups(all.filter((e) => now - (e.startedAt || 0) < WATCH.ncDays * DAY)).forEach((g) => {
      const ncs = new Map();
      /* 1.8.0: bij een flashforward ligt 'Ik ben machteloos' vast. Die zin zegt dus niets over een patroon. */
      g.items.forEach((e) => { if (normText(e.nc) && !(e.type === 'flashforward' && normText(e.nc) === normText(FF_NC))) ncs.set(normText(e.nc), e.nc); });
      ncs.forEach((nc, k) => { const x = byNc.get(k) || { nc, n: 0, ids: [] }; x.n++; x.nc = nc; x.ids.push(...g.items.map((e) => e.id)); byNc.set(k, x); });
    });
    byNc.forEach((x, k) => {
      if (x.n < WATCH.sameNc) return;
      out.push({
        kind: 'nc', key: 'nc:' + k + ':' + x.n, ids: x.ids, title: 'Steeds dezelfde gedachte',
        text: 'Bij ' + x.n + ' verschillende voorvallen hoorde dezelfde gedachte: ‘' + x.nc + '’. Dat kan wijzen op iets wat al langer meespeelt. Per voorval verwerken helpt dan minder. Het is goed om dit met je huisarts of een therapeut te bespreken.',
        report: 'Dezelfde negatieve gedachte bij ' + x.n + ' verschillende voorvallen: ‘' + x.nc + '’.'
      });
    });
    return out;
  },
  dismissed() { const d = Store.get('watchSeen', []); return Array.isArray(d) ? d : []; },
  dismiss(key) { Store.set('watchSeen', this.dismissed().filter((k) => k !== key).concat(key).slice(-40)); },
  /* Voor het beginscherm: het eerste patroon dat je nog niet gezien hebt. */
  open() { const seen = this.dismissed(); return this.patterns().find((p) => !seen.includes(p.key)) || null; },
  recent(now = Date.now()) {
    const all = workedSessions(), today = dayKey(now);
    return { today: all.filter((e) => dayKey(e.startedAt || 0) === today).length, week: all.filter((e) => now - (e.startedAt || 0) < 7 * DAY).length };
  }
};
function quoteOr(s, other) { return s ? '‘' + s + '’' : other; }

/* Aan het begin van een verwerksessie: vandaag al gedaan, of vaak deze week? Benoemen en laten kiezen. */
async function tooOftenCheck() {
  const n = Watch.recent();
  if (!n.today && n.week < WATCH.perWeek) return 'ok';
  const r = await ask({
    title: n.today ? 'Je hebt vandaag al verwerkt' : 'Je verwerkt veel deze week',
    text: [n.today ? 'Verwerken gaat na een sessie vaak nog een tijd door. Geef het liever een nacht, en ga morgen verder.' : 'Je deed al ' + n.week + ' sessies in zeven dagen. Verwerken kost energie, en rust ertussen hoort erbij.',
      'Je mag zelf kiezen.'],
    input: { type: 'choices', options: [
      { value: 'stop', label: n.today ? 'Morgen verder' : 'Een andere dag', hint: 'aanbevolen' },
      { value: 'calm', label: 'Nu een rustige oefening' },
      { value: 'go', label: 'Toch nu verwerken' }
    ] }
  });
  return r.value === 'go' ? 'ok' : r.value;
}

function watchHtml(p, home) {
  return '<section class="fu watch"' + (home ? ' id="watch"' : '') + '><h3>' + esc(p.title) + '</h3><p>' + esc(p.text) + '</p>' +
    '<div class="fu-row"><button type="button" class="btn ghost sm" data-go="overview">Overzicht maken</button>' +
    (home ? '<button type="button" class="link-btn" data-watch-ok>Begrepen</button>' : '') + '</div></section>';
}
function bindWatch(root, p) {
  const b = $('[data-watch-ok]', root);
  if (b) b.addEventListener('click', () => { Watch.dismiss(p.key); $('#watch', root).remove(); });
}

/* ---- Hoe ging het in het echt? ---- */
const RealLife = {
  later: new Set(),
  due(now = Date.now()) {
    for (const e of Journal.all()) {
      if (e.kind !== 'emdr' || this.later.has(e.id)) continue;
      if (isDayKey(e.eventAt) && e.eventHow == null) {
        const at = new Date(e.eventAt + 'T00:00:00').getTime();
        if (dayKey(now) > e.eventAt && now - at < 31 * DAY) return { e, kind: 'event' };
      }
      /* De kleine stap: samen met de terugblik na een week; hier alleen als die terugblik al gegeven is. */
      if (e.step && e.stepHow == null && e.fu7 != null && e.fu7 >= 0 && now - (e.endedAt || 0) < 31 * DAY) return { e, kind: 'step' };
    }
    return null;
  }
};
const rlBtn = (how, label, cls) => '<button type="button" class="btn ' + (cls || 'ghost') + ' sm" data-rl="' + how + '">' + esc(label) + '</button>';
function realLifeHtml(d) {
  const e = d.e;
  if (d.kind === 'event') {
    return '<section class="fu" id="rl"><h3>Hoe ging het?</h3><p>Je zag op tegen ' + esc(quoteOr(e.label, 'iets wat nog moest komen')) + '. Dat moment is geweest. Hoe ging het in het echt?</p><div class="fu-row">' +
      rlBtn('goed', 'Goed, of goed genoeg') + rlBtn('mis', 'Er ging iets mis') + rlBtn('niet', 'Het ging niet door') + '<button type="button" class="link-btn" data-rl-later>Nu niet</button></div></section>';
  }
  return '<section class="fu" id="rl"><h3>Je kleine stap</h3><p>Je nam je voor: ' + esc(quoteOr(e.step, 'een kleine stap')) + '. Is het gelukt?</p><div class="fu-row">' +
    rlBtn('ja', 'Ja') + rlBtn('deels', 'Een beetje') + rlBtn('nee', 'Nog niet') + '<button type="button" class="link-btn" data-rl-later>Nu niet</button></div></section>';
}
function bindRealLife(root, d) {
  const box = $('#rl', root);
  if (!box) return;
  const say = (title, text, extra) => { box.innerHTML = '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (extra || ''); };
  box.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.rlLater != null) { RealLife.later.add(d.e.id); box.remove(); return; }
    if (b.dataset.rlDate != null) {
      const f = $('#rl-date', box), v = f.value;
      if (!isDayKey(v) || v < dayKey(Date.now())) { if (f.reportValidity) f.reportValidity(); return; }
      Journal.update(d.e.id, { eventAt: v, eventHow: null });
      say('Genoteerd', 'De dag erna vraag ik hoe het ging.');
      return;
    }
    if (b.dataset.rlGo != null) {
      if (!Store.get('accepted', null)) { App.go('disclaimer', { first: true }); return; }
      /* De vaste gedachten van een flashforward horen niet bij een herinnering: die kies je dan zelf. */
      runProtocol({ prefill: { prefilled: true, type: 'herinnering', label: d.e.label || '', nc: d.e.nc && d.e.nc !== FF_NC ? d.e.nc : '', pc: d.e.pc && d.e.pc !== FF_PC ? d.e.pc : '' } });
      return;
    }
    const how = b.dataset.rl;
    if (!how) return;
    if (d.kind === 'step') {
      Journal.update(d.e.id, { stepHow: how, stepAt: Date.now() });
      say('Je kleine stap', how === 'ja' ? 'Mooi dat je het gedaan hebt. Zo merk je dat het in het echt ook kan.' : how === 'deels' ? 'Een begin telt ook. Volgende keer gaat het vaak makkelijker.' : 'Dat geeft niet. Maak de stap kleiner, of speel hem eerst een keer af in gedachten.');
      return;
    }
    Journal.update(d.e.id, { eventHow: how, eventHowAt: Date.now() });
    if (how === 'goed') say('Fijn', 'Je zag ertegen op, en het ging goed genoeg. Sta daar even bij stil. Het staat in je logboek.');
    else if (how === 'mis') say('Vervelend dat het misging', 'Als dat moment nog naar voelt, kun je het verwerken als herinnering. Wat je al invulde, staat er dan vast.', '<div class="fu-row"><button type="button" class="btn primary sm" data-rl-go>Dit moment verwerken</button><button type="button" class="link-btn" data-rl-later>Nu niet</button></div>');
    else say('Het ging niet door', 'Is er een nieuwe datum? Dan vraag ik het de dag erna.', '<div class="fu-row"><input type="date" id="rl-date" aria-label="Nieuwe datum" min="' + dayKey(Date.now()) + '"><button type="button" class="btn ghost sm" data-rl-date>Bewaren</button><button type="button" class="link-btn" data-rl-later>Laat maar</button></div>');
  });
}
