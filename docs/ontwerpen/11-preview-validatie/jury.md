# Jury — ontwerpstap 11: preview en validatie

Datum: 2026-12-05 · Jury: ux-jury, met het spec-oordeel van de spec-analist
([jury-anon/spec-oordeel.md](jury-anon/spec-oordeel.md)) · Beoordeeld: de geanonimiseerde kopieën in
`jury-anon/ontwerp-1..3` (`index.html`, `kaart.md`, `rationale.md`). Niet gekeken in `variant-*`.

## Werkwijze

- **De zes paden uit de brief** in elk ontwerp zelf doorlopen, in headless Chromium (Playwright),
  zoveel mogelijk met het toetsenbord. *Do it for me* en *Fill in all six* heb ik niet gebruikt. Na
  elke stap zijn de focus en `role=status` gelogd.
- **Schaal:** in elk ontwerp de bank met 200 vragen en de controle over het hele pakket.
- **WebKit** (Playwright WebKit): alle zes paden in elk ontwerp nog een keer in één doorloop, plus axe
  in licht en donker. De schermafbeeldingen heten `wk-o<n>-*`.
- **XML:** na de reparaties per ontwerp de items opgehaald via de debugfunctie van het prototype
  (`__savedXML`, `__qe.xml`, `qte.xml`), en gevalideerd met `spec/tools/validate.mjs` (libxml2) en
  `validate-xerces.mjs`.
- **axe-core** (WCAG 2.2 AA): op de preview na een poging, op het item met 30 meldingen, op het
  pakketoverzicht, en in donker.
- **Het spec-oordeel** is verwerkt. De zwaarste afwijking (C1, feedback uit ook tijdens de pogingen)
  heb ik zelf nagespeeld.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/).

## De drie richtingen

| | Ontwerp 1 "Print Preview and the spelling check" | Ontwerp 2 "The margin" | Ontwerp 3 "Try it like a student, with the receipt beside it" |
|---|---|---|---|
| Proberen | *Try as student* (Ctrl+F2): het hele venster; links de instellingen, midden de **echte player** (`qti-components` 9.6.2), rechts *What happened* | *Try it* (F5, heen en terug): de vraag in het midden, **de kantlijn** *What happened* ernaast, rechts *Properties of this sitting*; een zin bovenaan "You try this as [a student] with [1 attempt] …" | *Preview* (Ctrl+F2, zoals Read mode): scenarioregel als zin, rechts per poging een **bonnetje** |
| Scenario | linker paneel, alles zichtbaar, *More settings…* | Properties in vijf groepen; het belangrijkste ook in de zin | *Scenario…* en *Simulate PNP…* als dialogen |
| Problemen | lijst in een dock onder het vel (F7), gegroepeerd per regel boven 12; F8 door álle meldingen | kaartjes in de kantlijn naast de pagina; **F8 alleen door errors**, Tab naar de oplossing | paneel *Problems* zoals Word's Editor: één kaart bovenaan, lijst eronder |
| Pakket | *Whole package*, gegroepeerd per regel; *Try every question now* | *Checkup*: per soort "15 places in 10 questions", of per vraag | *Check package (200 items)*: een blad per item of per probleem |
| De player | echt (ADR 0001) | stand-in | stand-in |

## Wat ik tegenkwam, per pad

### Pad 1: een meerkeuzevraag twee keer fout en één keer goed, dan de oplossing

- **Ontwerp 1.**
  - Ctrl+F2 opent de proefomgeving met de focus op *Submit answer*. De status vat het scenario samen:
    "1 attempt; feedback on after the last; review on; right answer on."
  - Ik zette *Attempts* op 3 ("Started over with 3 attempts") en antwoordde A, B en C met Ctrl+Enter.
  - De status meldde telkens het resultaat, de laatste keer "Attempt 3: score 1, feedback RIGHT. The
    attempts are over."
  - *What happened* geeft per feedback *Shown* of *Not shown*, met de reden: "FEEDBACK is WRONG, not
    RIGHT". Daaronder staat de regel die liep, als zin én als formule, en de pogingen.
  - Balk › *Right answer* zet "Ant" aan in de echte player.
  - Een paar woorden blijven technisch: `completionStatus` heet "not said", en een leeg antwoord geeft
    "Score NULL of 1".
- **Ontwerp 2.**
  - F5 zet de focus op de eerste keuze. Ik zette *Attempts* op 3 in de zin bovenaan ("3 attempts. The
    sitting starts again").
  - Na elke poging (Ctrl+Enter) zegt de status wat er getoond werd, bijvoorbeeld: "Shown: remark in
    the text “You knew why.”, pop-up “The moon pulls…”. The sitting is closed."
  - De kantlijn geeft per poging een kaartje: "You answered", "Score", en *Shown*/*Not shown* met
    "because" of "not". *Details for the test constructor* bevat de outcomes en de regels die liepen.
  - Na de laatste poging staan *Look back (review)*, *Show the solution* en *Start again* onder de
    vraag. *Show the solution* vult "The pull of the moon right answer" in.
- **Ontwerp 3.**
  - Ctrl+F2 opent de preview; *Attempts* staat in de scenarioregel.
  - Elke poging krijgt een bonnetje, het nieuwste boven, met "Score 0 of 1 · unknown", *Shown*/*Not
    shown* ("needs FEEDBACK = CORRECT; FEEDBACK is WRONG"), *How the score was worked out* en *All
    values*.
  - *Solution* toont "Amsterdam (correct answer)".
  - De werkbalk heeft twee knoppen met de naam *Solution*.

### Pad 2: zien waarom feedback nooit verschijnt (FB-01) en het herstellen

- **Ontwerp 1.** Bees 2 heeft één warning *When tried*: "This feedback never appeared in 7 tries
  (right answer, no answer, …): FEEDBACK never became PARTIAL."
  - De kaart legt het uit: "When rule 1 runs, SCORE has no score yet: SCORE gets its value in rule 2.
    So the test is never true." Daarbij staat de knop *Move rule 1 after rule 2*. Dat is de beste
    uitleg van de drie: hij noemt de oorzaak, niet alleen het gevolg.
  - Na de fix gaf een antwoord met alleen "Bee" "score 0.5, feedback PARTIAL", en de feedback verscheen
    in de player.
  - Een leeg antwoord geeft "Score NULL" en PREV-02. *Players can differ* verschijnt daarbij niet
    (A3).
- **Ontwerp 2.** Spring tide heeft in de kantlijn "Feedback that never shows: … The rules only ever
  make it “right” or “wrong”."
  - De knoppen zijn *Show it when FEEDBACK is “right”* en *… “wrong”*.
  - In *Try it* staat het ook op het kaartje van de poging: "Not shown … — FEEDBACK is “wrong”, not
    “incorrect”. It never will", met dezelfde twee knoppen.
  - *Why* zegt "The QTI specification asks this. A warning: allowed, but probably not what you mean"
    en geeft de regel-id met de paragrafen.
  - Na de fix: "This question has no errors or warnings left. Ctrl+Z undoes it."
- **Ontwerp 3.** Longest river heeft FB-01 als kaart: "Confirmed when trying: it did not appear for
  any of 6 example answers", met de knop *Show it when FEEDBACK is CORRECT*.
  - Het bonnetje na een poging zegt "Not shown … needs FEEDBACK = RIGHT; FEEDBACK is CORRECT".
  - De kaart heet "Feedback can be seen", wat het omgekeerde lijkt te zeggen van het probleem.

### Pad 3: een template-item vijf keer trekken, een waarde vastzetten, de onhaalbare voorwaarde

- **Ontwerp 1.** F9 vijf keer: "Draw 6: a = 6, b = 7".
  - *Lock a at 6* maakt van de waarde een getalveld. Ik zette a op 2 (voorwaarde a × b ≥ 20).
  - De status zegt: "No values found in 100 draws: with a = 2, the condition a × b ≥ 20 cannot be met.
    The condition failed 30 times, **the lock 69 times**."
  - Die laatste woorden tonen de implementatie: vastzetten is een extra constraint die meetelt in de
    100 pogingen (A2).
  - Er is *Unlock all*, geen *Unlock a*.
  - Na het vastzetten op 9 stond de waarde-cel leeg in de tabel; de waarde zat alleen nog in het
    veld.
- **Ontwerp 2.** F9 vijf keer ("Drawn again (draw 6). A = 3, B = 1"), met een tabel *Value · Now ·
  Fix at*.
  - Typen in *Fix A at* zet vast. Met 9 (voorwaarde A + B < 10) zegt de status: "A is fixed at 9.
    With that, the condition cannot be met."
  - Het kaartje *Numbers that cannot be drawn* noemt de voorwaarde, wat je vastzette, en dat de
    student de beginwaarden krijgt. Daarbij staat de knop **Let A go free**.
  - Dit gebruikt `lockedTemplateValues` van het model.
- **Ontwerp 3.** F9 vijf keer, met *Lock A* en *Lock B* in een regel boven de vraag. A op 9 zetten geeft
  een rode regel: "after 100 draws the condition “A is less than B” was never true with A locked at
  9. The student would get the default values."
  - **De preview toont daarna iets anders:** "B = empty (NULL)" en "What is 9 + [B]?", niet de
    beginwaarden. Dat is de kopie met de default uit C3.

### Pad 4: Simulate PNP — voorleestekst en een verborgen glossary

- **Ontwerp 1.** *Student* › *Read aloud and glossary*. Onder de player verschijnt "What read aloud and
  glossary gets":
  - per blok "The voice reads: “…”";
  - "Glossary · “pollen” · English: a fine yellow powder…".

  "(Figure 2)" is weggelaten uit de voorleestekst, zonder aparte opmerking dat het niet wordt
  voorgelezen. Het woord zelf is in de player niet gemarkeerd. De kaart spreekt van ballonnen in de
  marge; het is een lijst onder de vraag. Alles komt uit `readAs`.
- **Ontwerp 2.** *Support this student has* toont alleen de supports waarvoor de vraag iets heeft
  (spoken, glossary, translation, text to speech, keyword emphasis). Na drie vinkjes staat **alles op
  de plek in de tekst**:
  - "At ebb ⟨read aloud as: “ebb, the falling tide”⟩";
  - "(see fig. 2)" doorgestreept met "not read aloud";
  - de definitie onder de alinea.

  Dit is het duidelijkste van de drie, maar het is een eigen afleiding, niet `readAs` (B1).
- **Ontwerp 3.** *Simulate PNP…* is een dialoog met snelkeuzes (*Reads aloud*, *Needs word help*) en
  losse supports. Supports waarvoor de vraag niets heeft, staan erbij met "— nothing for this in the
  item".
  - Enter in de dialoog doet niets; *OK* moet je aanklikken.
  - Daarna staat in de kantlijn **"The voice reads"** als genummerde lijst in voorleesvolgorde, met
    "“CO2” is read as “carbon dioxide”" en "skipped: “* * *” (not read aloud)".
  - "photosynthesis" is een knop met een stippellijn die de definitie openklapt.
  - Ook dit is een stand-in, niet `readAs` (C4).

### Pad 5: te weinig keuzes met validate-responses

- **Ontwerp 1.** *Answers* › *Only valid answers* gaf "the player checks the answer before it is
  sent". Een poging liep al af, dus ik moest eerst *Start over*.
  - Met één keuze: "Not sent: the answer is not valid, so the attempt does not count. The student sees
    “Choose two animals.” (your message; the rule: Choose at least 2 (now 1).)."
  - De player toont de melding ook zelf, ook met *Accept any answer*.
- **Ontwerp 2.** *Refuse an answer that is not valid* in Properties. Met één keuze:
  - de status: "Not handed in. The answer has 1 choice; the question asks at least 2. The student sees:
    “Choose at least two places.”";
  - onder de interactie "the question’s own words";
  - het kaartje: "No attempt is counted and no rule ran".
- **Ontwerp 3.** *Scenario…* › *Check answers first*. Met één keuze:
  - een `role=alert` "Choose two rivers before you go on.";
  - het bonnetje "Not accepted: 1 choice, at least 2 needed (min-choices). The attempt does not count",
    met het attribuut erbij.

  Dit is een eigen telling, alleen voor min-choices (C2). De scenario-instellingen (3 pogingen, PNP)
  bleven van het vorige item staan.

### Pad 6: een item met 30 meldingen, met F8 door de errors, drie oplossen

- **Ontwerp 1.** De lijst groepeert boven 12 meldingen per regel, met klapkoppen.
  - **F8 gaat door álle meldingen**, ook de warning AUTH-16 en de update, niet alleen door de errors:
    "1 of 31. Warning: …".
  - **Enter op een melding waar F8 op staat, geeft in beide engines een `TypeError`** ("Cannot read
    properties of null (reading 'focus')"), en de focus valt naar `BODY`. Met de muis werkt het wel.
  - Drie oplossingen met klikken gaven elk "… 19 errors and 10 warnings left. F8 goes to the next
    one.":
    - *Rename to data-colour*;
    - *Describe the picture…* (dialoog, Enter werkt);
    - *Remove the reference to “hint-1”*.
  - Daarna begint F8 weer bij 1.
  - Ctrl+Z werkt, maar de focus valt naar `BODY`. Ctrl+Y doet niets.
- **Ontwerp 2.** **F8 loopt alleen door de errors** ("Error 4 of 21: … Tab for the way out"). Tab
  brengt je bij de knop of het veld, Enter lost op, en de focus springt naar de volgende error.
  - Drie oplossingen zonder muis:
    - *Take the role off*;
    - een beschrijving typen + Enter;
    - *At most 2*.
  - Die laatste maakte meteen een nieuwe error (*Several choices, room for one answer*). Het aantal
    bleef op 19. De volgorde van de knoppen zet de fix die niet bij het antwoordtype past voorop.
  - Ctrl+Z: "Undone. The notes are checked again." Ctrl+S: "Saving is never refused; the checkup
    shows them."
- **Ontwerp 3.** De kaart heeft Previous/Next.
  - Tab, Tab, Enter op **Remove all 6 broken links**: "6 broken links removed. 25 problems left". De
    focus gaat naar de volgende kaart, maar de volgende F8 slaat die kaart over (4 van 25 in plaats
    van 3).
  - BIND-02 en IDREF-01 hebben geen oplossing ("No automatic fix"). *Set the minimum to 1* (de fix
    die past bij het antwoordtype staat voorop) en *Declare R9 (a text answer)* werken.
  - Ctrl+Z werkt; Ctrl+Y niet.
  - Eén kaart zegt "In the question “”".

### Schaal: 200 vragen

- **Ontwerp 1.** De bank opent in 2,4 s: "The list shows the first 60; Filter finds the rest".
  - *Whole package*: "200 questions; 62 with errors or warnings", per regel "11 in 11 questions".
  - *Try every question now* proeft alles in 4,3 s: "139 found". De pagina bleef bedienbaar.
- **Ontwerp 2.** Het pakketpaneel zet de vragen met fouten bovenaan, met hun aantal. De statusbalk
  telt mee: "Checking 164 of 208…".
  - *Checkup* geeft per soort "15 places in 10 questions", met *It is decoration, all 15*. Je kunt
    ook per vraag kijken.
- **Ontwerp 3.** *Check package (200 items)* opent in 3,3 s een blad: "57 items have problems: 6 with
  errors … 143 items are fine".
  - Een tabel per item (of per probleem), met *Open*.

## Geldigheid en spec (spec-oordeel en eigen controle)

**Eigen validatie.**

| Ontwerp | Wat | libxml2 en Xerces |
|---|---|---|
| 1 | bees-1..5 na de reparaties | geldig |
| 1 | bees-6 (de 30 meldingen) | ongeldig, zoals bedoeld: laag 1 (XSD) zit in het voorbeeld, opslaan mag (ADR 0013) |
| 2 | alle acht items, ook het item met 30 meldingen | geldig; geen van de voorbeelden heeft een XSD-fout, dus laag 1 is niet te zien |
| 3 | de items 1–6 | geldig |
| 3 | item 7 (het weerquiz-item met 30 meldingen, in de beginstand) | libxml2 geldig, **Xerces ongeldig**: `cvc-id.1` voor zes `data-catalog-idref` naar een ontbrekende catalog en voor `R9`. Dat is punt 4 van het spec-oordeel. Het prototype meldt die zes als CAT-01-regel, niet als XSD-fout (laag 1) |

**Uit het spec-oordeel:**
- **Ontwerp 2 volgt de spec en de besluiten het nauwst.**
  - `show-feedback` volgt de aanvulling op ADR 0033 precies.
  - `checkResponses`, `lockedTemplateValues`, contextvelden, `view` op rubric blocks en outcomes, en
    de literal-Schematron-uitleg zijn allemaal goed.
  - Het mist de echte player (B2) en `readAs` (B1).
- **Ontwerp 1 heeft als enige de echte player en `readAs`.** Het wijkt af bij:
  - feedback-uit na de laatste poging (A1);
  - Lock values als extra constraint (A2): bij mij zichtbaar als "the lock 69 times";
  - het onderdrukken van *Players can differ* bij NULL tegenover 0 (A3).
- **Ontwerp 3 heeft de zwaarste afwijking (C1).** Met 3 pogingen en feedback uit kreeg mijn
  eerste foute poging "Would show (feedback is off)" in plaats van de feedback. `info§7.19.1` zegt
  dat bij meer dan één poging feedback altijd getoond wordt. Daarnaast:
  - een eigen geldigheidstelling (C2);
  - Lock values met een kopie (C3): bij mij "B = empty (NULL)" terwijl de melding "default values"
    zegt;
  - PNP met een stand-in (C4).

### Volledigheid tegen de brief

| Brief | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Sessie: pogingen, feedback, review, solution, closed | ja | ja | ja |
| Adaptieve cyclus, end attempt | ja (Bees 5, hintknop) | ja ("Hint asked (costs no attempt)") | alleen geschetst, geen voorbeeld |
| "Eén player" en wat niet voorvertoonbaar is | ja, met de echte player | ja; PREV-03 met voorbeeld | ja; PREV-03 met voorbeeld |
| Outcomes, regels die liepen, waarom feedback (niet) | ja | ja, met *Before/After* | ja |
| Item session control (5 instellingen) | ja | ja | ja; `allow-skipping` alleen geschetst |
| Schudden, trekken, vastzetten | ja (A2) | ja | ja (C3) |
| Contextvariabelen | onder *More settings…* | **ja, een veld per declaratie** | alleen geschetst |
| PNP, `view`, taal | ja (`readAs`) | ja (eigen afleiding) | ja (stand-in) |
| Geldig antwoord met de melding van de auteur | ja (`checkResponses`) | ja (`checkResponses`) | alleen min-choices, eigen telling |
| Drie lagen, ernst, waarom, klik naar element, oplossing | ja | ja; laag 1 zonder voorbeeld | ja |
| Upgrades als aparte soort | ja | ja | ja |
| Literal-Schematron (ADR 0007) | alleen ontworpen | ja | ja |
| 30 meldingen, 200 items | ja | ja | ja |

## WebKit

- **Ontwerp 1.**
  - Alle zes paden werken, ook de echte player.
  - De `TypeError` bij Enter op een melding komt ook hier voor ("null is not an object (evaluating
    '$(`.ptog…`).focus')").
  - axe 0 in licht en donker.
- **Ontwerp 2.** Alle paden werken, ook F8 → Tab → Enter. axe 0 in licht en donker.
- **Ontwerp 3.**
  - Alle paden werken.
  - Enter in *Simulate PNP* doet niets.
  - axe: dezelfde contrastfout in donker als in Chromium.

## Toegankelijkheid

- **Ontwerp 1.**
  - axe 0 op de preview, op de lijst en op de bank, in licht en donker.
  - De keuzes van de echte player zijn `radio`'s in de toegankelijkheidsboom.
  - Zwak:
    - de crash bij Enter op een melding;
    - de focus naar `BODY` na Ctrl+Z en na het kiezen van een vraag;
    - F8 dat ook langs warnings en updates gaat.
- **Ontwerp 2.**
  - axe 0 overal, in beide engines.
  - F8, Tab en Enter vormen een volledig toetsenbordpad door de errors. De status zegt "Tab for the way
    out", en de focus gaat na een fix naar de volgende melding.
  - Klein: na de FB-01-fix staat de focus op de werkbalkknop *Next problem*.
- **Ontwerp 3.**
  - In donker: contrast 2,16:1 op de grijze plaatshouders van plaatjes zonder alt (`.muted`, 6–7
    keer).
  - Enter werkt niet in *Simulate PNP*.
  - F8 slaat de kaart over waar de focus na een fix op stond.
  - Wel goed: de melding voor de student is een `role=alert`.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 5 | 4 |
| Efficiëntie (2×) | 3 | 5 | 4 |
| Volledigheid (3×) | 4 | 4 | 3 |
| Consistentie (2×) | 4 | 5 | 4 |
| Foutpreventie (2×) | 3 | 4 | 2 |
| Toegankelijkheid (2×) | 3 | 5 | 3 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **54** | **69** | **51** |

Per criterium één zin bewijs:
- **Leerbaarheid.**
  - 2: de zin "You try this as [a student] with [1 attempt] · feedback stays…" en de kantlijn met
    "because"/"not" maken het scenario en de uitkomst leesbaar zonder uitleg, en PNP staat op de plek
    in de tekst.
  - 1: de drie kolommen van Print Preview zijn helder, maar "not said", "Score NULL of 1" en een
    instelling die pas na *Start over* werkt, vragen uitleg.
  - 3: het bonnetje is goed te lezen, maar een kaart heet "Feedback can be seen", en het scenario
    blijft ongemerkt van het vorige item staan.
- **Efficiëntie.**
  - 2: F8 alleen door errors, Tab naar de oplossing, Enter, en door naar de volgende: drie fixes zonder
    muis.
  - 3: Tab Tab Enter met "all 6" in één keer, maar F8 slaat een kaart over en dialogen negeren Enter.
  - 1: een fix kan alleen met de muis (Enter crasht), en F8 begint na elke fix weer bij 1.
- **Volledigheid.**
  - 1 en 2 bouwen bijna alles.
    - 1 heeft de echte player en `readAs`, maar de literal-Schematron-gevallen zijn alleen ontworpen.
    - 2 heeft contextvelden, `view` op outcomes en de Schematron-uitleg, maar geen echte player en
      geen XSD-voorbeeld.
  - 3: contextvariabelen, end attempt en adaptief zijn alleen geschetst, en geldigheid alleen voor
    min-choices.
- **Consistentie.**
  - 2: "Try it" is de naam uit stap 4–6 (ADR 0042, 0045). F9, *Draw again* en *Lock values* volgen ADR
    0014/0045, en de kaartjes met *Show where*/*Why* volgen stap 9.
  - 1 en 3: Word-metaforen die kloppen (Print Preview, spellingcontrole, Read mode, Editor-paneel),
    maar een andere naam en toets dan de "Try it" van eerdere stappen.
- **Foutpreventie.**
  - 2: volgt `show-feedback` en `lockedTemplateValues` precies; wel een fix die een nieuwe error maakt
    (MINMAX → BIND-03).
  - 1: A1–A3, en een vastgezette waarde die een onterechte PREV-01 kan geven.
  - 3: verbergt feedback tijdens de pogingen (C1), telt geldigheid zelf (C2), en de melding over
    "default values" klopt niet met wat de preview toont.
- **Toegankelijkheid.**
  - 2: axe 0 en een volledig toetsenbordpad door de problemen.
  - 1: een crash met focusverlies op het hoofdpad van pad 6.
  - 3: contrast in donker en Enter dat niet werkt in dialogen.
- **Uitstraling.** Alle drie rustig.
  - 1 lijkt het meest op Word.
  - 2 op een tekst met opmerkingen in de kantlijn.
  - 3 op een kassabon naast het blad.

## Advies

**Winnaar: ontwerp 2 ("The margin"). Nummer twee: ontwerp 1 ("Print Preview and the spelling
check").**

Ontwerp 2 volgt de spec en de besluiten het nauwst, en het heeft het beste toetsenbordpad door de
problemen. Het zegt ook het duidelijkst wat er gebeurde: de zin bovenaan, de kaartjes met "because",
en PNP op de plek in de tekst. De twee spec-punten (geen echte player, geen `readAs`) zijn bouwwerk.
Daarin is ontwerp 1 juist het voorbeeld.

### Herstellen in ontwerp 2

1. **De echte player** (`qti-components`, ADR 0001) in plaats van de stand-in, zoals ontwerp 1 het
   inbouwt.
   - *Players can differ* bij elk scoreverschil, ook NULL tegenover 0, samen met PREV-02 (aanvulling
     op ADR 0018).
   - Bij `completionStatus` niet (aanvulling op ADR 0033).
2. **PNP via `readAs`** (B1), met de weergave op de plek in de tekst zoals nu.
3. **Volgorde van de oplossingen:** de fix die bij het antwoordtype past, eerst (MINMAX-01: "At least 1"
   bij een single response). Een fix die een nieuwe error maakt, hoort niet vooraan.
4. **Een voorbeeld met een XSD-fout (laag 1)** in het item met 30 meldingen, en de IDREF-controle uit
   punt 4 van het spec-oordeel (Xerces en `data-catalog-idref`).
5. **De focus na een fix in de kantlijn** gaat naar de volgende melding, niet naar de werkbalk (zoals
   al gebeurt in pad 6).

### Overnemen uit ontwerp 1

- **De inbouw van de echte player:** events voor end attempt, `validate(true)` voor de eigen melding
  van de player, en de regel "This is one player: Citolab qti-components 9.6.2".
- **De FB-01-uitleg die de oorzaak noemt:** "When rule 1 runs, SCORE has no score yet … So the test is
  never true", met *Move rule 1 after rule 2*. Die fix hoort naast *Show it when FEEDBACK is …*.
- ***Show hidden* (¶, Ctrl+Shift+8):** verborgen feedback gestippeld tonen, zoals verborgen tekst in
  Word.
- ***Try every question now*** in de Checkup, in stukken, zodat de pagina bedienbaar blijft.
- **De voorbeeldkandidaten** bij de scoring ("right answer, no answer, “Spider” …"), zodat zichtbaar is
  waarmee de preview-signalen gevonden zijn.

### Overnemen uit ontwerp 3

- **"The voice reads"** als genummerde lijst in voorleesvolgorde, met "is read as" en "skipped", naast
  de weergave in de tekst.
- **Het glossarium-woord als knop** die de definitie openklapt: zo ziet de docent wat de student
  krijgt bij "on demand".
- **De melding voor de student als `role=alert`.**
- ***Remove all 6 broken links*** voor CAT-01 als voorbeeld van "allemaal tegelijk". Ontwerp 2 kent die
  vorm al ("all 7").

## Beslispunten

### 1. Naam en toets van proberen

*Try it*, zoals in stap 4–6, met F5 heen en terug en Shift+F5 voor *Start again*. Ctrl+F2 (Print
Preview van Word) mag een tweede toets zijn.

### 2. Waar staan de scenario-instellingen?

In Properties van de proefsessie, met het belangrijkste als zin boven de vraag (ontwerp 2).
- Een instelling wijzigen start de sessie opnieuw en zegt dat.
- Per item onthouden is goed, maar de zin moet het tonen. Ontwerp 3 liet 3 pogingen en PNP ongemerkt
  meegaan naar een ander item.

### 3. F8

F8 loopt door de errors; zijn die op, dan door de warnings (ontwerp 2, ADR 0005). Na een fix gaat de
focus naar de volgende melding, en de volgende F8 begint daar, niet bij 1.

### 4. Feedback-zichtbaarheid

Eén functie in `packages/qti-model` volgens de aanvulling op ADR 0033 §1–5 (spec-oordeel, punt 1). De
vorm van ontwerp 2 (`fbOff`/`visible`) is het model.

### 5. Lock values

Alleen `lockedTemplateValues` (spec-oordeel, punt 2). In de melding over de onhaalbare voorwaarde staat
geen telling van "the lock".

## Bewust niet gedaan

- De echte player van ontwerp 1 niet vergeleken met de engine over veel sessies. Voor de verschillen
  (NULL tegenover 0, `completionStatus`) volg ik het spec-oordeel.
- Het adaptieve item (ontwerp 1, Bees 5) en de end-attempt-knop niet zelf doorlopen. Het spec-oordeel
  bevestigt ze in 1 en 2.
- De literal-Schematron-uitleg niet in de UI gezien: geen van de voorbeelden heeft zo'n geval.
- De bron in `bron/` niet zelf gereviewd. Voor de code volg ik het spec-oordeel.
