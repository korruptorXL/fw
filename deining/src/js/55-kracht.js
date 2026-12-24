/* ---------- 1.8.0: je krachtbronnen echt gebruiken ----------
   Bij Krachtbron aantikken bewaarde de app al wie of wat je kracht geeft, maar daar gebeurde niets mee. Nu kun je er
   even naartoe tijdens het verwerken (Pauze, of als het heftiger wordt), stelt je steunfiguur mee een vraag als het
   vastzit, en roep je een krachtbron in een minuut op voor een lastig gesprek.
   Overal geldt: hooguit één korte, langzame set, want oogbewegingen kunnen een fijn beeld vager maken (Hornsveld e.a., 2011). */
const RES_KIND = {
  sterk: { name: 'een moment waarop je je sterk voelde', cue: 'Wat deed je toen? Hoe stond je erbij?' },
  steun: { name: 'iemand die je steunt', cue: 'Hoe kijkt die je aan? Wat zegt die tegen je?' },
  wijs: { name: 'een wijze of beschermende figuur', cue: 'Hoe is het om die naast je te hebben?' },
  rust: { name: 'een moment van rust of geluk', cue: 'Wat zie je, en wat hoor je?' }
};
const Resources = {
  MAX: 5,
  /* De nieuwste eerst, zonder dubbele. */
  all() {
    const a = Store.get('resources', []), seen = new Set();
    return (Array.isArray(a) ? a : []).filter((r) => {
      if (!r || !RES_KIND[r.type]) return false;
      const k = r.type + '|' + normText(r.what);
      return !seen.has(k) && !!seen.add(k);
    });
  },
  has() { return this.all().length > 0; },
  name(r) { return r.what ? String(r.what).slice(0, 80) : RES_KIND[r.type].name; },
  /* Iemand die iets terug kan zeggen: voor de vraag bij vastlopen. */
  voice() { return this.all().find((r) => (r.type === 'steun' || r.type === 'wijs') && r.what) || null; },
  /* De keuze in de menu's tijdens het verwerken; staat er alleen als er een krachtbron is. */
  option() {
    const a = this.all();
    return a.length ? [{ value: 'kracht', label: 'Even bij mijn krachtbron', hint: a.length === 1 ? this.name(a[0]) : 'je kiest welke' }] : [];
  }
};
/* Een keuzelijst met de krachtbron erbij, vlak na de rustige plek. */
function withResource(options) {
  const i = options.findIndex((o) => o.value === 'calm');
  return options.slice(0, i + 1).concat(Resources.option(), options.slice(i + 1));
}

async function chooseResource(text) {
  const a = Resources.all().slice(0, Resources.MAX);
  if (a.length < 2) return a[0] || null;
  const r = await ask({ text: [text], input: { type: 'choices', options: a.map((x, i) => ({ value: i, label: Resources.name(x), hint: x.what ? RES_KIND[x.type].name : '' })) } });
  return a[r.value];
}
/* Voor je halen, één korte set, en kijken of het beeld er nog staat. */
async function recallResource(r) {
  const go = await ask({
    text: ['Haal je krachtbron voor je: {what}.', RES_KIND[r.type].cue, 'Voel waar je dat merkt in je lichaam. Druk dan op Start, voor één korte, langzame set.'],
    vars: { what: Resources.name(r) }, actions: [A.skip('Zonder licht'), A.start()]
  });
  if (go.action !== 'skip') await resourceSet('Voel het, en laat het groeien.', calmProfile(Session.state));
  const c = await ask({
    text: ['Is het er nog, even helder?'],
    input: { type: 'choices', options: [{ value: 'yes', label: 'Ja, ik voel het' }, { value: 'vague', label: 'Het is wat vager' }, { value: 'neg', label: 'Er komt iets naars op' }] }
  });
  if (c.value === 'vague') await ask({ text: ['Dan laten we het licht verder weg. Haal het nog één keer voor je, in je eigen tempo.'], input: { type: 'timer', seconds: 10 }, actions: [A.next()] });
  if (c.value === 'neg') await ask({ text: ['Dan laten we deze krachtbron nu rusten. Zet je voeten op de grond, en adem een paar keer langzaam uit.'], actions: [A.next()] });
  return c.value;
}
/* Tijdens een pauze in het verwerken. */
async function miniResource() {
  const prev = Session.getPhase();
  Session.phase('Pauze');
  const r = await chooseResource('Welke krachtbron haal je erbij?');
  if (r) await recallResource(r);
  Session.phase(prev.name, prev.idx);
}

/* Losse oefening van een minuut, met een krachtbron die je al hebt. */
async function exOproep(ctx) {
  if (!Resources.has()) {
    const n = await ask({
      title: 'Krachtbron oproepen',
      text: ['Je hebt nog geen krachtbron bewaard. Zullen we er eerst een maken? Dat duurt ongeveer vijf minuten.', 'Daarna roep je hem in een minuut op, wanneer je hem nodig hebt.'],
      input: { type: 'choices', options: [{ value: 'yes', label: 'Ja, een krachtbron maken' }, { value: 'no', label: 'Nee, nu niet' }] }
    });
    if (n.value !== 'yes') throw new Signal('exit');
    await exKracht(ctx);
    return;
  }
  const r = await chooseResource('Welke krachtbron heb je nu nodig?');
  const v = await recallResource(r);
  await ask({
    text: v === 'neg'
      ? ['Ga rustig staan of zitten, en kijk om je heen. Je bent hier.', 'Een andere krachtbron maak je bij Krachtbron aantikken.']
      : ['Neem dat gevoel mee. Adem nog één keer rustig uit, en ga.', 'Onderweg roep je hem op door een paar keer links en rechts op je benen te tikken.'],
    actions: [A.next('Ik kan verder')]
  });
  ctx.note = Resources.name(r);
}
