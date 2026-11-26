# Jury — ontwerpstap 3c: overige interacties

Datum: 2026-11-26 · Jury: ux-jury, met spec-oordeel van de spec-analist; de a11y-check heeft de
jury zelf gedaan · Beoordeeld: geanonimiseerde kopieën Ontwerp 1, 2 en 3 (`index.html`, `kaart.md`,
`rationale.md`). Niet gekeken in `variant-*`. De nieuwe stijl (ADR 0031) zit nog niet in de
prototypes; beoordeeld zijn structuur en gedrag, niet de kleuren.

## Werkwijze

- **Zes paden uit de brief**, in headless **Chromium en WebKit** (Playwright 1.65.1):
  1. slider 0–100, stap 5, met een juiste waarde;
  2. audio met hoogstens 2 keer afspelen en ondertitels;
  3. drawing op een plattegrond, door een mens beoordeeld;
  4. upload van een PDF;
  5. end attempt "Show hint" in een adaptief item;
  6. een bestaande PCI openen, een instelling wijzigen en opslaan.

  Na elke stap zijn de focus en `role=status` gelogd. Het invoegen ging via een klik op *Insert
  question*, de rest met het toetsenbord. Bij pad 6 is los gecontroleerd dat de PCI-instellingen met
  alleen het toetsenbord te bereiken zijn. Alle paden geven in beide engines byte-gelijke XML.
- **Zeldzame opties zelf gezet** en in de XML gecontroleerd:
  - slider: bereik, `step-label`, `orientation`, `reverse`, beginwaarde;
  - media: `autostart`, `min-plays`/`max-plays`, `loop`, `coords`, spelerknoppen, tracks;
  - upload: meerdere typen en een eigen MIME-type;
  - beoordeling: instructies en maximum;
  - end attempt: `count-attempt`;
  - PCI: instelling, configuratie, ADR 0010-omzetting.
- **XML**: 38 bestanden uit beide engines, alle **geldig** in `spec/tools/validate.mjs` (libxml2) en
  `validate-xerces.mjs`.
- **PCI lossless**: het origineel uit elk prototype (`PCI_XML`, `PCI_SOURCE`, `PCI_SAMPLE`) is met
  C14N 2.0 (met commentaar) vergeleken met:
  - het geopende en ongewijzigd teruggeschreven item;
  - het opgeslagen item na de wijziging.
- **axe-core 4.14** in elke eindtoestand en vlak voor het opslaan, in beide engines. Focus op
  `body` na elke stap, ook na muisklikken.
- **Spec-oordeel** van de spec-analist (uit de serializers). Hieronder samengevat en verwerkt.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/) (`ontwerp-n-<pad>.png`).

## De drie richtingen

| | Ontwerp 1 "Wat de leerling inlevert, en wie het nakijkt" | Ontwerp 2 "De zin is het formulier" | Ontwerp 3 "Elk object zegt wat de editor weet" |
|---|---|---|---|
| Kern | Vaste opbrengstregel onder elk object ("Students hand in … · scored …"); instellingen in Properties | Onder elk object **één zin met velden** ("Students can play this [at most] [2] times …"); rijen voor ondertitels, typen en PCI-instellingen | 3a-anatomie: object zoals de leerling het ziet, voetregel met wat het vastlegt en wie beoordeelt |
| Slider-sleutel | Op de schuif, Ctrl+Enter; "Also accept ±" | Op de schuif of in de zin; "counts: only that value / a range" | Op de schuif, Ctrl+Enter; *One value / A range* |
| Extern scoren | Altijd `SCORE_<rid>` | `SCORE` als niets anders scoort, anders `SCORE_<rid>` | `external-scored` op `SCORE` zelf |
| Hintknop | Popover; maakt het item in één stap adaptief | In de zin; "Let students try again (adaptive item)" als **aparte knop** | Popover; maakt het item in één stap adaptief |
| PCI | Dichte doos op het vel, paneel buiten het vel (model C), diff bij opslaan | Kaart met instellingen als rijen, wijzigingen gemeld bij opslaan | Atoom met alles wat de module krijgt; bewerken in Properties; ADR 0010-knop |

## Wat ik tegenkwam

### Volledigheid (familie 4)

| Optie | 1 | 2 | 3 |
|---|---|---|---|
| Slider: grenzen, stap, `step-label`, `orientation`, `reverse` | ja | ja | ja |
| Slider: **beginwaarde** (default-value) | **nee** (bewust; "in Structure") | ja | ja |
| Media: `autostart`, `min-`/`max-plays`, `loop`, `coords` | ja | ja | ja |
| Media: **`object`** als drager | **nee** | ja | ja |
| Media: **`data-qti-media-player-*`** | **nee** (alleen vrije data-attributen) | controls ja, `pause-*` nee | alle |
| Tracks (`kind`, `srclang`, `label`, `default`) | ja | ja | **geen `label`** (wijkt af van ADR 0024) |
| Drawing: achtergrond **`picture`/`object`** | **alleen `img`** | ja | **alleen `img`** |
| Upload: `type` (lijst) | ja | ja | ja |
| End attempt: `title`, `count-attempt` | ja | ja | ja |
| Custom: lezen en ongewijzigd bewaren | ja | ja | ja |
| PCI: type, `module`, modules en configuraties, markup, variabelen, stylesheet | ja | ja | ja |

Ontwerp 2 is het volledigst; alleen de twijfelachtige `pause-*`-vocabulaire ontbreekt. Ontwerp 3
mist `picture`/`object` bij drawing en `label` op track. Ontwerp 1 mist vier dingen: de
beginwaarde, media-`object`, de spelervocabulaire en `picture`/`object` bij drawing.

### Geldigheid en spec-juistheid (zelf gecontroleerd en door de spec-analist)

| Toets | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| XSD na alle paden, beide engines | geldig | geldig | geldig |
| Slider ±5 / bereik | `qti-and(gte 60, lte 70)`, sleutel 65 | `gte`/`lte` | `gte`/`lte`, maar **geen correct-response** bij een bereik (AUTH-01, geen oplossing) |
| Alleen een tekening (niets anders scoort) | `SCORE_RESPONSE` human; **SCORE zonder RP en zonder `external-scored`** (AUTH-05; een toetstotaal over SCORE mist de punten) | **SCORE zelf** `external-scored="human" normal-maximum="2"` (IG-voorbeeld) | SCORE human, goed in dit geval |
| Gemengd (automatisch + mens) | SCORE automatisch + `SCORE_<rid>` | SCORE automatisch + `SCORE_<rid>` | **SCORE human én door de RP opgeteld**: dat kan niet tegelijk |
| Adaptief hint-item: `completionStatus` | **gezet** ("completed" bij een gewone inzending) | **ontbreekt**: de cyclus eindigt niet (info §2.2.2.3) | **ontbreekt** |
| Adaptief hint-item: SCORE | absoluut gezet (1/0) | — (geen andere vraag) | **SCORE := SCORE + 1 zonder nulzetting**: loopt per inzending op |
| Rubric voor de beoordelaar | `use="scoring" view="scorer"` | `use="scoring" view="scorer"` | `use="instructions" view="scorer"` (geldig, maar "scoring" is bedoeld) |
| ADR 0029-vorm (nulzetting, MAXSCORE) | nee | nee | nee |
| Eén interactie (`RESPONSE`, geen feedback) | eigen regels in plaats van de template (ADR 0029 §1) | geen RP-regel getoond tot er een sleutel is; daarna eigen regels | eigen regels |

### PCI: lossless (C14N)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Geopend en ongewijzigd teruggeschreven | **byte-gelijk** (dus ook C14N) | **byte-gelijk** | C14N-gelijk |
| Na de wijziging | C14N-verschil: alleen `data-columns` 2→3 | alleen `data-dimension1_initial` 3→4 | alleen `data-columns` 4→6 en `fallback-` → `secondary-configuration` (na klik, ADR 0010) |
| Commentaar, vreemde namespaces, oude `qti-custom-interaction` | behouden | behouden | behouden |
| Wat de auteur bij opslaan ziet | dialoog met diff: "1 line changes; the other 43 lines stay exactly as they were" | statusmelding: "1 change (data-dimension1_initial: 3 → 4). Everything else …" | statusmelding met de wijzigingen |
| Modulebestanden | status per bestand: *in the package / from the internet / not in the package* | namen van de modules | modules en paden in Properties |

Alle drie zijn lossless; ze bewaren het DOM en wijzigen ter plekke. Ontwerp 1 maakt dat het best
zichtbaar.

### Toetsenbord, focus en axe

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Slider met het toetsenbord | Enter op het object, dan Home + 13× → + Ctrl+Enter | Tab door de zin; **Enter** bevestigt een veld | Tab naar de schuif, pijltjes, Ctrl+Enter |
| Focus op `body` | **ja, na een klik op een documenttab** en na een klik in het geïmporteerde vel (beide engines) | nooit | nooit |
| Andere focusfout | — | **Tab na het wijzigen van een veld in de zin zet de focus op het object**, en de volgende Tab gaat naar de prompt: de auteur verliest zijn plek. Beide engines. Met Enter gaat het goed. | — |
| axe | **serious**: `aria-prohibited-attr` op de lege prompt (`.prompt`), in elke editor, beide engines | schoon | schoon |
| `role=status` | één | één (statusbalk + live, zelfde tekst) | één |

### Leerbaarheid

- **Ontwerp 1**:
  - De vaste regel "Students hand in: one whole number from 0 to 100 · scored automatically"
    beantwoordt bij elk object de twee vragen van een docent.
  - De scoringskeuze *Automatically / By a person / By another system / Not scored* is overal
    gelijk.
  - Instellingen staan alleen in Properties. Op het vel zie je ze niet, behalve in de feitenregel.
- **Ontwerp 2**:
  - De zin maakt zichtbaar wat er gebeurt, en een collega leest hem zonder Properties te openen.
  - Ondertitels als rijen met *Shown by default* zijn 3a-achtig.
  - Het object wordt wel hoog (audio: speler, tracks, bestanden, zin).
- **Ontwerp 3**:
  - Ligt het dichtst bij de 3a-anatomie.
  - Het verschil tussen "wat het vastlegt" en "wie het beoordeelt" is helder.
  - De keuze *A range* op het vel is direct.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 4 | 4 |
| Efficiëntie (2×) | 4 | 4 | 4 |
| Volledigheid (3×) | 3 | 5 | 4 |
| Consistentie (2×) | 4 | 4 | 3 |
| Foutpreventie (2×) | 3 | 3 | 2 |
| Toegankelijkheid (2×) | 3 | 3 | 4 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **53** | **59** | **54** |

Per criterium één zin bewijs:

- **Leerbaarheid.** Alle drie zeggen per object wat het oplevert en wie scoort:
  - 1 in een vaste regel;
  - 2 in een zin met velden;
  - 3 in de voetregel.
- **Efficiëntie.** Het slider-pad kost 11–23 toetsen. De upload-typen gaan in 2 met een menu, in 1 en 3
  met vinkjes. De PCI-instelling is overal met 1–3 handelingen te wijzigen.
- **Volledigheid.**
  - 1: beginwaarde, media-`object`, spelervocabulaire en `picture`/`object` bij drawing ontbreken.
  - 2: alles behalve `pause-*`.
  - 3: drawing alleen `img`, en track zonder `label`.
- **Consistentie.**
  - 1: model C voor de PCI, zoals de picture editor van 3b.
  - 2: de zin wijkt af van de 3a-voetregel, maar de rijen en de sleutelknop zijn 3a.
  - 3: 3a-anatomie, maar track-`label` gaat tegen ADR 0024 in, en AUTH-12 heet "Warning" in plaats
    van note.
- **Foutpreventie.**
  - 1: alleen deze hint-RP is spec-correct, maar SCORE blijft zonder berekening (AUTH-05).
  - 2: extern scoren is precies goed, maar de hint-RP mist `completionStatus` en nulzetting.
  - 3: drie fouten: SCORE tegelijk extern en uit de RP, bereik zonder sleutel, en dezelfde
    hint-RP-fouten als 2.
- **Toegankelijkheid.**
  - 1: axe-serious op de lege prompt, en focus op `body` na een tab-klik.
  - 2: de focus springt na Tab uit de zin naar het object.
  - 3: schoon.
- **Uitstraling.** Gelijk; de nieuwe stijl zit er nog niet in.

## Advies

**Winnaar: Ontwerp 2** ("De zin is het formulier"), 59. **Nummer twee: Ontwerp 3** ("Elk object zegt
wat de editor weet"), 54. Ontwerp 1 volgt met 53, maar levert de beste hint-RP en het beste
PCI-paneel.

Ontwerp 2 is het enige dat (bijna) elke optie van familie 4 in de XML zet. Na de les van 3b weegt
dat zwaar. Het doet externe scoring precies zoals de spec-analist en ADR 0029 §5 het willen, en het
maakt gedrag zichtbaar op het vel. Zijn fouten zijn te herstellen:
- de hint-RP (overnemen uit 1);
- de Tab-fout in de zin;
- de ADR 0029-vorm.

### Overnemen in Ontwerp 2

Uit **Ontwerp 1**:
1. **De adaptieve hint-RP**: FEEDBACK := NOHINT; bij de knop HINT, anders nakijken met **absolute**
   SCORE (of nulzetting + optellen volgens ADR 0029) en `completionStatus` := "completed".
2. **Het PCI-opslaan met diff-dialoog** ("1 line changes; the other 43 lines stay exactly as they
   were") en de **round-trip-controle bij openen** ("opened and written back unchanged").
3. **De modulebestanden met status** (*in the package / from the internet / not in the package*),
   met een waarschuwing bij een bestand van internet.
4. **Eén scoringskeuze** met dezelfde vier woorden bij alle soorten (*Automatically / By a person /
   By another system / Not scored*). In de zin van ontwerp 2 wordt dat het keuzeveld "scored by
   [ ]".
5. De **feitenregel in de `aria-label`** van het object, zodat een schermlezer hem bij het bereiken
   hoort.

Uit **Ontwerp 3**:
1. **Alle `data-qti-media-player-*`-velden** (controls en pauzes) in *Look*.
2. **De ADR 0010-knop** *Change into secondary-configuration* in Properties en Problems, met
   expliciete bevestiging (ontwerp 2 heeft hernoemen via F8; maak er één gedrag van).
3. **De markup als inerte voorvertoning** in de PCI-kaart ("shown, not run").
4. *A range* als directe keuze **op de slider** (twee duimen), naast het keuzeveld in de zin.

### Herstellen in Ontwerp 2

1. Hint-RP: `completionStatus` en nulzetting (zie boven).
2. **Tab na een gewijzigd veld in de zin**: de focus gaat naar het volgende veld, niet naar het
   object. Het prototype bouwt het vel opnieuw op; in de bouw blijven de velden staan (R1).
3. **ADR 0029-vorm**: nulzetting, MAXSCORE/`normal-maximum`, en de template als er precies één
   interactie is.
4. **De hintknop inline in de zin** (end attempt is een inline element), zoals 1 en 3. Nu staat hij op
   een eigen regel.
5. `pause-*` toevoegen (zie 3).

## Beslispunten

### 1. Externe scoring: eigen outcome of SCORE zelf?

**Besluit (advies): de keuze van ontwerp 2, gelijk aan ADR 0029 §5.**
- **Scoort niets anders in het item**: SCORE zelf krijgt `external-scored="human"` (of
  `externalMachine`) en `normal-maximum`, zonder RP. Dat is het IG-voorbeeld, en AUTH-05 blijft
  stil.
- **Gemengd**: SCORE is het automatische deel. Elke menselijk gescoorde interactie krijgt een eigen
  `SCORE_<antwoordnaam>` met `external-scored` en `normal-maximum`. Het optellen is outcome
  processing in de toets (stap 4/8). MAXSCORE dekt alleen SCORE.
- **Nooit** `external-scored` op een outcome die de RP ook zet (de fout van ontwerp 3), en nooit een
  SCORE zonder berekening (de fout van ontwerp 1).
- Komt er een automatische vraag bij een item dat alleen extern scoort, dan verhuist de editor de
  externe score naar `SCORE_<rid>`, met een melding. Verdwijnt de laatste automatische vraag, dan
  gaat het terug.
- De zin of Properties toont de naam van de score ("Stored in SCORE" / "its own score:
  SCORE_UPLOAD").

### 2. Juist bereik bij de slider

**Besluit (advies): een regel `qti-and(qti-gte(R, lo), qti-lte(R, hi))` met base-values in het
base-type van de respons, plus een correct-response binnen het bereik.**
- De correct-response is de waarde die de auteur als sleutel zette, anders het midden van het
  bereik. Die is nodig voor de getoonde oplossing en voor AUTH-01 (de fout van ontwerp 3).
- `qti-equal` met tolerantie niet gebruiken: dat werkt alleen bij een symmetrisch bereik en is minder
  breed ondersteund.
- **Zichtbaar**:
  - een **band op de slider** van lo tot hi, met de sleutel als stip erin;
  - in de zin "… [a range] from [80] to [90] counts";
  - in Properties de tekst "A range is a scoring rule (step 4)".
- ADR 0029 krijgt een vierde regelvorm "bereik"; de spec-analist neemt die op.

### 3. Maakt de hintknop het item adaptief in één stap?

**Besluit (advies): ja, in één stap, maar zichtbaar en terug te draaien.**
- Een hint in een niet-adaptief item is nutteloos, want de knop beëindigt de enige poging. Daarom
  zet *Show a hint* in dezelfde transactie de volgende onderdelen:
  - `adaptive="true"`;
  - de declaraties;
  - het feedbackblok;
  - de RP met `completionStatus`.

  Ctrl+Z draait het in één stap terug.
- **Zichtbaar**:
  - de popover toont het vinkje "Students can answer again after the hint (makes the whole item
    adaptive)", standaard aan (ontwerp 1);
  - de melding noemt het gevolg;
  - Properties › Item toont *Adaptive*.
- **Niet stil**: staan er al andere vragen in het item, dan zegt de melding dat die zich nu
  adaptief gedragen ("outcomes are no longer reset between tries"). De RP van die vragen wordt
  adaptief-veilig: nulzetting vooraf, of absoluut zetten.
- De aparte knop van ontwerp 2 ("Let students try again") blijft voor de keuze *Finish the
  question*, waar adaptief niet nodig is.

### 4. De PCI-weergave

**Besluit (advies): een eerlijk atoom met formulier (model C), niet meer.**
- Op het vel een kaart met:
  - type (leesbaar);
  - modules met hun status;
  - instellingen;
  - de inerte voorvertoning van de markup;
  - "the module draws it; Try it runs it in the player".
- Een paneel of Properties met de **instellingen als rijen** (naam/waarde, type geraden zoals in
  ontwerp 1, met "was 2"-markering), en daarnaast:
  - modules en configuraties;
  - markup (alleen well-formed);
  - variabelen (PCI-01/02/03).
- **Lossless als contract**: DOM bewaren en ter plekke wijzigen. Toetsen met C14N (de
  round-trip-test in `packages/conformance`).
  - Bij openen een controle "written back unchanged".
  - Bij opslaan een lijst van wat verandert (de diff van ontwerp 1).
  - Een `fallback-configuration` wordt alleen na bevestiging omgezet (ADR 0010).
- **Geen** module in een sandbox op het vel. Dat breekt het schermlezermodel en de focusregels
  (`vlak.md` §5). Uitvoeren hoort in Try it/Preview via de player.
- Behouden (spec-analist), ook als de editor het niet toont:
  - alle attributen;
  - `qti-interaction-modules`;
  - markup met `template`-elementen en vreemde namespaces;
  - variabelen;
  - `qti-stylesheet`;
  - `qti-catalog-info`;
  - `qti-prompt`;
  - de response-declaratie;
  - de modulebestanden in het pakket.

### 5. De zin met velden tegenover losse velden: leerbaarheid tegenover i18n

**Besluit (advies): de zin houden, onder vaste i18n-regels. Properties blijft de volledige,
gelabelde vorm.**
- De zin is het sterkste leerbaarheidsargument van ontwerp 2: gedrag staat leesbaar op het vel.
- **i18n-regels**:
  - één sleutel per hele zin, met **benoemde plaatshouders** voor de velden (`{howOften}`,
    `{maxPlays}`), gerenderd met component-interpolatie (react-i18next `Trans`);
  - nooit zinsdelen aan elkaar plakken;
  - per sleutel een vertaalcommentaar met de betekenis van elk veld;
  - een vertaler mag de volgorde van de velden wijzigen; de tabvolgorde volgt de getoonde volgorde.
- **Grens**: hoogstens zes velden per zin. Zeldzame opties staan alleen in Properties.
- Elk veld heeft een eigen `aria-label`, zodat een schermlezer het veld los kan noemen.
- **Terugval**: wordt een zin in een taal onleesbaar (lange samenstellingen, andere grammatica), dan
  mag die locale de zin per interactie vervangen door de labels uit Properties. Dat is één vlag per
  sleutel en geen ander ontwerp.

## Bewust niet gedaan

- Geen echte schermlezer, Firefox of echte audio/PCI-player.
- Try it alleen gezien bij select point en media (zie screenshots), niet per pad volledig
  doorgespeeld.
- Toetsaanslagen niet over alle paden geteld; alleen het slider-pad, als indicatie.
