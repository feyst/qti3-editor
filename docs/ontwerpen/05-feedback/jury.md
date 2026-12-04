# Jury — ontwerpstap 5: feedback

Datum: 2026-12-04 · Jury: ux-jury, met het spec-oordeel van de spec-analist
([jury-anon/spec-oordeel.md](jury-anon/spec-oordeel.md)) · Beoordeeld: de geanonimiseerde kopieën in
`jury-anon/ontwerp-1..3` (`index.html`, `kaart.md`, `rationale.md`). Niet gekeken in `variant-*`.

## Werkwijze

- **De zes paden uit de brief** in elk ontwerp zelf doorlopen, in headless Chromium (Playwright
  1.65.1), zoveel mogelijk met het toetsenbord. Na elke stap zijn de focus en `role=status` gelogd.
  Niet de knoppen "Do it for me" of "Fill in all six" gebruikt.
- **XML** na de paden uit de XML-weergave gehaald en gevalideerd met `spec/tools/validate.mjs`
  (libxml2) en `validate-xerces.mjs`.
- **Voorbeeldweergave naast de echte engine.** `createItemSession` uit `packages/qti-model` zelf
  gebundeld (rolldown). Daarna de XML met dezelfde antwoorden door de engine gehaald en vergeleken met
  wat het ontwerp toont. Ontwerp 3 heeft 6 gevallen gekregen: met hint, hint dan inleveren, leeg, en
  per keuze. Ontwerp 1 heeft er 3 gekregen. Ontwerp 2 rekent zelf al met de engine.
- **axe-core 4.14** (WCAG 2.2 AA) in de menu's en dialogen, op het Rules-blad, in Show as en Try it.
  Ook donker via `prefers-color-scheme`.
- **Het spec-oordeel** van de spec-analist is verwerkt; zie de tabel Geldigheid en de scores.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/) (`o<n>-p<pad>-….png`).

## De drie richtingen

| | Ontwerp 1 "Who sees what" | Ontwerp 2 "Feedback met een wanneer-zin" | Ontwerp 3 "Schrijf het waar de leerling het ziet" |
|---|---|---|---|
| Toevoegen | **Ctrl+Shift+F** op een vraag, antwoord of hint, of Insert › Feedback. Een dialoog vraagt *Where* (onder de vraag / in elk antwoord / pop-up) en *When* (gewone taal). | Knop *Add feedback* onder elke vraag, met een menu van wanneer-zinnen. *Feedback for this answer* staat in elke antwoordrij. Pop-ups komen onder *After submitting* onderaan, als eindnoten. | Kies eerst een **situatie** in de balk *Show as*, daarna *Insert feedback* (Ctrl+Alt+F). De voorwaarde volgt uit de situatie. |
| Voorwaarde op het object | tabje met de zin (alleen-lezen); wijzigen in Properties | tabje is een **menuknop** met de wanneer-zin | **zin met velden** op elk blok: *Shown [when/unless] [question 1] [is wrong], as a [message]* |
| Controle | **tabel Who sees what**: rij per feedback, kolom per voorbeeldleerling, uit de item-sessie | *Show as*-lijst met situaties uit het item, uit de engine; banner met de outcome-waarden | situatiebalk met een teller per situatie; dock *Feedback* met de kolom *Seen in* |
| Rekenaar | item-sessie (gebundeld) | item-sessie (gebundeld) | eigen kleine evaluator (de bouw gebruikt de engine) |
| Eigen regels | treegrid met formule en woorden; *Add a feedback rule…* met *Start from* (gewone taal → formule) | scoring wordt van de auteur; **de feedbackgroep blijft beheerd** | moment met een **naam**, te plaatsen binnen een bestaande If of aan het eind |

## Wat ik tegenkwam, per pad

### Pad 1: goed en fout als pop-up

- **Ontwerp 1.** Ctrl+Shift+F, ↓↓, Tab, Enter, typen.
  - Bij de tweede keer staat *Where* nog op pop-up en stelt *When* de volgende ongebruikte voorwaarde
    voor. Daar ging ik eerst overheen: ik drukte ↓ en kreeg "not answered" in plaats van "wrong or
    not answered".
  - **De tabel liet die fout meteen zien**: de kolom *Wrong (Venus)* kreeg geen feedback. Dat is
    precies waar dit ontwerp voor bedoeld is. Hersteld via Properties › *Show it when*.
  - Eén template-item: de template wordt zichtbaar uitgeschreven. Er staat een balk "Scoring is now
    written out as rules…", met Ctrl+Z (ADR 0014).
  - Kleine fout: de titel blijft "Feedback" als je de voorwaarde verandert. Bij goed staat er wel
    "Well done".
- **Ontwerp 2.** Tab naar *Add feedback*, Enter, Enter, typen, Esc. Dat zijn de minste toetsen van
  de drie.
  - "Right" en "wrong" worden altijd een pop-up onderaan; dat zie je pas na het kiezen. *Where*
    staat in Properties.
  - Er is geen template-omzetting: het prototype heeft geen item met één vraag. De omzetting is
    beschreven, niet gebouwd.
- **Ontwerp 3.** Situatie *Question 1 is right* (→→), Ctrl+Alt+F, Enter, typen. Daarna → naar *…
  is wrong* en dezelfde handeling.
  - Op het tabblad *One question* wordt de template-omzetting gemeld, met Ctrl+Z.

### Pad 2: feedback per antwoord bij drie keuzes

- **Ontwerp 1.** *Inside every answer* maakt in één handeling drie stukken ("Add 3 pieces").
  - **Enter gaat niet naar het volgende antwoord.** Mijn drie zinnen kwamen allemaal in "Shark"
    terecht. Daarna moest het via Esc, ↓↓, Enter per antwoord.
- **Ontwerp 2.** Per antwoord een knop *Feedback for this answer*: drie keer Enter en typen. De Tab
  komt via de wanneer-knop en de tekst bij het volgende antwoord.
- **Ontwerp 3.** *A line in every answer* maakt drie regels, en **Enter gaat naar het volgende
  antwoord**. Dit is het snelste pad.
  - De status zegt wel "Tab goes to the next", terwijl het Enter is.

Alle drie schrijven één regel per vraag: `FEEDBACK_<R> := R` (in 2: `FB_<R>`).

### Pad 3: feedback bij een score ≥ 2

- **Ontwerp 1.** Dezelfde dialoog: in de groep *Total score* staat "at least [2]", met een voorstel
  op MAXSCORE.
- **Ontwerp 2.** Menu › *The score is at least…* opent een dialoog.
  - **Enter in het getalveld doet niets.** De dialoog blijft open, en mijn tekst ging in het
    getalveld. Na Esc was de feedback er niet. Het werkt pas via Tab naar OK. Dat is tegen de
    Windows-conventie dat Enter de standaardknop is.
- **Ontwerp 3.** Via *New situation…* ("the student for whom [the score] is [at least] [2]") en
  daarna *Insert feedback*.
  - Het kost meer denkwerk dan in 1, maar de nieuwe situatie blijft in de balk staan, met teller.

### Pad 4: hint, en feedback na een hint

- **Alle drie** maken van de hintknop een `qti-end-attempt-interaction count-attempt="false"` met een
  hintblok. Het item wordt adaptief, en dat wordt gemeld. De antwoordfeedback staat in de guard
  "geen hint gevraagd" (ADR 0029 §2a/§2b).
- **Ontwerp 1.** De knop *Hint button* opent meteen de dialoog, met de hint voorgeselecteerd. De
  tabel krijgt de kolommen *Asked for the hint*, *Hint, then right* en *Hint, then wrong*.
  - Daarmee zie je in één blik dat de hint blijft staan en dat "right" pas na de echte inzending
    komt.
- **Ontwerp 2.** *Add a hint button*, hinttekst typen. Het menu krijgt daarna "The student asks for
  the hint".
- **Ontwerp 3.** *Insert feedback › Hint button with a hint*. Een volgende Insert op de hint stelt
  "when the student pressed “Show hint”" voor.
- **Buiten de standaardlaag** biedt alleen **ontwerp 1** echt iets aan:
  - "After a wrong answer, let the student try again" maakt het item adaptief met eigen regels.
  - Problems toont dan ADAPT-01, met een snelle oplossing.
  - **Maar de beginvorm is fout** (spec-oordeel B1): de feedback stapelt over de pogingen.

  Ontwerp 3 zegt in Properties van het item wat eigen regels vraagt. Ontwerp 2 zegt het alleen in
  de kaart.

### Pad 5: eigen regels, een feedbackregel in Rules

- **Ontwerp 1.** Een treegrid met formule en woorden.
  - *Add a feedback rule…* (Ctrl+Shift+F) heeft *Which feedback* (nieuw blok of pop-up), *Start
    from* (gewone taal) en een vrije formule met de zin eronder. Ik heb `SCORE >= 3` getypt; de zin
    werd "if SCORE is at least 3".
  - Het blok verschijnt op het vel en in de tabel.
  - Maar het label wordt "**shown when the rules put RULE_5 in FEEDBACK**", en de formule
    `FEEDBACK := LIST(FEEDBACK, #RULE_5)`. Daarmee is de docent toch bij identifiers.
  - Feedback die je op het vel toevoegt in een item met eigen regels krijgt een regel achteraan
    ("rule 8"), met melding.
- **Ontwerp 2.** *Use own rules for scoring…* opent een dialoog *What / After / Why*. De XML blijft
  gelijk; dat is gemeld en klopt.
  - De feedbackgroep blijft beheerd, en *Add a feedback rule…* biedt dezelfde wanneer-zinnen.
  - Een vrije feedbackregel schrijven kan niet: het blad is alleen-lezen, en de nesting is plat
    (regel 7–13 staan op hetzelfde niveau als de If op regel 6).
  - **Fout:** *Something else (own rule)…* vanuit Rules maakt stil een lege pop-up met
    `identifier=""`. De status herhaalt een andere regel. **De XML is daarna XSD-ongeldig**, in
    libxml2 én Xerces (`'' is not a valid value of … IdentifierDType`). Problems toont wel een
    SHOW-01-fout.
- **Ontwerp 3.** *Add a feedback rule…*: je geeft een naam ("Both right") en kiest de plek ("inside
  line 6: If all of …").
  - Er komt meteen een blok bij, met de voorwaarde "when the rules mark “Both right”". De docent typt
    geen identifier; de editor maakt er `BOTH_RIGHT` van.
  - Een nieuwe voorwaarde schrijven kan niet; je hangt de mark aan een bestaande If.

### Pad 6: Show-standen en Try it

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Situaties | kolommen in de tabel; *Show as* + ◀ ▶ + kolomkop toont het vel als die leerling | lijst met 12 situaties, ook per keuze en de hintroutes | balk met 11 situaties en tellers, plus eigen situaties |
| Juist tegen de engine | 3/3 gelijk (red-planet) | rekent met de engine; banner "SCORE 0 · FEEDBACK {Q1_WRONG, Q2_WRONG} · FB_RESPONSE_1 B" | **6/6 gelijk** (km, km/h + 12.5, leeg, hint, hint dan inleveren) |
| Try it | Ctrl+F2. **Pop-up als echte dialoog** met focus op OK; Esc brengt de focus terug. Paneel *Result* met outcomes en pogingen, en *Keep as example student* | antwoorden in de werkbalk, *Check* / *Show hint* / *Start again* | Ctrl+Shift+F2, op het vel zelf; *Hand in* en de hintknop; per poging "Attempt 2 handed in · score 1 · the item is finished" |
| Melding | `role=status` + `aria-live=polite` op de feedback zelf | `role=status` met de getoonde teksten | `role=status` met de getoonde teksten |

### Lijst "alle feedback" (brief punt 6)

- **1**: de tabel zelf is de lijst. Een rijkop springt naar het blok, en *Feedback: n* staat in de
  statusbalk.
- **2**: *All feedback (n)*, gegroepeerd per soort, met de vlaggen "Empty" en "Never shown". Enter
  springt.
- **3**: dock *Feedback* met *Seen in* per rij, wat FB-01 zichtbaar maakt.

Alle drie werken met Enter.

## Geldigheid en spec (spec-oordeel en eigen controle)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| XSD (libxml2 + Xerces) op mijn XML | 6/6 geldig | **1/2**: geldig na pad 1, ongeldig na *Something else* (`identifier=""`) | 3/3 geldig |
| Regelvorm ADR 0029 §2b | exact | **eigen namen** (`Qn_RIGHT`, `FB_<rid>`, `ALL_RIGHT`). `Qn` hangt aan de plek van de vraag; bij openen wordt het "eigen regels" (C1) | ja, plus `_ANSWERED`; **"wrong" sluit leeg altijd uit** (D1) |
| Adaptief | hint goed; **"try again" stapelt feedback over pogingen** (B1). De snelle oplossing voor ADAPT-01 sluit alleen bij goed (B2). | goed (alleen hintknoppen) | goed (alleen hintknoppen) |
| `outcome-identifier`/`identifier` instelbaar (brief punt 2) | ja, Properties › *Feedback variable and more*; zelf typen maakt het "custom", met melding | ja, *Advanced: result and value*; filter mist cardinality (C2) | **nee**: Properties toont `FEEDBACK` / `RESPONSE_1_RIGHT` als code, "you never type it" |
| Per keuze bij order/match/gap match | fout (A1, gedeeld) | fout (A1) | fout, ook expliciet in de kaart (A1, D4) |
| Overig | standaardtitels in het Engels in elk item | — | naam van een moment als NCName niet geborgd (D5); `show-feedback` staat alleen informatief bij het item (D3; in het prototype klopt dat) |

## Toegankelijkheid

- **axe**: licht schoon in alle drie, in alle geteste toestanden. Donker, via `prefers-color-scheme`:
  - 1: één contrastfout (`.is-sel` in Rules);
  - 2: schoon;
  - 3: een contrastfout (`.ok-t`) en `target-size` op het Rules-blad.
- **Focus op `body`**: in geen van de drie op het gewone pad.
  - In 2 sluit de scoredialoog naar `document.body`, maar de focus gaat daarna naar het nieuwe
    tekstveld.
- **Kandidaat**: alleen **1** schrijft `aria-live="polite"` op block en inline (instelbaar, standaard
  aan), en toont de pop-up in Try it als dialoog met focusbeheer. 2 en 3 laten dat aan de player
  (stap 11). Brief punt 6 vraagt hier een keuze; 1 maakt hem.
- **Auteur**:
  - 1: blokmodel met pijlen, Enter/Esc en Shift+F10. In de dialoog spreken twee `role=status` tegelijk
    (de dialoogstatus en de app-status). Na een Tab in de *When*-groep valt de focus op een spinbutton
    van een uitgeschakelde optie.
  - 2: elk object is een `group` met de volledige zin als naam, en de wanneer-knop heeft
    `aria-haspopup=menu`.
  - 3: de situatiebalk is een APG-radiogroup. Eén naam is rommelig: "Score at least 2 2, 2 feedback
    shown".

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 4 | 4 |
| Efficiëntie (2×) | 4 | 3 | 4 |
| Volledigheid (3×) | 5 | 3 | 3 |
| Consistentie (2×) | 4 | 3 | 4 |
| Foutpreventie (2×) | 3 | 2 | 3 |
| Toegankelijkheid (2×) | 4 | 4 | 3 |
| Uitstraling (1×) | 4 | 4 | 3 |
| **Gewogen totaal** | **61** | **49** | **52** |

Per criterium één zin bewijs:
- **Leerbaarheid.**
  - 1: mijn verkeerde keuze ("not answered" in plaats van "wrong") stond zonder uitleg meteen
    zichtbaar in de tabel.
  - 2: het menu onder de vraag bestaat uit zinnen, maar waar de feedback terechtkomt (pop-up
    onderaan) zie je pas achteraf.
  - 3: de zin met velden op elk blok is het helderst, maar "invoegen hangt af van de gekozen situatie"
    moet je doorhebben (pad 3 liep via *New situation…*).
- **Efficiëntie.**
  - 3: drie antwoorden met Enter achter elkaar.
  - 1: één sneltoets overal, en de tweede pop-up kost drie toetsen dankzij het voorstel; per
    antwoord wel Esc ↓↓ Enter.
  - 2: weinig toetsen voor goed en fout, maar Enter in de scoredialoog doet niets en er is geen
    sneltoets voor *Add feedback*.
- **Volledigheid.**
  - 1 bouwt alle punten van de brief: template-omzetting, vrije feedbackregel, *outcome-identifier*
    en *identifier* in Properties, adaptief buiten hints, en `aria-live`.
  - 2 mist de template-omzetting en een vrije feedbackregel in Rules.
  - 3 laat `outcome-identifier` en `identifier` niet instellen (brief punt 2 eist "volledig instelbaar
    in Properties": zware aftrek).
- **Consistentie.**
  - 1: de regelvorm van ADR 0029 §2b exact, de treegrid van stap 4, en Word-samenvoegen als
    metafoor.
  - 3: de 3c-zin met velden en ADR 0019-Show-standen, maar "wrong" anders dan §2b.
  - 2: de namen wijken af van §2b, en Enter is niet de standaardknop.
- **Foutpreventie.**
  - 1: de tabel maakt elk probleem zichtbaar, maar "try again" schrijft een beginvorm die feedback
    laat stapelen (B1).
  - 3: alle XML geldig, maar een lege inzending krijgt standaard geen feedback (D1).
  - 2: een gewone menukeuze levert **XSD-ongeldige XML** op.
- **Toegankelijkheid.**
  - 1: `aria-live` voor de kandidaat en een echte dialoog in Try it, maar twee live regions tegelijk.
  - 2: axe ook donker schoon, en objectnamen als zin.
  - 3: goede radiogroup, maar donker twee axe-fouten.
- **Uitstraling.**
  - 1 en 2 zijn rustig vakgereedschap.
  - 3: de situatiebalk met pillen en tellers oogt meer als een app dan als Word.

## Advies

**Winnaar: Ontwerp 1** ("Who sees what"), 61. **Nummer twee: Ontwerp 3** ("Schrijf het waar de
leerling het ziet"), 52. Ontwerp 2 volgt met 49.

Waarom ontwerp 1 wint:
- Het is het enige dat elke optie uit de brief bouwt.
- Het volgt de regelvorm van ADR 0029 §2b exact.
- De controle komt uit de echte item-sessie, en die controle is ook de lijst van alle feedback.
- Het werkt met één sneltoets.

De zwakte (B1) zit in een randpad. Die is te herstellen zonder het ontwerp te veranderen.

### Herstellen in Ontwerp 1

1. **B1, "try again".**
   - De beginvorm moet de antwoordfeedback per poging opnieuw opbouwen, bijvoorbeeld met een eigen
     outcome die aan het begin van de RP op NULL wordt gezet. De hint-marks blijven staan.
   - Laat de spec-analist de vorm vastleggen.
   - Voeg aan de tabel een voorbeeldleerling "wrong, then right" toe. Dan was B1 in het ontwerp zelf
     zichtbaar geweest.
2. **B2.** De snelle oplossing voor ADAPT-01 biedt ook "of na n pogingen" aan (`numAttempts`), want
   `max-attempts` geldt niet bij adaptief.
3. **Geen identifiers in labels bij eigen regels.**
   - "the rules put RULE_5 in FEEDBACK" en "RESPONSE_1_RIGHT" worden een naam die de auteur kiest (zie
     overname 3).
   - De formulenotatie (`:=`, `LIST`, `#RULE_5`) gelijktrekken met ADR 0034.
4. **Enter in een stuk feedback in een antwoord** gaat naar het volgende antwoord (zoals in 3).
5. **De titel van een pop-up** volgt de voorwaarde, of blijft leeg. De standaardtitels zijn inhoud
   in de taal van het item, geen UI-tekst (spec-oordeel). Advies: standaard leeg.
6. **Eén `role=status`**: de uitleg in de dialoog wordt een beschrijving (`aria-describedby`), geen
   tweede live region.
7. **A1.** "Inside every answer" / "The student chose …" alleen bij identifier-responsen (choice,
   hottext, inline choice). Bij order, associate, match en gap match: uitgeschakeld met de reden.
8. **A2.** Een blok in een keuze instelbaar maken (Properties › *Where and how*), zoals de kaart al
   beschrijft.
9. Het contrast van `.is-sel` in donker herstellen.

### Overnemen in Ontwerp 1

Uit **Ontwerp 3**:
1. **De zin met velden op het object zelf**: *Shown [when/unless] [question 1] [is wrong], as a
   [message]*. Ontwerp 1 toont de voorwaarde op het tabje alleen-lezen. Maak het tabje een zin met
   velden, met dezelfde opties als Properties.
2. **Enter naar het volgende antwoord** bij *Inside every answer*.
3. **Een eigen moment met een naam** bij eigen regels. *Add a feedback rule…* krijgt naast de
   formule:
   - een **naam** (die wordt een geldige, unieke NCName; D5);
   - een **plek** ("inside line 6: If …" of aan het eind).
4. **Tellers en *Seen in***:
   - de kolomkoppen van de tabel tonen "n feedback shown";
   - een rij met "no example student" wordt een FB-01-waarschuwing.
5. **New situation…** als knop in de tabel ("New example student…"), naast *Keep as example
   student* uit Try it.

Uit **Ontwerp 2**:
1. **De banner met de engine-waarden** in *Show as* ("SCORE 0 · FEEDBACK {…} · completionStatus …"),
   inklapbaar voor de expert.
2. **De vlaggen "Empty" en "Never shown"** in de rijkop van de tabel. Nu staat dat alleen in
   Problems.
3. **Het pogingenlogboek** in Try it, "Attempt 2: hint → check · finished". Ontwerp 1 heeft een
   lijst *Attempts*; neem de korte vorm over in de statusmelding.
4. **De dialoog *What / After / Why*** bij de overstap naar eigen regels (zie beslispunt 2).

## Beslispunten

### 1. Telt "fout" ook "leeg"?

**Advies: ja, zoals ADR 0029 §2b en ontwerp 1.**
- Standaard is het "wrong or not answered" (de `or`-vorm).
- Kiest de auteur ook "not answered", dan wordt "wrong" de `and`-vorm, met het label "is answered
  wrong".
- Ontwerp 3 sluit leeg altijd uit. Een leerling die niets invult, krijgt dan geen feedback, en de
  auteur merkt dat niet.

### 2. Wat gebeurt er met de feedbackregels bij de overstap naar eigen regels?

**Advies: het model van ontwerp 2, met de meldingen van ontwerp 1.**
- *Use own rules for scoring* maakt alleen het scoringsdeel van de auteur.
- De feedbackgroep blijft beheerd zolang hij herkenbaar is. Daardoor blijft *Add feedback* op het
  vel gewoon werken.
- Een feedbackregel die de auteur met de hand wijzigt, wordt een eigen regel. Het object zegt dan
  "(own rule)".
- Is de hele RP al eigen (geopend materiaal), dan krijgt nieuwe feedback zijn regel achteraan, met
  melding en regelnummer (ontwerp 1).

Dit moet in ADR 0029 §4 komen. De architect beslist samen met de spec-analist.

### 3. Hoe controleert de auteur wie wat ziet?

**Advies: de tabel van ontwerp 1 als kern.**
- Er is één bron: de item-sessie (ADR 0033). Er komt geen tweede rekenaar; ontwerp 3 klopte in mijn
  6 gevallen, maar mag zo niet de bouw in.
- *Show as* + ◀ ▶ blijft voor het vel als die leerling.
- Standaard staan de hintroutes en "wrong, then right" in de kolommen.

### 4. `aria-live` op feedback in de tekst

**Advies: standaard `aria-live="polite"` op block en inline, instelbaar in Properties › Accessibility
(ontwerp 1).**
- Het is een keuze van de editor, geen spec-eis; zo zegt de spec-analist het ook.
- Het schaadt niet in een player die feedback op een nieuwe pagina toont.
- Modal feedback krijgt het niet: dat is een dialoog van de player.

### 5. Feedback per gekozen antwoord buiten identifier-responsen

**Advies: in de standaardlaag uitgeschakeld met de reden** (A1).
- De spec-analist legt de beperking vast in ADR 0029 §2b.
- Een vorm voor ordered (`qti-member` per keuze) komt later en is nu geen eis.

### 6. Namen voor marks

**Advies: de namen van ADR 0029 §2b** (`<R>_RIGHT`, `<R>_WRONG`, `<R>_EMPTY`, `FEEDBACK_<R>`,
`SCORE_AT_LEAST_n`, `HINT_<H>`).
- Geen namen die aan de positie van een vraag hangen (`Q1_…`, ontwerp 2).
- `_ANSWERED` (ontwerp 3) alleen als de spec-analist §2b uitbreidt; de jury heeft het niet nodig.

## Bewust niet gedaan

- Geen WebKit, Firefox of echte schermlezer deze keer. Alleen Chromium; WebKit is door alle drie de
  ontwerpers zelf getest.
- Toetsaanslagen niet over alle paden geteld; wel de handelingen per pad hierboven.
- Geen geopend 3.0.0-materiaal (upgrade van de content body); in alle drie is dat alleen beschreven.
- Ontwerp 2 en de engine niet apart vergeleken: het rekent zelf met de gebundelde engine, en de
  banner toont de waarden.
