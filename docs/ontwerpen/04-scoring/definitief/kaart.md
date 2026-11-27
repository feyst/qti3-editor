# Kaart — stap 4 scoring, definitief "The score sheet" (ADR 0034)

Waar elk onderdeel uit `spec-brief.md` in de UI zit. De werkmap heeft drie tabbladen (onderaan, zoals in
Excel): **Points** (laag 1), **Variables** (laag 2) en **Rules** (laag 3), met rechts het paneel **Try
scoring**. "Gelezen en bewaard" betekent: de editor schrijft het ongewijzigd terug (getest met C14N in
`bron/run4c.mjs`), ook als er geen bewerkbaar veld voor is. De bouwspec is `scoring.md`; deze kaart zegt
alleen *waar* iets zit.

Prototype: `index.html`. Items: `planets.xml` (pad 1), `half.xml` (pad 2), `two-questions.xml` (paden 3–6),
`map.xml` (area mapping, bereik, extern) en via File › Open `every-expression.xml` (alle 64 expressies,
alle regelsoorten, alle vier declaratiesoorten).

## 0. Lagen en overgangen (brief "wat het ontwerp moet regelen" 1)

| Wat | Waar | Gedrag |
|---|---|---|
| Welke laag beslist | balk bovenaan elk tabblad ("Standard scoring" / "Your own rules decide the score"), label op tabblad Rules (`standard`/`custom`), statusbalk "Scoring: …" (klik = naar Rules) | altijd zichtbaar, ook in de itemweergave |
| Template (`match_correct`, `map_response`, `map_response_point`) | Points: "Standard scoring … Written as the 1EdTech template X"; Rules: de templateregels uitgeschreven, alleen-lezen (uit de ingebouwde templates van de RP-engine) | ADR 0029 §1: één vraag, `RESPONSE`, niet-adaptief |
| Standaardvorm (ADR 0029 §2) | idem, "written out (standard form)"; Rules toont de regels alleen-lezen | bij meer vragen, een andere identifier, marge, bereik of een cijfer |
| Naar eigen regels | knop **Edit rules myself…** (Points, Rules, werkbalk) → dialoog met wat er verandert | regels worden 1-op-1 overgenomen (template uitgeschreven), score verandert niet; MAXSCORE wordt niet meer berekend |
| Terug, gelijkwaardig | **Back to standard** (zonder dialoog); de balk zegt vooraf "These rules give exactly the standard scoring" | herkenning zoals ADR 0029 §4 (+ templates bij één vraag); de punten per vraag worden uit de regels afgeleid |
| Terug, niet gelijkwaardig | **Back to standard…** → dialoog met de regels die verdwijnen, in gewone taal, en het aantal concepten; standaardknop "Keep my rules" | nooit stil verlies; Ctrl+Z draait terug |
| Andere 1EdTech-template (CC2_*) | balk "The 1EdTech template X decides the score"; regels alleen-lezen | gelezen en bewaard, ook de URL; Edit rules myself… schrijft hem uit |
| Template én regels (RPT-02) | waarschuwing in de balk: regels gaan voor | beide bewaard tot de scoring wijzigt |
| Andere schrijfwijze van de template-URL | geen melding; wordt herkend | bewaard tot de auteur de scoring wijzigt, daarna canoniek (ADR 0014 punt 1) |
| Welke regel afwijkt (uit C) | laagbalk: "Not the standard scoring: Row 6 (If …, then:) is not one of the standard forms." | eerste regel zonder standaardvorm; of "together they differ from the Points sheet", "drafts", "adaptive" |
| `@adaptive` | Points: vinkje **Students can try again within the item (adaptive)** | ADR 0029 §1: zonder hintknop → eigen regels, met melding; gelezen adaptief item = custom; **ADAPT-01** in de laagbalk met de snelle oplossing "Add 'completionStatus becomes #completed'"; Ctrl+Z draait terug |

**ADR 0029-aanvullingen die laag 1 gebruikt** (besloten): punten n bij match, bereik en marge
(`sum(SCORE, float n)`); de regelvorm marge (`qti-equal` met `tolerance-mode` absolute/relative rond
`qti-correct`); lookup-regels met `qti-variable SCORE` na de scoring (cijfer). Details en XML per instelling:
`scoring.md` §3.

## 1. Variabelen: de vier soorten declaraties (spec-brief §1) — tabblad Variables

Tabel bovenaan (Name · Kind · Type · Starts at · Notes), details van de gekozen naam eronder.

| Spec | UI | Opmerking |
|---|---|---|
| `qti-response-declaration` | rij per vraag, Kind "Answer" | ontstaat uit de interactie (stap 3) |
| `@identifier` (XSD-ID) | Name (alleen-lezen bij antwoorden) | IDREF-01 hoort bij de validatielaag; niet in dit prototype |
| `@cardinality`, `@base-type` | Type in gewone taal ("list of answer options"), QTI-naam met View › Show QTI names | bij antwoorden alleen-lezen |
| `qti-default-value` op een antwoord | **Pre-filled answer** + "Meaning of the pre-filled answer" | help zegt: voorinvulling, geen score |
| `qti-correct-response` (+ `@interpretation`) | "Correct answer" (link naar het item) + "Meaning of the correct answer" | aanwijzen blijft in de vraag (ADR 0023) |
| `qti-mapping`, `qti-area-mapping` | link "See the Points sheet" | zie §2 |
| `qti-outcome-declaration` | rijen Kind "Result"; **New variable…** | |
| `@view` | **Shown to**: zes vinkjes (author, candidate, proctor, scorer, test constructor, tutor) | geen vinkje = iedereen |
| `@interpretation`, `@long-interpretation` | **Meaning**, **More information (link)** | |
| `@normal-minimum`, `@normal-maximum` | **Normal range** … to … | OUTCOME-01 bij de plek; bij standaardscoring is normal-maximum van SCORE alleen-lezen (berekend) |
| `@mastery-value` | **Pass mark** | OUTCOME-01 |
| `@external-scored` | **Scored outside the editor**: no / by a person (human) / by another system (externalMachine) | regels die zo'n uitkomst zetten krijgen RP-02 |
| `@variable-identifier-ref` | **Linked variable**, vrij veld | ADR 0014: geen controle op het doel |
| `qti-default-value` (+ `@interpretation`) op een uitkomst | **Starts at**, **Meaning of the start value** | lijst: komma's; placeholder zegt "0 (numbers start at 0)" of "NULL" (info §2.2.2) |
| `qti-match-table` / `qti-interpolation-table` | **Conversion table** (zie §5) | |
| `qti-context-declaration` | **New variable…** › Context value; detail "Value when not given" | help over `QTI_CONTEXT` en `FIELD(QTI_CONTEXT, field-identifier: …)` |
| `qti-template-declaration` | **New variable…** › Template value; vinkjes **param-variable** en **math-variable** | gezet in stap 6 |
| Gereserveerd: `completionStatus`, `numAttempts`, `duration`, `QTI_CONTEXT` | grijze rijen "Built in" | naam kiezen geeft DECL-01 |
| DECL-01 (unieke naam), DECL-02 (record zonder base-type), OUT-01 (SCORE/MAXSCORE float, PASSED boolean), VAL-01 | fouten in de details en een badge in de tabel | |
| Hernoemen | Name-veld | hernoemt in elke regel en in de cijferstaart |

## 2. Juist antwoord, mapping en area mapping (spec-brief §2) — tabblad Points

Eén rij per vraag: Question · Answer · **How points are given** · Points · Highest. Een rij klapt open voor
de details. De deur uit stap 3 is **Scoring…** in de voet van de vraag en in Properties › Correct answer; hij
opent dit tabblad met de focus op "How points are given" van die vraag.

| Keuze (How points are given) | Voor | QTI |
|---|---|---|
| Right or wrong / Exactly right + Points | alle behalve select point | `qti-correct-response` + `match_correct` of standaardvorm (N punten: voorstel 1) |
| Points per answer | choice, text entry, … | `qti-mapping` + `map_response` of standaardvorm |
| Points per accepted answer | text entry | idem, met vrije sleutels |
| Number with a margin | integer/float | standaardvorm met `qti-equal` (voorstel 2) |
| A range | slider | ADR 0029 "bereik" (ADR 0032 punt 2) |
| Points per area | select point (en position object) | `qti-area-mapping` + `map_response_point` of standaardvorm |
| Scored by a person / another system | elke vraag | ADR 0029 §5: `SCORE_<rid>` met `external-scored`, of SCORE zelf |
| Not scored | elke vraag | geen regel |

| Spec | UI |
|---|---|
| `qti-map-entry/@map-key`, `@mapped-value` | tabel "Answer option / Accepted answer · Points"; bij keuzes één rij per optie, leeg = "any other answer" |
| `@case-sensitive` (default false) | vinkje **Upper/lowercase must match** per geaccepteerd antwoord (alleen string); help zegt dat het standaard uit staat |
| `qti-mapping/@default-value` | **Any other answer** |
| `@lower-bound`, `@upper-bound` | **Total at least / Total at most** (alleen bij lijsten; help noemt ADR 0018 nr. 34) |
| Unieke waarden tellen één keer | help onder de tabel |
| `qti-area-map-entry/@shape`, `@coords`, `@mapped-value` | afbeelding met de pen (ADR 0027): slepen tekent een rechthoek; met toetsen Esc → pen, pijltjes, Spatie = punt, Enter = afronden; 1–9 kiest een gebied, pijltjes verplaatsen, Shift+pijltjes = grootte + tabel # · Shape (omzetten binnen hetzelfde vak) · Coordinates (pixels) · Points |
| eerste gebied wint; elk gebied één keer | help onder de tabel |
| `default` shape | "whole picture" in de tabel |
| procenten (COORDS-01, ADR 0030) | waarschuwing per rij; de editor schrijft pixels |
| MAP-01 (geen mapping op file/duration; area alleen point) | de keuzes worden alleen aangeboden waar ze kunnen; in regels MAP-01 bij `POINTS`/`AREAPOINTS` |
| MAXSCORE / `normal-maximum` (ADR 0029 §3) | voet van de tabel: "Highest possible MAXSCORE 2 (computed)" of "unknown … not written"; kolom Highest per vraag |
| `qti-correct-response` binnen een marge/bereik | "Accepted: from 3 to 4, edges included" |

## 3. Response processing (spec-brief §3) — tabblad Rules

Een **treegrid** (Row · Rule · Formula · één kolom per voorbeeldleerling) met daarboven de **formulebalk** (naamvak · fx · formule · ✓ ✗)
en een uitklapbare **samenvatting in gewone taal**.

| Spec | Rij "Rule" | Formule / naamvak | Toevoegen |
|---|---|---|---|
| `qti-response-processing/@template` | (alleen-lezen weergave van de template) | | — |
| `@template-location` | gelezen en bewaard | | — |
| `qti-response-condition` | groep van rijen If / Otherwise if / Otherwise | | Insert › If, werkbalk **If** |
| `qti-response-if` | **If** | voorwaarde (moet true/false zijn, RP-03) | idem |
| `qti-response-else-if` | **Otherwise if** | voorwaarde | **Otherwise if** (in het If waar de cursor staat, vóór Otherwise) |
| `qti-response-else` | **Otherwise** | "(everything else)" | **Otherwise** (één per If) |
| `qti-set-outcome-value/@identifier` + expressie | **Set SCORE** | naamvak = keuzelijst met uitkomsten; formule = waarde. Type moet exact passen (RP-02), met snelknop "Wrap in TOFLOAT()/ROUND()" | **Set** |
| `qti-lookup-outcome-value` | **Look up GRADE** | naamvak = uitkomst met tabel; formule = de ingang (RP-02: tabel nodig, getal) | **Look up**, of Variables › **Add a grade…** |
| `qti-exit-response` | **Stop scoring** | — | **Stop** |
| `qti-response-processing-fragment` | **Group of rules** ‹naam› (inklapbaar) | naamvak = naam van de groep, bewaard als `<!--qte-label: …-->` | **Group**; regels erin met Alt+Shift+→ |
| `xi:include` | **Rules from file** + href | alleen-lezen, bewaard; niet uitgevoerd in de preview | — (alleen lezen) |
| Volgorde | rijnummers (doorlopend, ook verborgen rijen, zoals Excel) | | Alt+Shift+↑/↓ |
| Nesten | inspringing, aria-level | | Alt+Shift+→ (in het If/de groep erboven, laatste tak), Alt+Shift+← (eruit, erna); **Ctrl+Shift+I** / Insert › Put in If … otherwise / werkbalk *Put in If…* zet de gekozen regels (Shift+↑/↓) onder Otherwise van een nieuwe If (uit B) |
| NULL telt als niet waar | kolommen: "NULL, so no" | | |
| Toetsexpressies in item-RP (EXPR-02, RP-01) | fout bij de plek; in Insert function grijs met "test scoring only" | | |
| Onvolledige expressies (ADR 0014 punt 4) | badge **draft** op de rij, statusbalk "n drafts in recovery, not in the file" | het concept blijft in de formulebalk; de QTI houdt de laatste geldige versie (of laat een nieuwe regel weg) | |

Bediening (APG treegrid, rijfocus, `aria-multiselectable`): ↑/↓, Home/End, → open/naar eerste kind, ←
dicht/naar ouder, Shift+↑/↓ meer regels kiezen, Enter of F2 = formule bewerken, Insert = menu met
regelsoorten, Delete = verwijderen (Ctrl+Z), Alt+Shift+pijltjes = verplaatsen, Ctrl+Shift+I = in If …
otherwise, **Ctrl+Shift+R** (of Spatie, of werkbalk *Read aloud*) = de hele regel als zin mét haakjes in de
statusregio (uit B), F8 = volgende probleem. Elke rij heeft als toegankelijke naam de zin plus de kolommen
("Row 1, level 1: If question 1 is correct and question 2 is correct, then: Now: TRUE, yes; Student B:
FALSE, no."). Ctrl+PageDown/PageUp wisselt van tabblad, F6 van gebied.

Formulebalk: aanvullen terwijl je typt (namen, functies, kant-en-klare waarden; Tab/Enter neemt over),
handtekening van de functie onder de balk, fouten in gewone taal terwijl je typt, Enter = bewaren (geldig) of
concept (ongeldig), Esc = annuleren. Een literal die je niet veranderde houdt de schrijfwijze uit het bestand
(`1` blijft `1`).

Shift+F3 = **Insert function**, de kiezer per gat (uit C):
- bovenaan **Needed here: true/false (yes or no)**;
- **From this item** eerst, met kant-en-klare waarden (uit B): "Question 2 is correct within ±0.5",
  "Question 1 is answered", "Points for question 2", de uitkomsten;
- daarna de functies per groep A–G; wat niet past blijft zichtbaar, uitgeschakeld met de reden ("gives a
  number");
- zoeken op de vertaalde naam, de Engelse naam, de formulenaam en de QTI-naam, met exacte namen eerst ("at
  least" → GTE).

In een functie opent Shift+F3 **Function arguments**: één veld per waarde met het verwachte type en de waarde
met de testantwoorden, één veld per instelling, "Formula result = …". Een lange voorwaarde krijgt **Make a
step of the longest part** (een uitkomst `STEP_n`, ADR 0034 punt 5).

## 4. De expressietaal (spec-brief §4): alle 64, in Insert function per groep A–G

Schrijfwijze: operanden op positie, instellingen (attributen) als `naam: waarde`. Een instelling die een
variabele mag zijn (`min`, `max`, `step`, `figures`, `n`, `number-repeats`) accepteert een naam; `pattern`
accepteert `{NAAM}` (TPL-02: alleen template- of uitkomstvariabelen). Typen worden gecontroleerd per
operand (EXPR-01) met een melding bij de plek; resultaattypen bepalen wat waar past. `EXPR-03` (match op
float: waarschuwing, op duration: fout) en `EXPR-04` (letterlijke `figures` 0, `n` < 1, `number-repeats` < 1;
waarschuwing bij `^`/`$` in een pattern) staan bij de plek. Elke expressie staat in
`samples/every-expression.xml` en wordt gelezen, getoond, gecontroleerd en verliesvrij teruggeschreven.

### A. Values

| QTI | Formule | Gewone naam (UI) | Instellingen | Opmerking |
|---|---|---|---|---|
| `qti-variable` | de naam zelf (`SCORE`, `RESPONSE_1`); `VARIABLE(X)` als de naam TRUE/FALSE is | Value of a variable | `weight-identifier` | `weight-identifier` alleen op toetsniveau: EXPR-02 in een item |
| `qti-correct` | `CORRECT(RESPONSE_1)` | Correct answer | `identifier` (eerste waarde) | alleen op een antwoord; NULL zonder sleutel |
| `qti-default` | `DEFAULT(X)` | Starting value | `identifier` (eerste waarde) | |
| `qti-base-value` | `3` (integer), `3.0` (float), `"tekst"`, `TRUE`/`FALSE`, `#ChoiceA` (identifier), `VALUE("A B", pair)` voor point, pair, directedPair, duration, file, uri | Fixed value | `base-type` (uit de schrijfwijze) | VAL-01: ongeldige waarde voor het type bij de plek |
| `qti-null` | `NULL()` | Nothing (NULL) | — | |
| `qti-math-constant` | `PI()`, `E()` | Pi, Number e | `name` (uit de functienaam) | |
| `qti-random-integer` | RANDBETWEEN | Random whole number | `min`, `max`, `step` |  |
| `qti-random-float` | RAND | Random number | `min`, `max` |  |
| `qti-map-response` | `POINTS(R)` | Points for the answer | `identifier` | MAP-01 als R geen mapping heeft; NULL bij geen antwoord (ADR 0018) |
| `qti-map-response-point` | `AREAPOINTS(R)` | Points for the clicked areas | `identifier` | MAP-01 als R geen point met area mapping is |

### B. Logic

| QTI | Formule | Gewone naam (UI) | Instellingen | Opmerking |
|---|---|---|---|---|
| `qti-and` | AND | All true | — |  |
| `qti-or` | OR | At least one true | — |  |
| `qti-not` | NOT | Not | — |  |
| `qti-any-n` | ANYN | Between min and max true | `min`, `max` |  |

### C. Compare

| QTI | Formule | Gewone naam (UI) | Instellingen | Opmerking |
|---|---|---|---|---|
| `qti-match` | `a = b` of `MATCH(a, b)` | Same as (=) | — |  |
| `qti-equal` | EQUAL | Number equal (with margin) | `tolerance-mode`, `tolerance`, `include-lower-bound`, `include-upper-bound` |  |
| `qti-equal-rounded` | EQUALROUNDED | Equal after rounding | `rounding-mode`, `figures` |  |
| `qti-lt` | `<` of LT | Less than (<) | — |  |
| `qti-lte` | `<=` of LTE | At most (<=) | — |  |
| `qti-gt` | `>` of GT | More than (>) | — |  |
| `qti-gte` | `>=` of GTE | At least (>=) | — |  |
| `qti-duration-lt` | DURATIONLT | Shorter than | — |  |
| `qti-duration-gte` | DURATIONGTE | At least as long as | — |  |
| `qti-string-match` | STRINGMATCH | Text equal | `case-sensitive`, `substring` |  |
| `qti-substring` | PARTOF | Text contains | `case-sensitive` |  |
| `qti-pattern-match` | PATTERNMATCH | Text fits a pattern | `pattern` |  |
| `qti-is-null` | ISNULL | Is empty | — |  |
| `qti-inside` | INSIDE | Point inside area | `shape`, `coords` |  |

### D. Arithmetic

| QTI | Formule | Gewone naam (UI) | Instellingen | Opmerking |
|---|---|---|---|---|
| `qti-sum` | `+` of SUM | Add up (+) | — |  |
| `qti-subtract` | `-` of SUBTRACT | Subtract (-) | — |  |
| `qti-product` | `*` of PRODUCT | Multiply (*) | — |  |
| `qti-divide` | `/` of DIVIDE | Divide (/) | — |  |
| `qti-power` | `^` of POWER | Power (^) | — |  |
| `qti-integer-divide` | QUOTIENT | Whole-number division | — |  |
| `qti-integer-modulus` | MOD | Remainder | — |  |
| `qti-integer-to-float` | TOFLOAT | Whole number to number | — |  |
| `qti-round` | ROUND | Round | — |  |
| `qti-round-to` | ROUNDTO | Round to figures | `rounding-mode`, `figures` |  |
| `qti-truncate` | TRUNC | Cut off decimals | — |  |
| `qti-min` | MIN | Smallest | — |  |
| `qti-max` | MAX | Largest | — |  |
| `qti-gcd` | GCD | Greatest common divisor | — |  |
| `qti-lcm` | LCM | Least common multiple | — |  |
| `qti-math-operator` | SIN, COS, TAN, SEC, CSC, COT, ASIN, ACOS, ATAN, ATAN2, ASEC, ACSC, ACOT, SINH, COSH, TANH, SECH, CSCH, COTH, LOG, LN, EXP, ABS, SIGN (signum), FLOOR, CEILING (ceil), DEGREES (toDegrees), RADIANS (toRadians) | per functie | `name` (uit de functienaam) | SIGN/FLOOR/CEILING geven een geheel getal; NULL buiten het domein |
| `qti-stats-operator` | AVERAGE (mean), VAR.S (sampleVariance), STDEV.S (sampleSD), VAR.P (popVariance), STDEV.P (popSD) | per functie | `name` (uit de functienaam) | Excel-namen; sample van één waarde is NULL |

### E. Lists

| QTI | Formule | Gewone naam (UI) | Instellingen | Opmerking |
|---|---|---|---|---|
| `qti-multiple` | LIST | List | — |  |
| `qti-ordered` | ORDEREDLIST | Ordered list | — |  |
| `qti-container-size` | COUNT | Number of values | — |  |
| `qti-member` | ISIN | Is in list | — |  |
| `qti-contains` | CONTAINS | List contains list | — |  |
| `qti-delete` | REMOVE | List without value | — |  |
| `qti-index` | INDEX | Value at position | `n` |  |
| `qti-random` | PICK | Random value from list | — |  |
| `qti-repeat` | REPEAT | Repeat | `number-repeats` |  |
| `qti-field-value` | FIELD | Field of a record | `field-identifier` |  |

### F. Test scoring only

| QTI | Formule | Gewone naam (UI) | Instellingen | Opmerking |
|---|---|---|---|---|
| `qti-number-correct` | NUMBERCORRECT | Number of items correct | `section-identifier`, `include-category`, `exclude-category` | EXPR-02 in een item |
| `qti-number-incorrect` | NUMBERINCORRECT | Number of items incorrect | `section-identifier`, `include-category`, `exclude-category` | EXPR-02 in een item |
| `qti-number-presented` | NUMBERPRESENTED | Number of items shown | `section-identifier`, `include-category`, `exclude-category` | EXPR-02 in een item |
| `qti-number-responded` | NUMBERRESPONDED | Number of items answered | `section-identifier`, `include-category`, `exclude-category` | EXPR-02 in een item |
| `qti-number-selected` | NUMBERSELECTED | Number of items selected | `section-identifier`, `include-category`, `exclude-category` | EXPR-02 in een item |
| `qti-outcome-minimum` | OUTCOMEMIN | Lowest possible scores | `outcome-identifier`, `weight-identifier`, `section-identifier`, `include-category`, `exclude-category` | EXPR-02 in een item |
| `qti-outcome-maximum` | OUTCOMEMAX | Highest possible scores | `outcome-identifier`, `weight-identifier`, `section-identifier`, `include-category`, `exclude-category` | EXPR-02 in een item |
| `qti-test-variables` | TESTVARIABLES | Variable in all items | `variable-identifier`, `weight-identifier`, `base-type`, `section-identifier`, `include-category`, `exclude-category` | EXPR-02 in een item |

### G. Extension

| QTI | Formule | Gewone naam (UI) | Instellingen | Opmerking |
|---|---|---|---|---|
| `qti-custom-operator` | `CUSTOM(…, class: "…")` | Custom operator | `class`, `definition`, vrije attributen en kinderen in een andere namespace | gelezen en exact bewaard (DOM); rij alleen-lezen; preview voert hem niet uit (waarschuwing bij de plek) |


Uitleg per functie (Insert function en Function arguments): omschrijving, handtekening met resultaattype,
NULL-gedrag uit de spec en ADR 0018 (bijv. "NULL when dividing by 0", "An empty or NULL list gives 0, not
NULL", "-6.5 becomes -6"), groep en QTI-naam.

## 5. Lookup tables (spec-brief §5) — Variables › Conversion table

| Spec | UI |
|---|---|
| `qti-interpolation-table` | **Conversion table**: rijen From (at least) · Include "from" · X becomes; **Add row**, **Sort high to low**, "No row fits" |
| `qti-interpolation-table-entry/@source-value`, `@include-boundary`, `@target-value` | de drie kolommen |
| `qti-interpolation-table/@default-value` | **No row fits** (leeg = NULL) |
| eerste passende rij wint | help + waarschuwing bij een rij die nooit gebruikt wordt |
| `qti-match-table` (+ entries, default) | alleen-lezen kader "Match table (read from the file, kept as is)" met de reden uit ADR 0014; niet aangeboden |
| `qti-lookup-outcome-value` | regel **Look up** (§3); **Add a grade…** maakt uitkomst + tabel (1 + 9 × score / max) + regel |
| NULL-ingang | de kolommen tonen de tabeluitkomst; ADR 0018 nr. 30/31 |

## 6. Context (spec-brief §6)

`qti-context-declaration` in Variables (New variable… › Context value); `QTI_CONTEXT` als ingebouwde record
met de drie velden; in formules `FIELD(QTI_CONTEXT, field-identifier: testIdentifier)` of de naam van een
eigen contextvariabele. Try scoring geeft contextvariabelen hun standaardwaarde.

## 7. Uitproberen (brief 3) — paneel Try scoring en de kolommen

| Wat | Waar |
|---|---|
| Antwoorden invullen | per vraag (rondjes met "No answer", vinkjes, tekstvak, x/y, slider-getal), **Use correct answers**, **Clear** |
| Score | resultaattabel met alle uitkomsten (SCORE groot); **Check (F9)** meldt ze in de ene statusregio |
| Per regel (uit C) | in Rules één kolom per voorbeeldleerling: **Now** (dit paneel) en Student A, B, … (bewaard); cellen "TRUE → yes", "FALSE → no", "NULL, so no", "SCORE = 3.0", "·" (not reached), "stops here", "–" (concept); kop met SCORE en ✓ / "✗ was …" |
| Voorbeeldleerling bewaren | **Save these answers as an example student** (editorproject, niet in QTI); tabel Student · Answers · Expected · Now · Check |
| Stap voor stap | **Evaluate selected rule…** / Tools › Evaluate formula…: onderstreept deel wordt uitgerekend, waarden uit de engine-trace |
| Naar de plek | **Go to the rule that set SCORE last**; F8 / statusbalk naar het volgende probleem |
| Waarschuwingen | SCORE boven MAXSCORE (met knop "Set MAXSCORE to 3"), ongeldig antwoord, engine-fout, concepten |
| Engine | de RP-engine van `packages/qti-model` met zijn trace-callback (`rp/trace.ts`, `scoring.md` §8) |
| MAXSCORE bij eigen regels | Points-voet en Variables: "set by you"; leeg mag, met de noot over normalisatie (ADR 0021) |
| Taal | View › Language of the sentences: zinnen, samenvatting en gewone namen in het Nederlands; formules gelijk (ADR 0034 punt 3) |

## 8. Validatieregels uit de spec-brief

| Regel | Waar zichtbaar |
|---|---|
| DECL-01, DECL-02, OUT-01, OUTCOME-01, VAL-01 | Variables (details + badge) |
| MAP-01 | keuzes alleen waar mogelijk; `POINTS`/`AREAPOINTS` in Rules |
| RP-01, EXPR-02 | Rules, bij de plek; Insert function grijs |
| RP-02, RP-03, EXPR-01, EXPR-03, EXPR-04, TPL-02 | Rules, onder de formule en terwijl je typt |
| RPT-01 | de standaardscoring schrijft alleen een template als RESPONSE/SCORE kloppen |
| RPT-02 | waarschuwing in de balk van Rules |
| BIND-01–03, IDREF-01 | validatielaag (stap 3 / problemenlijst); niet nagebouwd in dit prototype |
| COORDS-01 | Points › gebieden (procenten) |

## 9. Hergebruik

De Rules-werkmap is los van het item: dezelfde treegrid, formulebalk en functies dienen template processing
(stap 6: `qti-set-template-value`, `qti-template-constraint` als extra regelsoorten) en outcome processing op
toetsniveau (stap 8: groep F aan, `qti-outcome-*`-regels). Feedback (stap 5) komt als herkenbare staart na de
scoringsregels, net als de cijferstaart.
