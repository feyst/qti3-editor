# Item-documentvlak — bouwspecificatie (definitief)

Voor: `frontend-dev` (bouw), `model-dev` (mapping), `toegankelijkheid` (spike), `conformance-tester` (plakcorpus).
Basis: ADR 0019 (variant A "Eén vel, drie brillen" met overnames uit B en C), ADR 0002 (ProseMirror +
Tiptap 3), ADR 0005 (stijl), ADR 0011, ADR 0012 (schil), ADR 0013 (onvoltooid ≠ ongeldig), ADR 0016
(`lang`, `strong`/`em`). Spec-kant: `spec-brief.md` (groepen A–L) en `spec/rules/catalog.json`.

Prototype: [index.html](index.html). Waar elk element zit: [kaart.md](kaart.md).
Uitvoerbaar deel van deze specificatie: [pastekit/schema.mjs](pastekit/schema.mjs) (schema-uitsnede,
plakvoorbewerking, QTI-serializer), met het corpus [plak-corpus/](plak-corpus/) en de test
[pastekit/paste.test.mjs](pastekit/paste.test.mjs).

Alle UI-teksten hieronder zijn Engelse brontekst; in de bouw worden het i18n-sleutels
(`editor.page.*`, ADR 0002 punt 3). Regel-id's (NEST-01 enz.) komen uit `spec/rules/catalog.json`.

---

## 1. Documentmodel

Eén ProseMirror-`EditorState` per item. De `doc`-node ís `qti-item-body`. De rest van het item
(declaraties, response processing, stylesheets) zit volgens ADR 0002 punt 5 als doc-attributen of
verborgen top-level nodes in dezelfde state; dit document gaat alleen over de item body.

### 1.1 Gemeenschappelijke attributen (groep J)

Elke node en elke attribuutdragende mark krijgt dezelfde attribuutset. Eén generiek
eigenschappenblok bedient ze allemaal (ADR 0008).

| Attr (PM) | QTI | Regel / opmerking |
|---|---|---|
| `id` | `id` | Uniek in het item en **niet gelijk aan een response-identifier** (IDREF-01). De controle loopt al tijdens het typen (uit C). |
| `classes: string[]` | `class` | Bevat `qti-*`-tokens en eigen klassen. Zie §9. |
| `lang: string \| null` | `lang` | ADR 0016: schrijf alleen `lang`. `""` = "Unknown". |
| `xmlLang: string \| null` | `xml:lang` | Alleen bij lezen. Bij verschil met `lang` geeft LANG-01 een waarschuwing. Wijzigt de auteur de taal, dan vervalt `xmlLang` met een melding. Op de 7 elementen zonder `lang` (o.a. `qti-printed-variable`) schrijft de UI `xml:lang`. |
| `dir` | `dir` | `ltr`/`rtl`/`auto`. Bij plakken vervalt `ltr`. |
| `label` | `label` | Het authoring-label. Bij gebruik krijgt het item `tool-name`/`tool-version` (LABEL-01). Nooit als zichtbare naam gebruiken, ook niet voor `track` (zie §1.2). |
| `xmlBase` | `xml:base` | Alleen waar de XSD het kent. |
| `role` | `role` | Vaste lijst met 74 waarden. Op `h1` alleen heading/tab/presentation (ARIA-02); op `source` beperkt (ARIA-01). |
| `aria: Record<string,string>` | `aria-*` | Voor IDREF(S)-attributen is er een kiezer met bestaande `id`'s (IDREF-01). `aria-keyshorts` wordt niet aangeboden maar wel bewaard (ADR 0011). |
| `catalogIdref` | `data-catalog-idref` | Stap 7. |
| `suppressTts` | `data-qti-suppress-tts` | |
| `ssml` | `data-ssml` | Bevat JSON (`info§5.20.10`); de editor komt in stap 7. |
| `data: Record<string,string>` | `data-*` | Naam volgens EXT-01. |
| `extraAttributes` | elk onbekend geldig attribuut | Lossless (ADR 0002). |

**Alleen in de editor, nooit in QTI:**
- `pasteNote`: de notitie op een alinea, zie §7.4.

**Wel in QTI, als markering voor onvoltooid werk:**
- `needsDescription` op `image`: wordt geschreven als `data-qte-needs-description="true"`, zie §12.

### 1.2 Nodes

Verklaring van de kolom "Kind":
- *block* / *inline*: de PM-groep;
- *atom NV*: atomaire node-view met `contentEditable=false` op het kader;
- *NV + contentDOM*: node-view met bewerkbare inhoudsgebieden.

| Node | QTI / HTML | Kind | Content-expressie (vereenvoudigd) | Opmerking |
|---|---|---|---|---|
| `doc` | `qti-item-body` | — | `(block \| rubric_block)+` | `rubric_block` mag alleen hier staan (RUBRIC-01). |
| `paragraph` | `p` | block | `inline*` | |
| `heading` | `h1`–`h6` (`level`) | block | `inline*` | Zie §11. |
| `code_block` | `pre` | block | `text*`, geen marks | |
| `address` | `address` | block | `inline*` | |
| `blockquote` | `blockquote` (`cite`) | block | `html_block+` | Alleen HTML-inhoud: geen interacties, feedback/template of printed variable, en geen `math` direct. |
| `horizontal_rule` | `hr` | block | — | |
| `bullet_list` / `ordered_list` | `ul` / `ol` | block | `list_item+` | Nummering via klassen (§9). `ol` heeft geen `start`/`type`. |
| `list_item` | `li` | — | `flow+` | `flow` = blokken én blokinteracties. |
| `definition_list`, `dt`, `dd` | `dl`/`dt`/`dd` | block | `(dt \| dd)+` | `dd`: `flow+`. |
| `table` | `table` (`summary`) | block | `table_caption? colgroup* table_head? table_body+ table_foot?` | Volgorde 3.0.1: `tfoot` achteraan (ADR 0006). Losse `tr` worden bij het schrijven `tbody`. |
| `table_caption` | `caption` | — | `inline*` | Een lege caption wordt niet geschreven. |
| `colgroup` / `col` | `colgroup`/`col` (`span`) | — | | |
| `table_head` / `_body` / `_foot` | `thead`/`tbody`/`tfoot` | — | `table_row+` | |
| `table_row` | `tr` | — | `(table_cell \| table_header)+` | |
| `table_cell` / `table_header` | `td`/`th` | — | `flow+` | Attrs: `colspan`, `rowspan`, `headers`, `scope`, `abbr`, `axis`, `align`, `valign`. Inline-interacties in cellen zijn toegestaan (veelgebruikt patroon). |
| `figure` / `figcaption` | `figure`/`figcaption` | block | `html_block* figcaption?` | Alleen HTML-inhoud, net als `blockquote`. |
| `section_block` | `div`, `section`, `article`, `aside`, `header`, `footer`, `nav` (`tag`) | block | `flow+` | Ook voor *Put side by side*: `div.qti-layout-row` > `div.qti-layout-col*`. |
| `details` / `summary` | `details` (`open`) / `summary` | block | `summary html_block*` | `summary` is verplicht als eerste kind; wordt automatisch aangemaakt. |
| `image` | `img` (`src`, `alt`, `width`, `height`, `longdesc`) | inline atom NV | — | Nooit los in de body: het schema laat `image` alleen in inline-context toe. `alt` is verplicht; zie §12. `width`/`height`: `[0-9]+%?`. |
| `picture` | `picture` > `source`+ `img` | inline atom NV | — | |
| `media` | `audio` / `video` > `source*`, `track*` | block atom NV | — | Booleans worden geschreven als `true`/`false`. De `track`-naam in de UI komt uit `kind`+`srclang` ("Captions (nl)"), **niet uit `track/@label`**: in QTI is `label` het authoring-label. |
| `object` | `object` > `param*` | atom NV | — | Alleen lezen en bewaren; niet aangeboden (verouderd). |
| `math` | `m:math` | inline atom NV, attr `display` | — | Attrs: `mathml: string` (bron), `spoken: string`. Zie §10. Niet direct in `blockquote`/`figure`/`details`/`bdi`/`bdo`/`ruby`/`summary`. |
| `ruby` | `ruby` > `rb`/`rt`/`rtc`/`rp` | inline NV | | `rp` wordt automatisch gezet. |
| `xinclude` | `xi:include` | block of inline atom NV | — | Toont de bron alleen-lezen, met *Open source*. |
| `opaque_block` / `opaque_inline` | alles wat het schema niet kent | atom NV | — | Bewaart de XML lossless. |
| **Blokinteracties** (18) en `position_object_stage` | `qti-*-interaction` | block, NV + contentDOM | bv. choice: `qti_prompt? simple_choice+` | Stap 3 geeft de details. Het kader, het tabje en *Mark correct* zijn decorations of widgets buiten de contentDOM. |
| `qti_prompt` | `qti-prompt` | — | `inline*` | Geen interacties (NEST-01). Geen feedback, template of printed variable. |
| `simple_choice` (enz.) | `qti-simple-choice` | — | `inline*` (één regel, §7.3) | Geen interacties (NEST-01). `feedback_inline` mag wel. |
| **Inline interacties** | `text-entry`, `inline-choice`, `end-attempt`, `custom` | inline atom NV | — | |
| `feedback_block` | `qti-feedback-block` (`outcome-identifier`, `identifier`, `show-hide`) | block NV + contentDOM | `flow_no_interaction*` → `qti-content-body` | SHOW-01, SHOW-02. Eigen `stylesheets[]` en `catalogInfo`. |
| `feedback_inline` | `qti-feedback-inline` | inline NV + contentDOM | `inline*` | Geen `feedback_block` erin. |
| `template_block` / `template_inline` | `qti-template-block/-inline` | idem | zonder interacties | Stap 6. |
| `printed_variable` | `qti-printed-variable` (8 attrs) | inline atom NV | — | PV-01: alleen outcome- en templatevariabelen. Schrijft `xml:lang` (dit element heeft geen `lang`). |
| `rubric_block` | `qti-rubric-block` (`view`, `use`) | block NV + contentDOM | `qti-content-body` zonder interacties | Alleen in `doc` (RUBRIC-01). Een eigen `use` begint met `ext:`. |
| `hard_break` | `br` | inline | | Shift+Enter |

### 1.3 Marks

| Mark | QTI / HTML | Bron | Opmerking |
|---|---|---|---|
| `strong` | `strong` | Ctrl+B, werkbalk B | ADR 0016 |
| `em` | `em` | Ctrl+I, werkbalk I | ADR 0016 |
| `b`, `i` | `b`, `i` | *Format › Bold without emphasis (b) / Italic without emphasis (i)*, Alt+Q | Gelezen `b`/`i` blijft ongewijzigd. |
| `underline` | `span.qti-underline` | Ctrl+U, werkbalk U | Er is geen `u`. |
| `keyword` | `span.qti-keyword-emphasis` | *Format › Keyword emphasis* | Iets anders dan Bold. |
| `sub`, `sup` | `sub`, `sup` | werkbalk, Ctrl+= / Ctrl+Shift+= | |
| `code`, `kbd`, `samp`, `var`, `cite`, `dfn`, `abbr`, `acronym`, `q` (`cite`), `small`, `big`, `tt`, `html_label` | idem | *Format › More text styles* | **Geen `title` op `abbr`/`acronym`**: bestaat niet in de subset. De volledige vorm gaat via een catalog-kaart (stap 7) of `aria-label`. |
| `link` | `a` (`href` verplicht, `type`) | Ctrl+K | |
| `span_attrs` | `span` met alleen gemeenschappelijke attrs | ontstaat bij taal of klasse op een selectie | `lang` op een selectie wordt een `span lang`. |
| `bdi`, `bdo` | `bdi`, `bdo` (`dir`) | *Format › Text direction* | |
| `ssml_*` | `ssml:sub`, `say-as`, `phoneme`, `emphasis`, `prosody`, `voice`, `s`, `p` (marks); `break`, `mark`, `audio` (inline atoms) | stap 7 | Ingelezen SSML krijgt een stippellijn met een tooltip. |

---

## 2. Wat mag waar: invoegen per context

`canInsert(kind, $pos)` geeft `{ ok, ruleId, reasonKey, alternative? }`. Het menu-item en de
werkbalkknop tonen een uitgeschakelde opdracht **met de reden op de regel eronder**. Een sneltoets
meldt dezelfde reden in de statusbalk en via `role=status`. Technisch is het eerst
`command(state)` zonder `dispatch` (het schema verbiedt het), daarna de regelcontrole.

| Context van de cursor | Blokvraag | Inline vraag | Feedback-blok | Rubric | Formule | Afbeelding | Alternatief |
|---|---|---|---|---|---|---|---|
| Hoogste niveau / `p` / koppen | ✓ (na het blok) | ✓ (in `p`) | ✓ | ✓ | ✓ | ✓ | |
| `li`, `td`/`th`, `dd`, `div`/HTML5-sectie | ✓ | ✓ | ✓ | ✗ RUBRIC-01 | ✓ | ✓ | "Insert … after the table/list" |
| `blockquote`, `figure`, `details`, `bdi` | ✗ | ✗ | ✗ | ✗ | binnen `p` ✓ | ✓ | **"Insert multiple choice after the quote"** (uit B; zet een `p` achter het citaat en voegt daar in) |
| `qti-prompt` | ✗ NEST-01 | ✗ NEST-01 | ✗ | ✗ | ✓ | ✓ | "Put the cursor after the question" |
| `qti-simple-choice` (en andere keuzes) | ✗ NEST-01 | ✗ NEST-01 | inline-feedback ✓, blok ✗ | ✗ | ✓ | ✓ | idem |
| `qti-feedback-block/-inline` (niet-adaptief item) | ✗ SHOW-02 | ✗ SHOW-02 | ✗ (in inline) | ✗ | ✓ | ✓ | |
| `qti-template-block/-inline` | ✗ SHOW-02 | ✗ | ✗ | ✗ | ✓ (`math-variable`, stap 6) | ✓ | |
| `qti-rubric-block` | ✗ RUBRIC-01 | ✗ | ✗ | ✗ | ✓ | ✓ | template-content ✓ |
| `caption`, `figcaption`, `summary` | ✗ | ✗ | ✗ | ✗ | ✓ (niet in `summary`) | ✓ | |

Verdere regels:
- `qti-gap` en `qti-hottext` worden nooit los aangeboden (SCOPE-01).
- Invoegen van een interactie maakt ook de response-declaratie aan (BIND-01).
- Verwijderen meldt dat de declaratie en de scoring meegaan. Ctrl+Z zet alles in **één stap**
  terug (één transactie).
- Invoegen in een lege alinea vervangt die alinea. Er komen nooit lege extra's bij (ADR 0012).

---

## 3. Toetsenbord-blokmodel (uit C, op één doorlopend document)

Drie toestanden. Het vel heeft altijd de DOM-focus (`view.dom`), behalve als een dialoog of
popover open is.

| Toestand | PM | Wat de gebruiker ziet |
|---|---|---|
| **Tekst** | `TextSelection` | caret |
| **Blok geselecteerd** | `NodeSelection` op een top-level blok | Ring van 2 px in `page-accent`. Bij een object: doorgetrokken kader + gevuld tabje. |
| **In een object** | `TextSelection` binnen de contentDOM (prompt, keuze, feedbacktekst) | caret, object gemarkeerd |

| Toets | In tekst | Blok geselecteerd |
|---|---|---|
| `Esc` | Selecteert het top-level blok rond de cursor. Vanuit een object: het object. | Terug de tekst in (zoals `Enter`). |
| `↑` / `↓` | Normale cursor | Vorig/volgend blok. Aan de rand: "First block." / "Last block." |
| `Enter` | Nieuwe alinea. **In een prompt**: naar de eerste keuze. **In een keuze**: naar de volgende lege keuze, anders een nieuwe keuze. **Op een lege laatste keuze** (≥ 3 keuzes): keuze weg, cursor in de alinea na de vraag (uit B). | De tekst in: caret aan het eind; bij een object in het eerste bewerkbare veld; bij een formule of afbeelding de bewerkdialoog. |
| `Alt+Shift+↑/↓` | Verplaatst het blok rond de cursor (Word). De caret blijft staan. | Verplaatst het blok. Aan de rand: "Already at the top." / "Already at the bottom." |
| `Shift+F10` / Menu-toets | Blokmenu van het blok rond de cursor | Blokmenu: Move up, Move down, Edit text, Properties, Accessibility, Delete |
| `Delete` / `Backspace` | Normaal | Verwijdert het blok, met melding. Ctrl+Z zet het terug. |
| `Tab` | In een tabelcel: volgende cel; in de laatste cel komt er een rij bij. Elders: volgende interactieve stop op het vel (object), daarna Properties. | Verlaat de blokselectie |
| Een letter | Typen | Verlaat de blokselectie en typt aan het eind van het blok |

**Objecten** (interacties, feedback, rubric, formule, afbeelding) zijn tabstops op het vel
(richtlijn §6: Tab gaat van object naar object). Focus en selectie blijven verschillend:
- focus is een ring 4 px buiten het kader;
- selectie is een doorgetrokken kader.

Op een object met focus werken `Enter` (selecteren, daarna erin), de pijltjes, `Alt+Shift+pijl`,
`Shift+F10` en `Delete`, net als bij een blok.

**Knoppen op het vel** (*Mark correct*, *Add choice*, de "Not shown…"-regel) houden hun eigen
toetsen. Esc op zo'n knop selecteert het object (R4, §5.2). Elke knopactie heeft ook een toets
zonder Tab, omdat Safari knoppen overslaat (§5.3). De blok-keymap reageert niet als `event.target` een knop is. (Dit was een fout in het
prototype: Enter op *Mark correct* maakte een nieuwe keuze.)

**F6-regio's:** menubalk → werkbalk → *Show as* → plakbalk (als die zichtbaar is) → vel →
Properties-tabs → statusbalk.

**Verplaatsen is één transactie** (`tr.delete` + `tr.insert` op de nieuwe positie). Een
`hidden-marker`-widget reist mee, omdat het een decoration is en geen node.

---

## 4. Focus en aankondigingen

**Regel: de focus valt nooit naar `body`.** Elk commando heeft een vaste terugkeerplek. Het
prototype logde dit bij elke stap van het pad: 0 keer `body`.

| Na… | Focus |
|---|---|
| menu-item, Alt+Q-resultaat | de caret waar hij stond (`restoreCaret`), of het veld dat het commando noemt |
| dialoog OK/Annuleren/Esc | het element dat de dialoog opende. Na invoegen: de logische vervolgplek (bijschrift, cursor na de formule). |
| *Insert multiple choice* | de **prompt** (uit B) |
| *Insert short answer* | Properties › *Correct answer* |
| *Insert feedback block* | Properties › *Condition* |
| probleem activeren (F8) | het veld dat het oplost (bv. *Mark correct*, *Description*) |
| verwijderen | het volgende blok (geselecteerd) |
| *Show as* wisselen | blijft in de keuzelijst; *Show everything* in de banner zet de focus terug in de lijst |
| Properties opnieuw opbouwen | hetzelfde control (op `id`). Het paneel wordt **niet** opnieuw opgebouwd terwijl de focus erin staat. |

**Aankondigingen**: één verborgen `role=status`-gebied (`aria-live=polite`) voor het vel,
apart van de statusbalk. De teksten (i18n-sleutels):

| Gebeurtenis | Tekst |
|---|---|
| blok selecteren | "{Blocklabel}. Block {n} of {m}. Enter to edit, arrows for the next block, Alt+Shift+arrows to move, Shift+F10 for actions." |
| verplaatsen | "Moved up/down. Block {n} of {m}." / "Already at the top/bottom." |
| invoegen | "Multiple choice inserted. Type the question, Enter goes to the first answer." |
| *Show as* | "Page now shows: {situation}. {k} blocks hidden." / "Page shows everything again, with editor labels." |
| plakken | "Pasted from {source}. {n} picture(s) need a description. Report above the page (F6)." |
| verwijderen | "Question deleted. Ctrl+Z restores it." |
| opmaak | "Bold (strong) on/off", enz. |

**Bloklabels**: elk object heeft `role=group` en `aria-label` = de tekst van het tabje in
gewone taal ("Feedback, shown when the answer to question 2 is wrong").
`aria-describedby` wijst naar de toetsenhulp. De kantlijnlabels (¶) zijn knoppen met dezelfde
naam plus "Block. Enter to select." en `tabindex=-1`: ze zijn bereikbaar via het blokmodel, niet
via Tab.

---

## 5. Schermlezermodel — uitkomst van de spike

Bron: [../schermlezer-spike.md](../schermlezer-spike.md) (toegankelijkheid). De code en logs staan in
`../schermlezer-spike/`. Getest in Chromium en WebKit headless: axe is schoon, de
toegankelijkheidsboom klopt, en de focus komt nooit op `body`. **Nog niet getest met echte NVDA,
JAWS of VoiceOver**; de scripts en de beslisregel staan in §5 van de spike. Tot die uitslag geldt
het model hieronder.

### 5.1 Model (spike-variant B, met C als terugval per object)

| Onderdeel | Rol en naam |
|---|---|
| Vel (`view.dom`) | `contenteditable=true`, **`role="document"`**, `aria-label="Item text"`, `aria-describedby` naar de toetsenhulp. Nooit `role="textbox"` (spike-variant A afgewezen: kinderen van een textbox zijn presentational). |
| Blokobject (vraag, feedback, rubric) | Node-view, kader `contenteditable=false`, `role="group"`, `aria-roledescription` ("multiple choice question", "feedback"), en een **berekende** `aria-label`, bijvoorbeeld "Multiple choice question, 3 answers, no correct answer yet". |
| Keuze in een object | `role="group"` "Answer A", met een knop **"Mark correct, answer A"**. De naam blijft constant; de toestand gaat via `aria-pressed`. |
| Inline atoom (text entry, inline choice, formule, afbeelding) | `role="img"` met label ("Text entry box, correct answer oxygen"). Faalt dat in de test (de zin valt uit elkaar), dan wordt het `role="group"` (beslisregel). |
| Esc | Selecteert het object **en zet de DOM-focus op het object**, niet alleen een melding |
| Terugval per object (spike-variant C) | Het object is één atoom met een samenvattingsknop. Enter opent een paneel **buiten** de editable met echte velden; Esc of *Done* geeft de focus terug aan het object. **Standaard voor** match, hotspot en de andere grafische interacties, graphic gap match, de formule-editor en PCI. Ook voor elk objecttype waarvoor de NVDA/VoiceOver-test van B faalt. |

Het toetsenbordmodel blijft voor B en C gelijk (§3). Een pijl over een inline atoom kost één
extra toetsaanslag: de eerste pijl selecteert het atoom, met de melding "Answer box,
selected". Enter op het atoom opent zijn eigenschappen.

### 5.2 Bouwregels (verplicht; in de spike bewezen)

- **R1**: Elke node-view met interactieve kinderen implementeert `update()`. Anders bouwt PM hem
  opnieuw op, en valt de focus naar `body`.
- **R2**: Zet `aria-*` in de node-view zelf, of geef `ignoreMutation` voor attributen. Anders draait
  de MutationObserver ze stil terug (axe ziet dat niet, de toegankelijkheidsboom wel).
- **R3**: Van een object naar de tekst gaat met `view.dom.focus()`, niet met `view.focus()`.
- **R4**: Toetsen uit knoppen in een node-view bereiken de editor niet (`stopEvent` → `true`). Esc op
  een knop in een object selecteert daarom het object en wordt **door de knop zelf** afgehandeld.
  Pijlen blijven bij de knop.
- **R5**: Eigen parseregels krijgen een hogere `priority` dan StarterKit. Anders wordt een vraag
  zonder melding een gewone alinea. Dit raakt plakken (§7) en import.
- **R6**: Eén `role=status` voor alle meldingen, met ~30 ms tussen leegmaken en vullen (al zo in §4).
- **R7**: Inline atomen kosten één extra toetsaanslag; kondig de selectie aan (zie 5.1).
- **R8**: Na een muisklik op een knop in een node-view roep je `view.focus()` aan als de focus niet
  al in de editor stond. Anders blijft hij op `body` staan (Chromium en WebKit).

### 5.3 Safari: knoppen buiten Tab

Safari slaat knoppen standaard over bij Tab, tenzij "Druk op Tab om elk onderdeel te markeren"
aanstaat of de gebruiker Option+Tab gebruikt. Daarom krijgt **elke objectactie een toets die
niet van Tab afhangt**. Die staat in `keymap.ts`, is vindbaar via Alt+Q en heeft een tegenhanger in
Properties.

| Actie | Toets (Windows/Linux · macOS) | Ook via |
|---|---|---|
| Mark correct (vanuit de antwoordtekst) | **Ctrl+Enter · ⌘↩** | Properties › Correct answer, antwoordmenu |
| Antwoord toevoegen | Enter aan het eind van het laatste antwoord | *Add answer*, antwoordmenu |
| Antwoord verwijderen | Backspace in een leeg antwoord | antwoordmenu (Shift+F10) |
| Object-/blokacties | Shift+F10 / Menu-toets | Edit-menu |

### 5.4 Nog te beslissen na de schermlezertest

De beslisregel staat in §5 van de spike. Kort samengevat:
- Is de objectnaam niet hoorbaar maar werkt de Esc-focus: B blijft, met een `selectionchange`-melding
  ("Entering: …").
- Faalt ook de Esc-focus: C voor dat objecttype.
- Werkt alleen C: alle objecten worden atoom + paneel.

De uitkomsten worden per regel ingevuld ("script · stap · combinatie · gehoord · oordeel").
Daarna worden dit hoofdstuk en de testcases bijgewerkt.

### 5.5 Eisen aan de tests (CI)

- Een Playwright-test op de **toegankelijkheidsboom** (CDP `Accessibility.getFullAXTree`) met
  namen en rollen per objecttype. Axe alleen is niet genoeg (R2).
- **"Focus nooit op `body`"** na: object selecteren, bewerken, verwijderen en verplaatsen, *Mark
  correct* (toets én muisklik), paneel sluiten, menu en dialoog sluiten, en Show wisselen.
- Axe op alle toestanden van het vel, ook in de Show-standen.
- Alles draait in **Chromium én WebKit**.
- Caretverloop wordt getest op het bereiken van het object en het eindblok, **niet op een vast
  aantal pijltoetsen** (afgebroken regels verschillen per engine).
- Een parse-test: het model na het parsen van de voorbeeld-QTI en het plakcorpus is gelijk aan het
  verwachte model (R5). Dit komt naast de XSD-eis van §7.5.

---

## 6. (gereserveerd) Weergaven

*Structure* (boom met element- en attribuutnamen; Enter springt naar het element), *XML*
(alleen-lezen) en *Preview* (Ctrl+F2) zijn geregeld in ADR 0012. Ze gebruiken dezelfde
serializer als het opslaan.

---

## 7. Plakken

**Nooit vooraf vragen. Altijd door de schema-parser. Achteraf eerlijk melden** (ADR 0019 punt 4).

### 7.1 Pijplijn

1. **Lezen**: `clipboardData` → `text/html` of `text/plain`. Ctrl+Shift+V of *Keep text only*
   neemt alleen de platte tekst.
2. **Voorbewerking** op de klembord-DOM (`prepass` in `schema.mjs`). Dit gaat over wat een
   parse-regel niet ziet:
   - de Google Docs-wrapper `b[id^=docs-internal-guid]` uitpakken;
   - `dir="ltr"` laten vervallen;
   - Word-lijstmarkeringen (`[style*="mso-list:Ignore"]`) verwijderen;
   - opeenvolgende `p[style*="mso-list:lN levelM"]` omzetten naar geneste `ul`/`ol`; het type
     volgt uit de markering: `1.`, `a)` en `i.` geven `ol`;
   - doorhalen, markering, kleur en fonts tellen en weghalen; de tekst blijft;
   - een notitie zetten op de alinea met een doorhaling;
   - `lang` gelijk aan de itemtaal laten vervallen, een andere `lang` houden;
   - `xml:lang` omzetten naar `lang`;
   - in een Word-`thead` worden `td` → `th scope=col`;
   - links met `file:` of `#bookmark` worden tekst;
   - de onderstreping van links laten vervallen;
   - `svg`, `canvas`, `iframe`, `object`, `embed` en formuliervelden verwijderen.
3. **Parse**: `DOMParser.fromSchema(schema).parseSlice(dom)`. Ongeldige nesting kan daardoor
   niet ontstaan.
4. **Normalisatie**:
   - het item body bevat alleen blokken; losse inline-runs tussen blokken worden een `p`;
   - runs met alleen `br` vervallen;
   - lege Word-alinea's (`<o:p>&nbsp;</o:p>`) vervallen.
5. **Invoegen** (§7.3) en het **rapport** (§7.4).

### 7.2 Omzettabel (parseDOM)

| Bron | Resultaat | Melding |
|---|---|---|
| `strong`, `b` (niet met `font-weight:normal`), `font-weight: bold\|600–900` | `strong` | Changed: bold → strong |
| `em`, `i`, `font-style: italic\|oblique` | `em` | Changed: italic → em |
| `u`, `ins`, `span.qti-underline`, `text-decoration(-line): underline` (niet binnen `a`) | `span.qti-underline` | Changed: underline → Underline style |
| `sup`, `vertical-align: super` / `sub`, `vertical-align: sub` | `sup` / `sub` | Changed: raised/lowered text |
| `code`, `kbd`, `samp`, `tt` | `code` | (in de productie: aparte marks) |
| `a[href^=http(s):\|mailto:]` | `link` | |
| `a[href]` overig | tekst | Removed: links to local files or bookmarks |
| `span[lang]`, `*[lang]` ≠ itemtaal | `lang` | Kept: language xx |
| `h1`–`h6` | `heading level+1` (h1 → Heading 1 = h2; maximaal h6) | Changed: headings → Heading 1–3 |
| `p`, `address` | `paragraph` | |
| `ul`/`ol`/`li` (ook Google Docs' `li > p`) | lijsten | |
| Word `mso-list` | `ul`/`ol`, genest per `level` | Changed: Word list → list |
| `table`/`tr`/`td`/`th`, `thead` | tabel, `th scope=col` in `thead` | Kept: tables |
| `blockquote`, `pre` | `blockquote`, `code_block` | |
| `img` | `image`. `alt` alleen als het een echte beschrijving is: niet leeg, niet "Picture 1" en niet "…Description automatically generated". | n picture(s) need a description |
| `img[src^=file:\|blob:\|cid:]` | `image` met een plaatshouder-`src` en `missingData` | probleem: picture could not be copied |
| `s`, `strike`, `del`, `line-through` | tekst | Removed: strike-through (text kept) + notitie op de alinea |
| `mark`, `background(-color)`, `mso-highlight` | tekst | Removed: highlight |
| `color`, `font-family`, `font-size`, `font` | tekst | Removed: colours / fonts and sizes / old font tags |
| `class`, `style` overig, `Mso*`, `o:p` | — | Removed: Word styles |
| `svg`, `canvas`, `iframe`, `object`, `embed` | — | Removed: drawings and embedded content |
| `input`, `select`, `textarea`, `button` | — | Removed: form fields |
| `abbr[title]` | tekst (de `abbr`-mark zonder `title`) | — (`title` is ongeldig in QTI) |
| `script`, `style`, `meta`, `head` | genegeerd | — |

Bij plakken **van buiten** wordt `b` → `strong` en `i` → `em`. Bij QTI-import gebeurt dat niet
(ADR 0016).

### 7.3 Waar het geplakte terechtkomt

- **Eén alinea**, of alleen inline-inhoud, met de cursor in een zin: de inhoud wordt in de zin
  gevoegd.
- **In een prompt of keuze**: alleen tekst, op één regel. De meldbalk zegt "several paragraphs →
  one line".
- **In feedback of een rubric**: blokken komen in de content body.
- **Anders**: blokken komen na het huidige blok. Een lege alinea op de cursorplek wordt
  vervangen.

### 7.4 Rapport

- **De meldbalk** staat boven het vel, niet-modaal, als `role=region` "Paste report". De inhoud:
  - "Pasted from {Word|Google Docs|a web page|plain text}: {n} paragraphs, {k} lists ({m} items),
    {t} tables. Changed {x} · Removed {y} · {p} picture needs a description · {q} notes on
    paragraphs";
  - *Details* (een uitklaplijst Kept / Changed / Removed met aantallen);
  - de knoppen *Describe the picture…*, *Keep text only*, *Undo paste* en *OK*.

  De balk blijft staan tot *OK*. Esc op de balk sluit hem; F6 brengt je erheen.
- **De notitie per alinea** (uit C): in Properties staat "Paste note: Strike-through was removed
  here. Check that the sentence still says what you mean." met de knop *Looks right*, die de
  notitie weghaalt. Op het vel staat een amber streep links van de alinea, alleen in de stand
  Author.
- **De problemenlijst** bevat de afbeeldingen zonder beschrijving (§12).

### 7.5 Test (conformance-tester)

```
node docs/ontwerpen/02-item-documentvlak/definitief/pastekit/build.mjs
node docs/ontwerpen/02-item-documentvlak/definitief/pastekit/paste.test.mjs
```

**Het corpus** in [plak-corpus/](plak-corpus/):
- `word-windows.html` (CF_HTML-vorm, Word 365);
- `word-macos.html`;
- `google-docs.html`;
- `web-page.html`.

**Wat de test controleert:**
- per bestand inhoudelijke punten (39 in totaal: strong/em, lijsten, spaties rond opmaak, `lang`,
  `thead`, afbeeldingen, links, enz.);
- de uitvoer als volledig item, gevalideerd tegen QTI ASI 3.0.1 met `spec/tools/validate.mjs`
  (libxml2) én `validate-xerces.mjs`. **Stand 2026-11-26: alle 4 geldig, alle controles groen.**

**Beperking:** de corpusbestanden zijn nagebouwd naar het bekende klembordformaat van Word en
Google Docs. Ze zijn niet uit een echte Word- of Docs-installatie gekopieerd; die is hier niet
beschikbaar.

**Eis voor de bouw:** het corpus aanvullen met echte opnames (Word Windows/macOS, Google Docs,
LibreOffice, webpagina's), opgenomen in Chromium, WebKit en Firefox. Elke opname moet na het
plakken XSD-geldig zijn.

---

## 8. Show-standen

**Situaties volgen uit het item** (uit C). De volgorde in de keuzelijst:

1. *Author (everything)*: altijd.
2. *Student · before answering*: als er een interactie is.
3. Per feedback-blok met voorwaarde *wrong/right* op vraag *n*: *Student · question n answered
   wrong/right*. Dubbele vervallen; *not answered* valt samen met 2.
4. Per `view` in een rubric (behalve `candidate`/`author`): *Scorer*, *Tutor*, *Invigilator*,
   *Test constructor*. **Geen *Scorer* zonder rubric.**

**Zichtbaarheid per blok** (decoration-klasse `cond-hidden`, het document verandert niet):
- **Feedback** in een studentsituatie: de stand van de eigen vraag is `wrong`, `right` of
  `none` (andere vragen staan op `none`).
  - Bij `show-hide=show` is het blok zichtbaar als de voorwaarde klopt.
  - Bij `show-hide=hide` is het zichtbaar als de voorwaarde *niet* klopt.
  - In een rolsituatie (Scorer…) is feedback altijd verborgen.
- **Rubric** is zichtbaar als `view` de rol bevat. In studentsituaties is hij alleen zichtbaar
  met `candidate`.
- *Custom outcome value* doet in de lijst niet mee. Het blok verbergt zich alleen in rol- en
  studentsituaties waar de waarde niet geldt (onbekend = verborgen). Voor echte uitkomsten is
  er Preview.

**Weergave buiten Author** (beslispunt 1):
- Editorhulpen verdwijnen: tabjes, kaders, *Mark correct*, de "Correct"-tint, voetregels,
  vlaggen, plaatshouders en de plaknotitie-streep.
- Een verborgen blok wordt één **knopregel** (widget-decoration, `contenteditable=false`):
  "Not shown in this situation: feedback, shown when the answer to question 2 is wrong. Show
  everything". Een klik of Enter gaat terug naar Author.
- **Bewerken gaat door.**
- Er staat een vaste **banner** boven het vel: "Showing as: … Editor labels are hidden; you can
  keep typing." met de knop *Show everything*.
- De wissel wordt aangekondigd via `role=status`.
- Esc in de keuzelijst gaat terug naar Author.
- De stand is per document en wordt niet opgeslagen. Undo raakt hem niet.

---

## 9. Klassenkiezer (shared vocabulary)

**In Properties › *Look and classes***: ±14 gecureerde klassen, per doel en afhankelijk van het
element (beslispunt 3).

| Groep | Klassen (gewone naam → token) | Waar |
|---|---|---|
| Look | Boxed `qti-well`, Border `qti-bordered`, Full width `qti-fullwidth` | alle blokken |
| Alignment | Left/Centre/Right/Justify `qti-align-*` (sluiten elkaar uit) | alle blokken |
| | Top/Middle/Bottom `qti-valign-*` | alleen `td`/`th` |
| Indent | Indent first line: No / A little / More / Much → `qti-text-indent-1/2/4` | `p` |
| Reading | Only for screen readers `qti-visually-hidden`, Hidden `qti-hidden`, Key word `qti-keyword-emphasis` ("only shown as emphasis for students with keyword support") | alle |
| Elders | Underline (werkbalk); List numbering: keuzelijst in Properties van een lijst en *Format › List numbering*, met 9 gangbare `qti-list-style-type-*`; *Put side by side…* → `div.qti-layout-row` > `div.qti-layout-col6/col4` | |

**De volledige lijst** (*All styles and classes…*):
- alle `vocabulary-class`-rijen uit `spec/coverage/*.json` (351 in `inhoud.json`), gegroepeerd per
  doel: Text, Reading, Look, Alignment and indent, Columns, Vertical writing and float, List
  numbering, Display and flex, Spacing, Size;
- doorzoekbaar op gewone naam én token, met het token onder de gewone naam (uit B);
- twijfeltokens (`doubt` in de matrix) krijgen "unclear in the spec — kept, never suggested" en
  komen nooit in de gecureerde lijst of de Alt+Q-suggesties;
- patroonnotaties (`qti-layout-col-*`) zijn niet aan te vinken.

**Eigen klassen** komen uit de class-selectors van de gekoppelde stylesheets. De CSS wordt in de
bouw geparsed. Ze werken alleen met dat stylesheet.

**Alt+Q** indexeert elke klasse op gewone naam en token.

---

## 10. Formule-invoer

- **Hoofdweg: Alt+=** (macOS ⌃=), of de werkbalk √x. Een dialoog met:
  - een lineair invoerveld met live MathML-voorbeeld;
  - de knoppen Power, Subscript, Fraction, Root, Arrow en Times. Zonder selectie zet *Fraction*
    een `/`; met selectie maakt hij `(sel)/()`;
  - *Read aloud as* (optioneel);
  - een uitklapsectie *Paste MathML or LaTeX, or edit the MathML source*.

  Enter voegt in. Daarna staat de cursor na de formule.
- **Lineaire grammatica** (`linearToMathML`):
  - getal → `mn`, identifier → `mi`, overige tekens → `mo` (`*` → ×, `-` → −, `->` → →);
  - `a^b` → `msup` en `a_b` → `msub`;
  - `a/b` → `mfrac`;
  - `sqrt(x)` → `msqrt`;
  - `( )` groepeert; om een teller of noemer verdwijnen de haakjes.
- **LaTeX-invoer** (deelverzameling): `\frac{}{}`, `\sqrt{}`, `^{}`, `_{}`, `\to`,
  `\rightarrow`, `\times` en `\cdot`. Dit gaat via de lineaire notatie naar MathML.
- **MathML-invoer**: moet well-formed zijn met root `math` (namespace wordt aangevuld), anders
  een melding in de dialoog. De QTI-XSD beperkt de MathML-inhoud niet (`info§2.3.3`).
- **Bestaande MathML openen** gaat via *Edit MathML source*. Lineaire notatie valt niet altijd
  uit MathML terug te rekenen en wordt niet opgeslagen.
- **Uitspraak**: niet via een eigen attribuut op `m:math`. Het voorstel is een omhullend
  `<span role="math" aria-label="…">` en in stap 7 `data-ssml`. De spike (S7) beslist of dit
  nodig is naast native MathML-ondersteuning.
- **Plaatsing**: zie §2.
- **Templatewaarden** (`math-variable`) komen in stap 6.

---

## 11. Kopniveau

- De UI-namen zijn *Heading 1–3* (Word).
- **Standaard schrijft Heading 1 `h2`**, Heading 2 `h3` en Heading 3 `h4`.
- Properties toont het echte niveau: "Heading 1 · written as h2".
- De item-instelling *Top heading level* staat onder Item properties: "Heading 1 is h2
  (recommended)" of "Heading 1 is h1".
  - Ze geldt voor nieuwe koppen; bestaande niveaus blijven ongewijzigd.
  - Dit is een editorvoorkeur per pakket, niet in QTI.
- Gelezen koppen houden hun niveau.
- Bij plakken wordt het niveau één lager (h1 → h2), met een maximum van h6.
- ARIA-02 blijft gelden.

---

## 12. "Needs description" bij afbeeldingen

Drie toestanden, die in de editor altijd te onderscheiden zijn:

| Toestand | Model | Opgeslagen QTI | Probleem |
|---|---|---|---|
| Beschreven | `alt="…"` | `alt="…"` | — |
| Decoratief (bewuste keuze) | `alt=""` | `alt=""` | — |
| **Nog niet beschreven** | `alt=""`, `needsDescription: true` | `alt=""` + `data-qte-needs-description="true"` (XSD-geldig; zie de corpustest) | **Error** "Picture is not described yet. Saved with an empty description; export is blocked until you describe it or mark it decorative." Voorstel regel-id ALT-01. |

- **ADR 0013**: opslaan gaat altijd door; *Export for delivery* en *Check package* blokkeren op
  deze fout. Het `data-qte-*`-attribuut zorgt dat de toestand na heropenen terugkomt (problemen
  worden bij openen opnieuw berekend).
- **De invoegdialoog** sluit niet zonder beschrijving of *Decorative only*. Het veld krijgt dan
  een rode rand met uitleg. Alleen plakken kan "nog niet beschreven" opleveren.
- **Herstel** kan via de plakbalk (*Describe the picture…*), F8 naar het veld *Description*, of
  Properties en de Accessibility-tab.

---

## 13. Eigenschappenpaneel

- **Tabs**: *Properties* en *Accessibility (n)* (uit B). *n* telt wat er gezet is: `role`,
  `aria-label`, `aria-describedby`, `data-qti-suppress-tts`, beschrijving en uitspraak.
- **Vaste volgorde onder Properties**: kruimelpad → titel (met het echte kopniveau) →
  plaknotitie → eigen velden → *Look and classes* → *Advanced*.
- **De Accessibility-tab**:
  - Screen reader label, Role (beperkt op `h1`), Described by (id-kiezer);
  - Do not read aloud, Pronunciation (stap 7), Alternative content (stap 7);
  - *All ARIA attributes (46)…*;
  - bij afbeeldingen ook de beschrijving.
- **Breedte**: velden lopen nooit af. Knoppen breken af, en het paneel heeft geen horizontale
  scroll (herstelpunt uit de jury).

---

## 14. Bewust niet in deze specificatie

- De interactie-editors zelf (stap 3), de feedback- en scoringskoppeling (stap 5), templates en
  printed variables (stap 6), en catalog, SSML-editor en PNP (stap 7).
- Slepen van objecten. Dat werkt wel met het toetsenbord (Alt+Shift+pijl) en via Structure;
  WCAG 2.5.7 is daarmee gedekt.
- Plakken van afbeeldingsdata. De productie leest `image/*` van het klembord en
  `data:`-/`http(s):`-bronnen naar Media; het prototype toont een plaatshouder.
