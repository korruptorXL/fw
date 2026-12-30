/* ---------- Module 2: een klein voorval verwerken (zelf-EMDR) ----------
   Volgt de fasen van het standaardprotocol (Shapiro; De Jongh & Ten Broeke):
   check en voorbereiding, doelwit (beeld, negatieve en helpende gedachte, geloofwaardigheid,
   gevoel, spanning, lichaam), desensitisatie, installatie, lichaamsscan, afsluiting en
   terugblik bij de volgende keer. De flashforward-variant volgt Logie & De Jongh (2014) en het Nederlandse protocol
   voor volwassenen (Ten Broeke, De Jongh & Hornsveld, 2025): je verwerkt het ergste toekomstbeeld in plaats van een
   herinnering, met vaste gedachten en zonder lichaamsscan. */

const PH = ['Check', 'Voorbereiding', 'Doelwit', 'Verwerken', 'Versterken', 'Lichaam', 'Afronden'];
const phase = (i) => Session.phase(PH[i], i);

function saveDraft(s) { Store.set('draft', s); }
function clearDraft() { Store.remove('draft'); }
/* Alleen de halve sessie van nu weggooien. Een eerdere die nog afgesloten moet worden, blijft staan. */
function dropDraft(s) { const d = Store.get('draft', null); if (!d || d.id === s.id) clearDraft(); }
/* Het laatste moment waarop er in een halve sessie iets gebeurde. */
function lastTouched(d) { return Math.max(d.startedAt || 0, ...(d.sudHistory || []).concat(d.notes || []).map((x) => (x && x.t) || 0)); }
/* Direct stoppen nadat het laatste cijfer al gegeven was, is gewoon een afgeronde sessie. */
const stopStatus = (s) => (s.done ? 'afgerond' : 'gestopt');
function pairPC(nc) {
  for (const g of LISTS.cognitions) for (const it of g.items) if (it[0] === nc) return it[1];
  return '';
}
/* 1.8.0: bij een rampbeeld gaat het er niet om wie je bent, maar dat het beeld je in zijn greep heeft. Daarom liggen de
   gedachten in het protocol vast (Ten Broeke, De Jongh & Hornsveld, 2025, p. 2-3). Van allebei mag je afwijken. */
const FF_NC = 'Ik ben machteloos';
const FF_PC = 'Ik kan het aan';
/* De vaste gedachten, in welke taal ze ook bewaard zijn. */
const isFixedNC = (t) => /^(ik ben machteloos|i am powerless)$/i.test(String(t || '').trim());
const isFixedPC = (t) => /^(ik kan het aan|i can handle it)$/i.test(String(t || '').trim());
const isFF = (s) => s.type === 'flashforward';
/* De helpende gedachte die bij de negatieve past; bij een flashforward altijd dezelfde. */
const suggestPC = (s) => (isFF(s) ? FF_PC : pairPC(s.nc));
/* Alles wat bij het doelwit hoort leegmaken, als je van soort wisselt. */
const EMPTY_TARGET = () => ({ label: '', example: null, image: '', ffChain: [], nc: '', pc: '', emotions: [], body: [], vocStart: null, vocNow: null, sudStart: null, sudNow: null, sudHistory: [], sharpened: false });
function exOf(s) { return s.example ? exampleById(s.example) : null; }
function summarize(s) {
  return {
    id: s.id, kind: 'emdr', type: s.type, label: s.label, image: s.image, nc: s.nc, pc: s.pc,
    emotions: s.emotions, body: s.body, sudStart: s.sudStart, sudEnd: s.sudEnd ?? s.sudNow,
    vocStart: s.vocStart, vocEnd: s.vocEnd ?? s.vocNow, sets: s.sets, notes: s.notes, status: s.status,
    startedAt: s.startedAt, endedAt: s.endedAt, ff: s.ffChain, referral: !!s.referral, ecological: !!s.ecological,
    future: s.future || null, tensionEnd: s.tensionEnd ?? null,
    sudHistory: (s.sudHistory || []).map((x) => x.v).filter((v) => v != null).slice(-40),
    task: s.taskStats && s.taskStats.targets ? s.taskStats : null, emdr2: !!s.emdr2,
    /* 1.7.0: root = de eerste sessie over dit voorval; zo horen vervolgsessies bij elkaar (wachter, sterrenbeeld). */
    root: s.root || s.id, away: s.away || 0, moments: (s.moments || []).slice(0, 6), positive: s.positive || '',
    step: s.step || '', eventAt: s.eventAt || null
  };
}
function finishSession(s, status) {
  s.status = status;
  s.endedAt = Date.now();
  Journal.add(summarize(s));
  clearDraft();
}
function procProfile(s) {
  const p = Object.assign({}, Settings.p('process'));
  if (s.audioOnly) { p.mode = 'none'; p.soundOn = true; }
  if (s.heavier) { p.bpm = clamp(p.bpm + 40, 60, 220); p.soundOn = true; if (p.sound === 'sweep') p.sound = 'click'; }
  return p;
}
function calmProfile(s) {
  const p = Object.assign({}, Settings.p('calm'));
  if (s && s.audioOnly) { p.mode = 'none'; p.soundOn = true; }
  return p;
}
/* Versterken (het toekomstbeeld, het fijne gevoel; tot 1.7.0 ook de helpende gedachte): ongeveer half zo snel als
   verwerken, en vooral kort. Snelle of lange sets belasten het werkgeheugen sterk, en dat maakt ook een helpende gedachte of
   een fijn beeld vager (Hornsveld e.a., 2011). Korn en Leeds (2002) gebruiken bij versterken korte, langzame sets.
   1.5.0: zes langzame bewegingen (drie keer heen en weer, zo'n 6 seconden), zonder aftellen; het beeld van de toekomst
   krijgt er acht. Daarvoor waren het er 20, plus aftellen: ruim 25 s. */
const INSTALL_PASSES = 6;
const FUTURE_PASSES = 8;
const INSTALL_CYCLES = INSTALL_PASSES / 2;
function installProfile(s, passes) {
  const p = Object.assign({}, Settings.p('process'));
  if (s && s.audioOnly) { p.mode = 'none'; p.soundOn = true; }
  p.bpm = clamp(Math.round(p.bpm / 2), 48, 72);
  p.cycles = Math.max(2, Math.round((passes || INSTALL_PASSES) / 2));
  p.countdown = 0;
  return p;
}
/* 1.7.0: de helpende gedachte zelf. Het standaardprotocol gebruikt bij de installatie dezelfde soort sets als bij het
   verwerken (De Roos, Beer, De Jongh & Ten Broeke, 2021), dus op je eigen verwerktempo. De duur blijft kort: zo'n
   6 seconden, bij 120 per minuut 12 bewegingen. Toekomstfilmpje en prettig gevoel blijven langzaam. */
const PC_SECONDS = 6;
function pcProfile(s) {
  const p = Object.assign({}, Settings.p('process'));
  if (s && s.audioOnly) { p.mode = 'none'; p.soundOn = true; }
  p.cycles = clamp(Math.round((PC_SECONDS * p.bpm) / 120), 2, 12);
  p.countdown = 0;
  return p;
}
const pcSet = (s) => ({ profile: pcProfile(s), tag: (EN ? 'short' : 'kort'), countdown: 0 });
/* 1.7.0: na wegdrijven een korte, lichtere set: 6 keer heen en weer op drie kwart van het tempo, zonder extra taak
   en zonder de spanning op te zoeken. */
function lightProfile(s) {
  const p = Object.assign({}, Settings.p('process'));
  if (s && s.audioOnly) { p.mode = 'none'; p.soundOn = true; }
  p.bpm = clamp(Math.round(p.bpm * 0.75), 48, 100);
  p.cycles = 6; p.countdown = 0;
  return p;
}
const lightSet = (s) => ({ profile: lightProfile(s), tag: 'kort, lichter', countdown: 0, mood: 'process' });
const slowSet = (s, passes) => ({ profile: installProfile(s, passes), tag: 'kort, langzaam', countdown: 0 });

/* 1.4.0: extra taak (Van den Hout e.a., 2012 en 2013; Van Schie e.a., 2016). Alleen tonen belast het werkgeheugen
   minder dan oogbewegingen. Met een kleine taak erbij (tik als een toon hoger klinkt) komt de belasting dichter bij
   die van het licht volgen. Standaard aan bij alleen geluid; ook te kiezen als het vastzit. Nooit bij versterken. */
function taskOn(s, p) { return !!s.task || (!!Settings.p('process').toneTask && p.mode === 'none'); }
const TASK_TEXT = 'Tik bij een hogere toon.';
/* 1.4.0: EMDR 2.0-stijl (Matthijssen e.a., 2021): sets van 30 seconden, en vlak ervoor het naarste moment scherp voor je halen. */
const EMDR2_SECONDS = 30;
const AROUSAL = 'Haal het naarste moment zo scherp mogelijk voor je. Wat zie je, wat hoor je, wat voel je?';
function emdr2On() { return !!Settings.p('process').emdr2; }

async function runSet(s, instruction, opts = {}) {
  const p = opts.profile || procProfile(s);
  s.sets++;
  /* Verwerken (het eigen verwerkingsprofiel) krijgt een rustig decor; versterken en het fijne gevoel een warm, gouden decor. */
  const mood = opts.mood || (opts.profile ? 'install' : 'process');
  const task = !opts.profile && taskOn(s, p);
  const two = !!opts.arousal && emdr2On();
  const cycles = opts.cycles || (two ? Math.max(6, Math.round((EMDR2_SECONDS * p.bpm) / 120)) : p.cycles);
  const tags = [];
  if (opts.tag) tags.push(opts.tag); else if (s.heavier && !opts.profile) tags.push((EN ? 'harder' : 'zwaarder'));
  if (task) tags.push('met taak');
  const res = await BLS.run({
    mood, profile: p, cycles, instruction: (instruction || followText(p)) + (task ? ' ' + TASK_TEXT : ''),
    meta: 'Set ' + s.sets + (tags.length ? ', ' + tags.join(', ') : ''), task,
    prelude: two ? AROUSAL : null, countdown: two ? Math.max(5, p.countdown || 0) : opts.countdown
  });
  if (res && res.task) {
    s.taskStats = s.taskStats || { targets: 0, hits: 0, falseAlarms: 0 };
    s.taskStats.targets += res.task.targets; s.taskStats.hits += res.task.hits; s.taskStats.falseAlarms += res.task.falseAlarms;
  }
  saveDraft(s);
  return res;
}

async function runProtocol(opts = {}) {
  Session.open({ kind: 'emdr', title: 'Een klein voorval verwerken' });
  const s = {
    id: uid(), startedAt: Date.now(), type: null, label: '', image: '', nc: '', pc: '', emotions: [], body: [],
    sudStart: null, sudNow: null, sudEnd: null, sudHistory: [], vocStart: null, vocNow: null, vocEnd: null,
    sets: 0, notes: [], status: 'bezig', heavier: false, audioOnly: false, ffChain: [], warned45: false, warned65: false
  };
  /* 1.6.0: bovengehaald uit de bergplaats: het woord wordt alvast de naam van het voorval. */
  if (opts.label) s.label = String(opts.label).slice(0, 80);
  let redirect = null;
  try {
    redirect = await flow(s, opts);
  } catch (e) {
    if (e instanceof Signal) {
      if (e.kind === 'close-careful') redirect = await careful(s);
      else if (e.kind === 'exit') { if (s.sudStart != null) finishSession(s, stopStatus(s)); else dropDraft(s); }
    } else {
      console.error(e);
      try { if (s.sudStart != null) finishSession(s, stopStatus(s)); } catch (e2) { /* niets */ }
    }
  }
  /* Na afronden: even een rustig slotbeeld (zonsopgang, of nacht na zorgvuldig afsluiten). */
  if (s.outro) {
    const animal = OutroAnimal.pick('emdr', s.outro === 'night');
    if (animal) Journal.update(s.id, { animal });
    try { await Outro.play({ mode: s.outro, line: outroLine(s.outro === 'night' ? 'night' : 'emdr'), storm: seaStorm(), lantern: s.status === 'afgerond', animal }); } catch (e) { console.error(e); }
  }
  Session.end();
  if (redirect === 'overview') App.go('overview', { id: s.status && s.status !== 'bezig' ? s.id : null });
  else App.go(redirect === 'calm' ? 'calm' : 'home');
  Outro.leave();
}

async function careful(s) {
  try { await closeIncomplete(s, {}); return s.offer || null; } catch (e) {
    if (e instanceof Signal) { if (s.sudStart != null) finishSession(s, stopStatus(s)); else dropDraft(s); } else console.error(e);
  }
}

async function flow(s, opts = {}) {
  phase(0);
  if (!Store.get('introSeen', false)) {
    await ask({
      title: 'Een klein voorval verwerken',
      text: ['Hier verwerk je een klein, afgebakend voorval met een zelfhulpversie van het EMDR-protocol. Denk aan een cliënt die boos werd na je advies, of een ruzie thuis over iets kleins.', 'Ik stel je vragen, geef instructies en kijk tussen de sets met je mee. Jij bepaalt het tempo.', 'Reken op 20 tot 45 minuten.'],
      actions: [A.next()]
    });
  }
  const draft = Store.get('draft', null);
  if (draft && draft.status === 'bezig' && draft.done) { draft.status = 'afgerond'; draft.endedAt = lastTouched(draft); Journal.add(summarize(draft)); clearDraft(); }
  else if (draft && draft.status === 'bezig' && draft.id !== s.id) { await closeDraft(draft); s.justClosed = true; }
  /* Net een afgebroken sessie afgerond: dan is de vraag naar vaak verwerken niet op zijn plek. */
  const often = s.justClosed ? 'ok' : await tooOftenCheck();
  if (often !== 'ok') return often === 'calm' ? 'calm' : null;
  /* 1.7.0: na een flashforward die toch misging: dat moment als herinnering, met de gegevens al ingevuld. */
  const cont = opts.prefill ? null : await reevaluate(s, opts.followUp);
  if (cont === 'stop') return null;
  if (opts.prefill) Object.assign(s, opts.prefill);
  const sc = await screening(s);
  if (sc !== 'ok') return sc === 'calm' || sc === 'overview' ? sc : null;
  const tn = await tension(s);
  if (tn !== 'ok') return tn === 'calm' ? 'calm' : null;
  await preparation(s);
  phase(2);
  const as = cont && cont.continue ? await reassess(s, cont.prev) : await assess(s, opts.example);
  if (as !== 'ok') return as === 'calm' ? 'calm' : null;
  saveDraft(s);
  /* Nu begint het echt: wat je bovenhaalde, ligt niet meer in de bergplaats (tenzij je met iets anders verdergaat). */
  if (opts.vault && (!(cont && cont.continue) || normText(s.label) === normText(opts.label))) Vault.take(opts.vault);
  let loops = 0;
  for (;;) {
    let d = await desensitize(s, loops > 0);
    if (d === 'done') d = await wholeFilm(s);
    if (d === 'close' || d === 'close-referral') { await closeIncomplete(s, { referral: d === 'close-referral' }); return s.offer || null; }
    if (isFF(s) && !s.pc) s.pc = FF_PC;
    const i = await install(s);
    if (i === 'back' && loops < 3) { loops++; continue; }
    if (i === 'back') {
      await ask({ text: ['Er blijft iets opkomen. Voor vandaag is dit genoeg.', 'We sluiten nu rustig af. Een volgende keer kun je verder.'], actions: [A.next('Afsluiten')] });
      await closeIncomplete(s, {});
      return s.offer || null;
    }
    break;
  }
  /* 1.8.0: bij een flashforward geen lichaamsscan (protocol 2025, p. 2). */
  if (!isFF(s)) await bodyScan(s);
  await futureTemplate(s);
  await realLife(s);
  await closeComplete(s);
  return s.offer || null;
}

/* Fase 8 van de vorige keer: hoe staat het ervoor? */
async function reevaluate(s, followUp) {
  /* Vanuit de terugblik op het beginscherm: dat voorval, met het cijfer dat je net gaf. */
  const fromFu = followUp && Journal.all().find((e) => e.id === followUp.id);
  const prev = fromFu || Journal.lastEmdr();
  if (!prev || (!fromFu && prev.reeval != null)) return null;
  if (!fromFu && Date.now() - (prev.endedAt || prev.startedAt) > 60 * 86400000) return null;
  phase(0);
  const incomplete = prev.status !== 'afgerond';
  /* Gaf je in de afgelopen 12 uur al een cijfer (terugblik na een dag of een week), dan vraag ik het niet opnieuw. */
  const recentFu = fromFu ? followUp.value : [['fu7', 'fu7At'], ['fu1', 'fu1At']].map(([k, a]) => (prev[k] >= 0 && Date.now() - (prev[a] || 0) < 12 * 3600000 ? prev[k] : null)).find((v) => v != null);
  const r = recentFu != null
    ? { action: 'next', value: recentFu }
    : await ask({
      title: 'Terugblik',
      text: [s.justClosed ? '' : 'Welkom terug.', incomplete ? 'Vorige keer, op {date}, werkte je aan {label}. Dat was nog niet helemaal klaar.' : 'Vorige keer, op {date}, werkte je aan {label}.', 'Denk daar nu even aan. Hoe storend is het nu, van 0 tot 10?'],
      vars: { date: fmtDay(prev.startedAt), label: prev.label || 'een voorval' },
      input: { type: 'scale', kind: 'sud', min: 0, max: 10, value: prev.sudEnd ?? 5 },
      actions: [A.skip(), A.next()]
    });
  if (fromFu) { Journal.update(prev.id, { reeval: r.value, reevalAt: Date.now() }); return { continue: true, prev: Object.assign({}, prev, { sudNowReeval: r.value }) }; }
  if (r.action === 'skip') { Journal.update(prev.id, { reeval: -1 }); return null; }
  Journal.update(prev.id, { reeval: r.value, reevalAt: Date.now() });
  if (r.value <= 1) {
    const c = await ask({
      text: [r.value === 0 ? 'Fijn, het is neutraal gebleven.' : 'Fijn, het is rustig gebleven.', 'Wil je nu aan iets nieuws werken?'],
      input: { type: 'choices', options: [{ value: 'new', label: 'Ja, aan iets nieuws' }, { value: 'stop', label: 'Nee, nu niet' }] }
    });
    return c.value === 'stop' ? 'stop' : null;
  }
  const c = await ask({
    text: [prev.sudEnd != null && r.value > prev.sudEnd ? 'Het is iets meer geworden dan aan het eind van de vorige keer. Dat komt voor.' : 'Er zit nog wat.', 'Wil je daar nu mee verder?'],
    input: { type: 'choices', options: [{ value: 'cont', label: 'Ja, verder met dit voorval' }, { value: 'new', label: 'Nee, aan iets anders werken' }, { value: 'stop', label: 'Nu even niet' }] }
  });
  if (c.value === 'stop') return 'stop';
  if (c.value === 'cont') return { continue: true, prev: Object.assign({}, prev, { sudNowReeval: r.value }) };
  return null;
}

async function closeDraft(d) {
  phase(0);
  Session.light(0, 0.6);
  await ask({
    title: 'Eerst even afronden',
    text: ['Je vorige sessie, van {date}, is niet afgesloten.', 'Laten we die eerst kort afronden, voordat je verdergaat.'],
    vars: { date: fmtDay(d.startedAt) }, actions: [A.next()]
  });
  await ask({ text: T.container, input: { type: 'vessel' }, actions: [A.next()] });
  d.status = 'niet afgerond';
  d.endedAt = d.endedAt || lastTouched(d);
  Journal.add(summarize(d));
  clearDraft();
  Session.light(0, 0);
}

async function screening(s) {
  phase(0);
  const r = await ask({
    title: 'Is dit nu iets voor jou?',
    text: ['Eerst even checken of zelf verwerken nu verstandig is. Vink aan wat voor jou klopt. Klopt niets, ga dan gewoon verder.'],
    input: { type: 'checklist', items: LISTS.screen },
    actions: [A.next()]
  });
  const c = new Set(r.value || []);
  if (c.has('suicide')) {
    const r2 = await ask({
      title: 'Je hoeft dit niet alleen te doen',
      text: ['Fijn dat je dit eerlijk aangeeft.', 'Met gedachten aan de dood is zelf verwerken niet de goede weg. Praat erover, liefst vandaag nog.'],
      box: { tone: 'crisis', html: CRISIS_HTML },
      actions: [{ label: 'Tot rust komen', value: 'calm', kind: 'ghost' }, A.next('Naar het begin')]
    });
    return r2.action === 'calm' ? 'calm' : 'stop';
  }
  if (c.has('ptss') || c.has('trauma') || c.has('psych')) {
    const r2 = await ask({
      title: 'Hier hoort begeleiding bij',
      text: ['Dan is zelf verwerken niet verstandig. Bij wat je aanvinkte, hoort de begeleiding van een therapeut.', 'Je huisarts of praktijkondersteuner ggz kan je verwijzen. Een EMDR-therapeut vind je ook in het register op emdr.nl.', 'Wil je nu wel tot rust komen? Dat kan met de rustige oefeningen.'],
      actions: [{ label: 'Naar het begin', value: 'stop', kind: 'ghost' }, { label: 'Tot rust komen', value: 'calm', kind: 'primary' }]
    });
    return r2.action === 'calm' ? 'calm' : 'stop';
  }
  if (c.has('middelen')) {
    const r2 = await ask({
      title: 'Kies een ander moment',
      text: ['Verwerken werkt niet goed onder invloed, en het kan heftiger uitpakken.', 'Merk je dat je veel gebruikt? Je huisarts kan met je meedenken.'],
      actions: [{ label: 'Naar het begin', value: 'stop', kind: 'ghost' }, { label: 'Tot rust komen', value: 'calm', kind: 'primary' }]
    });
    return r2.action === 'calm' ? 'calm' : 'stop';
  }
  if (c.has('behandeling')) {
    const r2 = await ask({
      text: ['Je bent in behandeling. Overleg dan eerst met je behandelaar of zelf-EMDR voor jou verstandig is.'],
      input: { type: 'choices', options: [{ value: 'ok', label: 'Mijn behandelaar vindt het goed' }, { value: 'stop', label: 'Dan stop ik nu' }] }
    });
    if (r2.value === 'stop') return 'stop';
  }
  if (c.has('lichaam')) {
    const r2 = await ask({
      text: ['Overleg dan eerst met je arts. De rustige oefeningen kun je wel gewoon doen.'],
      input: { type: 'choices', options: [{ value: 'ok', label: 'Ik heb overlegd, het mag' }, { value: 'calm', label: 'Liever een rustige oefening' }, { value: 'stop', label: 'Dan stop ik nu' }] }
    });
    if (r2.value !== 'ok') return r2.value;
  }
  if (c.has('licht')) {
    const r2 = await ask({
      text: ['Gebruik dan de stand zonder beeld: alleen tonen, met je ogen dicht. Dat werkt ook.'],
      input: { type: 'choices', options: [{ value: 'audio', label: 'Alleen geluid gebruiken, en verder' }, { value: 'stop', label: 'Stoppen' }] }
    });
    if (r2.value === 'stop') return 'stop';
    s.audioOnly = true;
    Session.state.audioOnly = true;
  }
  const pc = await pcScreen();
  if (pc !== 'ok') return pc;
  const pr = await ask({
    text: ['Ben je op een plek waar je 30 tot 45 minuten ongestoord bent? En hoef je daarna niet meteen te rijden?'],
    input: { type: 'choices', options: [{ value: 'yes', label: 'Ja' }, { value: 'no', label: 'Nee, nu niet' }] }
  });
  if (pr.value === 'no') {
    const r3 = await ask({
      text: ['Kies dan een beter moment. Je kunt nu wel even tot rust komen.'],
      actions: [{ label: 'Naar het begin', value: 'stop', kind: 'ghost' }, { label: 'Tot rust komen', value: 'calm', kind: 'primary' }]
    });
    return r3.action === 'calm' ? 'calm' : 'stop';
  }
  return 'ok';
}

/* 1.4.0: de PC-PTSD-5 (Prins e.a., 2016), een korte, gevalideerde screener voor PTSS. Eigen Nederlandse vertaling.
   Bij 3 of meer keer ja: niet zelf verwerken, maar naar een therapeut. De vragen gaan over de afgelopen maand;
   met een uitslag onder de 3 vraag ik ze daarom pas na 30 dagen opnieuw. */
const PCPTSD_DAYS = 30, PCPTSD_CUT = 3;
async function pcScreen() {
  const last = Store.get('pcptsd', null);
  if (last && last.score < PCPTSD_CUT && Date.now() - (last.at || 0) < PCPTSD_DAYS * 86400000) return 'ok';
  const yn = [{ value: 'yes', label: 'Ja' }, { value: 'no', label: 'Nee' }];
  const e = await ask({
    title: 'Vijf korte vragen',
    text: ['Nog een paar vragen uit een korte, onderzochte vragenlijst (de PC-PTSD-5). Je antwoorden blijven op dit apparaat.',
      'Soms maken mensen iets mee wat heel beangstigend, afschuwelijk of schokkend is. Bijvoorbeeld een ernstig ongeluk of een brand, een aanranding of mishandeling, oorlog, zien hoe iemand omkomt of ernstig gewond raakt, of een dierbare verliezen door moord of zelfdoding.',
      'Heb je ooit zoiets meegemaakt?'],
    input: { type: 'choices', options: yn }
  });
  if (e.value !== 'yes') { Store.set('pcptsd', { at: Date.now(), exposure: false, score: 0 }); return 'ok'; }
  let score = 0;
  for (let i = 0; i < LISTS.pcptsd.length; i++) {
    const r = await ask({
      title: 'Vraag ' + (i + 1) + ' van ' + LISTS.pcptsd.length,
      text: ['Denk aan die gebeurtenis of gebeurtenissen. Heb je in de afgelopen maand…', LISTS.pcptsd[i]],
      input: { type: 'choices', options: yn }
    });
    if (r.value === 'yes') score++;
  }
  Store.set('pcptsd', { at: Date.now(), exposure: true, score });
  if (score < PCPTSD_CUT) return 'ok';
  const r2 = await ask({
    title: 'Hier hoort begeleiding bij',
    text: ['Je antwoorden passen bij klachten die na een ingrijpende gebeurtenis kunnen blijven hangen, zoals bij PTSS. Dat is geen diagnose, maar wel een reden om dit niet zelf te doen.',
      'Een EMDR-therapeut kan je hier goed bij helpen. Je huisarts of praktijkondersteuner ggz kan je verwijzen. Een therapeut vind je ook in het register op emdr.nl.',
      'De rustige oefeningen kun je wel gewoon doen. Je kunt ook een overzicht maken om mee te nemen naar je huisarts.'],
    actions: [{ label: 'Naar het begin', value: 'stop', kind: 'ghost' }, { label: 'Overzicht maken', value: 'overview', kind: 'ghost' }, { label: 'Tot rust komen', value: 'calm', kind: 'primary' }]
  });
  return r2.action === 'calm' || r2.action === 'overview' ? r2.action : 'stop';
}

async function tension(s) {
  const r = await ask({
    text: ['Hoe gespannen ben je op dit moment, los van het voorval?'],
    input: { type: 'scale', kind: 'stress', min: 0, max: 10, value: 4 }, actions: [A.next()]
  });
  s.tension = r.value;
  if (r.value >= 8) {
    const acts = [{ label: 'Tot rust komen', value: 'calm', kind: 'primary' }];
    if (r.value === 8) acts.unshift({ label: 'Toch doorgaan', value: 'go', kind: 'ghost' });
    const r2 = await ask({ text: ['Je bent nu erg gespannen. Verwerken lukt beter als je eerst wat rustiger bent.', 'Doe eerst een rustige oefening. Daarna kun je altijd terugkomen.'], actions: acts });
    if (r2.action === 'calm') return 'calm';
  }
  return 'ok';
}

async function explain() {
  await ask({ title: 'Zo werkt het', text: T.explain1, actions: [A.next()] });
  await ask({ title: 'Kijken vanuit de trein', text: T.explain2, actions: [A.next('Duidelijk')] });
}

async function preparation(s) {
  phase(1);
  if (!Store.get('introSeen', false)) { await explain(); Store.set('introSeen', true); }
  else {
    const r = await ask({
      text: ['Je weet hoe het gaat: het voorval voor je halen, het licht volgen, en daarna vertel je wat je merkt.', 'Er is geen goed of fout, en stoppen kan altijd.'],
      actions: [{ label: 'Uitleg nog eens', value: 'again', kind: 'ghost' }, A.next()]
    });
    if (r.action === 'again') await explain();
  }
  const cp = Store.get('calmPlace', null);
  if (cp && cp.place) {
    await ask({
      text: ['Je rustige plek is {place}' + (cp.word ? ', met het woord {word}.' : '.'), 'Die gebruiken we als het even te veel wordt, en aan het eind.'],
      vars: { place: cp.place, word: cp.word }, actions: [A.next()]
    });
  } else {
    const r = await ask({
      text: ['Een rustige plek in gedachten is handig als het even te veel wordt. Wil je er nu kort een maken?'],
      input: { type: 'choices', options: [{ value: 'make', label: 'Ja, kort', hint: 'ongeveer 2 minuten' }, { value: 'skip', label: 'Nee, ik weet hoe ik tot rust kom' }] }
    });
    if (r.value === 'make') await quickCalmPlace(s);
  }
  if (!Store.get('testDone', false)) { await testStim(s); Store.set('testDone', true); }
  else {
    const r = await ask({
      text: ['Wil je de stimulatie eerst even testen?'],
      input: { type: 'choices', options: [{ value: 'no', label: 'Nee, ik ben er klaar voor' }, { value: 'yes', label: 'Ja, even testen' }] }
    });
    if (r.value === 'yes') await testStim(s);
  }
}

async function quickCalmPlace(s) {
  const pl = await ask({
    text: ['Denk aan een plek waar je je rustig voelt, echt of verzonnen. Liever geen plek met andere mensen of nare herinneringen.', 'Welke plek is het?'],
    input: { type: 'text', placeholder: 'bijv. een bankje aan het water', required: true }, actions: [A.next()]
  });
  await ask({ text: ['Ga er in gedachten naartoe. Wat zie je, wat hoor je, wat voel je?', 'Druk op Start voor een korte, langzame set.'], actions: [A.start()] });
  await resourceSet('Blijf bij je plek.', calmProfile(s));
  const r = await ask({ text: ['Voelt het prettig? En is het beeld even helder gebleven, of helderder?'], input: { type: 'choices', options: [{ value: 'yes', label: 'Ja, prettig en helder' }, { value: 'vague', label: 'Prettig, maar vager' }, { value: 'no', label: 'Niet echt prettig' }] } });
  if (r.value === 'vague') await imagineOnly();
  if (r.value === 'no') {
    await ask({ text: ['Geen probleem. Als het straks even te veel wordt, gebruiken we de ademhaling.'], actions: [A.next()] });
    return;
  }
  const w = await ask({ text: ['Welk woord past bij je plek?'], input: { type: 'text', placeholder: 'bijv. water' }, actions: [A.skip(), A.next()] });
  Store.set('calmPlace', { place: pl.value, word: w.action === 'skip' ? '' : w.value || '', at: Date.now() });
}

async function testStim(s) {
  for (let i = 0; i < 4; i++) {
    const p = procProfile(s);
    const r = await ask({
      text: i === 0
        ? ['Laten we de stimulatie even testen.', 'Kies een tempo dat stevig is, maar prettig: je moet het licht nog net goed kunnen volgen. Gebruik je geluid, zet dan een koptelefoon op.']
        : ['Nog een keer testen, op ' + p.bpm + ' tikken per minuut.'],
      actions: [A.skip(), A.start('Test')]
    });
    if (r.action === 'skip') return;
    await BLS.run({ profile: p, cycles: 6, instruction: followText(p), meta: 'Test', countdown: 0 });
    const f = await ask({ text: ['Hoe was dat?'], input: { type: 'choices', options: [{ value: 'ok', label: 'Prettig zo' }, { value: 'fast', label: 'Te snel' }, { value: 'slow', label: 'Te langzaam' }] } });
    if (f.value === 'ok') return;
    const proc = Settings.p('process');
    proc.bpm = clamp(proc.bpm + (f.value === 'fast' ? -16 : 16), 40, 220);
    Settings.save();
  }
}

async function runSteps(steps) {
  let i = 0;
  while (i < steps.length) {
    const r = await steps[i]();
    if (r && typeof r === 'object' && r.goto != null) { i = r.goto; continue; }
    if (r === 'back') { if (i === 0) return 'back'; i -= 1; continue; }
    if (r === 'stop' || r === 'calm' || r === 'memory') return r;
    i++;
  }
  return 'ok';
}

async function assess(s, exampleId) {
  phase(2);
  let ex = exampleId ? exampleById(exampleId) : null;
  for (;;) {
    if (ex) {
      s.type = ex.worst ? 'flashforward' : 'herinnering';
      s.example = ex.id;
      s.label = ex.label;
      ex = null;
    } else if (s.prefilled) {
      s.prefilled = false;
    } else {
      const before = s.type;
      await chooseType(s);
      if (before && before !== s.type) {
        Object.assign(s, EMPTY_TARGET());
      }
    }
    const r = s.type === 'herinnering' ? await assessMemory(s) : await assessFlash(s);
    /* 1.8.0: er zit een herinnering achter: die gaat eerst. Waar je tegen opzag, onthouden we voor het eind. */
    if (r === 'memory') { const before = s.label; Object.assign(s, EMPTY_TARGET(), { type: 'herinnering', prefilled: true, ffBefore: before }); continue; }
    if (r !== 'back') return r;
  }
}

async function chooseType(s) {
  {
    for (;;) {
      const t = await ask({
        text: ['Waar wil je aan werken?'],
        input: { type: 'choices', options: [
          { value: 'herinnering', label: 'Iets wat gebeurd is', hint: 'een vervelend gesprek, een conflict, een gênant moment' },
          { value: 'flashforward', label: 'Iets waar ik tegen opzie', hint: 'flashforward: we werken met het ergste wat je voor je ziet' }
        ] },
        actions: [{ label: 'Bekijk voorbeelden', value: 'examples', kind: 'ghost' }]
      });
      if (t.action === 'examples') {
        await Sheet.open({ title: 'Waar is het voor?', html: examplesSheetHtml(), options: [{ label: 'Terug', value: null, kind: 'primary' }] });
        continue;
      }
      s.type = t.value;
      break;
    }
  }
}

async function sudStep(s, imageIdx) {
  const r = await ask({
    text: ['Hoe storend voelt het nu, van 0 tot 10?', '0 is neutraal, 10 is het ergste wat je je kunt voorstellen.'],
    input: { type: 'scale', kind: 'sud', min: 0, max: 10, value: s.sudStart ?? 5 }, actions: [A.back(), A.next()]
  });
  if (r.action === 'back') return 'back';
  const v = r.value;
  if (v <= 1) {
    const c = await ask({
      text: ['Het voelt al vrij neutraal. Dan valt er weinig te verwerken.', 'Wil je een ander moment kiezen, of toch doorgaan?'],
      input: { type: 'choices', options: [{ value: 'other', label: 'Een ander moment kiezen' }, { value: 'go', label: 'Toch doorgaan' }, { value: 'stop', label: 'Stoppen' }] }
    });
    if (c.value === 'stop') return 'stop';
    if (c.value === 'other') return imageIdx != null ? { goto: imageIdx } : 'back';
  }
  /* 1.7.0: een 2 is laag om mee te werken. Eerst het beeld scherper maken of een naarder moment kiezen; één keer vragen. */
  if (v === 2 && !s.sharpened) {
    s.sharpened = true;
    const c = await ask({
      text: ['Een 2 is vrij laag. Met weinig spanning valt er weinig te verwerken.', 'Soms wordt het duidelijker als je het beeld scherper maakt. Of misschien is er een ander moment waarbij je meer voelt.'],
      input: { type: 'choices', options: [{ value: 'sharp', label: 'Het beeld scherper maken' }, { value: 'other', label: 'Een ander moment kiezen' }, { value: 'go', label: 'Doorgaan met een 2' }] }
    });
    if (c.value === 'other') return imageIdx != null ? { goto: imageIdx } : 'back';
    if (c.value === 'sharp') {
      await ask({
        text: [s.image ? 'Haal het beeld zo scherp mogelijk voor je: {image}.' : 'Haal het naarste moment zo scherp mogelijk voor je.', 'Kijk goed rond. Wat zie je precies? Wat hoor je? Wat voel je in je lijf?'],
        vars: { image: s.image }, input: { type: 'timer', seconds: 15 }, actions: [A.next('Ik heb het')]
      });
      s.sudStart = v;
      return sudStep(s, imageIdx);
    }
  }
  if (v >= 8) {
    const opts = v === 8
      ? [{ value: 'calm', label: 'Eerst tot rust komen' }, { value: 'go', label: 'Het is echt iets kleins, ik wil verder' }]
      : [{ value: 'calm', label: 'Eerst tot rust komen' }, { value: 'stop', label: 'Stoppen' }];
    const c = await ask({
      text: ['Dat is veel voor een klein voorval.', v === 8
        ? 'Het is verstandig om eerst tot rust te komen. Blijft het zo heftig, kijk er dan samen met een therapeut naar.'
        : 'Bij zo veel spanning is zelf verwerken niet verstandig. Kom eerst tot rust. Blijft het zo heftig, kijk er dan samen met een therapeut naar.'],
      input: { type: 'choices', options: opts }
    });
    if (c.value === 'calm') return 'calm';
    if (c.value === 'stop') return 'stop';
  }
  s.sudStart = v;
  s.sudNow = v;
  s.sudHistory = [{ t: Date.now(), v }];
  return 'next';
}

async function bodyStep(s) {
  const r = await ask({ text: ['Waar voel je het in je lichaam?'], input: { type: 'chips', options: LISTS.body, value: s.body }, actions: [A.back(), A.next()] });
  if (r.action !== 'back') s.body = r.value || [];
  return r.action;
}

async function emotionStep(s, ff) {
  const r = await ask({
    text: [s.nc ? (ff ? 'Welke gevoelens komen op als je aan dat beeld denkt, en aan de woorden {nc}?' : 'Welke gevoelens komen op als je aan het beeld denkt, en aan de woorden {nc}?') : 'Welke gevoelens komen op als je aan dat beeld denkt?'],
    vars: { nc: s.nc }, input: { type: 'chips', options: LISTS.emotions, other: true, value: s.emotions }, actions: [A.back(), A.next()]
  });
  if (r.action !== 'back') s.emotions = r.value || [];
  return r.action;
}

async function assessMemory(s) {
  const steps = [
    async () => {
      const r = await ask({
        text: ['Waar gaat het over? Beschrijf het in een paar woorden.', 'Je hoeft niet alles te vertellen. Het blijft op dit apparaat.'],
        input: { type: 'text', placeholder: 'bijv. gesprek met een boze patiënt', value: s.label, required: true,
          examples: [{ group: 'Op het werk', items: EXAMPLES.werk }, { group: 'Thuis en daarbuiten', items: EXAMPLES.thuis }], exampleValue: s.example },
        actions: [A.back(), A.next()]
      });
      if (r.action === 'back') return 'back';
      s.label = r.value;
      s.example = r.example || null;
      return r.action;
    },
    async () => {
      const r = await ask({
        text: ['Is het één afgebakend voorval, van de laatste tijd?'],
        input: { type: 'choices', options: [{ value: 'yes', label: 'Ja' }, { value: 'pattern', label: 'Het speelt al lang, of het gebeurt vaak' }] }, actions: [A.back()]
      });
      if (r.action === 'back') return 'back';
      if (r.value === 'pattern') {
        const p = await ask({
          text: ['Kies dan één concreet moment: het moment dat nu het naarst voelt.', 'Lukt dat niet, of gaat het om iets wat je al heel lang achtervolgt? Dan is het meer dan een klein voorval. Een therapeut kan je daarbij helpen.'],
          input: { type: 'choices', options: [{ value: 'one', label: 'Ik kies één moment' }, { value: 'stop', label: 'Dan stop ik nu' }] }
        });
        if (p.value === 'stop') return 'stop';
      }
      return 'next';
    },
    async () => {
      const r = await ask({
        text: ['Als je eraan terugdenkt: welk moment is nu het naarst?', 'Het beeld waarbij je het meeste voelt, alsof het een foto is.'],
        input: { type: 'text', placeholder: exOf(s) && exOf(s).image ? 'bijv. ' + exOf(s).image : 'bijv. het moment dat er tegen me werd geschreeuwd', value: s.image }, actions: [A.back(), A.next()]
      });
      if (r.action !== 'back') s.image = r.value;
      return r.action;
    },
    async () => {
      const r = await ask({
        text: ['Kijk naar dat beeld. Welke negatieve gedachte over jezelf hoort erbij?', 'Het gaat om wat je nú over jezelf gelooft als je eraan denkt. Niet om wat je van de ander vindt.'],
        input: { type: 'cognition', mode: 'nc', value: s.nc, required: true, suggest: exOf(s) ? exOf(s).nc : '', suggestLabel: 'Past vaak bij dit voorval' }, actions: [A.back(), A.next()]
      });
      if (r.action !== 'back') s.nc = r.value;
      return r.action;
    },
    async () => {
      const r = await ask({
        text: ['Wat zou je liever over jezelf willen geloven, als je aan dat moment denkt?'],
        input: { type: 'cognition', mode: 'pc', suggest: pairPC(s.nc), value: s.pc, required: true }, actions: [A.back(), A.next()]
      });
      if (r.action !== 'back') s.pc = r.value;
      return r.action;
    },
    async () => {
      const r = await ask({
        text: ['Denk aan het beeld, en zeg in gedachten: {pc}.', 'Hoe waar voelt dat nu? Op je gevoel, niet met je verstand.'],
        vars: { pc: s.pc }, input: { type: 'scale', kind: 'voc', min: 1, max: 7, value: s.vocStart ?? 3 }, actions: [A.back(), A.next()]
      });
      if (r.action !== 'back') { s.vocStart = r.value; s.vocNow = r.value; }
      return r.action;
    },
    async () => emotionStep(s, false),
    async () => sudStep(s, 2),
    async () => bodyStep(s)
  ];
  return runSteps(steps);
}

/* 1.8.0: twee vragen voordat een flashforward begint.
   Eerst of er iets achter zit: volgens Logie en De Jongh (2014, p. 27) komt de flashforward pas als de herinneringen
   erachter verwerkt zijn, of als er geen te vinden is. */
async function flashPast(s) {
  const r = await ask({
    text: ['Is er iets gebeurd waardoor je hier zo tegen opziet?', 'Bijvoorbeeld dat het een eerdere keer misging.'],
    input: { type: 'choices', options: [
      { value: 'no', label: 'Nee, of ik weet niets' },
      { value: 'yes', label: 'Ja, en dat voelt nog naar' },
      { value: 'done', label: 'Ja, maar dat raakt me niet meer' }
    ] },
    actions: [A.back()]
  });
  if (r.action === 'back') return 'back';
  if (r.value !== 'yes') return 'next';
  const c = await ask({
    text: ['Dan is het beter om eerst die herinnering te verwerken. Vaak zie je er daarna al minder tegen op.', 'Gaat het om één klein voorval, van de laatste tijd?'],
    input: { type: 'choices', options: [
      { value: 'memory', label: 'Ja, ik begin met die herinnering', hint: 'aanbevolen' },
      { value: 'big', label: 'Nee, het is iets groots of ouds' },
      { value: 'go', label: 'Toch verder met wat er komt' }
    ] },
    actions: [A.back()]
  });
  if (c.action === 'back') return flashPast(s);
  if (c.value === 'memory') return 'memory';
  if (c.value === 'go') return 'next';
  const b = await ask({
    title: 'Hier hoort begeleiding bij',
    text: ['Wat je beschrijft, is meer dan een klein voorval. Zelf verwerken past daar niet bij, en het beeld van wat er komt hangt eraan vast.', 'Je huisarts of praktijkondersteuner ggz kan je verwijzen. Een EMDR-therapeut vind je ook in het register op emdr.nl.', 'De rustige oefeningen kun je wel gewoon doen.'],
    actions: [{ label: 'Naar het begin', value: 'stop', kind: 'ghost' }, { label: 'Tot rust komen', value: 'calm', kind: 'primary' }]
  });
  return b.action;
}
/* Daarna of de angst terecht waarschuwt. Dat vraagt het protocol niet zo; een therapeut merkt het in het gesprek. */
async function flashDanger() {
  const r = await ask({
    text: ['Is er een echte kans dat je gevaar loopt?', 'Bijvoorbeeld door bedreiging, geweld of stalking.'],
    input: { type: 'choices', options: [{ value: 'no', label: 'Nee, het is vooral spannend' }, { value: 'yes', label: 'Ja, dat zou kunnen' }] },
    actions: [A.back()]
  });
  if (r.action === 'back') return 'back';
  if (r.value === 'no') return 'next';
  const b = await ask({
    title: 'Je veiligheid gaat voor',
    text: ['Dan waarschuwt je spanning je ergens voor. Die moeten we nu niet kleiner maken.', 'Regel eerst dat je veilig bent, en doe dat niet alleen. Bespreek het met iemand die je vertrouwt. Gaat het over je werk, dan ook met je leidinggevende of de vertrouwenspersoon.'],
    box: { tone: 'crisis', html: SAFETY_HTML },
    actions: [{ label: 'Tot rust komen', value: 'calm', kind: 'ghost' }, A.next('Naar het begin')]
  });
  return b.action === 'calm' ? 'calm' : 'stop';
}
/* De vaste negatieve gedachte. Roept hij weinig op, dan mag er een zin komen die de spanning wel laat stijgen. */
async function flashNC(s) {
  for (;;) {
    const own = s.nc && !isFixedNC(s.nc);
    const r = await ask({
      text: ['Kijk naar dat beeld, en zeg in gedachten: {nc}.', own ? 'Voel je de spanning die erbij hoort?' : 'Die zin past bijna altijd bij een beeld van iets wat nog moet komen: het beeld heeft je in zijn greep. Voel je de spanning die erbij hoort?'],
      vars: { nc: own ? s.nc : FF_NC },
      input: { type: 'choices', options: [
        { value: 'keep', label: 'Ja, met deze zin verder' },
        { value: 'own', label: 'Weinig, ik kies een andere zin', hint: 'een zin die meer spanning oproept' }
      ] },
      actions: [A.back()]
    });
    if (r.action === 'back') return 'back';
    if (r.value === 'keep') { if (!own) s.nc = FF_NC; return 'next'; }
    const c = await ask({
      text: ['Welke zin maakt het beeld het spannendst?'],
      input: { type: 'cognition', mode: 'nc', value: own ? s.nc : '', required: true, suggest: own ? FF_NC : '', suggestLabel: 'De vaste zin' }, actions: [A.back(), A.next()]
    });
    if (c.action === 'back') continue;
    s.nc = c.value;
    return 'next';
  }
}

async function assessFlash(s) {
  const steps = [
    async () => {
      const r = await ask({
        text: ['Waar zie je tegen op? Beschrijf het in een paar woorden.'],
        input: { type: 'text', placeholder: 'bijv. het gesprek met mijn leidinggevende maandag', value: s.label, required: true,
          examples: [{ group: 'Bijvoorbeeld', items: EXAMPLES.flash }], exampleValue: s.example },
        actions: [A.back(), A.next()]
      });
      if (r.action === 'back') return 'back';
      s.label = r.value;
      s.example = r.example || null;
      return r.action;
    },
    async () => flashPast(s),
    async () => flashDanger(),
    async () => {
      const r = await ask({
        text: ['Stel je voor dat het misgaat. Wat is het ergste dat er zou kunnen gebeuren?'],
        input: { type: 'text', placeholder: exOf(s) && exOf(s).worst ? 'bijv. ' + exOf(s).worst : 'bijv. dat ik dichtklap en niets meer kan zeggen', value: s.ffChain[0] || '', required: true }, actions: [A.back(), A.next()]
      });
      if (r.action === 'back') return 'back';
      s.ffChain = [r.value];
      return 'next';
    },
    async () => {
      s.ffChain = s.ffChain.slice(0, 1);
      for (let d = 0; d < 2; d++) {
        const r = await ask({
          text: [d === 0 ? 'En als dat gebeurt: wat zou daar dan het ergste aan zijn?' : 'En wat zou daar dan weer het ergste aan zijn?'],
          input: { type: 'text', placeholder: d === 0 ? 'bijv. dat iedereen ziet dat ik het niet kan' : 'bijv. dat ik mijn baan kwijtraak' },
          actions: [{ label: 'Dit is het ergste', value: 'done', kind: 'ghost' }, A.next()]
        });
        if (r.action === 'done' || !r.value) break;
        s.ffChain.push(r.value);
      }
      return 'next';
    },
    async () => {
      const worst = s.ffChain[s.ffChain.length - 1] || '';
      const r = await ask({
        text: ['Het ergste is dus: {worst}.', 'Maak daar één beeld van: het allerergste moment, alsof het een foto is. Wat zie je?'],
        vars: { worst }, input: { type: 'text', placeholder: 'bijv. ik sta te stotteren en iedereen kijkt', value: s.image }, actions: [A.back(), A.next()]
      });
      if (r.action !== 'back') s.image = r.value || worst;
      return r.action;
    },
    async () => flashNC(s),
    async () => emotionStep(s, true),
    async () => sudStep(s, 5),
    async () => bodyStep(s)
  ];
  return runSteps(steps);
}

/* 1.8.0: een vervolgsessie begint bij het beeld zoals het nu is, zonder de negatieve gedachte (standaardprotocol voor
   volwassenen, 2023, p. 12), en vraagt opnieuw waar je het voelt. Hoe waar de helpende gedachte is, komt bij het versterken. */
async function reassess(s, prev) {
  Object.assign(s, {
    type: prev.type || 'herinnering', label: prev.label, image: prev.image || '', nc: prev.nc || '', pc: prev.pc || '',
    emotions: prev.emotions || [], body: [], continuedFrom: prev.id, root: prev.root || prev.id, ffChain: prev.ff || []
  });
  const r = await ask({
    text: ['We gaan verder met {label}.', s.image ? 'Vorige keer was dit je beeld: {image}.' : '', 'Haal het weer voor je, zoals het er nu uitziet. Klopt het beeld nog?'].filter(Boolean),
    vars: { label: s.label, image: s.image },
    input: { type: 'choices', options: [
      { value: 'yes', label: 'Ja, dat klopt' },
      { value: 'other', label: 'Het ziet er nu anders uit' },
      { value: 'redo', label: 'Ik wil het opnieuw invullen' }
    ] }
  });
  if (r.value === 'redo') {
    s.continuedFrom = null;
    const again = isFF(s) ? await assessFlash(s) : await assessMemory(s);
    if (again === 'back') return reassess(s, prev);
    /* Bij het opnieuw invullen bleek er een herinnering achter te zitten: die is een eigen voorval. */
    if (again === 'memory') { const before = s.label; Object.assign(s, EMPTY_TARGET(), { type: 'herinnering', prefilled: true, ffBefore: before, root: s.id }); return assess(s); }
    return again;
  }
  if (r.value === 'other') {
    const o = await ask({
      text: ['Wat zie je nu voor je? Neem wat nu het naarst is, alsof het een foto is.'],
      input: { type: 'text', placeholder: 'bijv. hoe hij de kamer uitliep' }, actions: [{ label: 'Alleen voor mezelf', value: 'skip', kind: 'ghost' }, A.next()]
    });
    s.image = o.action === 'skip' ? '' : o.value || '';
  }
  s.sudStart = prev.sudNowReeval;
  s.sudNow = s.sudStart;
  s.sudHistory = [{ t: Date.now(), v: s.sudStart }];
  if (s.sudStart >= 9) {
    const c = await ask({
      text: ['Het is nu heel heftig. Kom eerst tot rust. Blijft het zo heftig, kijk er dan samen met een therapeut naar.'],
      actions: [{ label: 'Stoppen', value: 'stop', kind: 'ghost' }, { label: 'Tot rust komen', value: 'calm', kind: 'primary' }]
    });
    return c.action;
  }
  const w = await ask({ text: ['Waar in je lichaam voel je het nu?'], input: { type: 'chips', options: LISTS.body, value: [] }, actions: [A.next()] });
  s.body = w.value || [];
  return 'ok';
}

async function timeCheck(s) {
  const min = Math.round((Date.now() - s.startedAt) / 60000);
  /* 'Nog één set' is ook echt nog één set. */
  if (s.warned65) {
    await ask({ text: ['Dat was de laatste set voor vandaag. We sluiten nu rustig af.'], actions: [A.next('Afsluiten')] });
    return 'close';
  }
  if (min >= 65) {
    s.warned65 = true;
    const r = await ask({ text: T.time65, actions: [{ label: 'Nog één set', value: 'go', kind: 'ghost' }, { label: 'Afsluiten', value: 'close', kind: 'primary' }] });
    return r.action === 'close' ? 'close' : 'ok';
  }
  if (min >= 45 && !s.warned45) {
    s.warned45 = true;
    const r = await ask({
      text: T.time45.map((x) => x.replace('{min}', String(min))),
      actions: [{ label: 'Nog even doorgaan', value: 'go', kind: 'ghost' }, { label: 'Afsluiten voor nu', value: 'close', kind: 'primary' }]
    });
    return r.action === 'close' ? 'close' : 'ok';
  }
  return 'ok';
}

async function desensitize(s, resumed) {
  phase(3);
  const body = (s.body || []).filter((b) => b !== 'Weet ik niet').join(', ').toLowerCase();
  const vars = { image: s.image, nc: s.nc, body, label: s.label, moment: s.moment ? s.moment.image : '' };
  const intro = [s.moment ? 'We doen met dat moment hetzelfde als net.' : resumed ? 'Er kwam nog iets op. Laten we daar weer mee verder gaan.' : 'We gaan nu verwerken.'];
  if (s.moment) intro.push(s.moment.image ? 'Breng dat moment voor je: {moment}.' : 'Breng dat moment voor je.');
  else if (isFF(s)) intro.push(s.image ? 'Breng het ergste beeld voor je: {image}.' : 'Breng het ergste beeld voor je.');
  else intro.push(s.image ? 'Breng het beeld voor je: {image}.' : 'Breng het voorval voor je: {label}.');
  /* De negatieve gedachte hoort bij de allereerste set, niet bij het hervatten van een vorige sessie. */
  if (s.nc && !s.moment && !s.continuedFrom) intro.push('Zeg in gedachten: {nc}.');
  if (s.moment) intro.push('Voel waar het zit in je lichaam.');
  else if (body) intro.push('En voel waar het zit: {body}.');
  if (emdr2On() && !resumed) intro.push('Elke set duurt 30 seconden. Vlak ervoor haal je het naarste moment zo scherp mogelijk voor je, zodat de spanning even oploopt. Zo is er met minder sets hetzelfde effect.');
  if (taskOn(s, procProfile(s)) && !resumed) intro.push('Af en toe klinkt er een toon hoger dan de rest. Tik dan op het scherm of op de spatiebalk. Mis je er een, geen probleem: het gaat om de drukte in je hoofd, niet om een score.');
  intro.push('Druk op Start als je het voelt. Laat dan komen wat komt.');
  await ask({ text: intro, vars, actions: [A.start()] });
  if (emdr2On()) s.emdr2 = true;
  let instruction = followText(procProfile(s));
  let calmStreak = 0, sameStreak = 0, strongStreak = 0, sinceCheck = 0;
  const handle = (c) => {
    sinceCheck = 0;
    if (c.done) return 'done';
    if (c.close) return c.close;
    instruction = c.instruction || pick(T.cont);
    return null;
  };
  for (let guard = 0; guard < 80; guard++) {
    if ((await timeCheck(s)) === 'close') return 'close';
    /* Na wegdrijven: twee korte, lichtere sets, daarna weer gewoon. */
    if (s.light > 0) { s.light--; await runSet(s, instruction, lightSet(s)); }
    else await runSet(s, instruction, { arousal: true });
    sinceCheck++;
    const r = await ask({ text: [pick(T.afterSet)], input: { type: 'choices', options: T.afterOptions, note: true } });
    if (r.note) s.notes.push({ t: Date.now(), set: s.sets, text: r.note });
    const v = r.value;
    if (v !== 'calmer') calmStreak = 0;
    if (v !== 'same') sameStreak = 0;
    if (v !== 'stronger') strongStreak = 0;
    let out = null;
    if (v === 'change') instruction = pick(T.cont);
    else if (v === 'calmer') {
      calmStreak++;
      if (calmStreak >= 2) { calmStreak = 0; out = handle(await checkTarget(s)); }
      else instruction = pick(T.calmer);
    } else if (v === 'same') {
      sameStreak++;
      if (sameStreak >= 2) {
        sameStreak = 0;
        const x = await stuck(s);
        if (x.checked) out = handle(x);
        else instruction = x.instruction;
      } else instruction = pick(T.same);
    } else if (v === 'stronger') {
      strongStreak++;
      const x = await stronger(s, strongStreak);
      if (x.close) return x.close;
      if (x.checked) out = handle(x);
      else instruction = x.instruction;
    } else if (v === 'away') {
      const x = await drifted(s);
      if (x.close) return x.close;
      instruction = x.instruction;
    } else if (v === 'big') {
      const b = await ask({ text: T.big, input: { type: 'choices', options: T.bigOptions } });
      if (b.value === 'close') { s.referral = true; return 'close-referral'; }
      out = handle(await checkTarget(s));
    } else if (v === 'pause') {
      const x = await pauseMenu(s);
      if (x.close) return x.close;
      instruction = x.instruction;
    }
    if (out) return out;
    if (sinceCheck >= 7) { out = handle(await checkTarget(s)); if (out) return out; }
  }
  return 'close';
}

/* 1.7.0: wegdrijven, wazig of verdoofd. EMDR vraagt duale aandacht: met één been in het hier en nu. Eerst aarden,
   daarna korter en lichter verder; de tweede keer raadt de begeleider aan om af te sluiten, de derde keer sluiten we af. */
async function drifted(s) {
  s.away = (s.away || 0) + 1;
  s.heavier = false; s.task = false;
  saveDraft(s);
  if (s.away >= 3) {
    await ask({ text: T.awayAgain.slice(0, 1).concat(['We sluiten daarom nu zorgvuldig af.']), actions: [A.next('Afsluiten')] });
    return { close: 'close' };
  }
  await ask({ title: 'Even terug naar hier', text: T.away, input: { type: 'timer', seconds: 20 }, actions: [A.next('Gedaan')] });
  let back = await ask({ text: T.awayAsk, input: { type: 'choices', options: [{ value: 'yes', label: 'Ja, ik ben er weer' }, { value: 'no', label: 'Nog niet helemaal' }, { value: 'close', label: 'Ik wil afsluiten' }] } });
  if (back.value === 'no') {
    await ask({ text: T.away2, input: { type: 'timer', seconds: 20 }, actions: [A.next('Gedaan')] });
    back = await ask({ text: T.awayAsk, input: { type: 'choices', options: [{ value: 'yes', label: 'Ja, ik ben er weer' }, { value: 'close', label: 'Nog niet, of ik weet het niet', hint: 'dan sluiten we rustig af' }] } });
  }
  if (back.value === 'close') return { close: 'close' };
  if (s.away >= 2) {
    const c = await ask({ text: T.awayAgain, input: { type: 'choices', options: [{ value: 'close', label: 'Zorgvuldig afsluiten', hint: 'aanbevolen' }, { value: 'go', label: 'Ik ben er echt weer bij, verder' }] } });
    if (c.value === 'close') return { close: 'close' };
  }
  s.light = 2;
  await ask({ text: T.awayGo, actions: [A.start('Verder')] });
  return { instruction: s.audioOnly || Settings.p('process').mode === 'none' ? T.awayInstrSound : T.awayInstr };
}

/* 1.7.0: na een 0 het hele voorval nalopen. Het standaardprotocol doet dat ook: met gesloten ogen de hele herinnering
   langs, en elk beeld dat nog naar voelt wordt ook tot een 0 verwerkt. Niet bij een flashforward (daar is er één beeld). */
const MAX_MOMENTS = 3;
async function wholeFilm(s) {
  if (s.type === 'flashforward' || s.filmDone) { s.moment = null; return 'done'; }
  s.moments = s.moments || [];
  for (;;) {
    const again = s.moments.length > 0;
    const r = await ask({
      text: again
        ? ['Loop het hele voorval nog eens langs, van begin tot eind.', 'Is er nog een moment dat naar voelt?']
        : ['Doe je ogen dicht als dat prettig is, en loop het hele voorval langs, als een filmpje van begin tot eind.', 'Is er nog een ander moment dat naar voelt?'],
      input: { type: 'choices', options: [{ value: 'no', label: 'Nee, het voelt overal rustig' }, { value: 'yes', label: 'Ja, er is nog een moment' }] }
    });
    if (r.value === 'no') break;
    if (s.moments.length >= MAX_MOMENTS) {
      await ask({ text: ['Je hebt vandaag al veel gedaan. Dit moment mag een volgende keer.', 'We ronden dit nu rustig af.'], actions: [A.next()] });
      return 'close';
    }
    const m = await ask({
      text: ['Zet het filmpje stil op dat moment, alsof het een foto is. Wat zie je?'],
      input: { type: 'text', placeholder: 'bijv. de stilte erna' }, actions: [{ label: 'Alleen voor mezelf', value: 'skip', kind: 'ghost' }, A.next()]
    });
    const image = m.action === 'skip' ? '' : m.value || '';
    const q = await ask({
      text: ['Hoe storend voelt dat moment nu, van 0 tot 10?'],
      input: { type: 'scale', kind: 'sud', min: 0, max: 10, value: 4 }, actions: [A.next()]
    });
    if (q.value === 0) continue;
    if (q.value >= 9) {
      await ask({ text: ['Dat is veel voor een klein voorval. Dan is het verstandig om nu rustig af te sluiten.', 'Blijft dit moment zo heftig, kijk er dan samen met een therapeut naar.'], actions: [A.next('Afsluiten')] });
      s.sudNow = q.value; s.sudHistory.push({ t: Date.now(), v: q.value });
      return 'close';
    }
    const mo = { image, start: q.value, end: null };
    s.moments.push(mo);
    s.moment = mo;
    s.sudNow = q.value;
    s.sudHistory.push({ t: Date.now(), v: q.value });
    saveDraft(s);
    const d = await desensitize(s, true);
    mo.end = s.sudNow;
    s.moment = null;
    if (d !== 'done') return d;
  }
  s.filmDone = true;
  return 'done';
}

/* Terug naar het doelwit en meten (SUD). */
async function checkTarget(s) {
  const mo = s.moment;
  const r = await ask({
    text: [mo ? (mo.image ? 'Ga nu terug naar dat moment: {moment}. Hoe zie je het nu voor je?' : 'Ga nu terug naar dat moment. Hoe zie je het nu voor je?') : pick(T.returnTarget), T.sudAsk], vars: { label: s.label, moment: mo ? mo.image : '' },
    input: { type: 'scale', kind: 'sud', min: 0, max: 10, value: s.sudNow ?? s.sudStart ?? 5 }, actions: [A.next()]
  });
  const prev = s.sudNow ?? s.sudStart;
  const v = r.value;
  s.sudNow = v;
  s.sudHistory.push({ t: Date.now(), v });
  saveDraft(s);
  Session.light(clamp((s.sudStart - v) / Math.max(s.sudStart, 1), 0, 1) * 0.75, 0);
  const trend = prev == null ? '' : v < prev ? 'Het is gezakt van ' + prev + ' naar ' + v + '.' : v === prev ? 'Het is nog een ' + v + '.' : 'Het is gestegen naar een ' + v + '. Dat gebeurt soms, en het betekent niet dat het misgaat.';
  if (v === 0) {
    await ask({ text: [trend, mo ? 'Dit moment voelt nu ook neutraal. Mooi werk.' : s.type === 'flashforward' ? 'Het ergste beeld voelt neutraal. Mooi werk.' : 'Dit beeld voelt neutraal. Mooi werk.'].filter(Boolean), actions: [A.next()] });
    return { done: true };
  }
  if (v === 1) {
    const q = await ask({
      text: [trend, 'Wat maakt het een 1 en geen 0?'].filter(Boolean),
      input: { type: 'choices', options: [
        /* Een beetje spanning vooraf kan nuttig zijn (Logie & De Jongh, 2014, p. 31). */
        isFF(s) && !mo ? { value: 'eco', label: 'Een beetje spanning mag, dat houdt me scherp' } : { value: 'eco', label: 'Het was gewoon niet fijn, en dat mag zo blijven' },
        { value: 'more', label: 'Er zit nog iets' }
      ] }
    });
    if (q.value === 'eco') { s.ecological = true; return { done: true }; }
  }
  if (v >= 9) {
    const q = await ask({
      text: [trend, 'Het is nu heel heftig. Wat heb je nodig?'].filter(Boolean),
      input: { type: 'choices', options: withResource([{ value: 'breathe', label: 'Even ademen' }, { value: 'calm', label: 'Naar mijn rustige plek' }, { value: 'go', label: 'Toch doorgaan' }, { value: 'close', label: 'Afsluiten voor nu', hint: 'aanbevolen' }]) }
    });
    if (q.value === 'close') return { close: 'close' };
    if (q.value === 'breathe') await miniBreathing();
    if (q.value === 'calm') await miniCalmPlace();
    if (q.value === 'kracht') await miniResource();
  }
  const w = await ask({
    text: [v >= 9 || v === 1 ? '' : trend, 'Wat is er nu nog het naarst aan? Je mag het opschrijven, of alleen voor jezelf benoemen.'].filter(Boolean),
    input: { type: 'text', placeholder: 'bijv. de toon waarop het gezegd werd' },
    actions: [{ label: 'Alleen voor mezelf', value: 'skip', kind: 'ghost' }, A.start()]
  });
  const focus = w.action === 'skip' ? '' : w.value;
  if (focus) s.notes.push({ t: Date.now(), set: s.sets, text: focus });
  return { instruction: focus ? 'Richt je op: ' + focus + '.' : 'Richt je op wat nu het naarst is.' };
}

async function stuck(s) {
  const opts = taskOn(s, procProfile(s)) ? T.stuckOptions : T.stuckOptions.slice(0, 1).concat([T.taskOption], T.stuckOptions.slice(1));
  const r = await ask({ text: T.stuck, input: { type: 'choices', options: opts } });
  if (r.value === 'task') { s.task = true; await ask({ text: T.taskIntro, actions: [A.start()] }); return { instruction: T.taskInstr }; }
  if (r.value === 'heavier') { s.heavier = true; await ask({ text: T.heavier, actions: [A.start()] }); return { instruction: T.heavierInstr }; }
  if (r.value === 'body') { await ask({ text: T.bodyFocus, actions: [A.start()] }); return { instruction: T.bodyInstr }; }
  if (r.value === 'question') {
    /* 1.8.0: heb je een steunfiguur bewaard, dan stelt die de eerste vraag. */
    const v = s.askedVoice ? null : Resources.voice();
    s.askedVoice = true;
    const q = v ? 'Wat zou ‘' + Resources.name(v) + '’ hierover tegen je zeggen?' : pick(isFF(s) ? QUESTIONS.flash : QUESTIONS.memory);
    await ask({ text: [T.questionIntro], quote: q, textAfter: [T.questionOutro], actions: [A.start()] });
    return { instruction: T.questionInstr };
  }
  const c = await checkTarget(s);
  return Object.assign({ checked: true }, c);
}

async function stronger(s, n) {
  const r = await ask({ text: [n >= 2 ? T.strong2 : pick(T.strong)], input: { type: 'choices', options: withResource(T.strongOptions) } });
  if (r.value === 'close') return { close: 'close' };
  if (r.value === 'breathe') {
    await miniBreathing();
    const go = await ask({ text: ['Klaar om verder te gaan?'], actions: [{ label: 'Afsluiten voor nu', value: 'close', kind: 'ghost' }, A.start('Verder')] });
    if (go.action === 'close') return { close: 'close' };
    return { instruction: pick(T.cont) };
  }
  if (r.value === 'calm' || r.value === 'kracht') {
    if (r.value === 'calm') await miniCalmPlace(); else await miniResource();
    const c = await checkTarget(s);
    return Object.assign({ checked: true }, c);
  }
  return { instruction: T.strongGo };
}

async function pauseMenu(s) {
  const r = await ask({ text: T.pause, input: { type: 'choices', options: withResource(T.pauseOptions) } });
  if (r.value === 'close') return { close: 'close' };
  if (r.value === 'breathe') await miniBreathing();
  if (r.value === 'calm') await miniCalmPlace();
  if (r.value === 'kracht') await miniResource();
  const go = await ask({ text: ['Ga terug naar waar je was, en laat komen wat komt.'], actions: [{ label: 'Afsluiten voor nu', value: 'close', kind: 'ghost' }, A.start('Verder')] });
  if (go.action === 'close') return { close: 'close' };
  return { instruction: pick(T.cont) };
}

async function askVoc(s) {
  const r = await ask({
    text: ['Denk aan ' + (isFF(s) ? 'het ergste beeld' : 'het voorval') + ', en zeg in gedachten: {pc}.', 'Hoe waar voelt dat nu? 1 is helemaal niet waar, 7 is helemaal waar.'],
    vars: { pc: s.pc }, input: { type: 'scale', kind: 'voc', min: 1, max: 7, value: s.vocNow ?? 4 }, actions: [A.next()]
  });
  s.vocNow = r.value;
  return r.value;
}

async function choosePC(s) {
  const c = await ask({ text: ['Welke woorden passen nu beter?'], input: { type: 'cognition', mode: 'pc', suggest: suggestPC(s), suggestLabel: isFF(s) ? 'Past bijna altijd bij iets wat nog moet komen' : undefined, value: s.pc, required: true }, actions: [A.next()] });
  return c.value;
}

/* Installatie: de helpende gedachte koppelen aan het voorval. */
async function install(s) {
  phase(4);
  Session.light(0.8, 0);
  const fixed = isFF(s) && isFixedPC(s.pc);
  const r = await ask({
    text: [(isFF(s) ? 'Het ergste beeld heeft zijn lading verloren.' : 'De spanning is gezakt.') + ' Nu versterken we de helpende gedachte. De sets zijn nu kort: een paar seconden, op hetzelfde tempo als net.',
      fixed ? 'De woorden zijn: {pc}. Ook als het moeilijk wordt. Passen ze, of zeg je het liever anders?'
        : s.vocStart != null || s.continuedFrom || isFF(s) ? 'Eerder koos je: {pc}. Past die nog, of is er nu een betere zin?' : 'Je koos: {pc}. Past die?'],
    vars: { pc: s.pc },
    input: { type: 'choices', options: [{ value: 'keep', label: fixed ? 'Ja, die passen' : 'Die past' }, { value: 'change', label: fixed ? 'Ik kies een eigen zin' : 'Ik kies andere woorden' }] }
  });
  if (r.value === 'change') s.pc = await choosePC(s);
  let voc = await askVoc(s);
  if (s.vocStart == null) s.vocStart = voc;
  let prev = voc, stall = 0, block = false;
  for (let n = 0; n < 8; n++) {
    /* Zit er iets dwars, dan is dat iets naars: dat verwerk je met een gewone, snelle set. Daarna weer langzaam. */
    if (block) await runSet(s, 'Richt je op wat er dwars zit. Laat komen wat komt.');
    else await runSet(s, n === 0 ? tplPlain('Houd ' + (isFF(s) ? 'het beeld' : 'het voorval') + ' en de woorden ‘{pc}’ samen vast.', { pc: s.pc }) : pick(isFF(s) ? T.installFlash : T.installCont), pcSet(s));
    block = false;
    const a = await ask({
      text: ['Hoe waar voelen de woorden {pc} nu?'], vars: { pc: s.pc },
      input: { type: 'scale', kind: 'voc', min: 1, max: 7, value: voc },
      actions: [{ label: 'Er komt iets naars op', value: 'neg', kind: 'ghost' }, A.next()]
    });
    if (a.action === 'neg') return 'back';
    voc = a.value;
    s.vocNow = voc;
    saveDraft(s);
    if (voc >= 7) {
      if (prev >= 7) break;
      await ask({ text: ['Een 7. Nog één set, om het goed te laten landen.'], actions: [A.start()] });
      await runSet(s, 'Laat het landen.', pcSet(s));
      break;
    }
    stall = voc <= prev ? stall + 1 : 0;
    prev = voc;
    if (stall >= 2) {
      if (voc >= 6) {
        const e = await ask({ text: ['Wat maakt het een 6 en geen 7?'], input: { type: 'choices', options: [{ value: 'ok', label: 'Zo voelt het realistisch' }, { value: 'block', label: 'Er zit nog iets dwars' }] } });
        if (e.value === 'ok') break;
        const b = await ask({
          text: ['Wat zit er dwars? Richt je daarop, samen met de woorden {pc}.'], vars: { pc: s.pc },
          input: { type: 'text', placeholder: 'bijv. een stemmetje dat zegt: ja maar' }, actions: [A.start()]
        });
        if (b.value) s.notes.push({ t: Date.now(), set: s.sets, text: b.value });
        block = true;
        stall = 0;
      } else {
        const e = await ask({
          text: ['Het groeit nog niet echt. Dat kan.', 'Wat wil je doen?'],
          input: { type: 'choices', options: [{ value: 'words', label: 'Andere woorden proberen' }, { value: 'back', label: 'Terug naar verwerken' }, { value: 'ok', label: 'Zo is het goed voor nu' }] }
        });
        if (e.value === 'back') return 'back';
        if (e.value === 'ok') break;
        s.pc = await choosePC(s);
        voc = await askVoc(s);
        prev = voc;
        stall = 0;
      }
    }
  }
  s.vocEnd = s.vocNow;
  return 'done';
}

async function bodyScan(s) {
  phase(5);
  Session.light(0.86, 0);
  for (let round = 0; round < 5; round++) {
    const r = await ask({
      text: round === 0
        ? ['Sluit je ogen, als dat prettig is.', s.pc ? 'Denk aan het voorval, en aan de woorden {pc}. Ga met je aandacht door je hele lichaam, van je kruin tot je tenen.' : 'Denk aan het voorval. Ga met je aandacht door je hele lichaam, van je kruin tot je tenen.', 'Voel je ergens nog spanning, druk of iets onprettigs?']
        : ['Ga nog eens met je aandacht door je lichaam.', 'Voel je nog ergens spanning?'],
      vars: { pc: s.pc },
      input: { type: 'choices', options: [{ value: 'calm', label: 'Nee, het voelt rustig' }, { value: 'tension', label: 'Ja, nog ergens' }, { value: 'pleasant', label: 'Ik voel juist iets prettigs' }] }
    });
    if (r.value === 'calm') return;
    if (r.value === 'pleasant') {
      await ask({ text: ['Fijn. Laten we dat versterken. Voel het, en druk op Start.'], actions: [A.start()] });
      await runSet(s, 'Voel het prettige gevoel, en laat het groeien.', { profile: resourceProfile(calmProfile(s)), tag: 'kort, langzaam', countdown: 0 });
      return;
    }
    if (round >= 3) {
      await ask({ text: ['Het mag er even zijn. Vaak zakt zo’n restje spanning vanzelf, in de komende uren.'], actions: [A.next()] });
      return;
    }
    const w = await ask({ text: ['Waar voel je het?'], input: { type: 'chips', options: LISTS.body }, actions: [A.start()] });
    const where = (w.value || []).filter((x) => x !== 'Weet ik niet').join(', ').toLowerCase();
    await runSet(s, where ? 'Richt je aandacht op: ' + where + '. Laat het gevoel er zijn.' : 'Richt je aandacht op dat gevoel. Laat het er zijn.');
  }
}

/* Toekomstfilm (de derde stap van het standaardprotocol). 1.8.0: eerst zonder licht of tonen, met je ogen dicht. Een set
   komt er alleen als er spanning opkomt, precies op dat moment (protocol 2025, mental video check, p. 6). Zo merk je beter
   waar de spanning zit, en wordt een fijn beeld niet onbedoeld vager. Tot slot één stilstaand beeld met 'Ik kan dit aan' en
   één korte set. Het protocol gebruikt daar sets van ongeveer een halve minuut (p. 7); wij houden positieve sets kort. */
const FILM_ROUNDS = 4;
const STILL_WORDS = 'Ik kan dit aan';
async function futureTemplate(s) {
  phase(6);
  const r = await ask({
    text: ['Wil je nog één stap zetten: oefenen met de toekomst?', 'Je speelt in gedachten een moment af dat nog komt, zoals je zou willen dat het gaat.'],
    input: { type: 'choices', options: [{ value: 'yes', label: 'Ja, graag' }, { value: 'no', label: 'Nee, afronden' }] }
  });
  if (r.value !== 'yes') return;
  const intro = isFF(s)
    ? 'Stel je voor dat {label} goed verloopt, of in elk geval goed genoeg. Je bent er, en je doet wat je wilt doen.'
    : 'Stel je voor dat je binnenkort weer in zo’n situatie komt, of die persoon weer tegenkomt. Je doet wat je zou willen doen.';
  let ok = false;
  for (let i = 0; i < FILM_ROUNDS && !ok; i++) {
    const f = await ask({
      text: i === 0
        ? [intro, 'Doe je ogen dicht en speel het af als een filmpje, van begin tot eind. Sla niets over. Dit keer zonder licht en zonder tonen.', 'Merk je ergens spanning, open dan je ogen.']
        : ['Doe je ogen weer dicht, en speel het filmpje opnieuw af. Begin bij het begin.', 'Merk je ergens spanning, open dan je ogen.'],
      vars: { label: s.label },
      input: { type: 'choices', options: [{ value: 'good', label: 'Het liep rustig tot het eind' }, { value: 'tense', label: 'Er kwam spanning op' }, { value: 'none', label: 'Er kwam geen filmpje' }] }
    });
    if (f.value === 'good') { ok = true; break; }
    if (f.value === 'none') {
      await ask({ text: ['Dat geeft niet. Niet iedereen ziet beelden voor zich. Vertel het jezelf dan in woorden: eerst dit, dan dat, tot het voorbij is.'], actions: [A.next()] });
      continue;
    }
    await ask({ text: ['Zet het filmpje stil op dat moment. Wat is daar het spannendst?', 'Kijk ernaar, en druk op Start. Daarna speel je het filmpje opnieuw af.'], actions: [A.start()] });
    await runSet(s, 'Richt je op het moment met spanning.');
  }
  s.future = ok ? 'goed' : 'deels';
  saveDraft(s);
  /* Een eigen helpende zin gaat ook hier voor. */
  const words = isFF(s) && s.pc && !isFixedPC(s.pc) ? s.pc : STILL_WORDS;
  await ask({
    text: [ok ? 'Mooi.' : 'Er blijft nog wat spanning bij. Dat mag: een beetje hoort bij iets nieuws.', 'Kies nu één beeld uit het filmpje: jij, terwijl je het doet. Zet het stil, en zeg erbij: {words}.', 'Druk op Start voor één korte set.'],
    vars: { words }, actions: [A.start()]
  });
  await runSet(s, tplPlain('‘{w}’', { w: words }), slowSet(s, FUTURE_PASSES));
}

/* 1.7.0: van verbeelding naar het echte leven. Het protocol sluit af met een kleine opdracht in het echt. Bij een
   herinnering één kleine stap (de terugblik na een week vraagt ernaar), bij een flashforward de datum (de dag erna
   vraagt het beginscherm hoe het ging). */
async function realLife(s) {
  phase(6);
  if (s.type === 'flashforward') {
    let past = false;
    for (;;) {
      const r = await ask({
        text: [past ? 'Die dag is al geweest. Kies een dag die nog komt.' : '', 'Wanneer is het zover: {label}?', 'De dag erna vraag ik op het beginscherm hoe het ging. Alleen als je dat wilt.'],
        vars: { label: s.label }, input: { type: 'date', min: dayKey(Date.now()) },
        actions: [{ label: 'Overslaan', value: 'skip', kind: 'ghost' }, A.next()]
      });
      if (r.action === 'skip' || !isDayKey(r.value)) return;
      past = r.value < dayKey(Date.now());
      if (!past) { s.eventAt = r.value; saveDraft(s); return; }
    }
  }
  const r = await ask({
    text: ['Wat je nu in gedachten hebt geoefend, wordt sterker als je het ook een keer in het echt doet.', 'Welke kleine stap wil je de komende week zetten? Hoe kleiner, hoe beter.'],
    input: { type: 'text', placeholder: 'bijv. die collega gewoon gedag zeggen', max: 140 },
    actions: [{ label: 'Overslaan', value: 'skip', kind: 'ghost' }, A.next()]
  });
  if (r.action !== 'skip' && r.value) { s.step = r.value; saveDraft(s); }
}

/* 1.7.0: positief afsluiten, een vaste stap uit het standaardprotocol. Eén vraag, en na een afgeronde sessie een paar
   seconden om het te laten landen (6 langzame bewegingen, net als bij een krachtbron). */
async function positiveClose(s, land) {
  const r = await ask({
    text: ['Wat is het beste of het meest positieve dat je vandaag over jezelf hebt gemerkt?', land ? 'Klein mag ook. Druk op Start, en laat het een paar seconden landen.' : 'Klein mag ook. Bijvoorbeeld dat je op tijd bent gestopt.'],
    input: { type: 'text', placeholder: land ? 'bijv. dat ik rustig kan blijven' : 'bijv. dat ik goed voor mezelf zorg', max: 160 },
    actions: [A.skip(), land ? A.start() : A.next()]
  });
  if (r.action === 'skip') return;
  s.positive = r.value || '';
  saveDraft(s);
  if (land) await runSet(s, s.positive ? tplPlain('‘{p}’', { p: s.positive }) : 'Denk eraan, en voel hoe dat is.', { profile: resourceProfile(calmProfile(s)), tag: 'kort, langzaam', countdown: 0 });
}

async function closeComplete(s) {
  phase(6);
  Session.light(1, 0);
  const r = await ask({
    text: ['Je bent er doorheen. Knap gedaan.', 'Denk nog één keer aan ' + (s.type === 'flashforward' ? 'het ergste beeld' : 'het voorval') + '. Hoe storend is het nu, van 0 tot 10?'],
    input: { type: 'scale', kind: 'sud', min: 0, max: 10, value: s.sudNow ?? 0 }, actions: [A.next()]
  });
  s.sudEnd = r.value;
  s.done = true;
  saveDraft(s);
  Session.state.closing = s.sudEnd < 3;
  const lines = ['Bij de start was het een ' + s.sudStart + ', nu een ' + s.sudEnd + '.'];
  if (s.vocStart != null && s.vocEnd != null) lines.push('De helpende gedachte voelde eerst als een ' + s.vocStart + ' van 7, nu als een ' + s.vocEnd + '.');
  if (s.ffBefore) lines.push('Je begon met iets waar je tegen opzag: ‘' + s.ffBefore + '’. Kijk de komende dagen hoe dat nu voelt. Zie je er nog tegen op, dan kun je dat beeld de volgende keer verwerken.');
  if (s.sudEnd >= 3) lines.push('Er is nog wat over. Dat is prima: een volgende keer kun je verder, ik vraag er dan naar.');
  await positiveClose(s, true);
  /* 1.8.0: de momenten waarop Deining terugkijkt, kunnen ook in je agenda. */
  const cal = await ask({ title: 'Afronden', text: lines.concat(T.aftercare), actions: [{ label: 'Seintje in mijn agenda', value: 'cal', kind: 'ghost' }, A.next()] });
  if (cal.action === 'cal') { await Remind.sheet(Remind.moments(s)); await ask({ text: [T.aftercare[1]], actions: [A.next()] }); }
  const n = await ask({
    text: ['Wil je nog iets voor jezelf opschrijven? Het komt in je logboek, alleen op dit apparaat.'],
    input: { type: 'text', multiline: true, placeholder: 'bijv. wat je nu anders ziet' },
    actions: [A.skip(), A.next('Opslaan en afronden')]
  });
  if (n.action !== 'skip' && n.value) s.notes.push({ t: Date.now(), set: s.sets, text: n.value, final: true });
  finishSession(s, 'afgerond');
  s.outro = 'sunrise';
}

async function closeIncomplete(s, opt = {}) {
  phase(6);
  if (s.sudStart == null) {
    await ask({ text: ['Prima. Je kunt altijd een andere keer terugkomen.'], actions: [A.next('Naar het begin')] });
    dropDraft(s);
    return;
  }
  Session.state.closing = true;
  s.done = false;
  Session.light(0, 0.85);
  await ask({ title: 'Zorgvuldig afsluiten', text: ['Het is helemaal goed om nu te stoppen. We sluiten zorgvuldig af, zodat je de rest kunt laten rusten.'], actions: [A.next()] });
  await ask({ title: 'De bergplaats', text: T.container, input: { type: 'vessel', word: s.label }, actions: [A.next()] });
  const k = await ask({ text: ['Is het opgeborgen?'], input: { type: 'choices', options: [{ value: 'yes', label: 'Het zit erin' }, { value: 'stuck', label: 'Er blijft iets hangen' }] } });
  if (k.value === 'stuck') await ask({ text: ['Dat is ook goed. Geef het voor nu een plekje, bijvoorbeeld op een briefje voor later. Je hoeft er nu niets mee.'], actions: [A.next()] });
  const cp = Store.get('calmPlace', null), calm = calmProfile(s);
  await ask({
    text: cp && cp.place
      ? ['Ga nu naar je rustige plek: {place}.' + (cp.word ? ' Zeg in gedachten {word}.' : ''), forMode(calm, 'Volg het licht, rustig. Voel hoe de rust terugkomt.')]
      : ['Zet je voeten op de grond en voel de stoel onder je. Kijk om je heen en noem drie dingen die je ziet.', forMode(calm, 'Denk dan aan een plek waar je je rustig voelt, en volg het licht.')],
    vars: cp ? { place: cp.place, word: cp.word } : {}, actions: [A.start()]
  });
  await BLS.run({ living: true, profile: calm, cycles: Math.max(8, calm.cycles), instruction: 'Rustig. Voel de rust.', countdown: 0, place: true });
  await positiveClose(s, false);
  const st = await ask({ text: ['Hoeveel spanning voel je nu, van 0 tot 10?'], input: { type: 'scale', kind: 'stress', min: 0, max: 10, value: 3 }, actions: [A.next()] });
  s.tensionEnd = st.value;
  const lines = ['Je hebt goed voor jezelf gezorgd door op tijd te stoppen.'];
  lines.push(opt.referral ? T.referral : 'Een volgende keer kun je verder met dit voorval. Ik vraag je dan hoe het ermee staat.');
  if (s.away >= 2) lines.push(T.awayAdvice);
  if (st.value >= 7) lines.push('Je bent nog behoorlijk gespannen. Doe een rustige oefening, zoals de vier elementen. Zakt het niet, bel dan iemand die je vertrouwt, of je huisarts.');
  /* 1.7.0: verwijst de begeleider je door, dan biedt hij meteen een overzicht aan om mee te nemen. */
  const refer = opt.referral || s.away >= 2;
  const last = await ask({
    title: 'Tot de volgende keer', text: lines.concat(T.aftercare),
    box: opt.referral || st.value >= 9 ? { tone: 'crisis', html: CRISIS_HTML } : null,
    actions: refer ? [{ label: 'Overzicht maken', value: 'overview', kind: 'ghost' }, A.next('Afronden')] : [A.next('Afronden')]
  });
  if (last.action === 'overview') s.offer = 'overview';
  finishSession(s, 'niet afgerond');
  s.outro = 'night';
}
