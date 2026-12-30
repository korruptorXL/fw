/* ---------- Inhoud: lijsten, vragen en de stem van de begeleider ---------- */

const LISTS = {
  /* Negatieve gedachte (NC) met de bijpassende helpende gedachte (PC), naar de gebruikelijke EMDR-thema's. */
  cognitions: [
    { group: 'Schuld en verantwoordelijkheid', items: [
      ['Ik had het anders moeten doen', 'Ik deed wat ik op dat moment kon'],
      ['Het is mijn schuld', 'Ik kan ervan leren'],
      ['Ik heb gefaald', 'Ik heb mijn best gedaan'],
      ['Ik heb iemand tekortgedaan', 'Ik ben een zorgzaam mens']
    ] },
    { group: 'Eigenwaarde', items: [
      ['Ik schiet tekort', 'Ik ben goed genoeg'],
      ['Ik ben niet goed in mijn werk', 'Ik ben goed in mijn werk'],
      ['Ik ben dom', 'Ik ben slim genoeg'],
      ['Ik moet perfect zijn', 'Ik mag fouten maken'],
      ['Ik doe er niet toe', 'Ik doe ertoe']
    ] },
    { group: 'Controle en grenzen', items: [
      ['Ik ben machteloos', 'Ik heb invloed op wat ik nu doe'],
      ['Ik kan niet voor mezelf opkomen', 'Ik kan voor mezelf opkomen'],
      ['Ik moet het iedereen naar de zin maken', 'Ik mag mijn grenzen aangeven'],
      ['Ik kan het niet aan', 'Ik kan het aan']
    ] },
    { group: 'Veiligheid en erbij horen', items: [
      ['Ik ben niet veilig', 'Het is voorbij, ik ben nu veilig'],
      ['Ik hoor er niet bij', 'Ik mag er zijn'],
      ['Ik tel niet mee', 'Ik tel mee']
    ] }
  ],
  emotions: ['Boosheid', 'Irritatie', 'Schaamte', 'Schuld', 'Angst', 'Onzekerheid', 'Verdriet', 'Machteloosheid', 'Teleurstelling', 'Frustratie', 'Onrust', 'Gekwetst'],
  body: ['Hoofd', 'Kaken', 'Keel', 'Nek en schouders', 'Borst', 'Maag of buik', 'Rug', 'Armen of handen', 'Benen', 'Overal', 'Weet ik niet'],
  calmFeel: ['Rust', 'Veiligheid', 'Ruimte', 'Warmte', 'Vrijheid', 'Geborgenheid', 'Blijdschap', 'Kracht'],
  work: ['Een gesprek met een patiënt', 'Een collega', 'Iets wat niet goed ging', 'Werkdruk', 'Zorgen om iemand', 'Iets wat nog moet', 'Irritatie', 'Vermoeidheid'],
  evening: ['Wandelen', 'Lekker koken', 'Douchen of in bad', 'Muziek', 'Iemand bellen', 'Niets doen', 'Sporten', 'Op tijd naar bed'],
  screen: [
    { id: 'ptss', label: 'Ik heb herbelevingen, flashbacks of nachtmerries over iets wat ik heb meegemaakt' },
    { id: 'trauma', label: 'Het gaat om iets ingrijpends, of het raakt eraan: jeugdtrauma, misbruik, geweld, een ongeluk of het verlies van een dierbare' },
    { id: 'suicide', label: 'Ik heb gedachten aan de dood of aan zelfmoord' },
    { id: 'psych', label: 'Ik heb (gehad): een psychose, een bipolaire stoornis of dissociatieve klachten, zoals vaak wegraken of me onwerkelijk voelen' },
    { id: 'middelen', label: 'Ik gebruik op dit moment veel alcohol, drugs of kalmerende middelen, of ik ben onder invloed' },
    { id: 'behandeling', label: 'Ik ben in behandeling bij een psycholoog of psychiater' },
    { id: 'licht', label: 'Ik heb epilepsie, ben gevoelig voor lichtflitsen of heb oogklachten' },
    { id: 'lichaam', label: 'Ik heb ernstige hart- of andere lichamelijke klachten waarbij heftige emoties een risico zijn' }
  ],
  /* PC-PTSD-5 (Prins e.a., 2016), eigen vertaling. Elke vraag begint met: Heb je in de afgelopen maand… */
  pcptsd: [
    'nachtmerries gehad over wat er gebeurde, of eraan gedacht terwijl je dat niet wilde?',
    'erg je best gedaan om er niet aan te denken, of situaties vermeden die je eraan deden denken?',
    'je steeds op je hoede gevoeld, waakzaam, of schrok je snel?',
    'je verdoofd gevoeld, of los van mensen, bezigheden of je omgeving?',
    'je schuldig gevoeld, of kon je niet ophouden jezelf of anderen de schuld te geven van wat er gebeurde, of van de problemen die erdoor kwamen?'
  ]
};

/* Vragen om over na te denken als het vastzit (in EMDR heet dit een 'cognitive interweave'). */
const QUESTIONS = {
  memory: [
    'Wat weet je nu, wat je toen nog niet wist?',
    'Als een collega dit had meegemaakt, wat zou je dan tegen die collega zeggen?',
    'Is het nu voorbij?',
    'Wiens verantwoordelijkheid was het eigenlijk, wat er toen gebeurde?',
    'Wat had je op dat moment nodig?',
    'Wat zou iemand die veel van je houdt hierover zeggen?',
    'Wat heb je in die situatie wél goed gedaan?',
    'Wat zegt het gedrag van de ander over de ander, en niet over jou?',
    'Hoe belangrijk is dit over een jaar nog?'
  ],
  flash: [
    'Wat heb je eerder al doorstaan dat ook moeilijk was?',
    'Als het toch gebeurt: wie of wat zou je dan helpen?',
    'Wat zou je zeggen tegen een goede vriend of vriendin die hier zo tegen opziet?',
    'Wat kun je doen als het zover is, om goed voor jezelf te zorgen?',
    'Wat is er nodig om het, als het misgaat, toch te doorstaan?'
  ]
};

const T = {
  /* tussen de sets */
  afterSet: [
    'Laat het los en adem diep in… en weer uit. Wat merk je nu?',
    'Haal even adem. Wat komt er nu bij je op?',
    'Neem een rustige ademhaling. Wat valt je op?',
    'Laat het beeld even los. Wat merk je nu, in je hoofd of in je lijf?',
    'Adem rustig uit. Wat is er nu?',
    'Even uitblazen. Wat komt er boven?'
  ],
  afterOptions: [
    { value: 'change', label: 'Er komt iets anders op', hint: 'een beeld, gedachte, gevoel of herinnering' },
    { value: 'calmer', label: 'Het wordt rustiger of neutraler' },
    { value: 'same', label: 'Het blijft hetzelfde' },
    { value: 'stronger', label: 'Het wordt heftiger' },
    { value: 'away', label: 'Ik voel me ver weg, wazig of verdoofd', hint: 'dan aarden we eerst' },
    { value: 'big', label: 'Er komt iets groots of ouds op', hint: 'bijvoorbeeld iets uit je jeugd' },
    { value: 'pause', label: 'Ik wil even pauzeren' }
  ],
  cont: [
    'Ga daar maar mee verder.',
    'Merk het op, en ga daarmee door.',
    'Goed zo. Blijf erbij en volg het licht.',
    'Je hoeft niets te sturen. Ga daarmee door.',
    'Laat het gewoon gebeuren. Ga verder.',
    'Prima. Daar gaan we mee verder.'
  ],
  calmer: [
    'Mooi. Ga daar maar mee verder.',
    'Fijn dat het rustiger wordt. Blijf erbij.',
    'Goed. Laat het verder zakken.'
  ],
  same: [
    'Dat is goed. Soms lijkt er even niets te gebeuren. Ga gewoon door.',
    'Dat mag. Blijf erbij.'
  ],
  stuck: ['Het blijft een paar keer hetzelfde. Dat komt vaker voor, en het betekent niet dat het niet werkt.', 'Wat wil je proberen?'],
  stuckOptions: [
    { value: 'heavier', label: 'Maak het wat zwaarder', hint: 'hoger tempo, met tonen erbij' },
    { value: 'body', label: 'Richt je op je lichaam', hint: 'waar voel je het nu het meest?' },
    { value: 'question', label: 'Geef me een vraag om over na te denken' },
    { value: 'check', label: 'Terug naar het voorval en meten' }
  ],
  heavier: ['We maken de taak zwaarder: het tempo gaat omhoog en de tonen gaan mee.', 'Hoe drukker je werkgeheugen het heeft, hoe minder ruimte er overblijft voor de spanning van de herinnering.'],
  heavierInstr: 'Zwaarder nu. Volg het zo goed als je kunt.',
  taskOption: { value: 'task', label: 'Een extra taak erbij', hint: 'tik als een toon hoger klinkt' },
  taskIntro: ['We geven je werkgeheugen iets extra’s te doen. Af en toe klinkt er een toon hoger dan de rest: tik dan op het scherm of op de spatiebalk.', 'Mis je er een, geen probleem. Het gaat om de drukte in je hoofd, niet om een score. Houd het voorval erbij.'],
  taskInstr: 'Blijf bij het voorval.',
  bodyFocus: ['Waar voel je het nu het meest in je lichaam?', 'Richt je aandacht daar helemaal op. Je hoeft het niet weg te duwen.'],
  bodyInstr: 'Blijf bij het gevoel in je lichaam.',
  questionIntro: 'Hier is een vraag. Je hoeft er niet hard over na te denken.',
  questionOutro: 'Merk wat er opkomt. Druk dan op Start.',
  questionInstr: 'Denk daaraan, en volg het licht.',
  strong: [
    'Dat mag. Soms wordt het eerst even heftiger, en zakt het daarna. Je zit in de trein, en het landschap trekt voorbij.',
    'Het wordt even sterker. Dat hoort er soms bij. Je bent hier, nu, en je kunt elk moment stoppen.'
  ],
  strong2: 'Het werd nu een paar keer heftiger. Neem gerust even pauze. Wat heb je nodig?',
  strongOptions: [
    { value: 'go', label: 'Doorgaan' },
    { value: 'breathe', label: 'Even ademen' },
    { value: 'calm', label: 'Naar mijn rustige plek' },
    { value: 'close', label: 'Afsluiten voor nu' }
  ],
  strongGo: 'Je zit in de trein. Laat het voorbijtrekken.',
  big: ['Goed dat je dit opmerkt.', 'Komt er een oudere of grotere herinnering op, dan gaat dit verder dan een klein voorval. Daar verdien je goede begeleiding bij, van een therapeut.', 'Ik raad je aan om nu rustig af te sluiten.'],
  bigOptions: [
    { value: 'close', label: 'Rustig afsluiten', hint: (EN ? 'recommended' : 'aanbevolen') },
    { value: 'back', label: 'Het was maar een flits', hint: 'terug naar het oorspronkelijke voorval' }
  ],
  pause: ['Even pauze. Wat heb je nodig?'],
  pauseOptions: [
    { value: 'breathe', label: 'Even ademen', hint: 'een minuut' },
    { value: 'calm', label: 'Naar mijn rustige plek' },
    { value: 'go', label: 'Verder met verwerken' },
    { value: 'close', label: 'Afsluiten voor nu' }
  ],
  returnTarget: [
    'Ga nu terug naar het voorval zelf: {label}. Hoe zie je het nu voor je?',
    'Laten we even meten. Denk terug aan {label}, zoals het nu in je hoofd zit.'
  ],
  sudAsk: 'Hoe storend voelt het nu, van 0 tot 10?',
  time45: ['We zijn nu {min} minuten bezig. Verwerken is ook vermoeiend.', 'Het is prima om nu af te sluiten en een andere keer verder te gaan.'],
  time65: ['Je bent al meer dan een uur bezig. Ik raad je aan om nu af te sluiten. Wat over is, kan een volgende keer.'],

  /* versterken */
  /* 1.7.0: wegdrijven of verdoven tijdens het verwerken. Eerst terug naar hier en nu, daarna korter en lichter. */
  away: ['Goed dat je dit merkt. We stoppen even met verwerken.', 'Houd je ogen open. Zet beide voeten op de grond en druk ze stevig in de vloer.', 'Noem hardop drie dingen die je ziet, en twee geluiden die je hoort. Je bent hier, het is nu.'],
  away2: ['We doen het nog een keer, wat steviger.', 'Ga staan als dat kan. Wissel je gewicht van je linkervoet naar je rechtervoet, en terug. Voel de vloer.', 'Zeg hardop welke dag het is en waar je bent. Pak iets kouds of ruws vast, en voel hoe het is.'],
  awayAsk: ['Hoe is het nu? Ben je er weer bij?'],
  awayAgain: ['Je dreef nog een keer weg. Dan is verder verwerken nu niet verstandig: als je er niet helemaal bij bent, verwerk je ook niet goed.', 'Ik raad je aan om zorgvuldig af te sluiten. Dat is geen mislukking, je let juist goed op jezelf.'],
  awayGo: ['Fijn. We gaan rustig verder, met een kortere en langzamere set. Houd je ogen open.', 'Merk je dat je weer wegdrijft, stop dan en zeg het me na de set.'],
  awayInstr: 'Ogen open. Volg het licht, en blijf hier.',
  awayInstrSound: 'Ogen open. Luister naar de tonen, en blijf hier.',
  awayAdvice: 'Je voelde je vandaag een paar keer ver weg of verdoofd. Gebeurt dat vaker, ook buiten Deining, bespreek het dan met je huisarts of een therapeut, en verwerk niet verder in je eentje.',

  installFlash: ['Houd het beeld en de woorden samen vast.', 'Voel de woorden, en volg het licht.', 'Laat de woorden steviger worden.'],
  installCont: ['Houd het voorval en de woorden samen vast.', 'Voel de woorden, en volg het licht.', 'Laat de woorden steviger worden.'],

  /* afronden */
  aftercare: [
    'Het verwerken kan nog even doorgaan. Misschien denk je er vanavond nog aan, droom je erover of krijg je nieuwe inzichten. Dat is normaal.',
    'Doe vandaag iets rustigs of fijns voor jezelf, en drink wat water.',
    'Wordt het de komende dagen erger in plaats van beter, of komen er oudere herinneringen op? Neem dan contact op met je huisarts of een EMDR-therapeut.'
  ],
  container: [
    'Kies een stevige bergplaats: een fles met een kurk, een houten kistje of een kluis. Wat bij je past.',
    'Leg alles wat nog over is van dit voorval erin: beelden, gedachten, gevoelens. Je gooit het niet weg, het ligt veilig opgeborgen. Geef het gerust een woord.',
    'Doe hem dicht en laat hem zakken. Hij komt pas weer boven als jij dat wilt.'
  ],
  referral: 'Omdat er iets groters opkwam, is het verstandig om hier met een professional naar te kijken. Je huisarts of praktijkondersteuner ggz kan je verwijzen. EMDR-therapeuten vind je ook in het register op emdr.nl.',

  /* uitleg */
  explain1: ['Je haalt het voorval kort voor je geest. Tegelijk volg je het licht, of luister je naar de tonen.', 'Dat vraagt veel van je werkgeheugen. Daardoor wordt de herinnering vaak minder levendig en minder heftig. Dat effect is goed onderzocht.', 'Na elke set vraag ik wat je merkt. Er is geen goed of fout. Soms komen er beelden, gedachten of gevoelens op, soms lijkt er niets te gebeuren. Allebei is goed.'],
  explain2: ['Zie het als een treinreis. Jij zit in de trein en kijkt naar het landschap dat voorbijtrekt. Je hoeft niet uit te stappen, en je hoeft niets vast te houden.', 'Je kunt altijd stoppen: tik op Stop, of druk op de spatiebalk. Met Pauze bovenin kun je even ademen, naar je rustige plek gaan of afsluiten.']
};

/* Voorbeelden van kleine voorvallen: laten zien waar verwerken voor bedoeld is.
   title = zoals in het overzicht, label = wat in het invulveld komt, nc = negatieve gedachte die er vaak bij hoort. */
const EXAMPLES = {
  werk: [
    { id: 'w1', title: 'Een cliënt wordt boos na je advies en noemt je partijdig', label: 'Cliënt die boos werd na mijn advies', image: 'het moment dat ik partijdig werd genoemd', nc: 'Ik heb gefaald' },
    { id: 'w2', title: 'Je leidinggevende geeft kritiek terwijl collega’s erbij zijn', label: 'Kritiek van mijn leidinggevende waar collega’s bij waren', image: 'de blikken van mijn collega’s', nc: 'Ik schiet tekort' },
    { id: 'w3', title: 'Een collega kapt je af in het overleg', label: 'Collega die me afkapte in het overleg', image: 'het moment dat ik werd onderbroken', nc: 'Ik tel niet mee' },
    { id: 'w4', title: 'Een fout in een rapport of recept, net op tijd ontdekt', label: 'Fout in een rapport, net op tijd ontdekt', image: 'het moment dat ik de fout zag', nc: 'Het is mijn schuld' },
    { id: 'w5', title: 'Het moment dat je een schriftelijke klacht openmaakt', label: 'Schriftelijke klacht over mij', image: 'de eerste zin van de klachtbrief', nc: 'Ik ben niet goed in mijn werk' },
    { id: 'w6', title: 'Je klapt dicht tijdens een presentatie of intervisie', label: 'Dichtgeklapt tijdens mijn presentatie', image: 'de stilte toen ik de draad kwijt was', nc: 'Ik ben dom' },
    { id: 'w7', title: 'Een familielid van een patiënt valt aan de telefoon tegen je uit', label: 'Familielid dat aan de telefoon tegen me uitviel', image: 'de stem aan de andere kant van de lijn', nc: 'Ik ben machteloos' },
    { id: 'w8', title: 'Je zei ja tegen een extra dienst terwijl je nee wilde zeggen', label: 'Ja gezegd tegen een extra dienst', image: 'het moment dat ik ja zei', nc: 'Ik moet het iedereen naar de zin maken' }
  ],
  thuis: [
    { id: 't1', title: 'Een ruzie met je partner of puber over iets kleins liep uit de hand', label: 'Ruzie thuis over iets kleins', image: 'het moment dat de deur dichtsloeg', nc: 'Ik had het anders moeten doen' },
    { id: 't2', title: 'De buurman valt tegen je uit over de parkeerplek', label: 'Buurman die tegen me uitviel over de parkeerplek', image: 'het gezicht van de buurman vlak bij het mijne', nc: 'Ik kan niet voor mezelf opkomen' },
    { id: 't3', title: 'Een automobilist toetert en scheldt bij een kruispunt, zonder dat er iets gebeurt', label: 'Automobilist die toeterde en schold', image: 'het boze gezicht achter de voorruit', nc: 'Ik ben niet veilig' },
    { id: 't4', title: 'Je zegt iets verkeerds op een verjaardag, en dan valt er een stilte', label: 'Iets verkeerds gezegd op een verjaardag', image: 'de stilte na mijn opmerking', nc: 'Ik hoor er niet bij' },
    { id: 't5', title: 'Je kind was vijf minuten zoek in de supermarkt en is goed teruggevonden', label: 'Mijn kind even kwijt in de supermarkt', image: 'het lege gangpad', nc: 'Ik heb iemand tekortgedaan' },
    { id: 't6', title: 'Een hond valt naar je uit tijdens het hardlopen, zonder te bijten', label: 'Hond die naar me uitviel tijdens het hardlopen', image: 'de hond die op me af sprong', nc: 'Ik ben niet veilig' }
  ],
  /* 1.8.0: zonder negatieve gedachte: die ligt bij een flashforward vast (zie FF_NC). */
  flash: [
    { id: 'f1', title: 'Het vervolggesprek met de cliënt die vorige keer boos werd', label: 'Vervolggesprek met de cliënt die boos werd', worst: 'de cliënt staat op en begint te schreeuwen' },
    { id: 'f2', title: 'Je functioneringsgesprek', label: 'Mijn functioneringsgesprek', worst: 'mijn leidinggevende zegt dat ik niet goed genoeg ben' },
    { id: 'f3', title: 'Een toets voor je herregistratie', label: 'De toets voor mijn herregistratie', worst: 'ik zak en moet het iedereen vertellen' },
    { id: 'f4', title: 'Voor het eerst intervisie leiden', label: 'Voor het eerst intervisie leiden', worst: 'ik klap dicht en iedereen kijkt naar me' },
    { id: 'f5', title: 'Een bloedafname of de tandarts', label: 'Bloedafname of tandartsbezoek', worst: 'ik word duizelig en val flauw' },
    { id: 'f6', title: 'Een familiefeest met iemand met wie het schuurt', label: 'Familiefeest met iemand met wie het schuurt', worst: 'er komt ruzie waar iedereen bij is' }
  ],
  therapist: [
    'Agressie waarbij je echt in gevaar was, zoals een bedreiging of een fysieke aanval',
    'Het overlijden van een patiënt, of een reanimatie, die steeds terugkomt',
    'Pesten of grensoverschrijdend gedrag dat lang heeft geduurd',
    'Kritiek die precies voelt zoals vroeger thuis: dan raakt het iets ouders',
    'Een voorval waar je al weken slecht van slaapt'
  ],
  criteria: [
    'Eén concreet moment, dat je voor je kunt zien als een foto',
    'Van de laatste dagen tot maanden',
    'Spanning tussen ongeveer 3 en 7 als je eraan denkt',
    'Er hoort een negatieve gedachte over jezelf bij'
  ]
};
function exampleById(id) {
  return EXAMPLES.werk.concat(EXAMPLES.thuis, EXAMPLES.flash).find((e) => e.id === id) || null;
}
/* Kort overzicht voor in een paneel (tijdens een sessie of bij de uitleg vooraf). */
function examplesSheetHtml() {
  const li = (arr) => arr.map((e) => '<li>' + esc(e.title || e) + '</li>').join('');
  return '<div class="ex-sheet"><p>Verwerken is bedoeld voor kleine, afgebakende voorvallen. Bijvoorbeeld:</p>' +
    '<h3>Op het werk</h3><ul>' + li(EXAMPLES.werk.slice(0, 5)) + '</ul>' +
    '<h3>Thuis en daarbuiten</h3><ul>' + li(EXAMPLES.thuis.slice(0, 4)) + '</ul>' +
    '<h3>Iets waar je tegen opziet</h3><ul>' + li(EXAMPLES.flash.slice(0, 4)) + '</ul>' +
    '<h3>Liever met een therapeut</h3><ul class="not-list">' + li(EXAMPLES.therapist) + '</ul></div>';
}

/* Incentiv medisch advies: logo voor een donkere achtergrond (lichte letters). */
const BRAND_LOGO = '__INCENTIV_LOGO__';
function poweredBy(cls) {
  return '<div class="powered' + (cls ? ' ' + cls : '') + '"><span class="powered-by">powered by</span>' +
    '<img class="powered-logo" src="' + BRAND_LOGO + '" alt="Incentiv medisch advies" width="129" height="30"></div>';
}

/* De Engelse nummers dekken Nederland, België, het VK en Ierland; voor elders staat er een wereldwijde gids. */
const CRISIS_HTML = EN
  ? '<p><b>Are you thinking about suicide?</b> Talk to someone about it. You don’t have to do this alone.</p>' +
  '<ul class="crisis-list">' +
  '<li>The Netherlands: call <b>113</b>, or <b>0800-0113</b> (free), or chat on <a href="https://www.113.nl/english" target="_blank" rel="noopener">113.nl</a>. Day and night.</li>' +
  '<li>Belgium: call <b>1813</b>, or see <a href="https://www.zelfmoord1813.be" target="_blank" rel="noopener">zelfmoord1813.be</a>.</li>' +
  '<li>UK and Ireland: call Samaritans, free, on <b>116 123</b>. Day and night.</li>' +
  '<li>Anywhere else: find a helpline in your country on <a href="https://findahelpline.com" target="_blank" rel="noopener">findahelpline.com</a>.</li>' +
  '<li>In immediate danger: call <b>112</b>, or <b>999</b> in the UK.</li>' +
  '<li>For other worries: your GP, or the out-of-hours GP service.</li>' +
  '</ul>'
  : '<p><b>Denk je aan zelfmoord?</b> Praat erover. Je hoeft het niet alleen te doen.</p>' +
  '<ul class="crisis-list">' +
  '<li>Bel <b>113</b> of gratis <b>0800-0113</b>, of chat via <a href="https://www.113.nl" target="_blank" rel="noopener">113.nl</a>. Dag en nacht bereikbaar.</li>' +
  '<li>In België: bel <b>1813</b> of kijk op <a href="https://www.zelfmoord1813.be" target="_blank" rel="noopener">zelfmoord1813.be</a>.</li>' +
  '<li>Bij acuut gevaar: bel <b>112</b>.</li>' +
  '<li>Voor andere zorgen: je huisarts, of buiten kantoortijden de huisartsenpost.</li>' +
  '</ul>';

/* 1.8.0: als er echt gevaar dreigt, gaat hulp voor verwerken. */
const SAFETY_HTML = EN
  ? '<ul class="crisis-list">' +
  '<li>In immediate danger: call <b>112</b>, or <b>999</b> in the UK.</li>' +
  '<li>Violence or threats at home, or from someone you know. The Netherlands: Veilig Thuis, <b>0800-2000</b> (free). Belgium: <b>1712</b>. UK: National Domestic Abuse Helpline, <b>0808 2000 247</b> (free). Elsewhere: look for the domestic abuse helpline in your country.</li>' +
  '<li>Threats or stalking: report it to the police, or ask them for advice.</li>' +
  '</ul>'
  : '<ul class="crisis-list">' +
  '<li>In direct gevaar: bel <b>112</b>.</li>' +
  '<li>Geweld of dreiging thuis, of door iemand die je kent: bel Veilig Thuis, gratis <b>0800-2000</b>. Dag en nacht bereikbaar.</li>' +
  '<li>In België: bel <b>1712</b> bij vragen over geweld, of <b>112</b> bij direct gevaar.</li>' +
  '<li>Bedreiging of stalking: doe aangifte of vraag advies bij de politie.</li>' +
  '</ul>';

const PICTURES = {
  vlinder:
    '<figure class="pic"><svg viewBox="0 0 240 172" role="img" aria-label="Armen gekruist voor de borst, de handen als vleugels net onder de sleutelbeenderen, duimen in elkaar gehaakt">' +
    '<path d="M34 172 C38 124 70 102 120 102 C170 102 202 124 206 172 Z" fill="#1d4853"/>' +
    '<rect x="108" y="74" width="24" height="34" rx="11" fill="#2a5c67"/>' +
    '<circle cx="120" cy="48" r="29" fill="#2a5c67"/>' +
    '<path d="M64 166 L148 116" stroke="#3a7280" stroke-width="22" stroke-linecap="round"/>' +
    '<path d="M176 166 L92 116" stroke="#467f8b" stroke-width="22" stroke-linecap="round"/>' +
    '<ellipse cx="152" cy="112" rx="18" ry="11" transform="rotate(-30 152 112)" fill="#ffd7a6"/>' +
    '<ellipse cx="88" cy="112" rx="18" ry="11" transform="rotate(30 88 112)" fill="#ffd7a6"/>' +
    '<path d="M111 121 q9 -9 18 0" stroke="#ffd7a6" stroke-width="5" fill="none" stroke-linecap="round"/>' +
    '<g class="tap tap-l" fill="none" stroke="#8fe0c6" stroke-width="3" stroke-linecap="round"><path d="M62 104 q-7 6 -4 15"/><path d="M52 98 q-11 10 -6 25"/></g>' +
    '<g class="tap tap-r" fill="none" stroke="#8fe0c6" stroke-width="3" stroke-linecap="round"><path d="M178 104 q7 6 4 15"/><path d="M188 98 q11 10 6 25"/></g>' +
    '</svg><figcaption>Links, rechts, links, rechts. Rustig, op het ritme van de tonen.</figcaption></figure>'
};
