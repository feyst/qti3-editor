# Variant A — kaart: waar zit elk element en attribuut (groepen A–L)

Leeswijzer. Dit ontwerp gebruikt vier vaste plekken, en die gelden voor alles hieronder:

- **Pagina.** Je typt, en objecten (vragen, feedback, rubric) staan met hun kader op het vel.
- **Kantlijn (¶, Ctrl+Shift+8).** Per blok staat er een naam, zoals Word's "stijlgebied".
  Klikken op die naam selecteert het blok.
- **Eigenschappen.** Bovenaan staat een kruimelpad naar alle ouders ("Item text › Table ›
  Row › Cell"). Daaronder komen eerst de gewone velden, dan inklapbare secties: *Look and
  classes*, *Accessibility*, *Advanced*. Elk element heeft dezelfde secties (ADR 0008:
  één generiek control voor de gemeenschappelijke attributen).
- **Structure.** De volledige boom met element- en attribuutnamen; Enter springt terug naar
  de pagina.

Alt+Q vindt elk eigenschapveld en zet de focus erin. *View › Show QTI names* zet onder elk
veld de QTI-naam.

"Stap n" betekent dat de plek vastligt, maar dat het scherm in een latere stap wordt
uitgewerkt. Items met "(not in prototype)" zijn aanklikbaar en melden in de statusbalk waar
ze komen.

## A. Tekstblokken en structuur

| Element / attribuut | Waar |
|---|---|
| `p`, `h1`–`h6` | Werkbalk *Paragraph style* (Normal text, Heading 1–3; Heading 4–6 via *Format › Paragraph style*). *Properties › Style*. Opmerking: "Heading 1" schrijft `h2` als het item een titel heeft. Dat is een voorstel; zie de rationale. |
| `pre`, `blockquote`, `address` | *Paragraph style*: Code block, Quote, Address |
| `blockquote/@cite` | *Properties › Advanced › Source address* (op Quote) |
| `hr` | *Insert › Horizontal line* |
| `div` | Ontstaat bij *Boxed note* en bij layout. *Insert › Layout section* (section, article, aside, header, footer, nav en div) |
| `article`, `aside`, `section`, `header`, `footer`, `nav` | *Insert › Layout section ▸* (not in prototype). Op de kantlijn als "Section · aside" |
| `details` (`@open`) + `summary` | *Insert › Expandable section*: de summary-regel wordt automatisch aangemaakt. *Properties › Open by default* (not in prototype) |
| `figure` + `figcaption` | Picture-dialoog: *Add a caption below* (standaard aan). Ook *Properties › Caption* op een afbeelding |
| `role` op `h1` (ARIA-02) | *Properties › Accessibility › Role* toont op koppen alleen heading/tab/presentation, met een hulpregel |
| Geen interacties in `details`/`figure`/`blockquote` | *Insert question* is daar uitgeschakeld, met de reden in het menu ("Quotes, figures and expandable sections cannot hold questions. Put it after the quote.") |

## B. Inline opmaak

| Element | Waar |
|---|---|
| `b`, `i` (en `strong`, `em` bij plakken) | Werkbalk B, I; Ctrl+B/I; *Format* |
| Onderstrepen → `span.qti-underline` | Werkbalk U, Ctrl+U. Er is geen `u`-element; tooltip en statusbalk zeggen dat. |
| `sub`, `sup` | Werkbalk x₂, x²; *Format* |
| `code`, `kbd`, `samp`, `var`, `cite`, `dfn`, `abbr`, `acronym`, `q` (`@cite`), `small`, `big`, `tt`, `label` | *Format › More text styles ▸*, en via Alt+Q op naam. Verouderde (`acronym`, `big`, `tt`) staan onderaan, met "(old)" erbij. Bij lezen blijven ze bewaard. |
| `span` | Ontstaat bij klassen en taal op een stuk tekst. Kruimelpad "Styled text" / "Text in another language" |
| `br` | Shift+Enter |
| `a` (`@href`, `@type`) | Werkbalk link, Ctrl+K, dialoog met adres en type (not in prototype) |
| `bdi`, `bdo` (`@dir`, `@title`) | *Format › Text direction ▸ isolate (bdi) / override (bdo)*, *Properties › Direction* |
| `ruby`, `rb`, `rt`, `rtc`, `rp` | *Insert › Ruby text…*: dialoog "basistekst + uitspraak erboven"; `rp` wordt automatisch gezet (not in prototype) |

## C. Lijsten

| Element | Waar |
|---|---|
| `ul`, `ol`, `li` | Werkbalk opsomming/nummering, *Format › Lists* |
| Nummeringsstijl (`qti-list-style-type-*`, 50 waarden) | *Format › List numbering ▸* toont de gangbare 8 (a, b, c / A, B, C / i, ii / I, II / 1, 2 / disc, circle, square). Alle 50 staan in *Styles and classes…* onder "List numbering". |
| `dl`, `dt`, `dd` | *Paragraph style › Definition list* (term / description), op de kantlijn "Definition list" (not in prototype) |

## D. Tabellen

| Element / attribuut | Waar |
|---|---|
| `table` | Werkbalk tabel: rasterkiezer met pijltjes + Enter, "First row is a header" staat standaard aan |
| `caption` | Lege plaatshouder "Table caption (recommended)" boven de tabel. *Properties › Table › Caption*. Een lege caption wordt niet geschreven. |
| `thead` / `tbody` / `tfoot` | *Properties › Table › Headers*: Header row, First column (`th scope=row`), Total row (`tfoot`, altijd achteraan, ADR 0006) |
| `col`, `colgroup` (`@span`) | *Properties › Table › Column groups…* (not in prototype) |
| `table/@summary` | *Properties › Table › Summary*, met de hulpregel "old attribute; prefer a caption" |
| `th`/`td`: `@scope` | *Properties › Cell › Header for* (column, row, column group, row group). Kiezen maakt van een `td` een `th`. |
| `@colspan`, `@rowspan` | *Properties › Cell › Merge with next cell / with cell below* |
| `@align`, `@valign` | *Properties › Cell › Align / Vertical* (alle waarden, ook `char` en `baseline`) |
| `@abbr`, `@axis`, `@headers` | *Properties › Cell › Short name, Headers (IDs)*. Headers wijzen naar bestaande `id`'s (lijstkiezer); een onbekende id wordt een probleem. |
| Interacties in cellen | Toegestaan: *Insert › Short answer in the text* werkt in een cel. Tab springt naar de volgende cel; Tab in de laatste cel voegt een rij toe. |

## E. Media

| Element / attribuut | Waar |
|---|---|
| `img` `@src` | Picture-dialoog: kies uit de pakketmedia of van de computer (wordt naar *Media* gekopieerd). *Properties › File*. |
| `img` `@alt` (verplicht) | De dialoog vraagt altijd om een beschrijving of *Decorative only* (`alt=""`). Zonder een van beide gaat hij niet dicht: het veld krijgt een rode rand met de melding wat wél mag. Bij plakken zonder alt volgt een waarschuwing in de problemenlijst en een knop *Describe the picture…* in het plakrapport. |
| `@width`, `@height` | *Properties › Width/Height*: alleen gehele getallen of `n%`; "220px" of "2.5" wordt geweigerd met uitleg |
| `@longdesc` | *Properties › More › Long description…* |
| `picture` + `source` (`@srcset`, `@type`, `@media`, `@sizes`) | *Properties › More › Other sizes (picture/source)…*. De editor maakt van `img` een `picture` met precies één `img` achteraan. |
| `img` alleen in een blok | Invoegen zet een afbeelding altijd in een `p` of `figure`; plakken wikkelt losse afbeeldingen in een `p` |
| `audio`, `video` (`@src`, `@controls`, `@autoplay`, `@loop`, `@muted`, `@preload`, `@crossorigin`, `@mediagroup`; video `@poster`, `@width`, `@height`) | *Insert › Audio or video…*, object op de pagina met een tabje. *Properties*: Controls (standaard aan), Start automatically, Loop, Muted, Preload, Poster, Width/Height. Schrijft `true`/`false`. |
| `track` (`@kind`, `@src`, `@srclang`, `@default`, `@label`) | *Properties › Captions and subtitles*: lijst met *Add track…* (soort, bestand, taal, standaard) |
| `object` + `param` | Alleen lezen en bewaren. *Properties* toont data/type en params bij een geopend item. Niet aangeboden bij invoegen (verouderd). |
| `aria-keyshorts` op lege elementen | Niet aangeboden, wel bewaard (ADR 0011) |

## F. Wiskunde

| Onderdeel | Waar |
|---|---|
| `m:math` | Alt+= of de werkbalk √x opent een invoerveld zoals in Word: lineaire notatie (`v = h/t`, `x^2`, `sqrt(x)`) met live voorbeeld. Het resultaat is een inline object. Enter op het object of *Properties › Edit…* bewerkt het. |
| MathML-bron | *Edit MathML…* in het invoerveld (not in prototype) |
| Weergave inline/blok (`display`) | *Properties › Display* |
| Niet direct in `blockquote`/`figure`/`details`/`bdi`/`bdo`/`ruby`/`summary` | Daar voegt *Equation* in binnen een alinea, of hij is uitgeschakeld met de reden |
| Templatewaarden in formules (`math-variable`) | Stap 6. Het object krijgt dan een stippellijn onder de vervangen `mi`, met de naam van de variabele in de tooltip. |

## G. Interacties invoegen

| Onderdeel | Waar |
|---|---|
| Blokinteracties (18) en `qti-position-object-stage` | *Insert question ▾* / *Insert › Question* / Ctrl+Shift+M (meerkeuze) / *All question types…*. Komt na het huidige blok; een lege alinea wordt vervangen (geen lege extra's). |
| Inline (`text-entry`, `inline-choice`, `end-attempt`, `custom`) | *Insert › Short answer in the text / Dropdown in the text*. Komt op de cursor in een zin, lijstitem of cel. |
| NEST-01 (geen interactie in een interactie) | In een prompt of keuze zijn de vraag-items in *Insert* uitgeschakeld, met de reden zichtbaar in het menu ("A question cannot contain another question…"). Het toetsenbordcommando meldt dezelfde reden in de statusbalk. |
| SHOW-02, RUBRIC-01 | Idem in feedback van een niet-adaptief item en in rubric blocks |
| SCOPE-01 (`qti-gap`, `qti-hottext`) | Niet als losse inline-elementen aangeboden. Ze bestaan alleen binnen hun eigen interactie (stap 3). |
| BIND-01 / IDREF-01 | Invoegen maakt de response-declaratie aan (*Properties › More options › Answer name*, met de hulpregel dat dit ook een ID is). Een element-`id` die al een answer name is, wordt geweigerd in *Advanced › ID*. Verwijderen meldt dat de declaratie en de scoring mee verdwijnen, en dat Ctrl+Z beide terugzet. |
| Verplaatsen | Een geselecteerd object knippen en plakken, of slepen aan het tabje (not in prototype). In *Structure* met Alt+↑/↓ (not in prototype). |

## H. Variabele inhoud in de tekst

| Element / attribuut | Waar |
|---|---|
| `qti-feedback-block` | *Insert › Feedback block…*: een object op de pagina met het tabje "Feedback · shown when the answer to question 2 is wrong" |
| `@outcome-identifier`, `@identifier`, `@show-hide` | *Properties*: "This text is [Shown only when… / Hidden only when…] · Question [n] · Condition [is answered wrong / right / not answered / Custom outcome value…]". De editor zet `FEEDBACK` en de identifier; met Show QTI names zie je ze. Custom geeft directe keuze van outcome en waarde (SHOW-01: alleen identifier-outcomes). |
| `qti-feedback-inline` | *Insert › Inline feedback*: inline object, zelfde paneel (stap 5) |
| `qti-template-block`, `qti-template-inline` (`@template-identifier`, `@identifier`, `@show-hide`) | *Insert › Template block / template inline*. Zelfde paneel, maar met een template-variabele (stap 6). |
| `qti-printed-variable` (alle 8 attributen) | *Insert › Printed variable*: inline object dat de naam toont ("{price}") en met *Show as* een voorbeeldwaarde. *Properties*: variabele (alleen outcome/template, PV-01), format, base, index, power-form, field, delimiter, mapping-indicator (stap 6). |
| Zichtbaarheid zien | **Show the page as**, de balk boven het vel: Author (all) / Student · not answered / Student · wrong / Student · right / Scorer. Verborgen blokken laten een amberkleurige streep achter ("Feedback hidden here: shown when…"), en de kantlijn zegt "Hidden here". Een knop in *Properties* ("Show page as student with this answer") zet de juiste stand. |
| Opbouw `qti-content-body`, `qti-stylesheet*`, `qti-catalog-info?` | De tekst in het kader is de content body. *Properties › Stylesheets for this block*; catalog via *Accessibility* (stap 7). |
| Geen feedback/template/printed variable in `qti-prompt` | Die items zijn in een prompt uitgeschakeld, met de reden |

## I. Rubric blocks

| Element / attribuut | Waar |
|---|---|
| `qti-rubric-block` | *Insert › Instructions for a role (rubric)…*, alleen op het hoogste niveau. In een tabel, lijst of object is het item uitgeschakeld met de reden. |
| `@view` (lijst) | *Properties › Who sees it*: Author, Student, Invigilator, Scorer, Test constructor, Tutor (meer tegelijk mogelijk) |
| `@use` | *Properties › Purpose*: scoring, instructions, navigation, Own value (`ext:` wordt afgedwongen) |
| Template-content erin | *Insert › Template block / inline* werkt binnen de rubric; vragen niet (RUBRIC-01) |
| Zichtbaarheid | *Show as › Scorer* toont rubrics voor scorers; in de studentstanden staan ze als streep "only the scorer sees them" |

## J. Gemeenschappelijke attributen

Op elk element via *Properties*. De vaste volgorde is: gewone velden → *Look and classes* →
*Accessibility* → *Advanced*.

| Attribuut | Waar |
|---|---|
| `lang` (en `xml:lang` bij lezen) | Gewoon veld **Language** bovenaan, zoals Word's taalinstelling. Ook *Format › Language…*. Schrijft `lang` (de voorkeursvorm); `xml:lang` alleen op het item. Een stuk tekst in een andere taal krijgt een dunne stippellijn eronder; de statusbalk toont de taal bij de cursor. |
| `dir` | **Direction** (Automatic / Left to right / Right to left) |
| `class` | *Look and classes*: gegroepeerde vinkjes in gewone taal (Boxed, Border, Alignment, Key word, Only for screen readers, Hidden). *All styles and classes…*: doorzoekbare lijst met alle tokens per groep. *Own classes* voor klassen uit het item-stylesheet. |
| `id` | *Advanced › ID*, met controle op uniek en op botsing met answer names (IDREF-01) |
| `label` (attribuut) | *Advanced › Authoring label* ("students never see it"). Bij gebruik zet de editor `tool-name`/`tool-version` op het item (LABEL-01). |
| `xml:base` | *Advanced › Base address* |
| `role` (74) | *Accessibility › Role*, een vaste lijst; beperkt op `h1` en `source` |
| `aria-*` (46) | *Accessibility*: Screen reader label (`aria-label`), Described by (`aria-describedby`, alleen bestaande id's) en *All ARIA attributes (46)…* met id-kiezers voor de IDREF(S)-attributen |
| `data-catalog-idref` | *Advanced › Alternative content*: kiezer uit de catalog (stap 7) |
| `data-qti-suppress-tts` | *Accessibility › Do not read aloud* (normal / not by read-aloud / not by screen readers / not at all) |
| `data-ssml` en `ssml:*`-elementen | *Accessibility › Pronunciation › Spoken text…* (stap 7). Ingelezen SSML-elementen tonen een stippellijn met een tooltip. |
| `data-*` | *Advanced › Add data-… attribute*. De naam wordt gecontroleerd (EXT-01: `data-` + kleine letters). `data-qti-aria-*` en `data-qti-a11y-content-role` staan als suggesties. |

## K. Stijl: shared vocabulary en stylesheets

| Onderdeel | Waar |
|---|---|
| Aangeboden klassen (ontwerpkeuze) | **Laag 1**: 11 vinkjes in gewone taal in *Properties › Look and classes*, met effect op de pagina. **Laag 2**: *Paragraph style*-presets (Boxed note = `p.qti-well`) en *List numbering*. **Laag 3**: *All styles and classes…*, alle ±350 tokens in 9 groepen, doorzoekbaar op gewone naam en op klassenaam. |
| De 21 twijfelachtige tokens | Staan in laag 3, gemarkeerd met "(unclear in spec — kept, not suggested)". Ze komen niet in laag 1 of 2. Bij lezen blijven ze bewaard. |
| `qti-underline`, `qti-italic` | Via U-knop en Ctrl+U; plakken zet `u` hierin om |
| Layout (`qti-layout-row`, `-col*`, `-offset*`) | Laag 3, groep "Columns (layout grid)". Een voorbeeldweergave in het vlak toont de kolommen. |
| `qti-stylesheet` (item) | *Format › Item stylesheets…* / *Item › Stylesheets…* / *Properties* van het item (niets geselecteerd). Lijst met href, type, media, title; *Link a CSS file…*, *Edit…*; vinkje *Apply on the page* (standaard aan, zodat het vlak toont wat de renderer toont). |
| `qti-stylesheet` op feedback/template/rubric/modal | *Properties › Stylesheets for this block* |

## L. XInclude

| Onderdeel | Waar |
|---|---|
| `xi:include` | *Insert › Shared fragment (XInclude)…*: kies bestand en fragment. Op de pagina een alleen-lezen object met het tabje "Shared from glossary.xml" en de knop *Open source*. Bewerken opent dat bestand in een eigen tab. Een niet-gevonden bron blijft bewaard en wordt een probleem. |

## Plakken (brief punt 5)

| Bron-element | Wat er gebeurt | Melding |
|---|---|---|
| `p`, koppen, lijsten, tabellen, `b`/`strong`, `i`/`em`, sub/sup, links, `br` | Blijft (`h1` → Heading 1 = `h2`, `strong` → `b`, `em` → `i`) | "Kept: …" |
| `u`, `ins`, `text-decoration: underline` | → `span.qti-underline` | "Changed: underline → Underline style" |
| `s`, `strike`, `del` | Opmaak vervalt, tekst blijft | "Removed: strikethrough (text kept)" |
| `mark`, markering | Opmaak vervalt, tekst blijft | "Removed: highlight" |
| `font`, inline `style` (kleur, lettertype, marges), Word-klassen (`Mso*`), `o:p` | Vervalt | "Removed: fonts, colours and spacing, Word styles" |
| `lang` op Word-spans | Blijft als `span lang` | "Language marked: nl" |
| `img` | Gekopieerd naar Media; zonder bruikbare alt → `needs-alt` | "1 picture needs a description" + knop + probleem |
| `svg`, `iframe`, `canvas`, formulierelementen, `script`, `style` | Vervalt | "Removed: drawing (SVG), …" |
| Losse tekst of inline op het hoogste niveau | Wordt in een `p` gezet | — |
| In een keuze of prompt | Alleen tekst, op één regel | "Changed: several paragraphs → one line" |

Het rapport staat als balk direct onder het geplakte, met *Keep text only*, *Undo paste* en
*OK*. Ctrl+Shift+V plakt alleen tekst.
