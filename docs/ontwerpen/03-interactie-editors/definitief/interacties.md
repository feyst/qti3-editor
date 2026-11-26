# Interactie-editors familie 1 en 2 — bouwspecificatie (definitief)

Voor: `frontend-dev` (bouw), `model-dev` (declaratie en mapping), `model-validatie` (regels),
`conformance-tester` (XSD-eis en e2e), `toegankelijkheid` (boom en schermlezer).
Basis: ADR 0023 (patroon), ADR 0020 (inline `required`, match-standaarden, text entry), ADR 0026
(associate-standaard, haalbare sleutel AUTH-11, `max-associations` bij gap match), ADR 0019 en
[vlak.md](../../02-item-documentvlak/definitief/vlak.md) (documentvlak, §3 blokmodel, §4 focus,
§5 schermlezermodel), ADR 0013 (onvoltooid ≠ ongeldig), ADR 0022 (AUTH-regels), ADR 0011.
Spec-kant: [../spec-brief.md](../spec-brief.md), familie 1 en 2.

Prototype: [index.html](index.html) (`window.__qe.xml()` geeft het item, `window.__qe.M()` het
model). Waar elk attribuut zit: [kaart.md](kaart.md). Opnieuw testen: [bron/](bron/) (`node
bron/test.mjs`, zie de README daar).

Alle UI-teksten zijn Engelse brontekst. In de bouw worden het i18n-sleutels onder
`editor.interaction.*`; de sleutels staan in §4. Regel-id's komen uit `spec/rules/catalog.json`.

**Wat het prototype anders doet dan de bouw.** Het prototype heeft per veld een eigen
`contenteditable` en een eigen model in JavaScript. De bouw is één ProseMirror-document (vlak.md
§1). Gedrag, namen, meldingen, focusplekken en XML zijn bindend; de DOM-opbouw van het prototype
niet. Waar dat verschil ertoe doet, staat het erbij.

---

## 1. Het patroon (elke interactie, ook 3b en 3c)

### 1.1 Anatomie

| Deel | Inhoud | Node-view-onderdeel |
|---|---|---|
| **Kader** | `role="group"`, `aria-roledescription` = soortnaam ("multiple choice question"), berekende `aria-label` = soort + samenvatting ("Multiple choice, 2 correct · students pick up to 2 · shuffled (D stays put)"); `aria-describedby` → toetsenhulp | `dom` van de node-view, `contenteditable=false` |
| **Tabje** | soortnaam in gewone taal; tijdens Try it "· trying as a student"; met *QTI names* de elementnaam en de answer name | decoration/widget buiten `contentDOM`, `aria-hidden` (de naam zit al in het kader) |
| **Vlag** | rechtsboven bij het eerste probleem van dit object ("No correct answer") | widget, `aria-hidden`; het probleem staat in Problems en in de samenvatting |
| **Prompt** | eerste regel, plaatshouder "Question or instruction (optional prompt)" | `contentDOM` (`qti_prompt`) |
| **Rijen** | goot (bediening zoals de leerling die ziet, label, positie) · tekst · sleutel | goot en sleutel: widgets `contenteditable=false`; tekst: `contentDOM` van de keuze-node |
| **Voetregel** | samenvatting in één zin, toevoegknoppen, *Try it* | widget onder `contentDOM`; de samenvatting is `aria-hidden` (zit in de kaderlabel) |
| **Aanbod** | gele regel met een vraag ("Let students pick up to 2" / "No, replace…"; "The order is right") | widget; focus gaat naar de eerste knop |
| **Properties** | 1 *How students answer* · 2 *Correct answer* · 3 *Look* · (*This answer/item/gap/selectable word*) · 4 *Answer variable and more*; tab *Accessibility* | paneel buiten de editor (schil, ADR 0012) |

**Inline objecten** (dropdown, answer box) zijn inline atomen (vlak.md §5.1). Hun rijen, sleutel
en Try it staan in een **popover buiten de editable** (`role="dialog"`, Tab blijft binnen de
popover, Esc geeft de focus terug aan de chip). Dat is spike-model C voor deze twee soorten.

**Gap match en hottext** hebben tekst op het vel. Gaps en selecteerbare woorden zijn inline
atomen in die tekst: `role="button"`, tabstop, met hun eigen toetsen (§3).

### 1.2 Node-views (vlak.md §5)

Model B (node-view met `contentDOM`) is de standaard. Model C (atoom + samenvattingsknop +
paneel buiten de editable) is de terugval per objecttype als de schermlezertest van B faalt.

| Interactie | PM-node (content) | Kind | Sleutel-UI | Terugval C |
|---|---|---|---|---|
| choice | `choice_interaction` (`qti_prompt? simple_choice+`) | block NV + contentDOM | knop per rij (widget) | ja |
| order | `order_interaction` (`qti_prompt? simple_choice+`) | idem | volgorde van de rijen; geen knop | ja |
| match | `match_interaction` (`qti_prompt? match_set match_set`); `match_set` (`associable_choice*`) | idem | parenraster: widget **onder** de twee sets, `contenteditable=false`, met native checkboxen | **ja, voorkeursterugval**: atoom met samenvatting; paneel met de twee lijsten als tekstvelden en hetzelfde raster |
| associate | `associate_interaction` (`qti_prompt? associable_choice+`) | idem | driehoeksraster, idem | ja, zoals match |
| gap match | `gap_match_interaction` (`qti_prompt? gap_text+ gm_block+`); `gm_block` = `gm_paragraph` (`(inline \| gap)*`) en de andere blokken van `blockStatic` | idem | woord van de gap (inline atoom `gap`, attr `correct` leeft in de declaratie) | ja |
| hottext | `hottext_interaction` (`qti_prompt? ht_block+`); `ht_paragraph` (`(inline \| hottext)*`) | idem | het woord zelf (inline atoom `hottext`) | ja |
| inline choice | `inline_choice_interaction` | inline atom NV | popover | is al C |
| text entry | `text_entry_interaction` | inline atom NV | popover | is al C |
| extended text | `extended_text_interaction` (`qti_prompt?`) | block NV + contentDOM | geen sleutel | ja |

- `gap` en `hottext` bestaan alleen als kind van `gm_paragraph`/`ht_paragraph`. Daardoor kan het
  schema SCOPE-01 niet schenden. Een geplakte `qti-gap` buiten een gap match wordt tekst (R5,
  met melding).
- `hottext` is een inline atoom met attr `content` (de inline-inhoud als fragment, lossless). De
  tekst van een selecteerbaar woord wijzig je via het woordmenu ("Make plain text again", tekst
  aanpassen, opnieuw *Make selectable*). Zo zit er geen bewerkbare tekst in een knop.
- `simple_choice` en `associable_choice` hebben `inline*` (één regel, vlak.md §1.2). Rijke inhoud
  (formule, afbeelding) mag; interacties niet (NEST-01).
- Het kader, het tabje, de goot, de sleutel, het raster en de voetregel zijn widgets of
  decorations buiten de `contentDOM`.

**Bouwregels.** R1–R8 uit vlak.md §5.2 gelden onverkort: `update()` op elke node-view met
interactieve kinderen; `aria-*` in de node-view zelf; `view.dom.focus()` van object naar tekst;
`stopEvent` voor knoppen en checkboxen, waarbij Esc door het control zelf wordt afgehandeld; één
`role=status` met ~30 ms; na een muisklik op een knop `view.focus()` als de focus niet in de editor
stond. Daarbovenop:

- **E1. Constante namen, toestand apart.** "Mark correct, answer A" blijft de naam;
  `aria-pressed` draagt de toestand. Zichtbare tekst staat in de naam (WCAG 2.5.3): de knop
  toont "Mark correct" (met ✓ als hij aan staat), het selecteerbare woord toont het woord. "Stays
  put" staat naast de pin als `aria-hidden` tekst; de pin heet "Keep in place when shuffling,
  answer D".
- **E2. Meldingen noemen de itemtekst.** Nooit "Correct pair:  with ." Lege items heten zoals
  hun plaatshouder ("left item 2", "answer C"). Zie §4.
- **E3. Raster = native tabel + native checkboxen.** `<table>` met `<caption>`, `th scope=col`,
  `th scope=row`; in elke cel één `<input type=checkbox>` met naam "Bean A matches Sunlight"
  (match) of "Sun and Light are a pair" (associate). Eén tabstop (roving `tabindex`), pijltjes
  verplaatsen, Spatie (native) en Enter wisselen. Geen `role=grid`, geen `aria-checked` op cellen
  (axe-critical uit de jury).
- **E4. Gelijke sleutel op drie plekken.** Op het vel, in Properties › *Correct answer* en in Try
  it › *Fill in the correct answer*. Alle drie lezen en schrijven dezelfde declaratie.
- **E5. Eén transactie.** Elk gebaar dat de interactie én de declaratie raakt (Mark correct, gap
  maken, soort wisselen, object verwijderen, laatste gap weg) is één transactie: Ctrl+Z zet beide
  in één stap terug. De declaraties zijn doc-attributen (ADR 0002 punt 5) en wijzigen via
  `tr.setDocAttribute` in dezelfde transactie.

### 1.3 Editorstaat die niet in QTI staat

| Attr (PM, niet geserialiseerd) | Op | Betekenis | Bij openen |
|---|---|---|---|
| `maxSource: 'auto' \| 'author'` | match, associate, gap match | `max-associations` volgt de inhoud (auto) of is door de auteur gezet | `auto` als de waarde gelijk is aan de afgeleide standaard (§2) en, bij associate, elke keuze `match-max="1"` heeft; anders `author` |
| `maxSource: 'auto' \| 'author'` | choice, hottext | bij `author` wordt een extra juist antwoord boven het maximum **geweigerd**; bij `auto` **gevraagd** | altijd `auto` |
| `checkOrder: boolean` | order | gezet bij choice → order; wist bij *The order is right* of bij een verplaatsing | `false` |

De plaatshoudende zin van gap match en hottext is géén attr: de waarschuwing wordt afgeleid uit de
tekst (gelijk aan de plaatshouder in een van de UI-talen). Zo overleeft hij opslaan en openen
(ADR 0013: problemen worden bij openen opnieuw berekend).

### 1.4 De declaratie: afgeleid, nooit getypt (BIND-01..04, MINMAX, ADR 0020)

Bij het invoegen maakt dezelfde transactie de `qti-response-declaration` met een unieke
identifier (`RESPONSE`, `RESPONSE_2`, …; BIND-01, BIND-04). Base-type en cardinality worden bij
**elke** wijziging opnieuw afgeleid; de auteur ziet ze alleen als *Answer storage* in gewone taal.

| Interactie | base-type | cardinality (afleiding) | *Answer storage* (gewone taal) |
|---|---|---|---|
| choice | `identifier` | `single` als `max-choices` = 1, anders `multiple` (ook 0) (BIND-03) | "one answer choice" / "several answer choices" |
| order | `identifier` | `ordered` | "an ordered list of answers" |
| match | `directedPair` | `multiple` zodra `max-associations` ≠ 1 (standaard) | "a set of pairs, row → column" |
| associate | `pair` | **altijd `multiple`**, ook bij ⌊n/2⌋ ≤ 1 (ADR 0026 §1) | "a set of pairs (no direction)" |
| gap match | `directedPair` | `single` bij één gap en max 1, anders `multiple` | "one pair, word → gap" / "a set of pairs, word → gap" |
| inline choice | `identifier` | `single` (altijd) | "one answer choice" |
| hottext | `identifier` | als choice | idem |
| text entry | `string` / `integer` / `float` (*Answer is*) | `single` | "one text" / "one whole number" / "one number" |
| extended text | `string` / `integer` / `float` | `single`; `multiple` als *Separate answers* > 1 (dan `max-strings`, STR-01) | "one text" / "several texts" |

**Standaarden en volgen (ADR 0020 §2, ADR 0023 punt 2).**

| Interactie | Bij invoegen | Volgt zolang `maxSource = auto` |
|---|---|---|
| match | linker items `match-max="1"`, rechter items `match-max="0"`, `max-associations` = aantal linker items, `min-associations` 0 | aantal linker items (toevoegen, verwijderen, Backspace op een lege rij) |
| associate | items `match-max="1"` (altijd geschreven, verplicht), `match-min` 0, `max-associations` = ⌊aantal items / 2⌋ (minstens 1), `min-associations` 0 (ADR 0026 §1). Bij een oneven aantal is het overgebleven item een afleider, geen fout. | aantal items, **zolang elk item `match-max="1"` heeft**. Zet de auteur ergens `match-max` hoger of op 0 (*Each item: can be in several pairs*, *Can be used*), dan stopt het volgen en blijft de waarde staan. |
| gap match | woorden `match-max="1"`, `max-associations` = aantal gaps, **altijd expliciet geschreven** (ADR 0026 §3; de spec-default 1 en "aantal gaps" spreken elkaar tegen) | aantal gaps |
| choice / hottext | `max-choices="1"`, `min-choices` 0 | — (zie *Mark correct* hieronder) |

- **Match-max gaat mee met de sleutel** (MINMAX-03): krijgt een item meer juiste partners dan zijn
  `match-max`, dan wordt `match-max` dat aantal, met de melding "{item} can now be used {n} times."
  Bij match en associate stopt dan het volgen van `max-associations` (ADR 0026 §1); valt het aantal
  sleutelparen boven het maximum, dan gaat het maximum mee ("Students may now make up to {n}
  pairs."), zodat de sleutel haalbaar blijft (AUTH-11).
  Bij gap match met *A word can be used in more than one gap*: alle woorden `match-max="0"`.
- **Gekoppeld bereik** (MINMAX-01/02, ORDER-01): wie in Properties *at least* boven *at most*
  zet, verhoogt *at most* (melding "Maximum raised to 3 so it is not below the minimum."). Order
  begrenst op 1 ≤ min ≤ max ≤ aantal.
- **Mark correct boven het maximum** (choice, hottext): bij `maxSource = auto` vraagt het object
  "Let students pick up to {n}" / "No, replace the correct answer" (bij max 1) of "No, keep {n}
  correct". Bij `author` wordt geweigerd: "Not marked: students pick at most {max}, which you set.
  Unmark another answer first, or raise "at most" in Properties." Nooit stil vervangen.
- **Sleutel buiten de grenzen** (AUTH-11, error, ADR 0026 §2): alleen nog mogelijk als de auteur
  zelf een grens in Properties verlaagt (*at most* onder het aantal juiste antwoorden of paren,
  *at least* erboven, *Can be used* onder het aantal paren van een item). Het object krijgt een
  rode vlag, Problems toont "AUTH-11", en export blokkeert (ADR 0013). Herstel: de grens terug,
  of de sleutel aanpassen.
- **Order "Only some"**: de sleutel is de eerste *b* antwoorden op het vel, in die volgorde (de rest
  zijn afleiders); zo past hij altijd binnen `max-choices` (AUTH-11). De samenvatting zegt
  "correct: the first {b}, in this order".
- Een expert opent de declaratie via *Open the answer variable in Structure*.

### 1.5 Try it (dit object)

Het object klapt om naar de leerlingweergave, op dezelfde plek. Knoppen: *Check answer*, *Fill in
the correct answer*, *Back to editing* (Esc). De uitslag "Score 1 of 1 · correct" staat in een
`role=status` en wordt ook gemeld. De score is: overeenkomst met `qti-correct-response`
(match_correct), en bij text entry de mapping. In de bouw rendert de echte renderer (Citolab)
dit, met de RP-engine uit `packages/qti-model`; het prototype simuleert het.

- Order: de leerling verplaatst met ↑/↓-knoppen (geen slepen als enige weg, WCAG 2.5.7).
- Gap match: de prototype-weergave gebruikt keuzelijsten per gap; de player sleept, met een
  toetsenbordalternatief.
- Dropdown en answer box: Try it zit in de popover.
- Long answer: "Scored by a person: no automatic score."

### 1.6 Wisselen van soort (ADR 0023 punt 4)

*Change question type…* opent altijd een dialoog met een tabel **What / After the change / Why**.
Doelen die niet kunnen, staan in de keuzelijst met "(not possible)"; bij die keuze toont de tabel
één regel met de reden en is *Change* uitgeschakeld. Na de wissel: één transactie, focus naar de
sleutel van de nieuwe soort, melding met de itemtekst, en Ctrl+Z zet alles terug (ook de
declaratie). De volledige tabel staat in §3.

---

## 2. Per interactie

Elke paragraaf: op het vel · Properties · sleutel · Try it · declaratie · XML per instelling.
"Standaard" betekent: niet geschreven, de spec-default geldt.

### 2.1 Choice — "Multiple choice" (info§5.30)

**Op het vel.** Prompt, daarna rijen: goot (rondje of vakje, label A/B/C) · antwoordtekst ·
*Mark correct* en (bij shuffle) de pin. Enter naar het volgende/nieuwe antwoord; Backspace in een
leeg antwoord verwijdert het; Alt+Shift+↑/↓ verplaatst; Shift+F10 antwoordmenu (Mark correct,
Move up/down, Keep in place when shuffling, Answer properties, Delete). Voetregel: *Add answer*,
*Try it*.

**Sleutel.** *Mark correct* op de rij, of **Ctrl+Enter / ⌘↩** in de antwoordtekst. Het vinkje in
Properties › *Correct answer* doet hetzelfde ("Same as Mark correct on the page").

**Properties.** *Students pick*: One answer / Up to… / Any number, met bereik at least/at most;
*Shuffle answers for each student*; *Look*: Layout, Number the answers, After the label, Columns,
Hide radio buttons and checkboxes, Other classes; *This answer*: Identifier, Keep in place when
shuffling, Show only when; *Answer variable and more*: Answer name, Answer storage, Message: too
few / too many, ID, Data attributes.

| Instelling | XML |
|---|---|
| answers | `qti-simple-choice identifier="…"` met de inhoud |
| One answer / Up to n / Any number | `max-choices="1"` / `"n"` / `"0"`; declaratie `single` / `multiple` / `multiple` |
| at least n | `min-choices="n"` (0 = niet geschreven) |
| Shuffle | `shuffle="true\|false"` (altijd geschreven) |
| pin | `fixed="true"` op de keuze |
| Layout | `orientation="vertical\|horizontal"` + bij horizontal klasse `qti-orientation-horizontal` (ADR 0011) |
| Number the answers / After the label | klassen `qti-labels-{decimal\|lower-alpha\|upper-alpha\|cjk-ideographic\|none}`, `qti-labels-suffix-{period\|parenthesis\|none}`; upper-alpha zonder suffix = niet geschreven |
| Columns | `qti-choices-stacking-{1..5}` |
| Hide radio buttons… | `qti-input-control-hidden` |
| Messages | `data-min-selections-message`, `data-max-selections-message` |
| sleutel | `qti-correct-response` met één `qti-value` per juiste identifier |
| Show only when | `template-identifier` + `show-hide` op de keuze (stap 6) |

### 2.2 Order — "Put in order" (info§5.97)

**Op het vel.** Als choice, maar de goot toont de positie (1, 2, 3) en er is geen *Mark correct*.
**De volgorde op het vel is de sleutel.** Alt+Shift+↑/↓ meldt "“Seed” moved to position 1 of 3.
This is also its place in the correct order."

**Properties.** *Students order*: All answers / Only some… (from–to); *Shuffle (recommended:
otherwise students see the answer)*, standaard aan; *Starting order…* (expert).

| Instelling | XML |
|---|---|
| All answers | geen `min-choices`/`max-choices` |
| Only some, from a to b | `min-choices="a" max-choices="b"`, 1 ≤ a ≤ b ≤ aantal (ORDER-01); sleutel = de eerste b antwoorden |
| Shuffle | `shuffle="true"` (standaard bij invoegen) |
| Layout | `orientation` |
| Width of the answer area | `data-choices-container-width` |
| `qti-labels-*`, `qti-choices-top\|bottom\|left\|right` | klassen |
| sleutel | `qti-correct-response`, `cardinality="ordered"`, waarden in de volgorde op het vel |
| Starting order | `qti-default-value` (overschrijft de beginvolgorde, info§2.4.1.2) |

### 2.3 Match — "Match two lists" (info§5.89)

**Op het vel.** Twee kolommen: *Left items (students start here)* (genummerd 1, 2) en *Right
items* (A, B, C), elk met Enter/Backspace/Alt+Shift+pijl. Daaronder **Correct pairs**: de tabel
uit E3. Voetregel: *+ Left item*, *+ Right item*, *Try it*. Samenvatting: "2 correct pairs ·
students make up to 2 pairs (one per row)".

**Properties.** *Pairs students may make* (at least/at most; help "Students make up to 2 pairs (one
per row). Follows the left items until you change it."; na zelf zetten: *Follow the left items
again*); *Each left item*: matches one right item / can match several; *Each right item*: can be
used by several left items / once; Shuffle. *This item*: Identifier, Can be used … times, Must be
used … times, Only with (match-group), Show only when. *Look*: table with checkboxes, Words/items
appear. *Answer variable and more*: Top-left table text.

| Instelling | XML |
|---|---|
| left items / right items | eerste / tweede `qti-simple-match-set` met `qti-simple-associable-choice` (volgorde betekenisvol, vocab§1.2.8.2) |
| Each left item | `match-max` op set 1: `1` (standaard) / `0` |
| Each right item | `match-max` op set 2: `0` (standaard) / `1` |
| Can be used / Must be used / Only with | `match-max` / `match-min` / `match-group` per item |
| Pairs students may make | `max-associations` (standaard = aantal linker items), `min-associations` (0 = niet geschreven) |
| Shuffle | `shuffle` |
| Show as a table with checkboxes | klasse `qti-match-tabular` |
| Top-left table text | `data-first-column-header` |
| sleutel | `qti-correct-response`, `base-type="directedPair"`, `cardinality="multiple"`, waarden `"{links} {rechts}"` |

### 2.4 Associate — "Connect pairs" (info§5.8)

**Op het vel.** Eén lijst *Items* (1, 2, 3, 4) met dezelfde rijtoetsen; daaronder een
driehoekstabel: rijen item 1…n−1, kolommen item 2…n, alleen cellen boven de diagonaal hebben een
checkbox (elk paar één keer). Pijltjes slaan lege cellen over; aan de rand "Last row." /
"First column." Voetregel: *+ Item*, *Try it*.

**Properties.** *Pairs students may make* (volgt de lijst, zie 1.4); *Each item: is in one pair at
most / can be in several pairs*; Shuffle; *This item* zoals bij match.

| Instelling | XML |
|---|---|
| items | `qti-simple-associable-choice` met `match-max` (verplicht, altijd geschreven, standaard 1), `match-min`, `match-group`, `fixed` |
| Pairs students may make | `max-associations` (standaard ⌊n/2⌋, volgt zolang alle `match-max` 1 zijn), `min-associations` |
| sleutel | `base-type="pair"`, `cardinality="multiple"` (altijd, ADR 0026); elk paar één `qti-value "{a} {b}"`, a vóór b in lijstvolgorde (ongericht) |

### 2.5 Gap match — "Drag words into gaps" (info§5.57)

**Ontstaan en levenscyclus (ADR 0023 punt 3).** Een gap match is nooit leeg (XSD vraagt minstens
één `qti-gap-text`; een lege gap match is ongeldig, jury 3a).

| Gebeurtenis | Gevolg | Melding / focus |
|---|---|---|
| Woord geselecteerd in een gewone alinea → *Make gap* (Ctrl+G / ⌘G, contextgroep, of galerij) | De alinea wordt de tekst van een nieuwe gap match. Het woord wordt `qti-gap` 1, het enige woord in de woordenbank, en het juiste paar. Spaties rond de selectie blijven. | "Gap match made from this sentence. “chlorophyll” is gap 1, the only word in the word bank, and the correct word. Select another word and press Ctrl+G for the next gap." Focus op de gap. |
| Galerij in een **lege** alinea | Plaatshoudende zin "Type your sentence; the word [answer] is the gap." met één gap en woord "answer"; waarschuwing tot de tekst is gewijzigd | Focus in de tekst |
| Galerij zonder selectie, niet in een lege alinea | Item uitgeschakeld (`aria-disabled`), reden op de regel eronder: "Select a word in your text first" | Enter op het item meldt de reden |
| Alinea bevat al een dropdown of answer box | Niet mogelijk: "This sentence already has a dropdown or answer box" (NEST-01) | idem |
| Woord geselecteerd in de tekst van een gap match → Ctrl+G | Volgende gap; woord naar de bank; `max-associations` volgt | "Gap 2 made. “leaves” is in the word bank and is the correct word for this gap. 2 gaps; students fill up to 2." |
| Gap verwijderen (Delete op de gap, gapmenu *Remove gap*, of de gap wegtypen) | Het juiste woord komt terug in de zin; een woord dat dan nergens meer bij hoort verdwijnt uit de bank, tenzij het het laatste woord is | "Gap removed; “leaves” is back in the sentence. 1 gap(s) left." |
| **Laatste gap** weg | Het object wordt weer gewone tekst: prompt (als die er is) als alinea erboven, de zin met het woord terug. Eén transactie; declaratie verdwijnt mee. | "Last gap removed; “answer” is back in the sentence. Drag words into gaps is plain text again. Ctrl+Z brings it back." Focus aan het eind van de alinea. |
| **Laatste woord** uit de bank | Kan niet zolang er gaps zijn. Kruisje `aria-disabled="true"` met `title` "A gap match needs at least one word"; Backspace in een leeg laatste woord idem | "A gap match needs at least one word. Remove the gaps first, or add another word." |
| Woord weg dat bij gaps hoort | Die gaps verliezen hun juiste woord (waarschuwing) | "Word “roots” removed. 1 gap(s) need a new correct word." |

**Op het vel.** *Word bank* (chips met bewerkbare tekst; "extra" bij een afleider; kruisje), daarna
*Text with gaps*. Gap = knop "1 · chlorophyll ✓", naam "Gap 1 · chlorophyll, the correct word.
Enter to choose, Delete removes the gap." Enter/Spatie opent *Correct word for gap 1*
(keuzerondjes, *Students must fill this gap*, *Remove gap*, *Done*). Voetregel: *+ Extra word*.

| Instelling | XML |
|---|---|
| woordenbank | `qti-gap-text identifier match-max` (eerst, vóór de tekst) |
| A word can be used in more than one gap | `match-max="0"` op alle `qti-gap-text`; anders `max(1, aantal gaps met dit woord)` |
| tekst | `p` (en andere `blockStatic`) met `qti-gap identifier` |
| Students must fill this gap | `required="true"` op `qti-gap` |
| Gaps students fill | `max-associations` (standaard = aantal gaps, **altijd geschreven**, ADR 0026 §3), `min-associations` |
| Shuffle | `shuffle` (standaard aan bij invoegen: anders staan de woorden in zinsvolgorde) |
| Width of the answer area, Words appear, Box width | `data-choices-container-width`, `qti-choices-*`, `qti-input-width-*` |
| sleutel | `directedPair`, waarden `"{woord} {gap}"`; `single` bij één gap, anders `multiple` |

### 2.6 Inline choice — "Dropdown in the text" (info§5.74)

**Ontstaan.** Woord selecteren → *Make dropdown*: het woord wordt optie 1 én het juiste antwoord,
met twee lege opties erbij; de popover opent met de focus in optie 2. Zonder selectie via de
galerij op de cursor (dan nog geen juist antwoord).

**Chip.** "sunlight ✓", naam "Dropdown, 3 options, correct: sunlight. Enter to edit." Enter of
Spatie opent de popover; Shift+F10 het objectmenu; Delete verwijdert (met declaratie, Ctrl+Z).

**Popover.** *Dropdown options*: per optie een keuzerondje (= juist antwoord, naam "Option 1 is
correct") en een tekstveld; Enter in de laatste maakt een nieuwe; *Add option*; *Try it* (keuzelijst,
*Check*, *Fill in the correct answer*, uitslag in `role=status`); *Done*.

| Instelling | XML |
|---|---|
| options | `qti-inline-choice identifier` (`fixed` via *This answer*) |
| **Answer required** | aan: `required="true" min-choices="1"`; uit: beide weglaten (ADR 0020 §1, INLINE-01). Bij lezen: aan als een van beide een keuze eist; tegenspraak = waarschuwing |
| Text before choosing | `data-prompt` |
| Message: nothing chosen | `data-min-selections-message` |
| Visible label | `qti-label` (eerste kind) |
| Box width | `qti-input-width-*` |
| sleutel | `single`, `identifier`, één waarde |

### 2.7 Hottext — "Select words in a text" (info§5.66)

**Ontstaan en levenscyclus.** Zoals gap match (de tabel in 2.5 geldt met "selectable word" voor
"gap"), met deze verschillen: een nieuw selecteerbaar woord is **niet** meteen juist (een tekst
heeft meestal juiste én onjuiste woorden); *Make selectable* heeft geen sneltoets (vindbaar via
Alt+Q en de contextgroep); het laatste selecteerbare woord weghalen maakt het object weer tekst.

**Op het vel.** De tekst; elk selecteerbaar woord is een knop met stippellijn. Naam "Mark correct,
selectable word “light”", `aria-pressed`. Enter, Spatie en Ctrl+Enter (⌘↩) wisselen juist/niet
juist (met dezelfde vraag/weigering boven het maximum als choice); Delete/Backspace maakt het
weer gewone tekst; Shift+F10 woordmenu (Mark correct, Make plain text again, Properties); Esc
selecteert het object.

| Instelling | XML |
|---|---|
| tekst | `p` (en andere `blockStatic`) met `qti-hottext identifier` om het woord |
| Students pick | `max-choices` (standaard 1), `min-choices` |
| Hide radio buttons and checkboxes | `qti-input-control-hidden` |
| Show selectable words only when chosen | `qti-unselected-hidden` |
| This selectable word | `identifier`, `template-identifier`, `show-hide` |
| Starting selection | `qti-default-value` |
| sleutel | `identifier`, `single`/`multiple` als choice |

### 2.8 Text entry — "Answer box in the text" (info§5.162)

**Ontstaan.** Woord selecteren → *Make answer box*: het woord wordt het eerste geaccepteerde
antwoord en *Box length* wordt voorgesteld (lengte + 2, minstens 5).

**Chip.** "chlorophyll +1 ✓", naam "Answer box, chlorophyll +1: accepts chlorophyll, chlorofyl.
Enter to edit." (de zichtbare tekst staat in de naam).

**Popover.** *Accepted answers* (velden, eerste = "the correct answer"; Enter voegt er een toe),
*Another accepted answer*, *Ignore capitals*, *Answer is*: Text / A whole number / A number, bij
meer dan één antwoord de zin "each one gives full points… fine-tune in Scoring (step 4)", *Try
it*, *More settings in Properties*, *Done*.

**Declaratie (ADR 0020 §3).**
- `qti-correct-response` = het **eerste** geaccepteerde antwoord (single mag maar één waarde).
- `qti-mapping default-value="0"` met één `qti-map-entry map-key mapped-value="1"` per antwoord,
  zodra er **meer dan één** antwoord is **of** *Ignore capitals* aan staat (ook bij één antwoord:
  anders scoort `match_correct` hoofdlettergevoelig, jury 3a).
- `case-sensitive` staat **expliciet** op elke entry (`info§7.21.3`, default false): *Ignore
  capitals* aan → `false`, uit → `true`.
- Bij `integer`/`float` geen mapping (MAP-01); getallen met marge in stap 4.
- RP: bij één interactie in het item `map_response`; bij meer interacties eigen regels per
  interactie (het prototype schrijft `qti-map-response` opgeteld bij SCORE). Stap 4 werkt dit uit.

| Instelling | XML |
|---|---|
| Answer is | declaratie `base-type="string\|integer\|float"` |
| Box length | `expected-length` |
| Only allow | `pattern-mask` (XML Schema-regex, geen JS-regex) |
| Message: wrong input | `data-patternmask-message` |
| Placeholder / Format hint / Number base | `placeholder-text` / `format` / `base` |
| Also keep raw text in | `string-identifier` + tweede declaratie (string) (STRID-01, IDREF-01) |
| Box width | `qti-input-width-*` |

### 2.9 Extended text — "Long answer" (info§5.48)

**Op het vel.** Prompt en een vak met de hoogte van *Expected lines* (± 1,5 regel per regel), met
plaatshouder en "about 8 lines · plain text". Geen sleutel: samenvatting "Scored by a person."
Voetregel: *Add scorer instructions* (rubric, stap 2 groep I), *Scoring…* (stap 4), *Try it*.

| Instelling | XML |
|---|---|
| Expected lines | `expected-lines` |
| Expected length, Placeholder | `expected-length`, `placeholder-text` |
| Students write | `format="plain\|preformatted\|xhtml"` (plain = niet geschreven) |
| Separate answers n > 1 | declaratie `multiple`, `max-strings="n"`, `min-strings` (STR-01) |
| Word counter | `qti-counter-up` / `qti-counter-down` |
| Box height | `qti-height-lines-3\|6\|15` |
| Only allow, raw text, base | `pattern-mask`, `string-identifier`, `base` |

---

## 3. Conversietabel (Change question type)

Uitgevoerd en gevalideerd in het prototype (alle doelen XSD-geldig, §5). Overal: identifiers en
answer name blijven; base-type en cardinality worden opnieuw afgeleid (BIND-02/03); één
transactie; Ctrl+Z zet terug.

| Van → naar | Inhoud | Sleutel | Grenzen en declaratie | Focus na de wissel |
|---|---|---|---|---|
| choice → order | prompt en antwoorden blijven, in deze volgorde; nummering vervalt | **huidige volgorde wordt de sleutel**; gele regel + waarschuwing "check the order" tot *The order is right* of een verplaatsing | min/max vervallen; shuffle aan; `ordered` | eerste antwoord ("Answer A, position 1 of 3") |
| order → choice | prompt en antwoorden blijven | leeg (waarschuwing AUTH-01) | One answer; `single` | *Mark correct, answer A* |
| choice → inline choice | prompt wordt de zin vóór de dropdown (nieuwe alinea); antwoorden worden opties (alleen inline-inhoud) | blijft; **niet mogelijk** bij meer dan één juist antwoord | `single`; *Answer required* uit | de chip |
| inline choice → choice | de zin blijft, met "…" waar de dropdown stond; de choice komt erachter | blijft | *Text before choosing* en *Answer required* vervallen | *Mark correct, answer A* |
| choice → hottext | **niet mogelijk**: "Selectable words live in a text. Write the text, select a word and choose Make selectable." | — | — | dialoog sluit niet |
| hottext → choice | tekst wordt de prompt (platte tekst); selecteerbare woorden worden antwoorden | blijft | *Students pick* blijft | *Mark correct, answer A* |
| choice → match | antwoorden worden linker items; twee lege rechter items | vervalt | up to n pairs (one per row), ADR 0020 | eerste rastercel |
| match → associate | beide sets worden één lijst (links eerst) | paren blijven; **richting vervalt** (gemeld) | `pair`; `match-max` per item blijft; `max-associations` blijft | eerste rastercel |
| associate → match | per paar gaat het eerste item links, de partner rechts; items zonder paar links | paren blijven, nu met richting ("check the direction") | `directedPair`; rechter items `match-max 0` | eerste rastercel |
| match ↔ gap match | **niet mogelijk**: "Gap match puts words into a sentence; match pairs two lists…" | — | — | — |
| text entry → extended text | de zin blijft met "…"; long answer erachter | geaccepteerde antwoorden **vervallen** (Ctrl+Z) | string blijft; `expected-length`/`pattern-mask` blijven | het object |
| extended text → text entry | prompt wordt de zin vóór de answer box; expected lines, teller, format vervallen | leeg | `single`; `expected-length`/`pattern-mask` blijven | de chip |

---

## 4. Toetsen, focus en meldingen

### 4.1 Toetsen (aanvulling op vlak.md §3)

| Waar | Toets | Wat |
|---|---|---|
| antwoord/item | Enter | naar het volgende lege, anders een nieuwe rij. Lege laatste rij (≥ 3): rij weg, cursor na het object |
| antwoord/item | Backspace in een lege rij | rij weg (ook uit sleutel en paren) |
| antwoord | **Ctrl+Enter · ⌘↩** | *Mark correct* aan/uit (choice). Hangt niet van Tab af (Safari, vlak.md §5.3) |
| antwoord/item | Alt+Shift+↑/↓ | verplaatsen (bij order: ook de sleutel) |
| antwoord/item/woord/chip | Shift+F10, Menu-toets | antwoord-, woord- of objectmenu |
| prompt | Enter | naar het eerste antwoord; bij gap match en hottext naar de tekst |
| control in een object (knop, checkbox, gap, woord) | Esc | selecteert het object en zet de focus erop (R4) |
| object | Enter / Alt+Shift+pijl / Shift+F10 / Delete | bewerken / verplaatsen / menu / verwijderen (met Ctrl+Z) |
| raster | pijltjes; Spatie of Enter | verplaatsen (lege cellen overgeslagen); paar aan/uit |
| gap | Enter/Spatie; Delete/Backspace | woordkeuze; gap weg |
| selecteerbaar woord | Enter/Spatie/Ctrl+Enter; Delete/Backspace | juist aan/uit; weer gewone tekst |
| chip | Enter/Spatie; Delete; Shift+F10 | popover; verwijderen; objectmenu |
| selectie in tekst | **Ctrl+G · ⌘G** | *Make gap* |
| overal | Ctrl+Shift+F2 | Try it (dit object) aan/uit; Esc terug |
| overal | F6 / Shift+F6 | regio's: werkbalk (contextgroep eerst) → vel → Properties → statusbalk. Shift+F6 vanaf een selectie op het vel landt op de contextgroep ("Make gap / Make dropdown / Make answer box / Make selectable"); F6 terug zet de selectie terug |
| overal | Ctrl+Z | ongedaan maken, focus terug op het herstelde object |
| tekstalinea | Enter | nieuwe alinea (Word); nooit een `div` in een `p` |

*Make dropdown*, *Make answer box* en *Make selectable* hebben geen eigen sneltoets; ze zijn
bereikbaar via Shift+F6 → contextgroep en via Alt+Q.

### 4.2 Focus na elke actie (aanvulling op vlak.md §4: nooit `body`)

| Na… | Focus |
|---|---|
| invoegen van een blokinteractie | prompt |
| *Make gap* / *Make selectable* | de nieuwe gap / het nieuwe woord |
| *Make dropdown* / *Make answer box* | popover, eerste lege veld |
| popover *Done* / Esc | de chip |
| Mark correct (toets) | blijft in de antwoordtekst |
| Mark correct (klik) | de knop (ook in WebKit, dat knoppen bij een klik niet focust: R8) |
| vraag "Let students pick up to n" verschijnt | de eerste knop van de vraag; daarna terug naar de rij |
| paar aan/uit | dezelfde checkbox (na het opnieuw tekenen) |
| soort gewisseld | de sleutel (§3) |
| laatste gap/woord weg | eind van de alinea die het object werd |
| object verwijderd | het volgende blok, of de alinea van de chip |
| Ctrl+Z | het herstelde object |
| Try it aan / uit | eerste control van de leerlingweergave / het object |
| dialoog of menu dicht | het element dat hem opende |

### 4.3 Meldingen (`role=status`, één gebied, vlak.md §4)

| Sleutel | Tekst |
|---|---|
| `markCorrect.on` | "{Answer A “The bean in sunlight”} is correct. {n} correct." |
| `markCorrect.off` | "{Answer A “…”} is no longer correct. {n} correct." |
| `markCorrect.ask` | "{n} correct answers need students to pick more than one. Let students pick up to {n}, or replace the correct answer." |
| `markCorrect.refused` | "Not marked: students pick at most {max}, which you set. Unmark another answer first, or raise "at most" in Properties." |
| `max.raised` | "Students can now pick up to {n}. {Answer C “A sunflower”} is also correct. {n} correct." |
| `pair.added` / `pair.removed` | "Pair added: {Bean A} matches {Sunlight}. {n} pairs." (associate: "{Sun} and {Light} are a pair") / "Pair removed: …" |
| `pair.matchMaxRaised` | " {Sun} can now be used {n} times." |
| `pair.overMax` | " More than students can make ({max})." |
| `order.moved` | "“{Seed}” moved to position {i} of {n}. This is also its place in the correct order." |
| `order.confirmed` | "Correct order confirmed: {Root, Shoot, Leaf}." |
| `row.new` / `row.removed` | "New answer {D}." / "New left item {3}. Students make up to {3} pairs." / "Empty answer removed. {n} left." |
| `fixed.on` / `fixed.off` | "{Answer D “All of the above”} stays in place when shuffling." / "… is shuffled with the others." |
| `gap.firstMade` | "Gap match made from this sentence. “{w}” is gap 1, the only word in the word bank, and the correct word. Select another word and press Ctrl+G for the next gap." |
| `gap.made` | "Gap {k} made. “{w}” is in the word bank and is the correct word for this gap. {n} gaps; students fill up to {max}." |
| `gap.correctWord` | "Correct word for gap {k}: “{w}”." |
| `gap.removed` / `gap.lastRemoved` | "Gap removed; “{w}” is back in the sentence. {n} gap(s) left." / "Last gap removed; “{w}” is back in the sentence. Drag words into gaps is plain text again. Ctrl+Z brings it back." |
| `gap.lastWord` | "A gap match needs at least one word. Remove the gaps first, or add another word." |
| `hot.made` / `hot.plain` | "“{w}” is selectable. {n} selectable words. Enter marks it correct." / "“{w}” is plain text again. {n} selectable words left." |
| `inline.made` | "Dropdown made from “{w}”. It is the correct answer. Add the other options; Enter adds one." |
| `text.made` | "Answer box made from “{w}”. It is the correct answer. Add other accepted answers if needed." |
| `insert.notFromText` | "Select a word in your text first." / "This sentence already has a dropdown or answer box." |
| `object.selected` | "{Type} selected. {samenvatting}. Enter to edit, Shift+F10 for actions, Ctrl+Shift+F2 to try it." |
| `object.deleted` | "{Type} deleted with its answer variable {RESPONSE_2}. Ctrl+Z restores both." |
| `type.changed` | "{From} changed into {To}. {wat de sleutel nu is}. Ctrl+Z undoes." |
| `try.start` / `try.result` | "Trying {Type} as a student. Esc returns to editing." / "Score {s} of {max} · correct\|not correct" |
| `undo` | "Undone. {Type} restored." |

Itemnamen: een gevulde tekst tussen aanhalingstekens; een leeg item met zijn plaatshoudernaam
("answer C", "left item 2", "item 3").

---

## 5. Hoe getest (prototype)

Headless **Chromium** en **WebKit** (Playwright 1.65, 1300 × 1000), via een lokale HTTP-server.
Scripts in [bron/](bron/) (`run3a.mjs`, `run3a-kb.mjs`, `run3a-conv.mjs`, `aria-snapshot.mjs`);
`node bron/test.mjs` draait ze in beide engines en valideert alle XML.

1. **Alle paden** (`run3a.mjs`): de acht paden uit de brief plus associate (4 items, 2 paren) en
   hottext (3 woorden, 2 juist via de vraag "up to 2"), Try it op match en hottext (Score 1 of 1),
   Try it in de popover van dropdown en answer box (ook "CHLOROFYL" met *Ignore capitals*: 1 of 1).
   Tussendoor: max-associations volgt de rijen (3 → 3, terug naar 2 → 2), match → gap meldt "not
   possible" met uitgeschakelde OK, galerij zonder selectie schakelt gap match uit met reden,
   plaatshoudende gap match → laatste gap weg → tekst → Ctrl+Z → terug → Delete. AUTH-11: *at most*
   van de multiple choice op 1 zetten geeft de error, terug op 2 laat hem verdwijnen; de associate
   is `cardinality="multiple"`.
   Uitkomst in beide engines: alle elf vinkjes, **0× focus op body**, **axe schoon** in 10
   toestanden (na pad 1, na pad 3, Try it, wisseldialoog, galerij, gapmenu, dropdown-popover,
   associate, hottext, XML-weergave), 0 paginafouten.
2. **Alleen toetsenbord** (`run3a-kb.mjs`, geen klik, geen programmatische focus of selectie):
   dropdown en answer box via selectie + Shift+F6 + pijltjes; hottext met twee woorden; multiple
   choice met Ctrl+Enter, de vraag, *at most 3* via F6 in Properties, en de **weigering** van een
   vierde juist antwoord; Try it met *Fill in the correct answer*. Beide engines: 0× body, 0 fouten.
3. **Alle omzettingen** (`run3a-conv.mjs`): de elf regels van §3, elk via de dialoog; focus na de
   wissel klopt met §3; Ctrl+Z zet de focus op het herstelde object. Beide engines: 0× body.
4. **XSD**: het hele item na alle paden (Chromium en WebKit) en de XML na elk van de 11 omzettingen:
   **geldig** in `spec/tools/validate.mjs` (libxml2) én `validate-xerces.mjs`.
5. **Toegankelijkheidsboom** (Playwright `ariaSnapshot`, Chromium en WebKit): groep met berekende
   naam, `textbox "Answer A, correct"`, `button "Mark correct, answer A" [pressed]`, tabel met
   `columnheader`/`rowheader` en `checkbox "Left item 1 matches Right item A"`.

**Niet getest:** echte schermlezers (NVDA, JAWS, VoiceOver; staat open bij de opdrachtgever),
Firefox, de ProseMirror-bouw zelf, de echte renderer in Try it, slepen (bestaat bewust niet als
enige weg).

### 5.1 Eisen aan de tests in de bouw (CI)

- De drie padscripts hierboven als Playwright-specs in `apps/web/e2e`, in Chromium én WebKit, met
  de focus-nooit-body-controle na elke stap (vlak.md §5.5).
- Per objecttype een test op de toegankelijkheidsboom (namen en rollen uit §1.2 en E1–E3).
- XSD-validatie (libxml2 + Xerces) van de XML na elk pad en elke omzetting (conformance-tester).
- Eenheidstests op de afleiding (§1.4): voor elke interactie × instelling de verwachte base-type,
  cardinality en grenzen; `maxSource` bij openen.
- Een gap match en hottext kunnen in geen enkele volgorde van acties leeg worden (eigenschapstest
  over Make gap / Remove gap / Delete word / typen).

---

## 6. Problemen (prevent first, show the rest)

| Probleem | Regel | Ernst | Tekst (kort / Problems) |
|---|---|---|---|
| geen juist antwoord | AUTH-01 | warning | "No correct answer" / "{Type} ({RESPONSE}) has no correct answer. Students can never score this point." |
| leeg antwoord, item, woord of optie | AUTH-02 | warning | "Empty answer" |
| sleutel buiten de grenzen: aantal tegen `min-`/`max-choices` of `min-`/`max-associations`, een item vaker dan zijn `match-max`, een gap met twee woorden | **AUTH-11** (ADR 0026) | **error** | "Answer not possible" / "{Type} ({RESPONSE}): 2 correct answers, but students pick at most 1. Students cannot give this answer, so nobody can get it right. Export is blocked." |
| order niet geshuffeld, of alle antwoorden vast, en sleutel = documentvolgorde | AUTH-10 | warning | "Not shuffled" / "Students see the correct order." |
| volgorde na wissel nog niet bevestigd | editorstaat `checkOrder` | warning | "Check the order" |
| plaatshoudende zin | afgeleid uit de tekst | warning | "Placeholder text" |
| gap zonder juist woord | AUTH-01-variant | warning | "Gap without word" |
| tegenstrijdig `required`/`min-choices` bij lezen | INLINE-01 | warning | — |

---

## 7. Open punten en bewust niet

- *Besloten in ADR 0026:* de associate-standaard (§1.4) en de haalbare sleutel (AUTH-11, §6).
- **Hottext als inline atoom** met de inhoud als fragment (§1.2): nodig om geen bewerkbare tekst in
  een knop te zetten. Gevolg: de tekst van een selecteerbaar woord wijzig je via "Make plain text
  again". Gaat mee in de schermlezertest (besluit lead).
- **RP bij één text entry** in een item: ADR 0020 §3 noemt `map_response`; het prototype schrijft
  altijd eigen regels (meerdere interacties per item). Stap 4 legt vast wanneer welk.
- **`qti-gap-img`** (*Extra picture*) is niet in het prototype; hoort bij 3b (afbeeldingen,
  ALT-01).
- **Bewust niet:** slepen als enige weg; een aparte stand *Answer key* (ADR 0023 punt 1);
  sneltoetsen voor *Make dropdown/answer box/selectable* (Alt+Q en de contextgroep volstaan; Ctrl+G
  alleen voor gap, uit C).
