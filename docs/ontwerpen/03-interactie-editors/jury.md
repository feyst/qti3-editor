# Jury — ontwerpstap 3a: interactie-editors (patroon, keuze en tekst)

Datum: 2026-11-26 · Jury: ux-jury, met advies van spec-analist en toegankelijkheid ·
Beoordeeld: geanonimiseerde kopieën Ontwerp 1, 2 en 3 (`index.html`, `kaart.md`, `rationale.md`).

## Werkwijze

- De paden uit de brief in headless **Chromium en WebKit 27.2** (Playwright), deels met
  alleen het toetsenbord, met na elke stap focus en `role=status`-melding gelogd:
  - meerkeuze met twee juiste antwoorden;
  - match;
  - gap match vanuit een geselecteerd woord;
  - text entry met twee antwoorden;
  - wisselen van soort;
  - een lege gap match en een nieuwe match uit de galerij.

  In WebKit liepen dezelfde kernpaden zonder verschil of fouten.
- De XML-weergave is gevalideerd met `spec/tools/validate.mjs` (libxml2) en
  `validate-xerces.mjs`.
  - Ontwerp 1: het hele item na alle acht paden (knop "Fill in all eight").
  - Ontwerp 2: een text entry, en losse inserties uit de galerij.
  - Ontwerp 3: de XML-weergave toont alleen het geselecteerde object, met een ingekorte
    root. Ik heb de root aangevuld en het fragment daarna gevalideerd.
- Kort oordeel van de spec-analist en een a11y-check van toegankelijkheid; beide zijn
  hieronder verwerkt.
- Getoetst aan ADR 0012, 0013, 0016, 0019 en 0020, en aan `schermlezer-spike.md`.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/). Niet gekeken in `variant-*`.

## De drie richtingen

| | Ontwerp 1 "Build · Answer key · Try it" | Ontwerp 2 "Het antwoord staat op het vel" | Ontwerp 3 "Antwoord het zelf" |
|---|---|---|---|
| Juiste antwoord | **Aparte stand** *Answer key* (F2): je beantwoordt de vraag zelf. In Build is de sleutel alleen te lezen. | **Op de plek zelf**: *Mark correct* op de rij (Alt+Enter); bij order is de volgorde op het vel de sleutel; bij match een parenraster; bij gap/dropdown/answer box is het geselecteerde woord het antwoord. | **Aparte stand** *Answer key* (Alt+K, knop in de werkbalk, tabje, link in Properties), plus "volgorde = wat je typt" en "geselecteerd woord = antwoord". |
| Cloze-vragen | Zin in een gap-match-object typen, woord selecteren, Ctrl+G | Woord selecteren → *Make gap / dropdown / answer box* | Woord selecteren → *Gap / Dropdown / Text box / Selectable* in de contextgroep |
| Proberen | Stand *Try it* (F2) | *Try it* klapt het object om, met *Fill in the correct answer* | Stand *Try it* met score en de regel erbij |
| Wisselen van soort | Dialoog Stays / Changes / Does not fit, alleen choice ↔ order (de rest met reden) | Dialoog met tabel *What / After the change / Why*, alle doelen | Dialoog Kept / Changed / Not possible, het rijkst (ook choice→inline, match↔associate) |
| Grenzen | "Students may pick" + gekoppeld bereik; grenzen gaan automatisch omhoog als de sleutel dat nodig heeft, met melding | One / Up to… / Any number; bij een tweede juiste antwoord de vraag "let students pick up to 2" of "replace" | One / Several + at least/at most; een derde vinkje boven "at most 2" geweigerd met reden |

## Wat ik tegenkwam

### Het juiste antwoord aanwijzen (leerbaarheid)

- **Ontwerp 2** vraagt het minst om uitleg. Naast elk antwoord staat *Mark correct*, Properties
  toont dezelfde sleutel als vinkjes ("Same as Mark correct on the page"), en de voetregel zegt
  "1 correct · students pick one". Bij match staat het raster *Correct pairs* direct onder de
  lijsten, met "Mark the correct pairs in the grid" als waarschuwing zolang het leeg is.
- **Ontwerp 3** maakt de stand overal vindbaar:
  - een tabje *No answer key* in amber;
  - de knop *Answer key* in de contextgroep;
  - in Properties "Not set yet · Open the answer key (Alt+K)".

  Een docent die *Mark correct* zoekt, moet eerst begrijpen dat de sleutel een eigen stand is.
- **Ontwerp 1**: de stand zit in een tablist rechtsboven het object, en in Build staat
  "No answer key yet · Set the answer key". Er is geen gebaar op de rij. Dat er geen sneltoets
  buiten de stand is, is volgens toegankelijkheid de grootste blokkade.

### Geldigheid: wat ik zelf in de XML vond

| Toets | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Hele item na acht paden | **XSD-geldig** (libxml2 en Xerces); geen response processing ("step 4") | n.v.t. (geen vulknop). Text entry + RP: **geldig** in beide validators. | n.v.t. (XML per object); gap-match-fragment **geldig** |
| **Lege gap match** (galerij, zonder woord) | `<qti-gap-match-interaction><p></p></…>`: **ongeldig** in beide validators | idem: **ongeldig** in beide validators | **Kan niet ontstaan**: "Fill the gaps" vraagt eerst een geselecteerd woord |
| Nieuwe match 2 × 3 | `max-associations="1"`, single, rijen 1 / kolommen 0 | `max-associations="0"`, multiple, alle items `match-max="1"` | `max-associations="2"` (= rijen), multiple, alle items `match-max="1"`. Bij een derde rij bleef het "up to 2". |
| ADR 0020 §2 (rijen 1, kolommen 0, max = rijen) | max wijkt af | max en kolommen wijken af | kolommen wijken af; volgen van het aantal rijen werkt niet |
| Text entry met 2 antwoorden | correct-response = eerste + mapping per antwoord ✓ | idem + eigen RP met `qti-map-response` ✓ | idem ✓ (maar bij **één** antwoord met "Ignore capitals" geen mapping: scoort dan hoofdlettergevoelig, spec-analist) |
| Inline choice `required` + `min-choices` (ADR 0020 §1) | alleen `required` | alleen `required` (bewust) | vinkje niet gekoppeld, schrijft geen van beide |

Wat me opviel:

- De lege gap match is in Ontwerp 1 en 2 met één klik te maken. Dat botst rechtstreeks met
  ADR 0013: het model is altijd XSD-geldig.
- Geen ontwerp zegt wat er gebeurt als de laatste gap of het laatste woord verdwijnt
  (spec-analist).
- De match-standaarden wijken bij alle drie af van ADR 0020. Ze zijn wel makkelijk recht te
  zetten.

### Wisselen van soort

Alle drie laten vooraf zien wat er gebeurt, en Undo zet alles terug. Bij een wissel van choice
naar order maken alle drie de declaratie ordered en laten ze min/max vallen.

- **Ontwerp 2**: de tabel *What / After the change / Why* is het duidelijkst. Bijvoorbeeld
  "Correct answers (0): not kept — the order you list them in becomes the correct order", en
  "Pick up to 1: dropped — Students order all answers".
- **Ontwerp 3** dekt de meeste soorten (choice→inline: alleen inline-inhoud; match↔associate:
  richting). Na de wissel staat de focus op de nieuwe sleutel.
- **Ontwerp 1** biedt maar drie doelen.

### Spec-analist (samengevat)

- **Volledigheid**: bij alle drie vrijwel volledig voor familie 1–2. Ontwerp 2 is het enige met
  XML inclusief RP die in beide validators geldig is.
- **Ontwerp 1**:
  - inline choice schrijft alleen `required`;
  - match-max begint op 1;
  - de lege gap match is ongeldig;
  - text entry goed.
- **Ontwerp 2**:
  - inline choice schrijft bewust geen `min-choices` (gaat tegen ADR 0020);
  - de kolommen krijgen `match-max` 1;
  - text entry goed. De mapping komt er ook bij één antwoord met *Ignore capitals*, en dat is
    nodig.
  - Eigen RP-regels in plaats van `map_response` zijn juist zodra er meer interacties in één
    item staan. Meegeven aan stap 4.
- **Ontwerp 3**:
  - inline choice is niet gekoppeld;
  - `max-associations` = aantal rijen (goed), maar de kolommen krijgen `match-max` 1;
  - **scoringsfout**: één antwoord met *Ignore capitals* geeft geen mapping;
  - een gap match is nooit leeg (goed);
  - de rijkste wisseltabel.
- **Oordeel**: alle match-defaults en inline-required moeten volgens ADR 0020. Wat er gebeurt
  als de laatste gap of het laatste woord verdwijnt, moet nog worden vastgelegd.

### Toegankelijkheid (samengevat)

Getest met axe, toetsenbordscripts en de toegankelijkheidsboom, zonder echte schermlezer.

- **Bij alle drie**: niets vraagt slepen (2.5.7 gehaald), en bij wisselen van soort valt de
  focus nergens naar `body`.
- **Ontwerp 3 is volgens toegankelijkheid het beste.**
  - Echte radio's en checkboxen met zinvolle namen ("L2 matches R2"), een tabel met kopcellen,
    meldingen met de itemtekst, en de focus na een wissel op de sleutel.
  - Blokkade: in het parenraster gaat Tab per cel, zonder pijltjes (bij 8 × 8 zijn dat 64
    tabstops), en er is geen gebaar op de rij.
- **Ontwerp 2** heeft het beste toetsenbordmodel: Alt+Enter op de rij, en een echt raster met
  pijltjes en Spatie.
  - Blokkade: de meldingen noemen de items niet ("Correct pair:  with ."), de knop heet "Answer
    A is correct" terwijl er "Mark correct" staat (2.5.3), en axe vindt criticals
    (`aria-checked` op gridcell, een select zonder label, `aria-label` op elementen zonder rol).
  - Allemaal klein te herstellen.
- **Ontwerp 1**: het juiste antwoord aanwijzen kan alleen via de stand. In het raster gaat Tab
  per cel. Er zitten tabs binnen een contenteditable object (kwetsbaar volgens de spike), en een
  `h2` heeft `role=textbox`.
- **Advies van toegankelijkheid**: Ontwerp 3 als basis, met het raster met pijltjes en
  Alt+Enter uit Ontwerp 2, en meldingen die altijd de itemtekst noemen.

### Bouwbaarheid als ProseMirror-node-view (`vlak.md`, `schermlezer-spike.md`)

- **Mark correct op de rij** (Ontwerp 2) is precies wat de spike in variant B bewees: een
  knop in een node view met `update()`, `stopEvent` en een vaste naam (R1, R4, R8). De spike
  vraagt daarnaast een sneltoets die niet van Tab afhangt (Safari slaat knoppen over); Alt+Enter
  van Ontwerp 2 is die sneltoets.
- **Het parenraster en de woordenbank** zijn niet-bewerkbare delen van de node view, of het
  object volgt variant C (een atoom met een paneel). De spike noemt match daar zelf als
  kandidaat. Dat geldt voor alle drie.
- **Een stand *Answer key*** (Ontwerp 1 en 3) betekent per object twee renderingen: een
  bewerkbare met `contentDOM`, en de leerlingwidget zonder `contentDOM`. Dat kan, maar een
  node view die zijn `contentDOM` laat verdwijnen terwijl ProseMirror de selectie erin houdt,
  vraagt extra zorg rond selectie en undo. Ontwerp 1 heeft bovendien een tablist binnen het
  bewerkbare object, wat de spike afraadt.

### Patroon voor 3b en 3c

Alle drie geven een geloofwaardige tabel. Een stand *Answer key* is voor grafische
interacties aantrekkelijk, want je klikt de juiste gebieden aan zoals een leerling. Ontwerp 2
doet hetzelfde zonder stand: een gebiedenlijst als rijen met *Mark correct*, de volgorde van
de rijen, en hetzelfde parenraster. Die lijst is ook de toetsenbordweg die elke grafische
interactie toch nodig heeft (zie Ontwerp 1 zelf). Ontwerp 2 schaalt dus even goed, met één
gebaar minder om te leren.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 5 | 4 |
| Efficiëntie (2×) | 4 | 4 | 4 |
| Volledigheid (3×) | 4 | 4 | 4 |
| Consistentie (2×) | 3 | 5 | 4 |
| Foutpreventie (2×) | 2 | 3 | 4 |
| Toegankelijkheid (2×) | 3 | 3 | 4 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **52** | **61** | **60** |

**Ontwerp 1**

- Leerbaarheid 4: één gebaar voor alle soorten ("beantwoord de vraag"), maar de stand moet je
  kennen, en meerkeuze kost een stap extra.
- Efficiëntie 4: F2, Ctrl+G en Alt+Q op de QTI-naam; Tab per cel in het raster.
- Volledigheid 4: kaart compleet, maar wisselen alleen naar drie soorten.
- Consistentie 3: wijkt af van *Mark correct* uit ADR 0012, en heeft een tablist op elk object.
- Foutpreventie 2: de lege gap match is ongeldige XML, `max-associations` 1, en alleen
  `required`; grenzen gaan automatisch omhoog met een melding.
- Toegankelijkheid 3: alleen via de stand, tabs in contenteditable, `h2` als textbox.
- Uitstraling 4: rustig; een tabbalk per object maakt het kader drukker.

**Ontwerp 2**

- Leerbaarheid 5: *Mark correct* op de rij, het raster op het vel, en "selecteer het woord".
  Elk sleutelgebaar staat waar de inhoud staat.
- Efficiëntie 4: Alt+Enter, Enter voor het volgende antwoord, een raster met pijltjes, en
  *Try it* met *Fill in the correct answer*.
- Volledigheid 4: kaart compleet en de enige met geldige XML inclusief RP. Associate en
  hottext zijn schetsen.
- Consistentie 5: volgt ADR 0012 en ADR 0019 (blokmodel één niveau dieper), met één anatomie
  (tabje, rijen, voetregel, vier Properties-secties).
- Foutpreventie 3: gekoppelde grenzen en de vraag "let students pick up to 2", maar de lege gap
  match is ongeldig, en match en inline wijken af van ADR 0020.
- Toegankelijkheid 3: het beste toetsenbord, maar meldingen zonder namen, een knopnaam die niet
  overeenkomt met de tekst, en axe-criticals.
- Uitstraling 4: een object met goot en voetregel is hoger dan wat de leerling ziet.

**Ontwerp 3**

- Leerbaarheid 4: "geselecteerd woord = antwoord" en "volgorde = wat je typt" zijn sterk, en de
  stand is overal aangewezen; toch een stand die je moet leren.
- Efficiëntie 4: Alt+K, Alt+↑/↓ en de contextgroep; Tab per cel.
- Volledigheid 4: kaart compleet en de rijkste wisseltabel, maar de XML-weergave is per object.
- Consistentie 4: dezelfde drie gezichten bij elke soort; wijkt wel af van *Mark correct* op de
  rij.
- Foutpreventie 4: een gap match is nooit leeg, `max-associations` = rijen, en een derde vinkje
  wordt geweigerd. Wel de scoringsfout bij één antwoord, en inline is niet gekoppeld.
- Toegankelijkheid 4: echte controls met goede namen, meldingen met de itemtekst, focus naar de
  sleutel na een wissel.
- Uitstraling 4.

## Advies

**Winnaar: Ontwerp 2 (61). Nummer twee: Ontwerp 3 (60).** Ontwerp 1 eindigt op 52.

Het verschil is klein. De doorslag geeft wat de brief het zwaarst laat wegen:

- **Leerbaarheid.** Het juiste antwoord aanwijzen moet voor elke soort zonder uitleg te vinden
  zijn, en bij Ontwerp 2 staat het gebaar steeds waar de inhoud staat.
- **Consistentie met de schil.** ADR 0012 koos *Mark correct* op de rij.
- **Het patroon schaalt.** Het werkt naar 3b en 3c zonder extra stand.

Toegankelijkheid kiest Ontwerp 3. Ik volg dat niet, omdat de blokkades van Ontwerp 2
benoemingsfouten zijn: lege namen in meldingen, een knopnaam en axe-attributen. Die van
Ontwerp 3 zijn een modelkeuze (er is geen gebaar op de rij). Ontwerp 3 levert wel de beste
foutpreventie en a11y-details, en die nemen we over.

### Overnemen in Ontwerp 2

Uit **Ontwerp 3**:
1. **Een gap match ontstaat nooit leeg**: alleen uit een geselecteerd woord, zie beslispunt 3.
2. **`max-associations` = aantal rijen**, en het volgt het aantal rijen (zie beslispunt 2).
3. **De wisseltabel van Ontwerp 3** (choice→inline met alleen inline-inhoud, match↔associate
   met richting) in de tabelvorm *What / After / Why* van Ontwerp 2. Na de wissel gaat de focus
   naar de nieuwe sleutel ("One, position 1 of 3").
4. **Een derde vinkje boven het maximum** weigeren met reden, als alternatief naast de vraag
   "let students pick up to 2". De vraag blijft het standaardgedrag; weigeren geldt als de auteur
   het maximum zelf heeft vastgezet.
5. **Meldingen met de itemtekst** ("Pair added: Leaf matches Makes glucose. 1 pair.") en een
   tabel met kopcellen in het raster, naast de pijltjesbediening van Ontwerp 2.
6. **De sleutel als leerlingwidget**, maar als *Try it › Fill in the correct answer* en als
   controle in Properties, niet als bewerkstand.

Uit **Ontwerp 1**:
1. **"Answer storage" in gewone taal** ("a set of pairs, row → column"), naast de QTI-namen.
2. **Ctrl+G** als sneltoets voor *Make gap* op een selectie.

Te herstellen in Ontwerp 2:
- **ADR 0020 §1**: "Answer required" schrijft `required="true"` én `min-choices="1"`.
- **ADR 0020 §2**:
  - rijen `match-max="1"`;
  - kolommen `match-max="0"`;
  - `max-associations` = aantal rijen, multiple.
- **De lege gap match** uit de galerij mag niet bestaan (beslispunt 3).
- **A11y**:
  - de knop heet "Mark correct" en zet `aria-pressed`;
  - meldingen noemen de items;
  - geen `aria-checked` op gridcell (gebruik `role=checkbox` in de cel of native checkboxen);
  - labels op alle selects;
  - geen `aria-label` op elementen zonder rol.
- **Text entry**: houd de mapping bij één antwoord met *Ignore capitals* (dat doet Ontwerp 2
  al goed; Ontwerp 3 niet).
- **Voor stap 4**: eigen RP-regels zodra er meer dan één interactie in een item staat.

## Beslispunten

1. **Mark correct op de rij, geen aparte stand *Answer key*.**
   - Het juiste antwoord staat bij de inhoud:
     - *Mark correct* op elke rij (choice, inline choice, hottext; in 3b ook hotspot-gebieden
       in de gebiedenlijst), met Alt+Enter;
     - de volgorde van de rijen bij order (shuffle standaard aan);
     - een parenraster met pijltjes bij match, associate en gap match;
     - het geselecteerde woord bij cloze;
     - een lijst *Accepted answers* bij text entry.
   - Properties toont dezelfde sleutel als controle.
   - *Try it* met *Fill in the correct answer* laat zien dat de sleutel klopt.
   - Een aparte stand voegt een begrip toe dat een docent moet leren, wijkt af van ADR 0012, en
     levert in de node view een tweede rendering op. De goede kant ervan ("je kunt niets
     vastleggen wat een leerling niet kan antwoorden") komt via de gekoppelde grenzen en
     weigeringen.
2. **Match `max-associations`: aantal rijen, en dat volgt het aantal rijen.**
   - Rijen `match-max="1"`, kolommen `match-max="0"`, `min-associations` 0, respons multiple
     (ADR 0020 §2).
   - De editor houdt `max-associations` gelijk aan het aantal rijen tot de auteur het zelf
     instelt. Daarna blijft het staan, met een problemenregel als het onder het aantal paren in
     de sleutel zakt.
   - Properties toont het als "Students make up to N pairs (one per row)".
3. **Lege gap match: kan niet bestaan.**
   - Een gap match ontstaat uit een geselecteerd woord: dat wordt de eerste gap en het eerste
     woord in de woordenbank, en is meteen het juiste paar.
   - Kiest iemand *Fill the gaps* in de galerij zonder selectie, dan zegt de galerij "Select a
     word in your text first" (Ontwerp 3).
   - Bij een lege alinea voegt de editor een plaatshoudende zin met één gap en één woord in
     ("Type your sentence; the word *answer* is the gap"). Die is geldig en heeft een
     waarschuwing.
   - Verdwijnt de **laatste gap**, dan wordt het object weer gewone tekst (de woorden van de
     gaps komen terug in de zin), met een melding en Undo.
   - Het **laatste woord** uit de woordenbank kan niet weg zolang er gaps zijn: de knop is
     uitgeschakeld met de reden "a gap match needs at least one word".
   - Zo is het model altijd XSD-geldig (ADR 0013).
4. **De conversietabel bij het wisselen van soort.**
   - Altijd een dialoog met de tabel *What / After the change / Why* (Ontwerp 2), met de dekking
     van Ontwerp 3.
   - Doelen die niet kunnen, staan erin met hun reden.
   - Na de wissel gaat de focus naar de sleutel, en Ctrl+Z zet alles terug.
   - De regels:

   | Van → naar | Inhoud | Sleutel | Grenzen en declaratie |
   |---|---|---|---|
   | choice → order | antwoorden blijven, in deze volgorde | **de huidige volgorde wordt de sleutel**, met een waarschuwing "check the correct order" (niet stil) | min/max vervallen; shuffle aan; ordered |
   | order → choice | antwoorden blijven | leeg, met een waarschuwing | One answer; single |
   | choice ↔ inline choice | alleen als alle antwoorden inline-inhoud zijn; anders "not possible" met de reden | juiste antwoord blijft (bij meerdere juiste: niet mogelijk) | single; *Answer required* uit |
   | choice → hottext | alleen vanuit een zin (selecteer woorden), anders niet mogelijk | leeg | max/min blijven als ze passen |
   | match ↔ associate | twee sets ↔ één lijst | paren blijven; bij match → associate verdwijnt de richting (melding) | `pair` ↔ `directedPair`; `match-max` blijft per item |
   | match ↔ gap match | niet aangeboden (andere vorm); "not possible" met de reden | — | — |
   | text entry ↔ extended text | prompt alleen bij extended | geaccepteerde antwoorden blijven bij text entry; extended heeft geen sleutel (melding) | string blijft; `expected-length`/`pattern-mask` blijven |
   | elke wissel | identifiers blijven als het type ze kent | — | base-type en cardinality volgen BIND-02 en BIND-03 |

## Bewust niet gedaan

- Geen echte schermlezer en geen Firefox. WebKit en Chromium wel.
- Niet alle acht paden zijn met mijn eigen scripts gelopen in Ontwerp 2 en 3: daar was geen
  vulknop. De paden die ontbreken (order, extended text, inline choice) leun op de rapporten van
  de ontwerpers en op de spec-analist.
- Niet in `variant-*` gekeken.
- QTI-spec: geraakt zijn familie 1 en 2 van `spec-brief.md`, ADR 0020, en BIND-02/03,
  MINMAX-01/02/03, ORDER-01 en STR-01.

## Schermafbeeldingen

In [jury-screenshots/](jury-screenshots/):

| Bestand | Wat |
|---|---|
| `ontwerp-{1,2,3}-start.png` | Begintoestand |
| `ontwerp-1-build-antwoordmenu.png` | Build met tablist Build / Answer key / Try it en het antwoordmenu (Shift+F10) |
| `ontwerp-1-acht-paden-gevuld.png` | Alle acht paden gevuld (XML hiervan is XSD-geldig) |
| `ontwerp-1-match-answer-key.png` | Match in de stand Answer key |
| `ontwerp-1-galerij.png`, `-soort-wisselen.png`, `-xml.png` | Galerij; wisseldialoog met drie doelen; XML-weergave |
| `ontwerp-2-mark-correct-op-rij.png` | *Mark correct* op de rij, en de sleutel ook in Properties |
| `ontwerp-2-match-raster.png` | Match met het raster *Correct pairs* op het vel |
| `ontwerp-2-soort-wisselen.png` | Wisseldialoog *What / After / Why* |
| `ontwerp-2-xml-lege-gapmatch.png` | XML met een lege gap match (ongeldig) |
| `ontwerp-2-answer-box.png` | Answer box uit een geselecteerd woord, *Accepted answers* |
| `ontwerp-3-question-stand.png` | Stand *Question*, met "Open the answer key (Alt+K)" in Properties |
| `ontwerp-3-match-answer-key.png` | Match in de stand Answer key ("3 × 3 · up to 2 pairs") |
| `ontwerp-3-soort-wisselen.png` | Wisseldialoog Kept / Changed / Not possible |
| `ontwerp-3-galerij.png`, `-gapmatch-vraagt-selectie.png` | Galerij; *Fill the gaps* zonder selectie vraagt om een woord |
| `ontwerp-3-gap-uit-selectie.png`, `-text-box.png` | Gap uit een geselecteerd woord; text box met twee antwoorden |
