/* ---------- Hoe goed is het onderzocht? (1.4.0) ----------
   Per oefening een eerlijk label met de bron. Drie niveaus:
   goed onderzocht (meerdere RCT's of meta-analyses), enig onderzoek (enkele RCT's of goede labstudies),
   weinig onderzoek (kleine of ongecontroleerde studies, of alleen theorie). */

const EV_LEVEL = {
  goed: 'Goed onderzocht',
  enig: 'Enig onderzoek',
  weinig: 'Weinig onderzoek'
};

const SRC = {
  balban: ['Balban e.a. (2023), Cell Reports Medicine', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947'],
  fincham: ['Fincham e.a. (2023), meta-analyse ademhalingsoefeningen', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9828383/'],
  manzoni: ['Manzoni e.a. (2008), meta-analyse ontspanningstraining, 27 studies', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2427027/'],
  hornsveld: ['Hornsveld e.a. (2011), oogbewegingen bij fijne herinneringen', 'https://www.emdria.org/?p=55667'],
  schubert: ['Schubert e.a. (2011), oogbewegingen en ontspanning', 'https://www.gwern.net/doc/dual-n-back/2011-schubert.pdf'],
  jarero: ['Jarero & Artigas (2021), de vlinderknuffel', 'https://www.emdria.org/resource/the-emdr-therapy-butterfly-hug-method-for-self-administered-bilateral-stimulation-iberoamerican-journal-of-psychotraumatology-and-dissociation/'],
  elements: ['Shapiro, E. (2007), The Four Elements Exercise', 'https://www.emdria.org/wp-content/uploads/2024/01/4-Elements-Script_Present-Safety-.pdf'],
  vdhout12: ['Van den Hout e.a. (2012), tonen tegenover oogbewegingen', 'https://www.emdria.org/?p=77594'],
  vdhout13: ['Van den Hout e.a. (2013), 64 patiënten', 'https://pubmed.ncbi.nlm.nih.gov/23892070/'],
  vanschie: ['Van Schie e.a. (2016), hoe zwaarder de taak, hoe sterker het effect', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4933794'],
  matthijssen: ['Matthijssen e.a. (2021), EMDR 2.0 tegenover EMDR, 62 deelnemers', 'https://doaj.org/article/0cf2ea4903c44260ab130b92e8d9448b'],
  leecuijpers: ['Lee & Cuijpers (2013), meta-analyse oogbewegingen', 'https://pubmed.ncbi.nlm.nih.gov/23266601/'],
  waterman: ['Waterman & Cooper (2020), zelf-EMDR, BJPsych Open', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7576659'],
  grant: ['Grant, Lau & DiNardo (2025), proefstudie met EMDR-apps', 'https://www.emdria.org/resource/feasibility-and-potential-efficacy-of-a-mobile-app-series-based-on-eye-movement-desensitization-and-reprocessing-a-pilot-randomized-control-trial-with-posttraumatic-stress-disorder-and-comorbid-probl/'],
  pan: ['Pan & Shi (2026), proefstudie na een voorval op het werk', 'https://www.emdria.org/resource/pilot-randomized-evaluation-of-a-remotely-supported-emdr-informed-digital-adjunct-for-workplace-related-trauma-symptoms-psychology-and-psychotherapy-theory-research-and-practice/'],
  pcptsd: ['Prins e.a. (2016), de PC-PTSD-5', 'https://www.ptsd.va.gov/professional/assessment/screens/pc-ptsd.asp']
};

/* Per oefening: niveau, wat er bekend is, en de bronnen. */
const EVIDENCE = {
  vrij: { level: 'enig', text: 'Langzaam ademen, met een langere uitademing, vermindert stress een beetje (kleine tot middelgrote effecten). Het licht en de tonen zelf ontspannen misschien ook wat: de hartslag daalde in de eerste seconden van oogbewegingen. Dat laatste is maar in één studie gemeten.', src: ['fincham', 'schubert'] },
  vlinder: { level: 'weinig', text: 'Er zijn alleen kleine studies, de meeste zonder vergelijkingsgroep. Mensen vinden het wel prettig, en je kunt het overal doen.', src: ['jarero'] },
  plek: { level: 'weinig', text: 'De rustige plek hoort bij de voorbereiding van EMDR, maar is los nauwelijks onderzocht. Snelle of lange sets kunnen een fijn beeld vager maken. Daarom zijn de sets hier kort en langzaam, en stopt de stimulatie als het beeld vervaagt.', src: ['hornsveld'] },
  elementen: { level: 'weinig', text: 'Een veelgebruikte oefening uit de EMDR-praktijk, maar niet in een gecontroleerde studie getoetst. De stap Lucht is een rustige ademhaling; daarvoor is meer bewijs.', src: ['elements', 'fincham'] },
  kracht: { level: 'weinig', text: 'Krachtbronnen versterken met bilaterale stimulatie is alleen in kleine studies zonder goede vergelijking onderzocht. Bekend is wel dat oogbewegingen een fijne herinnering vager kunnen maken. Daarom: korte, langzame sets, en stoppen als het beeld vervaagt.', src: ['hornsveld'] },
  oproep: { level: 'weinig', text: 'Een korte versie van de krachtbron. Dat even terugdenken aan steun of kracht helpt, is aannemelijk, maar deze oefening zelf is niet onderzocht. Er is hooguit één korte, langzame set, omdat oogbewegingen een fijn beeld vager kunnen maken.', src: ['hornsveld'] },
  werkdag: { level: 'weinig', text: 'Een eigen oefening, die als geheel niet is onderzocht. De onderdelen (even aarden, iets opbergen, iets goeds vasthouden) komen uit de EMDR-praktijk.', src: [] },
  prikkels: { level: 'weinig', text: 'Een eigen oefening, die als geheel niet is onderzocht. Het werkzame deel is waarschijnlijk de rust en de lange uitademing.', src: ['fincham'] },
  zuchten: { level: 'enig', text: 'In een studie met 108 deelnemers gaf vijf minuten cyclisch zuchten per dag, vier weken lang, een betere stemming en een rustigere ademhaling dan mindfulness. Een meta-analyse van ademhalingsoefeningen vond kleine tot middelgrote effecten op stress. Het licht en de toon die van links naar rechts glijden zijn hier ritme en houvast, niet het werkzame deel.', src: ['balban', 'fincham'] },
  pmr: { level: 'goed', text: 'Ontspanningstraining, met progressieve spierontspanning als belangrijkste vorm, vermindert angst met een middelgroot effect (27 studies). Eerst links en dan rechts is een eigen keuze, daar is geen apart onderzoek naar.', src: ['manzoni'] },
  emdr: { level: 'enig', text: 'Met een therapeut is EMDR goed onderzocht bij PTSS. Oogbewegingen voegen iets toe aan alleen herinneren. Naar zelf toegepaste EMDR, zonder therapeut, is weinig onderzoek. In een proefstudie uit 2025 met 77 mensen met PTSS en pijn daalden de klachten matig met EMDR-apps, vergeleken met een wachtlijst. Veel deelnemers haakten af, dus dat bewijs is zwak. Een proefstudie uit 2026 met 47 mensen met klachten na een voorval op het werk was ook gunstig, maar daar hoorden online groepsgesprekken bij. Naar Deining zelf is geen onderzoek gedaan. Daarom is Deining alleen voor kleine voorvallen, met een screening vooraf.', src: ['leecuijpers', 'waterman', 'grant', 'pan'] }
};

function evLabel(level) {
  return '<span class="ev ev-' + level + '">' + esc(EV_LEVEL[level]) + '</span>';
}
function srcLinks(keys) {
  return keys.map((k) => '<a href="' + esc(SRC[k][1]) + '" target="_blank" rel="noopener">' + esc(SRC[k][0]) + '</a>').join('; ');
}
/* De uitklaplijst onder de oefeningen. */
function evListHtml(items) {
  return '<section class="wrap ev-list" aria-labelledby="ev-h"><h2 id="ev-h">Hoe goed is het onderzocht?</h2>' +
    '<p class="hint">Goed onderzocht: meerdere gecontroleerde studies of een meta-analyse. Enig onderzoek: een paar goede studies. Weinig onderzoek: kleine studies zonder vergelijking, of alleen ervaring uit de praktijk.</p>' +
    items.map(([id, name]) => {
      const e = EVIDENCE[id];
      if (!e) return '';
      return '<details data-ev="' + id + '"><summary><b>' + esc(name) + '</b>' + evLabel(e.level) + '</summary><p>' + esc(e.text) + '</p>' +
        (e.src.length ? '<p class="hint">Bron: ' + srcLinks(e.src) + '</p>' : '') + '</details>';
    }).join('') + '</section>';
}
