# Jury — ontwerpstap 4: scoring

Datum: 2026-11-27 · Jury: ux-jury, met spec-oordeel van de spec-analist; de a11y-check heeft de
jury zelf gedaan · Beoordeeld: geanonimiseerde kopieën in `jury-anon/ontwerp-1..3` (`index.html`,
`kaart.md`, `rationale.md`). Niet gekeken in `variant-*`.

## Werkwijze

- **De zes paden uit de brief**, in headless **Chromium en WebKit** (Playwright 1.65.1). Na elke
  stap zijn de focus en `role=status` gelogd. Laag 1 en de regel-editor zijn met het toetsenbord
  bediend. Een paar Properties-velden en het wisselen van item zijn met de muis gedaan, en
  apart geteld.
  - Stijlpaden van `jury-anon/` liggen één map dieper dan in `variant-*`. Voor ontwerp 1 en 3 heeft
    de testserver ze daarom teruggelegd naar `packages/ui` en `00b-visuele-herziening`.
- **Eén niet-triviale eigen regel**, in alle drie gebouwd en geteld: "als vraag 1 goed is én (vraag 2
  binnen ±0,5 óf vraag 2 ≥ 20), dan SCORE = 3, anders de som".
- **De score-tester naast de echte RP-engine.** Ik heb `packages/qti-model` (`rpEngine`) zelf gebundeld met
  rolldown. Daarna heb ik per ontwerp de XML van de eigen regel met dezelfde antwoorden door de engine
  gehaald (7–9 gevallen per ontwerp, met grenzen en lege antwoorden). Dat heb ik vergeleken met wat
  de tester van het ontwerp zegt.
- **XML** na de paden, gevalideerd met `spec/tools/validate.mjs` (libxml2) en `validate-xerces.mjs`.
- **axe-core 4.14** in de regel-editor, de kiezer of de dialogen, en het opzoeken. Focus op `body` na
  elke stap.
- **Spec-oordeel** van de spec-analist (serializer, herkenning, rekenaar). Hieronder samengevat.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/).

## De drie richtingen

| | Ontwerp 1 "Het scoreblad" | Ontwerp 2 "The score sheet" (werkmap) | Ontwerp 3 "De score als leesbare lijst" |
|---|---|---|---|
| Lagen | één blad dat verder opengaat | drie tabbladen: **Points · Variables · Rules** | drie lagen **onder elkaar** in één weergave |
| Laag 1 | zinnen met velden ("Question 1 gives [1] points when the answer is [exactly right]") | tabel per vraag: "How points are given" + punten; tabellen klappen open | tabel per vraag: "How it scores" + punten |
| Regel-editor | **zinnen met gaten** in een treegrid; een kiezer per gat | **formules in Excel-stijl** (`AND(…)`) per rij in een treegrid, met formulebalk, *Insert function* (Shift+F3), *Function arguments* en *Evaluate formula*; onder elke formule de zin | **APG-tree van zinnen**; elke deel-expressie is een knoop met een kiezer; Ctrl+Shift+I zet regels onder "Otherwise" van een nieuwe If |
| Tester | **kolommen met voorbeeldleerlingen** in het blad, met per regel wat er gebeurt | paneel *Try scoring* + kolom *Test* per regel + *Evaluate formula* + bewaarde testgevallen | paneel *Try answers* boven de boom, met waarden in de boom |
| Rekenaar | eigen evaluator | **de echte engine** (gebundeld) | engine voor de eindwaarden, eigen tracer voor de tussenwaarden |

## Wat ik tegenkwam

### Laag 1: kan een docent werken zonder regels te zien?

- **Ontwerp 2**: ja, volledig.
  - Het tabblad Points is een gewone tabel. "Points per answer" klapt de tabel open met
    "An empty field means any other answer".
  - MAXSCORE staat als "2 (computed)".
  - De balk noemt de vorm ("written as the 1EdTech template map_response").
  - Regels bestaan alleen op het tabblad Rules.
- **Ontwerp 1**: bijna.
  - Het blad is goed te lezen. Met de kolommen met voorbeeldleerlingen leg je een marge uit zonder
    tekst: Ben (12,9) springt naar "yes +1" zodra de marge 0,5 wordt.
  - Maar de docent ziet altijd "Start: SCORE is 0" en "MAXSCORE kept right by the editor": het blad
    is de regellijst.
- **Ontwerp 3**: bijna.
  - De tabel staat bovenaan, maar onder dezelfde scroll staan de alleen-lezen regels van laag 3.
  - **Focusfout op het gewone pad**: na Tab uit een gewijzigd veld in de puntentabel ("Points for
    Nitrogen", "at most") valt de focus op `body`. Dat gebeurt in Chromium én WebKit.

### De eigen regel (expressietaal zonder uitleg)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Aanpak | If boven aan het blad; *Stop the scoring here* in de then-tak; de oude regels zijn "anders" | idem met formule: `AND(RESPONSE_1 = CORRECT(RESPONSE_1), OR(EQUAL(CORRECT(RESPONSE_2), RESPONSE_2, tolerance-mode: absolute, tolerance: 0.5), RESPONSE_2 >= 20))`, Set 3.0, Stop | **Ctrl+Shift+I** zet de bestaande regels onder *Otherwise* van een nieuwe If; dan de voorwaarde kiezen |
| Toetsen / tekens / klikken | ~44 / 65 / 8 | **15 / 144 / 0** | 27 / 35 / 1 |
| Waar het stroef ging | De vraag waar "the correct answer of" bij hoort, en de marge, gaan via **Properties** (klikken). De kiezer biedt "Question 2 within ±" niet als kant-en-klare waarde. | De syntaxis `tolerance-mode: absolute` moet je kennen of via *Function arguments* vinden. De hint in de formulebalk noemt een voorbeeld en Shift+F3. | Nergens; "Question 2 is correct within ± 0.5" staat als kant-en-klare waarde in de kiezer |
| Zoeken op "at least" | geeft eerst `qti-or` ("at least one of …"), dan pas `qti-gte` | n.v.t. (`>=`) | idem als 1 |
| Leesbaarheid van het resultaat | haakjes in de zin, helder | de zin onder de formule met haakjes: "(question 2 is within ±0.5 … or question 2 is at least 20)" | **de samenvatting en het voorlezen laten de haakjes weg**: "Question 1 is correct and Question 2 is correct within ± 0.5 or the answer to Question 2 is at least 20" is dubbelzinnig. Alleen de inspringing van de boom toont de groepering. |

### Score-tester tegen de echte engine

| Ontwerp | Rekenaar | Mijn gevallen | Spec-analist |
|---|---|---|---|
| 1 | eigen evaluator | 9 van 9 gelijk aan de engine | **wijkt af** in randgevallen: mapping-grenzen bij single, `qti-substring` zonder `case-sensitive`, en een speling van 1e-12 bij `qti-equal` (ADR 0018 nr. 15 vergelijkt exact) |
| 2 | de engine zelf | 7 van 7 gelijk | geen afwijking |
| 3 | engine voor de eindwaarden, eigen tracer per rij | 7 van 7 gelijk; de tester meldt zelf "same" | goed opgelost, zolang de trace niet als score geldt |

### Geldigheid en spec (spec-analist en eigen controle)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| XSD (libxml2 + Xerces) | 5/5 geldig | 6/6 geldig | 3/3 geldig |
| ADR 0029-vorm, template bij één interactie | ja; marge-herkenning alleen met één tolerantiewaarde | ja, strikt (template `map_response`/`match_correct`, standaardvorm, marge) | **schrijft nooit een template** (tegen §1) |
| Lookup na de standaardvorm | blijft standaard | blijft standaard ("grade tail") | **maakt de scoring "own rules"** |
| Externe scoring (§5) | alleen een veld en een waarschuwing | precies §5 | alleen met de hand |
| Overige | — | adaptief zonder hintknop in de standaardstand: geen `completionStatus` (risico) | `adaptive="false"` staat vast (geopend adaptief item verliest het); lege `qti-correct-response` (VAL-01); geen area-mapping-writer en geen `template-location` |
| Wisselen tussen lagen | exacte kopie; de balk zegt welke regel afwijkt; teruggaan vraagt bevestiging | exacte kopie; dialoog met wat er verandert; "Back to standard" zonder verlies zolang gelijk | exacte kopie (RP identiek); dialoog *What/After/Why*; teruggaan somt op wat verdwijnt |

### Toegankelijkheid

- **axe**: schoon in alle geteste toestanden en engines, voor alle drie.
- **Focus op `body`**: ontwerp 1 en 2 nooit. Ontwerp 3 wel: na Tab uit een gewijzigd veld in laag 1.
  WebKit gaf bij ontwerp 3 ook een paginafout (`q.choices.map`).
- **Boom**:
  - Ontwerp 3 is een echte APG-tree. Elke knoop is een zin met het type ("gives yes/no"), en
    Ctrl+Shift+R leest de regel voor.
  - Ontwerp 2 is een treegrid. Elke rij heeft als naam de zin ("Row 2, level 1: If question 1 is
    correct and (…), then: Test: skipped."). De formule is een combobox met aanvulling.
  - Ontwerp 1 is een treegrid. Elk deel van een regel is een eigen knop ("… Gives a yes or no."), dus
    een rij is lang en spraakzaam, en de rij met de geneste If heeft **geen toegankelijke naam**.
- **Meldingen**: ontwerp 2 heeft meer live regions die tegelijk spreken (statusbalk, formulemelding,
  resultaat van *Try scoring* als `role=status`). Dat zijn dubbele en drukke meldingen.

### Bouwbaarheid

- **Ontwerp 2** gebruikt de engine als enige rekenaar. Het nieuwe component is een formuleparser
  en -printer; die zijn volgens de ontwerper elkaars omgekeerde, op alle 64 expressies getest.
  Eén bekend neveneffect: een float `1` wordt bij bewerken `1.0`.
- **Ontwerp 3** heeft een trace per expressie nodig uit de engine (callback; vraag aan model-dev).
- **Ontwerp 1** heeft een tweede rekenaar die al afwijkt. Die mag niet de bouw in.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 5 | 4 |
| Efficiëntie (2×) | 3 | 5 | 4 |
| Volledigheid (3×) | 5 | 5 | 3 |
| Consistentie (2×) | 4 | 4 | 4 |
| Foutpreventie (2×) | 3 | 4 | 2 |
| Toegankelijkheid (2×) | 3 | 4 | 3 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **57** | **68** | **51** |

Per criterium één zin bewijs:
- **Leerbaarheid.**
  - 2: laag 1 is een tabel zonder één regel, en voor de expert staat onder elke formule de zin.
  - 1: de voorbeeldkolommen leggen alles uit, maar het blad ís de regellijst.
  - 3: de laag 1-tabel staat boven alleen-lezen regels.
- **Efficiëntie.** De eigen regel kostte in 2 15 toetsen (plus getypte tekst), in 3 27 en in 1
  ongeveer 44 plus 8 klikken in Properties.
- **Volledigheid.**
  - 1 en 2 dekken de hele spec-brief, ook CC2-templates en `template-location`.
  - 3 schrijft geen templates, geen area mapping en geen `template-location`.
- **Consistentie.**
  - 1: de zin met velden van 3c.
  - 2: het Excel-model naast Word.
  - 3: de 3a-anatomie en Word-lijsten.

  Alle drie zijn passend.
- **Foutpreventie.**
  - 2: strikte herkenning en §5; alleen adaptief in de standaardstand is een risico.
  - 1: de tweede rekenaar wijkt af.
  - 3: verliest `adaptive`, schrijft een lege sleutel en valt uit de standaard bij een cijfer.
- **Toegankelijkheid.**
  - 2: rijen met een zinsnaam en geen focusverlies, maar drukke live regions.
  - 1: spraakzame rijen en een rij zonder naam.
  - 3: een goede APG-tree, maar focus op `body` in laag 1 en dubbelzinnig voorlezen.
- **Uitstraling.** Alle drie zijn rustig vakgereedschap.

## Advies

**Winnaar: Ontwerp 2** ("The score sheet"), 68. **Nummer twee: Ontwerp 1** ("Het scoreblad"), 57.
Ontwerp 3 volgt met 51.

Ontwerp 2 voldoet het best aan de vijf zware punten:
- laag 1 zonder regels;
- de hele expressietaal, met *Insert function*, *Function arguments* en *Evaluate formula* als
  bekende hulp;
- rijen met een zinsnaam;
- een exacte kopie bij het wisselen tussen lagen;
- de RP-engine als enige rekenaar.

### Overnemen in Ontwerp 2

Uit **Ontwerp 1**:
1. **Voorbeeldleerlingen als kolommen** naast de regels: meerdere antwoordsets tegelijk, met per regel
   "yes +1 → 2", "NULL, so no", "not reached". Ontwerp 2 heeft één testset in het paneel plus
   bewaarde testgevallen. Maak van de bewaarde gevallen kolommen in de Test-kolom, met de engine als
   bron.
2. **De gerichte kiezer** als alternatief voor typen: per gat "Needed here: yes or no", met uitgeschakeld
   wat niet past en de reden. In ontwerp 2 is dat *Insert function* met "Only what fits here"; zet
   "From this item" bovenaan, zoals in 1 en 3.
3. **De laagbalk die zegt wélke regel afwijkt** ("line 2 is not one of the standard forms").

Uit **Ontwerp 3**:
1. **Ctrl+Shift+I, "Put in If … otherwise"**: gekozen regels onder *Otherwise* van een nieuwe If zetten.
   Dat is de snelste structuurhandeling.
2. **Kant-en-klare waarden in de kiezer en de aanvulling**: "Question 2 is correct within ± 0.5",
   "Question 1 is answered".
3. **Voorlezen (Ctrl+Shift+R)** van de regel als zin, maar mét haakjes ("… and (… or …)").

### Herstellen in Ontwerp 2

1. **Adaptief in de standaardstand**: zet de auteur `adaptive` aan zonder hintknop, dan wordt het
   "eigen regels", met een melding. Zo staat het inmiddels in ADR 0029 §1; ADAPT-01 waarschuwt. Met
   hintknop wordt het de §2a-vorm.
2. **Live regions**: één `role=status` voor meldingen (R6). Het resultaat van *Try scoring* wordt
   een gewone tabel die alleen op verzoek of bij *Check* meldt.
3. **`1` → `1.0` bij bewerken**: behoud de lexicale vorm van ongewijzigde literalen.
4. **Zoek-rangorde**: "at least" mag niet eerst `qti-or` geven. Een exacte operatornaam gaat voor.

## Beslispunten

### 1. De vorm van de regel-editor

**Advies: een boom van regels (treegrid) waarin elke voorwaarde of waarde een formule is, met de zin
eronder. Dat is ontwerp 2, met de kiezer en de wrap-handeling van 1 en 3.**
- De **structuur** (If, Otherwise if, Otherwise, Set, Look up, Stop, Group) blijft een boom. Die is te
  bedienen met APG-toetsen, Alt+Shift-pijltjes en Ctrl+Shift+I.
- De **expressie** is één regel tekst. Een expert leest en debugt die het snelst; 64 operatoren in
  blokken of zinnen worden onleesbaar.
- Een **kiezer** (Insert function, gefilterd op het type van het gat) is er voor wie niet typt. Het
  resultaat is dezelfde formule.
- Wat typen niet levert, levert de kiezer wel: er komt nooit een half-ongeldige boom in QTI (concept
  in de herstelopslag, ADR 0013/0014).

### 2. De plaats van de score-tester

**Advies: allebei, met één bron.**
- Antwoorden voer je in een **paneel** in (*Try scoring*).
- Wat elke regel doet, staat **in het blad**, als kolom per bewaarde antwoordset (de voorbeeldkolommen
  van ontwerp 1).
- *Evaluate formula* is er voor één regel, stap voor stap.
- Alles rekent met de **RP-engine** (ADR 0018). De trace per regel en per expressie komt uit de
  engine (callback; vraag aan model-dev). Er is geen tweede rekenaar.

### 3. Functienamen vertalen (i18n)?

**Advies: de formule niet vertalen, al het andere wel.**
- **De formule** (`AND`, `EQUAL`, `CORRECT`) is één canonieke, Engelstalige notatie. Zo blijft hij
  uitwisselbaar tussen collega's en in documentatie, en blijft de parser eenduidig. De spec-analist
  vindt vertalen toelaatbaar mits de QTI-naam bereikbaar blijft. Wij kiezen voor één notatie.
- **Wel vertaald, via i18n-sleutels:**
  - de gewone namen in *Insert function* ("All true", "At least");
  - de beschrijvingen;
  - de zin onder elke formule;
  - de samenvatting in gewone taal.
- **Zoeken** werkt op de vertaalde naam, de formulenaam én de QTI-naam.
- **Nooit vertaald:**
  - identifiers (SCORE, RESPONSE_1);
  - base-type-waarden;
  - enumeraties die als waarde in de XML komen.

### 4. MAXSCORE bij eigen regels

**Advies: niet berekenen, wel vragen, en blijven controleren.**
- Bij de overstap naar eigen regels blijft MAXSCORE staan als de laatste berekende waarde. Hij heet
  dan "set by you".
- Uit willekeurige regels is geen maximum af te leiden (random, lookups, exit).
- De tester waarschuwt zodra SCORE boven MAXSCORE komt, met de knop "Set MAXSCORE to x" (ontwerp 2).
- Leeg laten mag (de spec zegt "should"), maar dan met een note: zonder MAXSCORE en `normal-maximum`
  geeft normalisatie op toetsniveau NULL (ADR 0021).

### 5. Hoe een lange RP leesbaar blijft

**Advies: vijf middelen tegelijk.**
1. **Inklappen** per If en per Group, met in de ingeklapte rij de zin ("If question 1 is correct …: 2
   rules").
2. **"In short"** bovenaan: de hele RP als genummerde zinnen, met haakjes waar de groepering ertoe
   doet. Inklapbaar, en altijd gelijk aan de rijen.
3. **Groepen met een naam** (`qti-response-processing-fragment` als "Group of rules", met een label
   als kop).
4. **Naar de plek springen**: vanuit Problems, en vanuit de Test-kolom naar de eerste regel die de
   score veranderde.
5. **Eén expressie per rij**: is een voorwaarde langer dan één regel, dan stelt de editor voor om een
   tussenuitkomst te maken met *Set* (de aanpak van ontwerp 1).

## Bewust niet gedaan

- Geen echte schermlezer, geen Firefox, geen RP van honderden regels.
- Niet elke expressie uit de catalogus zelf gemaakt; die volledigheid komt uit het spec-oordeel en uit
  de testscripts van de ontwerpers.
- Toetsaanslagen niet over alle paden geteld; wel voor de eigen regel.
