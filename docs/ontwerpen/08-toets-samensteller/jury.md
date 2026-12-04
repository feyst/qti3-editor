# Jury — ontwerpstap 8: toets-samensteller

Datum: 2026-12-04 · Jury: ux-jury, met het spec-oordeel van de spec-analist
([jury-anon/spec-oordeel.md](jury-anon/spec-oordeel.md)) · Beoordeeld: de geanonimiseerde kopieën in
`jury-anon/ontwerp-1..3` (`index.html`, `kaart.md`, `rationale.md`). Niet gekeken in `variant-*`.

## Werkwijze

- **De zes paden uit de brief** in elk ontwerp zelf doorlopen, in headless Chromium (Playwright
  1.65.1), zoveel mogelijk met het toetsenbord. De knoppen *Do it for me* en *Fill in all six* heb ik
  niet gebruikt. Na elke stap zijn de focus en `role=status` gelogd.
- **WebKit** (Playwright WebKit 2388): alle zes paden in elk ontwerp nog een keer in één doorloop,
  plus axe in licht en donker. Schermafbeeldingen `wk-o<n>-*`.
- **Slepen** in elk ontwerp getest met `dragTo` (een rij verplaatsen, en in 1 ook vanuit het pakket),
  naast de toetsen Alt+Shift+pijl.
- **Schaal:** de toets van 60 vragen in 6 secties geopend en ingeklapt.
- **XML** na de paden uit de XML-weergave gehaald en gevalideerd met `spec/tools/validate.mjs`
  (libxml2) en `validate-xerces.mjs`.
- **axe-core 4.14** (WCAG 2.2 AA) getest op het overzicht, de score- en regelbladen, de XML, de
  simulatie, de 60-vragentoets en in donker.
- **Het spec-oordeel** van de spec-analist is verwerkt (ADR 0036 en 0037 als maatstaf).

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/).

## De drie richtingen

| | Ontwerp 1 "De toets als overzicht" | Ontwerp 2 "The test as an outline" | Ontwerp 3 "Het draaiboek" |
|---|---|---|---|
| Hoofdvlak | tree als de Overzichtsweergave van Word; labels op de regels; *Show settings* (Ctrl+Shift+8) zet de geldende waarde met bron op elke regel | treegrid met kolommen *Selection and order*, *Attempts*, *Time*, *Points*; geërfd grijs met "from section A" | één treegrid: rijen = niveaus, kolommen = regels (*Pick*, *Order*, *Time*, *Tries*, *Weight*, *Path*) **plus een kolom per gesimuleerde afname** |
| Instellen | Properties per niveau; eerste optie = geërfde waarde met bron | Properties per niveau ("Same as above: 2 (section Section A)") | direct in de cellen; Properties voor de rest |
| Sprong | dialoog als zin: "If [the points in] [Section A] are [less than] [3] then [skip] [Section B]" | dialoog: "If [the score of Section A] [is less than] [3] then go to [the end of the test part]", met de formule en "Skips: Section B (5 items)" | zin in een rij onder de sectie: "After this, if [the score of Section A] [is less than] [3]: [skip Section B]" |
| Score | blad *Points* (som/percentage, "counts ×", tags, feedback) | blad *Test score* (som/percentage, gewicht, categorie, feedback per drempel) + *Rules* met *Edit rules myself…* | zin "The test score is […]" onderaan de tabel; berichten als zin; *Scoring* met een kolom per afname |
| Simulatie | *Run through* (F9): seed + soort leerling; resultaat op de regels ("#3 right · 1 pt", "skipped: jump …") | *Try the test* (F9): seed + soort leerling of per vraag; route, selectie en uitkomsten | altijd zichtbaar: twee afnamekolommen met soort leerling en seed |
| Engine | eigen verloop + `createItemSession`/`runOutcomeProcessing` | **`createTestSession`** uit `packages/qti-model` | eigen verloop + `createItemSession`/`runOutcomeProcessing` |

## Wat ik tegenkwam, per pad

### Pad 1: 8 vragen in 2 secties, lineair, één part

- **Ontwerp 1.** In het pakket q01, Space, 3× Shift+↓, Enter: "4 questions added to Section A".
  Ctrl+Enter maakt Section B (met de TEST-08-melding tot er iets in staat), daarna hetzelfde voor
  q05–q08. **Ongeveer tien toetsen.** Ook slepen werkt (een rij verplaatsen en een vraag uit het
  pakket); een vraag uit het pakket komt wel achteraan de sectie, niet bij de plek van loslaten.
- **Ontwerp 2.** In het pakket 4× Space+↓, Enter: "4 items added to Section A". Werkbalk *Section*,
  dan 5× Space+↓, Enter. Een bereik kiezen met Shift+↓ zag ik niet. Slepen en Alt+Shift+↑ werken.
  - De toegankelijke rijnamen hebben een loze punt: "Item Fractions 1 (item-01). . Attempts …".
- **Ontwerp 3.** Insert op de sectie: dialoog "Add the next [4] unused questions of the package", of
  vinkjes met zoeken. **Enter** voegt er vier toe. *Section*, Insert, `5`, Enter. Slepen en
  Alt+Shift+↓ werken ("Speed 1 moved down: now 3 of 3").

### Pad 2: sectie B "kies 3 van 5, gehusseld"

- **Ontwerp 1.** Section B kiezen, in Properties *Pick* (Space): de focus gaat zelf naar het getal.
  `3`, en *Shuffle the order*. De kop zegt "pick 3 of 5 shuffled".
  - Na het getal blijft de eerste Tab in het veld hangen (het paneel wordt opnieuw getekend); pas de
    tweede Tab gaat verder.
- **Ontwerp 2.** Properties › *Choose* `3` (Tab) en *Shuffle*: "Choose 3 of 5", "Shuffled". De
  kolom toont "choose 3 of 5, shuffled".
- **Ontwerp 3.** Enter in de rij, Tab, `3`, Tab, *shuffled* in de keuzelijst ernaast: **drie toetsen**.
  De afnamekolommen tonen meteen "not picked" bij twee vragen.
  - De keuze *shuffled* geeft geen statusmelding.

### Pad 3: 30 minuten voor de toets, 2 pogingen in sectie A

- **Ontwerp 1.** Toets › *At most* `30`; Section A › *Tries per question* › *2 tries*: "every question
  in Section A: 2 tries. A question can still set its own." Een vraag in A zegt in Properties "Same
  as Section A: 2 tries"; *Show settings* zet "2 tries (from Section A)" op elke regel en "1 try
  (default)" op de vragen van B.
- **Ontwerp 2.** Hetzelfde in Properties; de kolom *Attempts* toont 2 vet op A en "2 (from section
  Section A)" grijs op de vragen. De status zegt "2 here (and below, unless set lower)": "lower"
  klopt niet, een vraag kan ook hoger zetten.
- **Ontwerp 3.** In de cellen: `30` in de tijdkolom van de toets, `2` in *Tries* van Section A. De
  vragen tonen "↑ 2, from Section A".

### Pad 4: "als SCORE sectie A < 3, sla sectie B over"

- **Ontwerp 1.** Section A › *Add a jump…*: de zin staat al op "the points in Section A, less than …
  skip Section B". `3`, Enter: "In QTI the jump goes to EXIT_TESTPART. The editor keeps the points in
  Section A in the test result SCORE_A". De kop van B zegt "skipped if …".
  - "leave this section" staat ook in de keuzelijst bij een sectie direct in het part (spec B2).
  - De dialoog toont vóór OK niet wat er wegvalt.
- **Ontwerp 2.** Section A › *Jump after this…*: alles staat al goed ingevuld, met de formule
  `SCORE_A < 3.0` en **"Skips: Section B (5 items)"** vóór OK. Eén Enter. De sprong is een eigen rij
  in het overzicht. Het doel heet wel "the end of the test part", niet "skip Section B".
- **Ontwerp 3.** *Path rule for Section A* › *After this, if…*: de zin staat op "the score of Section
  A, is less than 3", maar de actie op "leave this part of the test"; ik moest *skip Section B*
  kiezen. Daarna toont afname 2 ("every second question right", 2 van 4 in A) **meteen** "skipped by
  the rule on Section A" op alle vragen van B. Dat is het sterkste moment van dit ontwerp.

### Pad 5: percentage, gewicht 2 op één vraag, feedback bij ≥ 70%

- **Ontwerp 1.** Blad *Points*: radio *A percentage*, "q03 counts [2] times" ("The editor adds the
  weight W to the score and to the most points possible"), *Add feedback…* met 70% en een tekst al
  ingevuld, Enter. Onder de tabel: "A question skipped by a jump still counts in the most points
  possible."
  - Rules toont `SET SCORE_A = SUM(TEST_VARIABLES(SCORE, section: A))` **zonder gewicht**, terwijl de
    toetsscore wel weegt. Een dubbeltellende vraag in A telt in de sprong dus één keer.
- **Ontwerp 2.** Blad *Test score*: *Percentage of the maximum*, gewicht 2 bij item-03, en in de
  feedbacktabel drempel, titel en tekst, *Add feedback*. De tabel toont het maximum uit de engine
  (seed 42). Rules schrijft de NULL-guard en `SCORE_A` met `weight-identifier`.
  - Het veld heet zichtbaar "At least", maar de toegankelijke naam is "Threshold" (WCAG 2.5.3).
  - De kolom "in words" op het Rules-blad is jargon: "variable in all items (variable-identifier
    SCORE, weight-identifier WEIGHT, section-identifier A)".
- **Ontwerp 3.** De zin onder de tabel op *a percentage of the highest possible score*, `2` in
  *Weight* van Speed 3, *Message of the test*: de zin staat al op "at the end … the percentage is at
  least 70", alleen de tekst typen. Per afname: "8 of 8 = 100%" en "shown/not shown".
  - Het kiezen van *percentage* gaf geen nieuwe statusmelding.

### Pad 6: verloop simuleren met een seed en de score zien

- **Ontwerp 1.** F9: "Run through, seed 4711: score 2 of 8 points · 25% · no feedback". *All right*
  geeft 8 van 8 = 100% met de feedback; *Wrong in the first section, then right* geeft 0 van 8 en
  sectie B overgeslagen. Op elke regel staat wat er gebeurde. *How this score was worked out* toont
  de outcomes. Daar staat **`TEST_FEEDBACK NaN`** in plaats van de identifier.
- **Ontwerp 2.** F9 (*Try the test*): seed 42, 7 items, 100%, **met de feedback zoals de kandidaat
  hem ziet** ("Well done / You passed."), de selectie ("chose 3 of 5; not selected: item-05,
  item-07") en de route. *First section wrong*: 0 van 8, en "3 items were skipped by a jump but still
  count in MAXSCORE: they were selected (ADR 0036)". *Wrong, then right* geeft 62,5%: A scoort met 2
  pogingen, B niet. *Per item (below)* laat je zelf per vraag kiezen.
- **Ontwerp 3.** De afnamekolommen staan er altijd. Seed van afname 1 op 7: andere vragen gekozen.
  Afname 2 op *answers everything wrong*: **"0 of 5 = 0%"**. Het maximum telt de overgeslagen vragen
  van B niet mee; volgens ADR 0036 moet het 0 van 8 zijn (spec D2). Seed en soort leerling wijzigen
  geeft geen statusmelding.

### Schaal: 60 vragen in 6 secties

- **Ontwerp 1.** Alt+Shift+1: acht regels met per kop "10 questions · 12 points · pick 5 of 10".
- **Ontwerp 2.** *Show: parts and sections*: acht rijen, met keuze en pogingen per sectie.
- **Ontwerp 3.** Ingeklapt acht rijen, met per afname "7 of 10".

## Geldigheid en spec (spec-oordeel en eigen controle)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| XSD (libxml2 + Xerces), XML na de paden | geldig | geldig | geldig |
| Sectiescore als ADR 0037 §2 | **nee**: geen NULL-guard, geen `view="author"` (B1); bovendien zonder gewicht | **exact**, met opruimen en herkennen | **nee**: geen guard, geen default, geen `view` (D1) |
| EXIT_SECTION (ADR 0037 §1) | ook aangeboden bij een sectie direct in het part (B2) | juist | juist |
| Overgeslagen vragen in het maximum (ADR 0036) | juist (max 8) | juist, en gemeld in Try the test | **fout**: 0 van 5 i.p.v. 0 van 8 (D2) |
| TEST-09 | warning | warning + uitleg bij *Submitting* | via `validate` |
| Toetsverloop | eigen simulatie (A1) | `createTestSession` | eigen simulatie (A1) |

### Volledigheid tegen de brief

| Brief-eis | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| 1. samenstellen, genest, parts, slepen én toetsenbord | gebouwd; meer parts alleen in de kaart | gebouwd, ook *Test part* | gebouwd, ook een tweede part |
| 2. regels per niveau met overerving | gebouwd (Properties + *Show settings*) | gebouwd (kolommen + Properties) | gebouwd (kolommen + Properties) |
| 3. pre-conditions en branch rules in gewone taal | gebouwd (*Ask only if…*, *Add a jump…*) | gebouwd (*Only if…*, *Jump…*, eigen formule) | gebouwd (zinnen in de padrij) |
| 3. met de formulewerkmap eronder | Rules alleen lezen; eigen formule alleen in de kaart | formule in de dialoog; *Edit rules myself…* | Scoring alleen lezen |
| 4. som/percentage, gewichten, categorieën | gebouwd (tags) | gebouwd (categorieën als `CATEGORY_<c>`) | gebouwd |
| 4. outcome processing met groep F in de werkmap | alleen lezen; `number-*` in de kaart | gebouwd (fn.js van stap 4) | alleen lezen |
| 4. test feedback | `atEnd` gebouwd; `during`, part en `hide` in de kaart | `atEnd` gebouwd; `during`, part en `hide` geschetst | `atEnd` en `during` gebouwd |
| 5. simuleren met seed, score met de engine | gebouwd | gebouwd, met `createTestSession` | gebouwd (twee vaste afnames) |
| item-ref: variable mapping, template-default | één mapping gebouwd; template-default in de kaart | beide gebouwd | Properties |
| rubric blocks, section-ref, CAT | kaart | geschetst | kaart / CAT-adres gebouwd |
| 6. 60 vragen in 6 secties | goed | goed | goed |

Geen van de drie mist een QTI-onderdeel zonder plek. Ontwerp 2 heeft het meest gebouwd en is het
enige met bewerkbare outcome processing. Ontwerp 1 en 3 laten de werkmap alleen lezen.

## WebKit

Alle drie werken in WebKit zoals in Chromium:
- **Ontwerp 1.** Alle zes paden. *All right* geeft 8 van 8 = 100% met de feedback. axe: 0 meldingen
  (licht, donker, Run through).
- **Ontwerp 2.** Alle zes paden en slepen ("Item moved after item Percentages 1"). axe: 0 meldingen.
- **Ontwerp 3.** Alle zes paden; afname 2 geeft ook hier "0 of 5 = 0%". axe: dezelfde contrastfout in
  donker als in Chromium.

## Toegankelijkheid

- **Ontwerp 1.** axe schoon in alle toestanden en beide engines. De tree heeft `aria-level` en
  `aria-expanded`; statusmeldingen zeggen wat er gebeurde. De Tab die na *Pick* één keer blijft hangen
  is een kleine val.
- **Ontwerp 2.** axe schoon in alle toestanden en beide engines. Punten: "At least" met de naam
  "Threshold" (2.5.3), en loze punten in de rijnamen.
- **Ontwerp 3.** axe in donker: `color-contrast` op `#sen-score` (2 elementen), in beide engines.
  Keuzelijsten en tekstvelden in de cellen van de treegrid werken met Enter en Tab. Enkele wijzigingen
  (volgorde, percentage, seed, soort leerling) geven geen statusmelding.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 5 | 4 | 4 |
| Efficiëntie (2×) | 4 | 4 | 5 |
| Volledigheid (3×) | 3 | 5 | 3 |
| Consistentie (2×) | 4 | 5 | 4 |
| Foutpreventie (2×) | 3 | 5 | 2 |
| Toegankelijkheid (2×) | 4 | 4 | 3 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **58** | **67** | **53** |

Per criterium één zin bewijs:
- **Leerbaarheid.**
  - 1: de Word-overzichtsweergave met *Show settings* en een sprong als zin die al op "skip Section
    B" staat; de docent ziet geen identifier.
  - 2: de sprongdialoog laat vóór OK zien wat wegvalt, maar het doel heet "the end of the test part"
    en het Rules-blad spreekt jargon.
  - 3: de afnamekolommen laten het effect van elke regel meteen zien, maar de tabel is breed en de
    padzin begint op "leave this part".
- **Efficiëntie.**
  - 3: vier vragen met Insert+Enter en "kies 3 van 5, gehusseld" in drie toetsen, direct in de rij.
  - 1: tien toetsen voor pad 1, maar een extra Tab bij *Pick*.
  - 2: Space+↓ per vraag in het pakket, en de sprong met één Enter.
- **Volledigheid.**
  - 2 bouwt parts, *Only if*, eigen formules, bewerkbare outcome processing, template-defaults,
    variable mappings en categorieën.
  - 1 en 3 laten de werkmap alleen lezen; 1 heeft meer parts en `access="during"` alleen in de kaart.
- **Consistentie.**
  - 2 volgt ADR 0034 (werkmap, formulenotatie), ADR 0036/0037 exact, en gebruikt dezelfde
    `createTestSession` als de preview van stap 11.
  - 1 en 3 hebben elk een eigen verloop (spec A1).
- **Foutpreventie.**
  - 2: NULL-guard, opruimen, EXIT_SECTION alleen waar het kan, en de melding over overgeslagen vragen
    in het maximum.
  - 1: geen guard (B1), "leave this section" op het hoogste niveau (B2), en `SCORE_A` zonder gewicht.
  - 3: een fout maximum dat de docent als percentage ziet (D2), plus geen guard en geen default (D1).
- **Toegankelijkheid.**
  - 1 en 2: axe schoon in beide engines, elk met een kleine val (Tab-hang, naam "Threshold").
  - 3: een contrastfout in donker en wijzigingen zonder statusmelding.
- **Uitstraling.** Alle drie zijn rustig en Word-achtig. 1 is het kaalst, 2 een tabel met grijze
  overerving, 3 een brede tabel met afnamekolommen.

## Advies

**Winnaar: Ontwerp 2** ("The test as an outline"), 67. **Nummer twee: Ontwerp 1** ("De toets als
overzicht"), 58. Ontwerp 3 volgt met 53.

Waarom ontwerp 2 wint:
- Het is **spec-juist volgens onze eigen besluiten**: de sectiescore in de standaardvorm van ADR
  0037, EXIT_SECTION alleen waar het kan, en overgeslagen vragen in het maximum (ADR 0036), met een
  melding in *Try the test*.
- Het gebruikt **`createTestSession`** uit het model. Editor en preview (stap 11) geven dan hetzelfde
  verloop.
- Het is het meest volledig gebouwd, met **bewerkbare outcome processing** in de werkmap van stap 4.

Ontwerp 1 heeft het duidelijkste gewone pad voor een docent, en ontwerp 3 laat het effect van regels
het snelst zien. Uit beide komt een overname.

### Herstellen in Ontwerp 2

1. **Het doel van een sprong in gewone taal**: "skip Section B" als keuze, met het `target` dat de
   editor uitrekent (zoals 1 en 3), naast "go to …".
2. **De kolom "in words" op het Rules-blad** in de zinnen van ADR 0034 ("the points of all items in
   Section A, each times its weight"), niet de attribuutnamen.
3. **Toegankelijke namen gelijk aan het label** ("At least", niet "Threshold"), en de loze punt uit
   de rijnamen.
4. **Een bereik kiezen in het pakket** met Shift+↓ (zoals 1), naast Space.
5. **Statustekst** "2 here (and below, unless set there)".
6. **Properties korter**: de zeven sessie-instellingen onder één kop met alleen de afwijkingen open.
7. **Wat geschetst is, bouwen**: test feedback `during`, op een part en `hide`; rubric blocks.

### Overnemen in Ontwerp 2

Uit **Ontwerp 1**:
1. ***Show settings* (Ctrl+Shift+8)**: op elke regel de geldende waarde met bron, ook voor tijd en
   sessie-instellingen, niet alleen pogingen.
2. **Alt+Shift+1 / Alt+Shift+A** voor alleen koppen of alles, naast de keuzelijst *Show*.
3. **De sprongdialoog** die vooraf "skip Section B" voorstelt en na OK in de status zegt wat de editor
   in QTI maakt (EXIT_TESTPART, SCORE_A).
4. **De uitslag op de regels** na een doorloop ("#3 right · 1 pt", "not picked", "skipped: jump after
   Section A"), naast het paneel *Try the test*.

Uit **Ontwerp 3**:
1. **Afnamekolommen in het overzicht** (optioneel, *View › Sittings*): twee voorbeeldleerlingen naast
   elkaar die meteen tonen wat een regel doet. Ze komen uit dezelfde `createTestSession`.
2. **Een kolom per afname op het Rules-blad**, zodat elke regel per leerling zijn waarde toont.
3. **"Add the next n unused questions"** (Insert) als snelle invoeging.
4. **De leerling "is right at the second try"**: ontwerp 2 heeft hem als *Wrong, then right*;
   houd hem in de vaste lijst.
5. **Berichten als zin met "right away, during the test"** voor `access="during"`, en meerdere
   berichten tegelijk via een multiple-outcome (spec C1).

## Beslispunten

### 1. Eén verloop voor editor en preview

**Advies: altijd `createTestSession`** (ontwerp 2, spec A1). Geen eigen simulatie in de editor. De
preview van stap 11 bouwt erop.

### 2. Sprong: op de bron of op het doel?

**Advies: op de bron** ("after Section A, if … skip Section B"), zoals alle drie. *Only if…* blijft
voor een pre-condition op het doel. Het doel kiest de docent als "skip X"; de editor rekent het
`target` uit en opnieuw na verplaatsen.

### 3. Sectiescore

**Advies: de standaardvorm van ADR 0037 §2** (ontwerp 2), **met hetzelfde gewicht als de
toetsscore**. Een vraag die dubbel telt in de toets, telt ook dubbel in de sprong.

### 4. Afnamekolommen standaard aan?

**Advies: uit, met één klik aan.** Bij 60 vragen en zes regelkolommen wordt de tabel anders te breed.
In de kleine toetsen van de brief zijn ze het duidelijkst.

## Bewust niet gedaan

- Niet gekeken in `variant-*` en niet in de mapping van de lead (anonimiteit).
- De knoppen die een pad automatisch invullen niet gebruikt.
- Tijdslimieten niet in een afname getest (geen van de drie simuleert tijd).
- Geen schermlezer; alleen toegankelijke namen, `role=status` en axe.
- Niet gecommit.
