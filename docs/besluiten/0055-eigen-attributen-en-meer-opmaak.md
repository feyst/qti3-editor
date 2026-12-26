# 0055 — Eigen HTML-attributen in Properties › Attributes, en Format › More formatting

Datum: 2026-12-11 · Status: besloten (lead, 2026-12-11; ontwerper-d)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig; twee testverwijzingen zijn bijgewerkt. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Spec-analist vond in de dekkingsmatrix drie groepen zonder UI-plek (`scratchpad/spec-analist/ui-gaten.md`,
groep 26, 27 en 28, samen 74 rijen):
- **26 Tabel:** `col` en `colgroup` met `span`; `table/@summary`; op `td` en `th` de attributen `headers`,
  `scope` (alleen `td` in de matrix, de XSD geeft het ook aan `th`), `abbr`, `axis`, `align`, `valign`.
- **27 Media:** `audio` en `video` met `crossorigin`, `preload`, `autoplay`, `mediagroup`, `muted` en `poster`;
  `img/@longdesc`; `source` met `media`, `sizes` en de gedeelde attributen; `track` met de gedeelde attributen.
- **28 Inline- en blokelementen:** `abbr`, `acronym`, `b`, `bdi`, `bdo` (+ `title`), `big`, `cite`, `dfn`, `i`,
  `kbd`, `label`, `q` (+ `cite`), `samp`, `small`, `tt`, `var`; `details` (+ `open`) en `summary`; `h1`;
  `blockquote/@cite`; `a/@type`; `ruby`, `rb`, `rp`, `rt`, `rtc`.

Wat er al is:
- De pagina-engine kent de meeste van deze elementen als marks of nodes (`MARK_TAGS`, `NODE_ELEMENTS` in
  `packages/editor/src/page/`). Ze komen uit een import heel terug; alleen `strong`, `em`, `underline`,
  `sub`, `sup` en `link` hebben een commando. `ruby` is een atoom dat zijn XML bewaart.
- *Properties › Attributes* (ADR 0049-lijn, `apps/web/src/shell/attributes/`) toont de **gedeelde** attributen
  (`id`, `class`, `lang`, `dir`, `role`, `aria-*`, `data-*`) van elk element, gevoed door `attributesOf` van
  het model. Eigen attributen (alles in `attributesOf(el).all` dat niet gedeeld is) hebben daar geen rij.
- De XSD staat `details` **niet** direct in `qti-item-body` toe (gemeten, zie punt 6).

Het besluit volgt het voorstel van spec-analist en de opdracht van de lead: twee delen, één ADR.

## Besluit

### 1. Properties › Attributes toont ook de eigen attributen van het element
Boven de gedeelde rijen komt een blok **Specific to this element** (alleen als er rijen zijn). De rijen
komen uit `attributesOf(element).all` min de gedeelde, min wat een andere rij al instelt. Er is **geen
tabel van onze kant**: nieuwe attributen in de XSD verschijnen vanzelf.

**Wat "al ingesteld" is wordt afgeleid, niet bijgehouden.** Een eigen attribuut krijgt geen rij als `CONTROLS`
(de dekkingsmatrix, `apps/web/src/shell/controls.ts`) al een control heeft met `xsdPath` gelijk aan
`<element>/@<attribuut>` of een `*`-pad dat het dekt. Zo heeft geen attribuut twee rijen, en een attribuut dat
iemand later een eigen rij geeft, verdwijnt hier zonder dat dit bestand verandert. Daar komt een test bij
(punt 5).

**Rijtype volgt de XSD-soort** (`kind`), zoals bij de gedeelde rijen:
| XSD-soort | Rij |
|---|---|
| `enum` | keuzelijst met *Not set* bovenaan; waarden in gewone woorden, XML-waarde in de tooltip |
| `boolean` | vinkje; uit = attribuut weg |
| `integer`, `string`, `uri` | tekstveld; geschreven bij Enter of verlaten; ongeldige waarde blijft staan met de reden (`checkAttributeValue`) en het document verandert niet |
| `list` (van identifiers) | tekstveld met spaties; `headers` krijgt een keuze, zie punt 2 |

Een lege waarde haalt het attribuut weg (zoals bij de gedeelde rijen). De opslag (`common`, `xml`, `xmlAttrs`)
is die van `attributePatch`; een mark of node met een eigen vakje in `common` houdt dat.

**Control-ids:** `page.own.<element>.<attribuut>`, bijvoorbeeld `page.own.td.scope`. `xsdPath` is
`<element>/@<attribuut>`, `where: 'properties'`. Labels komen uit i18n-sleutels `page.own.label.<element>.<attribuut>`.

### 2. De rijen per element (labels, hints en uitzonderingen)
Taal van de UI: Engels, in gewone woorden; de XML-naam verschijnt alleen als de auteur "Show QTI names" aanzet.

| Element | Attribuut | Label en gedrag |
|---|---|---|
| `td`, `th` | `scope` | **This header covers**: *Column*, *Column group*, *Row*, *Row group*. Bij `th` staat het bovenaan het blok (het is de belangrijkste toegankelijkheidsinstelling van een tabel). |
| `td`, `th` | `headers` | **Header cells** : meerkeuze uit de `id`'s van de `th` in dezelfde tabel; schrijft een lijst identifiers. Heeft een `th` nog geen `id`, dan geeft de editor hem er één (`h1`, `h2`, …) in dezelfde undo-stap. Een `headers` die naar een id wijst dat niet bestaat, blijft staan met de melding "No header cell has this id". |
| `td`, `th` | `abbr` | **Short form for screen readers** (tekst) |
| `td`, `th` | `axis` | **Category** (tekst) |
| `td`, `th` | `align` | **Align text**: *Left*, *Center*, *Right*, *Justify*, *At a character* (`char`) |
| `td`, `th` | `valign` | **Vertical alignment**: *Top*, *Middle*, *Bottom*, *Baseline* |
| `td`, `th` | `colspan`, `rowspan` | **Spans columns / rows** (geheel getal ≥ 1). Blijft hier tot een samenvoegcommando een eigen rij heeft; de afleiding in punt 1 haalt ze dan weg. Een getal dat geen geheel getal is, wordt geweigerd (de XSD neemt `xs:int`; hetzelfde als `spanOf` bij plakken, commit 1fbc216, dat blijft zoals het is). Een waarde die de tabel ongelijk maakt (te veel kolommen in een rij) is een **melding naast het veld, geen blokkade**: de XSD en de editor laten het toe, de auteur beslist. |
| `table` | `summary` | **Summary for screen readers** |
| `col`, `colgroup` | `span` | **Spans columns** (getal ≥ 1). `col` en `colgroup` zelf zijn objecten in de tabelstructuur die de pagina al heeft (`table_col`, `table_colgroup`); hun enige eigen attribuut staat hier. |
| `blockquote`, `q` | `cite` | **Source address** (uri) |
| `details` | `open` | **Open when the page loads** (vinkje) |
| `bdo` | `title` | **Tooltip text** (tekst) |
| `a` | `type` | **Type of the file it points to** (bijvoorbeeld `application/pdf`) |
| `img` | `longdesc` | **Long description address** (uri); de gewone lange beschrijving blijft die van ADR 0043. |
| `audio`, `video` | `crossorigin` | **Cross-origin access**: *Not set*, *Without credentials* (`anonymous`), *With credentials* (`use-credentials`) |
| `audio`, `video` | `preload` | **Load before play**: *Nothing* (`none`), *Only the details* (`metadata`), *The whole file* (`auto`) |
| `audio`, `video` | `autoplay`, `muted` | vinkjes. De XSD kent `true`, `false` en de HTML-vorm (`autoplay`, `muted`); de editor schrijft `true` (zoals `loop` in ADR 0032) en leest alle drie. |
| `audio`, `video` | `mediagroup` | **Keep in sync with** (tekst: de naam van de groep) |
| `video` | `poster` | **Picture shown before play** (uri; keuze uit het pakket als dat open is, zoals bij een plaatje) |
| `source` | `media`, `sizes`, `srcset`, `type` | tekstvelden: **Media query**, **Sizes**, **Source set**, **File type** |

Opmerkingen:
- `audio` en `video` staan in een mediainteractie (ADR 0032): daar stelt het blok *Attributes* van de
  interactie het bestandselement in met dezelfde `setMediaElementAttr` als *Loop the file itself* (ADR 0049
  punt 5). Er komt geen tweede plek.
- `autoplay` en `loop` op het bestand zeggen niet hetzelfde als `qti-media-interaction/@autostart` en `@loop`.
  Bij het vinkje staat een hint, en de bestaande waarschuwing van ADR 0049 punt 5 geldt ook voor `autoplay`
  op het bestand als de interactie zelf niet autostart.
- `track` (ADR 0024) en de overige `source`-attributen (`src`) hebben hun eigen rijen of de gedeelde; hier
  komt alleen bij wat in punt 1 nog mist.
- `a/@href` en `img/@src`, `@alt`, `@width`, `@height` hebben al een rij; de afleiding houdt ze weg.

### 3. Format › More formatting
Eén submenu in *Format* (na *Style names*), ook in het Alt+Q-zoeken te vinden. Elk item is een **vinkbare mark**
op de selectie (`mark.<naam>` in `commands.ts`; dezelfde `toggleMark` als *Bold*); zonder selectie zet het de
mark voor de volgende woorden, zoals Bold. Elke mark heeft één regel in de lijst en een toetsenbordpad via
het menu (Alt+O, *More formatting*, letter), geen eigen sneltoets (de 15 toetsen zouden de toetsenkaart
vullen). In de ontwerpen van stap 2 staat de lijst al als "meer opmaak"; dit besluit maakt hem af.

| Menu-item | Element | Opmerking |
|---|---|---|
| *Abbreviation* | `abbr` | alleen de mark; geen `title` (zie de aanvulling onderaan) |
| *Definition* | `dfn` | |
| *Citation (a title)* | `cite` | |
| *Short quotation…* | `q` | dialoogje met het bronadres (`cite`), leeg mag |
| *Keyboard input* | `kbd` | |
| *Computer output* | `samp` | |
| *Variable name* | `var` | niet te verwarren met een templatevariabele (ADR 0045); de omschrijving zegt dat |
| *Isolate text direction* | `bdi` | |
| *Override text direction…* | `bdo` | dialoogje met **Direction** (`dir`, verplicht bij `bdo`) en optioneel **Tooltip text** (`title`) |
| *Smaller text* | `small` | |
| *Bold, without stress* | `b` | |
| *Italic, without stress* | `i` | |
| *Label of a field* | `label` | alleen de mark; het koppelen aan een veld bestaat in QTI niet |
| *Old HTML ▸* | `big`, `tt`, `acronym` | eigen submenu onderaan de lijst: *Bigger text*, *Typewriter text*, *Acronym* (de omschrijving zegt "Use Abbreviation") |
| *Ruby annotation…* | `ruby` | zie punt 4 |
| *Collapsible text* | `details` met `summary` | zie punt 5 |

Regels:
- *Old HTML* is een eigen submenu onderaan *More formatting* (besluit van de lead): HTML5 verwierp deze
  elementen, de XSD staat ze nog toe, dus ze moeten bewaard en instelbaar zijn. Zo blijft de hoofdlijst schoon en
  vindt een auteur die ze zoekt ze toch. Geen bevestiging.
- Elk item is uitgeschakeld waar de XSD de mark niet toestaat (bijvoorbeeld in de tekst van
  een gap-match of in een `summary`); de reden staat in de tooltip, zoals bij de andere uitgeschakelde
  opmaakcommando's (`insertRules.ts`).
- Een mark die al op de selectie staat, toont een vinkje; nog een keer kiezen haalt hem weg. Het
  Properties-paneel toont voor `q`, `bdo` en `a` het bijbehorende veld (`cite`, `dir`/`title`,
  `type`) ook als hij daar niet via het dialoogje is gezet.
- `h1` en `blockquote/@cite`: kop en citaatblok hebben al een commando (*Style › Heading*, *Quote*); alleen hun
  eigen attribuut (`cite`) komt uit punt 1.

### 4. Ruby
*Format › More formatting › Ruby annotation…* opent een dialoog (zoals *Insert the value of a variable*):
- **Base text** (voorgevuld met de selectie), **Reading** (`rt`);
- vinkje **Show the reading between brackets when the browser cannot place it above** (staat aan; schrijft
  `rp` met `(` en `)` rond de `rt`);
- onder *More*: **Second line above or below** (`rtc`), voor lezers die twee regels annotatie willen (bijvoorbeeld
  zhuyin en pinyin).

De editor schrijft de HTML5-vorm: `<ruby>漢<rp>(</rp><rt>kan</rt><rp>)</rp></ruby>`. `rb` (de grondtekst
omsloten) wordt bewaard als de import hem had en bij een tweede regel (`rtc`) gebruikt; een eenvoudige annotatie
schrijft hem niet (beide vormen zijn XSD-geldig, gemeten). Bestaande `ruby` opent hetzelfde dialoog via
Properties › *Edit annotation…*. `ruby` blijft op de pagina een atoom: de tekst erin bewerk je in het dialoog.
Het atoom toont de grondtekst met de lezing erboven (CSS `ruby`), de toegankelijke naam is "Base text, reading".

### 5. details en summary, en waarom niet direct in de itembody
Gemeten met de twee validators van `spec/tools`: `details` is **ongeldig direct in `qti-item-body`**, en
ook direct in een `p`; het is geldig in `div`, `blockquote`, `li`, `dd`, `td`/`th`, `figure`, in de
`qti-content-body` van `qti-template-block` en `qti-rubric-block` (via `div` of `blockquote`) en in
`details` zelf. Een `qti-feedback-block` neemt het niet direct aan, wel via een `div`.

**Besluit: de editor wikkelt.** *Collapsible text* maakt waar `details` zelf niet geldig is een `div` (in de
pagina een *Section*, het bestaande `section_block`) met daarin de `details` met `summary` en een lege alinea;
waar het wel geldig is (de ouders hierboven), geen `div`. De regel komt uit de XSD, niet uit een lijst in de
editor: `allowsChild(parent, 'details')` en `placesFor` van `qti-model` (commit 566ecbe, model-dev), met als
ouder het pad van voorouders van de cursor (de ouder van een element hangt soms van de context af). Is `details`
niet toegestaan maar `div` wel, dan wikkelt het commando; zijn ze allebei niet toegestaan (bijvoorbeeld in een
`summary`), dan is het commando uitgeschakeld met de reden in de tooltip. Correctie (spec-analist, lead): `details`
mag volgens de XSD wel in `qti-prompt` (PromptDType) en in `qti-simple-choice`; de insert-regels komen uit
`allowsChild`, dus de editor staat het daar toe en er staat geen uitzondering voor in een lijst. De gemeten lijst van hierboven is
de testcase voor de aansluiting (de test roept `allowsChild` aan voor elke genoemde ouder). Het commando blijft
daarom beschikbaar op de plek waar auteurs het het eerst zoeken.
- Een `details` die direct in de itembody staat (import van een bestand van een ander gereedschap) krijgt de
  validatieregel die de XSD al afdwingt (*Not right yet*, ADR 0052) met een oplossing in één klik: "Put it in a
  section" (wikkelt in een `div`; DETAILS-01, fix `wrap-in-div`, model-validatie). Staat de `details` in een `p`
  of tussen tekst, dan is de oplossing "Move after the paragraph"; staat de ouder geen `details` toe, dan gaat hij
  in een `div`.
- `summary` is een regel tekst (`TEXT_ONLY` in `insertRules.ts`); in de XSD staat ook inline opmaak, geen
  blokken (gemeten: `<summary><p>` is ongeldig).
- Het vinkje *Open when the page loads* (`details/@open`) staat in Properties (punt 2).
- Een `details` in een vraag of in feedback die een vraag bevat: vragen kunnen niet in `details` (bestaand
  slot, `insertRules.ts`).

### 6. Dekking en tests
- **Matrix:** elke rij van groep 26, 27 en 28 krijgt een control-id (punt 1 en 3) en een UI-tot-XML-test.
  Elementen zonder eigen attribuut (`abbr`, `kbd`, `samp`, …) tellen met hun marks-commando.
- **Afleidingstest** (`apps/web/src/shell/attributes/own.test.ts` (bestaat niet meer; nu `OwnAttributesSweep.test.tsx`)): voor elk element met eigen attributen is elk
  attribuut gedekt door een bestaande control of door een rij van dit blok; geen attribuut is dubbel gedekt.
- **UI-tot-XML:** per rijtype één rij van elke soort (enum, boolean, tekst, lijst) in `uiToXml.test.tsx`, plus de
  marks en het ruby-dialoog; elk item eindigt in de XSD-batch van dat bestand.
- **e2e** (`apps/web/e2e/format-more.spec.ts` (gesnoeid in 081abdda), Chromium en WebKit, axe in drie thema's, beide validators):
  - *Collapsible text* in de itembody schrijft `<div><details>…` en is XSD-geldig; in een `li`, een `td` en een
    `blockquote` schrijft het geen `div`; een geïmporteerde `details` direct in de itembody geeft de melding
    en de oplossing herstelt hem;
  - `headers` op een tabelcel geeft de `th` een `id` in dezelfde undo-stap;
  - `video` met `poster`, `preload`, `autoplay`, `muted`; `crossorigin`;
  - elk item van *More formatting* op een selectie, en Ctrl+Z.

## Gevolgen
- **Frontend-editor / frontend-overig:** `PropertiesPanel` en `SharedAttributes.tsx` krijgen het blok; de
  afleiding gebruikt `CONTROLS`. Geen wijziging in de gedeelde rijen.
- **Model:** `attributesOf` volstaat voor punt 1 en 2; `allowsChild` en `placesFor` (566ecbe) voor punt 5.
- **Validatie (spec-analist/model-validatie):** een regel voor `details` buiten een plek die het toestaat, als de
  XSD-regel al niet genoeg zegt; de oplossing "Put it in a section".
- **Matrix-bijhouder:** 74 rijen krijgen hun control-id; `colspan`/`rowspan` zijn extra (de matrix had ze
  niet in groep 26).
- **Besluiten van de lead (2026-12-11):** `colspan` en `rowspan` blijven in het blok tot er een
  samenvoegcommando is; *Old HTML* is een eigen submenu onderaan *More formatting*.

## Aanvulling bij de bouw (2026-12-12)
- **`abbr` heeft geen `title`** (besluit lead, op advies van spec-analist; vervangt de eerdere regels over
  `title` van `abbr`): het XSD declareert `title` niet op `abbr`, de attribuut-wildcard accepteert het wel, maar de
  ingebedde Schematron (RULE LOCAL ELEMENT `abbr`) weigert het en `validate()` meldt EXT-01, wat Check en export
  blokkeert. *Abbreviation* is daarom alleen een mark (`<abbr>`) zonder dialoogje en zonder veld in Properties.
  `aria-label` is geen alternatief: dat vervangt wat de schermlezer voorleest en is op een generiek element
  onbetrouwbaar. `bdo/@title` blijft: `bdo` declareert `title` (eigen attribuut, `page.own.bdo.title`; het XSD
  noemt het niet gedeeld).
- `details` in `qti-prompt` en `qti-simple-choice` is toegestaan (zie punt 5).
- **`col` en `colgroup` (`@span`) hebben geen UI** (uitzondering, akkoord lead): geen commando maakt deze
  elementen, en de caret staat er nooit in, dus er is geen plek waar Properties ze kan tonen. Ze zijn uitgesloten
  in `attributes/own.ts` (`NOT_SELECTABLE`). Komt er ooit een commando dat ze maakt, dan vervalt de uitzondering.
  De uitzondering geldt voor `col` en `colgroup` met **al** hun attributen, ook de gedeelde (`id`, `class`,
  `lang`, `dir`, `aria-*`, `data-*` enzovoort; ADR 0008): zonder plek in Properties is er ook geen gedeelde
  attribuutsectie, dus een getest-status zonder UI-route zou niet kloppen. Gelezen waarden blijven verliesvrij
  bewaard. Rijen die al een UI-uitzondering hebben (`xml:lang` volgens ADR 0016, `aria-keyshorts` volgens ADR
  0011) houden die (besluit lead, 2026-12-12).
- Met een tweede rij (`rtc`) schrijft *Ruby* de basis als `<rb>`, zoals het XSD voor die vorm vereist.

## Aanvulling: col en colgroup krijgen een plek (2026-12-22)
- **De uitzondering voor `col` en `colgroup` geldt nu maar half** (lead, 2026-12-22, op advies van de
  spec-analist). Properties › Table › Columns (`table.setColgroups`, `TableProperties.tsx`) maakt en
  verwijdert `colgroup` en `col`, zet hun `span` en een breedteklasse `qti-width-*` (vocab§2.8). Daarmee
  hebben deze zes rijen een UI-route: `col`, `colgroup`, `col/@span`, `colgroup/@span`, `col/@class` en
  `colgroup/@class` (control-ids `page.table.colgroup.*` en `page.table.col.*`). Ze houden geen
  uitzondering meer.
- **De overige attributen van `col` en `colgroup`** (`id`, `lang`, `dir`, `aria-*`, `data-*` enzovoort)
  houden de uitzondering: de caret staat nooit in een `col` of `colgroup`, dus Properties › Attributes
  kan ze niet tonen (`NOT_SELECTABLE` in `attributes/own.ts` blijft). Gelezen waarden blijven verliesvrij
  bewaard.
- `class` krijgt via Columns alleen de breedteklasse. Andere klassen op `col` of `colgroup` blijven staan
  (`withColumnWidth` vervangt alleen een `qti-width-*`-token; test tableSpan.test.ts "sets a width class on a
  column group and a column, and keeps other attributes").
- Spans van tabelcellen: zie ADR 0066.
