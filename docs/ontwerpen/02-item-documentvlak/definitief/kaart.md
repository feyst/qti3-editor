# Item-documentvlak (definitief) — kaart: waar zit elk element en attribuut (groepen A–L)

Basis: ADR 0019 (variant A met overnames uit B en C). Bouwspecificatie: [vlak.md](vlak.md).

Leeswijzer. Dit ontwerp gebruikt vier vaste plekken, en die gelden voor alles hieronder:

- **Pagina.** Je typt, en objecten (vragen, feedback, rubric) staan met hun kader op het vel.
  Met het toetsenbord werk je in blokken: Esc selecteert een blok, ↑/↓ gaat naar het volgende,
  Enter gaat erin, Alt+Shift+↑/↓ verplaatst, Shift+F10 opent het blokmenu (vlak.md §3).
- **Kantlijn (¶, Ctrl+Shift+8).** Per blok staat er een naam, zoals Word's "stijlgebied". Standaard
  uit, en per gebruiker onthouden.
  Klikken op die naam selecteert het blok.
- **Eigenschappen.** Bovenaan staat een kruimelpad naar alle ouders ("Item text › Table ›
  Row › Cell"). Er zijn twee tabs: *Properties* en *Accessibility (n)*. Onder Properties komen
  eerst de gewone velden, dan inklapbare secties: *Look and
  classes* en *Advanced*. Elk element heeft dezelfde secties (ADR 0008:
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
| `p`, `h1`–`h6` | Werkbalk *Paragraph style* (Normal text, Heading 1–3; Heading 4–6 via *Format › Paragraph style*). *Properties › Style*, met het echte niveau ("Heading 1 · written as h2"). Heading 1–3 schrijven standaard `h2`–`h4`. De item-instelling *Item properties › Top heading level* kiest "Heading 1 is h1"; bestaande koppen veranderen niet (ADR 0019 punt 6). |
| `pre`, `blockquote`, `address` | *Paragraph style*: Code block, Quote, Address |
| `blockquote/@cite` | *Properties › Advanced › Source address* (op Quote) |
| `hr` | *Insert › Horizontal line* |
| `div` | Ontstaat bij *Boxed note*, bij *Put side by side…* (`div.qti-layout-row` > `div.qti-layout-col*`) en via *Insert › Layout section* (section, article, aside, header, footer, nav en div) |
| `article`, `aside`, `section`, `header`, `footer`, `nav` | *Insert › Layout section ▸* (not in prototype). Op de kantlijn als "Section · aside" |
| `details` (`@open`) + `summary` | *Insert › Expandable section*: de summary-regel wordt automatisch aangemaakt. *Properties › Open by default* (not in prototype) |
| `figure` + `figcaption` | Picture-dialoog: *Add a caption below* (standaard aan). Ook *Properties › Caption* op een afbeelding |
| `role` op `h1` (ARIA-02) | *Accessibility › Role* toont op koppen alleen heading/tab/presentation, met een hulpregel |
| Geen interacties in `details`/`figure`/`blockquote` | *Insert question* is daar uitgeschakeld, met de reden in het menu ("Quotes, figures and expandable sections cannot hold questions."). Direct daaronder staat de actie ***Insert multiple choice after the quote*** (uit B). |

## B. Inline opmaak

| Element | Waar |
|---|---|
| `strong`, `em` | Werkbalk B, I; Ctrl+B/I; *Format › Bold / Italic*. ADR 0016: dit is de standaard. |
| `b`, `i` | *Format › Bold without emphasis (b) / Italic without emphasis (i)* en via Alt+Q. Gelezen `b`/`i` blijft ongewijzigd; bij plakken van buiten wordt het `strong`/`em`. |
| Keyword emphasis | *Format › Keyword emphasis* → `span.qti-keyword-emphasis`; iets anders dan Bold |
| Onderstrepen → `span.qti-underline` | Werkbalk U, Ctrl+U. Er is geen `u`-element; tooltip en statusbalk zeggen dat. |
| `sub`, `sup` | Werkbalk x₂, x²; *Format* |
| `code`, `kbd`, `samp`, `var`, `cite`, `dfn`, `abbr`, `acronym`, `q` (`@cite`), `small`, `big`, `tt`, `label` | *Format › More text styles ▸*, en via Alt+Q op naam. Verouderde (`acronym`, `big`, `tt`) staan onderaan, met "(old)" erbij. Bij lezen worden ze bewaard. **Geen `title` op `abbr`/`acronym`** (bestaat niet in de subset): de volledige vorm gaat via `aria-label` (Accessibility) of een catalog-kaart (stap 7). |
| `span` | Ontstaat bij klassen en taal op een stuk tekst. Kruimelpad "Styled text" / "Text in another language" |
| `br` | Shift+Enter |
| `a` (`@href`, `@type`) | Werkbalk link, Ctrl+K, dialoog met adres en type (not in prototype) |
| `bdi`, `bdo` (`@dir`, `@title`) | *Format › Text direction ▸ isolate (bdi) / override (bdo)*, *Properties › Direction* |
| `ruby`, `rb`, `rt`, `rtc`, `rp` | *Insert › Ruby text…*: dialoog "basistekst + uitspraak erboven"; `rp` wordt automatisch gezet (not in prototype) |

## C. Lijsten

| Element | Waar |
|---|---|
| `ul`, `ol`, `li` | Werkbalk opsomming/nummering, *Format › Lists* |
| Nummeringsstijl (`qti-list-style-type-*`, 50 waarden) | *Properties › List numbering* bij een lijst en *Format › List numbering…*: de gangbare 9 (1, 2, 3 / a, b, c / A, B, C / i, ii / I, II / disc / circle / square / none). Alle waarden staan in *All styles and classes…* onder "List numbering". |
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
| `img` `@alt` (verplicht) | De dialoog vraagt altijd om een beschrijving of *Decorative only* (`alt=""`). Zonder een van beide gaat hij niet dicht: het veld krijgt een rode rand met de melding wat wél mag. Er zijn drie toestanden (vlak.md §12): beschreven, decoratief, en **nog niet beschreven**. Die laatste ontstaat alleen bij plakken en wordt opgeslagen als `alt=""` + `data-qte-needs-description="true"`, met een **Error** die export blokkeert (ADR 0013). Herstel via de plakbalk *Describe the picture…*, F8, of *Accessibility › Description*. |
| `@width`, `@height` | *Properties › Width/Height*: alleen gehele getallen of `n%`; "220px" of "2.5" wordt geweigerd met uitleg |
| `@longdesc` | *Properties › More › Long description…* |
| `picture` + `source` (`@srcset`, `@type`, `@media`, `@sizes`) | *Properties › More › Other sizes (picture/source)…*. De editor maakt van `img` een `picture` met precies één `img` achteraan. |
| `img` alleen in een blok | Invoegen zet een afbeelding altijd in een `p` of `figure`; plakken wikkelt losse afbeeldingen in een `p` |
| `audio`, `video` (`@src`, `@controls`, `@autoplay`, `@loop`, `@muted`, `@preload`, `@crossorigin`, `@mediagroup`; video `@poster`, `@width`, `@height`) | *Insert › Audio or video…*, object op de pagina met een tabje. *Properties*: Controls (standaard aan), Start automatically, Loop, Muted, Preload, Poster, Width/Height. Schrijft `true`/`false`. |
| `track` (`@kind`, `@src`, `@srclang`, `@default`) | *Properties › Captions and subtitles*: lijst met *Add track…* (soort, bestand, taal, standaard). De naam in de lijst komt uit soort + taal ("Captions (nl)"). `@label` is het QTI-authoringlabel en staat onder *Advanced › Authoring label*, niet als zichtbare naam. |
| `object` + `param` | Alleen lezen en bewaren. *Properties* toont data/type en params bij een geopend item. Niet aangeboden bij invoegen (verouderd). |
| `aria-keyshorts` op lege elementen | Niet aangeboden, wel bewaard (ADR 0011) |

## F. Wiskunde

| Onderdeel | Waar |
|---|---|
| `m:math` | Alt+= (macOS ⌃=) of de werkbalk √x opent de dialoog *Insert equation*. Daarin: een lineair veld (`v = h/t`, `x^2`, `H_2O`, `sqrt(x)`, `->`) met live voorbeeld, de knoppen Power, Subscript, Fraction, Root, Arrow en Times (uit C), en *Read aloud as*. Enter voegt in; de cursor staat daarna na de formule. Enter op het object bewerkt het. |
| MathML-bron, LaTeX | In de dialoog: *Paste MathML or LaTeX, or edit the MathML source*. MathML wordt gecontroleerd (well-formed, root `math`); LaTeX (`\frac`, `\sqrt`, `^{}`, `_{}`, `\to`, `\times`) gaat via de lineaire notatie. |
| Uitspraak van een formule | *Read aloud as* → een omhullend `span role="math" aria-label`; `data-ssml` in stap 7. Geen eigen attribuut op `m:math` (ADR 0019 punt 5; de spike beslist). |
| Weergave inline/blok (`display`) | *Properties › Display* |
| Niet direct in `blockquote`/`figure`/`details`/`bdi`/`bdo`/`ruby`/`summary` | Daar voegt *Equation* in binnen een alinea, of hij is uitgeschakeld met de reden |
| Templatewaarden in formules (`math-variable`) | Stap 6. Het object krijgt dan een stippellijn onder de vervangen `mi`, met de naam van de variabele in de tooltip. |

## G. Interacties invoegen

| Onderdeel | Waar |
|---|---|
| Blokinteracties (18) en `qti-position-object-stage` | *Insert question ▾* / *Insert › Question* / Ctrl+Shift+M (meerkeuze) / *All question types…*. Komt na het huidige blok; een lege alinea wordt vervangen (geen lege extra's). De cursor gaat naar de **prompt**. Enter in de prompt gaat naar de eerste keuze; Enter in een keuze geeft de volgende of een nieuwe keuze; Enter op een lege laatste keuze verlaat de vraag (uit B). |
| Inline (`text-entry`, `inline-choice`, `end-attempt`, `custom`) | *Insert › Short answer in the text / Dropdown in the text*. Komt op de cursor in een zin, lijstitem of cel. |
| NEST-01 (geen interactie in een interactie) | In een prompt of keuze zijn de vraag-items in *Insert* uitgeschakeld, met de reden zichtbaar in het menu ("A question cannot contain another question…"). Het toetsenbordcommando meldt dezelfde reden in de statusbalk. |
| SHOW-02, RUBRIC-01 | Idem in feedback van een niet-adaptief item en in rubric blocks |
| SCOPE-01 (`qti-gap`, `qti-hottext`) | Niet als losse inline-elementen aangeboden. Ze bestaan alleen binnen hun eigen interactie (stap 3). |
| BIND-01 / IDREF-01 | Invoegen maakt de response-declaratie aan (*Properties › More options › Answer name*, met de hulpregel dat dit ook een ID is). Een element-`id` gelijk aan een answer name wordt **al tijdens het typen** gemeld in *Advanced › ID* (uit C). Verwijderen meldt dat de declaratie en de scoring mee verdwijnen; Ctrl+Z zet beide terug. |
| Verplaatsen | **Alt+Shift+↑/↓** op een geselecteerd blok of object, of vanuit de tekst (Word), met de melding "Moved up…" of "Already at the top." Ook *Edit › Move block up/down*, het blokmenu (Shift+F10) en knippen/plakken. Slepen aan het tabje komt later; het toetsenbord dekt WCAG 2.5.7. |

## H. Variabele inhoud in de tekst

| Element / attribuut | Waar |
|---|---|
| `qti-feedback-block` | *Insert › Feedback block…*: een object op de pagina met het tabje "Feedback · shown when the answer to question 2 is wrong" |
| `@outcome-identifier`, `@identifier`, `@show-hide` | *Properties*: "This text is [Shown only when… / Hidden only when…] · Question [n] · Condition [is answered wrong / right / not answered / Custom outcome value…]". De editor zet `FEEDBACK` en de identifier; met Show QTI names zie je ze. Custom geeft directe keuze van outcome en waarde (SHOW-01: alleen identifier-outcomes). |
| `qti-feedback-inline` | *Insert › Inline feedback*: inline object, zelfde paneel (stap 5) |
| `qti-template-block`, `qti-template-inline` (`@template-identifier`, `@identifier`, `@show-hide`) | *Insert › Template block / template inline*. Zelfde paneel, maar met een template-variabele (stap 6). |
| `qti-printed-variable` (alle 8 attributen) | *Insert › Printed variable*: inline object dat de naam toont ("{price}") en met *Show as* een voorbeeldwaarde. *Properties*: variabele (alleen outcome/template, PV-01), format, base, index, power-form, field, delimiter, mapping-indicator (stap 6). |
| Zichtbaarheid zien | **Show the page as** (keuzelijst boven het vel). De situaties volgen uit het item (uit C): Author (everything), Student · before answering, Student · question n answered wrong/right per feedbackvoorwaarde, en per rubric-rol (Scorer, Tutor…). **Geen Scorer zonder rubric.** Buiten Author verdwijnen de editorhulpen en gaat bewerken door. Een verborgen blok wordt één knopregel "Not shown in this situation: … Show everything". Er staat een vaste banner "Showing as: …" en de wissel wordt gemeld via `role=status`. *Show page as student with this answer* in Properties kiest de juiste situatie. |
| Opbouw `qti-content-body`, `qti-stylesheet*`, `qti-catalog-info?` | De tekst in het kader is de content body. *Properties › Stylesheets for this block*; catalog via *Accessibility* (stap 7). |
| Geen feedback/template/printed variable in `qti-prompt` | Die items zijn in een prompt uitgeschakeld, met de reden |

## I. Rubric blocks

| Element / attribuut | Waar |
|---|---|
| `qti-rubric-block` | *Insert › Instructions for a role (rubric)…*, alleen op het hoogste niveau. In een tabel, lijst of object is het item uitgeschakeld met de reden. |
| `@view` (lijst) | *Properties › Who sees it*: Author, Student, Invigilator, Scorer, Test constructor, Tutor (meer tegelijk mogelijk) |
| `@use` | *Properties › Purpose*: scoring, instructions, navigation, Own value (`ext:` wordt afgedwongen) |
| Template-content erin | *Insert › Template block / inline* werkt binnen de rubric; vragen niet (RUBRIC-01) |
| Zichtbaarheid | De situatie *Scorer* (alleen als er een rubric voor scorers is) toont ze. In studentsituaties worden ze één knopregel "Not shown in this situation: instructions for the scorer". |

## J. Gemeenschappelijke attributen

Op elk element via *Properties* en de tab *Accessibility (n)* (uit B; *n* telt wat gezet is). De vaste volgorde is: gewone velden → *Look and classes* →
*Advanced*; alles voor toegankelijkheid staat in de eigen tab.

| Attribuut | Waar |
|---|---|
| `lang` (en `xml:lang` bij lezen) | Gewoon veld **Language** bovenaan, zoals Word's taalinstelling, met de keuze *Unknown* (`lang=""`). Ook *Format › Language…*. ADR 0016: de editor schrijft **alleen `lang`**; `xml:lang` alleen op de 7 elementen zonder `lang` (o.a. het item en `qti-printed-variable`). Een gelezen `xml:lang` vervalt met een melding zodra je de taal wijzigt. Een verschil tussen beide geeft LANG-01. Een stuk tekst in een andere taal krijgt een stippellijn; de statusbalk toont de taal bij de cursor. |
| `dir` | **Direction** (Automatic / Left to right / Right to left) |
| `class` | *Look and classes*: ±14 gecureerde klassen per doel en element (Look, Alignment, Indent, Reading; in cellen ook verticale uitlijning), plus *Put side by side…*. *All styles and classes…* geeft alle tokens. Zie K. |
| `id` | *Advanced › ID*, met controle op uniek en op botsing met answer names (IDREF-01) |
| `label` (attribuut) | *Advanced › Authoring label* ("students never see it"). Bij gebruik zet de editor `tool-name`/`tool-version` op het item (LABEL-01). |
| `xml:base` | *Advanced › Base address* |
| `role` (74) | *Accessibility › Role*, een vaste lijst; beperkt op `h1` en `source` |
| `aria-*` (46) | *Accessibility*: Screen reader label (`aria-label`), Described by (`aria-describedby`, alleen bestaande id's) en *All ARIA attributes (46)…* met id-kiezers voor de IDREF(S)-attributen |
| `data-catalog-idref` | *Accessibility › Alternative content*: kiezer uit de catalog (stap 7) |
| `data-qti-suppress-tts` | *Accessibility › Do not read aloud* (normal / not by read-aloud / not by screen readers / not at all) |
| `data-ssml` en `ssml:*`-elementen | *Accessibility › Pronunciation › Spoken text…* (stap 7). Ingelezen SSML-elementen tonen een stippellijn met een tooltip. |
| `data-*` | *Advanced › Add data-… attribute*. De naam wordt gecontroleerd (EXT-01: `data-` + kleine letters). `data-qti-aria-*` en `data-qti-a11y-content-role` staan als suggesties. |

## K. Stijl: shared vocabulary en stylesheets

| Onderdeel | Waar |
|---|---|
| Aangeboden klassen (ADR 0019 punt 3) | **In Properties**: ±14 per doel en element. *Look*: Boxed `qti-well`, Border `qti-bordered`, Full width `qti-fullwidth`. *Alignment*: Left/Centre/Right/Justify `qti-align-*`, in cellen ook Top/Middle/Bottom `qti-valign-*`. *Indent first line*: `qti-text-indent-1/2/4`. *Reading*: Only for screen readers `qti-visually-hidden`, Hidden `qti-hidden`, Key word `qti-keyword-emphasis` (met de uitleg "keyword support"). **Elders**: Underline in de werkbalk; lijstnummering in *List numbering*; kolommen via *Put side by side…* (`qti-layout-row`/`-col*`). **Volledig**: *All styles and classes…*, alle 351 tokens uit de dekkingsmatrix, gegroepeerd per doel, met de gewone naam en daaronder de QTI-naam (uit B), doorzoekbaar. Daaronder *Own classes* uit de gekoppelde stylesheet. Alt+Q vindt elke klasse. |
| De twijfelachtige tokens (`doubt` in de matrix) | Staan alleen in de volledige lijst, gemarkeerd met "unclear in the spec — kept, never suggested". Patroonnotaties (`qti-layout-col-*`) zijn niet aan te vinken. Bij lezen blijven ze bewaard. |
| `qti-underline`, `qti-italic` | Via U-knop en Ctrl+U; plakken zet `u` hierin om |
| Layout (`qti-layout-row`, `-col*`, `-offset*`) | *Put side by side…* (2 of 3 kolommen: `col6`/`col4`); offsets en andere breedtes via de volledige lijst. Het vlak toont de kolommen naast elkaar. |
| `qti-stylesheet` (item) | *Format › Item stylesheets…* / *Item › Stylesheets…* / *Properties* van het item (niets geselecteerd). Lijst met href, type, media, title; *Link a CSS file…*, *Edit…*; vinkje *Apply on the page* (standaard aan, zodat het vlak toont wat de renderer toont). |
| `qti-stylesheet` op feedback/template/rubric/modal | *Properties › Stylesheets for this block* |

## L. XInclude

| Onderdeel | Waar |
|---|---|
| `xi:include` | *Insert › Shared fragment (XInclude)…*: kies bestand en fragment. Op de pagina een alleen-lezen object met het tabje "Shared from glossary.xml" en de knop *Open source*. Bewerken opent dat bestand in een eigen tab. Een niet-gevonden bron blijft bewaard en wordt een probleem. |

## Plakken (brief punt 5; ADR 0019 punt 4)

Altijd door de schema-parser (ProseMirror `parseDOM` + voorbewerking). Nooit vooraf vragen. De volledige omzettabel staat in [vlak.md §7](vlak.md); het uitvoerbare deel in [pastekit/schema.mjs](pastekit/schema.mjs), getest met [plak-corpus/](plak-corpus/) (Word Windows/macOS, Google Docs, webpagina), met de uitvoer XSD-geldig.

| Bron | Wat er gebeurt | Melding |
|---|---|---|
| `b`/`strong`/`font-weight ≥ 600` | `strong` (ADR 0016) | Changed: bold → strong |
| `i`/`em`/`font-style: italic` | `em` | Changed: italic → em |
| `u`, `ins`, `text-decoration: underline` (niet in een link) | `span.qti-underline` | Changed: underline → Underline style |
| `vertical-align: super/sub` (Google Docs) | `sup`/`sub` | Changed: raised/lowered text |
| Word `mso-list`-alinea's | `ul`/`ol`, genest per niveau (`1.`, `a)`, `i.` → `ol`) | Changed: Word list → list |
| Google Docs-wrapper `b#docs-internal-guid-*` | uitgepakt | — |
| `h1`–`h6` | één niveau lager: Heading 1 = `h2` | Changed: headings |
| `lang` ≠ itemtaal | `span lang` / `p lang` (gelijk aan de itemtaal: vervalt) | Kept: language nl |
| `s`, `strike`, `del`, `line-through` | opmaak vervalt; tekst en spaties blijven; **notitie op de alinea** in Properties met *Looks right* (uit C) | Removed: strike-through |
| `mark`, markering, kleur, fonts, `Mso*`, `o:p`, lege Word-alinea's | vervalt; tekst blijft | Removed: highlight / colours / fonts and sizes / Word styles |
| `img` | meegenomen; `alt` alleen als het een echte beschrijving is (nooit "Picture 1" of "…automatically generated") → anders "nog niet beschreven" | n picture(s) need a description + knop + Error |
| Links naar `file:` of bladwijzers | tekst | Removed: links to local files |
| `svg`, `iframe`, `canvas`, `object`, formuliervelden, `script`, `style` | vervalt | Removed: drawings / form fields |
| `abbr title` | tekst zonder `title` | — |
| Losse inline-inhoud tussen blokken | in een `p`; alleen-`br`-runs vervallen | — |
| In een keuze of prompt | alleen tekst, op één regel | Changed: several paragraphs → one line |

**De meldbalk** staat boven het vel (uit B), niet-modaal en met F6 bereikbaar. Hij toont "Pasted from Word: 12 paragraphs, 3 lists (5 items), 1 table. Changed 9 · Removed 9 · 1 picture needs a description · 1 note", met *Details* (Kept/Changed/Removed met aantallen), *Describe the picture…*, *Keep text only*, *Undo paste* en *OK*. Ctrl+Shift+V plakt alleen tekst.
