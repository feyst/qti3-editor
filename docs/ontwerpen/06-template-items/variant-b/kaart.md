# Variant B (stap 6) — kaart: waar zit elk element en attribuut

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron en tests:
[bron/](bron/). Volledigheid volgt [spec-brief.md](../spec-brief.md).

**Klikbaar** = zit in het prototype en is getest in `bron/paths.mjs`. **Ontwerp** = de plek staat
vast in dit ontwerp, maar is niet uitgewerkt in het prototype.

## Leeswijzer

Een templatevariabele is een **veld**, zoals in Word. Selecteer een woord en druk **Ctrl+F9**
(*Make it a variable*). Het woord wordt een grijs veld dat de waarde van de huidige trekking toont.
**Alt+F9** wisselt tussen namen (`{a}`) en waarden, **F9** trekt opnieuw.

| Waar | Wat |
|---|---|
| Werkbalk | *Make it a variable* (Ctrl+F9), *QTI names* |
| Op het vel | Velden in de tekst (printed variables); *Correct answer…* onder een vraag; *Show only when…* per keuze |
| Trekkingenstrook boven het vel | Vijf trekkingen naast elkaar, slot per trekking, *Draw again* (F9), *Try draw n…*, *Show names* (Alt+F9) |
| Properties | Veld: getalopmaak en *More*. Variabele: soort, bereik, *Use in formulas*, *More* (startwaarde, object-parameters) |
| Statusbalk › *Variables* | Het Variables-blad van de scoring-werkmap (ADR 0034): elke variabele in een zin, met een kolom per trekking; *Conditions*; *Answers* |
| Statusbalk › *Rules* | Het Rules-blad (ADR 0034) met de groep **Before the student starts** vóór de scoringsgroepen |
| Problems | Formulefouten, de 100-pogingenmelding, typefouten |

## Templatedeclaratie (`info§5.151`)

| Spec | Waar | Status |
|---|---|---|
| `qti-template-declaration` | Ontstaat bij *Make it a variable* (dialoog) of *Add variable* in *Variables* | Klikbaar |
| ↳ `identifier`! | *Name* in de dialoog; voorgesteld uit het geselecteerde woord. Bestaat de naam al (DECL-01), dan zegt de dialoog dat | Klikbaar (DECL-01-melding: ontwerp) |
| ↳ `cardinality` single | Standaard, niet zichtbaar | Klikbaar |
| ↳ `cardinality` multiple/ordered/record | *Variables › Add variable › A list of values* (multiple/ordered), record alleen in *Rules* (*Insert rule › Set variable*) | Ontwerp |
| ↳ `base-type` | Volgt uit de soort: whole number → integer, number with decimals → float, calculated → het type van de formule (÷ geeft float, `=` geeft boolean), *one of these* → het type van de lijst. Met *QTI names* staat het type ernaast | Klikbaar |
| ↳ `math-variable` | Variabele › *Use in formulas (the letter a in a formula shows the value)* | Klikbaar |
| ↳ `param-variable` | Variabele › *More › Pass to object parameters* (ADR 0014: niet in het gewone pad) | Klikbaar |
| ↳ `qti-default-value` | Variabele › *More › Starting value*, met de hulptekst "Used when the conditions fail 100 times. Without it the variable is empty (ADR 0021)" | Klikbaar |

## Template processing (`info§5.156`, `info§6.50`)

Het Variables-blad schrijft de **herkenningsvorm**, in deze volgorde: waarden, berekende waarden,
voorwaarden, zichtbaarheidsschakelaars, juiste antwoorden, startwaarden. *Rules* toont dezelfde regels
als formules met een zin erbij, in de groep *Before the student starts*. Template processing die
niet in die vorm past (bijvoorbeeld uit een ander pakket) wordt bewaard en is alleen in *Rules* te
bewerken; *Variables* zegt dan "Calculated in Rules" bij die variabele (ADR 0034-gedrag).

| Spec | Waar | Status |
|---|---|---|
| `qti-set-template-value` | Elke variabele: *a random whole number from 2 to 9* → `qti-random-integer`; *a random number with decimals* → `qti-round-to(qti-random-float)`; *one of these: …* → `qti-random(qti-multiple)`; *fixed* → `qti-base-value`; *calculated: (a + b) ÷ 2* → de formule | Klikbaar |
| ↳ `qti-random-integer` `min`/`max`/`step` | *from … to …*, *step* | Klikbaar |
| ↳ `qti-random-float` `min`/`max` + afronding | *from … to …*, *decimals* | Klikbaar |
| ↳ variabele in een operatorattribuut (TPL-02) | *from*/*to* accepteren een naam (`to: a`); in *Rules* als `RANDOM_INTEGER(1, a)` | Ontwerp (XML wordt al zo geschreven, niet getest) |
| `qti-template-constraint` | *Variables › Conditions*: "Draw again until **a ≠ b**". Meerdere voorwaarden zijn elk een eigen constraint | Klikbaar |
| ↳ maximaal 100 pogingen (ADR 0014) | De engine probeert 100 keer; daarna staat in de trekking "conditions not met in 100 tries" en in Problems hoeveel trekkingen het betrof, met "the starting values were used" | Klikbaar |
| `qti-template-condition` / `-if` / `-else` | Zichtbaarheidsschakelaar (zie *Inhoud*): `IF a is even THEN SHOW_D = D ELSE SHOW_D = NONE` | Klikbaar |
| ↳ `qti-template-else-if`, eigen voorwaardelijke regels | *Rules › Insert rule › If…* in de groep *Before the student starts*, als in stap 4 (treegrid) | Ontwerp |
| `qti-set-correct-response` | *Correct answer…* onder de vraag › *Calculated: a × b*; ook *Variables › Answers* | Klikbaar (tekstinvoer) |
| ↳ sleutel van keuze-, match-, order-interacties (3a/3b/3c) | Dezelfde knop *Correct answer… › Calculated*; de formule moet een identifier opleveren (bv. `if a is even then D else A`). Typecontrole TPL-01 | Ontwerp |
| `qti-set-default-value` (response) | *Variables › Answers › Question 1 · starts filled in with* | Klikbaar |
| `qti-set-default-value` (outcome) | Alleen in *Rules › Insert rule › Set default* | Ontwerp |
| `qti-exit-template` | *Rules › Insert rule › Stop here* | Ontwerp |
| Expressies (stap 4, §4) | De formuletaal: `+ − × ÷`, `= ≠ < > ≤ ≥`, `and or not`, `is even/odd`, `round min max abs`, haakjes. Voorlezen als canonieke formule (`PRODUCT(a, b)`) | Klikbaar |
| Toetsexpressies (EXPR-02) | Worden niet aangeboden; de parser kent ze niet | Klikbaar |

## Templatewaarden in de inhoud

| Spec | Waar | Status |
|---|---|---|
| `qti-printed-variable` | Een veld: Ctrl+F9 op een woord (klikbaar), of *Insert › Field* bij een bestaande variabele (ontwerp). Een veld is één teken voor de cursor en een tabstop; Enter opent de opmaak | Klikbaar |
| ↳ `identifier` | De naam van de variabele; Alt+F9 toont hem in het veld. *Insert › Field* biedt alleen template- en outcomevariabelen aan (PV-01, ontwerp) | Klikbaar |
| ↳ `format` | Properties › *Number format*: as drawn / whole number (`%d`) / 1 decimal / 2 decimals (`%.2f`) / scientific (`%e`) / custom… | Klikbaar |
| ↳ `power-form` | *Powers of ten as 7.5 × 10³* | Klikbaar |
| ↳ `base` | *More › Number base* | Klikbaar |
| ↳ `index` | *More › Which value* (bij een lijst) | Klikbaar |
| ↳ `delimiter` | *More › Between values* | Klikbaar |
| ↳ `field` | *More › Record field* | Klikbaar |
| ↳ `mapping-indicator` | *More › Mapping sign* | Klikbaar |
| NULL | Een veld zonder waarde toont `∅` in de editor; de leerling ziet niets | Klikbaar |
| MathML met templatewaarden | Via `math-variable` (zie boven); de formule-editor van stap 2 toont dan de waarde in de trekking | Ontwerp |
| `template-identifier` + `show-hide` op `qti-simple-choice` | *Show only when…* in de keuzerij: typ "a is even". De editor maakt een schakelaar `SHOW_D` (base-type identifier, SHOW-01) die de **identifier van de keuze** krijgt of `NONE`, en zegt waarom. In de trekking staat de keuze doorgestreept met "hidden in this draw" | Klikbaar |
| ↳ op `qti-simple-associable-choice`, `qti-inline-choice`, `qti-gap-text`, `qti-gap-img`, `qti-gap`, `qti-hottext`, `qti-hotspot-choice`, `qti-associable-hotspot` | Dezelfde *Show only when…* in elke keuzerij/hotspotlijst van 3a/3b. Bij hottext zegt de hulptekst: "stays visible as text, only not selectable" | Ontwerp |
| ↳ `show-hide` hide | In de dialoog: *Show only when* / *Hide when* | Ontwerp |
| `qti-template-block` | Selecteer alinea's › *Insert › Show only when…*: een rand links met "Shown only when a is even". Zelfde schakelaar als bij keuzes | Ontwerp |
| `qti-template-inline` | Hetzelfde op een selectie binnen een alinea: een gestippelde onderstreping met tabje | Ontwerp |
| ↳ geen interacties erin (SHOW-02) | *Show only when…* is uitgeschakeld als de selectie een vraag bevat, met de reden als tooltip | Ontwerp |
| Template-block/-inline in een rubric block | Dezelfde opdracht binnen een rubric block (stap 3c/7) | Ontwerp |
| `qti-template-variable` in een PCI | Verwijzing naar 3c: PCI-eigenschappen › *Variables passed to the module* (PCI-02) | Ontwerp (3c) |
| `qti-template-default` | Stap 8 (toetsniveau) | Buiten deze stap |

## Voorbeeldweergave (ADR 0014, 0033)

| Wat | Waar | Status |
|---|---|---|
| Meerdere trekkingen | Strook met vijf kaarten; elke kaart toont de waarden en het juiste antwoord. Echte `runTemplateProcessing` met een seed per kaart | Klikbaar |
| *Draw again* | Knop en F9; vastgezette trekkingen blijven | Klikbaar |
| *Lock values* | Slotknop per kaart (`aria-pressed`); de seed blijft | Klikbaar |
| Huidige trekking | Klik een kaart: de velden op het vel tonen die waarden | Klikbaar |
| *Try it* per trekking | *Try draw n…*: antwoorden invullen, *Check* draait `createItemSession` met de templatewaarden van die trekking; score n of m | Klikbaar |
| Seed vastleggen | De seed hoort bij de trekking in de editor; geen invloed op de QTI (ADR 0014 punt 2) | Klikbaar |
| Clone-identifier en waarden in de resultaten (`info§2.7`) | Speler/afnamesysteem, niet de editor | Buiten deze stap |

## Validatieregels

| Regel | Hoe de UI het toont |
|---|---|
| TPL-01 (typen) | Fout bij het veld ("from is more than to", "not a yes/no statement") en in Problems |
| TPL-02 | *from*/*to* accepteren een naam (ontwerp) |
| SHOW-01 | Kan niet ontstaan: de editor maakt altijd een identifier-schakelaar |
| SHOW-02 | *Show only when…* uitgeschakeld op een selectie met een vraag (ontwerp) |
| PV-01 | Een veld kan alleen naar een template- of outcomevariabele wijzen |
| RP-03 | Een voorwaarde die geen ja/nee is, is een fout bij de voorwaarde |
| EXPR-01 | Een kapotte formule wordt uitgelegd onder het invoerveld (`aria-invalid`) |
| EXPR-02 | De formuletaal kent geen toetsexpressies |
| DECL-01 / DECL-02 | Naamcontrole in de dialoog; namen zijn letters, cijfers, `_` (ontwerp) |
| VAL-01, PCI-02 | Via de bestaande Problems-lijst; PCI in 3c |
| AUTH (voorstel) | Waarschuwing "The question changes with each draw, but the correct answer of question 1 is fixed" |
