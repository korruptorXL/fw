# Deining

Web-app voor bilaterale stimulatie (licht en tonen links-rechts) met twee onderdelen:

1. **Tot rust komen**: vrij ontspannen (met ademhalingsbegeleiding), vlinderknuffel, rustige plek, vier elementen, krachtbron aantikken, werkdag afsluiten, overprikkeld, cyclisch zuchten en spierontspanning. Bij elke oefening staat hoe goed die is onderzocht, met de bron.
2. **Een klein voorval verwerken**: zelf-EMDR in de fasen van het standaardprotocol (check, voorbereiding, doelwit, verwerken, versterken, lichaamsscan, toekomstbeeld, afsluiting, terugblik), met een flashforward-variant voor iets waar je tegen opziet (vaste gedachten, geen lichaamsscan, filmpje zonder licht). Tussen de sets praat de begeleider met je.

Alles draait lokaal. Gegevens staan alleen in `localStorage` van het apparaat. Er is ook een app voor de Mac en voor Windows (Electron), met natuurlijke stemmen die offline voorlezen: Pim en Nathalie in het Nederlands, Emma in het Engels. De app is er in het Nederlands en het Engels; de taal kies je in Instellingen.

Huidige versie: **1.9.0**.

## Wat staat waar

| Pad | Inhoud |
| --- | --- |
| `build.py` | bouwt `dist/index.html` (artifact), `dist/test.html` en `dist/test-en.html` (voor de tests) en `mac/web/index.html` (de app) |
| `src/i18n/en.json` | alle Engelse teksten, per Nederlandse tekst (`*` voor alle bestanden, daarnaast per bestand, en `zelfde` voor wat gelijk blijft) |
| `tools/vertaal.js` | zet bij het bouwen naast elke Nederlandse tekst de Engelse; ontbreekt er een vertaling, dan stopt de bouw |
| `tools/zinnen.js` | spreekt alle vaste Engelse zinnen vooraf in met Emma |
| `tools/pak.sh` | verpakt de app voor de Mac of Windows |
| `src/head.html`, `src/body.html` | titel, fonts, vaste opmaak (setscherm, paneel, afsluitmoment) |
| `src/style.css` | alle opmaak |
| `src/brand/` | Incentiv-logo's (het donkere logo gaat als data-URL in de build) |
| `src/js/00-util.js` | hulpfuncties, opslag, iconen |
| `src/js/10-settings.js` | profielen *rust* en *verwerken*, presets, opties |
| `src/js/20-audio.js` | Web Audio: klanken, glijdende toon, zee/regen/ruis, ademtonen, afsluittoon |
| `src/js/30-render.js` | canvas: zee, licht, lichtbalk, twee lichten, paden, levend licht |
| `src/js/31-zee.js` | beginscherm: zee die op aanraken reageert (kringen, zeevonk, vallend lichtje) en lichtjes van afgeronde sessies |
| `src/js/33-wereld.js` | 1.6.0: lucht volgens echte zon en maan, je rustige plek als silhouet, de bergplaats, voelen met een gamecontroller |
| `src/js/32-band.js` | de zee bovenin de sessie, die meebeweegt met de spanning, met het bootje van de overtocht |
| `src/js/34-dieren.js` | 1.7.0: dolfijnen en walvis in het slotbeeld, zeehond, vissen en zeilboot op het beginscherm, sterrenbeeld van sessies, het bootje |
| `src/js/35-bls.js` | een set afspelen, beeld en geluid op één klok |
| `src/js/36-kust.js` | 1.8.0: weer en seizoenen, eb en vloed met schrijven in het zand, het licht in de verte, en wanneer het beginscherm klinkt |
| `src/js/38-outro.js` | afsluitmoment: zonsopgang na Afronden, nacht na zorgvuldig afsluiten |
| `src/js/40-content.js` | teksten, lijsten, vragen, voorbeelden, crisisnummers |
| `src/js/45-evidence.js` | bewijs-labels per oefening (goed onderzocht, enig onderzoek, weinig onderzoek) met bronnen |
| `src/js/50-guide.js` | de begeleider: vragen, schalen, keuzes, voorlezen, zachte overgangen |
| `src/js/55-kracht.js` | 1.8.0: je krachtbronnen kiezen en oproepen (tijdens het verwerken, bij vastlopen, bij Pauze en los) |
| `src/js/60-calm.js` | onderdeel 1: tot rust komen |
| `src/js/70-protocol.js` | onderdeel 2: EMDR en flashforward (verwerken en helpende gedachte op verwerktempo, toekomstbeeld en prettig gevoel langzaam) |
| `src/js/75-wachter.js` | 1.7.0: patronen over sessies heen, vandaag al verwerkt, en de vraag hoe het in het echt ging |
| `src/js/77-neerleggen.js` | 1.8.0: iets nu neerleggen en er later op terugkomen |
| `src/js/78-seintje.js` | 1.8.0: agendabestand (.ics) met de momenten om terug te kijken, en een melding in de Mac-app |
| `src/js/80-screens.js` | beginscherm, instellingen, logboek, hulp, uitleg, sessiescherm |
| `src/js/82-overzicht.js` | 1.7.0: overzicht als pdf (eigen, kleine pdf-schrijver) en reservekopie |
| `src/js/90-app.js` | opstarten |
| `mac/` | Electron-app voor Mac en Windows (de map heet nog `mac`): `main.js`, `preload.js`, `stem.js` (spraakproces met sherpa-onnx), `package.json`, `package-lock.json` |
| `mac/build/` | app-icoon: bron `icon.svg`, `icon-1024.png`, `icon-256.png`, `AppIcon.icns`, `make_icns.py` |
| `mac/web/fonts/` | Figtree en Newsreader (woff2, OFL) voor offline gebruik |
| `mac/voices/` | licenties en modelkaarten van de stemmen; de modellen zelf staan hier niet in (zie onder) |
| `mac/leesmij/` | de leesmij's (Nederlands en Engels) die in de zips naast de app zitten, per systeem |
| `mac/icon.ico`, `mac/icon-256.png`, `mac/stip.png` | pictogrammen voor Windows |
| `test/` | tests en scripts voor voorbeeldfilmpjes (zie onder) |

## Bouwen

```
npm ci            # eenmalig, voor de vertaalstap (acorn)
python3 build.py
```

Dat maakt `dist/index.html` (inhoud voor de artifact), `dist/test.html` (los te openen, voor de tests) en `mac/web/index.html` (de Mac-app, met lokale fonts).

## Testen

Nodig: Node, Playwright met Chromium (`npm i -D playwright && npx playwright install chromium`), voor de Electron-tests ook Xvfb, en voor de filmpjes ffmpeg.

```
node test/flow.js          # de hele app door, met screenshots in test/shots
node test/examples.js      # voorbeelden, knoppen in de sessie, paneel
node test/bugs.js          # losse routes met PASS/FAIL
node test/sea.js           # levende zee
node test/band.js          # zee bovenin volgt de spanning
node test/outro.js         # afsluitmoment
node test/tempo.js         # verwerken snel, helpende gedachte kort op verwerktempo, toekomstfilmpje langzaam
node test/sparkle.js       # levend licht
node test/levend.js        # opkomen, rimpeling, spoor, ondergaan; decor verwerken en versterken
node test/meelezen.js      # begeleiderslichtje en meelezen met de stem
node test/v13.js           # logboek met zeegezichtjes, lichtvlek, klanken, rustset met echt geluid
node test/v15.js           # flashforward: versterken en toekomstfilmpje kort; aanraakbare zee en lichtjes op het beginscherm
node test/v16.js           # lucht, rustige plek, bergplaats, gamecontroller, lucht bij het verwerken
node test/v17.js           # overzicht, reservekopie, wachter, wegdrijven, hele voorval, dieren, sterren, bootje (losse delen: ONLY=1,2)
node test/v18.js           # 1.8.0: alle elf punten (losse delen: ONLY=1,2)
node test/v171.js          # 1.7.1: per herstelde fout één proef (losse proeven: ONLY=1,2; andere build: DIST=<pad>)
node -r ./test/engels.js test/flow.js   # dezelfde tests op de Engelse build; meldt ook Nederlands dat bleef staan
node test/v14.js           # extra taak, EMDR 2.0-sets, terugblik na dag en week, PC-PTSD-5, zuchten, spierontspanning, korte sets, labels
node test/breath-audio.js  # ademtonen en stem
node test/brand.js         # logo's
xvfb-run -a node test/electron.js   # Electron-app (na npm ci in mac/)
xvfb-run -a node test/voices.js     # natuurlijke stemmen (na het ophalen van de stemmen, zie onder)
xvfb-run -a node test/voices-en.js  # Engels in Electron: Emma, menu's, van taal wisselen
```

Is Electron geïnstalleerd zonder binary (`ELECTRON_SKIP_BINARY_DOWNLOAD=1`), haal dan `electron-v44.11.6-linux-x64.zip` van de releases van Electron op GitHub, pak hem uit en zet `ELECTRON_OVERRIDE_DIST_PATH=<map>` voor de twee Electron-tests.

- `test/voices-packaged.js <pad-naar-app-binary>` test een verpakte Linux-build met dezelfde opbouw als de Mac-app (stemmen uit `app.asar` en `Resources/voices`).
- `test/engels.js` vertaalt de zoekteksten van een test. Tests die zelf op Nederlandse zinnen vergelijken (delen van v14 tot en met v18 en v171) melden dan FOUT terwijl het scherm goed is; kijk naar de tekst erachter.
- `test/windows.js` praat met `Deining.exe --remote-debugging-port=9333` op een Windows-computer. In Wine 9 start Electron 44 wel, maar blijft hij hangen bij het openen van een venster; de stemmen werken er wel.
- `test/icon.js` rendert `mac/build/icon.svg` naar `icon-1024.png`; daarna maakt `python3 mac/build/make_icns.py` (Pillow) `AppIcon.icns` en `icon-256.png`.
- `test/clips.js`, `test/breath-clip.js` en `test/sparkle-clip.js` maken korte voorbeeldfilmpjes (mp4) in `test/shots`.

## Wat er niet in deze map staat

Grote of gegenereerde bestanden staan niet in git (zie `.gitignore`).

**1. Node-modules.** In `mac/`:

```
npm ci
```

Dat installeert Electron 44.11.6, @electron/packager 20.x en sherpa-onnx-node 1.13.8 (met het native pakket voor de computer waarop je het draait).

**2. sherpa-onnx voor de Mac (darwin-arm64), als je op Linux bouwt.** Op een Mac met Apple Silicon doet `npm ci` dit al. Op Linux, in `mac/`:

```
npm pack sherpa-onnx-darwin-arm64@1.13.8
tar xzf sherpa-onnx-darwin-arm64-1.13.8.tgz
mv package node_modules/sherpa-onnx-darwin-arm64
```

**3. De stemmen Pim en Nathalie.** Van de releases van sherpa-onnx (Piper-stemmen, datasets CC0):

- Pim: https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-nl_NL-pim-medium.tar.bz2
- Nathalie: https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-nl_BE-nathalie-medium.tar.bz2

Pak ze uit en zet de bestanden zo neer:

| Uit het archief | Naar |
| --- | --- |
| `vits-piper-nl_NL-pim-medium/nl_NL-pim-medium.onnx` | `mac/voices/pim/model.onnx` |
| `vits-piper-nl_NL-pim-medium/tokens.txt` | `mac/voices/pim/tokens.txt` |
| `vits-piper-nl_BE-nathalie-medium/nl_BE-nathalie-medium.onnx` | `mac/voices/nathalie/model.onnx` |
| `vits-piper-nl_BE-nathalie-medium/tokens.txt` | `mac/voices/nathalie/tokens.txt` |
| `vits-piper-nl_NL-pim-medium/espeak-ng-data/` | `mac/voices/espeak-ng-data/` |

Haal in `mac/voices/espeak-ng-data/` alle `*_dict`-bestanden weg behalve `nl_dict` en `en_dict`. De rest van die map blijft staan.

Controle (sha256 van de bestanden in versie 1.1.5):

```
369448594e2e3ace75688aaa551a79ef6e09f5d0f0946d6b115cc6b8daf7a95d  mac/voices/pim/model.onnx
e8a50ae0c75612d18cfcf3f90800dca79f961e3ed97f9574f3535194469187fd  mac/voices/pim/tokens.txt
6fe81f0e69c94a90c7a7a7a9a0d17ee3d81709ff3cc268f7280502c153f92b2b  mac/voices/nathalie/model.onnx
87c8ef66eae5473ed0cc0366b3964c736ca6c5f676c979522ea31234e47430b9  mac/voices/nathalie/tokens.txt
```

**4. De Engelse stem Emma** (Kokoro v1.0, Apache-2.0, compacte int8-uitvoering):

- https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_0.tar.bz2

| Uit het archief | Naar |
| --- | --- |
| `model.int8.onnx` | `mac/voices/emma/model.onnx` |
| `voices.bin`, `tokens.txt` | `mac/voices/emma/` |
| `lexicon-gb-en.txt` | `mac/voices/emma/lexicon.txt` |

Maak daarna de vaste zinnen: `node tools/zinnen.js` (ruim 700 zinnen, ongeveer een kwartier op vier kernen, ffmpeg nodig). Verandert er een Engelse tekst, draai het dan opnieuw: alleen nieuwe zinnen worden gemaakt.

**5. sherpa-onnx voor Windows**, op dezelfde manier als onder 2: `npm pack sherpa-onnx-win-x64@1.13.8`, naar `mac/node_modules/sherpa-onnx-win-x64`.

**6. Gegenereerd.** `dist/`, `mac/web/index.html`, `mac/out/` en de zips maak je met de stappen hierboven en hieronder.

De fonts komen uit @fontsource/figtree 5.3.0 en @fontsource-variable/newsreader 5.3.0 en staan er al in.

## De app verpakken (zoals versie 1.9.0)

Vanuit `deining/`, na de stappen hierboven:

```
python3 build.py && node tools/zinnen.js
export ELECTRON_ZIPS=<map met de gedownloade Electron-zips>   # alleen nodig op Linux
tools/pak.sh darwin arm64
tools/pak.sh win32 x64
```

Het resultaat staat in `mac/out/`. Daarna de zips, met de leesmij's ernaast:

```
cp mac/leesmij/darwin/* mac/out/Deining-darwin-arm64/
(cd mac/out/Deining-darwin-arm64 && zip -qry ../Deining-mac-arm64-v1.9.0.zip Deining.app "Lees mij.txt" "Read me.txt")
mv mac/out/Deining-win32-x64 mac/out/Deining && cp mac/leesmij/win32/* mac/out/Deining/
(cd mac/out && zip -qr Deining-win-x64-v1.9.0.zip Deining)
```

Stopt de packager op Linux met `AssertionError: assert(!this.paused)` (uit undici, tijdens het downloaden), gebruik dan `ELECTRON_ZIPS`. De zip zelf kun je rechtstreeks van de releases van Electron op GitHub halen (controleer hem met `SHASUMS256.txt`).

Bij een nieuwe versie: verhoog `version` in `mac/package.json`, `BUILD` in `tools/pak.sh`, en de versie in de leesmij's.

De app is **niet ondertekend**: er is geen entitlements-bestand en geen Developer ID. Voor ondertekenen en notariseren, of voor de Mac App Store (sandbox), moeten die nog gemaakt worden. Gebruikers openen de app de eerste keer via Systeeminstellingen > Privacy en beveiliging (zie `mac/leesmij/`). macOS toont meldingen alleen van een ondertekende app. Zolang dat niet zo is, zet Deining bij een seintje een stip op het Dock-icoon. De Windows-app is ook niet ondertekend: SmartScreen waarschuwt de eerste keer voor een onbekende uitgever.

## Versies

- **1.9.0**: Engels en Windows.
  - *Taalkeuze*: de hele app in het Nederlands of in Brits Engels, met datums, pdf, agendabestand, menu's en meldingen. Bij de eerste start volgt de app de taal van het apparaat; wie Deining al gebruikte, houdt Nederlands. Wisselen in Instellingen > Algemeen; gegevens blijven staan en eigen woorden worden niet vertaald. De PC-PTSD-5 gebruikt de officiële Engelse tekst; de drempel is net als in het Nederlands 3.
  - *Emma*: Britse stem in de app (Kokoro v1.0, bf_emma, int8). Alle vaste zinnen zijn vooraf ingesproken, zodat de begeleiding ook op een trage computer niet hapert; alleen zinnen met eigen woorden maakt de app ter plekke. Die blijven in het geheugen en komen niet op schijf.
  - *Windows*: dezelfde app voor Windows 10 en 11 (x64), zonder installatie. Snelstart via het icoon naast de klok en de taakbalk, seintje als ballon met een stip op de taakbalk.
- **1.8.0**: het voorstel van 23 december, alle elf punten.
  - *Flashforward volgens het protocol voor volwassenen* (Ten Broeke, De Jongh & Hornsveld 2025): vooraf twee vragen (gebeurde er eerder iets waardoor je dit vreest, en is er echt gevaar; de tweede staat niet in het protocol en is een eigen veiligheidsvraag), vaste gedachten "Ik ben machteloos" en "Ik kan het aan", allebei te vervangen door een eigen zin, en geen lichaamsscan. De helpende gedachte wordt altijd versterkt, met de geloofwaardigheid gevraagd vlak voor het versterken. De toekomstfilm speel je af zonder licht of tonen; alleen bij spanning volgt een set. Tot slot één stilstaand beeld met "Ik kan dit aan".
  - *Vervolgsessie*: vraagt hoe het beeld er nu uitziet en waar je het nu voelt, en begint niet opnieuw met de negatieve gedachte. De wachter telt de vaste flashforward-gedachte niet mee als patroon. Bewijstekst bij EMDR en flashforward bijgewerkt.
  - *Nu neerleggen*: iets wegleggen op het beginscherm, met de vraag na drie dagen of het nog dwarszit (hooguit drie keer; eigen keuze, geen onderzochte waarde). Ook het kluisje van Werkdag afsluiten kun je zo bewaren.
  - *Krachtbronnen* worden nu gebruikt: bij heftige momenten, bij vastlopen, via Pauze, en los als oefening van een minuut.
  - *Seintje*: een agendabestand met de momenten om terug te kijken, zonder onderwerp erin. In de Mac-app ook een melding (standaard uit).
  - *Beginscherm*: weer en seizoen (verzonnen uit de datum), eb en vloed met schrijven in het zand, 's avonds soms een licht dat je ritme terugtikt, en een schelp om te luisteren waar je bent (standaard stil). Niets hiervan hangt af van je cijfer, en alles wat beweegt gaat uit met Levende zee of bij minder beweging.
  - *Hersteld*: de zee- en ruisgeluiden tikten zacht bij elke herhaling van de lus.
- **1.7.1**: fouten hersteld, geen nieuwe functies. *Veiligheid*: vinkjes en antwoorden blijven staan als je tijdens een vraag pauzeert (ook bij de vragen vooraf); koos je alleen geluid, dan is ook de pauze zonder bewegend licht; na 65 minuten is nog één set echt nog één set; blijft er bij het versterken steeds iets naars opkomen, dan sluit de sessie zorgvuldig af. *Gegevens*: een halve sessie gaat niet meer verloren als je stopt tijdens het afronden ervan, en krijgt in het logboek de dag van toen; wat je uit de bergplaats haalt, gaat er pas uit als het verwerken begint; een plek waar iets naars bij opkomt, vervangt je rustige plek niet; een kopie terugzetten ruimt ook een halve sessie op; bij volle opslag blijft zichtbaar wat je net deed. *Verloop*: stoppen na het laatste cijfer telt als afgerond; tijdens het afsluiten begint het afsluiten niet opnieuw; van herinnering naar flashforward blijven geen oude gedachten hangen; de terugblik en de wachter kijken naar de laatste sessie en het laatst gegeven cijfer; een datum die al geweest is, wordt niet bewaard. *Sets*: pauzeren kan ook tijdens het aftellen; valt het geluid weg, dan loopt het licht door; het scherm blijft aan nadat je even weg was. Test: `test/v171.js`.
- **1.7.0**: veiliger, completer en meer leven. *Verwerken*: na een set kun je kiezen dat je je ver weg, wazig of verdoofd voelt; dan eerst aarden en een kortere, lichtere set, de tweede keer het advies om af te sluiten, de derde keer sluit de app af. Na een 0 loop je het hele voorval langs en verwerk je ook andere nare momenten (hooguit drie per sessie). Bij een start op 2 maak je eerst het beeld scherper. De helpende gedachte versterk je op verwerktempo, maar kort (ongeveer 6 seconden); toekomstfilmpje en prettig gevoel blijven langzaam. Elke sessie sluit af met wat je het meest positieve over jezelf merkte. *Over sessies heen*: een kleine stap in het echt (of de datum bij een flashforward) waar de app later naar vraagt; een wachter die benoemt als een voorval na drie sessies niet zakt, als dezelfde gedachte bij drie voorvallen terugkomt of als je vaak verwerkt, zonder te blokkeren. *Meenemen en bewaren*: een overzicht als pdf voor huisarts of therapeut (je kiest zelf wat erin staat) en een reservekopie die je kunt samenvoegen of terugzetten. *Leven*: soms dolfijnen (na een rustoefening) of een walvis (na verwerken) in het slotbeeld, 's nachts alleen de adem van een walvis; een zeehond, vissen en een zeilboot op het beginscherm; je sessies als sterrenbeeld aan de nachthemel; een bootje dat bovenin meevaart met de stappen van de sessie. Of er een dier langskomt hangt nooit af van je spanningscijfer, want dan zou dat cijfer niet meer eerlijk zijn. In de artifact gaat bewaren via de `downloads`-mogelijkheid van claude.ai. Code: `src/js/34-dieren.js`, `75-wachter.js`, `82-overzicht.js`. Test: `test/v17.js`.
- **1.6.0**: een wereld die meeleeft. De lucht op het beginscherm volgt de echte zon en maan waar je bent (benaderd uit de tijdzone, zonder locatie): vloeiend door schemering, gouden uur en blauw uur, in de winter met een lage zon, 's nachts met de maan in de echte fase. Je rustige plek kun je samenstellen (eilandje met boom, vuurtoren, strandhuisje, bootje, duin, in ochtend-, middag- of avondlicht); hij staat klein aan de horizon en tijdens de sets van de rustige plek vaar je ernaartoe. De bergplaats is een ritueel: kies een fles, kistje of kluis, geef het eventueel een woord en zie het in zee zakken; op het beginscherm kun je het later bovenhalen om te verwerken of weggooien. Voelen met een gamecontroller (Instellingen, Algemeen): de zware motor links en de lichte rechts trillen om en om op de maat. Bij verwerken kleurt de lucht van de set mee met je laatste spanningscijfer (grijzer bij een hoog cijfer, warmer bij een laag), zonder extra beweging. Code: `src/js/33-wereld.js`. Test: `test/v16.js`.
- **1.5.0**: positieve sets echt kort. Versterken van de helpende gedachte (ook bij flashforward), *laten landen* en het prettige gevoel na de lichaamsscan: 6 langzame bewegingen (3 keer heen en weer, ongeveer 6 seconden) zonder aftellen; het toekomstfilmpje 8. Van Start tot het scherm weer dicht is dat 8 tot 10 seconden, waar het eerst ruim 25 was (20 bewegingen plus aftellen). Krachtbron en rustige plek ook 3 keer heen en weer. Verwerken blijft snel en lang (ook EMDR 2.0: 30 s). Levender beginscherm: raak het water aan en er gaat een kring door de zee ('s nachts met zeevonk); tik in de lucht en er valt een lichtje in zee; met de muis laat je een spoor na. Afgeronde sessies van de laatste 30 dagen drijven als lichtjes op het water (lantaarn voor een verwerkt voorval, klein lichtje voor een rustoefening); tik erop en je ziet wat het was. Na Afronden zet je in het slotbeeld een lichtje op het water, dat thuis vanaf de horizon naar zijn plek drijft.
- **1.4.0**: meer uit het onderzoek. *Verwerken*: in de stand zonder beeld klinkt af en toe een toon hoger, en dan tik je op het scherm of de spatiebalk (extra taak voor het werkgeheugen; ook te kiezen als het vastzit). Als keuze sets in EMDR 2.0-stijl: 30 seconden, met vlak ervoor het naarste moment scherp voor je halen. Vóór het verwerken de vijf vragen van de PC-PTSD-5 (bij 3 of meer keer ja: naar een therapeut; bij een lagere score pas na 30 dagen opnieuw). Na een afgeronde sessie vraagt het beginscherm de volgende dag en na een week hoe storend het voorval nog is, en stelt een vervolgsessie voor als het weer is opgelopen. *Tot rust komen*: twee nieuwe oefeningen, cyclisch zuchten (5 minuten) en spierontspanning eerst links dan rechts (ongeveer 6 minuten), waarbij licht en toon de kant en het ritme aangeven. Rustige plek, krachtbron, vuur (vier elementen), wat goed ging (werkdag) en het prettige gevoel na de lichaamsscan gaan met korte sets (6 keer heen en weer), met de vraag of het beeld even helder bleef; vervaagt het, dan verder zonder stimulatie. Bij elke oefening een label met hoe goed die is onderzocht, en de bronnen.
- **1.3.0**: rijker geluid: bij rust en versterken spoelt er bij elke tik zacht een golf aan aan de kant van het licht; de zachte toon is helder bij verwerken en een warme klokklank bij versterken (instelling *Golven op de maat*). Kleine reacties: een zachte lichtvlek waar je drukt, een kleine klank bij een keuze of een cijfer (instelling *Zachte klank bij een keuze*). Het logboek toont elke sessie als zeegezichtje: hoge golven en een grauwe lucht bij veel spanning, een gladde zee en een opkomende zon als die zakt; nieuwe sessies bewaren het hele verloop. Vloeiende overgangen tussen schermen. Mac-app: doorschijnend venster (uit bij *Verminder transparantie*), snelstart via een icoon in de menubalk en via het Dock.
- **1.2.0**: levendiger sets. Het licht komt aan het begin op uit zee en gaat aan het eind weer onder, terwijl de zee even stil en donker wordt. Bij elke tik rimpelt het water waar het licht omkeert, en een kort spoor laat zien waar het vandaan komt. Verwerken heeft een rustig decor (alleen zee, licht en spiegeling); versterken en het fijne gevoel krijgen een warme, gouden avond met glinstering en opstijgende stofjes. Het lichtje boven het gesprek gloeit mee met de stem, en met voorlezen aan komt elke alinea op zodra hij klinkt. Het tempo van de sets is niet veranderd. Alles valt weg met *Levende zee* uit of *minder beweging* in het systeem.
- **1.1.5**: het versterken van de helpende gedachte en het toekomstbeeld gaat met langzame, korte sets (ongeveer half zo snel, hooguit 10 keer heen en weer); iets wat dwarszit en spanning in het toekomstbeeld worden snel verwerkt.
- **1.1.4**: de zee bovenin volgt het spanningscijfer; afsluitmoment na Afronden (zonsopgang) en na zorgvuldig afsluiten (nacht); zachte overgangen tussen de vragen.
- **1.1.3**: wolken bovenin zonder haperingen.
- **1.1.2**: ademhalingsbegeleiding met wolken en tonen.
- **1.1.1**: levend licht en glinstering.
- **1.1**: natuurlijke stemmen Pim en Nathalie in de Mac-app.

## Licenties

De app zelf is niet openbaar (`UNLICENSED`). `stem.js` gebruikt sherpa-onnx (Apache-2.0), espeak-ng (GPL-3.0-or-later) en ONNX Runtime (MIT); zie `mac/voices/LICENSES/`. De fonts vallen onder de SIL Open Font License (zie `mac/web/fonts/`).
