# Kaart — interactie-editors 3a, variant C ("Build · Answer key · Try it")

Per interactie en per attribuut of kind-element uit `spec-brief.md` de plek in de UI.
**P** = in het prototype te bedienen; de rest is geplaatst maar niet gebouwd.

## Het patroon (geldt voor alle 22 interacties)

| Plek | Wat |
|---|---|
| **Tabje** linksboven op het kader | Soort in gewone taal; met *Show QTI names* ook de QTI-naam en de antwoordnaam. **P** |
| **Drie standen** rechtsboven op het kader (tablist, `←/→`, `F2` = volgende, `Shift+F2` = vorige; ook in de contextgroep van de werkbalk en onder *Item*) | **Build**: de vraag schrijven. **Answer key**: de vraag zelf beantwoorden; wat je antwoordt wordt het juiste antwoord. **Try it**: als leerling antwoorden, *Check answer* geeft de score en "How this score was worked out". Het tabje *Answer key* draagt een vinkje (gezet) of een driehoek (nog niet). **P** |
| **Voetregel** van het kader | In Build: de sleutel in woorden ("Answer key: Light, Water · 1 point") of "No answer key yet" met de knop **Set the answer key**; knoppen om een antwoord toe te voegen. **P** |
| **Antwoordrij** | Tekst direct typen; `Enter` = volgend antwoord; `Backspace` in een leeg antwoord verwijdert; `Alt+Shift+↑/↓` verplaatst; `Shift+F10` of ⋮ opent het rijmenu (Move, Stays in place, Settings of this answer, Delete). **P** |
| **Properties** | Volgt de geselecteerde vraag; staat de cursor in een antwoord, dan staat bovenaan een sectie voor dat antwoord. Vaste secties: de eigen instellingen, *Arrangement*, *Messages to the student*, *Answer storage*, en de algemene secties uit stap 2. **P** |
| **Inline-vragen** (dropdown, answer box) | Een vakje in de zin; `Enter` of klik opent onder de alinea een kader met dezelfde drie standen; `Esc` sluit en zet de focus terug op het vakje. **P** |
| **Blokmodel** (ADR 0019) | `Esc` selecteert de vraag, `↑/↓` naar het vorige/volgende blok, `Enter` erin, `Alt+Shift+↑/↓` verplaatsen, `Delete` verwijderen, `Shift+F10` acties (Change answer type…, Move, Delete). **P** |
| **Galerij** | Werkbalk *Insert question…*, *Insert › Question…*: dialoog per familie met één regel uitleg per soort; daarnaast elk type direct onder *Insert* en via Alt+Q. **P** |
| **Van soort wisselen** | Contextgroep *Change type…*, `Shift+F10` op de vraag, *Item › Change answer type…*: dialoog met doelsoorten en per doel drie regels: Stays / Changes / Does not fit. Wat niet kan, staat er met de reden. **P** (choice ↔ order) |
| **Naar scoring (stap 4)** | Properties › Answer key › *Points per answer… (Scoring)*; in Try it onder de score dezelfde link; Properties › Answer storage › *Open in Scoring…*. **P** (als verwijzing) |
| **Problemen** | "No answer key yet", lege antwoorden, volgorde zichtbaar zonder shuffle, minimum hoger dan het aantal juiste antwoorden. F8 springt naar de stand en het veld waar het op te lossen is. **P** |

## Wat elke interactie gemeen heeft

| Onderdeel | Waar |
|---|---|
| `response-identifier` | Properties › Answer storage › Answer name. Wordt bij invoegen gekozen (RESPONSE, RESPONSE2 …); een naam die al bestaat of gelijk is aan een antwoord wordt bij het typen geweigerd. **P** |
| `qti-response-declaration` (base-type, cardinality) | Properties › Answer storage › Stored as: in woorden ("a set of answers") met de QTI-vorm erachter; alleen-lezen, volgt de instellingen (BIND-02/03). *Open in Scoring…* voor default-waarde en handmatig bewerken. **P** |
| `qti-correct-response` | Stand **Answer key**. **P** |
| `qti-prompt` | Eerste regel in het kader, direct te typen; `Enter` gaat naar het eerste antwoord. Invoegen van interacties, feedback en variabelen is daar uitgeschakeld (stap 2). **P** |
| Keuze `identifier` | Properties › (antwoord) › Name. Hernoemen werkt door in de sleutel; dubbel of gelijk aan een antwoordnaam wordt geweigerd (ID-01). **P** |
| Keuze `fixed` | Rijmenu › Stays in place when answers are shuffled · Properties › (antwoord) › Stays in place when shuffled. Op de rij een label "stays in place". Staat shuffle uit, dan zegt de UI dat het nog geen effect heeft. **P** |
| Keuze `template-identifier`, `show-hide` | Properties › (antwoord) › Only for some variants › Set a condition… (stap 6) |
| Rijke inhoud in een keuze | De antwoordtekst is een tekstveld van het documentvlak (opmaak, afbeelding, formule via de werkbalk); invoegen van een vraag is daar uitgeschakeld (NEST-01) |
| `data-min-selections-message`, `data-max-selections-message` | Properties › Messages to the student › Too few / Too many. Een veld is alleen actief als de bijbehorende grens gezet is, met de reden erbij. **P** (velden) |
| `id`, `class`, `lang`, `dir`, `label`, `role`, `aria-*`, `data-catalog-idref`, `data-qti-suppress-tts`, `data-ssml`, `data-*`, `xml:base` | De algemene secties uit stap 2 (Language, Accessibility, Advanced), op de vraag en op elk antwoord |
| `aria-keyshorts` | Niet aangeboden, bewaard (ADR 0011) |

## Choice — `qti-choice-interaction`

| Attribuut / element | Waar |
|---|---|
| `qti-simple-choice` | Antwoordrijen op het vel; + Answer; `Enter`. **P** |
| `max-choices` | Properties › Answers › Students may pick: One answer / Several answers; bij Several: At most [n] of N, of "no limit" (= 0). Cardinality volgt vanzelf. Kan niet onder het aantal juiste antwoorden en niet onder At least. **P** |
| `min-choices` | Properties › Answers › At least; kan niet boven At most. **P** |
| `shuffle` | Properties › Answers › Shuffle the answers. **P** |
| `orientation` + `qti-orientation-*` | Properties › Arrangement › Direction; één veld schrijft beide gelijk (ADR 0011) |
| `qti-labels-*`, `qti-labels-suffix-*` | Properties › Layout and style › Labels, After the label |
| `qti-choices-stacking-1`–`5` | Properties › Arrangement › Columns |
| `qti-input-control-hidden` | Properties › Arrangement › Hide the round or square buttons |
| `qti-writing-orientation-vertical-*` | Layout and style › zoeklijst van alle klassen (stap 2) |
| Juist antwoord | Answer key: aanvinken zoals een leerling; een derde vinkje bij "At most 2" wordt geweigerd met uitleg. **P** |

## Order — `qti-order-interaction`

| Attribuut / element | Waar |
|---|---|
| `qti-simple-choice` | Antwoordrijen. **P** |
| `min-choices`, `max-choices` | Properties › Ordering › Students order: All answers (schrijft geen van beide) / A selection of them → At least (≥ 1), At most (≤ aantal) (ORDER-01). **P** |
| `shuffle` | Properties › Ordering › Shuffle the answers at the start; waarschuwing als de geschreven volgorde de juiste is en shuffle uit staat. **P** |
| `orientation` | Properties › Arrangement › Direction |
| `qti-choices-top/bottom/left/right` | Properties › Arrangement › Answers start |
| `data-choices-container-width` | Properties › Arrangement › Width of the start area |
| Juist antwoord | Answer key: de lijst in de juiste volgorde zetten (↑/↓-knoppen of `Alt+Shift+↑/↓`). De sleutel is gezet zodra je iets verplaatst. In Build staat het rangnummer voor elk antwoord. **P** |
| Beginvolgorde via default-waarde | Answer storage › Open in Scoring… |

## Match — `qti-match-interaction`

| Attribuut / element | Waar |
|---|---|
| twee `qti-simple-match-set` | Twee kolommen in Build: "Start from (rows)" en "Match with (columns)". De namen maken de richting bron → doel vast. **P** |
| `qti-simple-associable-choice` | Rijen in beide kolommen; + Row, + Column. **P** |
| `max-associations` | Properties › Matching › Pairs allowed: at most [n] / no limit. Wordt opgehoogd als de sleutel meer paren heeft, met melding; kan niet onder de sleutel. **P** |
| `min-associations` | Properties › Matching › Pairs required. **P** |
| `shuffle` | Properties › Matching › Shuffle rows and columns. **P** |
| `match-max`, `match-min` | Properties › (rij of kolom) › Can be used [n] time(s) / no limit · Must be used at least. Nieuwe rijen: 1; nieuwe kolommen: geen limiet. Wordt opgehoogd als de sleutel het vraagt, met melding. **P** |
| `match-group` | Properties › (rij of kolom) › Only pairs with › Choose… |
| `qti-match-tabular` | Properties › Matching › Shown as: Two lists to connect / A table with tick boxes. **P** (veld) |
| `data-first-column-header` | Properties › Matching › Corner text (actief bij tabelvorm) |
| `qti-header-hidden`, `qti-choices-*` | Layout and style |
| Juist antwoord | Answer key: een raster rij × kolom met vinkjes; elk vakje heet "Leaf goes with Makes glucose". **P** |

## Gap match — `qti-gap-match-interaction`

| Attribuut / element | Waar |
|---|---|
| Blokinhoud met `qti-gap` | Build › Sentence: gewone tekst van het documentvlak. Woord selecteren › **Make a gap of the selected words** (`Ctrl/⌘+G`): het woord wordt een gap, komt bij de sleepwoorden en is meteen het juiste antwoord van die gap. Een gap weghalen: Backspace. **P** |
| `qti-gap-text` | Build › Words students can drag; + Wrong word voor afleiders. **P** |
| `qti-gap-img` (`object-label`, `top`, `left`) | + Picture to drag (naast + Wrong word); Properties › (plaatje) › Label, Position |
| `qti-gap/@required` | Properties › Gaps and words › Gap n must be filled. **P** |
| `qti-gap/@identifier`, `match-group`, `template-identifier`, `show-hide` | Gap selecteren (Tab) › Properties › Gap |
| `match-max`, `match-min`, `match-group` op woorden | Properties › (woord) › Can be used … Hetzelfde woord in twee gaps hoogt "Can be used" op. **P** |
| `max-associations`, `min-associations` | Afgeleid: at most = aantal gaps; getoond onder Gaps to fill. Cardinality volgt het aantal gaps (BIND-03). **P** |
| `shuffle` | Properties › Shuffle the words. **P** |
| `qti-choices-*`, `qti-input-width-*`, `data-choices-container-width` | Properties › Words are shown, Gap width; Layout and style |
| Juist antwoord | Ontstaat bij het maken van de gap. Answer key: per gap een keuzelijst met de woorden (toetsenbordweg voor slepen). **P** |

## Inline choice — `qti-inline-choice-interaction`

| Attribuut / element | Waar |
|---|---|
| `qti-inline-choice` | Kader onder de alinea › Build › Options in the dropdown. **P** |
| `qti-label` | Properties › Dropdown › Label |
| `shuffle`, `fixed` | Properties › Shuffle the options; rijmenu › Stays in place. **P** |
| `required`, `min-choices` | Properties › Must be answered (schrijft beide gelijk; de spec legt de verhouding niet vast). **P** |
| `data-prompt` | Properties › Before choosing. **P** |
| `data-min-selections-message` | Properties › Messages › Not answered (actief bij Must be answered) |
| `qti-input-width-*` | Properties › Width |
| Juist antwoord | Answer key: de dropdown zelf; kies de juiste. Het vakje in de zin toont de juiste optie. **P** |

## Hottext — `qti-hottext-interaction` (schets)

| Attribuut / element | Waar |
|---|---|
| Blokinhoud met `qti-hottext` | Build: tekst typen, woorden selecteren › *Make selectable* (zelfde gebaar als Make a gap) |
| `max-choices`, `min-choices`, berichten | Properties › Students may select: at most / at least; Messages |
| `qti-input-control-hidden`, `qti-unselected-hidden` | Properties › Arrangement |
| Juist antwoord | Answer key: de juiste woorden aanklikken zoals een leerling |

## Associate — `qti-associate-interaction` (schets)

| Attribuut / element | Waar |
|---|---|
| `qti-simple-associable-choice` | Eén lijst antwoorden |
| `max-associations`, `min-associations`, `shuffle`, `match-max` (verplicht; nieuw antwoord krijgt 1), `match-min`, `match-group` | Als bij Match |
| Juist antwoord | Answer key: paarraster met dezelfde lijst aan beide kanten, alleen de bovenste helft (A–B = B–A) |

## Text entry — `qti-text-entry-interaction`

| Attribuut | Waar |
|---|---|
| base-type string / integer / float | Build (in het kader) en Properties › Answer › Students type: Text / A whole number / A decimal number. Wisselen naar een getal verwijdert geaccepteerde antwoorden die geen getal zijn, met melding. **P** |
| Juist antwoord, meerdere geaccepteerde antwoorden | Answer key: typ een goed antwoord, `Enter`, typ het volgende. Het eerste is `qti-correct-response`; alle antwoorden komen als gelijkwaardige regels in de mapping. Dubbele worden geweigerd. **P** |
| Hoofdlettergevoeligheid (`case-sensitive` op de map entry) | Answer key › Capital letters matter · Properties › Answer. **P** |
| Verschillende punten per antwoord | Properties › Points per answer… (Scoring) — stap 4 |
| `expected-length` | Properties › The box › Width (1–72), met uitleg dat het een hint is. **P** |
| `placeholder-text` | Properties › The box › Grey hint text. **P** |
| `pattern-mask` | Properties › Limits › Allowed pattern; waarschuwt bij `^` of `$` (XML Schema-dialect). **P** |
| `data-patternmask-message` | Properties › Limits › If it does not fit (actief als er een patroon is). **P** (veld) |
| `format` | Properties › More options › Format |
| `base` | Properties › More options › Number base (actief bij whole number) |
| `string-identifier` | Properties › More options › Also keep exactly what was typed; de editor maakt de tweede variabele met een eigen naam (STRID-01 kan niet ontstaan) |
| `qti-input-width-*` | Properties › More options › Width class |

## Extended text — `qti-extended-text-interaction`

| Attribuut | Waar |
|---|---|
| `expected-lines` | Properties › Answer box › Lines; het vel toont het vak met zoveel regels. **P** |
| `expected-length` | Properties › Answer box › Expected length |
| `format` | Properties › Answer box › Students write: Plain text / Text with spaces and line breaks kept / Formatted text. **P** |
| `qti-counter-up/down` | Properties › Answer box › Counter. **P** |
| `placeholder-text` | Properties › Answer box › Grey hint text |
| cardinality multiple/ordered, `max-strings`, `min-strings` | Properties › Several answers › Students give several separate answers → At most (verplicht, vooringevuld), At least (≤ At most), Their order matters (STR-01). **P** |
| `pattern-mask`, `data-patternmask-message` | Properties › Limits |
| base-type, `base`, `string-identifier` | Properties › More options |
| `qti-height-lines-3/6/15` | Properties › More options › Height class |
| Juist antwoord | Geen. Answer key zegt "An essay has no answer key. A person marks it" en biedt *Add instructions for the scorer* (rubric block) en *Set the maximum points…* (stap 4). **P** (tekst en knoppen) |

## Sneltoetsen van dit patroon

| Actie | Windows/Linux | macOS |
|---|---|---|
| Volgende / vorige stand | F2 / Shift+F2 | F2 / ⇧F2 |
| Volgend antwoord | Enter | Enter |
| Antwoord of blok verplaatsen | Alt+Shift+↑/↓ | ⌥⇧↑/↓ |
| Menu van antwoord of vraag | Shift+F10 | ⇧F10 |
| Gap maken van de selectie | Ctrl+G | ⌘G |
| Vraag selecteren / kader sluiten | Esc | Esc |

Geen Ctrl+Alt+letter. `Ctrl+F2` blijft de preview van de hele pagina (schil); `F2` is de proef van
één vraag.
