/* ---------- 1.8.0: nu neerleggen, later kijken ----------
   Vlak na een vervelend gesprek heb je geen 45 minuten. Met één knop leg je het in twintig seconden in je bergplaats:
   een paar woorden en een cijfer. Na drie dagen vraagt het beginscherm of het nog dwarszit. Veel kleine voorvallen
   zakken vanzelf; dan hoef je niets te verwerken. (Bij lichte klachten na iets ingrijpends noemt de NICE-richtlijn
   NG116, 1.6.4, eerst volgen en later opnieuw kijken. Dat ook bij kleine voorvallen doen is een eigen keuze.) */
const PARK = { days: 3, asks: 3 };
const parkDay = (days, now = Date.now()) => FollowUp.dayStart(FollowUp.dayStart(now) + days * DAY + DAY / 2);
const Parked = {
  add(o) { Vault.add(Object.assign({ kind: 'kist', askAt: parkDay(PARK.days), asks: 0 }, o)); },
  /* Wat het langst ligt, komt het eerst aan de beurt. */
  due(now = Date.now()) {
    return Vault.all().filter((v) => v.askAt && v.askAt <= now).sort((a, b) => a.askAt - b.askAt)[0] || null;
  },
  /* Later nog eens vragen, maar hooguit drie keer: daarna ligt het er gewoon, zonder vragen. */
  later(id, days) {
    let again = false;
    Store.set('vaults', Vault.all().map((v) => {
      if (v.id !== id) return v;
      const asks = (v.asks || 0) + 1;
      again = asks < PARK.asks;
      return Object.assign({}, v, { asks, askAt: again ? parkDay(days) : null });
    }));
    return again;
  }
};
const parkTicks = () => '<div class="ticks" role="group" aria-label="Hoe storend, van 0 tot 10">' + Array.from({ length: 11 }, (_, i) => '<button type="button" data-park-n="' + i + '" aria-pressed="false">' + i + '</button>').join('') + '</div>';

/* De knop op het beginscherm, en het kleine formulier dat eronder openklapt. */
function parkHtml() {
  return '<div class="wrap" id="park"><button type="button" class="park-btn" data-park><b>Nu neerleggen, later kijken</b><span>Zit iets je dwars, maar heb je nu geen tijd? Leg het in twintig seconden weg.</span></button></div>';
}
function bindPark(root) {
  const box = $('#park', root);
  if (!box) return;
  $('[data-park]', box).addEventListener('click', () => {
    let sud = null;
    box.innerHTML = '<section class="fu park" aria-labelledby="park-h"><h3 id="park-h">Nu neerleggen</h3>' +
      '<label class="f-label" for="park-w">Waar gaat het over? Een paar woorden is genoeg.</label>' +
      '<input type="text" id="park-w" maxlength="80" autocomplete="off" placeholder="bijv. het telefoontje van vanmiddag">' +
      '<p class="f-label">Hoe storend is het nu, van 0 tot 10?</p>' + parkTicks() +
      '<div class="fu-row"><button type="button" class="btn primary sm" data-park-go disabled>Neerleggen</button><button type="button" class="link-btn" data-park-no>Laat maar</button></div></section>';
    const w = $('#park-w', box), go = $('[data-park-go]', box);
    const check = () => { go.disabled = !w.value.trim() || sud == null; };
    w.addEventListener('input', check);
    w.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !go.disabled) go.click(); });
    $$('[data-park-n]', box).forEach((b) => b.addEventListener('click', () => {
      sud = +b.dataset.parkN;
      $$('[data-park-n]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      check();
    }));
    $('[data-park-no]', box).addEventListener('click', () => { box.outerHTML = parkHtml(); bindPark(root); });
    go.addEventListener('click', () => {
      const word = w.value.trim();
      Parked.add({ word, sud, src: 'nu' });
      const it = Vault.all().slice(-1)[0];
      parkDone(box, it);
    });
    w.focus({ preventScroll: true });
  });
}
function parkDone(box, it) {
  const heavy = it.sud >= 8;
  box.innerHTML = '<section class="fu park"><h3>Het ligt in je bergplaats</h3><canvas class="v-sea" aria-hidden="true"></canvas>' +
    '<p role="status">Je hoeft er nu niets mee. ' + esc(cap(fmtDay(it.askAt))) + ' vraag ik hier of het nog dwarszit.</p>' +
    (heavy ? '<p>Een ' + it.sud + ' is veel. Zoek vandaag iemand op die je vertrouwt, of doe eerst een rustige oefening. Zakt het niet, bel dan je huisarts.</p>' : '') +
    '<div class="fu-row">' + (heavy ? '<button type="button" class="btn primary sm" data-go="calm">Tot rust komen</button>' : '') +
    '<button type="button" class="btn ghost sm" data-park-cal>Seintje in mijn agenda</button><button type="button" class="link-btn" data-park-ok>Klaar</button></div></section>';
  playVessel($('.v-sea', box), it.kind, () => {});
  $('[data-park-ok]', box).addEventListener('click', () => App.go('home'));
  $('[data-park-cal]', box).addEventListener('click', () => Remind.sheet([{ id: 'park', day: dayKey(it.askAt), label: 'Zit het nog dwars?' }]));
}

/* De vraag na een paar dagen. */
function parkAskHtml(it) {
  return '<section class="fu" id="pk" aria-labelledby="pk-h"><h3 id="pk-h">Zit het je nog dwars?</h3>' +
    '<p>' + esc(cap(fmtDay(it.at))) + ' legde je dit weg: ' + esc(quoteOr(it.word, 'iets van die dag')) + '.' + (it.sud != null ? ' Toen was het een ' + esc(it.sud) + ' van de 10.' : '') + '</p>' +
    '<div class="fu-row"><button type="button" class="btn ghost sm" data-pk="nee">Nee, het mag los</button><button type="button" class="btn ghost sm" data-pk="ja">Ja, nog wel</button><button type="button" class="link-btn" data-pk="later">Vraag het later</button></div></section>';
}
function bindParkAsk(root, it) {
  const box = $('#pk', root);
  if (!box) return;
  const say = (title, text, extra) => { box.innerHTML = '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (extra || ''); };
  const postpone = (days) => (Parked.later(it.id, days)
    ? say('Goed', 'Het ligt er nog. ' + (days === 1 ? 'Morgen vraag ik het nog eens.' : 'Over drie dagen vraag ik het nog eens.'))
    : say('Goed', 'Het blijft in je bergplaats liggen. Ik vraag er niet meer naar; je kunt het zelf bovenhalen.'));
  box.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-pk]');
    if (!b) return;
    const v = b.dataset.pk;
    if (v === 'nee') {
      Vault.take(it.id);
      say('Losgelaten', 'Het is vanzelf minder geworden. Dat gebeurt vaak met kleine dingen, en dan hoef je er niets meer mee.');
      const vh = $('#vault-home', root);
      if (vh) { const o = document.createElement('div'); o.innerHTML = vaultHomeHtml(); const wrap = vh.parentElement; if (o.firstElementChild) { wrap.replaceWith(o.firstElementChild); bindVaultHome(root); } else wrap.remove(); }
    } else if (v === 'ja') {
      say('Dan is het iets om te verwerken', 'Je woorden staan alvast ingevuld. Reken op 20 tot 45 minuten.', '<div class="fu-row"><button type="button" class="btn primary sm" data-pk="go">Nu verwerken</button><button type="button" class="link-btn" data-pk="morgen">Een ander moment</button></div>');
    } else if (v === 'go') {
      if (!Store.get('accepted', null)) { App.go('disclaimer', { first: true }); return; }
      runProtocol({ label: it.word || '', vault: it.id });
    } else postpone(v === 'morgen' ? 1 : PARK.days);
  });
}

/* Het kluisje bij Werkdag afsluiten kan ook de bergplaats in. */
async function keepLocker(items) {
  const r = await ask({
    text: ['Wil je dat ik dit kluisje voor je bewaar? Dan vraag ik over drie dagen op het beginscherm of het nog dwarszit.', 'Schrijf alleen op wat je zelf wilt terugzien.'],
    input: { type: 'text', value: items, max: 80, placeholder: 'bijv. het overleg van vanmiddag' }, actions: [A.skip('Niet bewaren'), A.next('Bewaren')]
  });
  if (r.action !== 'skip') Parked.add({ kind: 'kluis', word: r.value || '', src: 'werkdag' });
}
