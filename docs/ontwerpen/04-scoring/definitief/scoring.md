# Bouwspec scoring (stap 4) — "The score sheet"

Voor frontend-dev, met het contract dat model-dev levert (§8). Besluiten: ADR 0034 (dit ontwerp), ADR 0029
(standaardvorm, met punten n, marge, lookup en adaptief), ADR 0014, 0018, 0021, 0027, 0030, 0031 (stijl).
Prototype en tests: `index.html` en `bron/` in deze map. Waar het prototype iets anders doet dan hier staat,
geldt deze spec.

## 1. Het werkmapmodel

De scoring van een item is een **weergave** van het item, naast Item en QTI (statusbalk, View-menu). Ze is
geen apart document en heeft geen eigen opslag: alles staat in het QTI-model van het item, behalve
concepten (herstelopslag, ADR 0013) en voorbeeldleerlingen (projectbestand van de editor).

| Deel | Inhoud | Toetsen |
|---|---|---|
| Tabbladen onderaan (`role=tablist`) | **Points** (laag 1), **Variables** (laag 2), **Rules** (laag 3). Op Rules een badge `standard`/`custom` | ←/→ binnen de tablist, Ctrl+PageDown/PageUp overal in de weergave |
| Laagbalk (bovenaan elk tabblad) | wie de score bepaalt (§2), met de knoppen voor de overgang | — |
| Formulebalk (alleen op Rules) | naamvak · fx · formule-invoer · ✓ ✗ · hint (§4) | F2/Enter vanuit een rij, Enter/Esc, Shift+F3 |
| Paneel rechts | **Try scoring** (§7) | F6 tussen gebieden, F9 Check |
| Statusbalk | "Scoring: Standard · template map_response" / "Standard · written out" / "Custom rules" (knop → Rules), aantal concepten, aantal fouten/waarschuwingen (knop = F8, §10), weergaveknoppen | F8 |
| Deur | "Scoring…" in de voet van een vraag en in Properties › Correct answer: opent Points met de focus op "How points are given" van die vraag | Enter |

Eén `role=status` voor alle meldingen, buiten het venster zodat hij ook tijdens een dialoog spreekt. Geen
andere live regions: de hint onder de formule is `aria-describedby` van de invoer; het resultaat van Try
scoring is een gewone tabel die alleen bij **Check** (F9) en bij Use correct answers wordt gemeld.

Alle UI-teksten via i18n-sleutels (ook de Engelse in dit document); §9 zegt wat nooit vertaald wordt.

## 2. Drie lagen en de overgangen (ADR 0029)

Model: `scoring.mode = 'auto' | 'custom'`.
- **auto**: de editor schrijft de response processing (RP) uit de instellingen van laag 1 (`autoRp`, §3).
- **custom**: de regels van laag 3 zijn de bron.

| Toestand | Wanneer | Laagbalk | Rules |
|---|---|---|---|
| auto · template | één vraag, `RESPONSE`, niet adaptief, geen lookup/feedback, en match met n = 1, mapping of area mapping (ADR 0029 §1) | "Standard scoring … Written as the 1EdTech template **X**" | de templateregels uitgeschreven, alleen-lezen (uit `standardTemplate` van de engine) |
| auto · standaardvorm | alle andere niet-adaptieve items met minstens één sleutel | "… rules the editor writes out (standard form, ADR 0029)" | de regels, alleen-lezen |
| auto · niets | geen sleutel; of alleen extern gescoord (§5 van ADR 0029: SCORE `external-scored`, geen RP) | "nothing yet …" | leeg |
| custom | na "Edit rules myself…", bij lezen van een niet-herkende RP, of adaptief | "Your own rules decide the score" (+ "(adaptive item)") en, als het niet de standaard is, **welke rij afwijkt** | bewerkbaar |
| custom · andere template | gelezen CC2_*-template | "The 1EdTech template X decides the score" | alleen-lezen; Edit rules myself… schrijft hem uit |

Overgangen:
1. **Naar eigen regels** (`Edit rules myself…`, dialoog): de huidige RP wordt letterlijk het beginpunt
   (template: uitgeschreven uit `standardTemplate`). Score verandert niet. MAXSCORE blijft staan als "set by
   you" (§11). Melding: "Scoring is now custom: new questions are not added to the score."
2. **Terug, gelijkwaardig**: is de RP (zonder concepten, niet adaptief) exact een standaardvorm of de template
   die auto zou schrijven (herkenning ADR 0029 §4), dan gaat het zonder dialoog; de instellingen van laag 1
   (punten n, marge, bereik, cijferstaart) worden uit de regels afgeleid. De laagbalk zegt dat vooraf.
3. **Terug, niet gelijkwaardig** (`Back to standard…`): dialoog met de regels die verdwijnen in gewone taal en
   het aantal concepten; standaardknop **Keep my rules**, gevaarknop **Replace my rules**. Ctrl+Z draait terug.
4. **Welke rij afwijkt** (`deviation`): de eerste regel op het hoogste niveau die geen standaardvorm is
   (nulzetting, vraagregel, lookup van SCORE) → "Row 6 (If … , then:) is not one of the standard forms." Zijn
   alle vormen goed maar klopt het geheel niet met Points: "Every rule has a standard form, but together they
   differ from the Points sheet". Adaptief: "This item is adaptive, so its scoring is always your own rules
   (ADR 0029 §1)." Concepten: "There are drafts".
5. **Adaptief** (ADR 0029 §1): het vinkje "Students can try again within the item (adaptive)" op Points.
   - Aanzetten in auto zonder hintknop → custom met letterlijke kopie en de melding "This item is now adaptive:
     scoring becomes custom. Add a hint button instead if you only want hints."; Ctrl+Z draait het geheel terug
     (het undo-snapshot bevat `adaptive`).
   - Met alleen hintknoppen → de §2a-vorm (stap 3c/5; niet in dit prototype).
   - Een gelezen adaptief item is altijd custom (`readAs: "custom (adaptive item)"`); de editor schrijft nooit
     een standaard-RP zonder `completionStatus` voor een adaptief item.
   - **ADAPT-01** (warning) zolang geen regel `completionStatus` zet: in de laagbalk, de statusbalk en F8, met
     de snelle oplossing "Add 'completionStatus becomes #completed' at the end"
     (`qti-set-outcome-value identifier="completionStatus"` met `qti-base-value identifier completed`).
     `completionStatus` staat daarom in het naamvak van Set bij adaptieve items.
6. **Template-URL**: een gelezen schrijfwijze blijft staan tot de auteur iets aan de scoring wijzigt, daarna
   canoniek (ADR 0014 punt 1). Template én regels (RPT-02): warning in de laagbalk, beide bewaard.

## 3. Laag 1 — Points: per instelling de XML

Eén rij per vraag (`<table>`, geen grid): Question · Answer · **How points are given** (select) · Points ·
Highest. Een rij klapt open (`button aria-expanded aria-controls`) voor de details. In custom staat bij elke
vraag "Used in rule row 2, 4", en zijn Points van match/marge/bereik "by your rules".

| How points are given | Voor | XML in de declaratie | Regel in de standaardvorm (§2 ADR 0029) |
|---|---|---|---|
| Right or wrong / Exactly right + **Points n** | alles behalve select point | `qti-correct-response` | `match(R, correct(R))` → `sum(SCORE, float n)`; n = 1 en één vraag → `match_correct` |
| Points per answer | choice e.d. | `qti-mapping default-value="0"` + `qti-map-entry map-key mapped-value` per ingevulde optie; leeg veld = geen entry | `not(isNull(R))` → `sum(SCORE, map-response R)`; één vraag → `map_response` |
| Points per accepted answer | text entry | idem, met vrije sleutels; vinkje → `case-sensitive="true"` (anders `false` voor string, weggelaten voor andere typen) | idem |
| Any other answer · Total at least · Total at most | mapping, area mapping | `default-value`, `lower-bound`, `upper-bound` (leeg = attribuut weg; bounds alleen aangeboden bij lijsten en area) | — |
| Number with a margin + Points n | integer/float, single, één sleutelwaarde | `qti-correct-response` | `equal(correct R, variable R)` met `tolerance-mode="absolute|relative"`, `tolerance="t"` (één waarde symmetrisch, twee bij "−a / +b"), `include-lower-bound`/`-upper-bound="false"` alleen als "The edges count" uit staat → `sum(SCORE, float n)` |
| A range + Points n | slider | `qti-correct-response` binnen het bereik | `and(gte(R, lo), lte(R, hi))` in het base-type van R |
| Points per area | select point, position object | `qti-area-mapping` + `qti-area-map-entry shape coords mapped-value`; coördinaten in pixels (ADR 0030) | `not(isNull(R))` → `sum(SCORE, map-response-point R)`; één vraag → `map_response_point` |
| Scored by a person / another system + Points | elke vraag | outcome `SCORE_<rid>` float single `external-scored="human|externalMachine"` `normal-maximum="n"` (alles extern: SCORE zelf, geen RP) | geen regel |
| Not scored | elke vraag | (sleutel blijft als die er is) | geen regel |
| — (altijd in auto) | | `SCORE` float, default 0, `normal-maximum` = MAXSCORE; `MAXSCORE` float met default = berekend maximum (ADR 0029 §3); onbegrensd → geen MAXSCORE en geen `normal-maximum`, voet "unknown" | nulzetting `SCORE := float 0` vooraan |

Floats schrijft de editor als `fmtNum` (geen `.0`): `1`, `0.5`, `0.333334`.

## 4. Laag 2 — Variables: per veld de XML

Bovenaan een tabel (Name · Kind · Type · Starts at · Notes) met een knop per naam (`button`, rij
`aria-selected`), eronder de details. Werkbalk: New variable…, Add a grade…, Delete variable.

| Veld | XML | Opmerking |
|---|---|---|
| Name | `@identifier` | hernoemen hernoemt in elke regel en lookup; DECL-01 (uniek, geen gereserveerde naam) |
| Type (base-type) + How many values | `@base-type`, `@cardinality` | record: geen base-type (DECL-02); OUT-01 voor SCORE/MAXSCORE/PASSED |
| Starts at (Value when not given bij context) | `qti-default-value/qti-value` (komma's bij lijsten) | VAL-01; placeholder "0 (numbers start at 0)" of "NULL" |
| Meaning of the start value | `qti-default-value/@interpretation` | |
| Meaning, More information (link) | `@interpretation`, `@long-interpretation` | |
| Normal range | `@normal-minimum`, `@normal-maximum` | OUTCOME-01; in auto is normal-maximum van SCORE alleen-lezen |
| Pass mark | `@mastery-value` | OUTCOME-01 |
| Shown to | `@view` (spatiegescheiden, volgorde van de enum) | geen vinkje = attribuut weg |
| Scored outside the editor | `@external-scored` | RP-02 als een regel hem zet |
| Linked variable | `@variable-identifier-ref` | vrij veld (ADR 0014) |
| param-variable / math-variable | `@param-variable="true"`, `@math-variable="true"` | template |
| Pre-filled answer (+ meaning) | `qti-default-value` op de response-declaratie | help: geen score |
| Meaning of the correct answer | `qti-correct-response/@interpretation` | |
| Conversion table | `qti-interpolation-table default-value` + `qti-interpolation-table-entry source-value include-boundary target-value` (include-boundary alleen als `false`) | rijen van boven naar beneden; waarschuwing bij een rij die nooit gebruikt wordt; "Sort high to low" |
| Match table | alleen lezen en bewaren (ADR 0014) | |
| Add a grade… | outcome GRADE float, `view="candidate"`, `interpretation`, `normal-minimum="1"`, `normal-maximum="10"`, interpolation table (1 + 9 × score / max, één rij per geheel punt) | in auto blijft het standaard: lookup-staart (ADR 0029 §2.3); in custom een Look up-regel aan het eind |

## 5. Laag 3 — Rules: de treegrid (APG treegrid, rijfocus)

`<table role="treegrid" aria-multiselectable="true" aria-readonly aria-describedby="tgkeys">`. Kolommen:
Row · Rule · Formula · één kolom per voorbeeldleerling (§7). Rijen:

| Rij | Model | Kinderen |
|---|---|---|
| If / Otherwise if / Otherwise | de takken van één `qti-response-condition` (geen eigen rij voor de conditie) | de regels van de tak |
| Set ‹ID› | `qti-set-outcome-value` | — |
| Look up ‹ID› | `qti-lookup-outcome-value` | — |
| Stop scoring | `qti-exit-response` | — |
| Group of rules ‹naam› | `qti-response-processing-fragment` | de regels |
| Rules from file ‹href› | `xi:include`, alleen-lezen, niet uitgevoerd | — |

Rij-attributen: `role=row`, `aria-level`, `aria-expanded` (bij takken en groepen), `aria-selected`,
`tabindex` 0 op de gekozen rij en −1 op de rest. De **toegankelijke naam** van een rij is de zin plus de
problemen plus de kolommen: "Row 1, level 1: If question 1 is correct and question 2 is correct, then: Now:
TRUE, yes; Student B: FALSE, no." Rijnummers lopen door over verborgen rijen (zoals Excel).

| Toets | Werking |
|---|---|
| ↑/↓, Home/End | vorige/volgende zichtbare rij; selectie volgt de focus |
| → / ← | openen, of naar het eerste kind / dichtklappen, of naar de ouder |
| Shift+↑/↓ | meer regels op hetzelfde niveau kiezen (anders melding) |
| Enter, F2 | naar de formulebalk (alleen-lezen rijen: melding waarom) |
| Insert | het Insert-menu met regelsoorten; Esc terug naar de rij |
| Delete | regel (of de hele If vanaf de If-rij, of één Otherwise-tak) weg; melding met Ctrl+Z |
| Alt+Shift+↑/↓ | verplaatsen binnen de lijst (Otherwise if-takken onderling) |
| Alt+Shift+→ | in de laatste tak van de If of de groep erboven |
| Alt+Shift+← | uit de tak/groep, direct na de ouder |
| **Ctrl+Shift+I** | de gekozen regels onder **Otherwise** van een nieuwe If; focus naar de voorwaarde (in de webversie overschrijft de browser deze toets niet altijd: ook Insert › Put in If … otherwise en de werkbalk) |
| **Ctrl+Shift+R**, Spatie | de regel (met kinderen) als zin, met haakjes, in de statusregio |
| F8 | volgende probleem (§10) |

Toevoegen (werkbalk, Insert-menu): een nieuwe regel komt na de gekozen regel; op een If/Otherwise-rij of
groep in die tak (achteraan). Otherwise if komt vóór een bestaande Otherwise; Otherwise één keer per If. Een
nieuwe If/Set/Look up is een **concept** (`draftNew`) tot de formule geldig is; de focus gaat naar de
formulebalk.

**Concepten** (ADR 0013, ADR 0014 punt 4): wat niet parseert of een fout (geen waarschuwing) heeft, blijft als
tekst in de regel (`draft`) en gaat naar de herstelopslag; de QTI houdt de laatste geldige expressie, of laat
een nieuwe regel (of tak) weg. Rij-badge "draft", statusbalk "n drafts in recovery, not in the file", tester
"–". De serializer filtert met dezelfde functie als de padtabel van de tracer (`ruleOk`).

## 6. De formulenotatie

Eén canonieke notatie (nooit vertaald, §9). Parser en printer zijn elkaars omgekeerde:
`parse(print(x)) ≡ x` voor elke boom (getest op 240 deelexpressies met alle 64 expressies, `run4c`).

```
formula   := compare
compare   := additive ( ("=" | "<" | "<=" | ">" | ">=") additive )?      -- niet ketenen: a = b = c is een fout
additive  := mult ( ("+" | "-") mult )*                                   -- "-" met spaties: a-b is één naam
mult      := power ( ("*" | "/") power )*
power     := unary ( "^" unary )?                                         -- niet ketenen
unary     := "-" NUMBER | primary
primary   := NUMBER | STRING | "#" NAME | "TRUE" | "FALSE" | NAME | call | "(" formula ")"
call      := FNAME "(" ( arg ( "," arg )* )? ")"
arg       := ATTR ":" ( NUMBER | "-" NUMBER | NAME | STRING ) | formula
NUMBER    := \d+(\.\d*)?([eE][+-]?\d+)?   -- met "." of exponent: float, anders integer
STRING    := "…" met "" als aanhalingsteken
NAME      := [A-Za-z_][\w.-]* zonder "." of "-" aan het eind (NCName)
```

- **Waarden**: `3` integer · `3.0` float · `"tekst"` string · `TRUE`/`FALSE` · `#ChoiceA` identifier ·
  `VALUE("A B", pair)` voor point, pair, directedPair, duration, file, uri en voor teksten die niet anders
  kunnen (`VALUE("INF", float)`). Een bare naam is `qti-variable`; `VARIABLE(X, weight-identifier: W)` als dat
  nodig is.
- **Infix**: `=` → `qti-match`; `<`, `<=`, `>`, `>=` → lt/lte/gt/gte; `+` → `qti-sum` (n-air), `-` →
  `qti-subtract`, `*` → `qti-product` (n-air), `/` → `qti-divide`, `^` → `qti-power`. De functievorm (`SUM(a,
  b)`) wordt ook gelezen.
- **Flatten**: `a + b + c` is één `qti-sum` met drie operanden; `(a + b) + c` is een geneste sum. Haakjes
  maken dus een eigen knoop.
- **Printer**: infix als de knoop een infix-operator is met ≥ 2 operanden; haakjes om een operand met lagere
  voorrang, om dezelfde n-aire operator, om een rechteroperand met gelijke voorrang bij `-` en `/`, en om
  beide kanten van `^` en van vergelijkingen. Instellingen in de volgorde van het bestand, `naam: waarde`; een
  waarde die geen getal of naam is tussen aanhalingstekens. Een float zonder `.` wordt getoond als `1.0`.
- **Functienamen**: zie `kaart.md` §4. Functies die één QTI-element delen (math-operator, stats-operator,
  math-constant) hebben `fixed`-attributen. `CORRECT`, `DEFAULT`, `POINTS`, `AREAPOINTS` nemen de naam als
  eerste waarde (het attribuut `identifier`).
- **Lexicale vorm**: bij opslaan van een bewerkte formule krijgt een literal op dezelfde plaats in de boom met
  dezelfde waarde en hetzelfde base-type de tekst uit het bestand terug (`keepLexical`). Een float `1` blijft
  `1` (ADR 0034 herstel 3). Onbewerkte regels worden nooit opnieuw geprint.
- **Custom operator**: wordt als DOM bewaard (`raw`); een formule met een custom operator is alleen-lezen.
- **Typen** (`checkExpr`): elk deel heeft `{base-type, cardinality}`; per operator een signatuur (`fn.js`).
  Fouten met positie (`s`, `e` in de tekst) → golflijn in de cel en de melding eronder, ook al tijdens het
  typen (hint). Regels: EXPR-01 (operandtype), EXPR-02 (toetsniveau), EXPR-03 (match op float: warning; op
  duration: error), EXPR-04 (letterlijke figures/n/number-repeats; `^`/`$` in pattern: warning), TPL-02
  (variabele in een attribuut moet template/outcome zijn), RP-02 (Set: exact type, met snelknop
  "Wrap in TOFLOAT()" / "ROUND()"; Look up: tabel nodig, getal), RP-03 (voorwaarde true/false), MAP-01, VAL-01.

**Formulebalk**: naamvak = keuzelijst met uitkomsten bij Set/Look up (plus `completionStatus` bij adaptief),
tekstveld met de groepsnaam bij Group, anders "Row n · If". Invoer `role=combobox aria-autocomplete=list`:
aanvulling op namen, op functies (eerst die met het getypte begin, dan op gewone naam, rangorde §6.1) en op
kant-en-klare waarden (§7.1); Tab/Enter neemt over, Esc sluit. Handtekening van de functie rond de cursor met
het huidige argument onderstreept. Enter = bewaren of concept; Esc = annuleren; ✓ ✗ als knoppen. Verlaten
met de muis = bewaren (of concept).

### 6.1 Zoek-rangorde (Insert function en aanvulling)
100: exacte gewone naam (zonder het operatorteken), exacte formulenaam, QTI-naam of operatorteken · 80: gewone
naam begint met · 70: formulenaam begint met · 60: QTI-naam bevat · 40: gewone naam bevat · 10:
beschrijving bevat. Gewone naam = vertaald én Engels. Zo geeft "at least" eerst GTE, dan "At least one
true"; "minstens" idem in het Nederlands.

## 7. Dialogen

Alle dialogen: `role=dialog aria-modal`, de rest `inert`; Tab blijft binnen; Esc = Cancel; Enter = de
standaardknop (niet in een select of op een knop); focus terug naar waar hij vandaan kwam.

### 7.1 Insert function — de kiezer per gat (Shift+F3, fx)
- Bovenaan **Needed here**: het type van het gat — de rij (If: true/false; Set: het type van de uitkomst;
  Look up: getal) of het operandtype van de functie rond de cursor (tabel `OPND`).
- Zoekveld (zie §6.1), categorie (From this item, A–G), vinkje "Hide what does not fit".
- Lijst (`role=listbox`, `aria-activedescendant`, ↑/↓ ook vanuit het zoekveld) met kopjes:
  **From this item** eerst — kant-en-klare waarden: "Question n is correct" (`R = CORRECT(R)`), "Question n
  is correct within ±t" (`EQUAL(CORRECT(R), R, tolerance-mode: absolute, tolerance: t)`, t uit Points of
  0.5), "Question n is answered" (`NOT(ISNULL(R))`), "The answer to question n", "Points for question n"
  (`POINTS`/`AREAPOINTS`), de uitkomsten — daarna de functies per groep.
- Wat niet past blijft zichtbaar met `aria-disabled` en de reden ("— gives a number"; toetsniveau: "test
  scoring only"). OK op zo'n optie zegt waarom niet.
- Uitleg onder de lijst: handtekening met resultaattype, beschrijving, NULL-gedrag, groep, QTI-naam.
- OK: een waarde wordt op de cursor ingevoegd (selectie vervangen); een functie wordt `NAAM()` en opent
  Function arguments.

### 7.2 Function arguments (Shift+F3 in een functie)
Formule moet parseren (te weinig waarden mag: `parseFormula(text, loose)`). Per waarde een veld met label,
verwacht type en de waarde met de testantwoorden **op het moment van deze regel** (`QtiTrace.evaluate` met
het snapshot van de rij, §8). Variadisch: Add/Remove. `idArg`: keuzelijst met namen. Per instelling een
select (enum, bool, met de default als lege keuze) of een veld ("number or a variable name"). "Formula result
= …". OK vervangt precies het bereik `[s, e)` van de knoop in de tekst; fout in een waarde: melding + focus.

### 7.3 Evaluate formula
Vraagt de engine om de `expression`-events van precies deze regel (`expressions: "<pad>"`). Stappen in
post-orde zonder literals; het volgende deel is onderstreept (`<u>`), Evaluate vervangt het door zijn waarde
(`fmtValF`: TRUE/FALSE, #id, "tekst", 1.0, NULL). Aan het eind: "Result: FALSE — not TRUE, so the If is
skipped (NULL counts as not true)." Niet bereikt: "This rule is not reached with these answers". Elke stap
gaat via de statusregio.

## 8. Score-tester en het trace-contract (model-dev)

**Eén rekenaar**: de RP-engine. De UI rekent niets zelf uit en loopt de regels niet zelf af. Model-dev heeft het
contract gebouwd: `packages/qti-model/src/rp/trace.ts` (kopcommentaar), getest in `test/trace.test.ts`. Het
prototype gebruikt het al (`bron/trace.js` roept alleen `runResponseProcessing` met `trace` aan).

```ts
ProcessingOptions.trace?: (event: TraceEvent) => void      // ook runTemplate-/runOutcomeProcessing, createItemSession
type TraceEvent = { seq; phase: 'template'|'response'|'outcome'; path: string; element: string; source?: string; attempt? } & (
  | { kind: 'expression'; value: Value; type: { cardinality: Cardinality | 'null'; baseType? } }   // post-orde
  | { kind: 'rule'; assigned?: { target: 'value'|'correct-response'|'default-value'; variable; value; type } } // ná de regel
  | { kind: 'branch'; taken: 'if'|'else-if'|'else'|null; takenPath: string|null }                 // één per conditie
  | { kind: 'exit' } | { kind: 'template-restart' } );
```

Wat de editor ermee doet (`model.js` `runScoring`):
- **Paden.** `path` heeft de vorm van de validatielaag:
  `/qti-assessment-item[1]/qti-response-processing[1]/qti-response-condition[2]/qti-response-if[1]`, 1-gebaseerd
  per elementnaam. Bij een standaardtemplate staat de template-URI in `source` en is het pad relatief aan de
  template-root (`/qti-response-processing[1]/…`).
  - De editor maakt dezelfde paden uit zijn model (`rulePaths`), met hetzelfde filter als de serializer. Een
    concept heeft dus geen pad.
  - De paden van deelexpressies maakt hij met `exprPaths`.
- **Takken.** Per conditie komt één `branch`-event.
  - De genomen tak is `takenPath`.
  - Takken ervóór zijn getest en niet genomen. Hun waarde is het laatste `expression`-event op
    `<tak>/qti-<op>[1]`; NULL geeft "NULL, so no".
  - Takken erna zijn niet bereikt.
  - Is `taken` null, dan zijn alle getest en geen genomen.
- **Set en Look up.** Het `rule`-event geeft `assigned.value`, dus de opgeslagen waarde na verbreding.
- **Exit.** Het `exit`-event zet "stops here".
- **Geen event.** Een regel zonder events is niet bereikt.
- **Waarden vlak vóór een regel** (voor Function arguments): de beginwaarden van `createContext` plus alle
  `assigned` met een lagere `seq` dan het eerste event binnen die regel. Daarmee rekent `evaluateExpression`,
  ook van de engine.
- **Evaluate formula.** De `expression`-events binnen het pad van de regel, in post-orde, met per pad de
  laatste waarde. Lazy operatoren (`qti-repeat`) geven hetzelfde pad meer keren.
- **Meldingen.** Fouten staan in `result.messages` (`rp.*`) en verschijnen als waarschuwing in Try scoring.
- **Getest** in het prototype:
  - paden 4 en 6 (`run4b`);
  - elke expressie (`run4c`);
  - adaptief met `completionStatus` (`run4e`);
  - template-items: de kolommen bij `match_correct` en `map_response`.

**Try scoring** (paneel): per vraag invoer (rondjes met "No answer", vinkjes, tekstveld, x/y, getal); Use
correct answers, Clear, **Check (F9)** (meldt de uitkomsten), Evaluate selected rule…, **Go to the rule
that set SCORE last** (laatste `assign` van SCORE). Resultaattabel met alle uitkomsten (SCORE groot) en
`completionStatus` bij adaptief. Waarschuwingen: SCORE > MAXSCORE (met "Set MAXSCORE to x"), een antwoord dat
geen geldige waarde is ("Not a whole number: a player would not accept this"), engine-fouten, concepten.

**Voorbeeldleerlingen als kolommen** (ADR 0034 punt 2, uit C): "Now" (de antwoorden in het paneel) plus één
kolom per bewaarde antwoordset ("Save these answers as an example student" → Student A, B, …; namen
aanpasbaar in de definitieve bouw). Kolomkop: naam + "SCORE 3.0" + ✓ of "✗ was 1.0" tegen de bewaarde score.
Cellen:

| Event | Cel | In de rijnaam |
|---|---|---|
| branch, taken | `TRUE → yes`; Otherwise: `yes` | "TRUE, yes" |
| branch, niet genomen, waarde NULL | `NULL, so no` | idem |
| branch, niet genomen | `FALSE → no` | "FALSE, no" |
| assign | `SCORE = 3.0` | "SCORE is 3.0" |
| exit | `stops here` | |
| geen event | `·` (sr: "not reached") | "not reached" |
| concept | `–` (sr: "draft, not run") | |
| unsupported | `not run (other file)` | |
| error | de melding | |

Meer dan vier kolommen: horizontaal scrollen binnen de tabel; kolommen inklappen is een open punt.

## 9. i18n (ADR 0034 punt 3)

| Nooit vertaald | Vertaald via sleutels |
|---|---|
| de formule: functienamen, `TRUE`/`FALSE`, `#`, instellingnamen (`tolerance-mode`) en hun waarden (`absolute`) | gewone functienamen `scoring.fn.<NAAM>` ("All true" / "Alles waar") |
| identifiers (SCORE, RESPONSE_1, STEP_1) | beschrijvingen `scoring.fnd.<NAAM>` (terugval per sleutel op Engels) |
| base-type-waarden en enumeraties die in de XML komen | de zin onder elke formule en de samenvatting: `scoring.say.*` met benoemde plaatshouders ({q}, {x}, {id}, {t}); per hele zin één sleutel, nooit zinsdelen plakken (zoals ADR 0032 punt 5) |
| | regelsoorten `scoring.rule.*` (If/Als, Otherwise/Anders, …) en alle overige UI-teksten |

Zoeken werkt op de vertaalde naam, de Engelse naam, de formulenaam en de QTI-naam (§6.1). Het prototype toont
dit met View › Language of the sentences: Nederlands (alleen de scoringstaal; de rest van de schil blijft
Engels in het prototype). Een locale mag per sleutel terugvallen.

## 10. Problemen en navigatie

`problemList`: fouten per rij (behalve "type the formula" van een leeg nieuw concept, wel bij een concept),
fouten per variabele, en ADAPT-01. F8 en de knop in de statusbalk gaan naar het volgende probleem (tabblad
wisselen, ingeklapte rijen openen, focus op de rij of de naam) en zeggen "Problem 2 of 7: Row 9: …".

## 11. MAXSCORE (ADR 0034 punt 4)

- auto: berekend (ADR 0029 §3), alleen-lezen, "2 (computed)"; onbegrensd: niet geschreven, "unknown".
- Overstap naar custom: de laatste waarde blijft, "set by you". Wijzigen in Variables zet ook
  `normal-maximum` van SCORE; leegmaken haalt beide weg, met de noot "a test cannot scale this item
  (normalisation gives NULL, ADR 0021)".
- De tester waarschuwt bij SCORE > MAXSCORE met **Set MAXSCORE to x** (zet beide).
- Geen statische analyse van het maximum van eigen regels.

## 12. Leesbaarheid van een lange RP (ADR 0034 punt 5)

1. **Inklappen** per If-tak en per groep (←, Collapse all/Expand all); de ingeklapte rij toont "3 rules
   hidden" en zegt het in de rijnaam.
2. **In short** (uitklapbaar, open in custom): de hele RP als geneste zinnen met haakjes waar de groepering
   ertoe doet (`and`/`or` binnen een andere operator), altijd gelijk aan de rijen (dezelfde functie als
   Ctrl+Shift+R).
3. **Groepen met een naam**: naam in het naamvak; opgeslagen als eerste kind van het fragment:
   `<!--qte-label: Bonus rules -->` (een fragment heeft geen attributen; `--` wordt `-`). Bij lezen herkend,
   verliesvrij (C14N met commentaar).
4. **Springen**: F8 (§10) en vanuit Try scoring naar de regel die SCORE het laatst zette.
5. **Eén expressie per rij**: een voorwaarde met `and`/`or` van ≥ 2 delen en langer dan 90 tekens krijgt
   "Make a step of the longest part": dat deel wordt een nieuwe uitkomst `STEP_n` (boolean, `view="author"`),
   gezet direct vóór de If; in de voorwaarde komt de naam.

## 13. Area mapping met de tekencomponent (ADR 0027)

Hergebruik van de component "picture with a pen" uit `03-interactie-editors/3b/definitief/grafisch.md` §2,
in het detail van een vraag met "Points per area". Scoring voegt alleen toe:
- per gebied de kolom **Points** (`mapped-value`) en de vormlijst (rect/circle/ellipse/poly/default; omzetten
  binnen hetzelfde vak, zoals de vormknop in de goot);
- onder de tabel **Any other area**, **Total at least**, **Total at most**;
- het juiste punt (`qti-correct-response`) staat als groene stip (zetten met `T`, ADR 0027 punt 4);
- volgorde = voorrang (eerste gebied wint), met verplaatsen zoals in grafisch.md.

Bediening (uit grafisch.md, in het prototype vereenvoudigd): `1`–`9` kiest een gebied, pijltjes verplaatsen,
Shift+pijltjes maken groter of kleiner, Esc laat los naar de pen, de pen beweegt met pijltjes, Spatie zet een
punt, Enter rondt af (één punt: rechthoek naar de pen, meer: veelhoek); slepen op een lege plek tekent een
rechthoek. Nooit een gebied dat vanzelf in het midden verschijnt. Pixels in de XML (ADR 0030).

## 14. Testen om over te nemen in e2e

Zie `bron/README.md`. De scripts zijn bruikbaar als scenario: paden 1–6, picker, kolommen, Ctrl+Shift+I,
voorlezen, één live region, adaptief, lexicale vorm, afwijking, stap maken, MAXSCORE, groepsnaam, F8, i18n,
verliesvrij lezen/schrijven van vijf items (C14N), printen ↔ parsen, en XSD-geldigheid van alles wat
geschreven wordt (libxml2 en Xerces).

## 15. Open punten

- Kolommen van voorbeeldleerlingen inklappen bij veel kolommen; namen bewerken.
- §2a-vorm (hintknoppen) en feedbackstaart: stap 3c/5; de herkenning van §4 moet ze als staart accepteren.
- Template processing (stap 6) en outcome processing (stap 8) gebruiken dezelfde treegrid, formulebalk en
  functies (groep F aan op toetsniveau; extra regelsoorten `qti-set-template-value`,
  `qti-template-constraint`, `qti-outcome-*`).
