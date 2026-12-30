/* ---------- 1.7.0: overzicht voor huisarts of therapeut, en een reservekopie ----------
   Het overzicht wordt op het apparaat zelf gemaakt. Wat erin staat, kies je zelf; notities en rustoefeningen
   staan standaard uit. Eén opbouw (overviewBlocks) voedt zowel het voorbeeld op het scherm als de pdf, zodat je
   precies ziet wat je meegeeft. De pdf schrijven we zelf (Helvetica, geen bibliotheek), want afdrukken kan niet
   overal waar Deining draait. */

/* ---- Bestanden bewaren ----
   Binnen claude.ai mag een pagina niet zelf downloaden; daar vraagt de app het aan jou (downloads). In de Mac-app en
   in een gewone browser is het een gewone download. */
const Files = {
  dl: undefined,
  hosted() { return !window.deiningNative && !!(window.claude && typeof window.claude.use === 'function'); },
  prep() {
    if (!this.hosted() || this.asked) return;
    this.asked = true;
    Promise.resolve(window.claude.use('downloads')).then((d) => { this.dl = d || null; }, () => { this.dl = null; });
  },
  /* Geeft 'ok', 'declined', 'wait' of 'no'. Aanroepen vanuit een klik. */
  async save(filename, data, mime) {
    if (this.hosted()) {
      this.prep();
      for (let i = 0; i < 30 && this.dl === undefined; i++) await sleep(100);
      if (this.dl === undefined) return 'wait';
      if (!this.dl) return 'no';
      try { await this.dl.save({ filename, data: new Blob([data], { type: mime }) }); return 'ok'; } catch (e) {
        const c = e && e.code;
        return c === 'declined' ? 'declined' : c === 'rate_limited' ? 'wait' : 'no';
      }
    }
    try {
      const url = URL.createObjectURL(new Blob([data], { type: mime }));
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      return 'ok';
    } catch (e) { return 'no'; }
  },
  say(r, what) {
    return r === 'ok' ? what + ' is klaar om te bewaren.'
      : r === 'declined' ? 'Niet bewaard. Je kunt het altijd opnieuw proberen.'
        : r === 'wait' ? 'Het bewaren is nog niet klaar om te starten. Probeer het over een paar tellen nog eens.'
          : 'In deze weergave kan ik geen bestand bewaren. Open Deining in een browser op je computer, dan lukt het wel.';
  }
};

/* ---- Pdf ---- */
const Pdf = (() => {
  /* Tekenbreedtes uit de standaardmaten van Helvetica (gewoon en vet), tekens 32 tot en met 126, per 1000. */
  const W = {
    R: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
    B: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584]
  };
  /* Tekens buiten Latijn-1 die wel in de pdf-codering (WinAnsi) zitten: [code, breedte]. */
  const X = { '€': [128, 556], '‚': [130, 222], '„': [132, 333], '…': [133, 1000], 'Š': [138, 667], 'Œ': [140, 1000], 'Ž': [142, 611], '‘': [145, 222], '’': [146, 222], '“': [147, 333], '”': [148, 333], '•': [149, 350], '–': [150, 556], '—': [151, 1000], '™': [153, 1000], 'š': [154, 500], 'œ': [156, 944], 'ž': [158, 500], 'Ÿ': [159, 667] };
  const base = (ch) => ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  /* Tekst terugbrengen tot tekens die de pdf kan tonen: emoji vallen weg, andere vreemde tekens worden hun basisletter of '?'. */
  function clean(s) {
    let out = '';
    for (const ch of String(s ?? '').replace(/[\u200d\ufe0e\ufe0f\u00ad]/g, '').replace(/[\t\u00a0\u202f]/g, ' ')) {
      const c = ch.codePointAt(0);
      if (ch === '\n' || (c >= 32 && c < 127) || (c >= 161 && c <= 255) || X[ch]) { out += ch; continue; }
      if (c < 32 || (c >= 127 && c < 161)) continue;
      const b = base(ch);
      if (b && b !== ch && /^[\x20-\x7e]+$/.test(b)) { out += b; continue; }
      if (!/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}/u.test(ch)) out += '?';
    }
    return out;
  }
  function chW(ch, f) {
    if (X[ch]) return X[ch][1];
    let c = ch.charCodeAt(0);
    if (c > 126) { const b = base(ch); c = b.length === 1 && b.charCodeAt(0) < 127 ? b.charCodeAt(0) : 0; }
    return c >= 32 ? W[f][c - 32] : 584;
  }
  const width = (s, f, size) => { let w = 0; for (const ch of s) w += chW(ch, f); return (w * size) / 1000; };
  function lit(s) {
    let o = '(';
    for (const ch of s) {
      const c = X[ch] ? X[ch][0] : ch.charCodeAt(0);
      if (ch === '(' || ch === ')' || ch === '\\') o += '\\' + ch;
      else o += c > 126 ? '\\' + c.toString(8).padStart(3, '0') : ch;
    }
    return o + ')';
  }
  function wrap(s, f, size, max) {
    const lines = [];
    clean(s).split('\n').forEach((par) => {
      let line = '';
      par.split(' ').filter((w, i) => w !== '' || i === 0).forEach((word) => {
        const next = line ? line + ' ' + word : word;
        if (width(next, f, size) <= max) { line = next; return; }
        if (line) lines.push(line);
        line = '';
        for (const ch of word) { if (width(line + ch, f, size) > max && line) { lines.push(line); line = ''; } line += ch; }
      });
      lines.push(line);
    });
    return lines;
  }
  const n2 = (v) => (Math.round(v * 100) / 100).toString();

  /* blocks: zie overviewBlocks. Geeft de pdf als tekst met alleen ASCII, dus één teken is één byte. */
  function build(blocks, o) {
    const PW = 595.28, PH2 = 841.89, M = 56, TW = PW - 2 * M, BOT = 64;
    const INK = '0.09 0.17 0.2', SOFT = '0.33 0.42 0.44', LINE = '0.8 0.85 0.85', MARK = '0.05 0.42 0.4';
    const pages = [];
    let cur, y;
    const add = () => { cur = []; pages.push(cur); y = PH2 - M; };
    const need = (h) => { if (y - h < BOT) add(); };
    const put = (s, x, yy, f, size, col) => cur.push('BT ' + (col || INK) + ' rg /' + (f === 'B' ? 'F2' : 'F1') + ' ' + size + ' Tf ' + n2(x) + ' ' + n2(yy) + ' Td ' + lit(s) + ' Tj ET');
    const text = (s, f, size, col, x, w, lead) => { wrap(s, f, size, w).forEach((l) => { need(lead); y -= lead; put(l, x, y + lead * 0.26, f, size, col); }); };
    const rule = (col) => cur.push((col || LINE) + ' RG 0.6 w ' + n2(M) + ' ' + n2(y) + ' m ' + n2(M + TW) + ' ' + n2(y) + ' l S');
    /* Verloop van de spanning: één lijn, schaal 0 tot 10, met het eerste en het laatste cijfer erbij. */
    const chart = (vals, cap) => {
      const h = 62, gx = M + 18, gw = Math.min(TW - 60, Math.max(120, (vals.length - 1) * 30));
      need(h + 34); y -= 12;
      const y0 = y - h, Y = (v) => y0 + (clamp(v, 0, 10) / 10) * h, Xp = (i) => gx + (vals.length > 1 ? (i / (vals.length - 1)) * gw : gw / 2);
      [0, 5, 10].forEach((v) => {
        cur.push(LINE + ' RG 0.6 w ' + n2(gx - 4) + ' ' + n2(Y(v)) + ' m ' + n2(gx + gw + 6) + ' ' + n2(Y(v)) + ' l S');
        const s = String(v); put(s, gx - 9 - width(s, 'R', 7.5), Y(v) - 2.6, 'R', 7.5, SOFT);
      });
      if (vals.length > 1) cur.push(MARK + ' RG 1.6 w 1 J 1 j ' + vals.map((v, i) => n2(Xp(i)) + ' ' + n2(Y(v)) + (i ? ' l' : ' m')).join(' ') + ' S');
      const dot = (x, yy, r) => { const k = r * 0.5523; return n2(x + r) + ' ' + n2(yy) + ' m ' + [[r, k, k, r, 0, r], [-k, r, -r, k, -r, 0], [-r, -k, -k, -r, 0, -r], [k, -r, r, -k, r, 0]].map((c) => c.map((v, i) => n2((i % 2 ? yy : x) + v)).join(' ') + ' c').join(' '); };
      vals.forEach((v, i) => cur.push('1 1 1 rg ' + dot(Xp(i), Y(v), 4) + ' f ' + MARK + ' rg ' + dot(Xp(i), Y(v), 2.7) + ' f'));
      const last = vals.length - 1;
      const above = (i) => Y(vals[i]) + (vals[i] > 8.5 ? -12 : 6);
      put(String(vals[0]), Xp(0) - 2.5, above(0), 'B', 9);
      if (last > 0) put(String(vals[last]), Xp(last) - 2.5, above(last), 'B', 9);
      y = y0 - 7;
      text(cap, 'R', 8, SOFT, M, TW, 11);
      y -= 5;
    };
    add();
    blocks.forEach((b) => {
      if (b.t === 'title') { text(b.s, 'B', 21, INK, M, TW, 27); y -= 2; }
      else if (b.t === 'sub') { text(b.s, 'R', 10.5, SOFT, M, TW, 15); y -= 5; }
      else if (b.t === 'h2') { need(70); y -= 16; text(b.s, 'B', 14, INK, M, TW, 19); y -= 3; rule(); y -= 4; }
      else if (b.t === 'h3') { need(b.keep || 60); y -= 12; text(b.s, 'B', 11.5, INK, M, TW, 16); if (b.sub) text(b.sub, 'R', 9.5, SOFT, M, TW, 13); y -= 1; }
      else if (b.t === 'p') { text(b.s, 'R', 10, b.soft ? SOFT : INK, M, TW, 14); y -= 4; }
      else if (b.t === 'li') b.items.forEach((s) => {
        const ls = wrap(s, 'R', 10, TW - 12);
        need(14); put('•', M, y - 14 + 3.6, 'R', 10, SOFT);
        ls.forEach((l) => { need(14); y -= 14; put(l, M + 12, y + 3.6, 'R', 10); });
        y -= 2;
      });
      else if (b.t === 'dl') b.rows.forEach(([k, v]) => {
        const kw = 132, ls = wrap(v, 'R', 9.5, TW - kw), ks = wrap(k, 'R', 9.5, kw - 10);
        need(Math.min(3, Math.max(ls.length, ks.length)) * 13.2);
        for (let i = 0; i < Math.max(ls.length, ks.length); i++) {
          need(13.2); y -= 13.2;
          if (ks[i]) put(ks[i], M, y + 3.4, 'R', 9.5, SOFT);
          if (ls[i]) put(ls[i], M + kw, y + 3.4, 'R', 9.5);
        }
        y -= 1.5;
      });
      else if (b.t === 'chart') chart(b.v, b.cap);
    });
    pages.forEach((pg, i) => {
      cur = pg;
      put(clean(o.footer), M, 36, 'R', 8, SOFT);
      const s = 'Pagina ' + (i + 1) + ' van ' + pages.length;
      put(s, PW - M - width(s, 'R', 8), 36, 'R', 8, SOFT);
    });
    /* Het bestand: objecten, dan de tabel met hun plek. */
    const obj = [];
    const N = pages.length, first = 5;
    obj[1] = '<< /Type /Catalog /Pages 2 0 R /Lang (' + LOCALE + ') /ViewerPreferences << /DisplayDocTitle true >> >>';
    obj[2] = '<< /Type /Pages /Count ' + N + ' /Kids [' + pages.map((_, i) => first + i * 2 + ' 0 R').join(' ') + '] >>';
    obj[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    obj[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    pages.forEach((pg, i) => {
      const s = pg.join('\n');
      obj[first + i * 2] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH2 + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (first + i * 2 + 1) + ' 0 R >>';
      obj[first + i * 2 + 1] = '<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream';
    });
    const info = obj.length;
    obj[info] = '<< /Title ' + lit(clean(o.title)) + ' /Creator (Deining) >>';
    let out = '%PDF-1.4\n';
    const at = [];
    for (let i = 1; i < obj.length; i++) { at[i] = out.length; out += i + ' 0 obj\n' + obj[i] + '\nendobj\n'; }
    const x = out.length;
    out += 'xref\n0 ' + obj.length + '\n0000000000 65535 f \n' + at.slice(1).map((v) => String(v).padStart(10, '0') + ' 00000 n \n').join('');
    out += 'trailer\n<< /Size ' + obj.length + ' /Root 1 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + x + '\n%%EOF\n';
    return out;
  }
  return { build, wrap, width, clean };
})();

/* ---- Wat er in het overzicht komt ---- */
const longDate = (ts) => new Date(ts).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
const STATUS_WORD = { afgerond: EN ? 'finished' : 'afgerond', 'niet afgerond': 'zorgvuldig afgesloten, nog niet klaar', gestopt: 'tussendoor gestopt' };
const EVENT_WORD = { goed: 'ging goed, of goed genoeg', mis: 'er ging iets mis', niet: 'ging niet door' };
const STEP_WORD = { ja: EN ? 'done' : 'gelukt', deels: 'een beetje gelukt', nee: 'nog niet gelukt' };
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const keyDate = (k) => longDate(new Date(k + 'T12:00:00').getTime());
/* Alle cijfers van een sessie, met het laatste cijfer erbij als dat nog ontbreekt. */
function sudCourse(e) {
  const h = (e.sudHistory || []).filter((v) => v != null);
  if (h.length < 2) return [e.sudStart, e.sudEnd].filter((v) => v != null);
  return e.sudEnd != null && h[h.length - 1] !== e.sudEnd ? h.concat([e.sudEnd]) : h;
}
function overviewSessions() { return Journal.all().filter((e) => e && e.kind === 'emdr' && e.sudStart != null); }
function overviewPick(id) {
  const all = overviewSessions();
  if (id) {
    const g = eventGroups(all).find((x) => x.items.some((e) => e.id === id));
    if (g) return new Set(g.items.map((e) => e.id));
  }
  return new Set(all.filter((e) => Date.now() - (e.startedAt || 0) < 90 * DAY).slice(0, 12).map((e) => e.id));
}
function overviewRows(e, o) {
  const rows = [], q = (s) => '‘' + s + '’';
  if (o.image) {
    if (e.type === 'flashforward' && e.ff && e.ff.length) rows.push(['Ergste scenario', e.ff[e.ff.length - 1]]);
    if (e.image) rows.push(['Naarste beeld', e.image]);
    (e.moments || []).forEach((m) => rows.push(['Ook verwerkt', (m.image || 'nog een moment') + (m.start != null ? ' (spanning ' + m.start + ' naar ' + (m.end ?? '?') + ')' : '')]));
  }
  if (o.thoughts) {
    if (e.nc) rows.push(['Negatieve gedachte', q(e.nc)]);
    if (e.pc) rows.push(['Helpende gedachte', q(e.pc) + (e.vocStart != null ? ', geloofwaardigheid ' + e.vocStart + ' naar ' + (e.vocEnd ?? '?') + ' (schaal 1 tot 7)' : '')]);
  }
  if (o.feelings) {
    if (e.emotions && e.emotions.length) rows.push(['Gevoel', e.emotions.join(', ').toLowerCase()]);
    if (e.body && e.body.length) rows.push(['Plek in het lichaam', e.body.join(', ').toLowerCase()]);
  }
  rows.push(['Sets', String(e.sets || 0) + (e.emdr2 ? ' (sets van 30 seconden)' : '')]);
  const later = [['na een dag', e.fu1], ['na een week', e.fu7], ['bij de volgende sessie', e.reeval]].filter((x) => x[1] != null && x[1] >= 0).map((x) => x[1] + ' ' + x[0]);
  if (later.length) rows.push(['Spanning later', later.join(', ')]);
  if (e.away) rows.push(['Ver weg geraakt', (EN ? plural(e.away, 'time', 'times') : plural(e.away, 'keer', 'keer')) + ' gemeld tijdens de sets']);
  if (isDayKey(e.eventAt)) rows.push(['Datum van het moment', keyDate(e.eventAt) + (e.eventHow ? ', ' + EVENT_WORD[e.eventHow] : '')]);
  if (e.step) rows.push(['Stap in het echt', e.step + (e.stepHow ? ' (' + STEP_WORD[e.stepHow] + ')' : '')]);
  if (o.thoughts && e.positive) rows.push(['Positief gemerkt', e.positive]);
  if (o.notes) (e.notes || []).forEach((n) => rows.push([n.final ? 'Notitie' : 'Na set ' + n.set, n.text]));
  return rows;
}
/* o: ids (Set), name, thoughts, image, feelings, notes, screen, rest */
function overviewBlocks(o, now = Date.now()) {
  const list = overviewSessions().filter((e) => o.ids.has(e.id)).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  const B = [{ t: 'title', s: 'Overzicht uit Deining' }, { t: 'sub', s: (o.name ? o.name + '. ' : '') + 'Gemaakt op ' + longDate(now) + '.' }];
  B.push({ t: 'p', soft: true, s: 'Deining is een zelfhulp-app met een verkorte vorm van het EMDR-protocol, voor kleine, afgebakende voorvallen. De gebruiker vulde alles zelf in. Dit is geen diagnose en geen medisch verslag. Spanning loopt van 0 (neutraal) tot 10 (het ergst denkbaar), zoals de SUD.' });
  const facts = [];
  if (list.length) {
    const groups = eventGroups(list), from = list[list.length - 1].startedAt, to = list[0].startedAt;
    facts.push(plural(list.length, (EN ? 'session' : 'sessie'), (EN ? 'sessions' : 'sessies')) + ' over ' + plural(groups.length, (EN ? 'event' : 'voorval'), (EN ? 'events' : 'voorvallen')) + ', ' + (dayKey(from) === dayKey(to) ? (EN ? 'on ' : 'op ') + longDate(from) : (EN ? 'from ' : 'van ') + longDate(from) + (EN ? ' to ' : ' tot en met ') + longDate(to)) + '.');
    groups.filter((g) => g.items.length > 1).forEach((g) => {
      const a = g.items[0], z = g.items[g.items.length - 1], l = laterSud(z);
      facts.push('‘' + (z.label || 'Voorval') + '’: ' + g.items.length + ' sessies, spanning van ' + a.sudStart + ' bij het begin naar ' + (l != null ? l + ' bij de laatste terugblik.' : lastSud(z) + ' aan het eind van de laatste sessie.'));
    });
    const away = list.filter((e) => e.away).length;
    if (away) facts.push('In ' + plural(away, (EN ? 'session' : 'sessie'), (EN ? 'sessions' : 'sessies')) + ' meldde de gebruiker ver weg te raken of dingen onwerkelijk te vinden.');
  }
  Watch.patterns(now).filter((p) => p.ids.some((id) => o.ids.has(id))).forEach((p) => { if (p.kind === 'stuck' || o.thoughts) facts.push(p.report); });
  const pc = Store.get('pcptsd', null);
  if (o.screen && pc && pc.at) facts.push('PC-PTSD-5 (eigen vertaling, ingevuld op ' + longDate(pc.at) + '): ' + (pc.exposure ? pc.score + ' van de 5 vragen met ja. Deining raadt bij 3 of meer aan om niet zelf te verwerken.' : 'geen ingrijpende gebeurtenis gemeld.'));
  if (facts.length) B.push({ t: 'h2', s: 'Samengevat' }, { t: 'li', items: facts });
  if (list.length) B.push({ t: 'h2', s: 'Sessies' });
  list.forEach((e) => {
    B.push({ t: 'h3', keep: 170, s: e.label || (e.type === 'flashforward' ? 'Iets wat nog moet komen' : 'Voorval'), sub: longDate(e.startedAt) + ', ' + (e.type === 'flashforward' ? 'flashforward (een beeld van iets wat nog moet komen)' : (EN ? 'memory' : 'herinnering')) + ', ' + (STATUS_WORD[e.status] || e.status || '') });
    const v = sudCourse(e);
    if (v.length) B.push({ t: 'chart', v, cap: 'Spanning tijdens de sessie, ' + plural(v.length, (EN ? 'measurement' : 'meting'), (EN ? 'measurements' : 'metingen')) + ', van ' + v[0] + ' naar ' + v[v.length - 1] + '.' });
    B.push({ t: 'dl', rows: overviewRows(e, o) });
  });
  if (o.rest) {
    const rs = Journal.all().filter((e) => e.kind === 'rust' && now - (e.startedAt || 0) < 90 * DAY).slice(0, 60);
    if (rs.length) B.push({ t: 'h2', s: 'Rustoefeningen, laatste 90 dagen' }, { t: 'dl', rows: rs.map((e) => [longDate(e.startedAt), exName(e) + (e.before != null && e.after != null ? ', spanning ' + e.before + ' naar ' + e.after : '')]) });
  }
  return B;
}
/* Dezelfde blokken als voorbeeld op het scherm, en als platte tekst om te kopiëren. */
function courseSvg(v) {
  const W = 300, H = 76, x0 = 20, x1 = Math.min(W - 16, x0 + Math.max(90, (v.length - 1) * 34)), Y = (n) => 66 - (clamp(n, 0, 10) / 10) * 54, X = (i) => (v.length > 1 ? x0 + (i / (v.length - 1)) * (x1 - x0) : (x0 + x1) / 2);
  return '<svg class="ov-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Spanning per meting: ' + v.map((n) => esc(n)).join(', ') + '">' +
    [0, 5, 10].map((n) => '<path class="ov-grid" d="M' + (x0 - 4) + ' ' + Y(n) + 'H' + (x1 + 6) + '"/><text class="ov-ax" x="' + (x0 - 8) + '" y="' + (Y(n) + 3) + '" text-anchor="end">' + n + '</text>').join('') +
    (v.length > 1 ? '<path class="ov-line" d="' + v.map((n, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(n).toFixed(1)).join('') + '"/>' : '') +
    v.map((n, i) => '<circle class="ov-dot" cx="' + X(i).toFixed(1) + '" cy="' + Y(n).toFixed(1) + '" r="4"><title>Meting ' + (i + 1) + ': ' + esc(n) + '</title></circle>').join('') + '</svg>';
}
function blocksHtml(B) {
  return B.map((b) => b.t === 'title' ? '<h2 class="ov-title">' + esc(b.s) + '</h2>'
    : b.t === 'sub' ? '<p class="ov-sub">' + esc(b.s) + '</p>'
      : b.t === 'h2' ? '<h3>' + esc(b.s) + '</h3>'
        : b.t === 'h3' ? '<h4>' + esc(b.s) + '</h4><p class="ov-sub">' + esc(b.sub || '') + '</p>'
          : b.t === 'p' ? '<p' + (b.soft ? ' class="ov-sub"' : '') + '>' + esc(b.s) + '</p>'
            : b.t === 'li' ? '<ul>' + b.items.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>'
              : b.t === 'chart' ? '<figure>' + courseSvg(b.v) + '<figcaption>' + esc(b.cap) + '</figcaption></figure>'
                : '<dl>' + b.rows.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl>').join('');
}
function blocksText(B) {
  return B.map((b) => b.t === 'h2' ? '\n' + b.s.toUpperCase() : b.t === 'h3' ? '\n' + b.s + '\n' + (b.sub || '') : b.t === 'li' ? b.items.map((s) => '- ' + s).join('\n') : b.t === 'chart' ? 'Spanning per meting: ' + b.v.join(', ') : b.t === 'dl' ? b.rows.map(([k, v]) => k + ': ' + v).join('\n') : b.s).join('\n');
}
async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch (e) { /* dan de oude manier */ }
  const ta = document.createElement('textarea');
  ta.value = s; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

const OV_OPTS = [
  ['thoughts', 'Gedachten over jezelf', true], ['image', 'Het naarste beeld of ergste scenario', true], ['feelings', 'Gevoel en lichaam', true],
  ['screen', 'Uitslag van de vragenlijst vooraf', true], ['notes', 'Je notities tijdens de sets', false], ['rest', 'Rustoefeningen', false]
];
function renderOverview(root, params) {
  Files.prep();
  const back = { journal: 'Logboek', settings: 'Instellingen' }[App.from] ? App.from : 'home', backTab = back === 'settings' ? ' data-tab="general"' : '';
  const all = overviewSessions();
  const hasScreen = !!Store.get('pcptsd', null), hasRest = Journal.all().some((e) => e.kind === 'rust');
  const opts = OV_OPTS.filter(([k]) => (k !== 'screen' || hasScreen) && (k !== 'rest' || hasRest) && (all.length || k === 'screen' || k === 'rest'));
  const o = { ids: overviewPick(params && params.id), name: '' };
  OV_OPTS.forEach(([k, , on]) => { o[k] = on; });
  if (!all.length) o.rest = true;
  const empty = !all.length && !hasRest && !hasScreen;
  root.innerHTML =
    '<section class="page overview">' +
    '<header class="page-head wrap"><button type="button" class="back" data-go="' + back + '"' + backTab + '>' + ICON.back + '<span>' + ({ journal: 'Logboek', settings: 'Instellingen' }[back] || 'Naar het begin') + '</span></button><h1>Overzicht maken</h1>' +
    '<p>Een pdf om mee te nemen naar je huisarts, praktijkondersteuner of therapeut. Jij kiest wat erin staat. Het wordt op dit apparaat gemaakt, en Deining verstuurt niets.</p></header>' +
    (empty ? '<div class="wrap"><div class="empty"><p class="empty-t">Er is nog niets om te laten zien.</p><p>Na een sessie of een rustoefening kun je hier een overzicht maken.</p></div></div>' :
      '<div class="wrap ov-grid-2"><div class="ov-form">' +
      '<label class="f-label" for="ov-name">Je naam en geboortedatum (mag leeg blijven, wordt niet bewaard)</label><input type="text" id="ov-name" maxlength="80" autocomplete="off">' +
      (all.length ? '<fieldset class="ov-set"><legend>Welke sessies?</legend><div class="ov-list">' + all.slice(0, 60).map((e) =>
        '<label class="ov-check"><input type="checkbox" data-ov-id="' + esc(e.id) + '"' + (o.ids.has(e.id) ? ' checked' : '') + '><span>' + esc(e.label || 'Voorval') + '<small>' + esc(fmtShort(e.startedAt)) + ', spanning ' + esc(e.sudStart) + ' naar ' + esc(e.sudEnd ?? '?') + '</small></span></label>').join('') + '</div></fieldset>' : '') +
      '<fieldset class="ov-set"><legend>Wat mag erin?</legend><div class="ov-list">' + opts.map(([k, l]) =>
        '<label class="ov-check"><input type="checkbox" data-ov="' + k + '"' + (o[k] ? ' checked' : '') + '><span>' + esc(l) + '</span></label>').join('') + '</div></fieldset>' +
      '<div class="ov-go"><button type="button" class="btn primary" id="ov-pdf">Pdf bewaren</button><button type="button" class="btn ghost" id="ov-copy">Tekst kopiëren</button></div>' +
      '<p class="hint" id="ov-msg" role="status"></p></div>' +
      '<div class="ov-prev" aria-label="Voorbeeld van het overzicht"><p class="ov-cap">Zo ziet het eruit</p><div class="ov-paper" id="ov-paper"></div></div></div>') +
    '</section>';
  if (empty) return;
  const paper = $('#ov-paper', root), msg = $('#ov-msg', root);
  const draw = () => { paper.innerHTML = blocksHtml(overviewBlocks(o)); };
  draw();
  $('.ov-form', root).addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'ov-name') o.name = t.value.trim();
    else if (t.dataset.ov) o[t.dataset.ov] = t.checked;
    else if (t.dataset.ovId) { if (t.checked) o.ids.add(t.dataset.ovId); else o.ids.delete(t.dataset.ovId); }
    msg.textContent = '';
    draw();
  });
  $('#ov-pdf', root).addEventListener('click', async () => {
    const day = longDate(Date.now());
    const pdf = Pdf.build(overviewBlocks(o), { title: 'Overzicht uit Deining', footer: 'Overzicht uit Deining, ' + day + (o.name ? ', ' + o.name : '') });
    msg.textContent = 'Even geduld.';
    msg.textContent = Files.say(await Files.save((EN ? 'deining-overview-' : 'deining-overzicht-') + dayKey(Date.now()) + '.pdf', pdf, 'application/pdf'), 'De pdf');
  });
  $('#ov-copy', root).addEventListener('click', async () => {
    msg.textContent = (await copyText(blocksText(overviewBlocks(o)))) ? 'De tekst staat op je klembord. Plak hem in een mail of document.' : 'Kopiëren lukt hier niet. Je kunt de tekst van het voorbeeld zelf selecteren.';
  });
}

/* ---- Reservekopie ----
   Alles wat Deining bewaart, behalve een halve sessie en het akkoord op de uitleg (dat geef je per apparaat opnieuw).
   Bij terugzetten gaat elk veld door een zeef: alleen bekende velden, van het goede soort en met een begrensde lengte. */
const Backup = {
  KEYS: ['journal', 'calmPlace', 'resources', 'vaults', 'settings', 'pcptsd', 'watchSeen', 'introSeen', 'testDone', 'outroAnimal'],
  make() {
    const data = {};
    this.KEYS.forEach((k) => { const v = Store.get(k, null); if (v != null) data[k] = v; });
    return JSON.stringify({ app: 'deining', v: 1, at: Date.now(), data }, null, 1);
  },
  str: (v, n = 600) => (typeof v === 'string' ? v.slice(0, n) : ''),
  num(v, a, b) { return typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : null; },
  of: (v, list) => (list.includes(v) ? v : null),
  list(v, n, len) { return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, n).map((x) => x.slice(0, len || 120)) : []; },
  time(v) { return this.num(v, 0, 4102444800000); },
  id(v) { return typeof v === 'string' && /^[a-z0-9]{1,40}$/i.test(v) ? v : null; },
  entry(e) {
    if (!e || typeof e !== 'object' || !['emdr', 'rust'].includes(e.kind)) return null;
    const startedAt = this.time(e.startedAt), endedAt = this.time(e.endedAt);
    if (startedAt == null && endedAt == null) return null;
    const S = (v) => { const n = this.num(v, 0, 10); return n == null ? null : Math.round(n); };
    const F = (v) => { const n = this.num(v, -1, 10); return n == null ? undefined : Math.round(n); };
    const o = { id: this.id(e.id) || uid(), kind: e.kind, startedAt: startedAt ?? endedAt, endedAt, animal: this.of(e.animal, ['dolfijn', 'walvis', 'adem']) || undefined };
    if (e.kind === 'rust') return Object.assign(o, { ex: this.str(e.ex, 40), name: this.str(e.name, 80), before: S(e.before), after: S(e.after), note: this.str(e.note) });
    const C = (v) => { const n = this.num(v, 1, 7); return n == null ? null : Math.round(n); };
    const N = (v) => Math.round(this.num(v, 0, 9999) || 0);
    Object.assign(o, {
      type: e.type === 'flashforward' ? 'flashforward' : 'herinnering', label: this.str(e.label, 200), image: this.str(e.image), nc: this.str(e.nc, 200), pc: this.str(e.pc, 200),
      emotions: this.list(e.emotions, 20), body: this.list(e.body, 20), sudStart: S(e.sudStart), sudEnd: S(e.sudEnd), vocStart: C(e.vocStart), vocEnd: C(e.vocEnd), sets: N(e.sets),
      notes: (Array.isArray(e.notes) ? e.notes : []).filter((n) => n && typeof n.text === 'string').slice(0, 200).map((n) => ({ t: this.time(n.t), set: N(n.set), text: this.str(n.text, 1500), final: !!n.final })),
      status: this.of(e.status, ['afgerond', 'niet afgerond', 'gestopt']) || 'gestopt', ff: this.list(e.ff, 8, 600), referral: !!e.referral, ecological: !!e.ecological, future: this.str(e.future, 200) || null,
      tensionEnd: S(e.tensionEnd), sudHistory: (Array.isArray(e.sudHistory) ? e.sudHistory : []).map(S).filter((v) => v != null).slice(-40),
      task: e.task && typeof e.task === 'object' ? { targets: N(e.task.targets), hits: N(e.task.hits), falseAlarms: N(e.task.falseAlarms) } : null, emdr2: !!e.emdr2,
      root: this.id(e.root) || o.id, away: N(e.away), positive: this.str(e.positive), step: this.str(e.step), eventAt: isDayKey(e.eventAt) ? e.eventAt : null,
      moments: (Array.isArray(e.moments) ? e.moments : []).filter((m) => m && typeof m === 'object').slice(0, 6).map((m) => ({ image: this.str(m.image), start: S(m.start), end: S(m.end) }))
    });
    ['fu1', 'fu7', 'reeval'].forEach((k) => { if (F(e[k]) !== undefined) o[k] = F(e[k]); });
    ['fu1At', 'fu7At', 'reevalAt', 'eventHowAt', 'stepAt'].forEach((k) => { if (this.time(e[k]) != null) o[k] = this.time(e[k]); });
    if (this.of(e.eventHow, ['goed', 'mis', 'niet'])) o.eventHow = e.eventHow;
    if (this.of(e.stepHow, ['ja', 'deels', 'nee'])) o.stepHow = e.stepHow;
    return o;
  },
  /* Geeft schone gegevens, of null als het geen reservekopie van Deining is. */
  read(text) {
    let f;
    try { f = JSON.parse(text); } catch (e) { return null; }
    if (!f || f.app !== 'deining' || !f.data || typeof f.data !== 'object') return null;
    const d = f.data, out = { at: this.time(f.at), data: {} }, D = out.data, obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    const seen = new Set();
    D.journal = (Array.isArray(d.journal) ? d.journal : []).map((e) => this.entry(e)).filter((e) => e && !seen.has(e.id) && seen.add(e.id)).sort((a, b) => b.startedAt - a.startedAt).slice(0, 1000);
    if (obj(d.calmPlace) && this.str(d.calmPlace.place)) {
      const c = d.calmPlace, sc = obj(c.scene) ? { items: this.list(c.scene.items, 9).filter((id) => PLACE_ITEMS.some((x) => x.id === id)), light: (PLACE_LIGHTS.find((x) => x.id === c.scene.light) || PLACE_LIGHTS[2]).id } : null;
      D.calmPlace = { place: this.str(c.place, 200), word: this.str(c.word, 80), feel: this.str(c.feel, 200), body: this.str(c.body, 200), scene: sc && sc.items.length ? sc : null, at: this.time(c.at) };
    }
    D.resources = (Array.isArray(d.resources) ? d.resources : []).filter(obj).slice(0, 20).map((r) => ({ type: this.str(r.type, 40), what: this.str(r.what, 300), at: this.time(r.at) }));
    D.vaults = (Array.isArray(d.vaults) ? d.vaults : []).filter(obj).slice(0, 50).map((v) => ({ id: this.id(v.id) || uid(), at: this.time(v.at) || Date.now(), kind: this.of(v.kind, VAULT_KINDS.map((k) => k.id)) || 'fles', word: this.str(v.word, 200),
      /* 1.8.0 */ sud: v.sud == null ? null : Math.round(this.num(v.sud, 0, 10) ?? 0), askAt: this.time(v.askAt), asks: Math.round(this.num(v.asks, 0, 99) || 0), src: this.of(v.src, ['nu', 'werkdag']) }));
    if (obj(d.settings)) D.settings = { calm: sanitize(d.settings.calm, PROFILE_DEFAULTS.calm), process: sanitize(d.settings.process, PROFILE_DEFAULTS.process), general: sanitize(d.settings.general, GENERAL_DEFAULTS) };
    if (obj(d.pcptsd) && this.time(d.pcptsd.at)) D.pcptsd = { at: this.time(d.pcptsd.at), exposure: !!d.pcptsd.exposure, score: Math.round(this.num(d.pcptsd.score, 0, 5) || 0) };
    D.watchSeen = this.list(d.watchSeen, 40, 300);
    ['introSeen', 'testDone'].forEach((k) => { if (d[k] === true) D[k] = true; });
    if (this.of(d.outroAnimal && d.outroAnimal.last, ['dolfijn', 'walvis', 'adem'])) D.outroAnimal = { last: d.outroAnimal.last, miss: Math.round(this.num(d.outroAnimal.miss, 0, 9) || 0) };
    return out;
  },
  /* Samenvoegen: wat hier al staat, blijft en gaat voor. Van twee dezelfde vragenlijsten telt de nieuwste. */
  merge(D) {
    const before = this.make().replace(/"at": \d+/, '');
    const here = Journal.all(), ids = new Set(here.map((e) => e.id));
    const extra = D.journal.filter((e) => !ids.has(e.id));
    Journal.save(here.concat(extra).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0)));
    if (!Store.get('calmPlace', null) && D.calmPlace) Store.set('calmPlace', D.calmPlace);
    const res = Store.get('resources', []), R = Array.isArray(res) ? res : [], key = (r) => r.type + '|' + r.what, rk = new Set(R.map(key));
    Store.set('resources', R.concat(D.resources.filter((r) => !rk.has(key(r)))).slice(0, 20));
    const V = Vault.all(), vk = new Set(V.map((v) => v.id));
    Store.set('vaults', V.concat(D.vaults.filter((v) => !vk.has(v.id))));
    const pc = Store.get('pcptsd', null);
    if (D.pcptsd && (!pc || (pc.at || 0) < D.pcptsd.at)) Store.set('pcptsd', D.pcptsd);
    Store.set('watchSeen', Watch.dismissed().concat(D.watchSeen.filter((k) => !Watch.dismissed().includes(k))).slice(-40));
    ['introSeen', 'testDone'].forEach((k) => { if (D[k]) Store.set(k, true); });
    return { items: extra.length, changed: before !== this.make().replace(/"at": \d+/, '') };
  },
  replace(D) {
    this.KEYS.forEach((k) => { if (D[k] != null) Store.set(k, D[k]); else Store.remove(k); });
    Store.remove('draft'); /* een halve sessie hoort bij wat hier stond */
    Settings.load();
    document.documentElement.classList.toggle('still', !livingOn());
    return D.journal.length;
  }
};
function backupHtml() {
  return '<div class="gen-btns bk"><button type="button" class="btn ghost" id="bk-save">Reservekopie bewaren</button><button type="button" class="btn ghost" id="bk-open">Kopie terugzetten</button><button type="button" class="btn ghost" data-go="overview">Overzicht voor huisarts of therapeut</button>' +
    '<input type="file" id="bk-file" accept=".json,application/json" hidden></div>' +
    '<p class="hint">Een reservekopie is één bestand met je logboek, rustige plek, krachtbronnen, bergplaats en instellingen. Je kunt het op een ander apparaat terugzetten. Het bestand is niet versleuteld: bewaar het op een plek waar anderen niet bij kunnen.</p>' +
    '<p class="hint" id="bk-msg" role="status"></p>';
}
function bindBackup(body, done) {
  Files.prep();
  const msg = (s) => { const m = $('#bk-msg'); if (m) m.textContent = s; };
  $('#bk-save', body).addEventListener('click', async () => {
    msg('Even geduld.');
    msg(Files.say(await Files.save((EN ? 'deining-backup-' : 'deining-reservekopie-') + dayKey(Date.now()) + '.json', Backup.make(), 'application/json'), 'De reservekopie'));
  });
  const file = $('#bk-file', body);
  $('#bk-open', body).addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    file.value = '';
    if (!f) return;
    let d = null;
    try { if (f.size < 12e6) d = Backup.read(await f.text()); } catch (e) { d = null; }
    if (!d) { msg('Dit is geen reservekopie van Deining, of het bestand is beschadigd. Er is niets veranderd.'); return; }
    const n = d.data.journal.length, here = Journal.all().length;
    const v = await Sheet.open({
      title: 'Kopie terugzetten?',
      text: 'De kopie' + (d.at ? (EN ? ' from ' : ' van ') + longDate(d.at) : '') + ' heeft ' + plural(n, 'item', 'items') + ' in het logboek. Op dit apparaat staan er ' + here + '. Samenvoegen laat staan wat je hier hebt. Vervangen wist dat eerst.',
      options: [{ label: 'Samenvoegen', value: 'merge', kind: 'primary' }, { label: 'Vervangen', value: 'replace', kind: 'danger' }, { label: 'Annuleren', value: null }]
    });
    if (!v) return;
    const other = !!Store.get('calmPlace', null) || !!Store.get('draft', null) || Vault.all().length > 0 || (Store.get('resources', []) || []).length > 0;
    if (v === 'replace' && (here || other)) {
      const w = await Sheet.open({ title: 'Alles hier vervangen?', text: 'Wat nu op dit apparaat staat, verdwijnt. Dat kan niet ongedaan worden.', options: [{ label: 'Vervangen', value: 'yes', kind: 'danger' }, { label: 'Annuleren', value: null }] });
      if (w !== 'yes') return;
    }
    const got = v === 'merge' ? Backup.merge(d.data) : Backup.replace(d.data);
    done();
    msg(v === 'merge' ? (got.items ? plural(got.items, 'item', 'items') + ' toegevoegd aan je logboek.' : got.changed ? 'Samengevoegd. In je logboek kwam niets nieuws bij.' : 'Alles uit de kopie stond al op dit apparaat.') : 'De kopie is teruggezet.');
  });
}
