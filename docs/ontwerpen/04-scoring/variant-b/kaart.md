# Variant B (stap 4) — kaart: waar zit elk element en elke expressie

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron en tests:
[bron/](bron/). Volledigheid volgt [spec-brief.md](../spec-brief.md).

## Leeswijzer

Elk item heeft een weergave **Scoring**. Je komt er op drie manieren:
- *Scoring…* onder elke vraag (de deur uit 3a, 3b en 3c);
- *Scoring* in de statusbalk, naast Page en XML;
- Ctrl+Shift+4.

De weergave heeft drie lagen onder elkaar. Bovenaan staat steeds welke laag de score bepaalt.

| Laag | Voor wie | Wat erin zit |
|---|---|---|
| **Bovenbalk** | iedereen | "How this item scores: SCORE = the sum of the questions · MAXSCORE 3 (calculated)", de formule (`SCORE = Q1 + Q2`) en de schakelaar *Points per question* / *Own rules* |
| **1 Points per question** | docent | Een tabel met per vraag *How it scores* en de punten. Een rij klapt open naar de puntentabel (mapping) of de marge. De voet toont MAXSCORE. |
| **2 Results** | gevorderd | Tabel van de outcomes (SCORE, MAXSCORE, eigen). Kies er een voor alle instellingen in Properties. Ook: lookup tables, template- en context-declaraties. |
| **3 Rules** | expert | De score-tester en de regels als **boom** (APG tree): elke regel en elke expressie is een rij met een zin in gewone taal en het type. In de standaardlaag staat dezelfde boom alleen-lezen. |

Properties (rechts) toont altijd de selectie: een vraag, een uitkomst of een knoop in de boom. Met
*QTI names* staat bij elke rij en elk veld de QTI-naam.

## 1. Declaraties

| Spec | Waar |
|---|---|
| `qti-response-declaration` (`identifier` = XSD-ID, `cardinality`, `base-type`) | Afgeleid van de interactie (stap 3). Properties van een vraag: *Answer stored as* "several choices", met QTI-namen. |
| `qti-correct-response` (+ `interpretation`) | De sleutel uit stap 3. Properties › *Correct answer*. Bij een getal ook *Correct number* in de marge-editor. |
| `qti-default-value` op een respons | Stap 3 (voorinvulling, geen scoring); niet in deze weergave |
| `qti-outcome-declaration` | Laag 2 *Results*: een rij per outcome, met *Add a result…* |
| ↳ `identifier`, `base-type`, `cardinality` | *Name*, *Kind* (number, whole number, yes/no, choice, text). SCORE en MAXSCORE staan vast op float (OUT-01). Nieuwe namen worden gecontroleerd op DECL-01 en de gereserveerde namen. |
| ↳ `qti-default-value` | *Starts at*. Bij MAXSCORE: berekend in de standaardlaag (ADR 0029 §3); in de eigen laag zelf in te vullen. |
| ↳ `view` | *Shown to*: vinkjes candidate, scorer, author, proctor, tutor, testConstructor; niets aangevinkt = iedereen |
| ↳ `interpretation`, `long-interpretation` | *Meaning*, *More about it (link)* |
| ↳ `normal-minimum`, `normal-maximum` | *Normal range*. Bij SCORE volgt het maximum MAXSCORE (ADR 0029 §3). |
| ↳ `mastery-value` | *Pass mark* (OUTCOME-01 in de hulptekst) |
| ↳ `external-scored` | *Scored outside: By a person / By another system*. Geweigerd met reden op een outcome die de regels zetten (ADR 0032 §1). |
| ↳ `variable-identifier-ref` | *Linked variable*, een vrij veld (ADR 0014) |
| `qti-template-declaration` (`param-variable`, `math-variable`) | Laag 2, regel "Template variables" (bewerken in stap 6); in de kiezer als waarden |
| `qti-context-declaration` en `QTI_CONTEXT` | Laag 2 *Add a context variable…*; "QTI_CONTEXT is built in". In de kiezer als waarden. |
| Ingebouwd: `numAttempts`, `duration`, `completionStatus` | In de kiezer onder *Values in this item* · "built in" |
| `qti-value` met `field-identifier`/`base-type` (record) | Alleen lezen en bewaren; in de boom als *a field of a record* (`qti-field-value`) |

## 2. Juist antwoord, mapping, area mapping

| Spec | Waar |
|---|---|
| Juist antwoord → punten | *How it scores: Correct answer gives points* plus *Points*. Regel volgens ADR 0029: `qti-match` met `qti-correct`. De puntenwaarde n is een voorstel; ADR 0029 noemt 1. |
| `qti-mapping` (`default-value`, `lower-bound`, `upper-bound`) | *How it scores: Points per answer* opent een tabel **Answer › Points**, met *Fill from the correct answer*. Verder *Any other answer* (`default-value`), *Total at least* (`lower-bound`, standaard 0) en *at most* (`upper-bound`). De hulptekst zegt dat elk verschillend antwoord één keer telt en dat de grenzen alleen voor meerdere antwoorden gelden (ADR 0018 #34). |
| `qti-map-entry` (`map-key`, `mapped-value`, `case-sensitive`) | Een rij per antwoord. Bij tekstantwoorden *Match case* (standaard uit, zoals de spec; 3a ADR 0020). Niet in het prototype, want er is geen tekstvraag. |
| Getal met marge (`qti-equal` + `tolerance-mode`/`tolerance`/`include-*-bound`) | *How it scores: Correct number with a margin* (alleen bij een getal-antwoord). *Correct number*, *Margin ±*, *units/percent*, *include the edges*, met de uitkomst "Counts as correct: 21 to 22, edges included". De marge ligt rond de **eerste** operand, dus de editor schrijft `qti-correct` eerst. Voorstel: regelvorm "marge" in ADR 0029, naast "bereik". |
| `qti-area-mapping`, `qti-area-map-entry` (`shape`, `coords`, `mapped-value`) | *How it scores: Points per area* (bij select point en position object). Dezelfde tabel, maar met de tekencomponent uit ADR 0027 boven de rijen. Niet gebouwd in dit prototype; de vorm is gelijk aan *Points per answer*. |
| MAXSCORE (ADR 0029 §3) | De voet van laag 1. Per vraag: match = punten, mapping = `upper-bound` of de som van de k beste, positieve `default-value` = "unknown". In de eigen laag staat er "set by you", met een *Note* in Problems. |
| Mapping op float, file, duration (MAP-01) | Alleen aangeboden waar het mag: *Points per answer* bij keuze en tekst, de marge bij getallen |
| Exact vergelijken van een float (EXPR-03) | Warning bij *Correct answer gives points* op een getalvraag, met de oplossing "Choose Correct number with a margin" (dezelfde melding als de regelcatalogus) |

## 3. Response processing

| Spec | Waar |
|---|---|
| Standaardtemplate (`template`, `template-location`) | Bij één interactie met `RESPONSE` schrijft laag 1 de template (ADR 0029 §1); de bovenbalk zegt dan "Standard template: match_correct". Niet in het prototype, want het voorbeelditem heeft twee vragen. Alle bekende URL-varianten worden herkend en ongewijzigd bewaard tot iets aan de scoring verandert (ADR 0014). |
| Standaardvorm (ADR 0029) | Laag 1 schrijft hem; laag 3 toont hem alleen-lezen, in gewone taal ("Add the points for Question 1 to SCORE"). |
| Overstappen naar eigen regels | *Own rules*: een dialoog *What / After / Why*. De regels starten als **exacte kopie**: de RP in de XML verandert niet, en dat is getest. Gevolgen: nieuwe vragen tellen niet vanzelf mee, en MAXSCORE wordt niet meer berekend. |
| Terug naar de standaard | Zolang de regels gelijk zijn: één klik ("Same as the standard"). Anders een dialoog die de regels opsomt die zouden vervallen, met *Keep my rules* als standaard en Ctrl+Z. Nooit stil verlies. |
| RPT-02 (template plus eigen regels) | Kan niet ontstaan: de editor schrijft altijd één vorm |
| `qti-response-condition` › `qti-response-if`, `qti-response-else-if`, `qti-response-else` | Regel *If … then … otherwise …*. In de boom: een rij "If …" met takken. Properties: *Add "otherwise, if"*, *Add "otherwise"*. Ctrl+Shift+I zet de gekozen regels onder "Otherwise" van een nieuwe If. |
| `qti-set-outcome-value` | *Set a result to a value*: "Set SCORE to 3". Voor de vorm `sum(SCORE, x)` staat er "Add x to SCORE". |
| `qti-lookup-outcome-value` | *Look up a result in its table*: "Look up GRADE in its table, using SCORE". Wordt vanzelf toegevoegd bij *Add a result › From SCORE, with a table*. |
| `qti-exit-response` | *Stop scoring here* |
| `qti-response-processing-fragment` | *A named group of rules* |
| `xi:include` | Lezen en bewaren, als alleen-lezen rij "Rules from another file" (niet gebouwd) |
| Volgorde | Rijen verplaatsen met Alt+Shift+↑/↓. De melding zegt "Rules run from top to bottom". |
| RP-03 (voorwaarde is één boolean) | Een voorwaarde heeft altijd een gat van het type yes/no |
| RP-02 (type van de outcome) | Het gat van *Set SCORE to* verwacht een **number** (float). Een whole number geeft een fout met de knop *Make it a decimal number*, die de waarde in `qti-integer-to-float` zet. |
| RP-01, EXPR-02 (toetsexpressies) | Groep F staat in de kiezer alleen bij *Show what does not fit*, met de reden "test scoring only (step 8, EXPR-02)" |
| Onvolledige regels (ADR 0013/0014) | Een leeg gat is een fout in Problems ("Empty place: choose yes/no"), met *Go to it*. De bovenbalk zegt "Draft: 2 places to fill. The item keeps the last complete rules". De XML bevat de laatste volledige regels; de tester draait alleen op volledige regels. |

## 4. De expressietaal (64), in de kiezer

De kiezer opent met Enter op een gat of een waarde, of met dubbelklik:
- **zoeken** op gewone naam én QTI-naam;
- alleen wat **past** bij het type van de plek; *Show what does not fit* toont de rest met de reden;
- bovenaan **Values in this item**: "Question 1 is correct", "Question 2 is correct within ± 0.5",
  "Question 1 is answered", "the answer to …", "the correct answer to …", "the points for …",
  de outcomes en de ingebouwde variabelen;
- een getypt getal geeft "the number 3" (float of integer, naar de plek), "yes"/"no" een boolean.

Attributen staan in Properties bij de gekozen knoop, met *Good to know* (randgevallen en NULL) en
*No answer?* (NULL telt als onwaar).

| Groep | Expressies (gewone naam in de kiezer) |
|---|---|
| **A Values** | `qti-variable` (the value of a variable / the answer to Question n / SCORE), `qti-correct` (the correct answer to), `qti-default` (the starting value of), `qti-base-value` (a fixed value; ook via een getypt getal), `qti-null` (nothing), `qti-math-constant` (π or e), `qti-random-integer` (a random whole number; `min`/`max`/`step` als getal of variabelenaam), `qti-random-float`, `qti-map-response` (points for the answer to), `qti-map-response-point` (points for the point(s) on) |
| **B Logic** | `qti-and` (all of these are true; "A and B"), `qti-or` (at least one of these is true), `qti-not`, `qti-any-n` (between … and … of these are true; `min`/`max`) |
| **C Compare** | `qti-match` (is the same as; "Question n is correct"), `qti-equal` (equals with a margin; `tolerance-mode`, `tolerance` (1 of 2 waarden, gescheiden door een spatie), `include-lower-bound`, `include-upper-bound`), `qti-equal-rounded` (`rounding-mode`, `figures`), `qti-lt`/`-lte`/`-gt`/`-gte` (is less than / at most / more than / at least), `qti-duration-lt`/`-gte`, `qti-string-match` (`case-sensitive` verplicht; `substring` als oud gemarkeerd), `qti-substring` ("the FIRST text appears in the second"), `qti-pattern-match` (`pattern`; "^ and $ are ordinary characters"), `qti-is-null` (has no answer), `qti-inside` (`shape`, `coords`) |
| **D Arithmetic** | `qti-sum` ("A + B"), `qti-product`, `qti-subtract`, `qti-divide` (NULL bij 0), `qti-power`, `qti-integer-divide`, `qti-integer-modulus`, `qti-integer-to-float` (as a decimal number), `qti-round` ("−6.5 → −6"), `qti-round-to`, `qti-truncate`, `qti-min`, `qti-max`, `qti-gcd`, `qti-lcm`, `qti-math-operator` (`name`: alle 28), `qti-stats-operator` (`name`: 5) |
| **E Lists and sets** | `qti-multiple`, `qti-ordered`, `qti-container-size` ("no answer gives 0"), `qti-member`, `qti-contains`, `qti-delete`, `qti-index` (`n`), `qti-random`, `qti-repeat` (`number-repeats`), `qti-field-value` (`field-identifier`) |
| **F Test only** | `qti-number-correct`, `-incorrect`, `-presented`, `-responded`, `-selected`, `qti-outcome-minimum`, `qti-outcome-maximum`, `qti-test-variables`. In items uitgeschakeld (EXPR-02); dezelfde editor in stap 8. |
| **G Extension** | `qti-custom-operator`: lezen en bewaren, rij "custom operator (kept, cannot run here)"; niet te maken |

**Typen.** Elke rij toont wat ze oplevert ("number", "yes/no", "a list of choices"). Elk gat toont
wat het verwacht ("choose a number"). Komen die niet overeen, dan is het label rood: "needs number"
(EXPR-01).

Bij de rekenkundige operatoren (`num→`) volgt het type de operanden: integer als alle operanden
integer zijn, anders float.

**Variabele in een attribuut (TPL-02).** Bij `min`, `max`, `step`, `figures`, `n` en
`number-repeats` zegt de hulptekst "A number, or the name of a variable". Bij `pattern` is dat
`{naam}`.

## 5. Lookup tables

| Spec | Waar |
|---|---|
| `qti-interpolation-table` (`default-value`) + `qti-interpolation-table-entry` (`source-value`, `include-boundary`, `target-value`) | *Add a result › From SCORE, with a table of ranges*, of Properties › *Lookup table: Add a table from number ranges…*. De tabeleditor heeft de kolommen "When the value is at least" en "{NAME} becomes", plus *Otherwise* (`default-value`). Hij staat onder de rij in laag 2 en vermeldt "Read from the top: the first row that fits wins". `include-boundary="false"` wordt bewaard, maar heeft in het prototype geen eigen vinkje. |
| `qti-match-table` | Niet aangeboden: `target-value` is een type in plaats van een waarde (ADR 0014). Gelezen tabellen worden bewaard. De editor legt het uit: "Text grades (A, B …) are not possible". |
| Tabel zonder regel | Warning RP-02: "GRADE has a lookup table, but no rule looks it up" |

## 6. Score-tester (brief punt 3)

| Onderdeel | Waar |
|---|---|
| Antwoorden invoeren | Bovenaan laag 3: per vraag een besturing zoals de leerling die heeft (vinkjes, een getal), plus *Quick: both right / one gas right / no answers* |
| Draaien | *Score these answers*, of Ctrl+Enter in een veld van de tester. De **echte engine** van de app (`packages/qti-model`, `runResponseProcessing`, ADR 0018) rekent de eindwaarden uit. |
| Per regel zien wat er gebeurt | *Show values in the rules*: elke rij krijgt een waarde ("= true", "= 2", "= NULL"), elke tak "taken" of "not taken", en elke regel "→ 3". Overgeslagen rijen tonen "skipped". |
| Controle | "the app's engine gives the same as the rule list": de trace en de engine worden vergeleken. Wijken ze af, dan staat er een waarschuwing. |

## 7. Toegankelijkheid van de regel-editor (brief punt 5)

| Onderwerp | Hoe |
|---|---|
| Patroon | APG **tree**: `role="tree"` met `aria-multiselectable`, `role="treeitem"` met `aria-level`, `aria-expanded` en `aria-selected`, en een roving tabindex |
| Toetsen | ↑/↓, Home/End, →/← (openen of naar binnen, sluiten of naar de ouder), Enter (kiezen of veranderen), Insert (regel of operand toevoegen), Delete (leegmaken of verwijderen), Alt+Shift+↑/↓ (verplaatsen), Shift+↓ (meer regels kiezen), Ctrl+Shift+I (in If … otherwise zetten), Ctrl+Shift+W (een waarde omhullen), Shift+F10 (acties), Ctrl+Shift+R (de hele regel voorlezen), Ctrl+Z |
| Naam van een rij | De zin zelf, met verbindingswoorden voor de schermlezer ("…, gives number"). Een open "If"-rij heeft de volledige regel als naam; zichtbaar staat de korte vorm "If … otherwise … (2 branches)". |
| Voorlezen | *Read aloud* / Ctrl+Shift+R zet de hele regel in de statusregio, bijvoorbeeld "If Question 1 is correct and Question 2 is correct within ± 0.5: Set SCORE to 3; otherwise: …". Hetzelfde staat in Properties. |
| Lange RP | *Collapse all* / *Expand all*; ingeklapte If-regels tonen hun volledige zin. Onder de boom staat "In short:" met alle regels genummerd in gewone taal. |
| Kiezer | Een combobox met listbox (`aria-activedescendant`); Esc geeft de focus terug aan de rij |
