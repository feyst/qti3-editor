# Variant C (stap 4) — kaart: waar zit elk element, attribuut en elke expressie

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron voor volledigheid:
[../spec-brief.md](../spec-brief.md) §1–§6. De expressies komen uit één tabel:
[bron/catalog.js](bron/catalog.js).

## Leeswijzer: het scoreblad

Scoring is een weergave van het item: **Page · Score sheet · XML** (werkbalk). De deur *Scoring…*
onder elke vraag (3a/3b/3c) opent het blad op de regel van die vraag.

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Laagbalk** | boven het blad | welke laag actief is (*Standard scoring* / *Your own rules*), wat er in het bestand staat (template, standaardregels, eigen regels, concept), en de knop naar de andere laag |
| **Example students** | tabel onder de laagbalk | de score-tester: per voorbeeldleerling een antwoord per vraag |
| **The sheet** | treegrid | de regels van boven naar beneden; rechts één kolom per voorbeeldleerling met wat de regel daar doet en het lopende saldo; onderaan de eindwaarde van elke outcome |
| **Variables** | tabel onder het blad | alle declaraties: Answers, Outcomes, Template variables, Context variables |
| **Properties** | rechts | het volledige gelabelde formulier van wat geselecteerd is: de scoring van het item, een vraag, een regel, een deel van een regel, of een variabele |
| **Problems** | onder het document | alle regels uit de regelcatalogus; `F8` springt naar de plek |

*QTI names* zet onder elk veld in Properties de element- of attribuutnaam.

## 1. Declaraties (spec-brief §1)

| Spec | Waar |
|---|---|
| `qti-response-declaration` | *Variables › Answers* (één rij per vraag) → Properties van de vraag |
| `qti-outcome-declaration` | *Variables › Outcomes › Add* → Properties |
| `qti-template-declaration` | *Variables › Template variables › Add* → Properties |
| `qti-context-declaration` | *Variables › Context variables › Add* → Properties; `QTI_CONTEXT` staat er als ingebouwde rij met zijn drie velden |
| `identifier` (DECL-01) | Properties › *Name*; dubbele namen en de gereserveerde namen (`completionStatus`, `numAttempts`, `duration`, `QTI_CONTEXT`) worden geweigerd; hernoemen werkt door in de regels |
| `cardinality` | Properties › *Holds*: one value / several values / several values in order / a record |
| `base-type` (11 waarden; DECL-02) | Properties › *Kind of value*; verdwijnt bij record |
| `qti-default-value` + `interpretation` | Properties › *Starts as*, *Meaning of that value*. Bij een respons heet het *Filled in beforehand*, met de uitleg dat het geen score is |
| `qti-value` met `field-identifier`, `base-type` (VAL-01) | Properties › *Fields* (tabel) zodra *Holds* een record is |
| `qti-correct-response` + `interpretation` | Properties van de vraag › *1 · Correct answer*; de sleutel zelf zet de docent op de pagina (3a/3b/3c) |
| `view` (6 waarden) | Properties › *Who sees it in reports*: zes vinkjes |
| `interpretation`, `long-interpretation` | Properties › *What it means*, *Longer explanation (web address)* |
| `normal-minimum`, `normal-maximum` | Properties › *Runs from … to …*; bij `SCORE` in de standaardvorm volgt het maximum uit het blad |
| `mastery-value` (OUTCOME-01) | Properties › *Pass mark*; buiten het bereik: fout in Problems |
| `external-scored` | Properties › *Scored*: by the rules of this item / by a person / by another system; een outcome die ook door een regel wordt gezet: fout (ADR 0029 §5) |
| `variable-identifier-ref` (ADR 0014) | Properties › *Belongs to (free)* |
| `param-variable`, `math-variable` | Properties van een templatevariabele › *Template (step 6)* |
| OUT-01 (`SCORE`, `MAXSCORE` float; `PASSED` boolean) | fout in Problems; in de standaardvorm maakt de editor `SCORE` en `MAXSCORE` zelf |
| IDREF-01 (respons-identifier is een XSD-ID) | het naamveld weigert een naam die al bestaat; de controle tegen element-`id`'s hoort bij de pagina (stap 2) |

## 2. Juist antwoord, mapping, area mapping (spec-brief §2) — laag 1

Elke vraag is één regel op het blad: "**Question 1** … gives [2] points when the answer is
[exactly right ▾]". De keuzelijst is de regelvorm van ADR 0029; wat niet kan voor dit soort
antwoord staat er uitgeschakeld in.

| Spec / ADR 0029 | Waar |
|---|---|
| match, punten n | regel: *gives [n] points when the answer is [exactly right]*; Properties › *2 · Points* |
| marge (`qti-equal`, absolute/relative) | regel: *[right within a margin] of [0.5] [either way / percent either way] around 12.5* |
| bereik (`qti-gte` + `qti-lte`) | regel: *[inside a range], from [80] to [90]* |
| `qti-mapping` | regel: *[worth points per answer], at most [2] together*, met eronder één rij per antwoord |
| `qti-map-entry`: `map-key`, `mapped-value` | de rij: het antwoord (bij een keuzevraag de keuze, bij tekst een invoerveld) en *[n] points* |
| `case-sensitive` (default false) | op de rij van een tekstantwoord: vinkje *capitals matter* |
| `lower-bound`, `upper-bound`, `default-value` | laatste rij: *Any other answer gives [0] points. The total stays between [ ] and [ ]*; ook Properties › *Lowest total*, *Highest total*, *Any other answer* |
| `qti-area-mapping` (alleen point; MAP-01) | regel: *[worth points per area]*; rijen *A click in the [circle] [120,90,30] gives [2] points*; in de bouw tekent de docent ze met de tekencomponent van 3b (ADR 0027), de rijen tonen dezelfde getallen |
| `qti-area-map-entry`: `shape`, `coords`, `mapped-value` (COORDS-01) | de rij; verkeerde notatie wordt geweigerd |
| Overlap: het eerste gebied wint | gezegd in de laatste rij; de volgorde van de rijen is de volgorde in het bestand |
| "2 punten" op een mapping schaalt de rijen | het puntenveld van de regel |
| Unieke waarden tellen één keer; grenzen alleen bij meerdere antwoorden | hulptekst in Properties; de voorbeeldkolommen laten het zien |
| Mapping op float afgeraden, op file/duration onmogelijk (MAP-01) | hint in Problems; de keuze is uitgeschakeld bij file/duration |
| Geen sleutel (AUTH-01) | de regel zegt het: "has no correct answer yet, so it gives no points"; waarschuwing |
| Float met "exactly right" (EXPR-03) | waarschuwing die naar de keuzelijst van de regel leidt |
| MAXSCORE (ADR 0029 §3) | onderste rijen van het blad: `SCORE … at most 3`, `MAXSCORE … kept right by the editor` |
| Extern gescoorde vragen (ADR 0029 §5, ADR 0032) | de scoringskeuze op de vraag zelf (3c); op het blad een outcome-rij met "later" in de voorbeeldkolommen |

## 3. Response processing (spec-brief §3)

| Spec | Waar |
|---|---|
| `template` | laagbalk: "In the file: the standard template `match_correct`"; de editor kiest hem zodra het mag (ADR 0029 §1). Properties van de scoring › *Use another standard template* voor `CC2_match`, `CC2_match_basic`, `CC2_map_response` |
| `template-location` | Properties van de scoring › *Copy of the template in the package* |
| Andere schrijfwijzen van de URL | herkend bij openen, canoniek geschreven (ADR 0014); genoemd in Properties |
| Template → eigen regels | *Write my own rules…*: de regels van de template komen uitgeschreven op het blad, met een melding; de score blijft gelijk |
| RPT-02 (template én regels) | kan niet ontstaan: het bestand krijgt het een of het ander |
| `qti-response-condition`, `qti-response-if` | regel **If … then:** met de stappen eronder (één niveau dieper) |
| `qti-response-else-if`, `qti-response-else` | regels **Otherwise, if … then:** en **Otherwise:**; via het regelmenu (`Shift+F10`) op een If |
| `qti-set-outcome-value` (`identifier`) | regel **Set [outcome ▾] to …** |
| `qti-lookup-outcome-value` (`identifier`) | regel **Look up [outcome ▾] in its table, from …**; de lijst toont alleen outcomes met een tabel. In de standaardvorm: vinkje *Fill this outcome from SCORE* bij de tabel (ADR 0029 §2.3) |
| `qti-exit-response` | regel **Stop the scoring here.** |
| `qti-response-processing-fragment` | regel **Group of rules**, met regels eronder |
| `xi:include` | regel **Use the rules from the file […]** |
| Volgorde telt | het blad leest van boven naar beneden; `Alt+Shift+↑/↓` verplaatst; de voorbeeldkolommen tonen het lopende saldo |
| NULL-voorwaarde telt als niet waar (RP-03) | voorbeeldkolom: "NULL, so no"; Properties van een If |
| Type moet exact passen (RP-02) | de kiezer biedt alleen wat past; een afwijking die toch ontstaat is direct een fout met de omweg ("as a number with decimals", "rounded") |
| Toetsexpressies niet in een item (EXPR-02, RP-01) | groep *Only in tests (step 8)* in de kiezer, uitgeschakeld met de reden |
| Onvolledige regels (ADR 0013/0014) | een regel met een gat of een typefout is een **concept**: gearceerd, met het label *draft*; de laagbalk zegt dat het bestand de laatste volledige regels houdt |
| Standaardvorm herkennen (ADR 0029 §4) | laagbalk in eigen regels: "They are still the standard form…" of "Going back would lose them: line 4 is not one of the standard forms"; teruggaan vraagt dan bevestiging |

## 4. De expressietaal (spec-brief §4)

Elke expressie is een deel van een regel: een zin met gaten. Een **blad** (waarde) is een knop;
een **operator** is zijn eigen woord(en), ook een knop; haakjes tonen de nesting. `Enter` op een
deel opent de **kiezer**: zoeken op de gewone naam of de QTI-naam, of een waarde typen. De kiezer
toont wat hier nodig is ("Needed here: yes or no") en schakelt uit wat niet past, met de reden.
Attributen staan in Properties › *This part of the line*, met wat het deel zegt, wat het
oplevert en wat het met NULL doet.

| Groep | Expressie → naam in de kiezer |
|---|---|
| A Waarden | `qti-variable` → *the value of a variable* (ook als "the answer to question 1", "SCORE" onder *From this item*) · `qti-correct` → *the correct answer of* · `qti-default` → *the starting value of* · `qti-base-value` → *a fixed value* (of typ de waarde: "3", "true", een woord) · `qti-null` → *nothing (NULL)* · `qti-math-constant` → *pi or e* · `qti-random-integer` → *a random whole number* · `qti-random-float` → *a random number* · `qti-map-response` → *the points for the answer* · `qti-map-response-point` → *the points for the clicked areas* |
| B Logica | `qti-and` → *all of these are true* · `qti-or` → *at least one of these is true* · `qti-not` → *is not true* · `qti-any-n` → *between … and … of these are true* |
| C Vergelijken | `qti-match` → *is the same as* · `qti-equal` → *is equal to (numbers, with a margin)* · `qti-equal-rounded` → *is equal to, after rounding* · `qti-lt` / `qti-lte` / `qti-gt` / `qti-gte` → *is less than / at most / more than / at least* · `qti-duration-lt` → *took less time than* · `qti-duration-gte` → *took at least as long as* · `qti-string-match` → *is the same text as* · `qti-substring` → *occurs in the text* · `qti-pattern-match` → *fits the pattern* · `qti-is-null` → *is empty (no answer)* · `qti-inside` → *lies inside the area* |
| D Rekenen | `qti-sum` → *the sum of* (+) · `qti-product` → *the product of* (×) · `qti-subtract` → *minus* · `qti-divide` → *divided by* · `qti-power` → *to the power* · `qti-integer-divide` → *divided by, whole part* · `qti-integer-modulus` → *the remainder of* · `qti-integer-to-float` → *as a number with decimals* · `qti-round` → *rounded to a whole number* · `qti-round-to` → *rounded to … figures* · `qti-truncate` → *without its decimals* · `qti-min` / `qti-max` → *the lowest / highest of* · `qti-gcd` / `qti-lcm` → *the greatest common divisor / least common multiple of* · `qti-math-operator` → *a maths function* (28 namen in Properties) · `qti-stats-operator` → *the mean or spread of a list* |
| E Lijsten | `qti-multiple` → *a list of* · `qti-ordered` → *a list of, in this order* · `qti-container-size` → *how many values are in* · `qti-member` → *is one of* · `qti-contains` → *contains all of* · `qti-delete` → *without the value* · `qti-index` → *the n-th value of* · `qti-random` → *a random value from* · `qti-repeat` → *repeated … times* · `qti-field-value` → *the field … of a record* |
| F Alleen toets | `qti-number-correct/-incorrect/-presented/-responded/-selected`, `qti-outcome-minimum/-maximum`, `qti-test-variables`: in de kiezer onder *Only in tests (step 8)*, uitgeschakeld in een item; dezelfde editor wordt in stap 8 hergebruikt |
| G Uitbreiding | `qti-custom-operator`: lezen, tonen ("custom operator …"), bewaren; niet te maken; de tester toont "unknown" |

| Attributen | Waar |
|---|---|
| `identifier` (variable, correct, default, map-response) | de variabele staat in de zin; Properties › *Variable* / *Answer* |
| `base-type` + waarde (`qti-base-value`) | Properties › *Kind of value*, *Value* |
| `tolerance-mode`, `tolerance`, `include-lower-bound`, `include-upper-bound` | in de zin ("give or take 0.5"); Properties › *Margin*, *Size of the margin*, *The lower/upper edge counts* |
| `rounding-mode`, `figures` | in de zin; Properties › *Round to*, *How many* |
| `case-sensitive`, `substring` (verouderd) | in de zin ("capitals do not matter"); Properties |
| `pattern` | Properties › *Pattern*; waarschuwing bij `^` of `$` (ADR 0018) |
| `shape`, `coords` | Properties › *Shape*, *Coordinates* |
| `min`, `max`, `step`, `n`, `number-repeats`, `name`, `field-identifier` | Properties van het deel |
| Variabele in een attribuut (TPL-02) | waar het mag, neemt het veld een getal **of** een variabelenaam; `pattern` neemt `{NAAM}` |
| `weight-identifier`, `section-identifier`, `include-category`, `exclude-category`, `outcome-identifier`, `variable-identifier` | Properties van de expressies van groep F (stap 8) |

| Handeling op een deel | Toets |
|---|---|
| volgende / vorige deel | `→` / `←` |
| kiezen of vervangen (operanden blijven waar ze passen) | `Enter`, of gewoon beginnen te typen |
| ergens in zetten ("not …", "… + …") | `Shift+Enter` |
| een deel erbij (lijsten: all of, +, the highest of, …) | `+` |
| leegmaken, of een leeg extra deel weghalen | `Delete` |
| uit zijn haakjes halen, en de rest | `Shift+F10` |

## 5. Lookup tables (spec-brief §5)

| Spec | Waar |
|---|---|
| `qti-interpolation-table` | Properties van een outcome › *Table › from a number upwards* |
| `qti-interpolation-table-entry`: `source-value`, `target-value`, `include-boundary` | rijen *From · becomes · edge counts*; `↑` verplaatst (de eerste rij die past wint), `−` verwijdert, *Add a row* |
| `default-value` van de tabel | *Otherwise*; zonder: hint in Problems dat de outcome leeg blijft |
| `qti-match-table`, `qti-match-table-entry` (ADR 0014) | niet te maken (de keuze is uitgeschakeld); een tabel uit een geopend bestand staat er alleen-lezen en wordt bewaard; notitie in Problems |
| `qti-lookup-outcome-value` | zie §3 |

## 6. Context (spec-brief §6)

| Spec | Waar |
|---|---|
| `qti-context-declaration` | *Variables › Context variables* |
| `QTI_CONTEXT` en zijn velden | ingebouwde rij; in een regel via *the field … of a record* op `QTI_CONTEXT` |

## 7. Score-tester

| Wat | Waar |
|---|---|
| Antwoorden invoeren | tabel *Example students*: keuzelijst bij keuzevragen, tekstveld anders (`x y` voor een punt, `;` tussen meerdere waarden); *+ Example* |
| Per regel zien wat er gebeurt | de kolommen van het blad: "yes +2 → 2", "no", "no answer", "NULL, so no", "SCORE = 3", "·" (niet bereikt), "stops here" |
| Eindwaarden | onderste rijen: elke outcome |
| Concept | zolang er een gat is, tonen de kolommen "–": er wordt niets half uitgevoerd |

## Regels: voorkomen of tonen

| Regel | Voorkomen | In Problems |
|---|---|---|
| DECL-01, gereserveerde namen | naamveld weigert | fout bij dubbele namen uit een geopend bestand |
| DECL-02, VAL-01 | *Kind of value* verdwijnt bij record; velden hebben elk hun soort | — |
| MAP-01 | keuzes uitgeschakeld | hint bij float |
| RP-01, EXPR-02 | alleen bestaande variabelen te kiezen; groep F uitgeschakeld | fout bij een onbekende variabele |
| RP-02, EXPR-01 | de kiezer filtert op soort | fout op het deel; de regel is een concept |
| RP-03 | een voorwaarde is altijd een ja/nee-gat | — |
| EXPR-03 | — | waarschuwing (match op float; duration) |
| EXPR-04 | — | waarschuwing bij `^`/`$` |
| RPT-01 | template alleen als de vorm klopt; "points per answer" zonder mapping | fout |
| RPT-02 | kan niet ontstaan | — |
| TPL-02 | veld neemt getal of bestaande variabele | fout |
| OUTCOME-01, OUT-01 | — | fout |
| COORDS-01 | veld weigert | — |
| AUTH-01, AUTH-05 | — | waarschuwing; in de standaardvorm heeft SCORE altijd een berekening |
| ADR 0029 (eigen regels) | — | notitie: "Scoring is custom…" |
