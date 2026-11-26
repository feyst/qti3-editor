# Kaart — interactie-editors 3a, variant B ("Antwoord het zelf")

Per interactie en per attribuut of kind-element uit [spec-brief.md](../spec-brief.md) staat
hier de plek in de UI. Schil: `../01-applicatieschil/definitief/schil.md`. Vlak: ADR 0019.

## Vaste plekken

| Plek | Wat |
|---|---|
| **Vel · Question** | Het object op het vel, met de standaardweergave *Question*. Je typt prompt, antwoorden, stappen en items direct. `Enter` maakt een nieuw antwoord; `Enter` op een leeg laatste antwoord verlaat de lijst. |
| **Vel · Answer key** | Tweede weergave op dezelfde plek (`Alt+K`, macOS ⌃⌘K). De interactie gedraagt zich als voor een leerling en wat je antwoordt, is het juiste antwoord. Native vinkjes, keuzerondjes en keuzelijsten; een tabel met vinkjes voor paren; een lijst met *Move up/down* voor volgorde. |
| **Vel · Try it** | Derde weergave (`Ctrl+Shift+Enter`, macOS ⇧⌘↩): de leerlingweergave van alleen dit object, met *Check* en de score volgens het huidige scoringsregel. |
| **Woord selecteren → contextgroep** | Op geselecteerde tekst in een gewone alinea biedt de contextgroep *Gap*, *Dropdown*, *Text box* en *Selectable*. Het woord wordt het juiste antwoord. Voor het toetsenbord: Shift+pijltjes, dan F6 naar Commands, of `Shift+F10` › *Make into…*. |
| **Contextgroep (object)** | *Answer key*, *Try it*, *Change to…* |
| **Props** | Eigenschappenpaneel, met per interactie dezelfde volgorde: wat leerlingen doen · Answer key (+ link naar Scoring) · Layout · *het geselecteerde antwoord* · Answer variable (for experts) · Style and accessibility |
| **Answer variable** | Props › *Answer variable (for experts)*: naam (`response-identifier`), "Stored as" (cardinality en base-type, afgeleid), *Open in Structure* voor de hele declaratie |
| **Scoring (stap 4)** | In elke Answer key-sectie de link *Points per answer, partial credit…*. Mapping, area mapping en response processing horen daar. |

## Gemeenschappelijk (alle interacties van 3a)

| Spec | Waar | Hoe de UI het voorkomt of toont |
|---|---|---|
| `response-identifier` (BIND-01) | Wordt bij invoegen aangemaakt (`RESPONSE`, `RESPONSE_2`, …); te hernoemen in Props › Answer variable. Verwijzingen gaan mee. | Een docent ziet het woord niet |
| base-type + cardinality (BIND-02, -03) | Afgeleid. *Stored as* toont het: "single · identifier", "multiple · directedPair". | Verandert mee met "Students choose" en het aantal paren of gaps; nooit los instelbaar in het gewone pad |
| `qti-prompt` | Bovenste bewerkbare regel van het object ("Type the question students answer") | In een prompt zijn de invoegopdrachten voor vragen, feedback en templates uitgeschakeld, met reden (NEST-01) |
| Keuze-`identifier` (ID-01) | Props › *Answer X* › *Answer name* (met Show QTI names ook rechts in de rij) | Uniek en geen variabelenaam; geweigerd met reden. Hernoemen werkt door in de sleutel. |
| `fixed` | Speldknop op de rij (alleen zichtbaar als *Shuffle* aan staat) en Props › *Keep in place when shuffled* | Uitgeschakeld zonder shuffle |
| `template-identifier`, `show-hide` | Props › *Answer X* › *Shown: Always / Only when…* (stap 6) | Gelezen waarden blijven bewaard (SHOW-01) |
| Groep J (`id`, `class`, `lang`, `dir`, `label`, `role`, `aria-*`, `data-*`, …) | Props › *Style and accessibility* (en *More*). Per antwoord in *Answer X*. | ADR 0008. `lang` alleen, nooit samen met `xml:lang` (ADR 0016). `aria-keyshorts` niet aangeboden (ADR 0011). |
| `data-min/max-selections-message` | Props › *Messages for students*. Verschijnt zodra er een minimum of een maximum > 1 is. | Voorbeeldtekst volgt de grenzen |
| Shared vocabulary (`vocab` §1.2) | Props › Layout, in gewone taal (Labels, Columns, Word bank position, Box width, Show as a table) en *Style classes › Add…* met alle tokens per interactie | Twijfeltokens alleen onder *All classes*, gemarkeerd |
| Verwijderen | `Delete` op het geselecteerde object (Esc selecteert het) | Melding wat er met de declaratie en scoring gebeurt (ADR 0019) |
| Van soort wisselen | Contextgroep *Change to…* | Dialoog met Kept / Changed / Not possible; Undo zet alles terug |

## Familie 1

### Choice — `qti-choice-interaction`

| Spec | Waar |
|---|---|
| `qti-simple-choice+` | Vel · Question: rijen. `Enter` nieuw, `Backspace` op een lege rij verwijdert, `Alt+↑/↓` verplaatst. |
| `max-choices`, `min-choices` (MINMAX-01, BIND-03) | Props › Answers › *Students choose: One answer / Several answers* → *at least · at most (0 = no limit)*. De velden klemmen elkaar (min ≤ max). *at most 1* schakelt terug naar "One answer" (single). |
| `shuffle` | Props › Answers › *Shuffle answers* |
| `fixed` | Speld op de rij |
| `orientation` + `qti-orientation-*` | Props › Layout › *Answers: Below each other / Next to each other* (beide gelijk geschreven, ADR 0011) |
| `qti-labels-*`, `qti-labels-suffix-*` | Layout › *Labels* (A B C, a b c, 1 2 3, None) en suffix in *More* |
| `qti-choices-stacking-1…5` | Layout › *Columns* |
| `qti-input-control-hidden`, `qti-writing-orientation-*` | *Style classes › Add…* |
| Juist antwoord (identifier, 1 of meer) | Answer key: keuzerondjes (one) of vinkjes (several). Een vinkje boven *at most* wordt geweigerd: "Students may pick at most 2. Raise “at most” first." |

### Order — `qti-order-interaction`

| Spec | Waar |
|---|---|
| Keuzes | Vel · Question: "Step 1 — type them in the right order" |
| Juist antwoord (ordered) | **Standaard de getypte volgorde** (`keyFollows`). In Answer key: een lijst met *Move up/down* en `Alt+↑/↓`. Elke afwijking maakt een eigen volgorde; *Use the typed order* zet hem terug. |
| `min-choices`, `max-choices` (ORDER-01) | Props › *Students must: Order all n steps* (geen min/max geschreven) / *Pick some and order them* → *at least · at most*, begrensd op 1 ≤ min ≤ max ≤ n |
| `shuffle` | Standaard **aan** bij invoegen, met de uitleg "an order question that is not shuffled shows the answer" |
| `orientation`, `qti-choices-top|bottom|left|right`, `data-choices-container-width` | Layout |
| Default-waarde van de declaratie (beginvolgorde) | Props › Answer variable › *Start order…* (expert). Er wordt gewaarschuwd dat die de shuffle opheft. |

### Associate — `qti-associate-interaction` (schets)

| Spec | Waar |
|---|---|
| `qti-simple-associable-choice+` | Eén lijst op het vel |
| Juist antwoord (pair, ongericht) | Answer key: een halve tabel (A–B = B–A) met vinkjes |
| `max-associations` / `min-associations` | Props › *Students make up to n pairs* / *at least*. Bij het invoegen wordt de bovengrens het aantal sleutelparen, zodat de default 1 niet stil blijft staan (BIND-03). |
| `match-max` (verplicht), `match-min` | Per item: *Can be used n times* (0 = no limit), altijd geschreven |
| `match-group` | Per item › More › *Only with…* (een lijst om items te kiezen) |

### Match — `qti-match-interaction`

| Spec | Waar |
|---|---|
| Twee `qti-simple-match-set` | Vel · Question: twee kolommen *Left (match from)* en *Right (match to)*. Bron en doel liggen vast; *Swap sides* in More draait alle paren om, met melding. |
| Juist antwoord (directedPair) | Answer key: een tabel met vinkjes, rij = links, kolom = rechts, met `th scope` en de naam "Leaf matches Makes food" |
| `max-associations`, `min-associations` | Props › Pairs. Bij het invoegen wordt de bovengrens het aantal linkse items. |
| `match-max`, `match-min`, `match-group` | Per item (Props bij cursor in het item) |
| `qti-match-tabular`, `qti-header-hidden`, `data-first-column-header`, `qti-choices-*` | Props › Layout |
| `shuffle` | Props › Pairs › *Shuffle both lists* |

### Gap match — `qti-gap-match-interaction`

| Spec | Waar |
|---|---|
| Ontstaan | Selecteer een woord in een gewone alinea → *Gap*. De alinea wordt een gap-match-interactie; het woord gaat naar de woordenbank en is het juiste woord voor die gap. Volgende woorden → *Gap* voegt gaps toe. Een alinea met een dropdown of tekstvak erin kan niet (NEST-01); de knop is uitgeschakeld met reden. |
| `qti-gap-text` (+ `match-max` verplicht, `match-min`, `match-group`) | Woordenbank op het vel en in Props › *Words and gaps*: per woord *used n ×* (0 = no limit), *Add a wrong word* |
| `qti-gap-img` (`object-label`, `top`, `left`) | Props › Words › *Add a picture…* (alt verplicht) |
| `qti-gap` (`required`, `match-group`) | Op het vel als lijn met het juiste woord; Props › *Every gap must be filled* en per gap in More |
| Juist antwoord (directedPair woord → gap) | Ontstaat bij *Gap*. Answer key: een keuzelijst per gap. |
| `max-associations` / `min-associations` | Automatisch = aantal gaps (multiple vanaf 2); te zien en te wijzigen in Props |
| `shuffle` (alleen woorden), `qti-choices-*`, `qti-input-width-*`, `data-choices-container-width` | Props |
| Tekst rond de gaps | Gewoon bewerkbaar; alle opmaak uit het vlak (stap 2) werkt erin |

### Inline choice — `qti-inline-choice-interaction`

| Spec | Waar |
|---|---|
| Ontstaan | Woord selecteren → *Dropdown*. Het woord is de eerste en juiste optie; de focus gaat naar *Add an option* (`Enter` voegt toe). |
| `qti-inline-choice+` (`fixed`) | Props › Options (lijst met keuzerondjes voor het juiste antwoord, × verwijdert) |
| Juist antwoord (single) | Keuzerondje in Props; op het vel een chip "3 options ✓ chloroplasts" |
| `data-prompt` | *Text before choosing* |
| `required`, `min-choices`, `data-min-selections-message` | *Students must choose* (één vinkje; schrijft `required` en `min-choices="1"` gelijk) en *Messages* |
| `qti-label` | *Visible label* |
| `shuffle`, `qti-input-width-*`, `qti-writing-orientation-vertical-rl` | Props |

### Hottext — `qti-hottext-interaction` (schets)

| Spec | Waar |
|---|---|
| Ontstaan | Woord selecteren → *Selectable*. De alinea wordt een hottext-interactie; het woord is selecteerbaar en standaard juist. |
| `qti-hottext` | Gestippeld onderstreept op het vel; Answer key met vinkjes |
| `max-choices`, `min-choices`, messages | Props › Answers, zoals bij choice |
| `qti-input-control-hidden`, `qti-unselected-hidden` | Style classes |
| Beginselectie (default-waarde) | Answer variable › *Start selection…* |

## Familie 2

### Text entry — `qti-text-entry-interaction`

| Spec | Waar |
|---|---|
| Ontstaan | Woord selecteren → *Text box*. Het woord is het geaccepteerde antwoord; de focus gaat naar *Also accept*. |
| Juist antwoord + meerdere geaccepteerde antwoorden | Props › *Accepted answers*. Eén antwoord → `qti-correct-response`. Meer dan één → **mapping** (elk 1 punt), met de melding "scored with points per answer … change in Scoring (step 4)". Dit is de grens met stap 4. |
| Hoofdlettergevoeligheid | *Ignore capitals* → `case-sensitive` op de map-entries |
| base-type string / integer / float | *The answer is: Text / Whole number / Number with decimals* |
| `base` | More › *Number base* |
| `expected-length` (+ `qti-input-width-*`) | *Box width (characters)* |
| `pattern-mask`, `data-patternmask-message` | *Only allow: Anything / Digits only / Letters only / Custom pattern…* (XML Schema-regex, getest met voorbeelden in de dialoog) + bericht |
| `placeholder-text` | *Hint inside the box* |
| `format` | More › *Format hint* |
| `string-identifier` (IDREF, STRID-01) | More › *Also store exactly what was typed*: maakt een tweede declaratie (string) met een eigen naam |
| `qti-writing-orientation-*` | Style classes |

### Extended text — `qti-extended-text-interaction`

| Spec | Waar |
|---|---|
| `qti-prompt` | Vel · Question |
| `expected-lines` (+ `qti-height-lines-3|6|15`) | Props › *Expected length … lines*. Het vak op het vel groeit mee. |
| `expected-length` | *… or characters* |
| `format` plain/preformatted/xhtml | *Students write: Plain text / Text with line breaks kept / Formatted text* |
| `max-strings`, `min-strings` (STR-01) | *Several separate answers* → *at least · at most* (max verplicht, begrensd); cardinality multiple |
| `pattern-mask`, `data-patternmask-message`, `base`, `string-identifier`, `placeholder-text` | Props, zoals bij text entry |
| `qti-counter-up|down` | *Show a counter* |
| Scoring | Answer key: "Scored by a person" + *Add scoring guide for the scorer* (rubric block, view scorer, use scoring; stap 2 groep I) |

## Van soort wisselen

| Van → naar | Behouden | Verandert | Kan niet |
|---|---|---|---|
| Choice → Order | Prompt, antwoorden (worden stappen), shuffle, fixed, namen, klassen | Sleutel wordt de huidige volgorde; shuffle aan; cardinality ordered | "Students choose …" (min/max van choice) |
| Order → Choice | Prompt, stappen, shuffle, fixed | Sleutel wordt de eerste stap; single | De volgorde |
| Choice ↔ Hottext, Choice → Inline choice | Antwoordteksten | Sleutel blijft | Opmaak en afbeeldingen in antwoorden (inline choice: alleen inline inhoud) |
| Text entry ↔ Extended text | Geaccepteerde antwoorden, patroon, base | Plaats (inline ↔ blok) | `expected-lines` / `max-strings` (bij terug) |
| Match ↔ Associate | Items, paren | Gericht ↔ ongericht | De richting van paren |
| Gap match ↔ Inline choices | De zin, woorden | Elke gap wordt een dropdown met alle woorden | Hergebruik van woorden (`match-max`) |

Elke wissel toont eerst de dialoog en is in één stap terug te draaien.

## Validatieregels

| Regel | Hoe |
|---|---|
| NEST-01 | Invoegen in prompt, keuze of cloze-alinea met een andere vraag is uitgeschakeld, met reden |
| MINMAX-01/02/03 | Gekoppelde velden at least / at most; *Can be used* ≥ *at least* |
| BIND-01/02/03 | Declaratie wordt door de editor gemaakt en bijgehouden |
| ORDER-01 | Begrensde velden bij *Pick some and order them* |
| STR-01 | *Several separate answers* zet max-strings altijd |
| STRID-01, IDREF-01 | De tweede variabele krijgt een eigen, geldige naam |
| ID-01 | *Answer name* weigert dubbele en gereserveerde namen |
| SCOPE-01 | Gaps en hottext bestaan alleen in hun eigen interactie (ontstaan via *Gap* / *Selectable*) |
| SHOW-01 | *Only when…* kiest alleen een passende templatevariabele (stap 6) |
| Waarschuwingen (geldig maar onaf, ADR 0013) | "No answer key" op het tabje en in Problems; sleutel met meer antwoorden dan *at most* kan niet ontstaan |
