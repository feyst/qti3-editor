# Variant A (stap 3a) — kaart: waar zit elk attribuut en kind-element

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md).

## Leeswijzer: één anatomie voor elke interactie

Elke interactie bestaat uit dezelfde vijf delen. Dat geldt voor 3a, en straks ook voor 3b en 3c.

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Tabje** | boven het kader | soort, en zo nodig de status ("trying as a student") |
| **Rijen** | op het vel | **goot** (bediening zoals de leerling die ziet, label, positie), **tekst** (direct bewerkbaar), **sleutel** (*Mark correct*, de pin voor `fixed`) |
| **Voetregel** | onder de rijen | samenvatting in één zin ("2 correct · students pick up to 2 · shuffled (D stays put)"), de logische volgende stap, **Try it** |
| **Properties** | rechts, altijd in deze volgorde | 1 *How students answer* · 2 *Correct answer* · 3 *Look* · (*This answer*, als een rij gekozen is) · 4 *Answer variable and more*; plus de tab *Accessibility* |
| **Menu's** | Shift+F10 | op een rij: het antwoordmenu; op het object: het objectmenu (Edit, Try it, Change question type, Move, Properties, Scoring, Delete) |

**Interacties in de tekst** (dropdown, answer box) hebben dezelfde delen, in een popover onder
het chipje plus Properties. **Gap match en hottext** hebben ook hun tekst op het vel. Alt+Q vindt
elk veld op gewone naam en op QTI-naam. *QTI names* zet onder elk veld de attribuutnaam.

"Stap 4" betekent dat de plek vastligt (de knop *Scoring…*), maar dat het scherm daar wordt
ontworpen.

## Gemeenschappelijk (alle interacties)

| Spec | Waar |
|---|---|
| `response-identifier` (BIND-01) | *Answer variable and more › Answer name*: uniek en gevalideerd tijdens het typen. Hernoemen werkt door in scoring en feedback. Bij het invoegen wordt de naam automatisch gemaakt. |
| `qti-response-declaration` `base-type` / `cardinality` (BIND-02, BIND-03) | **Afgeleid, nooit getypt.** *Answer variable › Stored as*: "RESPONSE: answer choice, several values. Follows from the settings above." Bij een tekstinvoer kiest *Answer is: Text / Whole number / Number* het base-type. *Open the answer variable in Structure* gaat naar de volledige declaratie. |
| `qti-default-value` | *Answer variable › Starting value / Starting order* (order, hottext); elders in Structure |
| `qti-prompt` | Op het vel, de eerste regel van het object, met de plaatshouder "Question or instruction (optional prompt)". Enter springt naar het eerste antwoord. Geen interacties, feedback of templates erin (NEST-01, stap 2). |
| `id`, `class`, `lang`, `dir`, `label`, `xml:base`, `data-catalog-idref`, `data-*` | *Answer variable and more › ID*, *Data attributes*; *Look › Other classes* (alle klassen); de taal zoals in stap 2. |
| `role`, `aria-*`, `data-qti-suppress-tts`, `data-ssml` | Tab *Accessibility* |
| `aria-keyshorts` (lege elementen) | Niet aangeboden, wel bewaard (ADR 0011) |
| `data-min-selections-message`, `data-max-selections-message` | *Answer variable and more › Message: too few / too many*. De plaatshouder is "Default message of the player". |
| Juiste antwoord, punten, mapping, RP | *Correct answer* (snelste weg, zie per interactie), met *Points: Scoring… (step 4)* |
| Probeer dit object | *Try it* in de voetregel, Ctrl+Shift+F2, het objectmenu of de contextgroep. Toont het object als de leerling, met *Check answer*, *Fill in the correct answer* (de score van de sleutel) en *Back to editing* / Esc. |
| Soort wisselen | *Change question type…* (Properties-kop, objectmenu, contextgroep). Een dialoog toont per onderdeel wat blijft, wat verandert en waarom. Ctrl+Z draait het terug. |

## Keuzes (gemeenschappelijk)

| Spec | Waar |
|---|---|
| `identifier` (ID-01) | Niet zichtbaar. Met *QTI names* staat hij in de goot. *This answer › Identifier*: uniek, en hernoemen werkt door in het juiste antwoord. |
| `fixed` | De **pin** in de sleutel van de rij (alleen bij shuffle), "Stays put". Ook in het antwoordmenu en *This answer*. |
| `template-identifier`, `show-hide` | *This answer › Show only when* (stap 6) |
| Toevoegen / verwijderen / verplaatsen | Enter (volgende lege, anders nieuw), *Add answer*, Backspace op een lege rij, Alt+Shift+↑/↓, het antwoordmenu (Shift+F10) |

## Familie 1

### Choice (`qti-choice-interaction`)

| Spec | Waar |
|---|---|
| `qti-simple-choice` + inhoud | Rijen op het vel. Inhoud is rijke tekst (opmaak, formule, afbeelding uit stap 2). |
| `max-choices`, cardinality | *How students answer › Students pick*: **One answer / Up to… / Any number**. Bij *Up to* staat er een bereik "at least / at most". `0` = *Any number*. Single/multiple volgt automatisch (BIND-03). |
| `min-choices` (MINMAX-01) | Hetzelfde bereik. Min en max bewegen samen: wie de minimum boven het maximum zet, verhoogt het maximum, met de melding "Maximum raised to 3…". |
| Twee juiste antwoorden bij *One answer* | Geen stille vervanging. Op het object verschijnt een keuze: *Let students pick up to 2* of *No, replace the correct answer*. |
| `shuffle` | *How students answer › Shuffle answers for each student* |
| Juist antwoord | **Mark correct** in de sleutel van elke rij (Ctrl+Enter (⌘↩) in een antwoord). Ook de vinkjes in *Correct answer*. |
| `orientation` + `qti-orientation-*` | *Look › Layout*. Bij het schrijven worden attribuut en klasse gelijk gehouden (ADR 0011). |
| `qti-labels-*`, `qti-labels-suffix-*` | *Look › Number the answers* (A, B, C / a, b, c / 1, 2, 3 / 一二三 / none) en *After the label* |
| `qti-choices-stacking-1…5` | *Look › Columns* |
| `qti-input-control-hidden` | *Look › Hide radio buttons and checkboxes* |
| `qti-writing-orientation-vertical-*` | *Look › Other classes* |

### Order (`qti-order-interaction`)

| Spec | Waar |
|---|---|
| Juist antwoord (ordered) | **De volgorde op het vel ís het juiste antwoord.** De goot toont 1, 2, 3; verplaatsen met Alt+Shift+↑/↓. De voetregel zegt "Correct order: as listed · students see them shuffled". |
| `shuffle` | Staat bij een nieuw object **aan**. Zet je hem uit, dan volgt een waarschuwing: "students see the correct order". |
| `min-choices`, `max-choices` (ORDER-01) | *How students answer › Students order: All answers / Only some…*. Bij *Only some* een bereik "from–to", begrensd op 1 ≤ min ≤ max ≤ aantal. Bij *All* worden de attributen niet geschreven. |
| `orientation` | *Look › Layout* |
| `data-choices-container-width` | *Answer variable and more › Width of the answer area* |
| `qti-labels-*`, `qti-choices-top/bottom/left/right` | *Look* |
| Beginvolgorde (`qti-default-value`) | *Answer variable › Starting order…*, met de melding dat die de shuffle overschrijft |

### Match (`qti-match-interaction`)

| Spec | Waar |
|---|---|
| Twee `qti-simple-match-set` | Op het vel twee kolommen: *Left items (students start here)* en *Right items*. Elke kolom heeft eigen rijen en eigen + knoppen. |
| Juist antwoord (directedPair) | **Pairs grid** op het vel: rijen links × kolommen rechts. Pijltjes + Spatie zetten een paar aan of uit, met de melding "Correct pair: Bean A with Sunlight. 2 correct pairs." |
| `max-associations`, `min-associations` (MINMAX-02, BIND-03) | *How students answer › Pairs students may make*: een bereik, 0 = no limit |
| `match-max`, `match-min` (MINMAX-03) | *Each left item: matches one / can match several*. Per item in *This answer › Can be used … times*. Krijgt een item meer juiste partners dan zijn match-max, dan gaat match-max automatisch mee omhoog. |
| `match-group` | *This answer* (Structure) |
| `shuffle` | *How students answer* |
| `qti-match-tabular` | *Look › Show as a table with checkboxes* |
| `qti-header-hidden`, `qti-choices-*` | *Look* |
| `data-first-column-header` | *Answer variable and more › Top-left table text* |

### Gap match (`qti-gap-match-interaction`)

| Spec | Waar |
|---|---|
| Tekst met `qti-gap` | Op het vel een gewone tekstregel. **Selecteer een woord → *Make gap*** (contextgroep): het woord gaat naar de woordenbank, er komt een gap, en het paar woord → gap is meteen het juiste antwoord. |
| `qti-gap-text` (`match-max`, `match-min`, `match-group`) | Chips in de **Word bank**, bewerkbaar op het vel. *Extra word* voegt afleiders toe (label "extra"). *A word can be used in more than one gap* zet match-max. |
| `qti-gap-img` | *Extra picture* in de woordenbank (plaats vast; niet in het prototype) |
| Juist antwoord | Elke gap toont zijn woord ("1 · chlorophyll ✓"). Enter/klik op de gap opent *Correct word for gap n*. |
| `required` op `qti-gap` | In dat menu: *Students must fill this gap* |
| `max-associations` (BIND-03) | Gaat automatisch mee met het aantal gaps. Bij meer dan één gap: multiple. |
| `min-associations`, `shuffle`, `data-choices-container-width`, `qti-choices-*`, `qti-input-width-*` | *How students answer* / *Answer variable and more* / *Look* |
| SCOPE-01 | *Make gap* bestaat alleen in de tekst van een gap match |

### Inline choice (`qti-inline-choice-interaction`)

| Spec | Waar |
|---|---|
| Invoegen | **Selecteer het juiste woord in een zin → *Make dropdown***. Het woord wordt optie 1 én het juiste antwoord. Of *Insert question › Dropdown in the text* op de cursor. |
| `qti-inline-choice` | Popover *Dropdown options*: tekstvelden. Enter in de laatste optie maakt een nieuwe. Het keuzerondje = juist antwoord. |
| Juist antwoord (single) | Het keuzerondje in de popover. Het chipje toont het juiste woord met ✓. |
| `data-prompt` | *How students answer › Text before choosing* |
| `required`, `min-choices` | *Students must choose* (de spec legt de verhouding niet vast; we schrijven `required`) |
| `shuffle`, `fixed` | *How students answer* / *This answer* |
| `qti-label` | *Answer variable and more › Visible label* |
| `qti-input-width-*` | *Look › Box width* |

### Hottext (`qti-hottext-interaction`) — schets

| Spec | Waar |
|---|---|
| `qti-hottext` | In de tekst: selecteer woorden → *Make selectable* (zelfde patroon als *Make gap*; in het prototype staan de woorden al klaar). Selecteerbare woorden hebben een stippellijn. |
| Juist antwoord | Enter/klik op een selecteerbaar woord zet hem correct of niet (groene ondergrond) |
| `max-choices`, `min-choices` | *How students answer › Students pick* (zoals bij choice) |
| `qti-input-control-hidden`, `qti-unselected-hidden` | *Look* |
| Beginselectie | *Answer variable › Starting selection* |

### Associate (`qti-associate-interaction`) — schets

| Spec | Waar |
|---|---|
| `qti-simple-associable-choice` | Rijen op het vel |
| Juist antwoord (pair) | *Correct pairs*: twee keuzelijsten "Pair… with…" → chip "Sun — Leaf". In de volledige versie een driehoeksgrid zoals bij match. |
| `max-/min-associations`, `match-max/min/group` | Zoals bij match |

## Familie 2

### Text entry (`qti-text-entry-interaction`)

| Spec | Waar |
|---|---|
| Invoegen | **Selecteer het antwoord in een zin → *Make answer box***. Het woord wordt het geaccepteerde antwoord. |
| Juist antwoord + meer geaccepteerde antwoorden | Popover *Answer box › Accepted answers*, met *Another accepted answer*. Het eerste wordt `qti-correct-response`. Alle antwoorden komen in `qti-mapping` met volle punten. Bij meer dan één antwoord vermeldt de popover dat dit *points per answer* (stap 4) gebruikt. |
| Hoofdlettergevoeligheid | *Ignore capitals* → `case-sensitive` op elke `qti-map-entry` |
| base-type | *Answer is: Text / Whole number / Number*. Getallen met marge: stap 4. |
| `expected-length` | *Box length* (wordt bij *Make answer box* voorgesteld op basis van het woord) |
| `pattern-mask`, `data-patternmask-message` | *Only allow: Anything / Digits / One word / Own pattern…* (XML Schema-regex) en *Message: wrong input* |
| `placeholder-text`, `format`, `base` | *Placeholder*, *Format hint*, *Number base* |
| `string-identifier` (STRID-01, IDREF-01) | *Answer variable › Also keep raw text in*. Maakt een tweede declaratie (string) aan. |
| `qti-input-width-*` | *Look › Box width* |

### Extended text (`qti-extended-text-interaction`)

| Spec | Waar |
|---|---|
| `expected-lines` | *How students answer › Expected lines*. De hoogte van het vak op het vel volgt mee. |
| `expected-length`, `placeholder-text` | *How students answer* |
| `format` plain/preformatted/xhtml | *Students write: Plain text / Text with formatting / Preformatted* |
| `max-strings`, `min-strings` (STR-01) | *Separate answers*: 1 = één tekst; meer = meerdere vakken (multiple), met `max-strings` verplicht gezet |
| `qti-counter-up/down` | *Word counter* |
| `qti-height-lines-3/6/15` | *Look › Box height* |
| Juist antwoord | Geen. *Correct answer* zegt "Scored by a person". In de voetregel: *Add scorer instructions* (rubric, stap 2 groep I) en *Scoring…* (stap 4). |
| `string-identifier`, `base`, `pattern-mask` | *Answer variable and more* |

## Regels die het patroon voorkomt (en wat in Problems komt)

| Regel | Voorkomen | In Problems |
|---|---|---|
| BIND-01/02/03 | Declaratie afgeleid; cardinality volgt max | — |
| MINMAX-01/02/03 | Gekoppeld bereik; match-max volgt het aantal juiste paren | — |
| ORDER-01 | Bereik begrensd op 1…aantal | — |
| STR-01 | `max-strings` gezet zodra *Separate answers* > 1 | — |
| STRID-01 | Het veld weigert dezelfde naam | — |
| ID-01 | Het identifierveld weigert dubbele namen | — |
| NEST-01, SCOPE-01 | Invoegen in een antwoord kan niet (stap 2); *Make gap* alleen in een gap match | — |
| Geen juist antwoord, lege antwoorden, order niet geshuffled, gap zonder woord, meer juiste dan te kiezen | — | Waarschuwing met een vlag op het object |
