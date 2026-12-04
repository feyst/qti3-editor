# Variant B (stap 11): Print Preview en de spellingcontrole, zoals in Word

Prototype: [index.html](index.html). Kaart van alle opties: [kaart.md](kaart.md). Bron en tests:
[bron/](bron/).

## Het idee in één zin

Een vraag proberen werkt zoals **Afdrukvoorbeeld** in Word, en een vraag controleren werkt zoals de
**spellingcontrole**.

Afdrukvoorbeeld:
- Ctrl+F2 vult het hele venster.
- Links staan de instellingen, in het midden staat de echte pagina in de echte player.
- Rechts staat wat er gebeurde.
- Esc gaat terug.

Spellingcontrole:
- Fouten zijn kronkels op het vel.
- De lijst staat in de dock (F7).
- F8 springt naar de volgende fout.
- Oplossingen werken als suggesties.

## Voor wie

De docent die een vraag heeft gemaakt en wil weten of die werkt zoals bedoeld. Die docent kent uit
Word:
- **Afdrukvoorbeeld**: kijken hoe het eruitziet zonder per ongeluk iets te veranderen, met de instellingen ernaast;
- **rode en groene kronkels**, rechtsklikken voor een suggestie, *Negeren*, F7 voor de lijst;
- **Verborgen tekst tonen** (¶, Ctrl+Shift+8);
- **opmerkingen in de marge** (ballonnen) bij *Markeringen weergeven*.

Elk van die vier heeft hier dezelfde rol.

De docent hoeft niet te weten wat item session control, `completionStatus`, PNP of een catalog
is. De QTI-naam staat klein en grijs achter elke instelling (*QTI names*), voor de constructeur die
hem zoekt. Diezelfde constructeur vindt onder *What happened* elke RP-regel met de tak die liep.

## Waarom zo

**Proberen is een aparte toestand, geen paneel naast het bewerken.** In Word bewerk je niet in
Afdrukvoorbeeld, en dat is hier de bedoeling: zo verwart de docent een proefantwoord nooit met de
inhoud van de vraag. Het hele venster gaat ervoor op. Dat geeft de player de ruimte, en het
beantwoordt de vraag "is dit wat de leerling ziet?" ondubbelzinnig. De instellingen staan links in
één kolom, in de volgorde waarin een docent erover nadenkt:
- wie de leerling is;
- hoeveel pogingen;
- wat er na afloop gebeurt;
- welke antwoorden geldig zijn;
- de volgorde;
- de waarden;
- wie kijkt.

Wat zelden nodig is (*allow-skipping*, contextvariabelen, tijd) zit achter *More settings…*. Het
gewone pad heeft niets in te stellen: ADR 0015 zet feedback, review en de juiste antwoorden al aan.

**"What happened" spreekt eerst gewone taal.**
- Bovenaan staat het resultaat: de score en of de vraag klaar is ("finished", "not finished").
- Daaronder staat per feedbackblok "shown" of "not shown", met de reden in één zin.
- Pas daaronder volgen de regels, met hun uitkomst in de notatie van ADR 0034, en de pogingen.

De docent die alleen wil weten waarom de feedback wegbleef, leest één zin. De constructeur klapt de
details open.

**Verborgen feedback is verborgen tekst.** *Show hidden* (¶) toont elk blok dat de leerling nu niet
ziet, gestippeld en met "Hidden ·", zoals Word verborgen tekst toont. Zo controleert de docent alle
feedback zonder alle antwoorden af te gaan.

**PNP als ballonnen in de marge.** Met *Student: Has it read aloud* verschijnt naast de tekst wat er
wordt voorgelezen, en wat niet ("Not read aloud: (Figure 2)"). *Uses a glossary* toont de
woordenlijst. De vraag zelf verandert niet; de toelichting staat ernaast, zoals een opmerking in
Word. De teksten komen uit `readAs` (ADR 0043), dus de ballon zegt wat een player volgens het model
leest, niet wat het prototype ervan maakt.

**Eén lijst, drie lagen, één gebaar.** XSD, de regelcatalogus en wat pas bij proberen blijkt staan
in één lijst, en F8 loopt er in documentvolgorde doorheen (ADR 0005). Twee dingen houden de lijst
overzichtelijk:
- Een melding die statisch én bij proberen gevonden wordt (FB-01), verschijnt één keer, met de proefuitkomst erbij.
- Upgrades van 3.0.0 zijn een eigen soort met een eigen filter, want ze vragen geen werk (ADR 0006).

De rijen voor *When tried* zeggen met welke voorbeeldleerlingen geprobeerd is ("4 tries: right
answer, no answer, …"). Zo weet de docent wat "nooit" betekent.

**De kronkel zit waar het probleem zit.**
- Een melding over een keuze kronkelt die keuze.
- Een melding over de scoring kronkelt "rule n" in de scorebalk.
- Een melding over de hele vraag kronkelt de kop.

*Show on the page* en F8 zetten de cursor erop. Wie het vel leest, ziet de problemen zonder de lijst
open te hebben.

**Oplossingen zijn suggesties met hun gevolg erbij.** Na *Move rule 2 after rule 3* zegt de
statusregel wat er veranderde, en de focus gaat naar de volgende melding. Ctrl+Z draait het terug.
Waar een oplossing een keuze van de docent vraagt (een plaatje beschrijven), opent een kleine
dialoog. Een error heeft geen *Ignore*: opslaan mag wel (ADR 0022), maar wegpoetsen niet.

**Templatewaarden: trekken en vastzetten in een tabel.**
- *Draw again* (F9) trekt nieuwe waarden. *Draws so far* bewaart de vorige, zodat vijf keer trekken iets laat zien.
- Een slot zet een waarde vast; daarna kun je die waarde ook typen.
- Is de constraint na 100 pogingen niet waar, dan zegt het blok welke voorwaarde faalt en welke vastgezette waarde dat veroorzaakt (PREV-01, ADR 0014).

**Geldig antwoord: de melding van de leerling, met de regel eronder.** Bij *Only valid answers*
toetst `checkResponses` vóór het indienen, en de poging telt niet. Onder de player staat wat de
leerling ziet. Bij een eigen melding van de auteur staat de regel er klein achter. Zonder eigen
melding staat er dat de player zijn eigen woorden kiest, zodat de docent ziet dat hij er zelf een
kan schrijven.

**Eén player, en dat staat er.** Onder de player staat dat het één player is en dat andere players
het anders kunnen tonen. De score komt altijd van onze engine (ADR 0015 open punt 3). Rekent de
player anders, dan verschijnt *Players can differ* met beide getallen.

## Wat het opoffert

- **Bewerken en proberen tegelijk kan niet.** Wie een feedbacktekst wil verbeteren terwijl een
  poging openstaat, moet terug (Esc). De proefsessie blijft per vraag bewaard tot de vraag
  verandert; daarna begint proberen opnieuw. Een zijpaneel met een live preview zou dat wisselen besparen,
  maar dan zit de player krap, en is minder duidelijk wat de leerling ziet.
- **Het hele venster gaat op aan proberen.** Op een klein scherm ziet de docent de kolom met
  instellingen en *What happened* niet tegelijk met een brede vraag. Beide zijpanelen zijn smal, maar
  ze kosten ruimte.
- **Kronkels zijn alleen een hint.** Een docent die Word-kronkels gewend is te negeren, negeert ze
  hier misschien ook. Daarom telt het boekje in de statusbalk de errors apart, en zegt opslaan
  hoeveel er nog zijn.
- **Voorbeeldleerlingen zijn een keuze van het prototype.** *When tried* betekent "met deze
  antwoorden", niet "met alle antwoorden". Bij open vragen kan een signaal dus ontbreken.
- **Geen toetspreview.** Een toets proberen (navigatie, tijd, outcome processing) komt later
  (ADR 0015 open punt 2). Dat werkt dan als Afdrukvoorbeeld van een heel document.

## Bevindingen

Voor de lead, om te verdelen:
1. **`qti-components` toont `qti-catalog-info` als gewone tekst.** De preview verbergt die met een
   eigen stylesheet in de shadow root. Voor `preview-citolab` en de conformance-tester.
2. **`qti-components` geeft de `aria-label` van een text entry niet door aan het invoerveld.** De
   preview kopieert hem. Zelfde adres.
3. **Contrast van de knop van `qti-end-attempt-interaction`.** Axe meldde het één keer in het
   prototype, in WebKit in donker. Met een minimaal item is het niet te reproduceren, dus het is geen
   issue. De preview zet `::part(button)` toch op de tokens. Zie de *Adapter notes* in
   [citolab-issues.md](../citolab-issues.md).
4. **`completionStatus` verschilt.** Na een niet-adaptieve poging zegt `qti-components` *incomplete*,
   onze engine *unknown*, en `info§2.2.1` steunt *unknown*. Dit is een kandidaat voor de lijst
   "players kunnen verschillen" (conformance-tester).
5. **`map-response` op NULL geeft een NULL-score.** Op Bees 2 levert dat PREV-02 op ("With no answer
   the score is empty"), en de player rekent 0. De preview meldt *Players can differ* niet zolang
   alleen NULL tegenover 0 staat. Dat hoort de spec-analist te bevestigen.
6. **Schudden doet de aanroeper.** Zonder `shuffleInteractions(seed)` wordt nooit geschud. Bij
   Bees 1 gaf seed 1 de oorspronkelijke volgorde, maar dat geldt alleen voor dat item. Een adapter-notitie, geen issue (zie
   [citolab-issues.md](../citolab-issues.md)).
7. **"Lock values" heeft geen modelfunctie.** Het prototype voegt op een kopie een extra
   `qti-template-constraint` per vastgezette waarde toe. `createItemSession` stopt dan na 100
   pogingen, en `previewSignals` geeft PREV-01. Een `lockTemplateValues` in `qti-model` (model-dev)
   zou die kopie overbodig maken.
8. **De tekstinvoer van de player slikt elke toets.** Geen `keydown` bereikt de bubble-fase van
   `window`, ook Tab, Esc, Ctrl+Enter en F8 niet. De preview luistert daarom in de capture-fase. Dat moet
   de app ook doen (frontend). Waarschijnlijk is dit opzet van de player; het staat als
   adapter-notitie in [citolab-issues.md](../citolab-issues.md).

## QTI-paragrafen

- `info§2.2.1` (levenscyclus van de itemsessie)
- `info§2.5` (response processing, outcomes terug naar default)
- `info§2.7.3` (adaptieve items)
- `info§2.11.3.2` (template constraint)
- `info§5.49`, `§5.52` en `§5.93` (feedback block/inline/modal, `show-hide`)
- `info§5.150` (end attempt)
- `info§7.19` (item session control, met `§7.19.7` `validate-responses`)
- `impl§4–5`

ADR's: 0001, 0005, 0006, 0007, 0012, 0014, 0015, 0022, 0033, 0034, 0042, 0043, 0045.

## Hoe getest

- **Paden:** `bron/paths.mjs` in Chromium en WebKit, elk 86 controles en 0 fouten. Het script dekt:
  - de zes paden;
  - het adaptieve item met hintknop;
  - de scorerweergave en *Show hidden*;
  - undo en *Ignore*;
  - het filter *Updates*;
  - 200 vragen, met *Try every question now*, opslaan en F6.
- **XSD:** de 12 opgeslagen items (6 per engine, waaronder Bees 6 volledig hersteld) zijn geldig met
  `spec/tools/validate.mjs` (libxml2) en met `validate-xerces.mjs`: 12 geldig, 0 ongeldig.
- **Toegankelijkheid:** `bron/axe.mjs` op 17 toestanden, in licht en donker, met de player erbij. In
  Chromium en WebKit schoon (34 toestanden per engine).
- **Toetsenbord:** elk pad is met het toetsenbord te doen (F8, F7, F6, F9, Ctrl+F2, Ctrl+Enter, Esc,
  Ctrl+Shift+8, Ctrl+S, Ctrl+Z). `prefers-reduced-motion` en `forced-colors` zijn gedekt in de CSS.
- **Bron:** scoring, template processing, validatie, preview-signalen, geldig antwoord en `readAs`
  komen uit `packages/qti-model` via `engine.js`. Het prototype rekent zelf niets uit. Het kiest
  alleen de voorbeeldleerlingen en maakt de kopie voor *Lock values*.
