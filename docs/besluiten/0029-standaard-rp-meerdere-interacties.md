# 0029 — Standaard response processing voor items met meer dan één interactie

Datum: 2026-11-26 · Status: besloten (spec-analist, op vraag van de lead). Aangevuld 2026-11-27
volgens ADR 0032: regelvorm "bereik" (§2), adaptief-veilige variant (§2a), externe scoring (§5).
Aangevuld 2026-11-27 op vraag van stap 4: punten n, regelvorm "marge" (§2) en lookup-regels
(§2.3). Aangevuld 2026-12-04: "per gekozen antwoord" alleen voor identifier-responsen, en wat de
editor bij order, associate, match en gap match doet (§2b). Aangevuld 2026-12-04 (ADR 0042): vorm
"opnieuw proberen" (§2c). Aangevuld 2026-12-04 (stap 6): regelvorm "afgerond" voor float-responsen
(§2d). Aangevuld 2026-12-24 (B3, spec-analist): feedback na het indrukken (`END_<H>`), en
alleen hintknoppen houden een adaptief item open (§2e).

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
De standaardtemplates (`match_correct`, `map_response`, `map_response_point`) kennen alleen de
responsvariabele `RESPONSE` en de outcome `SCORE` (`info§2.5.1#RPTemplate`, RPT-01). Een item met
twee of meer interacties kreeg daarom geen response processing en scoorde niet. AUTH-05 meldt dat
wel, maar de editor moet zelf een werkende vorm schrijven. QTI schrijft geen vorm voor; dit is een
editorkeuze binnen de spec.

## Besluit

### 1. Wanneer welke vorm
- **Template**: precies één interactie, met responsvariabele `RESPONSE`, `adaptive="false"`, geen
  feedback- of lookup-regels, en een regel die een template exact nadoet: match met n = 1,
  mapping of area mapping. Bereik, marge, afgerond (§2d) en match met n ≠ 1 hebben geen template
  en gebruiken
  altijd de standaardvorm, ook bij één interactie. Dat blijft zoals in ADR 0014 en ADR 0020 §3: de templates werken in elke
  conforme player.
- **Standaardvorm (dit ADR)**: alle andere niet-adaptieve items. Dat zijn items met twee of meer
  interacties, met een andere response-identifier, of met feedback (ADR 0014: zodra er feedback
  bijkomt, wordt een template omgezet naar gelijkwaardige eigen regels, met een melding).
- **Adaptieve items** (`adaptive="true"`): de adaptief-veilige variant van §2a geldt alleen voor
  items waarvan het enige adaptieve gedrag hintknoppen zijn (ADR 0032 punt 3). Alle andere
  adaptieve logica blijft eigen werk (stap 5): stapsgewijze vragen, `numAttempts`, adaptieve
  templates zoals het officiële `Example05-feedbackBlock-adaptive`. Die RP wordt niet herkend en
  blijft onaangeroerd (§4).
- **Opnieuw proberen** (2026-12-04): een adaptief item in de vorm van §2c (hintknoppen mogen
  erbij) is ook een standaardvorm. Dit is de enige uitzondering op het punt hieronder.
- **Expliciet** (2026-11-27): een adaptief item waarvan het adaptieve gedrag niet alleen uit
  hintknoppen bestaat, valt **altijd** onder "eigen regels" (behalve de vorm van §2c).
  - Dat geldt ook voor een adaptief item zonder enige hintknop.
  - De editor herkent zo'n RP niet als standaardvorm en herschrijft hem nooit.
  - De scoringslaag toont "Scoring is custom (adaptive item)". MAXSCORE volgt dan de regels voor
    eigen regels.
- **"Adaptive" aanzetten in de standaardlaag zonder hintknop** leidt naar eigen regels, met een
  melding ("This item is now adaptive: scoring becomes custom. Add a hint button instead if you
  only want hints.") en Ctrl+Z om terug te gaan.
  - De bestaande standaardregels worden daarbij ongewijzigd overgenomen als beginpunt van de eigen
    regels.
  - Zolang geen regel `completionStatus` zet, meldt de problemenlijst dat via de bestaande regel
    ADAPT-01 (warning). Een adaptief item hoort dat te doen (info §2.2.2.3: "should set
    completionStatus to completed"); zonder die regel eindigt het item nooit.
  - De editor schrijft dus nooit zelf een standaard-RP zonder `completionStatus` voor een
    adaptief item.
- **Alleen menselijk gescoord** (geen enkele respons met een regel uit §2): geen response
  processing, zie §5.

### 2. De standaardvorm
`qti-response-processing` bevat, in deze volgorde:

1. **Nulzetting**: `qti-set-outcome-value SCORE` met `qti-base-value float 0`. Bij niet-adaptieve
   items is dit overbodig, omdat outcomes vóór elke response processing worden teruggezet
   (`info§2.2.2#Variables`). De regel maakt de vorm herkenbaar en onafhankelijk van de default.
2. **Eén `qti-response-condition` per responsvariabele die een sleutel heeft**, in de volgorde van
   de interacties in de item body. De keuze van de regel volgt de templates:

   | Sleutel in de declaratie | Regel (alleen `qti-response-if`, geen else) | Zoals template |
   |---|---|---|
   | `qti-area-mapping` (alleen base-type point) | if `not(isNull(R))`: SCORE := sum(SCORE, `qti-map-response-point` R) | `map_response_point` |
   | anders `qti-mapping` | if `not(isNull(R))`: SCORE := sum(SCORE, `qti-map-response` R) | `map_response` |
   | **bereik** (slider; de auteur koos "A range", ADR 0032 punt 2) | if `and(gte(R, lo), lte(R, hi))`: SCORE := sum(SCORE, float n) | — (eigen vorm) |
   | **marge** (integer/float met `qti-correct-response`; de auteur koos "± t" of "± t %") | if `equal[tolerance](correct(R), R)`: SCORE := sum(SCORE, float n) | — (eigen vorm) |
   | **afgerond** (R single **float** met een sleutel, zonder marge; §2d) | if `equalRounded[decimalPlaces, d](correct(R), R)`: SCORE := sum(SCORE, float n) | — (eigen vorm) |
   | anders `qti-correct-response` (niet float) | if `match(R, correct(R))`: SCORE := sum(SCORE, float n) | `match_correct` (bij n = 1) |
   | geen van vijf | geen regel (AUTH-01 meldt het) | — |

   **Punten n** bij match, bereik en marge: de `qti-base-value` in de `qti-sum` is een float n > 0
   (de punten die de auteur koos; standaard 1). Ook een integer-base-value met n > 0 wordt herkend;
   de editor schrijft altijd float. n ≤ 0 is geen herkende vorm. Bij mapping en area mapping
   bestaat geen n: de punten zitten in de `mapped-value`'s, en "2 punten" schaalt die.

   **Aanvulling (2026-12-24, doorloop grafische vragen, H1): n bij area mapping.** "Points for a
   right answer" deed niets bij select point en position object. De `mapped-value`'s schalen kan
   niet: dan is de area map niet meer de standaardvorm van ADR 0030 (`upper-bound` 1), en houdt de
   editor hem niet meer bij als de auteur een gebied verschuift. Daarom krijgt area mapping wél een n,
   in de regel: bij n ≠ 1 is de term `qti-product(float n, qti-map-response-point R)`
   (info§2.11.3.16, info§2.11.1.6); bij n = 1 blijft het de gewone term. De herkenning (§4) leest
   beide vormen. Het maximum (§3): MAXSCORE = n × het hoogste `mapped-value`, begrensd door
   `upper-bound`. Met n ≠ 1 is er geen template meer (zoals bij match). Bij position object heeft elk object (elke
   `qti-position-object-interaction`, met een eigen respons) zijn eigen n en zijn eigen manier van
   scoren, zoals elke andere vraag. De editor bewaart die per object in de state van de stage en
   toont het totaal van de stage als som. Mapping (`qti-map-response`) blijft zonder n.

   **De regelvorm "marge"**, exact:
   `qti-response-if` → `qti-equal` met `tolerance-mode` `absolute` of `relative` en een
   `tolerance`. Zijn operanden zijn, in deze volgorde, `qti-correct R` en `qti-variable R`.
   Daarna komt dezelfde `qti-set-outcome-value SCORE` als bij match.
   - **Volgorde.** Info §5.46.2 bepaalt het interval rond de eerste operand x en toetst de tweede
     operand y. De sleutel staat dus eerst.
   - **Interval.** Absolute: [x − t0, x + t1]. Relative: t0 en t1 zijn procenten. Bij een negatieve
     x loopt het interval van de kleinste naar de grootste grens (ADR 0018, nr. 11).
   - **`tolerance`.** Eén of twee niet-negatieve getallen, gescheiden door witruimte (ADR 0018,
     nr. 7–10). De editor schrijft één waarde bij een symmetrische marge.
   - **Grensvlaggen.** `include-lower-bound` en `include-upper-bound` (default true) worden herkend
     en bewaard. De editor schrijft ze alleen als ze false zijn.
   - **Respons.** R is single met base-type integer of float, en de declaratie heeft precies één
     correct-response-waarde. Een NULL-respons geeft NULL, dus geen punten.
   - **Niet herkend.** `tolerance-mode="exact"` (of geen mode) is geen marge. Dat is gewoon match,
     en de editor schrijft dan de match-regel.

   **De regelvorm "bereik"**, exact:
   `qti-response-if` → `qti-and` met precies twee operanden, in deze volgorde:
   - `qti-gte` met `qti-variable R` en `qti-base-value` (lo);
   - `qti-lte` met `qti-variable R` en `qti-base-value` (hi).

   Daarna komt dezelfde `qti-set-outcome-value SCORE` als bij match.
   - Beide `base-type`'s zijn gelijk aan het base-type van R (`integer` of `float`), met lo ≤ hi.
     De grenzen tellen mee (≥ en ≤).
   - De declaratie heeft een `qti-correct-response` binnen [lo, hi]: de sleutel van de auteur, en
     anders het midden. Bij integer wordt het midden naar beneden afgerond. Die waarde dient
     alleen voor de getoonde oplossing en voor AUTH-01; de score komt uit de grenzen.
   - Een NULL-respons geeft in `qti-gte` NULL, en dus geen punt.
   - Het bereik zelf staat alleen in de regel. Het model van de editor bewaart lo en hi, en
     herkent ze bij openen uit de regel.

   Een else-tak is niet nodig. SCORE begint op 0, en de templates zetten in de else 0. Bij een
   NULL-respons geeft `qti-match` NULL, wat als onwaar telt. De score is dus gelijk aan die van
   de templates per interactie, opgeteld.
3. **Daarna eventueel lookup-regels** die de eindscore omzetten, bijvoorbeeld naar een cijfer:
   `qti-lookup-outcome-value identifier="O"` met precies één kind, `qti-variable SCORE`
   (info §5.87).
   - O is een andere outcome dan SCORE en MAXSCORE, heeft geen `external-scored` en heeft in zijn
     declaratie een `qti-interpolation-table` (info §5.78).
   - Een `qti-match-table` wordt niet herkend. Die zet "a source integer" om (info §5.90), terwijl
     SCORE float is. Bovendien biedt de editor match tables niet aan (ADR 0014).
   - Zonder treffer krijgt O de `default-value` van de tabel, anders NULL (ADR 0018, nr. 30–31).
   - Lookup-regels tellen niet mee voor MAXSCORE.
   - Bij herschrijven van het scoringsdeel blijven ze staan, net als feedbackregels.
4. **Daarna eventueel de feedbackregels** in de herkenbare vorm van stap 5 (ADR 0014) en §2b.
   Die staan altijd ná de scoringsregels en lookups, zodat feedback op de eindwaarde van SCORE of
   op het cijfer kan reageren.

### 2a. Adaptief-veilige variant (hintknoppen, ADR 0032 punt 3)
Voor een item met `adaptive="true"` waarvan het enige adaptieve gedrag een of meer hintknoppen
zijn. Het is de standaardvorm van §2 met twee extra blokken achteraan. Omdat outcomes bij
adaptieve items niet per poging worden teruggezet (info §2.2.2.3), is de nulzetting hier
noodzakelijk; dankzij die nulzetting kunnen de optelregels niet over pogingen heen oplopen.

1. De standaardvorm van §2, ongewijzigd: nulzetting, scoring, eventuele lookups en feedback.
2. **Per hintknop H** (een `qti-end-attempt-interaction` met `count-attempt="false"`, zodat een
   hint geen poging kost):
   - voorwaarde: `qti-and(qti-variable H, qti-or(qti-is-null(qti-variable FEEDBACK),
     qti-not(qti-member(qti-base-value identifier HINT_<H>, qti-variable FEEDBACK))))`;
   - dan: FEEDBACK := `qti-multiple(qti-variable FEEDBACK, qti-base-value identifier HINT_<H>)`.

   - **Waarom de guard** (gecorrigeerd 2026-11-27): FEEDBACK gaat bij adaptieve items mee naar
     de volgende poging. Zonder de guard voegt elke nieuwe hintpoging HINT_<H> opnieuw toe, want
     een multiple-container mag dubbele waarden bevatten. Model-dev vond dit met de item-sessie.
   - **Waarom de `qti-is-null`-tak**: zolang FEEDBACK nog NULL is, geeft `qti-member` NULL. Zonder
     die tak zou de eerste hint nooit verschijnen.
   - FEEDBACK is een outcome `multiple identifier` zonder default.
   - Bij de knop staat een `qti-feedback-block outcome-identifier="FEEDBACK" identifier="HINT_<H>"
     show-hide="show"`.
   - Een eenmaal gevraagde hint blijft zichtbaar, want FEEDBACK wordt niet teruggezet.
3. **Afronding**, als laatste regel: if `qti-or(qti-is-null(H₁), qti-not(H₁), …)` voor één knop.
   Bij meer knoppen geldt de voorwaarde "geen enkele knop ingedrukt": een `qti-and` van zulke
   `qti-or`'s, één per knop. Dan wordt `completionStatus` := `qti-base-value identifier
   completed`.
   - Een gewone inzending rondt het item af (info §2.5).
   - Een hintverzoek niet; de score van die poging telt dan nog niet als eindscore.
   - De `qti-is-null`-tak is er voor players die een niet-gebruikte knop als NULL doorgeven in
     plaats van `false`. Zonder die tak zou zo'n item nooit afronden.
   - `completionStatus` is ingebouwd en wordt niet gedeclareerd.
   - Aangevuld 2026-12-24 (§2e): "knop" is hier een hintknop (met `HINT_<H>`-blok). Een
     finish-knop telt niet mee, zodat hij het item afrondt.

Haalt de auteur de laatste hintknop weg, dan biedt de editor aan om terug te gaan naar
`adaptive="false"` en de gewone standaardvorm (met melding; Ctrl+Z draait terug).

### 2b. Feedback over antwoorden, en de hintpoging (2026-11-27)
**Probleem.** Een hintverzoek beëindigt een poging, en de RP loopt dan helemaal (info §5.45).
Zonder extra voorwaarde zetten de feedbackregels bij een hintpoging al "fout" (of "leeg") voor
wat de kandidaat op dat moment heeft ingevuld. Ontwerpers B en C van stap 5 vonden dit los van
elkaar. Hun voorstellen zijn inhoudelijk gelijk; dit is de gekozen vorm.

**Markeringen.** FEEDBACK is `multiple identifier`. Per vraag R en per gekozen moment komt er één
regel `if <voorwaarde>: FEEDBACK := qti-multiple(qti-variable FEEDBACK, base identifier <mark>)`.
- **Goed**, mark `<R>_RIGHT`: dezelfde toets als de scoringsregel van R. Dat is `qti-match`
  (correct), `qti-equal` (marge), `qti-equal-rounded` (afgerond, §2d) of `qti-and(gte, lte)`
  (bereik). Bij mapping en area mapping
  bestaat geen goed/fout per vraag; daar werkt "score at least" op SCORE.
- **Fout**, mark `<R>_WRONG`: standaard "fout of leeg", dus
  `qti-or(qti-is-null(R), qti-not(<toets>))`.
  - De `qti-is-null`-tak is nodig, omdat de toets bij een lege respons NULL geeft (info §2.11);
    `qti-not(NULL)` is NULL, en dan zou een lege respons nooit "fout" opleveren.
  - Dit is de vorm van B.
- **Leeg**, mark `<R>_EMPTY`: `qti-is-null(R)`. Alleen als de auteur er aparte feedback voor
  kiest.
  - Bestaat er voor R ook een EMPTY-regel, dan schrijft de editor de WRONG-voorwaarde als
    `qti-and(qti-not(qti-is-null(R)), qti-not(<toets>))`, de vorm van C.
  - Zo krijgt een lege respons alleen "leeg" en niet ook "fout". Beide vormen worden herkend.
- **Per gekozen antwoord** (aangevuld 2026-12-04): de feedback in een keuze heeft
  `outcome-identifier="FEEDBACK_<R>"` en als `identifier` de identifier van die keuze. De outcome
  `FEEDBACK_<R>` is altijd **base-type identifier** en single of multiple, want een
  feedback-outcome mag niets anders zijn (`info§5.93.1`, `§5.49.1`, `§5.52.1`; SHOW-01). De regel
  hangt af van de respons R:

  | R (interactie) | Outcome | Regel |
  |---|---|---|
  | identifier, single of multiple (choice, hottext, inline choice) | `FEEDBACK_<R>` met de cardinality van R | `FEEDBACK_<R> := qti-variable R` (C, punt 3) |
  | identifier, **ordered** (order) | `FEEDBACK_<R>` multiple | per keuze X met feedback: if `qti-member(base identifier X, qti-variable R)`: `FEEDBACK_<R> := qti-multiple(qti-variable FEEDBACK_<R>, base identifier X)`. Alleen aangeboden als `min-choices` kleiner is dan het aantal keuzes; anders staat elke keuze altijd in de volgorde en is de keuze uitgeschakeld met reden ("Every answer is part of the order"). |
  | **pair / directedPair** (associate, match, gap match) | — | Niet in de standaardlaag. *Feedback for this answer* is uitgeschakeld met reden ("In this kind of question an answer is part of a pair; use a rule of your own"). Er is geen operator die een identifier uit een paar haalt; alleen een opsomming van alle paren met X kan het, en die vorm wordt niet herkend. |

  - Waarom: `qti-variable R` geeft het type van R door. Bij ordered of pair zou `FEEDBACK_<R>` geen
    single/multiple identifier zijn (SHOW-01), of de regel zou een type-fout bevatten (RP-02).
  - `qti-member` geeft NULL bij een lege respons (`info§2.11.3`, qti-member); dat telt als onwaar,
    dus geen feedback. `qti-multiple` slaat de NULL-startwaarde over (`info§2.11.3.8`).
  - In een adaptief item met hintknoppen staan ook deze regels binnen de guard hieronder.
  - **Gelezen materiaal** met feedback in `qti-simple-associable-choice`, `qti-gap-text` of in een
    order-keuze met een andere regel blijft ongewijzigd: de RP is dan "eigen regels" (§4).
  - Herkennen: de member-vorm voor ordered hoort bij de herkende feedbackregels; één
    `qti-response-condition` per keuze, in de volgorde van de keuzes.
  - Bron: spec-oordeel stap 5, bevinding A1
    (`docs/ontwerpen/05-feedback/jury-anon/spec-oordeel.md`).
- **Op de score**: `SCORE_AT_LEAST_<n>` / `SCORE_BELOW_<n>` met `qti-gte`/`qti-lt` op SCORE. Een
  punt in n wordt `_`.

**Guard bij hintknoppen.** In een adaptief item met hintknoppen (§2a) staan alle feedbackregels
van dit hoofdstuk samen in één `qti-response-condition`.
- De voorwaarde is exact die van de afrondingsregel: "geen hintknop gebruikt". Dat is
  `qti-or(qti-is-null(H), qti-not(H))` per knop, en bij meer knoppen een `qti-and` daarvan. De
  voorwaarde is dus hetzelfde als die van C, gelijk aan B's `IF OR(IS_NULL(H), NOT(H))`.
- Binnen die tak staan de feedbackregels ongewijzigd, als geneste `qti-response-condition`'s.
- Bij een hintpoging verschijnt dus alleen de hint, en bij de echte inzending de feedback over
  de antwoorden.
- De hintregels zelf (§2a) en de feedback "after the hint" staan buiten deze guard.
- Een guard tegen dubbele marks is voor deze regels niet nodig. Ze lopen alleen bij de inzending
  die het item afrondt, en daarna is de sessie gesloten (info §2.2.2.3).
- Zonder hintknoppen (niet-adaptief) staan de feedbackregels zonder deze guard.
- Aangevuld 2026-12-24 (§2e): de guard gaat alleen over hintknoppen, niet over finish-knoppen.

**Volgorde in de RP** (vast, en zo herkend):
1. nulzetting;
2. scoring;
3. lookups;
4. feedback (bij hintknoppen binnen de guard);
5. hintregels;
6. afronding.

**Herkennen.** Alleen deze vormen, met deze marks. Een FEEDBACK-regel met een andere mark of
voorwaarde is een eigen moment en maakt de RP "eigen regels" (C, punt 5).

### 2c. Opnieuw proberen na een fout antwoord (2026-12-04)
Voor *After a wrong answer, let the student try again* (ADR 0042, besluit 1; spec-oordeel stap 5,
B1 en B2).

**Probleem.** Een adaptief item zet outcomes tussen pogingen niet terug: "For an Adaptive Item the
values of the outcome variables are not reset to their defaults" (info §2.2.2.3). Met de
markeringen van §2b in FEEDBACK (`qti-multiple(FEEDBACK, mark)`) blijft de feedback van een eerdere
poging dan staan: na fout en daarna goed toont het item "fout" én "goed", en elke foute poging voegt
de mark opnieuw toe. De hintvorm van §2b heeft dat probleem niet, want daar sluit de eerste echte
inzending het item.

**De vorm.** De standaardvorm van §2, met `adaptive="true"`, en deze verschillen:

1. **Twee feedback-outcomes, elk `multiple identifier` zonder default.**
   - `FEEDBACK`: alleen hint-marks (`HINT_<H>`, §2a). Blijft over pogingen staan; een gevraagde
     hint blijft zichtbaar.
   - `ATTEMPT_FEEDBACK`: de antwoordfeedback van §2b (`<R>_RIGHT`, `<R>_WRONG`, `<R>_EMPTY`,
     `SCORE_AT_LEAST_<n>`, `SCORE_BELOW_<n>`). De feedbackelementen voor antwoorden hebben
     `outcome-identifier="ATTEMPT_FEEDBACK"`. De naam valt bewust buiten het patroon
     `FEEDBACK_<R>`, zodat hij niet botst met een respons die ATTEMPT heet.
   - Per gekozen antwoord blijft `FEEDBACK_<R>` volgens §2b.
2. **Opnieuw opbouwen bij elke echte inzending.** De antwoordfeedback staat in één
   `qti-response-condition` met de voorwaarde "geen hintknop gebruikt" (§2b; zonder hintknoppen
   zonder die voorwaarde). Binnen die tak eerst:
   - `ATTEMPT_FEEDBACK := qti-null`;
   - bij een order-respons met de member-vorm van §2b ook `FEEDBACK_<R> := qti-null`.
     (`FEEDBACK_<R> := qti-variable R` overschrijft zichzelf al.)

   Daarna de feedbackregels van §2b, ongewijzigd, maar in `ATTEMPT_FEEDBACK`. `qti-multiple` slaat
   de NULL-startwaarde over (info §2.11.3.8).
   - Een hintpoging raakt deze tak niet. De antwoordfeedback van de vorige inzending blijft dus
     staan naast de hint.
3. **Hintregels** zoals §2a, in FEEDBACK, buiten de guard.
4. **Afronding**, als laatste regel: if `qti-and(<geen hintknop gebruikt>, qti-or(<alles goed>,
   qti-gte(qti-variable numAttempts, qti-base-value integer n)))`: `completionStatus :=
   completed`.
   - *Alles goed* is de goed-toets van elke gescoorde vraag (§2b), bij meer vragen in een
     `qti-and`.
   - De grens n ("Stop after n attempts", standaard 3) is optioneel. Zonder grens vervalt de
     `qti-or` en eindigt het item alleen bij goed. `max-attempts` helpt niet: "For adaptive items,
     the value of max-attempts is ignored" (info §7.19.1). Zonder grens geeft de editor een
     waarschuwing: een kandidaat die het nooit goed heeft, kan het item niet afronden.
   - `numAttempts` telt de lopende poging mee, en een hintpoging met `count-attempt="false"` telt
     niet (ADR 0033).
5. **Score.** De nulzetting van §2 aan het begin; de score van de laatste poging telt
   (info §2.2.2.3: "must only report the last set of outcomes"). Puntaftrek per poging is geen
   onderdeel van deze vorm; die vraagt eigen regels.

**Volgorde in de RP** (vast, en zo herkend): nulzetting; scoring; lookups; de antwoordfeedback
binnen de guard (eerst de NULL-zettingen); hintregels; afronding.

**Herkennen.** Deze vorm is een **standaardvorm**, naast de hintvorm van §2a (§1 aangepast).
Feedback die de auteur daarna toevoegt, schrijft de editor binnen de guard in `ATTEMPT_FEEDBACK`;
nooit achteraan met `FEEDBACK`. Een afwijking (andere outcome, geen NULL-zetting, regels buiten de
guard) maakt de RP "eigen regels".

**Nagerekend.** Voorbeeld `voorbeelden/0029-adaptief-opnieuw-proberen.xml`: een choice (MARS
goed), een hintknop, feedback "goed" (block), "Try again" (modal, bij `RESPONSE_1_WRONG`), feedback
bij de keuze VENUS, en afronding bij goed of na 3 pogingen. Het is geldig volgens libxml2 en
Xerces, en de regelcatalogus meldt niets. Met de item-sessie van `packages/qti-model`
(`rp.createItemSession`):

| Sessie | Poging | Resultaat |
|---|---|---|
| A | 1. VENUS | SCORE 0, ATTEMPT_FEEDBACK [RESPONSE_1_WRONG], FEEDBACK_RESPONSE_1 VENUS, niet af |
| A | 2. MARS | SCORE 1, ATTEMPT_FEEDBACK [RESPONSE_1_RIGHT] (de fout is weg), completed |
| B | 1. VENUS | ATTEMPT_FEEDBACK [RESPONSE_1_WRONG] |
| B | 2. hint | FEEDBACK [HINT_HINT_1], ATTEMPT_FEEDBACK [RESPONSE_1_WRONG] blijft, niet geteld |
| B | 3. MARS | SCORE 1, FEEDBACK [HINT_HINT_1], ATTEMPT_FEEDBACK [RESPONSE_1_RIGHT], completed |
| C | 1–3. VENUS, JUPITER, VENUS | elke poging één keer [RESPONSE_1_WRONG], na poging 3 completed (grens 3) |
| D | 1–2. hint, hint; 3. leeg | [HINT_HINT_1] één keer; bij de lege inzending [RESPONSE_1_WRONG], niet af |

**Gebouwd (2026-12-24, ontwerper-b).**
- **Instelling.** Item properties › General › *After a wrong answer, the student can try again*,
  met *Stop after* (geen grens, of 2 tot 10 pogingen; standaard 3). Zonder grens toont de rij de
  waarschuwing van punt 4. Bij eigen regels staat de rij uit, met de reden erbij.
- **Herkenning.** De instelling staat aan als het item adaptief is en `ATTEMPT_FEEDBACK` declareert.
  De grens is de `qti-gte(numAttempts, n)` in de afrondingsregel. Bij elke keer schrijven bouwt de
  editor de vorm opnieuw op uit de standaardvorm (`syncRetry` in `view/scoring.ts`); dat
  verandert niets als er niets veranderd is.
- **Aanzetten** (`setRetry` in `view/retry.ts`). Het item wordt adaptief. Antwoordfeedback
  (`<R>_RIGHT|WRONG|EMPTY`, `SCORE_AT_LEAST_`, `SCORE_BELOW_`) en de regels ervan gaan van FEEDBACK
  naar ATTEMPT_FEEDBACK, ook bij pop-ups. Nieuwe antwoordfeedback (dialoog, *Shown when*) komt
  daarna in ATTEMPT_FEEDBACK.
- **Uitzetten.** Alles gaat terug naar FEEDBACK en de vorm-regels verdwijnen. Met hintknoppen blijft
  het item adaptief en volgt de hintvorm van §2a; zonder hintknoppen wordt het item weer niet
  adaptief.
- **Getest.** `packages/editor/test/retry.test.ts` speelt sessies A, B en C van de tabel hierboven
  na en controleert XSD-geldigheid, aan en uit.

### 2d. Float-responsen: regelvorm "afgerond" (2026-12-04, stap 6)
**Probleem.** Een sleutel die template processing uitrekent, heeft vaak een afrondingsstaart:
prijs 1,05 × 3 is als float `3.1500000000000004`. De kandidaat typt `3.15`. De vorm "match" uit
§2 vergelijkt exact en geeft dan 0 punten voor het goede antwoord. Ontwerp 2 van stap 6 vond dit
in de trekkingentabel (`7.109999999999999`).

**Spec.**
- `qti-match` "should not be used to compare subexpressions with base-types of float"
  (`info§2.11.3.28`). Dat geldt ook voor `match_correct`, want dat template is een `qti-match`
  (`info§2.5.1#RPTemplate`). Voor floats zijn `qti-equal` en `qti-equal-rounded` bedoeld
  (`info§2.11.3.3`, `info§2.11.3.4`). EXPR-03 meldt het al bij een uitgeschreven `qti-match`.
- `qti-equal-rounded` rondt **beide** operanden af en vergelijkt dan (`info§2.11.3.4`,
  `info§5.47`). Het attribuut `rounding-mode` heeft als default `significantFigures` (XSD,
  `EqualRoundedDType`). De editor moet `decimalPlaces` dus altijd uitschrijven.
- `qti-round-to` levert de float die, als decimale tekst, de afgeronde waarde is
  (`info§2.11.3.43`). `round-to(3.1500000000000004, 2)` is dus dezelfde float als `3.15`.
- `qti-equal` zonder tolerantie (mode `exact`) lost het niet op: het vergelijkt even exact als
  match.

**Besluit.** Dit is een editorkeuze; de spec schrijft geen vorm voor.
1. **Scoring.** Een responsvariabele R, single, base-type **float**, met een sleutel en zonder
   marge, krijgt nooit `match` of `match_correct`. De regel wordt:
   `qti-response-if` → `qti-equal-rounded rounding-mode="decimalPlaces" figures="d"` met de
   operanden `qti-correct R` en `qti-variable R`. Daarna komt dezelfde
   `qti-set-outcome-value SCORE` als bij match.
   Dit geldt voor een vaste sleutel (`qti-correct-response`) en voor een berekende sleutel
   (`qti-set-correct-response`).
2. **Sleutel afronden.** Een berekende sleutel voor een float-respons schrijft de editor als
   `qti-set-correct-response` → `qti-round-to rounding-mode="decimalPlaces" figures="d"` om de
   formule. Dat is niet nodig voor de score (punt 1 rondt zelf af). Het zorgt wel dat de getoonde
   oplossing (`show-solution`) `3.15` is en niet `3.1500000000000004`.
3. **Aantal decimalen d.** De auteur ziet dit als *Decimals in the answer*. De standaard:
   - bij een vaste sleutel: het aantal decimalen zoals de auteur de sleutel typte (`12.5` → 1;
     `12` → 0);
   - bij een berekende sleutel: 2.

   De UI zegt wat het betekent: "Counts as right when it rounds to 3.15". Dus 3,145 tot en met
   3,1549… telt goed.
4. **Marge blijft.** Kiest de auteur "± t" of "± t %", dan blijft het de vorm "marge" van §2.
   Afgerond is alleen de standaard zonder marge.
5. **Integer-responsen** houden "match": hun rekenkunde is exact. Een float-formule voor een
   integer-respons is een typefout (TPL-01).
6. **Feedback** (§2b): de "goed"-toets van zo'n R is dezelfde `qti-equal-rounded`.
7. **Bij openen** herkent de editor de vorm volgens §4. Een bestaande match-regel of
   `match_correct` op een float-respons blijft herkend. De editor schrijft hem pas om bij de
   eerstvolgende wijziging van de scoring van die vraag, met een melding. EXPR-03 meldt hem
   intussen als warning.

**Catalogus.** EXPR-03 is uitgebreid naar de standaardtemplates. `match_correct`, `CC2_match`
en `CC2_match_basic` met een float-`RESPONSE` krijgen dezelfde warning als een uitgeschreven
`qti-match`. Er komt geen aparte regel voor de afrondingsstaart: met de vorm "afgerond" kan hij
geen 0 punten meer geven, en elke exacte vergelijking van floats valt onder EXPR-03.

**Nagerekend.** Voorbeeld `voorbeelden/0029-float-sleutel-afgerond.xml`: prijs `round-to(random-float
1–5, 2)`, sleutel `round-to(prijs × 3, 2)`, een text entry float, en de regel `equal-rounded` met
d = 2. Het is geldig volgens libxml2 en Xerces, en de regelcatalogus meldt niets. Met de prijs vast op 1,05
in `rp.createItemSession`:

| Vorm | Sleutel | 3.15 | 3.154 | 3.145 | 3.155 | 3.16 | leeg | Catalogus |
|---|---|---|---|---|---|---|---|---|
| match, sleutel niet afgerond (oud) | 3.1500000000000004 | **0** | 0 | 0 | 0 | 0 | 0 | EXPR-03 |
| equal-rounded, sleutel afgerond (dit besluit) | 3.15 | 1 | 1 | 1 | 0 | 0 | 0 | — |
| equal-rounded, sleutel niet afgerond | 3.1500000000000004 | 1 | 1 | 1 | 0 | 0 | 0 | — |
| match, sleutel afgerond | 3.15 | 1 | 0 | 0 | 0 | 0 | 0 | EXPR-03 |

`match_correct` met een float-`RESPONSE` geeft vandaag geen melding; dat is het gat dat de
uitbreiding van EXPR-03 dicht.

### 2e. Feedback na het indrukken, en de finish-knop (2026-12-24)
Voor de knop *Add feedback after pressing* in de popover van een end-attempt-knop (inventaris
"later", B3). Spec-oordeel: spec-analist, 24-12 (vragen 1–5).

**Hintknop en finish-knop.** De spec kent geen soorten knoppen: een `qti-end-attempt-interaction`
beëindigt alleen de poging en start de response processing (info §5.45). Wat de knop betekent,
bepaalt de RP. In deze ADR is een **hintknop** een knop met een `qti-feedback-block
outcome-identifier="FEEDBACK" identifier="HINT_<H>"`. Een knop zonder dat blok is een
**finish-knop** ("finishes the question").
- Per aanroep van de RP is hooguit één end-attempt-respons true; die van de andere knoppen en die
  bij een gewone inzending zijn false (info §5.45). De respons blijft dus niet true over pogingen.
- **Afronding (§2a punt 3) en de guard voor antwoordfeedback (§2b, §2c) gaan alleen over de
  hintknoppen.** Wie op een finish-knop drukt, drukt op geen enkele hintknop: de scoring, de
  antwoordfeedback en de afronding lopen dan gewoon. Een adaptief item stopt pas bij
  `completionStatus = completed` (info §2.2.2.3); zonder deze regel rondde een finish-knop het item
  nooit af.
- Heeft het item geen hintknop (alleen finish-knoppen), dan heeft de afrondingsregel als voorwaarde
  `qti-base-value boolean true`: elke inzending rondt af. Er is dan geen guard.
- `count-attempt` volgt het doel: `false` bij een hintknop (een hint kost geen poging), `true` bij
  een finish-knop (die poging telt, info §5.45.3). De editor zet het bij het wisselen van doel; de
  auteur kan het daarna zelf veranderen. De lezing van count-attempt blijft een lezing: het type is
  boolean, de beschrijving spreekt van "the number of attempts" (§5.45.3).

**Feedback na het indrukken.** Bij knop H een `qti-feedback-block outcome-identifier="FEEDBACK"
identifier="END_<H>" show-hide="show"` (info §5.49, §5.52), onder het hintblok of anders onder de
alinea van de knop. De mark `END_<H>` is een waarde, geen variabele; dezelfde naamvorm als de
respons H is toegestaan (§5.49.2).
- **Adaptief:** de regel van §2a punt 2 met mark `END_<H>` in plaats van `HINT_<H>`, dus met de
  guard tegen dubbele marks, want FEEDBACK gaat mee naar de volgende poging. Hij staat bij de
  hintregels, buiten de guard voor antwoordfeedback.
- **Niet adaptief:** alle outcomes gaan vóór elke RP-aanroep terug naar hun default (info
  §2.2.2.3), dus FEEDBACK begint leeg en een guard tegen dubbele marks is niet nodig. De editor
  schrijft dezelfde regelvorm (één vorm om te herkennen) als feedbackregel na de scoring.
  `qti-multiple` slaat de NULL-startwaarde over (info §2.11.3.8).
- FEEDBACK is `multiple identifier` zonder default (§5.49.1), zoals in §2a.

**Volgorde in de RP** blijft die van §2b: nulzetting; scoring; lookups; antwoordfeedback (bij
hintknoppen binnen de guard); hintregels en `END_`-regels; afronding.

**Herkennen.** Naast `HINT_<H>` is `END_<H>` een herkende mark van de knopregel, maar alleen als H de
knop is die de voorwaarde test (`qti-variable H`, of de guardvorm `qti-and(qti-variable H, …)`). Een
`END_`-mark bij een andere voorwaarde is een eigen regel (§4).

**In Properties** toont een `HINT_<H>`- of `END_<H>`-blok bij een bestaande knop H als voorwaarde
"The student presses “<titel van de knop>”", niet "Own condition".

### 3. Declaraties
- `SCORE`: float, single, `qti-default-value` 0, en `normal-maximum` = MAXSCORE. Dat laatste is
  nodig voor `qti-outcome-maximum` en normalisatie op toetsniveau (ADR 0021).
- `MAXSCORE`: float, single (OUT-01), met als `qti-default-value` de berekende som. Hij wordt niet
  in de RP gezet. Na de terugzetting houdt hij zijn default, dus AUTH-06 meldt niets bij een
  printed variable.
- **Maximum per responsvariabele**:
  - match, bereik, marge en afgerond: n (de punten in de regel; standaard 1);
  - mapping of area mapping, single: het grootste van de `mapped-value`'s en `default-value`,
    minstens 0;
  - mapping of area mapping, multiple/ordered: de som van de k grootste
    positieve `mapped-value`'s. Daarbij is k = `max-choices`/`max-associations` als die niet 0 is,
    anders alle entries. Elke entry telt één keer: `map_response` telt elke waarde één keer, en
    bij area mapping telt elk gebied één keer (ADR 0018). Een positieve `default-value` maakt
    het maximum onbegrensd.
  - een `upper-bound` begrenst dat maximum: het wordt min(`upper-bound`, het maximum hierboven)
    (info§5.88.2, info§5.5.2: "The upper bound for the result of mapping a container"). Bij een
    positieve `default-value` is de `upper-bound` de enige grens en dus het maximum. Area mapping:
    × n (§2). **Correctie (2026-12-24, lead):** eerst stond hier "die `upper-bound`", ook als de
    mapping hem niet kan halen; MAXSCORE was dan te hoog.
- **Onbegrensd of niet te berekenen** (positieve `default-value` zonder `upper-bound`, of een
  sleutel uit template processing): de editor schrijft geen MAXSCORE en geen `normal-maximum`, en
  toont "maximum unknown".
- **Aanvulling (2026-12-12, lead): `normal-maximum` ook bij een RP-template.**
  - Een template (`match_correct`, `map_response`, `map_response_point`) declareert geen MAXSCORE. Dan stond er ook geen `normal-maximum` op `SCORE`.
  - Een toets rekent zijn maximum met `qti-outcome-maximum`. Die geeft NULL zodra één item geen `normal-maximum` heeft (info§2.11.2.7). Een export had dan geen toetsmaximum, terwijl Try the test er wel een toonde.
  - Nu schrijft de editor bij de templatevorm `normal-maximum` op `SCORE`: het maximum per responsvariabele hierboven. MAXSCORE komt er niet bij, want het template zet SCORE zelf. Onbegrensd: geen `normal-maximum`.
  - Dat gebeurt alleen als de editor de scoring zelf (opnieuw) schrijft: bij een nieuwe vraag, een gewijzigde vraag of sleutel, of Back to standard. Een geïmporteerd item dat niemand aanraakt, blijft byte-gelijk.
  - Geïmporteerde items zonder maximum draait Try the test met het berekende maximum (`withComputedMaximum`). Het item zelf verandert daarbij niet.

### 4. Herkennen en bijwerken
- Bij openen herkent de editor de vorm als de response processing exact bestaat uit:
  - de nulzetting;
  - daarna alleen regels uit de tabel van §2, elk voor een andere, bestaande responsvariabele.
    Een bereikregel geldt alleen als herkend als zijn vorm exact is, de base-types kloppen en
    lo ≤ hi. Ligt de correct-response buiten [lo, hi], dan blijft de vorm herkend, maar de
    editor meldt het en zet de waarde bij bewerken binnen het bereik;
  - een marge-regel geldt alleen als herkend als de mode `absolute` of `relative` is, de
    tolerantie geldig is (één of twee getallen ≥ 0), de operanden in de volgorde correct, variable
    staan en R single integer/float is met één sleutelwaarde;
  - een afgerond-regel geldt alleen als herkend als hij exact de vorm van §2d heeft:
    `rounding-mode="decimalPlaces"`, `figures` een geheel getal ≥ 0, de operanden in de volgorde
    correct, variable, en R single float met één sleutelwaarde (of een sleutel uit
    `qti-set-correct-response`);
  - de punten n moeten > 0 zijn;
  - daarna alleen lookup-regels volgens §2.3;
  - daarna alleen feedbackregels volgens §2b. Bij hintknoppen staan ze samen binnen precies één
    guard met de afrondingsvoorwaarde;
  - bij `adaptive="true"`: als allerlaatste alleen hintregels en precies één afrondingsregel
    volgens §2a, elk voor een bestaande end-attempt-respons. De vaste volgorde is dus:
    nulzetting, scoring, lookups, feedback, hints, afronding.
  - of, bij `adaptive="true"`, exact de vorm "opnieuw proberen" van §2c: antwoordfeedback in
    `ATTEMPT_FEEDBACK` binnen de guard met eerst de NULL-zettingen, hintregels volgens §2a, en
    één afrondingsregel met "alles goed", eventueel met `numAttempts ≥ n`.

  Outcomes met `external-scored` horen niet in de RP voor te komen; doen ze dat wel, dan is de
  vorm niet herkend (§5).

  Witruimte en commentaar tellen niet mee. De volgorde van de scoringsregels hoeft niet gelijk
  te zijn aan de documentvolgorde; bij herschrijven wordt het de documentvolgorde.
- **Herkend**: als er een vraag bijkomt of verdwijnt, of een sleutel verandert, herschrijft de
  editor het scoringsdeel en MAXSCORE/`normal-maximum`. Het feedbackdeel blijft staan. Wijkt
  MAXSCORE bij openen af van de berekende som, dan wordt hij bij opslaan bijgewerkt, met een
  melding.
- **Niet herkend** (vrije RP, of een template met een ander item): de editor raakt de response
  processing en MAXSCORE niet aan. Hij meldt "Scoring is custom; new questions are not added to
  the score", en bij een nieuwe interactie zonder regel komt een hint in de problemenlijst.
- **Terug naar één interactie**: is het resultaat exact gelijk aan een template (`RESPONSE`, geen
  feedback), dan schrijft de editor weer de template, met een melding. Anders blijft de
  standaardvorm.

### 5. Samenhang
- **AUTH-05** (SCORE zonder berekening): met deze vorm heeft SCORE altijd een berekening, zolang
  er minstens één sleutel is. Zonder sleutels schrijft de editor geen response processing; dan
  geven AUTH-01 en AUTH-05 hun hints.
- **Externe scoring** (ADR 0032 punt 1). Menselijk of extern gescoorde interacties (extended
  text, drawing, upload, of elke vraag die de auteur op "scored by a person/system" zet) krijgen
  geen regel. Bij een lang antwoord is "scored automatically" niet te kiezen (besluit Mark,
  2026-12-26): de editor heeft daar geen veld voor een goed antwoord. Een geopend item dat al een
  sleutel en een regel heeft, houdt die en blijft "scored automatically". Er zijn twee gevallen:
  - **Niets scoort automatisch** (geen enkele regel uit §2): SCORE zelf krijgt
    `external-scored="human"` (of `externalMachine`). `normal-maximum` is de som van de punten
    van die vragen, en er is geen `qti-default-value` en geen response processing. MAXSCORE is
    dezelfde som. Dit is het voorbeeld uit de Implementation Guide (External Scoring), en AUTH-05
    meldt niets.
  - **Gemengd**: SCORE is het automatische deel volgens §2. Elke extern gescoorde vraag krijgt
    een eigen outcome `SCORE_<rid>` (float, single, `external-scored`, `normal-maximum` = haar
    punten). MAXSCORE en SCORE/`normal-maximum` dekken alleen het automatische deel.
  - **Nooit `external-scored` op een outcome die de RP zet.**
  - Botst `SCORE_<rid>` met een bestaande identifier, dan komt er `_2`, `_3`, … achter.
  - Bij de overgang tussen de twee gevallen verhuist `external-scored` met een melding:
    - komt de eerste automatisch gescoorde vraag erbij, dan gaat het van SCORE naar
      `SCORE_<rid>`;
    - verdwijnt de laatste, dan gaan alle `SCORE_<rid>`'s op in SCORE `external-scored`, met de
      som als `normal-maximum`. De uitsplitsing per vraag vervalt; de melding zegt dat, en
      Ctrl+Z draait het terug. Zo telt geen punt dubbel.
  - **Teruglezen** (aangevuld 2026-12-26). QTI kent geen kenmerk voor "niet gescoord". Bij openen
    leest de editor de keuze daarom uit de vorm:
    - "niet gescoord": de vraag heeft een sleutel (of wordt standaard door een mens gescoord), maar
      geen regel en geen `SCORE_<rid>`, terwijl de rest de standaardvorm heeft; of het item heeft
      geen RP en geen SCORE. Staat alles op "niet gescoord", dan schrijft de editor dus ook geen
      SCORE;
    - staat `external-scored` op SCORE en is er geen RP, dan geldt dat ook voor vragen die een regel
      had kunnen scoren (bijvoorbeeld een choice), maar niet voor media, PCI en knoppen naast een
      vraag die wel gescoord wordt;
    - bij eigen regels zegt de editor niets.
    - Niet te onderscheiden blijft "niet gescoord" naast een vraag die een mens scoort, zonder
      automatische vraag: beide lezen dan als door een mens gescoord.
  - Een rubric voor de beoordelaar volgt AUTH-12: `use="scoring" view="scorer"`.
  - Hoe het automatische en het menselijke deel samen één itemscore worden, legt de spec niet
    vast: dat is outcome processing in de toets of het scoringssysteem. Dat punt is open voor
    stap 4/8.
- **RPT-01/RPT-02**: er staat geen template plus losse regels door elkaar; de vorm is altijd
  volledig uitgeschreven.

## Voorbeeld
`docs/besluiten/voorbeelden/0029-standaard-rp-meerdere-interacties.xml`: choice (match), text
entry (mapping, 2 punten) en select point (area mapping), MAXSCORE 4.
- Geldig volgens libxml2 en Xerces (`spec/tools/validate.mjs`, `validate-xerces.mjs`).
- Geen meldingen van de regelcatalogus.
- RP-engine: alles goed 4, niets ingevuld 0, alleen de text entry goed 2.

`docs/besluiten/voorbeelden/0029-adaptief-bereik-extern.xml` (§2a, bereik, gemengd extern):
- adaptief, met een slider (bereik 80–90, integer, sleutel 85) en een choice (match);
- een lang antwoord met `SCORE_RESPONSE_3` (human, 3 punten) en een scorer-rubric;
- één hintknop met `count-attempt="false"`;
- MAXSCORE 2.

`docs/besluiten/voorbeelden/0029-alleen-extern.xml` (§5, niets automatisch): extended text en
upload, SCORE `external-scored="human"` met `normal-maximum` 8, en geen RP.

`docs/besluiten/voorbeelden/0029-punten-marge-lookup.xml` (punten n, marge, lookup): MAXSCORE 6,
plus GRADE via een interpolation table (≥ 5 is A, ≥ 3 is B, anders C).
- Text entry float met marge absolute 0,5 rond 12,5: 2 punten.
- Text entry integer met marge relative 10 % rond 400: 1 punt.
- Choice: 3 punten.
- RP-engine:
  - alles goed (12,0 / 440 / KMH): 6, A;
  - op beide grenzen (13,0 / 360) en de choice fout: 3, B, dus de grenzen tellen mee;
  - net erbuiten (13,01 / 441) en de choice goed: 3, B;
  - niets ingevuld: 0, C.

Alle vier zijn geldig volgens libxml2 en Xerces, en de regelcatalogus meldt niets.

RP-engine, per poging:

| Poging | Resultaat |
|---|---|
| hint gevraagd | SCORE 0, FEEDBACK = {HINT_HINT_1}, `completionStatus` niet gezet |
| gewone inzending, alles goed | SCORE 2, `completionStatus` completed |
| bereikgrens 80 + fout antwoord | SCORE 1 |
| 95 (buiten bereik) + goed antwoord, knop NULL | SCORE 1, completed (de NULL-tak werkt) |

Over een hele sessie (`rp.sessionEngine`, item-sessie volgens ADR 0033):

| Poging | Resultaat |
|---|---|
| 1. hint (slider 50) | SCORE 0, FEEDBACK = [HINT_HINT_1], status unknown, niet geteld, `numAttempts` 1 |
| 2. hint opnieuw (slider 60) | SCORE 0, FEEDBACK = [HINT_HINT_1] (één keer), niet geteld, `numAttempts` 1 |
| 3. inzending (85, GREEN, tekst) | SCORE 2, FEEDBACK = [HINT_HINT_1] (blijft zichtbaar), completed, geteld, `numAttempts` 1 |

Gerapporteerd wordt de laatste set: SCORE 2. SCORE loopt dus niet op over pogingen, de hint
staat er één keer in, en hintpogingen kosten geen poging.

`docs/besluiten/voorbeelden/0029-adaptief-hint-feedback.xml` (§2b): een choice met RIGHT/WRONG-
feedback en een hintknop. Geldig volgens libxml2 en Xerces, en de regelcatalogus meldt niets.
Nagerekend met `rp.sessionEngine`:

| Sessie | Poging | Resultaat |
|---|---|---|
| A | 1. hint, niets ingevuld | FEEDBACK = [HINT_HINT_1], geen WRONG, status unknown, niet geteld |
| A | 2. inzending MARS | SCORE 1, FEEDBACK = [HINT_HINT_1, RESPONSE_1_RIGHT], completed |
| B | 1. hint, VENUS ingevuld | FEEDBACK = [HINT_HINT_1], geen WRONG |
| B | 2. inzending VENUS | SCORE 0, FEEDBACK = [HINT_HINT_1, RESPONSE_1_WRONG], completed |
| C | 1. lege inzending | SCORE 0, FEEDBACK = [RESPONSE_1_WRONG] (fout of leeg), completed |
