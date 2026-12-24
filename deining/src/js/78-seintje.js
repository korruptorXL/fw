/* ---------- 1.8.0: een seintje op het juiste moment ----------
   De terugblik na een dag en een week, de dag na een flashforward en je kleine stap verschijnen alleen als je Deining
   opent. Wie dat vergeet, mist juist de controle of het rustig is gebleven. Daarom kun je de momenten in je eigen
   agenda zetten, met een agendabestand dat hier op het apparaat wordt gemaakt. In de Mac-app komt er, als je dat
   aanzet, ook een gewone melding zolang de app draait. Allebei zeggen ze alleen "Deining: even terugkijken". */
const REMIND_TEXT = 'Deining: even terugkijken';
const Remind = {
  /* Welke momenten horen bij deze sessie? Dezelfde dagen waarop het beginscherm er zelf naar vraagt. */
  moments(e, now = Date.now()) {
    const base = e.endedAt || now, day = (n) => dayKey(parkDay(n, base)), list = [];
    const ev = isDayKey(e.eventAt) ? e.eventAt : null;
    if (ev) list.push({ id: 'event', day: dayKey(parkDay(1, new Date(ev + 'T12:00:00').getTime())), label: 'De dag erna: hoe ging het?' });
    /* Na het moment zelf vraagt Deining naar dat moment, niet meer naar het beeld. */
    const free = (k) => !ev || k <= ev;
    if (free(day(1))) list.push({ id: 'day', day: day(1), label: 'Terugblik na een dag' });
    if (free(day(7))) list.push({ id: 'week', day: day(7), label: e.step ? 'Terugblik na een week, en je kleine stap' : 'Terugblik na een week' });
    return list.sort((a, b) => (a.day < b.day ? -1 : 1));
  },
  /* Een agendabestand (iCalendar). Tijden zonder tijdzone: dan geldt de klok van het apparaat. */
  ics(days, time) {
    const pad = (n) => String(n).padStart(2, '0'), d = new Date();
    const stamp = d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Deining//NL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    days.forEach((k) => L.push('BEGIN:VEVENT', 'UID:' + uid() + '@deining', 'DTSTAMP:' + stamp, 'DTSTART:' + k.replace(/-/g, '') + 'T' + time.replace(':', '') + '00', 'DURATION:PT10M',
      'SUMMARY:' + REMIND_TEXT, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + REMIND_TEXT, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'));
    return L.concat('END:VCALENDAR', '').join('\r\n');
  },
  /* Paneel: welke momenten, hoe laat, en het bestand bewaren. */
  async sheet(moments) {
    Files.prep();
    const v = await Sheet.open({
      title: 'Een seintje in je agenda',
      text: 'Je krijgt een klein bestand. Open het, dan zet je agenda de momenten erin. Er staat alleen: ' + REMIND_TEXT + '. Nooit waar het over ging.',
      html: '<div class="ov-list rm-list">' + moments.map((m) => '<label class="ov-check"><input type="checkbox" data-rm="' + esc(m.day) + '" checked><span>' + esc(m.label) + '<small>' + esc(cap(fmtDay(new Date(m.day + 'T12:00:00').getTime()))) + '</small></span></label>').join('') + '</div>' +
        '<label class="f-label" for="rm-time">Hoe laat?</label><input type="time" id="rm-time" value="19:00">',
      options: [{ label: 'Agendabestand bewaren', value: 'go', kind: 'primary' }, { label: 'Laat maar', value: null }]
    });
    if (v !== 'go') return null;
    const card = $('#sheet .sheet-card'), days = $$('[data-rm]:checked', card).map((x) => x.dataset.rm);
    const time = /^\d\d:\d\d$/.test($('#rm-time', card).value) ? $('#rm-time', card).value : '19:00';
    if (!days.length) return null;
    const r = await Files.save('deining-seintje.ics', this.ics([...new Set(days)], time), 'text/calendar');
    const when = [...new Set(days)].map((k) => fmtDay(new Date(k + 'T12:00:00').getTime())).join(', ');
    await Sheet.open({
      title: r === 'ok' ? 'Bijna klaar' : 'Niet bewaard',
      text: r === 'ok' ? 'Open het bestand deining-seintje.ics, en kies voor toevoegen aan je agenda.'
        : r === 'declined' ? 'Dat is ook goed. Je kunt het altijd nog doen.'
          : 'In deze weergave lukt bewaren niet. Zet het dan zelf in je agenda: ' + when + ', om ' + time + '.',
      options: [{ label: 'Klaar', value: null, kind: 'primary' }]
    });
    return r;
  },

  /* ---- Melding van de Mac-app ---- */
  native: () => !!(window.deiningNative && typeof window.deiningNative.notify === 'function'),
  waiting(now = Date.now()) {
    const rl = RealLife.due(now), fu = FollowUp.due(now), pk = Parked.due(now);
    return rl ? 'rl' + rl.e.id : fu ? 'fu' + fu.kind + fu.e.id : pk ? 'pk' + pk.id + (pk.asks || 0) : null;
  },
  /* Hooguit één melding per dag, nooit tijdens een sessie en niet als je het scherm al voor je hebt. */
  tick(now = Date.now()) {
    if (!Settings.g().notify || !this.native() || Session.isOpen() || BLS.isRunning()) return false;
    if (document.hasFocus() && !document.hidden) return false;
    const h = new Date(now).getHours();
    if (h < 9 || h >= 21) return false;
    const what = this.waiting(now), last = Store.get('notified', null);
    if (!what || (last && (last.day === dayKey(now) || last.what === what))) return false;
    Store.set('notified', { day: dayKey(now), what });
    window.deiningNative.notify();
    return true;
  },
  start() { if (this.native()) setInterval(() => this.tick(), 5 * 60000); }
};
