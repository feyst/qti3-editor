# Stap 3a definitief — kaart: waar zit elk attribuut en kind-element

Prototype: [index.html](index.html). Bouwspecificatie: [interacties.md](interacties.md).
Basis: ADR 0023 (variant A met de overnames uit B en C), ADR 0020, ADR 0019, ADR 0013.
Spec-kant: [../spec-brief.md](../spec-brief.md), familie 1 en 2.

UI-teksten staan hier in het Engels zoals in het prototype. In de bouw worden het i18n-sleutels.

## Leeswijzer: één anatomie voor elke interactie

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Tabje** | boven het kader | soort in gewone taal; tijdens Try it "· trying as a student"; rechts een vlag bij een probleem |
| **Rijen** | op het vel | **goot** (bediening zoals de leerling die ziet, label, positie), **tekst** (direct bewerkbaar), **sleutel** (*Mark correct*, de pin voor `fixed`) |
| **Voetregel** | onder de rijen | samenvatting in één zin, toevoegknoppen, **Try it** |
| **Properties** | rechts, altijd in deze volgorde | 1 *How students answer* · 2 *Correct answer* · 3 *Look* · (*This answer / item / gap / selectable word*, als er een gekozen is) · 4 *Answer variable and more*; plus de tab *Accessibility* |
| **Menu's** | Shift+F10 | op een rij of woord: het antwoordmenu; op het object of een chip: het objectmenu (Edit, Try it, Change question type, Move, Properties, Scoring, Delete) |

**Interacties in de tekst** (dropdown, answer box) hebben dezelfde delen in een popover onder de
chip, plus Properties. Try it zit voor hen in de popover zelf. **Gap match en hottext** hebben
hun tekst op het vel; de gaps en de selecteerbare woorden zijn knoppen in die tekst.

*QTI names* (werkbalk) zet onder elk veld de attribuutnaam en in de goot de identifiers.
"Stap 4" betekent dat de plek vastligt (*Scoring…*), maar dat het scherm daar wordt ontworpen.

## Gemeenschappelijk (alle interacties)

| Spec | Waar |
|---|---|
| `response-identifier` (BIND-01, BIND-04) | *Answer variable and more › Answer name*. Uniek, gecontroleerd tijdens het typen. Hernoemen werkt door in scoring en feedback. Bij invoegen automatisch (`RESPONSE`, `RESPONSE_2`, …). |
| `qti-response-declaration` `base-type` / `cardinality` (BIND-02, BIND-03) | **Afgeleid, nooit getypt.** *Answer variable › Answer storage* zegt het in gewone taal: "RESPONSE keeps a set of pairs, row → column." Met *QTI names* ook de attributen. *Open the answer variable in Structure* gaat naar de volledige declaratie. |
| `qti-correct-response` | De sleutel op het vel (per soort hieronder). Properties › *Correct answer* toont dezelfde sleutel als controle. |
| `qti-default-value` | *Answer variable › Starting value* (order, hottext); elders in Structure |
| `qti-prompt` | Eerste regel van het object, plaatshouder "Question or instruction (optional prompt)". Enter springt naar het eerste antwoord (bij gap match en hottext: naar de tekst). Geen interacties erin (NEST-01). |
| `id`, `class`, `lang`, `dir`, `label`, `xml:base`, `data-catalog-idref`, `data-*` | *Answer variable and more › ID*, *Data attributes*; *Look › Other classes*; taal zoals in stap 2 |
| `role`, `aria-*`, `data-qti-suppress-tts`, `data-ssml` | Tab *Accessibility* |
| `aria-keyshorts` (lege elementen) | Niet aangeboden, wel bewaard (ADR 0011) |
| `data-min-selections-message`, `data-max-selections-message` | *Answer variable and more › Message: too few / too many* (inline choice: *Message: nothing chosen*) |
| Punten, mapping, RP | *Correct answer › Points: Scoring… (step 4)*, objectmenu, voetregel van long answer |
| Probeer dit object | *Try it* in de voetregel, Ctrl+Shift+F2, objectmenu, contextgroep. *Check answer*, *Fill in the correct answer*, *Back to editing* / Esc |
| Soort wisselen | *Change question type…* (Properties-kop, objectmenu, contextgroep). Dialoog *What / After the change / Why*; doelen die niet kunnen staan erin met reden. Ctrl+Z draait terug. |
| Verwijderen | Delete op het geselecteerde object of de chip; objectmenu. Ctrl+Z zet object én declaratie terug. |

## Keuzes (gemeenschappelijk)

| Spec | Waar |
|---|---|
| `identifier` (ID-01) | Verborgen; met *QTI names* in de goot. *This answer › Identifier*: uniek, en hernoemen werkt door in de sleutel. |
| `fixed` | De **pin** in de sleutel van de rij (alleen bij shuffle), met "Stays put" ernaast. Ook in het antwoordmenu en *This answer*. |
| `template-identifier`, `show-hide` | *This answer › Show only when* (stap 6) |
| Toevoegen / verwijderen / verplaatsen | Enter (volgende lege, anders nieuw), *Add answer*, Backspace op een lege rij, Alt+Shift+↑/↓, het antwoordmenu (Shift+F10) |

## Familie 1

### Choice (`qti-choice-interaction`, info§5.30) — "Multiple choice"

| Spec | Waar |
|---|---|
| `qti-simple-choice` + inhoud | Rijen op het vel; rijke tekst uit stap 2 |
| Juist antwoord (`identifier`, single/multiple) | **Mark correct** in de sleutel van elke rij; **Ctrl+Enter (⌘↩)** in de antwoordtekst. Naam altijd "Mark correct, answer A", toestand `aria-pressed`. Ook de vinkjes in *Correct answer*. |
| `max-choices`, cardinality | *How students answer › Students pick*: **One answer / Up to… / Any number**; bij *Up to* "at least / at most". `0` = *Any number*. Single/multiple volgt (BIND-03). |
| `min-choices` (MINMAX-01) | Hetzelfde bereik. Min boven max zetten verhoogt max, met melding. |
| Meer juist dan te kiezen | Standaard **vraagt** het object: *Let students pick up to N* of *No, replace the correct answer* (*No, keep N correct* bij max > 1). Heeft de auteur *at most* zelf gezet, dan wordt het extra vinkje **geweigerd** met reden. |
| `shuffle` | *How students answer › Shuffle answers for each student* |
| `orientation` + `qti-orientation-*` | *Look › Layout*; beide gelijk geschreven (ADR 0011) |
| `qti-labels-*`, `qti-labels-suffix-*` | *Look › Number the answers*, *After the label* |
| `qti-choices-stacking-1…5` | *Look › Columns* |
| `qti-input-control-hidden` | *Look › Hide radio buttons and checkboxes* |
| `qti-writing-orientation-vertical-*` | *Look › Other classes* |

### Order (`qti-order-interaction`, info§5.97) — "Put in order"

| Spec | Waar |
|---|---|
| Juist antwoord (ordered) | **De volgorde op het vel ís de sleutel.** Goot 1, 2, 3; Alt+Shift+↑/↓ verplaatst ("This is also its place in the correct order"). |
| `shuffle` | Standaard **aan**; uit geeft een waarschuwing |
| `min-choices`, `max-choices` (ORDER-01) | *Students order: All answers / Only some…*; bij *Only some* "from–to", begrensd op 1 ≤ min ≤ max ≤ aantal; de sleutel is dan de eerste *max* antwoorden op het vel (AUTH-11). Bij *All* niet geschreven. |
| `orientation`, `qti-labels-*`, `qti-choices-top/bottom/left/right` | *Look* |
| `data-choices-container-width` | *Answer variable and more › Width of the answer area* |
| Beginvolgorde (`qti-default-value`) | *Answer variable › Starting order…* |
| Na wissel uit multiple choice | Gele regel "that order is now the correct order" met *The order is right*; tot dan een waarschuwing |

### Match (`qti-match-interaction`, info§5.89) — "Match two lists"

| Spec | Waar |
|---|---|
| Twee `qti-simple-match-set` | Twee kolommen: *Left items (students start here)* en *Right items*, elk met eigen rijen en + knop |
| Juist antwoord (directedPair) | **Correct pairs**: tabel met kopcellen, rijen links × kolommen rechts, een checkbox per cel. Eén tabstop, pijltjes, Spatie/Enter. Melding: "Pair added: Bean A matches Sunlight. 2 pairs." |
| `max-associations` (BIND-03, ADR 0020 §2) | Standaard **= aantal linker items**, respons multiple, en volgt het aantal rijen. *How students answer › Pairs students may make* toont "Students make up to 2 pairs (one per row)". Zet de auteur hem zelf, dan blijft hij staan (*Follow the left items again* zet het terug); zakt hij onder het aantal sleutelparen: waarschuwing. |
| `min-associations` (MINMAX-02) | Hetzelfde bereik, standaard 0 |
| `match-max` set 1 / set 2 (MINMAX-03) | *Each left item: matches one right item* (1, standaard) / *can match several* (0); *Each right item: can be used by several left items* (0, standaard) / *once* (1). Per item in *This item › Can be used … times*. Krijgt een item meer juiste partners dan zijn match-max, dan gaat match-max mee omhoog, met melding. |
| `match-min`, `match-group` | *This item › Must be used*, *Only with* |
| `shuffle` | *How students answer* |
| `qti-match-tabular`, `qti-header-hidden`, `qti-choices-*` | *Look* |
| `data-first-column-header` | *Answer variable and more › Top-left table text* |

### Associate (`qti-associate-interaction`, info§5.8) — "Connect pairs"

| Spec | Waar |
|---|---|
| `qti-simple-associable-choice` | Rijen op het vel (één lijst, "Item 1, 2, …"), + *Item* |
| Juist antwoord (pair) | **Correct pairs**: driehoekstabel (rijen item 1…n−1 × kolommen item 2…n), elk paar één keer. Zelfde bediening als bij match. Melding: "Pair added: Sun and Light are a pair." |
| `max-associations` (ADR 0026 §1) | Standaard **= ⌊aantal items / 2⌋** (elk item in één paar; bij een oneven aantal is er één afleider), respons **altijd** multiple. Volgt de lijst tot de auteur hem zet of ergens `match-max` ≠ 1 kiest; `match-max` wordt altijd geschreven. |
| `min-associations` | Hetzelfde bereik |
| `match-max` / `match-min` / `match-group` | *Each item: is in one pair at most* (1) / *can be in several pairs* (0); per item in *This item* |
| `shuffle`, `fixed` | *How students answer*; *This item* |

### Gap match (`qti-gap-match-interaction`, info§5.57) — "Drag words into gaps"

| Spec | Waar |
|---|---|
| Ontstaan | **Altijd uit een geselecteerd woord** (ADR 0023 punt 3): selecteer een woord in een alinea → *Make gap* (Ctrl+G, contextgroep of galerij). De alinea wordt de tekst van de gap match; het woord wordt gap 1, het eerste woord in de woordenbank, en meteen het juiste paar. In een **lege** alinea zet de galerij een plaatshoudende zin met één gap ("Type your sentence; the word [answer] is the gap.") met waarschuwing. Zonder selectie en niet in een lege alinea: galerij-item uitgeschakeld, "Select a word in your text first". |
| Tekst met `qti-gap` | Gewone tekst op het vel; Ctrl+G op een volgend woord maakt de volgende gap |
| `qti-gap-text` | Chips in de **Word bank**, bewerkbaar op het vel. *Extra word* voegt een afleider toe (label "extra"). |
| `qti-gap-img` | *Extra picture* in de woordenbank (plaats vast; niet in het prototype, zie 3b) |
| Juist antwoord (directedPair woord → gap) | Elke gap toont zijn woord ("1 · chlorophyll ✓"). Enter op de gap: *Correct word for gap 1*. |
| `required` op `qti-gap` | Gapmenu en *This gap › Students must fill this gap* |
| `max-associations` (BIND-03, ADR 0026 §3) | Standaard = aantal gaps, volgt mee, **altijd geschreven**; bij meer dan één gap multiple |
| Laatste gap weg | Delete op de gap, *Remove gap* of de gap wegtypen: het object wordt weer **gewone tekst** (het woord terug in de zin), met melding en Ctrl+Z |
| Laatste woord | Kan niet weg zolang er gaps zijn: knop met `aria-disabled` en reden "A gap match needs at least one word" |
| `match-max` op `qti-gap-text` | *A word can be used in more than one gap* (0) |
| `min-associations`, `shuffle`, `data-choices-container-width`, `qti-choices-*`, `qti-input-width-*` | *How students answer* / *Answer variable and more* / *Look* |
| `match-group`, `template-identifier`, `show-hide` op `qti-gap` | *This gap › Show only when* (stap 6), Structure |
| SCOPE-01 | *Make gap* in een gap match maakt een gap in dié interactie; elders maakt het een nieuwe gap match |

### Inline choice (`qti-inline-choice-interaction`, info§5.74) — "Dropdown in the text"

| Spec | Waar |
|---|---|
| Invoegen | Selecteer het juiste woord → *Make dropdown*. Het woord wordt optie 1 én het juiste antwoord. Zonder selectie: *Insert question › Dropdown in the text* op de cursor. |
| `qti-inline-choice` | Popover *Dropdown options*: tekstvelden; Enter in de laatste maakt een nieuwe |
| Juist antwoord (single) | Het keuzerondje in de popover; de chip toont het juiste woord met ✓ |
| `required` + `min-choices` (ADR 0020 §1, INLINE-01) | Eén schakelaar **Answer required**: aan = `required="true" min-choices="1"`, uit = beide weglaten |
| `data-prompt` | *How students answer › Text before choosing* |
| `data-min-selections-message` | *Answer variable and more › Message: nothing chosen* |
| `shuffle`, `fixed` | *How students answer* / *This answer* |
| `qti-label` | *Answer variable and more › Visible label* |
| `qti-input-width-*` | *Look › Box width* |
| Try it | In de popover: keuzelijst, *Check*, *Fill in the correct answer* |

### Hottext (`qti-hottext-interaction`, info§5.66) — "Select words in a text"

| Spec | Waar |
|---|---|
| Ontstaan | Zoals gap match: selecteer een woord → *Make selectable* (contextgroep of galerij); in een lege alinea een plaatshoudende tekst |
| `qti-hottext` | Selecteerbare woorden met een stippellijn, als knop in de tekst. Volgende woorden: selecteren → *Make selectable*. |
| Juist antwoord | **Het woord zelf is de sleutel**: Enter, Spatie of Ctrl+Enter (⌘↩) op het woord; naam "Mark correct, selectable word “light”", `aria-pressed`. Ook de vinkjes in *Correct answer*. |
| Woord weer gewone tekst | Delete op het woord of het woordmenu; het laatste woord maakt het object weer gewone tekst, met Ctrl+Z |
| `max-choices`, `min-choices` | *Students pick* zoals bij choice, met dezelfde vraag/weigering bij een extra juist woord |
| `qti-input-control-hidden`, `qti-unselected-hidden` | *Look* |
| `identifier`, `template-identifier`, `show-hide` | *This selectable word* |
| Beginselectie | *Answer variable › Starting selection* |

## Familie 2

### Text entry (`qti-text-entry-interaction`, info§5.162) — "Answer box in the text"

| Spec | Waar |
|---|---|
| Invoegen | Selecteer het antwoord → *Make answer box*. Het woord wordt het geaccepteerde antwoord. |
| Juist antwoord + meer antwoorden (ADR 0020 §3) | Popover *Accepted answers*, met *Another accepted answer*. Het eerste wordt `qti-correct-response`; alle komen in `qti-mapping` met volle punten. Bij meer dan één antwoord zegt de popover dat dit *points per answer* (stap 4) gebruikt. |
| Hoofdletters | *Ignore capitals* → `case-sensitive` op elke `qti-map-entry`; ook bij één antwoord komt er dan een mapping |
| base-type | *Answer is: Text / Whole number / Number*. Getallen met marge: stap 4. |
| `expected-length` | *Box length* (voorgesteld bij *Make answer box*) |
| `pattern-mask`, `data-patternmask-message` | *Only allow: Anything / Digits / One word / Own pattern…* (XML Schema-regex) en *Message: wrong input* |
| `placeholder-text`, `format`, `base` | *Placeholder*, *Format hint*, *Number base* |
| `string-identifier` (STRID-01, IDREF-01) | *Answer variable › Also keep raw text in*; maakt een tweede declaratie (string) |
| `qti-input-width-*` | *Look › Box width* |
| Try it | In de popover: invoerveld, *Check*, *Fill in the correct answer* |

### Extended text (`qti-extended-text-interaction`, info§5.48) — "Long answer"

| Spec | Waar |
|---|---|
| `expected-lines` | *How students answer › Expected lines*; de hoogte van het vak volgt |
| `expected-length`, `placeholder-text` | *How students answer* |
| `format` | *Students write: Plain text / Text with formatting / Preformatted* |
| `max-strings`, `min-strings` (STR-01) | *Separate answers*: 1 = één tekst; meer = meerdere vakken (multiple), `max-strings` gezet |
| `qti-counter-up/down` | *Word counter* |
| `qti-height-lines-3/6/15` | *Look › Box height* |
| Juist antwoord | Geen. *Correct answer* zegt "Scored by a person". Voetregel: *Add scorer instructions* (rubric, stap 2 groep I) en *Scoring…* (stap 4). |
| `string-identifier`, `base`, `pattern-mask`, `data-patternmask-message` | *Answer variable and more* |

## Regels: voorkomen of tonen

| Regel | Voorkomen | In Problems |
|---|---|---|
| BIND-01/02/03/04 | Declaratie afgeleid; cardinality volgt het maximum; namen uniek | — |
| MINMAX-01/02/03 | Gekoppeld bereik; match-max gaat mee met het aantal juiste partners | — |
| ORDER-01 | Bereik begrensd op 1…aantal | — |
| STR-01 | `max-strings` gezet zodra *Separate answers* > 1 | — |
| STRID-01, ID-01 | Velden weigeren dubbele namen | — |
| INLINE-01 | Eén schakelaar schrijft `required` en `min-choices` samen | — |
| NEST-01, SCOPE-01 | Invoegen in een antwoord kan niet (stap 2); gaps/hottext alleen in hun eigen interactie | — |
| Lege gap match / hottext | Kan niet ontstaan; laatste gap/woord → tekst | — |
| AUTH-01 (geen juist antwoord), AUTH-02 (leeg antwoord) | — | Waarschuwing met vlag op het object |
| AUTH-11: sleutel past niet binnen de grenzen (meer juist dan te kiezen, meer paren dan toegestaan, een item vaker dan zijn match-max) | Vraag of weigering bij het aanwijzen; een item dat vaker juist is krijgt een hogere match-max en het maximum gaat mee | **Error** met rode vlag, alleen als de auteur een grens zelf verlaagt (ADR 0026) |
| Order niet geshuffeld (AUTH-10); volgorde nog niet gecontroleerd na wissel; plaatshoudende zin | — | Waarschuwing |
