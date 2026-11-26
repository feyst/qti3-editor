# Spec-brief ontwerpstap 2 — item-documentvlak

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). De lead voegt het gebruikersdeel
toe. Dit document zegt **wat de UI moet kunnen**, niet hoe. Alles hieronder komt uit de ASI
3.0.1-XSD en het Information Model (`info`); per onderdeel staat de `specRef`. De volledige lijst
staat in de dekkingsmatrix: `spec/coverage/inhoud.json` plus de rijen voor feedback, templates
en rubric blocks in `feedback.json`, `templates.json` en `item.json`. Regels met een id (bijv.
NEST-01) staan in [validatieregels.md](../../validatieregels.md).

## Wat het documentvlak in QTI-termen is

Het documentvlak bewerkt de inhoud van `qti-item-body` (`info§5.79#Data_ItemBody`). Het
gedraagt zich als een Word-document, maar het onderliggende model is strenger dan HTML:

- **Het item body bevat alleen blokken.** Losse tekst, `span`, `img`, `printed-variable` of een
  inline interactie mag niet direct in het item body staan; ze moeten in een `p`, `div`,
  `li` e.d. Toegestaan op het hoogste niveau: `p`, `h1`–`h6`, `div`, `pre`, `blockquote`,
  `address`, `hr`, `ul`, `ol`, `dl`, `table`, `figure`, `audio`, `video`, de HTML5-secties
  (`article`, `aside`, `section`, `header`, `footer`, `nav`), `m:math`, `xi:include`, alle
  blokinteracties, `qti-position-object-stage`, `qti-feedback-block`, `qti-template-block` en
  `qti-rubric-block` (content set `set-13`).
- **Niet elk blok mag alles bevatten.** `div`, `li`, `td`/`th`, `dd` en de HTML5-secties
  accepteren vrijwel alles, ook interacties. `blockquote`, `figure`, `details` en `bdi`
  accepteren alleen HTML-inhoud: geen interacties, geen feedback/template-content, geen
  printed variables en geen MathML als **direct** kind (wel binnen een `p` daarin). `p`, `h1`–`h6`
  en `pre` accepteren alleen inline-inhoud.
- Het is een **gesloten HTML-subset**: 75 HTML-elementen. Er is geen `mark`, `main`, `time`,
  `del`/`ins`, `s`/`u`, `iframe`, `canvas`, geen formulierelementen en geen inline `svg`.
  Wel verouderde elementen als `acronym`, `big` en `tt` (lezen en bewaren is nodig; aanbieden
  is een ontwerpkeuze).

Valkuil: de XSD laat combinaties toe die de spec elders verbiedt (zie per groep). De editor moet
die voorkomen, niet alleen achteraf melden.

## Groepen voor het ontwerp

Per groep: de elementen, de attributen die de UI moet kunnen zetten (naast de gemeenschappelijke
attributen uit groep J), en de valkuilen.

### A. Tekstblokken en structuur
`p`, `h1`–`h6`, `pre`, `blockquote` (`@cite`), `address`, `hr`, `div`; HTML5-secties `article`,
`aside`, `section`, `header`, `footer`, `nav`; `details` (`@open`) met verplicht eerste kind
`summary`; `figure` met optioneel `figcaption`. specRef: `info§5.64#Data_HTMLText`,
`info§5.43#Data_Div`, `info§5.13#Data_BaseHTML5Flow`, `info§5.42#Data_Details`,
`info§5.54#Data_Figure`.

- `role` op `h1` mag alleen `heading`, `tab` of `presentation` zijn (ARIA-02); voor `h2`–`h6`
  legt de spec niets vast.
- `details` en `figure` kunnen geen interacties direct bevatten.

### B. Inline opmaak
`b`, `i`, `em`, `strong`, `small`, `big`, `tt`, `sub`, `sup`, `code`, `kbd`, `samp`, `var`,
`cite`, `dfn`, `abbr`, `acronym`, `q` (`@cite`), `span`, `br`, `label`; links `a` (`@href`
verplicht, `@type`); richting `bdi`, `bdo` (`@title`; `@dir` bepaalt de richting); ruby `ruby`,
`rb`, `rt`, `rtc`, `rp`. specRef: `info§5.64#Data_HTMLText`, `info§5.1#Data_A`,
`info§5.125#Data_Ruby`, `info§2.3.7#Internat`.

- Er is geen onderstrepen- of doorhaalelement. Onderstrepen gaat via de shared-vocabulary-klasse
  `qti-underline` (`vocab§1.1.2.1`), cursief kan ook via `qti-italic`.
- `label` is hier het HTML-element. Het QTI-attribuut `label` (groep J) is iets anders.

### C. Lijsten
`ul`, `ol` (bevatten alleen `li`), `li`; definitielijst `dl` met `dt`/`dd`. specRef:
`info§5.95#Data_OUL`, `info§5.81#Data_LI`, `info§5.39#Data_DL`.

- `ol` heeft geen `start`, `reversed` of `type`. Nummeringsstijl gaat via de klassen
  `qti-list-style-type-*` (50 waarden, `vocab§1.1.7` en `§2.10`; de twee lijsten verschillen
  iets, zie de `doubt`-velden in de matrix).

### D. Tabellen
`table` (`@summary`), `caption`, `col`/`colgroup` (`@span`), `thead`, `tbody`, `tfoot`, `tr`, `th`/`td`
(`@headers`, `@scope` col/colgroup/row/rowgroup, `@abbr`, `@axis`, `@rowspan`, `@colspan`, `@align`
left/center/right/justify/char, `@valign` top/middle/bottom/baseline). specRef:
`info§5.142#Data_Table`, `info§5.140#Data_TDH`.

- Volgorde ligt vast: `caption?, col*, colgroup*, thead?, (tbody* | tr+), tfoot?`. `tfoot` staat
  in 3.0.1 **achteraan** en `tbody` en losse `tr` mengen niet (ADR 0006: bij opslaan van
  3.0.0-materiaal herschikt de editor dit zichtbaar).
- `td`/`th` mogen interacties bevatten (bijv. text entry in een tabel). Dat is een veelgebruikt
  patroon en moet in het vlak werken.
- `@headers` is een lijst van id's; die id's moeten bestaan (geen XSD-fout, wel inhoudelijk fout).

### E. Media
`img` (`@src`, `@alt` beide verplicht, `@longdesc`, `@width`, `@height`), `picture` (eerst
`source`+, dan precies één `img`), `source` (`@src`, `@srcset`, `@type`, `@media`, `@sizes`),
`audio` en `video` (`@src`, `@crossorigin`, `@preload`, `@autoplay`, `@loop`, `@muted`,
`@controls`, `@mediagroup`; video ook `@poster`, `@width`, `@height`), `track` (`@kind`
subtitles/captions/descriptions/chapters/metadata, `@src` verplicht, `@srclang`, `@default`),
`object` (`@data`, `@type` beide verplicht, `@width`, `@height`) met `param` (`@name`, `@value`,
`@valuetype` DATA/REF, alle drie verplicht; `@type`). specRef: `info§5.69#Data_Img`,
`info§5.105#Data_Picture`, `info§5.9#Data_Audio`, `info§5.166#Data_Video`,
`info§5.163#Data_Track`, `info§5.96#Data_Object`, `info§7.29#Derived_Param`.

- `alt` is verplicht, ook voor decoratieve afbeeldingen (dan `alt=""`). De UI moet hier om vragen.
- `img` mag niet direct in het item body; het hoort in een `p`, `div` of `figure`.
  `audio`/`video` mogen dat wel.
- `width`/`height` van `img` en `object` zijn een geheel getal of een percentage
  (`[0-9]+%?`): geen `px`, geen decimalen. `video` gebruikt alleen gehele getallen.
- `autoplay`, `loop`, `muted`, `controls` en `track/@default` accepteren in 3.0.1 `true`,
  `false` of de attribuutnaam zelf; 3.0.0 alleen `true`/`false`. Schrijf `true`/`false`.
- `object` voor afbeeldingen is in interacties verouderd ("deprecated"); bied `img`/`picture` aan.
- Lege elementen (`img`, `br`, `hr`, `col`, `source`, `track`) hebben in de XSD
  **`aria-keyshorts`** in plaats van `aria-keyshortcuts` (typfout in de spec, zie ADR 0011: niet aanbieden, wel bewaren).
- Mediabestanden horen in het pakket; `src` is relatief aan het item (of aan `xml:base`).

### F. Wiskunde
`m:math` (MathML 3, namespace `http://www.w3.org/1998/Math/MathML`). De inhoud volgt MathML 3 en
wordt niet door de QTI-XSD beperkt. specRef: `info§2.3.3#MathML`.

- Toegestaan in vrijwel alle blok- en inline-context, ook direct in het item body, in
  `qti-prompt` en in keuzes; **niet** als direct kind van `blockquote`, `figure`, `details`,
  `bdi`, `bdo`, `ruby` en `summary`.
- Een `qti-printed-variable` kan niet in MathML. Templatewaarden in formules gaan via
  `math-variable` op de template-declaratie: `mi`/`ci` met de naam van de variabele worden dan
  vervangen (`info§2.3.3#MathML`). Het documentvlak moet dat zichtbaar maken als het in stap 6
  wordt gebruikt.

### G. Interacties invoegen
Alleen de plaatsing hoort bij deze stap; de editors zelf bij stap 3.

| Soort | Interacties | Waar |
|---|---|---|
| Inline (in lopende tekst) | `qti-inline-choice-interaction`, `qti-text-entry-interaction`, `qti-end-attempt-interaction`, `qti-custom-interaction` | in `p`, `li`, `td`, `span` e.d. |
| Blok | alle andere 18, plus `qti-position-object-stage` als drager van position-object-interacties | item body, `div`, `li`, `td`/`th`, `dd`, HTML5-secties |

- **Geen interactie in een interactie** (NEST-01): de XSD staat bijv. een text entry in een
  `qti-simple-choice` of `qti-prompt` toe; de spec niet. Het vlak moet invoegen daar weigeren.
- Geen interacties in `qti-template-block`/`-inline` en in feedback van een niet-adaptief item
  (SHOW-02), en niet in rubric blocks (XSD).
- `qti-gap` en `qti-hottext` zijn geen losse inline-elementen voor het vlak: ze horen alleen
  binnen hun eigen interactie (SCOPE-01), ook al laat de XSD ze in elke alinea toe.
- Elke interactie heeft een `response-identifier` die naar een response-declaratie wijst
  (BIND-01). Invoegen betekent dus ook een declaratie aanmaken; verwijderen roept de vraag op wat
  er met de declaratie en de scoring gebeurt.
- `qti-response-declaration/@identifier` is een XSD-**ID**: geen enkel element in het item mag
  een `id` hebben gelijk aan een response-identifier (IDREF-01, XSD).

### H. Variabele inhoud in de tekst
| Element | Plaats | Attributen | specRef |
|---|---|---|---|
| `qti-feedback-block` | blok | `@outcome-identifier`, `@identifier` (beide verplicht), `@show-hide` show/hide (default show) | `info§5.49#Data_FeedbackBlock` |
| `qti-feedback-inline` | inline | idem | `info§5.52#Data_FeedbackInline` |
| `qti-template-block` | blok | `@template-identifier`, `@identifier` (verplicht), `@show-hide` | `info§5.145#Data_TemplateBlock` |
| `qti-template-inline` | inline | idem | `info§5.155#Data_TemplateInline` |
| `qti-printed-variable` | inline, leeg | `@identifier` (verplicht), `@format`, `@base` (geheel getal of variabelenaam, default 10), `@index` (idem), `@power-form` (default false), `@field`, `@delimiter` (default `;`), `@mapping-indicator` (default `=`) | `info§7.30#Derived_PrintedVariable` |

- **Zichtbaarheid:** `show` = verborgen tenzij de variabele de `identifier` bevat; `hide` =
  zichtbaar tenzij. Het vlak moet beide toestanden kunnen tonen of simuleren.
- `outcome-identifier` wijst naar een outcome met base-type identifier, single of multiple;
  `template-identifier` naar een template-variabele van dat type (SHOW-01).
- Een feedback-/template-**block** heeft een eigen opbouw: `qti-stylesheet*`,
  `qti-content-body?`, `qti-catalog-info?`. De tekst staat in `qti-content-body`; het blok
  kan dus ook leeg zijn. De inline-varianten bevatten direct inline-inhoud.
- `qti-feedback-inline` mag geen feedback-blok bevatten; template-content mag geen interacties
  bevatten (SHOW-02).
- `qti-printed-variable` toont alleen outcome- of templatevariabelen, nooit responses (PV-01).
  `@format` volgt printf-achtige specificaties (`info§2.3.4#Variable`, `impl` bijlage E);
  `@base` werkt alleen met formaat `%i`. `@index` alleen bij ordered, `@field` alleen bij record.
- Dit is de inhoudskant; het aanmaken van outcomes en template-variabelen hoort bij stap 5 en 6.
  Het vlak moet wel laten zien aan welke variabele een blok hangt.
- In een `qti-prompt` mogen geen feedback-, template- of printed-variable-elementen staan; in een
  `qti-simple-choice` wel.

### I. Rubric blocks
`qti-rubric-block` met `@view` (verplicht, lijst uit author, candidate, proctor, scorer,
testConstructor, tutor), `@use` (verplicht: instructions, scoring, navigation, of een eigen
waarde `ext:…`), en daarin `qti-stylesheet*`, verplicht `qti-content-body`, `qti-catalog-info?`.
In de rubric mogen `qti-template-block`/`-inline` met dezelfde attributen als in H.
specRef: `info§5.120#Data_RubricBlock`.

- In een item mag een rubric block **alleen direct in het item body** staan, niet in een `div`
  of tabel.
- Geen interacties en geen geneste rubric blocks (RUBRIC-01); wel template-content en printed
  variables.
- `view` bepaalt voor wie de tekst zichtbaar is (bijv. alleen voor de beoordelaar). Dit is het
  enige inhoudselement met doelgroepafhankelijke zichtbaarheid; het vlak moet dat tonen.
- `use` is verplicht en heeft geen default; een eigen waarde moet met `ext:` beginnen.

### J. Gemeenschappelijke attributen op inhoud
Vrijwel elk inhouds- en interactie-element heeft deze attributen. Volgens ADR 0008 mag één
generiek control ze voor alle elementen dekken.

| Attribuut | Type | Betekenis en valkuil | specRef |
|---|---|---|---|
| `id` | xs:ID | uniek in het item; deelt de naamruimte met response-identifiers | `info§5.20.1#DataCharacteristic_BaseSequenceXBase.Attr_id` |
| `class` | lijst van tokens | ook de `qti-*`-klassen uit de shared vocabulary (zie K) | `info§5.20.2` |
| `lang` en `xml:lang` | taalcode (BCP 47) | twee attributen; `lang=""` betekent "onbekend". De spec noemt `lang` de voorkeursvorm voor inhoud, het item zelf heeft alleen `xml:lang` | `info§5.20.3` |
| `dir` | ltr/rtl/auto, default auto | | `info§2.14#Main2p14` |
| `label` | tekst | label voor authoring-tools, geen zichtbare tekst. Gebruikt een item `label`, dan moeten `tool-name` en `tool-version` op het item staan (LABEL-01) | `info§5.20.5` |
| `xml:base` | URI | wijzigt de basis voor relatieve paden; niet op alle elementen | `info§5.20.6` |
| `role` | 74 vaste ARIA-rollen | geen vrije tekst; beperkt op `source` en `h1` (ARIA-01/02) | `info§5.2#Data_ARIABase` |
| `aria-*` | 46 attributen | waarvan `aria-activedescendant`, `-errormessage`, `-details` (IDREF) en `-describedby`, `-labelledby`, `-controls`, `-owns`, `-flowto` (IDREFS) naar bestaande `id`'s moeten wijzen (IDREF-01) | `info§5.2` |
| `data-catalog-idref` | IDREF | koppelt aan alternatieve inhoud in `qti-catalog-info` (ontwerpstap 7); moet bestaan | `info§5.20.8` |
| `data-qti-suppress-tts` | computer-read-aloud / screen-reader / all | niet voorlezen; is **niet** hetzelfde als visueel verbergen; kinderen mogen de ouder niet tegenspreken | `info§5.20.9`, `vocab§1.1.1.3` |
| `data-ssml` | tekst | bevat volgens de spec het **JSON**-equivalent voor de SSML-processor, geen SSML-XML | `info§5.20.10` |
| `data-*` | vrij | eigen data-attributen; naam `data-` + minstens één teken, geen hoofdletters (EXT-01) | `info§4.1.9` |

Daarnaast **SSML-elementen** in lopende tekst: `ssml:speak`, `p`, `s`, `say-as`, `phoneme`,
`sub`, `voice`, `emphasis`, `break`, `prosody`, `mark`, `audio` (namespace
`http://www.w3.org/2001/10/synthesis`; inhoud volgens SSML 1.1, `info§2.13.2#SSML`). Ze mogen
waar inline-inhoud mag, en ook in `blockquote`/`figure`/`details`.

Inhoudelijk horen catalog en PNP bij stap 7. Hier moet alleen duidelijk zijn dat elk element deze
haakjes heeft en waar je ze zet.

### K. Stijl: shared vocabulary en stylesheets
- **Shared vocabulary**, algemene klassen (`vocab` §1.1 en §2): toegankelijkheid
  (`qti-visually-hidden`, `qti-keyword-emphasis`, `qti-hidden`), inline (`qti-underline`,
  `qti-italic`), layout (`qti-layout-row`, `qti-layout-col1`–`12`, `qti-layout-offset1`–`11`),
  uitlijning (`qti-align-*`, `qti-valign-*`, `qti-fullwidth`, `qti-text-indent-*`), verticaal
  schrijven (`qti-writing-mode-*`, `qti-float-*`, `qti-text-orientation-upright`,
  `qti-text-combine-upright-all`), uiterlijk (`qti-bordered`, `qti-well`), lijststijlen
  (`qti-list-style-type-*`), en de utilities uit §2 (`qti-display-*`, `qti-flex-*`,
  `qti-margin-*`, `qti-padding-*`, `qti-height-*`, `qti-width-*`). Samen ±350 tokens; welke de
  UI aanbiedt en hoe is **de ontwerpkeuze van deze stap**. 21 tokens zijn twijfelachtig (veld
  `doubt` in `inhoud.json`/`interacties.json`/`catalog-toegankelijkheid.json`), bijv.
  `qti-writing-mode-vertical-tb` versus `-horizontal-tb`.
- `data-qti-aria-*` en `data-qti-a11y-content-role` (`vocab§1.1.1.4–5`) staan niet in de XSD maar
  in de vocabulary; ze vallen onder `data-*`.
- **`qti-stylesheet`** (`@href`, `@type` verplicht; `@media`, `@title`; `info§7.36#Derived_StyleSheet`)
  op het item, en apart op feedback-/template-/rubric-blocks en modal feedback. CSS 2.1/3
  (`info§2.3.5#Style`). Niet alle players passen stylesheets toe; het vlak moet een eigen
  stylesheet wel tonen. Of de UI eigen CSS laat schrijven of alleen laat koppelen, is een keuze.

### L. Hergebruik: XInclude
`xi:include` (XInclude 1.0) mag waar blokken en inline-inhoud mogen, en direct in het item body.
Het haalt een fragment uit een ander bestand. specRef: `info§6.4.23#AbstractAttribute_BlockGroup_include`,
`info§2.12#Main2p12`.

- Het vlak moet de geïncludeerde inhoud kunnen tonen, maar het is geen eigen inhoud van het item.
  Bewerken ervan raakt een ander bestand.
- Komt in de praktijk weinig voor; lezen en bewaren is de minimumeis.

## Valkuilen samengevat (voor de ontwerper)
1. Geen losse tekst of inline-elementen direct in het item body. Een "lege regel" is een lege `p`.
2. Plaatsing hangt af van het element: geen interacties of MathML direct in `blockquote`/`figure`/
   `details`, rubric blocks alleen op het hoogste niveau, geen interacties in prompts, feedback
   of template-content.
3. `alt` op elke afbeelding is verplicht.
4. Twee taalattributen (`lang`, `xml:lang`) en twee labels (HTML-element `label`, attribuut
   `label`) die niets met elkaar te maken hebben.
5. Gesloten HTML-subset: plakken uit Word of een browser levert elementen op die niet bestaan
   (`u`, `s`, `mark`, `font`, `svg`, …). Het vlak moet ze omzetten (bijv. `u` → `span
   class="qti-underline"`) of weigeren, en dat melden.
6. Response-identifiers en element-`id`'s delen één ID-ruimte.
7. Zichtbaarheid via `show-hide` en `view` maakt dat inhoud niet altijd zichtbaar is; de
   auteur moet dat kunnen zien.

## Open punten voor deze stap
1. **Welke shared-vocabulary-klassen de UI aanbiedt**, en wat er gebeurt met de 21
   twijfelachtige tokens (besluit lead: ontwerpkeuze in deze stap).
2. ~~**`aria-keyshorts` op lege elementen.**~~ Besloten in
   [ADR 0011](../../besluiten/0011-spec-onduidelijkheden-ronde-1.md): niet aanbieden op die
   elementen, bij lezen bewaren.
3. **Plakken en vertalen van niet-bestaande HTML** (valkuil 5): welke omzettingen
   automatisch zijn en welke de gebruiker moet bevestigen.
