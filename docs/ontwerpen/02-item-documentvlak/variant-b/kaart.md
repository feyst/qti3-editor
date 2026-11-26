# Kaart — item-documentvlak, variant B ("Word met weergave voor beoordeling")

Per groep A–L uit [spec-brief.md](../spec-brief.md) staat hier waar elk element en attribuut in
de UI zit. Schil, menu's en sneltoetsen komen uit
`../01-applicatieschil/definitief/schil.md`.

**Vaste plekken**

| Afkorting | Betekenis |
|---|---|
| **Page** | Het vel. Typen, selecteren, objecten met een tabje. |
| **Werkbalk** | Alineastijl, B, I, U, lijst, ¶, Picture, Table, Equation, *Insert question ▾*. |
| **Contextgroep** | De vaste plek in de werkbalk. Toont de hoofdacties van de selectie: tabel, vraag, feedback, afbeelding. |
| **Props** | Eigenschappenpaneel met kruimelpad. Elk voorouder-element is aan te klikken en krijgt dan zijn eigen attributen. |
| **Props › S&L** | Sectie *Style and language*: classes, taal, richting. |
| **Props › A11y** | Sectie *Accessibility*: screen-reader label, role, read aloud. |
| **Props › More** | Sectie *More options*: id, label, xml:base, data-*. |
| **¶** | *View › Show formatting marks* (`Ctrl+Shift+8`). Toont het element, de klasse en de taal in de kantlijn, en ¶ aan het eind van een blok. |
| **Show** | De keuzelijst in de statusbalk (en *View › Show content as*): All content · Student before answering · answer right · answer wrong · Scorer, plus de andere rubric-views in *More*. |
| **Structure** | De weergave Structure: de inhoudsboom van `qti-item-body`. |

**Twee regels voor de volledigheid**

1. Wat het vel niet zelf aanbiedt, is altijd te zetten via **Props** op het geselecteerde
   element (ADR 0008: één generiek control voor groep J). Een element dat de editor niet kent
   maar dat geldig is, blijft als "Kept as is"-blok staan (lossless).
2. Alt+Q vindt elke rij hieronder, op de gewone naam en op de QTI-naam.

## A. Tekstblokken en structuur

| Element / attribuut | Waar |
|---|---|
| `p` | Typen. `Enter` maakt altijd een nieuwe `p`, nooit losse tekst in het item body. Werkbalk *Normal text*. |
| `h1`–`h6` | Werkbalk *Heading* (h2) en *Subheading* (h3); h1, h4–h6 via *Format › Paragraph style › More levels*. h1 is voor de itemtitel. `role` op h1 biedt alleen heading/tab/presentation aan (ARIA-02). |
| `pre` | *Code block* (werkbalk, *Format › Paragraph style*) |
| `blockquote`, `@cite` | *Quote*; `cite` in Props › More |
| `address` | *Format › Paragraph style › Address* |
| `hr` | *Insert › Horizontal line* |
| `div` | *Insert › Structure › Group (div)*: omsluit de geselecteerde blokken; mag vragen bevatten |
| `article`, `aside`, `section`, `header`, `footer`, `nav` | *Insert › Structure › Section / article / aside…*: een keuzelijst met het soort. Op het vel een omlijning met tabje ("Section"); in ¶ de tagnaam. |
| `details` + verplicht `summary`, `@open` | *Insert › Structure › Collapsible*: de eerste regel is de samenvatting (kan niet weg); *Open by default* in Props. Vragen erin worden geweigerd (zie G). |
| `figure`, `figcaption` | Ontstaat vanzelf bij *Picture* (afbeelding mag niet los in het item body). *Caption under the picture* in Props of de contextgroep. Ook om een tabel of formule: *Format › Wrap in figure*. |

## B. Inline opmaak

| Element / attribuut | Waar |
|---|---|
| `b`, `i` | `Ctrl+B`, `Ctrl+I`, werkbalk |
| `strong`, `em` | *Format › Text style › Strong / Emphasis* (betekenis), naast B/I (opmaak). Plakken bewaart wat de bron had. |
| Onderstrepen | `Ctrl+U` en de werkbalk-U schrijven `span class="qti-underline"`; de tooltip zegt dat. Er is geen `u` in QTI. |
| `sub`, `sup` | *Format › Subscript / Superscript* (desktop `Ctrl+=` / `Ctrl+Shift+=` zoals Word; op het web geen sneltoets, want daar is Ctrl+= zoomen) |
| `small`, `code`, `kbd`, `samp`, `var`, `cite`, `dfn`, `q` (`@cite`) | *Format › Text style ›* |
| `abbr`, `acronym` | *Format › Text style › Abbreviation…* (vraagt de volledige tekst). `acronym` wordt bewaard en getoond, maar niet aangeboden. |
| `big`, `tt` | Niet aangeboden (verouderd). Bij openen bewaard en in Props als "big (old)" getoond, met *Convert to class*. |
| `span` | Ontstaat bij klassen en taal op een selectie (*Format › Style classes…*, *Language…* met tekst geselecteerd) |
| `br` | `Shift+Enter` |
| `label` (HTML-element) | *Format › Text style › Label*. Staat in Props als "Label (text element)", apart van het attribuut "Author label" in More (valkuil 4). |
| `a`, `@href` (verplicht), `@type` | *Insert › Link…* (`Ctrl+K`): URL is verplicht, type in Props |
| `bdi` | *Format › Text style › Text direction override… › Isolate* |
| `bdo`, `@dir`, `@title` | *Text direction override… › Force left-to-right / right-to-left* |
| `ruby`, `rb`, `rt`, `rtc`, `rp` | *Format › Text style › Ruby annotation…*: een dialoog met basis en annotatie. `rp` wordt automatisch toegevoegd; `rtc` via *More*. |

## C. Lijsten

| Element / attribuut | Waar |
|---|---|
| `ul`, `ol`, `li` | Werkbalk (lijst), *Paragraph style › Bulleted / Numbered list*. `Tab` en `Shift+Tab` laten een item inspringen of terugspringen (geneste lijst). |
| Nummeringsstijl | Props van de lijst › S&L › klassen `qti-list-style-type-*`. De klassenkiezer toont ze als "1, 2, 3", "a, b, c", "I, II, III", "No markers" (+ alle 50 onder *All classes*). `ol` heeft geen start/type. |
| `dl`, `dt`, `dd` | *Insert › Structure › Definition list*; `Tab` wisselt tussen term en beschrijving |

## D. Tabellen

| Element / attribuut | Waar |
|---|---|
| `table` | *Insert › Table…* (rijen, kolommen, *First row is a header row*, *Caption*) en de werkbalk |
| `@summary` | Props van de tabel › *Summary* |
| `caption` | Contextgroep *Caption*, Props |
| `thead`, `tbody`, `tfoot` | Contextgroep *Header row*; Props *Footer row*. `tfoot` wordt **achteraan** geschreven (3.0.1, ADR 0006); `tbody` en losse `tr` mengen nooit. |
| `colgroup`, `col`, `@span` | Props van de tabel › *Column groups…* |
| `tr`, `th`, `td` | Contextgroep *+ Row*, *+ Column*; Props van de cel › *Kind* (data/header cell) |
| `@scope` | Props van de cel › *Header for* (column / row / column group / row group). Een kopcel in thead krijgt automatisch `scope="col"`. |
| `@headers` | Props › More › *Header cells…*: een lijst om kopcellen te kiezen. De id's maakt de editor zelf (IDREF-01). |
| `@abbr`, `@axis` | Props › More |
| `@rowspan`, `@colspan` | Props van de cel › *Spans columns / rows*; *Merge cells* in het contextmenu |
| `@align`, `@valign` | Props van de cel › More (of de klassen `qti-align-*`/`qti-valign-*`; de klassenkiezer stelt die voor) |
| Interacties in een cel | Gewoon invoegen met de cursor in de cel (prototype: meerkeuze en text entry) |

## E. Media

| Element / attribuut | Waar |
|---|---|
| `img`, `@src` | *Insert › Picture…*: uit het pakket of van de computer (wordt toegevoegd aan *Package › Media*) |
| `@alt` (verplicht) | In de dialoog *Description*; *Insert* blijft uitgeschakeld tot er een beschrijving is of *Decorative* is aangevinkt (`alt=""`). Ook in Props. |
| `@longdesc` | Props › *Sources and long description…* |
| `@width`, `@height` | Props: invoer als "360" of "50%"; geen px of decimalen (wordt bij typen gecontroleerd) |
| `picture`, `source` (`@src`, `@srcset`, `@type`, `@media`, `@sizes`) | Props van de afbeelding › *Sources…*: maakt er een `picture` van, met bronnen boven de `img` |
| `audio`, `video` (`@src`, `@crossorigin`, `@preload`, `@autoplay`, `@loop`, `@muted`, `@controls`, `@mediagroup`; video ook `@poster`, `@width`, `@height`) | *Insert › Audio or video…*; Props: *Show controls*, *Start automatically*, *Repeat*, *Start muted*, *Load* (none/metadata/auto), *Poster picture*, *Size*. More: crossorigin, mediagroup. Schrijft `true`/`false`. |
| `track` (`@kind`, `@src`, `@srclang`, `@default`) | Props van de video of audio › *Captions and descriptions*: rijen met bestand (.vtt), soort (subtitles/captions/descriptions/chapters/metadata), taal en default |
| `object` (`@data`, `@type`, `@width`, `@height`) + `param` (`@name`, `@value`, `@valuetype`, `@type`) | Niet aangeboden voor nieuw werk (verouderd voor afbeeldingen). Bij openen bewaard als "Embedded object" met Props voor data, type, maten en een parametertabel. |
| `aria-keyshorts` | Niet aangeboden; bij openen bewaard (ADR 0011) |

## F. Wiskunde

| Element | Waar |
|---|---|
| `m:math` | *Insert › Equation* (`Alt+=`), werkbalk √x. Een vergelijkingsvak met **lineaire invoer** (`x^2`, `a/b`, `sqrt(x)`, `H_2O`, `->`) en een live voorbeeld; `Enter` voegt MathML in. Dubbelklik bewerkt. Props › *Edit MathML source…* toont de MathML als tekst, gevalideerd. Inline in een zin, of als eigen alinea (display). |
| Waar het niet mag | Direct in quote, figure, details, bdi, bdo, ruby en summary: het vak plaatst de formule dan in een `p` binnen dat element en meldt dat. |
| `math-variable` (templatewaarden) | Stap 6: in Show met een voorbeeldwaarde worden de `mi`'s van templatevariabelen vervangen; in All content krijgen ze een onderstreping. |

## G. Interacties invoegen

| Onderdeel | Waar |
|---|---|
| Blokinteracties (18 + `qti-position-object-stage`) | *Insert question ▾*, *Insert › Question ›*, *All question types…*. Ze komen na het blok waarin de cursor staat. Staat de cursor in een element dat geen vragen toelaat (quote, figure, details, feedback, rubric), dan komt de vraag erna, met een melding ("after the quote — a question cannot be inside it"). In een cel, `li`, `div` of sectie mag het. |
| Inline-interacties (text entry, inline choice, end attempt, custom) | Op de cursorplek in een zin. Staat de cursor op het hoogste niveau, dan maakt de editor eerst een `p`. |
| NEST-01, SHOW-02, RUBRIC-01 | Invoegen in een prompt, keuze, feedback of rubric wordt geweigerd, met de regel erbij (getest in het prototype) |
| SCOPE-01 (`qti-gap`, `qti-hottext`) | Niet los aanbieden: alleen binnen hun eigen interactie (stap 3) |
| BIND-01 | Invoegen maakt `RESPONSE`, `RESPONSE_2`, … aan |
| Verwijderen | Vraagt of de declaratie en scoring mee moeten (stap 3/4) |
| IDREF-01 | Een `id` gelijk aan een response-identifier wordt geweigerd in Props › More |

## H. Variabele inhoud

| Element / attribuut | Waar |
|---|---|
| `qti-feedback-block` | *Insert › Feedback › Feedback block*. Een kader met een dubbele linkerlijn en het tabje "Feedback · shown when Question 1 is answered wrong". |
| `@outcome-identifier`, `@identifier`, `@show-hide` | Props › *When is this shown?*: *Show only when / Hide when* · *Question* · *Answer is* (wrong/right/not given). De QTI-namen staan eronder (`outcome-identifier="FEEDBACK"`, `identifier="Q1_WRONG"`). Experts kiezen in *More* elke outcome (base-type identifier) en waarde (SHOW-01). |
| `qti-content-body` (+ `qti-stylesheet*`, `qti-catalog-info?`) | De tekst in het kader is de content body. Stylesheets en catalog van het blok staan in Props › More en op de tab Accessibility. |
| `qti-feedback-inline` | *Insert › Feedback › Inline feedback*: hetzelfde, in een zin, als een onderstreept fragment met een tabje bij hover. Mag geen feedback-blok bevatten. |
| `qti-template-block`, `qti-template-inline` (`@template-identifier`, `@identifier`, `@show-hide`) | *Insert › Template content ›*. Dezelfde vorm als feedback; de voorwaarde verwijst naar een template-variabele (stap 6). Geen vragen erin (SHOW-02). |
| `qti-printed-variable` (`@identifier`, `@format`, `@base`, `@index`, `@power-form`, `@field`, `@delimiter`, `@mapping-indicator`) | *Insert › Template content › Printed variable*: een chip `{a}`. Props: variabele (alleen outcomes en templates, PV-01), formaat (voorbeelden "%.2f", "%i"), en *More* voor base, index (alleen bij ordered), field (alleen bij record), power form, delimiter, mapping indicator. In Show met een voorbeeldwaarde ingevuld. |
| Zichtbaarheid tonen | **Show** in de statusbalk. In een studentweergave krimpen verborgen blokken tot één regel ("Feedback hidden in this view (shown when …)"), zodat de auteur ze nooit kwijt is. Tijdens Show is bewerken gepauzeerd. |
| In `qti-prompt` geen feedback, template of printed variable | Die invoegopdrachten zijn uitgeschakeld met de cursor in een prompt; in een keuze mag het |

## I. Rubric blocks

| Element / attribuut | Waar |
|---|---|
| `qti-rubric-block` | *Insert › Instructions for a role…*. Komt altijd direct in het item body (aan het eind, of na het blok op het hoogste niveau), met een melding als de cursor in een tabel of groep stond. |
| `@view` (lijst) | Props › *Who sees this?*: vinkjes Author, Student, Invigilator, Scorer, Test constructor, Tutor. Het tabje noemt ze ("Instructions · visible for: scorer"). |
| `@use` | Props › *Purpose*: Scoring / Instructions / Navigation / Other (`ext:` wordt verplicht voorgevuld) |
| `qti-content-body`, `qti-stylesheet*`, `qti-catalog-info?` | Zoals bij feedback |
| Template-content in een rubric | Toegestaan; vragen niet (RUBRIC-01), geneste rubrics niet |
| Zichtbaarheid per rol | **Show** › *Scorer* (en de andere rollen via *More*). In studentweergaven krimpt de rubric tot één regel. |

## J. Gemeenschappelijke attributen

Deze staan in Props op **elk** geselecteerd element, ook op voorouders via het kruimelpad
(*Item text › Table › Row › Cell › Paragraph*). Op objecten (vragen) staan ze in hun eigen
Props › More (stap 3).

| Attribuut | Waar | Opmerking |
|---|---|---|
| `id` | Props › More › *Anchor name* | Uniek; botsing met een response-identifier wordt geweigerd (IDREF-01) |
| `class` | Props › S&L › *Style classes* (chips + *Add…*) · *Format › Style classes…* | Zie K |
| `lang` + `xml:lang` | Props › S&L › *Language* · *Format › Language…* · statusbalk (taal bij de cursor) | Schrijft beide gelijk; *Other (code)…* voor elke BCP 47-code; "Unknown" schrijft `lang=""` |
| `dir` | Props › S&L › *Direction* (Automatic / LTR / RTL) · *Format › Text direction…* | |
| `label` | Props › More › *Author label* ("not shown to students") | Zet automatisch tool-name/-version op het item (LABEL-01) |
| `xml:base` | Props › More › *Base path* | Alleen op elementen die het hebben |
| `role` | Props › A11y › *Role*: de 74 waarden, gegroepeerd; op h1 beperkt (ARIA-02), op `source` niet aanwezig (ARIA-01) | |
| `aria-*` (46) | Props › A11y: *Screen-reader label* (aria-label), *Described by…* (kiezen uit elementen; maakt id's), en *All ARIA attributes…* (tabel) | IDREF(S) kiezen uit bestaande elementen (IDREF-01) |
| `data-catalog-idref` | Tab Accessibility › Catalog (stap 7) | |
| `data-qti-suppress-tts` | Props › A11y › *Read aloud*: Yes / Not by read-aloud tools / Not by screen readers / Never | De tekst zegt "not the same as hiding" |
| `data-ssml` | *Format › Speech ›* en Props › A11y › *Speech and alternatives…* | Wordt als JSON geschreven (`info§5.20.10`) |
| `data-*` | Props › More › *Add data-* attribute…* | Naam wordt gecontroleerd (EXT-01) |
| SSML-elementen (`ssml:speak`, `p`, `s`, `say-as`, `phoneme`, `sub`, `voice`, `emphasis`, `break`, `prosody`, `mark`, `audio`) | *Format › Speech › Pronounce as… / Pause / Emphasis / …* op de selectie; in ¶ als gestippelde onderstreping met een luidsprekerlabel | Stap 7 werkt de dialogen uit |

## K. Stijl: shared vocabulary en stylesheets

**Welke klassen we aanbieden** (besluit voor open punt 1)

- De klassenkiezer toont eerst **23 gecureerde klassen in docententaal**, in 6 groepen:
  - Layout (well, bordered, fullwidth, layout-row, col6, col4);
  - Alignment;
  - Text (underline, italic, keyword-emphasis);
  - Accessibility (visually-hidden, hidden);
  - Lists;
  - Vertical writing.
- Met ***All classes*** verschijnen alle ±350, met een filter en hun technische naam.
- De **21 twijfelachtige tokens**:
  - staan alleen onder *All classes*;
  - zijn gemarkeerd met "unclear in the spec";
  - worden bij openen bewaard;
  - worden nooit voorgesteld.
- **Eigen klassen** (uit de stylesheet van het item) kun je typen in *Own class*.
- **Effect:** het vel toont de klassen die zichtbaar iets doen (well, bordered, align, underline,
  italic, keyword-emphasis, indent). Hidden en visually-hidden toont het vel gedimd en
  gestippeld, zodat de tekst niet onzichtbaar wordt voor de auteur. Al het andere rendert de
  renderer in Preview.

**Overig**

| Onderdeel | Waar |
|---|---|
| `data-qti-aria-*`, `data-qti-a11y-content-role` | Props › A11y › *All ARIA attributes…* (onder `data-*`) |
| `qti-stylesheet` (`@href`, `@type` verplicht, `@media`, `@title`) op het item | Props zonder selectie › *Item stylesheets* (en de tab Item): CSS-bestanden uit het pakket koppelen en ontkoppelen, met *Apply on the page*. *Edit CSS file…* opent het bestand als teksttab in het pakket; zelf CSS typen in het vlak kan niet. De melding "Not every test platform applies stylesheets" staat erbij. |
| `qti-stylesheet` op feedback-, template- en rubric-blocks en modal feedback | Props van dat blok › More › *Stylesheets* |
| Doorwerking | Het vel laadt de gekoppelde stylesheets in de paginacontainer, net als Preview (ADR 0002 §8) |

## L. Hergebruik: XInclude

| Onderdeel | Waar |
|---|---|
| `xi:include` | *Insert › Structure › Include from file (XInclude)…*: kies een bestand in het pakket. Op het vel een alleen-lezen blok met tabje "Included from stimulus-text.xml" (inline: een chip). Props: `href`, `parse`, `xpointer`, *Open source file* (opent een eigen tab). Bij openen altijd bewaard. |

## Plakken (valkuil 5)

Wat er gebeurt bij plakken uit Word, Google Docs of een webpagina. Het prototype voert dit echt
uit, ook bij `Ctrl+V`.

| Wat | Omzetting | Melding |
|---|---|---|
| Alinea's, koppen (h1→h2, h4–h6→h3), lijsten (ook Word-lijstalinea's met `mso-list`), tabellen, b/i/strong/em, sub/sup, links, code, quote, abbr/cite/q/small, dl | Blijft (attributen weg, behalve colspan/rowspan en href) | "Kept: …" |
| `u`, stijl underline | → `span class="qti-underline"` | "Changed" |
| stijl bold/italic | → `b` / `i` | "Changed" |
| Losse tekst op het hoogste niveau | → in een `p` | "Changed" |
| `s`/`strike`/`del`, markeren, `font`, kleur, lettertype, -grootte | Opmaak vervalt, tekst blijft | "Removed" |
| Afbeeldingen uit Word (`file://`) | Kunnen niet mee | "Pictures cannot come along… Use Insert › Picture" |
| Office-markup (`o:p`, `w:*`), `style`, `meta`, `script`, commentaar | Vervalt stil | Telt mee onder "Removed" |
| Alles wat niet in de 75-elementen-subset zit | Uitpakken (tekst blijft) of weglaten | Details-lijst |

De meldbalk boven het vel is niet modaal en de cursor blijft in de tekst. Hij heeft de knoppen
*Keep text only* en *Undo paste*. `Ctrl+Shift+V` en *Edit › Paste as plain text* plakken
direct alleen tekst.
