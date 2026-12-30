/* ---------- Module 1: tot rust komen ----------
   Gebaseerd op: vlinderknuffel (Artigas & Jarero), rustige of veilige plek (Shapiro),
   vier elementen (Elan Shapiro), resource tapping (Parnell), plus eigen oefeningen
   voor het afsluiten van een werkdag en voor overprikkeling. */

const EX_ICON = {
  vrij: ICON.wave,
  vlinder: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v11"/><path d="M12 9c-2-4-8-5-8-1s4 5 8 3M12 9c2-4 8-5 8-1s-4 5-8 3M12 12c-2 0-6 1-5 4s4 2 5-1M12 12c2 0 6 1 5 4s-4 2-5-1"/></svg>',
  plek: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16h18"/><path d="M7 16a5 5 0 0 1 10 0"/><path d="M12 6V4M5.6 9.6 4.2 8.2M18.4 9.6l1.4-1.4"/><path d="M5 19.5h14"/></svg>',
  elementen: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="2.6"/><circle cx="16" cy="8" r="2.6"/><circle cx="8" cy="16" r="2.6"/><circle cx="16" cy="16" r="2.6"/></svg>',
  kracht: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.2 5.6L20 9.3l-4.4 3.8 1.4 5.9L12 16l-5 3 1.4-5.9L4 9.3l5.8-.7z"/></svg>',
  werkdag: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="16" rx="2"/><circle cx="15" cy="12" r="1.4"/><path d="M15 13.4V15"/></svg>',
  zuchten: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9c2.5-3 5.5-3 8 0"/><path d="M8 7c1.5-1.4 3-1.4 4 0"/><path d="M12 9c2 3 5 4 8 3"/><path d="M4 16h16"/></svg>',
  pmr: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 20v-6l-2-3 2-4h3l1 3"/><path d="M17 20v-6l2-3-2-4h-3l-1 3"/><circle cx="12" cy="4" r="1.6"/></svg>',
  oproep: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l1.7 4.3 4.6.6-3.5 3 1.1 4.6L12 14.2l-3.9 2.3 1.1-4.6-3.5-3 4.6-.6z"/><path d="M5 20h14"/></svg>',
  prikkels: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11c3 4 15 4 18 0"/><path d="M6 13.6 4.6 16M10 14.8l-.6 2.6M14 14.8l.6 2.6M18 13.6l1.4 2.4"/></svg>'
};

const CALM = [
  { id: 'vrij', name: 'Vrij ontspannen', desc: 'Volg het licht of luister naar de tonen, in je eigen tempo. Met of zonder ademhalingsbegeleiding.', mins: '2 tot 15 minuten', run: exVrij },
  { id: 'vlinder', name: 'Vlinderknuffel', desc: 'Tik jezelf afwisselend op je borst, met gekruiste armen. Kalmerend, en overal te doen.', mins: (EN ? '3 minutes' : '3 minuten'), run: exVlinder },
  { id: 'plek', name: 'Rustige plek', desc: 'Maak in gedachten een plek waar je tot rust komt, met een eigen sleutelwoord.', mins: (EN ? '5 minutes' : '5 minuten'), run: exPlek },
  { id: 'elementen', name: 'Vier elementen', desc: 'Aarde, lucht, water, vuur: in vier stappen terug naar het hier en nu.', mins: (EN ? '3 minutes' : '3 minuten'), run: exElementen },
  { id: 'kracht', name: 'Krachtbron aantikken', desc: 'Versterk een herinnering aan steun, kracht of rust met korte, langzame sets.', mins: (EN ? '5 minutes' : '5 minuten'), run: exKracht },
  { id: 'oproep', name: 'Krachtbron oproepen', desc: 'Haal in een minuut een krachtbron voor je die je al hebt. Bijvoorbeeld vlak voor een lastig gesprek.', mins: (EN ? '1 minute' : '1 minuut'), run: exOproep },
  { id: 'werkdag', name: 'Werkdag afsluiten', desc: 'Berg op wat je meedraagt, neem mee wat goed ging, en laat je werk achter.', mins: (EN ? '6 minutes' : '6 minuten'), run: exWerkdag },
  { id: 'prikkels', name: 'Overprikkeld', desc: 'Geen beeld, alleen zachte tonen en een lange uitademing. Zo min mogelijk prikkels.', mins: (EN ? '3 minutes' : '3 minuten'), run: exPrikkels },
  { id: 'zuchten', name: 'Cyclisch zuchten', desc: 'Twee keer inademen, dan lang uitademen. De toon en het licht glijden mee, van links naar rechts.', mins: (EN ? '5 minutes' : '5 minuten'), run: exZuchten },
  { id: 'pmr', name: 'Spierontspanning', desc: 'Span je spieren kort aan en laat los, eerst links en dan rechts. Het licht en de toon geven de kant aan.', mins: (EN ? '6 minutes' : '6 minuten'), run: exPmr }
];

/* Krachtbron en rustige plek: korte sets (1.5.0: 3 keer heen en weer, dus 6 langzame bewegingen; eerder 6 en daarvoor 8), en na elke set de vraag of het
   beeld even helder bleef. Oogbewegingen kunnen een fijne herinnering vager maken (Hornsveld e.a., 2011); vervaagt
   het, dan stopt de stimulatie en versterk je alleen in je verbeelding (zoals Korn en Leeds voorschreven: kort en langzaam). */
const RES_CYCLES = 3;
function resourceProfile(base) {
  const p = Object.assign({}, base || Settings.p('calm'));
  p.cycles = Math.min(p.cycles, RES_CYCLES);
  return p;
}
async function resourceSet(instruction, base, extra) {
  const p = resourceProfile(base);
  return BLS.run(Object.assign({ living: true, profile: p, cycles: p.cycles, instruction, countdown: 0, meta: 'Korte set' }, extra || {}));
}
const CLARITY = [
  { value: 'more', label: 'Helderder, of prettiger' },
  { value: 'same', label: 'Even helder' },
  { value: 'vague', label: 'Vager, of minder sterk' },
  { value: 'neg', label: 'Er komt iets naars op' }
];
async function askClarity(what) {
  const r = await ask({ text: ['Hoe is ' + (what || 'het beeld') + ' nu? Even helder, of helderder?'], input: { type: 'choices', options: CLARITY } });
  return r.value;
}
/* Vervaagt het beeld: geen stimulatie meer, alleen in je verbeelding versterken. */
async function imagineOnly(lines) {
  await ask({
    title: 'Zonder licht en tonen',
    text: ['Dan stoppen we met de stimulatie. Bij sommige mensen maakt het licht of de toon een fijn beeld juist wat vager.'].concat(lines || ['Haal het beeld nog eens voor je, alleen in je verbeelding. Maak het groter, helderder, kleurrijker. Adem rustig.']),
    input: { type: 'timer', seconds: 30 }, actions: [A.next()]
  });
}

async function runCalm(id) {
  const ex = CALM.find((e) => e.id === id);
  if (!ex) return;
  Session.open({ kind: 'calm', title: ex.name });
  Session.phase(ex.name);
  const ctx = { ex, startedAt: Date.now(), before: null, after: null, note: '' };
  let finished = false;
  try {
    await ex.run(ctx);
    finished = true;
  } catch (e) {
    if (!(e instanceof Signal)) console.error(e);
  }
  if (finished) {
    /* Bij Overprikkeld geen slotbeeld, dus ook geen dier. Bij een krachtbron oproepen ook niet: je moet door. */
    const plain = ex.id === 'prikkels' || ex.id === 'oproep';
    const animal = plain ? null : OutroAnimal.pick('rust', false);
    Journal.add({ id: uid(), kind: 'rust', animal: animal || undefined, ex: ex.id, name: ex.name, before: ctx.before, after: ctx.after, note: ctx.note || '', startedAt: ctx.startedAt, endedAt: Date.now() });
    /* Een rustig slotbeeld, behalve bij Overprikkeld: daar juist zo min mogelijk prikkels. */
    if (!plain) {
      try { await Outro.play({ mode: 'sunrise', line: outroLine('calm', ctx.before, ctx.after), storm: seaStorm(), animal }); } catch (e) { console.error(e); }
    }
  }
  Session.end();
  App.go('calm');
  Outro.leave();
}

async function stressAsk(text, value) {
  const r = await ask({ text: [text], input: { type: 'scale', kind: 'stress', min: 0, max: 10, value: value ?? 5 }, actions: [A.next()] });
  return r.value;
}

/* De naam van een oefening in de taal van nu; het logboek bewaart de naam zoals hij toen heette. */
function exName(e) { const x = CALM.find((c) => c.id === e.ex); return x ? x.name : e.name || 'Rustoefening'; }

async function stressEnd(ctx, goodLine, tip) {
  const b = await stressAsk('Hoeveel spanning voel je nu, van 0 tot 10?', ctx.before ?? 5);
  ctx.after = b;
  const a = ctx.before;
  const lines = [];
  if (a != null) {
    if (b < a) { lines.push('Je spanning zakte van ' + a + ' naar ' + b + '.'); lines.push(goodLine || 'Mooi dat je dit even voor jezelf nam.'); }
    else if (b === a) { lines.push('Je spanning bleef een ' + b + '.'); lines.push('Soms helpt een andere oefening beter. Probeer bijvoorbeeld de vier elementen, of de vlinderknuffel.'); }
    else { lines.push('Je spanning steeg van ' + a + ' naar ' + b + '.'); lines.push('Dat kan gebeuren. Probeer de vier elementen, of praat erover met iemand die je vertrouwt. Blijft de spanning hoog, neem dan contact op met je huisarts.'); }
  }
  if (tip) lines.push(tip);
  await ask({ text: lines, actions: [A.next('Afronden')] });
}

async function exVrij(ctx) {
  ctx.before = await stressAsk('Hoeveel spanning voel je nu, van 0 tot 10?');
  const d = await ask({
    text: ['Hoe lang wil je ontspannen?'],
    input: { type: 'choices', options: [{ value: 120, label: (EN ? '2 minutes' : '2 minuten') }, { value: 300, label: (EN ? '5 minutes' : '5 minuten') }, { value: 600, label: (EN ? '10 minutes' : '10 minuten') }, { value: 900, label: (EN ? '15 minutes' : '15 minuten') }, { value: 0, label: 'Tot ik zelf stop' }] }
  });
  const b = await ask({
    text: ['Wil je dat ik je ademhaling begeleid?'],
    input: { type: 'choices', options: [{ value: true, label: 'Ja, rustig in en langer uit', hint: '4 tellen in, 6 tellen uit' }, { value: false, label: 'Nee, alleen het licht en de tonen' }] }
  });
  const p = Settings.p('calm');
  await ask({
    text: ['Ga gemakkelijk zitten en laat je schouders zakken.',
      p.mode === 'none' ? 'Sluit je ogen en luister naar de tonen, links en rechts.' : 'Volg het licht met je ogen, of sluit ze en luister naar de tonen.',
      b.value ? (p.mode === 'none'
        ? 'Bij elke wissel klinkt een zachte toon: omhoog om in te ademen, omlaag om uit te ademen.'
        : 'Je hoeft niets te lezen. Adem in als de wolken samenkomen, en uit als ze wegwaaien. Een zachte toon geeft elke wissel aan.') : '',
      'Gedachten mogen komen en gaan. Je hoeft niets te doen.'].filter(Boolean),
    actions: [A.start()]
  });
  await BLS.run({ living: true, profile: p, seconds: d.value || null, breathing: b.value ? { inhale: 4, exhale: 6 } : null, instruction: p.mode === 'none' ? 'Ogen dicht. Adem rustig.' : 'Volg het licht. Adem rustig.', countdown: 0 });
  await stressEnd(ctx);
}

async function exVlinder(ctx) {
  ctx.before = await stressAsk('Hoeveel spanning voel je nu, van 0 tot 10?');
  await ask({
    title: 'De vlinderknuffel',
    picture: 'vlinder',
    text: ['Kruis je armen voor je borst, zodat je vingertoppen net onder je sleutelbeenderen liggen. Haak je duimen in elkaar: je handen vormen een vlinder.',
      'Tik afwisselend met je linker- en rechterhand, rustig, op het ritme van de tonen. Adem langzaam en diep.',
      'Je ogen mogen dicht, of half open. Merk op wat er in je gebeurt, zonder te oordelen: gedachten, beelden, geluiden, gevoelens. Alsof het wolken zijn die voorbijdrijven.'],
    actions: [A.start('Start, 1 minuut')]
  });
  const base = Settings.p('calm');
  const p = Object.assign({}, base, {
    mode: base.mode === 'none' ? 'none' : 'twolights', bpm: clamp(base.bpm, 44, 72), soundOn: true,
    sound: base.sound === 'sweep' ? 'drop' : base.sound, bg: base.bg === 'sea' ? 'night' : base.bg, motion: 'smooth'
  });
  for (let round = 1; round <= 3; round++) {
    await BLS.run({ living: true, profile: p, seconds: 60, instruction: 'Tik mee: links, rechts. Adem rustig.', countdown: 0 });
    if (round === 3) break;
    const r = await ask({
      text: [round === 1 ? 'Wat merk je nu?' : 'En nu?'],
      input: { type: 'choices', options: [{ value: 'calmer', label: 'Rustiger' }, { value: 'same', label: 'Hetzelfde' }, { value: 'worse', label: 'Onrustiger' }, { value: 'done', label: 'Het is goed zo' }] }
    });
    if (r.value === 'done') break;
    if (r.value === 'worse') {
      await ask({ text: ['Stop maar met tikken.', 'Zet je voeten stevig op de grond en kijk om je heen. Noem drie dingen die je ziet. Adem rustig uit, langer dan je inademt.'], input: { type: 'timer', seconds: 30 }, actions: [A.next()] });
      break;
    }
    const go = await ask({
      text: [r.value === 'calmer' ? 'Fijn. Nog een rondje, en laat die rust zich verspreiden.' : 'Dat is prima. Nog een rondje? Je mag ook wat langzamer tikken.'],
      actions: [{ label: 'Stoppen', value: 'stop', kind: 'ghost' }, A.start('Nog een rondje')]
    });
    if (go.action === 'stop') break;
  }
  await stressEnd(ctx, 'Mooi.', 'De vlinderknuffel kun je overal doen: in de pauze, op het toilet op je werk, of voor het slapengaan.');
}

async function exPlek(ctx) {
  const prev = Store.get('calmPlace', null);
  await ask({
    title: 'Je rustige plek',
    text: ['We maken een plek in je verbeelding waar je je kalm en op je gemak voelt. Dat kan een echte plek zijn, zoals een strand of je tuin, of een plek die je verzint.',
      'Kies liever geen plek die met andere mensen of met nare herinneringen te maken heeft.'],
    actions: [A.next('Beginnen')]
  });
  const pl = await ask({ text: ['Welke plek komt bij je op?'], input: { type: 'text', placeholder: 'bijv. de duinen bij zonsondergang', value: (prev && prev.place) || '', required: true }, actions: [A.next()] });
  const place = pl.value;
  /* 1.6.0: de plek ook een beetje zien, als silhouet aan de horizon. */
  const kit = await ask({
    text: ['Wil je je plek ook een beetje zien? Kies wat erbij past, en in welk licht.', 'Je plek komt dan klein aan de horizon van het beginscherm te staan, en tijdens de sets vaar je ernaartoe.'],
    input: { type: 'placeKit', value: prev && prev.scene }, actions: [{ label: 'Liever niet', value: 'skip', kind: 'ghost' }, A.next()]
  });
  const scene = kit.action === 'skip' || !kit.value || !kit.value.items.length ? null : kit.value;
  /* Bewaren doen we pas aan het eind: een plek waar iets naars bij opkomt, mag je eerdere plek niet vervangen. */
  await ask({
    text: ['Ga er in gedachten naartoe: {place}.', 'Kijk om je heen. Wat zie je? Welke kleuren, welk licht?', 'Wat hoor je? Wat ruik je? Wat voel je op je huid, of onder je voeten?'],
    vars: { place }, input: { type: 'timer', seconds: 30 }, actions: [A.next('Ik ben er')]
  });
  const f = await ask({ text: ['Welk gevoel hoort bij deze plek?'], input: { type: 'chips', options: LISTS.calmFeel, other: true }, actions: [A.next()] });
  const feel = (f.value || []).join(', ').toLowerCase();
  const bd = await ask({ text: ['Waar voel je dat in je lichaam?'], input: { type: 'chips', options: LISTS.body }, actions: [A.next()] });
  const body = (bd.value || []).filter((x) => x !== 'Weet ik niet').join(', ').toLowerCase();
  let stim = true;
  for (let i = 0; i < 3; i++) {
    await ask({
      text: i === 0 ? ['Houd het beeld van je plek vast, en het fijne gevoel' + (body ? ' in je {body}.' : '.'), 'We doen een korte, langzame set.'] : ['Nog een korte set. Blijf bij je plek.'],
      vars: { body }, actions: [A.start()]
    });
    await resourceSet('Blijf bij je plek.', null, { place: scene });
    const c = await askClarity('het beeld van je plek');
    if (c === 'vague') { await imagineOnly(['Ga in gedachten nog eens naar {place}. Kijk, luister, voel. Maak het beeld groter en helderder. Adem rustig.'.replace('{place}', () => place)]); stim = false; break; }
    const r = { value: c === 'neg' ? 'bad' : c === 'more' ? 'good' : 'same' };
    if (r.value === 'bad') {
      const b = await ask({
        text: ['Dan stoppen we de stimulatie hier. Dat gebeurt soms: een plek kan onverwacht aan iets anders doen denken.', 'Kies gerust een andere plek. Of laat deze plek alleen in je verbeelding sterker worden, zonder stimulatie.'],
        input: { type: 'choices', options: [{ value: 'again', label: 'Een andere plek kiezen' }, { value: 'stop', label: 'Stoppen' }] }
      });
      if (b.value === 'again') return exPlek(ctx);
      throw new Signal('exit');
    }
    if (r.value === 'good' && i >= 1) break;
  }
  const w = await ask({ text: ['Welk woord past bij je plek? Een sleutelwoord, waarmee je er snel naartoe kunt.'], input: { type: 'text', placeholder: 'bijv. duinen, of rust', value: (prev && prev.word) || '', required: true }, actions: [A.next()] });
  const word = w.value;
  if (stim) {
    await ask({ text: ['Zeg het woord {word} in gedachten. Merk hoe je plek terugkomt, met het fijne gevoel.'], vars: { word }, actions: [A.start()] });
    await resourceSet('Je woord, je plek.', null, { place: scene });
  } else {
    await ask({ text: ['Zeg het woord {word} in gedachten. Merk hoe je plek terugkomt, met het fijne gevoel.'], vars: { word }, input: { type: 'timer', seconds: 20 }, actions: [A.next()] });
  }
  Store.set('calmPlace', { place, word, feel, body, scene, at: Date.now() });
  const pr = await ask({
    text: ['Wil je oefenen om er zelf naartoe te gaan?', 'Denk heel even aan iets kleins dat je irriteerde, niet meer dan een 2 of 3 op 10. Merk de irritatie op. Ga dan met je woord {word} naar je plek.'],
    vars: { word },
    input: { type: 'choices', options: [{ value: 'ok', label: 'Het lukte' }, { value: 'hard', label: 'Het lukte nog niet goed' }, { value: 'skip', label: 'Liever niet nu' }] }
  });
  const lines = ['Je rustige plek is bewaard: {place}, met het woord {word}.'];
  if (pr.value === 'ok') lines.push('Mooi. Hoe vaker je oefent, hoe sneller het gaat.');
  if (pr.value === 'hard') lines.push('Dat is normaal in het begin. Oefen een paar dagen, op momenten dat je rustig bent.');
  lines.push('Je kunt je plek gebruiken wanneer je maar wilt, en ook bij het verwerken van een voorval.');
  await ask({ text: lines, vars: { place, word }, actions: [A.next('Afronden')] });
  ctx.note = place;
}

async function exElementen(ctx) {
  ctx.before = await stressAsk('Waar zit je nu op de schaal van spanning, van 0 tot 10?');
  await ask({ title: 'Aarde', text: ['Zet beide voeten op de grond en voel de stoel onder je.', 'Kijk om je heen en noem in gedachten drie nieuwe dingen die je ziet.', 'Je bent hier. Het is nu.'], input: { type: 'timer', seconds: 20 }, actions: [A.next()] });
  await ask({ title: 'Lucht', text: ['Adem in door je neus, tot vier. Adem langzaam uit door je mond, tot zes. Voel je adem tot in je buik.'], input: { type: 'breath', inhale: 4, exhale: 6, breaths: 4 }, actions: [A.next()] });
  await ask({ title: 'Water', text: ['Maak wat speeksel in je mond, bijvoorbeeld door aan een schijfje citroen te denken.', 'Als je speeksel maakt, schakelt je lichaam over naar rust. Je bent kalm, en je hebt de controle.'], actions: [A.next()] });
  const cp = Store.get('calmPlace', null);
  await ask({
    title: 'Vuur',
    text: cp && cp.place
      ? ['Laat je verbeelding oplichten. Ga naar je rustige plek, {place}' + (cp.word ? ', met je woord {word}.' : '.'), 'Druk op Start voor een korte, langzame set.']
      : ['Laat je verbeelding oplichten. Breng een plek of moment voor je waarop je je goed voelde.', 'Druk op Start voor een korte, langzame set.'],
    vars: cp ? { place: cp.place, word: cp.word } : {},
    actions: [A.start()]
  });
  await resourceSet('Laat het oplichten.');
  await stressEnd(ctx, 'Mooi.', 'Tip: draag een elastiekje of armbandje om je pols. Elke keer als je het ziet: check je spanning, en doe de vier elementen.');
}

async function exKracht(ctx) {
  const types = [
    { value: 'sterk', label: 'Een moment waarop ik me sterk of bekwaam voelde', hint: 'een dienst die goed ging, iets wat je gelukt is', prompt: 'Welk moment komt er bij je op?', ph: 'bijv. toen ik een lastige situatie rustig oploste' },
    { value: 'steun', label: 'Iemand die me steunt', hint: 'echt, uit het verleden, of uit een boek of film', prompt: 'Wie komt er bij je op?', ph: 'bijv. mijn oma, of een goede vriend' },
    { value: 'wijs', label: 'Een wijze of beschermende figuur', hint: 'een mens, een dier, of iets uit de natuur', prompt: 'Wie of wat komt er bij je op?', ph: 'bijv. een oude eik, of een wijze leraar' },
    { value: 'rust', label: 'Een moment van rust of geluk', hint: 'iets kleins is genoeg', prompt: 'Welk moment komt er bij je op?', ph: 'bijv. koffie in de zon op zondag' }
  ];
  const team = [];
  for (let round = 0; round < 3; round++) {
    const t = await ask({
      title: round === 0 ? 'Krachtbron aantikken' : null,
      text: round === 0
        ? ['Een krachtbron is iets positiefs dat je in je hebt: een herinnering, een persoon, een gevoel. Met korte, langzame sets maak je hem sterker.', 'Welke krachtbron wil je versterken?']
        : ['Welke krachtbron wil je toevoegen?'],
      input: { type: 'choices', options: types }
    });
    const ty = types.find((x) => x.value === t.value);
    const w = await ask({ text: [ty.prompt], input: { type: 'text', placeholder: ty.ph }, actions: [A.skip('Liever niet opschrijven'), A.next()] });
    const what = w.action === 'skip' ? '' : w.value || '';
    await ask({
      text: [what ? 'Haal {what} zo levendig mogelijk voor je. Wat zie je, wat hoor je?' : 'Haal het zo levendig mogelijk voor je. Wat zie je, wat hoor je?', 'Hoe voelt het in je lichaam? Waar voel je de kracht, de steun of de rust?'],
      vars: { what }, input: { type: 'timer', seconds: 20 }, actions: [A.start()]
    });
    let good = true;
    for (let i = 0; i < 4; i++) {
      await resourceSet('Voel het, en laat het groeien.');
      const r = await ask({
        text: ['Hoe is het nu? Is het beeld even helder, of helderder?'],
        input: { type: 'choices', options: CLARITY.slice(0, 3).concat([{ value: 'neg', label: 'Er komt iets naars op' }, { value: 'enough', label: 'Goed zo' }]) }
      });
      if (r.value === 'neg') {
        good = false;
        await ask({ text: ['Dan stoppen we hier. Een krachtbron mag alleen positief zijn.', 'Kies gerust een andere, of laat deze zonder tikken op je inwerken.'], actions: [A.next()] });
        break;
      }
      if (r.value === 'vague') { await imagineOnly(); break; }
      if (r.value === 'enough' || (r.value === 'same' && i >= 1)) break;
    }
    if (good) team.push({ type: ty.value, what });
    const more = await ask({
      text: good ? ['Mooi. Je kunt deze krachtbron oproepen wanneer je hem nodig hebt.', 'Wil je er nog een toevoegen? Samen vormen ze je team.'] : ['Wil je een andere krachtbron proberen?'],
      input: { type: 'choices', options: [{ value: 'yes', label: 'Ja, nog een' }, { value: 'no', label: 'Nee, het is goed zo' }] }
    });
    if (more.value !== 'yes') break;
  }
  if (team.length) {
    const all = Store.get('resources', []);
    Store.set('resources', team.map((x) => Object.assign({}, x, { at: Date.now() })).concat(Array.isArray(all) ? all : []).slice(0, 20));
  }
  await ask({ text: ['Tip: haal je krachtbron voor je, en tik een paar keer links en rechts op je knieën of schouders. Zo roep je hem op, ook zonder app.'], actions: [A.next('Afronden')] });
  ctx.note = team.map((x) => x.what).filter(Boolean).join(', ');
}

async function exWerkdag(ctx) {
  ctx.before = await stressAsk('Je werkdag zit erop. Hoeveel spanning voel je nu, van 0 tot 10?');
  await ask({
    title: 'Aankomen',
    text: ['Laten we je werkdag samen afsluiten, zodat de rest van de dag van jou is.', 'Zet je voeten op de grond. Kijk om je heen: waar ben je nu? Noem drie dingen die je ziet.'],
    input: { type: 'timer', seconds: 20 }, actions: [A.next()]
  });
  const c = await ask({ text: ['Wat draag je nog met je mee van vandaag?'], input: { type: 'chips', options: LISTS.work, other: true }, actions: [A.next()] });
  const items = (c.value || []).map((x) => x.toLowerCase()).join(', ');
  await ask({
    title: 'Het kluisje',
    text: ['Stel je een kluisje voor op je werk. Stevig, met een slot dat alleen jij kunt openen.',
      items ? 'Leg er nu alles in wat je meedraagt: {items}. Eén voor één. Je gooit het niet weg. Het ligt veilig opgeborgen, tot je het weer nodig hebt.' : 'Leg er nu alles in wat je nog meedraagt. Eén voor één. Je gooit het niet weg. Het ligt veilig opgeborgen, tot je het weer nodig hebt.',
      'Doe het kluisje dicht. Draai de sleutel om, en adem uit.'],
    vars: { items }, input: { type: 'timer', seconds: 30 }, actions: [A.next()]
  });
  const k = await ask({ text: ['Is alles erin gegaan?'], input: { type: 'choices', options: [{ value: 'yes', label: 'Ja' }, { value: 'stuck', label: 'Er blijft iets hangen' }] } });
  if (k.value === 'stuck') {
    await ask({ text: ['Dat is ook goed. Geef het voor nu een plekje, bijvoorbeeld op een briefje voor morgen.', 'Blijft het je bezighouden, dan kun je het later verwerken bij Een klein voorval verwerken.'], actions: [A.next()] });
  }
  /* 1.8.0: het kluisje mag ook de bergplaats in; dan vraagt het beginscherm er later naar. */
  if (items || k.value === 'stuck') await keepLocker(cap(items));
  const g = await ask({
    title: 'Wat je wel meeneemt',
    text: ['Wat ging er vandaag goed? Iets kleins is genoeg: een dankbare blik, een collega die hielp, iets wat je goed deed.'],
    input: { type: 'text', placeholder: 'bijv. de glimlach van meneer op kamer 4' },
    actions: [A.skip('Liever niet opschrijven'), A.next()]
  });
  const good = g.action === 'skip' ? '' : g.value;
  await ask({ text: [good ? 'Haal dat moment voor je: {good}. Voel het even.' : 'Haal dat moment voor je, en voel het even.', 'Druk op Start voor een korte, langzame set.'], vars: { good }, actions: [A.start()] });
  await resourceSet('Voel wat er goed ging.');
  await ask({ title: 'Loslaten', text: ['Zeg in gedachten: mijn werk is klaar voor vandaag. De rest van de dag is van mij.'], actions: [A.next()] });
  const ev = await ask({ text: ['Wat ga je vanavond voor jezelf doen?'], input: { type: 'chips', options: LISTS.evening, other: true }, actions: [A.next()] });
  ctx.note = (ev.value || []).join(', ');
  await stressEnd(ctx, 'Fijne avond.');
}

async function exPrikkels(ctx) {
  await ask({
    title: 'Even alles zachter',
    text: ['Leg je telefoon neer, of houd hem rustig vast. Doe je ogen dicht als dat prettig is.', 'Je hoort zachte tonen, links en rechts. Adem langzaam uit, langer dan je inademt.', 'Na tweeënhalve minuut haal ik je zacht terug.'],
    actions: [A.start()]
  });
  const base = Settings.p('calm');
  const p = Object.assign({}, base, { mode: 'none', bg: 'black', bpm: Math.min(base.bpm, 54), soundOn: true, sound: base.sound === 'sweep' ? 'drop' : base.sound, volume: Math.min(base.volume, 50) });
  await BLS.run({ living: true, profile: p, seconds: 150, instruction: 'Ogen dicht. Langzaam uitademen.', countdown: 0 });
  const r = await ask({
    text: ['Welkom terug. Neem de tijd.', 'Kijk eerst naar één ding in de ruimte, en pas daarna verder om je heen.', 'Hoe is het nu?'],
    input: { type: 'choices', options: [{ value: 'better', label: 'Het gaat beter' }, { value: 'more', label: 'Nog een keer' }, { value: 'need', label: 'Ik heb meer nodig' }] }
  });
  if (r.value === 'more') return exPrikkels(ctx);
  if (r.value === 'need') {
    await ask({ text: ['Zoek een prikkelarme plek op, als dat kan. Drink wat water.', 'Probeer daarna de vier elementen. Overprikkeling zakt meestal vanzelf, als je je even afsluit.'], actions: [A.next('Afronden')] });
  }
  ctx.note = r.value === 'better' ? 'Het ging beter' : '';
}

/* ---------- 1.4.0: begeleide oefeningen met ademhaling en spieren ----------
   Hier is de stimulatie ritme en houvast: het licht en de toon laten zien wat je doet en aan welke kant. */
const ease = (u) => (1 - Math.cos(Math.PI * clamp(u, 0, 1))) / 2;

/* Cyclisch zuchten (Balban e.a., 2023): twee keer inademen door de neus, een lange en een korte erachteraan,
   dan lang uitademen door de mond. Bij elke uitademing glijden de toon en het licht naar de andere kant. */
const SIGH = { inhale: 2.5, top: 1, exhale: 6.5 };
function sighGuide(seconds) {
  const cyc = SIGH.inhale + SIGH.top + SIGH.exhale;
  const cues = [];
  for (let n = 0; n * cyc < seconds; n++) {
    const t = n * cyc, side = n % 2 === 0 ? -1 : 1;
    cues.push({ at: t, kind: 'in', side, say: n < 3 ? 'Adem in door je neus.' : null });
    cues.push({ at: t + SIGH.inhale, kind: 'top', side, say: n < 3 ? 'En nog een klein beetje.' : null });
    cues.push({ at: t + SIGH.inhale + SIGH.top, kind: 'out', side, say: n < 3 ? 'Lang uit door je mond.' : null });
  }
  return {
    seconds,
    cues,
    at(t) {
      const n = Math.floor(t / cyc), u = t - n * cyc, side = n % 2 === 0 ? -1 : 1;
      const instr = 'Twee keer in door je neus, lang uit door je mond.';
      if (u < SIGH.inhale) { const b = 0.75 * ease(u / SIGH.inhale); return { x: side, word: 'Adem in', breath: b, scale: 0.9 + 0.2 * b, instr }; }
      if (u < SIGH.inhale + SIGH.top) { const b = 0.75 + 0.25 * ease((u - SIGH.inhale) / SIGH.top); return { x: side, word: 'Nog een beetje in', breath: b, scale: 0.9 + 0.2 * b, instr }; }
      const k = (u - SIGH.inhale - SIGH.top) / SIGH.exhale;
      const b = 1 - ease(k);
      return { x: side - 2 * side * ease(k), word: 'Lang uit', breath: b, scale: 0.9 + 0.2 * b, instr };
    },
    cue(abs, c, p) {
      if (!p.soundOn) return;
      const f = clamp(p.pitch || 330, 180, 620), o = { volume: p.volume, stereo: p.stereo };
      if (c.kind === 'in') Sound.glide(abs, c.side, c.side, SIGH.inhale, Object.assign({ f0: f * 0.8, f1: f, level: 0.09 }, o));
      else if (c.kind === 'top') Sound.glide(abs, c.side, c.side, SIGH.top + 0.1, Object.assign({ f0: f, f1: f * 1.19, level: 0.08 }, o));
      else Sound.glide(abs, c.side, -c.side, SIGH.exhale, Object.assign({ f0: f * 1.19, f1: f * 0.67, level: 0.2 }, o));
    }
  };
}

async function exZuchten(ctx) {
  ctx.before = await stressAsk('Hoeveel spanning voel je nu, van 0 tot 10?');
  await ask({
    title: 'Cyclisch zuchten',
    text: ['Adem twee keer in door je neus: eerst een gewone, diepe inademing, en dan nog een korte erachteraan, tot je longen helemaal vol zijn.',
      'Adem dan langzaam en helemaal uit door je mond, alsof je een lange zucht slaakt.',
      'Bij elke uitademing glijden de toon en het licht naar de andere kant. Je volgt ze gewoon. We doen dit vijf minuten. Wordt je licht in je hoofd, adem dan een paar keer gewoon.'],
    actions: [A.start()]
  });
  const base = Settings.p('calm');
  const p = Object.assign({}, base, { motion: 'smooth', trail: false, path: 'horizontal', mode: base.mode === 'none' ? 'none' : 'ball' });
  await BLS.run({ living: true, profile: p, seconds: 300, guide: sighGuide(300), countdown: 0 });
  await stressEnd(ctx, 'Mooi.', 'Vijf minuten per dag is genoeg. Het werkt ook zonder app: twee keer in, lang uit.');
}

/* Verkorte progressieve spierontspanning: aanspannen (5 tellen) en loslaten, per lichaamsdeel, eerst links en dan rechts. */
const PMR_STEPS = [
  { side: -1, part: 'Linkerhand', tense: 'Maak een vuist met je linkerhand.' },
  { side: 1, part: 'Rechterhand', tense: 'Maak een vuist met je rechterhand.' },
  { side: -1, part: 'Linkerarm', tense: 'Buig je linkerarm en span je bovenarm aan.' },
  { side: 1, part: 'Rechterarm', tense: 'Buig je rechterarm en span je bovenarm aan.' },
  { side: 0, part: 'Schouders', tense: 'Trek je schouders op naar je oren.' },
  { side: 0, part: 'Gezicht', tense: 'Frons, knijp je ogen dicht en trek je mondhoeken naar achteren.' },
  { side: 0, part: 'Buik', tense: 'Span je buikspieren aan.' },
  { side: -1, part: 'Linkerbeen', tense: 'Strek je linkerbeen een beetje en span je bovenbeen aan.' },
  { side: 1, part: 'Rechterbeen', tense: 'Strek je rechterbeen een beetje en span je bovenbeen aan.' },
  { side: -1, part: 'Linkervoet', tense: 'Trek de tenen van je linkervoet naar je toe.' },
  { side: 1, part: 'Rechtervoet', tense: 'Trek de tenen van je rechtervoet naar je toe.' }
];
const PMR = { prep: 4, tense: 5, release: 12, rest: 30 };
function pmrGuide() {
  const step = PMR.prep + PMR.tense + PMR.release;
  const total = PMR_STEPS.length * step + PMR.rest;
  const cues = [];
  PMR_STEPS.forEach((s, i) => {
    const t = i * step;
    cues.push({ at: t, kind: 'prep', side: s.side, say: s.part + '. ' + s.tense });
    for (let c = 0; c < PMR.tense; c++) cues.push({ at: t + PMR.prep + c, kind: 'count', side: s.side, n: c });
    cues.push({ at: t + PMR.prep + PMR.tense, kind: 'release', side: s.side, say: 'Laat los.' });
  });
  cues.push({ at: PMR_STEPS.length * step, kind: 'rest', side: 0, say: 'Voel je hele lichaam. Zwaar en warm. Adem rustig.' });
  return {
    seconds: total,
    cues,
    at(t) {
      const i = Math.floor(t / step);
      if (i >= PMR_STEPS.length) {
        const prev = PMR_STEPS[PMR_STEPS.length - 1].side, k = (t - PMR_STEPS.length * step) / 4;
        return { x: prev + (0 - prev) * ease(k), word: 'Voel je hele lichaam', glow: 0.6, instr: 'Voel je hele lichaam. Zwaar en warm. Adem rustig.' };
      }
      const s = PMR_STEPS[i], u = t - i * step, from = i === 0 ? s.side : PMR_STEPS[i - 1].side;
      if (u < PMR.prep) return { x: from + (s.side - from) * ease(u / 2), word: s.part, glow: 0.6, instr: s.part + ': ' + s.tense.charAt(0).toLowerCase() + s.tense.slice(1) };
      if (u < PMR.prep + PMR.tense) {
        const c = Math.floor(u - PMR.prep) + 1;
        return { x: s.side, word: 'Span aan … ' + c, glow: 0.7 + 0.06 * c, scale: 0.95 + 0.04 * c, instr: s.part + ': ' + s.tense.charAt(0).toLowerCase() + s.tense.slice(1) };
      }
      const k = (u - PMR.prep - PMR.tense) / PMR.release;
      return { x: s.side, word: k < 0.4 ? 'Laat los' : 'Voel het verschil', glow: 1 - 0.45 * ease(k), scale: 1, instr: 'Laat los. Voel hoe de spanning wegstroomt.' };
    },
    cue(abs, c, p) {
      if (!p.soundOn) return;
      const f = clamp(p.pitch || 330, 180, 620), o = { volume: p.volume, stereo: p.stereo };
      if (c.kind === 'count') Sound.count(abs, c.side, Object.assign({ pitch: f * (1 + c.n * 0.06) }, o));
      else if (c.kind === 'release') Sound.glide(abs, c.side, c.side, 3.2, Object.assign({ f0: f * 1.2, f1: f * 0.75, level: 0.16 }, o));
      else if (c.kind === 'rest') Sound.glide(abs, 0, 0, 5, Object.assign({ f0: f * 0.75, f1: f * 0.66, level: 0.12 }, o));
    }
  };
}

async function exPmr(ctx) {
  ctx.before = await stressAsk('Hoeveel spanning voel je nu, van 0 tot 10?');
  await ask({
    title: 'Spierontspanning',
    text: ['Ga gemakkelijk zitten of liggen. We gaan langs je lichaam: steeds span je één deel kort aan, vijf tellen, en dan laat je los.',
      'Het licht en de toon staan aan de kant waar je mee bezig bent: links, rechts, of in het midden voor je hele lichaam.',
      'Span niet te hard aan, ongeveer de helft van je kracht. Doet iets pijn, of heb je daar een blessure, sla dat deel dan over en adem gewoon rustig.'],
    actions: [A.start()]
  });
  const base = Settings.p('calm');
  const p = Object.assign({}, base, { motion: 'smooth', trail: false, path: 'horizontal', mode: base.mode === 'none' ? 'none' : 'ball' });
  const g = pmrGuide();
  await BLS.run({ living: true, profile: p, seconds: g.seconds, guide: g, countdown: 0 });
  await stressEnd(ctx, 'Mooi.', 'Hoe vaker je oefent, hoe sneller je lichaam leert ontspannen. Eén keer per dag is genoeg.');
}
