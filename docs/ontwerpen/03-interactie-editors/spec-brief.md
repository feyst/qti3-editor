# Spec-brief ontwerpstap 3 — interactie-editors

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). De lead voegt het gebruikersdeel
toe. Dit document zegt **wat de editors moeten kunnen**, niet hoe. Bron: ASI 3.0.1-XSD en
Information Model (`info`); per onderdeel staat de `specRef`. Volledige lijst:
`spec/coverage/interacties.json` (41 elementen, 2050 attribuutrijen, 44 constraints, 51
vocabulaire-tokens). Regel-id's verwijzen naar [validatieregels.md](../../validatieregels.md).

Afbakening: het **invoegen** van een interactie in de tekst hoort bij stap 2
([spec-brief](../02-item-documentvlak/spec-brief.md), groep G). Het **juiste antwoord, mapping en
response processing** horen bij stap 4. Een interactie-editor moet wel het juiste antwoord kunnen
laten aanwijzen (gewone pad uit stap 1); hoe die waarde eruitziet staat per familie hieronder.

## Wat elke interactie gemeen heeft

**Koppeling aan een response-variabele.** Elke interactie heeft een verplichte
`response-identifier` die naar een `qti-response-declaration` in hetzelfde item wijst (BIND-01).
Base-type en cardinality van die declaratie liggen per interactie vast (BIND-02, tabel hieronder).
De editor moet de declaratie dus samen met de interactie aanmaken en bijhouden; de gebruiker
hoeft base-type en cardinality in het gewone pad niet te zien, maar ze moeten kloppen.

| Interactie | base-type | cardinality |
|---|---|---|
| choice | identifier | single of multiple |
| order | identifier | ordered |
| associate | pair | single of multiple |
| match | directedPair | single of multiple |
| gap-match | directedPair | single of multiple |
| inline-choice | identifier | single |
| text-entry | string, integer of float | single (of record) |
| extended-text | string, integer of float | single, multiple, ordered (of record) |
| hottext | identifier | single of multiple |
| hotspot | identifier | single of multiple |
| select-point | point | single of multiple |
| graphic-order | identifier | ordered |
| graphic-associate | pair | single of multiple |
| graphic-gap-match | directedPair | **multiple** |
| position-object | point | single of multiple |
| slider | integer of float | single |
| media | integer | single |
| drawing | file | single |
| upload | file | single |
| end-attempt | boolean | single |
| custom, PCI | niet vastgelegd | niet vastgelegd |

**Bovengrens en cardinality hangen samen** (BIND-03). Is `max-choices`/`max-associations` 0
(onbeperkt) of groter dan 1, dan moet de declaratie `multiple` zijn. De editor moet die twee
samen laten bewegen; anders ontstaat ongeldige QTI bij de eerste wijziging van het maximum.

**Gemeenschappelijke attributen.** Alle interacties en keuzes hebben de inhoudsattributen uit
stap 2, groep J (`id`, `class`, `lang`, `xml:lang`, `dir`, `label`, `role`, `aria-*`,
`data-catalog-idref`, `data-qti-suppress-tts`, `data-*`); de meeste ook `xml:base` en
`data-ssml`. Eén generiek paneel dekt ze (ADR 0008). Let op: op de **lege** elementen
`qti-text-entry-interaction`, `qti-end-attempt-interaction`, `qti-gap`, `qti-hotspot-choice` en
`qti-associable-hotspot` heet het ARIA-sneltoetsattribuut in de XSD `aria-keyshorts`; volgens ADR 0011
wordt dat niet aangeboden, maar bij lezen wel bewaard.

**Prompt.** `qti-prompt` (optioneel, eerste kind) bestaat op alle blokinteracties behalve
position-object. Inline-choice, text-entry, end-attempt en custom hebben geen prompt. Een prompt
bevat inhoud (ook MathML), maar **geen interacties, feedback, templates of printed variables**.
De spec waarschuwt dat de prompt niet de eigenlijke vraagstam hoort te zijn
(`info§5.109#Data_Prompt`); dat is advies, geen eis.

**Keuzes** (`qti-simple-choice`, `qti-simple-associable-choice`, `qti-inline-choice`,
`qti-gap-text`, `qti-gap-img`, `qti-hottext`, `qti-hotspot-choice`, `qti-associable-hotspot`, `qti-gap`):
- `identifier` is verplicht en uniek binnen de interactie én niet gelijk aan een itemvariabele
  (ID-01). Het juiste antwoord en de scoring verwijzen ernaar: hernoemen moet daar doorwerken.
- `template-identifier` + `show-hide` (show/hide, default show): zichtbaarheid via een
  templatevariabele (stap 6). Het attribuut bestaat op alle keuzes, dus de editor moet het
  kunnen zetten of in elk geval bewaren (SHOW-01).
- `fixed` (alleen op simple-choice, simple-associable-choice, inline-choice): de keuze blijft op
  haar plek bij `shuffle`.
- Keuze-inhoud is rijke inhoud (tekst, opmaak, afbeeldingen, MathML, feedback, template-content)
  maar **nooit een interactie** (NEST-01). Uitzonderingen: `qti-gap-img` bevat precies één
  `img`/`picture`/`object`; hotspots en gaps zijn leeg.

**Berichten bij min/max.** `data-min-selections-message` en `data-max-selections-message` staan
als echte XSD-attributen op choice, order, match, gap-match, hottext, hotspot, graphic-gap-match
en inline-choice (alleen min). Op de overige interacties kunnen ze als vrij `data-*` worden
gezet, maar dan zijn ze niet gedeclareerd.

**Shared vocabulary per interactie** (`vocab` §1.2). Dit zijn klassen in `class`, geen
attributen; de editor bepaalt hoe ze worden aangeboden. Twijfelachtige tokens hebben een
`doubt`-veld in de matrix.

## Familie 1 — keuze, volgorde, koppeling

### Choice (`qti-choice-interaction`, `info§5.30#Data_ChoiceInteraction`)
Opbouw: `qti-prompt?`, `qti-simple-choice+`.
Attributen: `shuffle` (false), `max-choices` (1; 0 = onbeperkt), `min-choices` (0), `orientation`
horizontal/vertical (vertical), `data-min/max-selections-message`.
Keuze: `qti-simple-choice` met `identifier`, `fixed`, `template-identifier`, `show-hide`.
Juist antwoord: een of meer keuze-identifiers.
Vocabulary (`vocab§1.2.1`): `qti-labels-*` (none, decimal, lower-alpha, upper-alpha,
cjk-ideographic), `qti-labels-suffix-*` (none, period, parenthesis), `qti-choices-stacking-1`–`5`,
`qti-orientation-horizontal|vertical`, `qti-input-control-hidden`,
`qti-writing-orientation-vertical-lr|rl`.
Valkuilen:
- Oriëntatie kan op twee manieren: het attribuut `orientation` én de klassen
  `qti-orientation-*`. De spec zegt niet welke wint; de editor moet ze gelijk houden.
- "Meerkeuze" versus "meer antwoorden": `max-choices` = 1 met single, anders multiple (BIND-03).
  `min-choices` ≤ `max-choices` tenzij max = 0 (MINMAX-01).
- Nummering (A, B, C) staat niet in de XSD; het is een vocabulary-klasse en dus presentatie.

### Order (`qti-order-interaction`, `info§5.97#Data_OrderInteraction`)
Opbouw als choice. Attributen: `shuffle` (false), `min-choices`, `max-choices` (beide zonder
default), `orientation` (zonder default), `data-min/max-selections-message`,
`data-choices-container-width` (pixels).
Juist antwoord: geordende lijst van keuze-identifiers.
Vocabulary (`vocab§1.2.9`): `qti-labels-*`, `qti-labels-suffix-*`, `qti-choices-top|bottom|left|right`.
Valkuilen:
- Zonder `min-choices` moet de kandidaat **alle** keuzes ordenen en wordt `max-choices`
  genegeerd. Met `min-choices` wordt het "kies en orden een deel": dan geldt
  1 ≤ min ≤ max ≤ aantal keuzes (ORDER-01). Dat zijn twee wezenlijk verschillende vragen.
- Een default-waarde op de response-declaratie overschrijft de beginvolgorde
  (`info§2.4.1.2#OrderInt`).

### Associate (`qti-associate-interaction`, `info§5.8#Data_AssociateInteraction`)
Opbouw: `qti-prompt?`, `qti-simple-associable-choice+`.
Attributen: `shuffle` (false), `max-associations` (1; 0 = onbeperkt), `min-associations` (0).
Keuze: `qti-simple-associable-choice` met `identifier`, `fixed`, `template-identifier`,
`show-hide`, **`match-max` (verplicht**; 0 = onbeperkt), `match-min` (0), `match-group`
(lijst van identifiers waarmee deze keuze gekoppeld mag worden).
Juist antwoord: paren (ongericht: A–B is gelijk aan B–A).
Valkuilen: `match-max` is verplicht en heeft geen default; met de default `max-associations` 1
kan de kandidaat maar één paar maken (BIND-03, MINMAX-02/03).

### Match (`qti-match-interaction`, `info§5.89#Data_MatchInteraction`)
Opbouw: `qti-prompt?`, precies **twee** `qti-simple-match-set` (bron, doel), elk met
`qti-simple-associable-choice*` (een set mag in de XSD leeg zijn).
Attributen: `shuffle` (false), `max-associations` (1), `min-associations` (0),
`data-min/max-selections-message`, `data-first-column-header` (tekst linksboven in tabelweergave).
Keuze: als bij associate.
Juist antwoord: gerichte paren, altijd *bron* (set 1) → *doel* (set 2).
Vocabulary (`vocab§1.2.8`): `qti-match-tabular`, `qti-header-hidden`, `qti-choices-top|bottom|left|right`.
Valkuilen: de volgorde van de sets is betekenisvol; omwisselen keert alle paren om.
Tabelweergave is een klasse, geen apart interactietype.

### Gap match (`qti-gap-match-interaction`, `info§5.57#Data_GapMatchInteraction`)
Opbouw: `qti-prompt?`, eerst de keuzes `(qti-gap-text | qti-gap-img)+`, dan **blokinhoud** (`p`,
`div`, `table`, lijsten …) met daarin inline `qti-gap`-elementen.
Attributen: `shuffle` (false, geldt voor de keuzes, niet de gaps), `min-associations` (geen
default), `max-associations` (1), `data-min/max-selections-message`, `data-choices-container-width`.
Keuzes: `qti-gap-text` (inline-inhoud; `identifier`, `match-max` verplicht, `match-min`,
`match-group`, `template-identifier`, `show-hide`), `qti-gap-img` (één `img`/`picture`/`object`;
dezelfde plus `object-label`, `top`, `left`).
Gap: `qti-gap` (leeg; `identifier`, `required` (false), `match-group`, `template-identifier`,
`show-hide`).
Juist antwoord: gerichte paren *keuze* → *gap*; elke gap krijgt hoogstens één keuze.
Vocabulary (`vocab§1.2.4`): `qti-choices-top|bottom|left|right`, `qti-input-width-*` (breedte van
de gaps).
Valkuilen:
- Meer dan één gap ⇒ multiple, en dan moet `max-associations` ook omhoog (default 1 laat maar
  één gap vullen) (BIND-03).
- Gaps horen alleen in deze interactie (SCOPE-01); de tekst eromheen is gewone documentinhoud
  en moet net zo bewerkbaar zijn als in het documentvlak.
- Er mogen minder keuzes dan gaps zijn; een keuze kan via `match-max` vaker gebruikt worden.

### Inline choice (`qti-inline-choice-interaction`, `info§5.74#Data_InlineChoiceInteraction`)
Opbouw: `qti-label?` (zichtbaar label), `qti-inline-choice+`. Inline in lopende tekst.
Attributen: `shuffle` (false), `required` (false), `min-choices` (0),
`data-min-selections-message`, `data-prompt` (tekst als er nog niets gekozen is).
Keuze: `qti-inline-choice` (inline-inhoud; `identifier`, `fixed`, `template-identifier`, `show-hide`).
Juist antwoord: één keuze-identifier; altijd single (BIND-02).
Vocabulary (`vocab§1.2.7`): `qti-input-width-*`, `qti-writing-orientation-vertical-rl`.
Valkuilen: geen prompt (wel `qti-label`); `required` en `min-choices` overlappen, de spec legt de
verhouding niet vast. Geen `max-choices`.

### Hottext (`qti-hottext-interaction`, `info§5.66#Data_HotTextInteraction`)
Opbouw: `qti-prompt?`, dan **blokinhoud** met daarin `qti-hottext`-elementen (selecteerbare stukken tekst).
Attributen: `max-choices` (1), `min-choices` (0), `data-min/max-selections-message`. Geen `shuffle`.
Keuze: `qti-hottext` (inline-inhoud; `identifier`, `template-identifier`, `show-hide`; geen `fixed`).
Juist antwoord: een of meer hottext-identifiers.
Vocabulary (`vocab§1.2.6`): `qti-input-control-hidden`, `qti-unselected-hidden`.
Valkuilen: een hottext bevat geen hottext of interactie (SCOPE-01); een verborgen hottext blijft
zichtbaar als gewone tekst maar is niet selecteerbaar (`info§5.65#Data_HotText`). De
beginselectie komt uit de default-waarde van de declaratie.

## Familie 2 — tekstinvoer

### Text entry (`qti-text-entry-interaction`, `info§5.162#Data_TextEntryInteraction`)
Leeg inline-element in lopende tekst.
Attributen: `base` (10; getalbasis voor invoer als integer), `string-identifier` (tweede
response-variabele die de letterlijke invoer vastlegt), `expected-length` (hint, geen eis),
`pattern-mask` (reguliere expressie, XML Schema-dialect), `placeholder-text`, `format`
(vrije tekst), `data-patternmask-message`.
Juist antwoord: een string of getal, afhankelijk van het base-type; meestal met mapping (stap 4).
Vocabulary (`vocab§1.2.2`): `qti-input-width-1`…`72`, `qti-writing-orientation-vertical-lr|rl`.
Valkuilen:
- Hier zijn `response-identifier` en `string-identifier` van XSD-type **IDREF** (bij andere
  interacties gewone identifiers). Ze moeten naar een bestaande response-declaratie wijzen; onze
  XSD-validator controleert dat niet, de validatielaag wel (IDREF-01).
- `string-identifier` ≠ `response-identifier` (STRID-01) en wijst naar een declaratie met
  base-type string.
- Het base-type (string/integer/float) bepaalt hoe het antwoord gescoord wordt; dat is een
  inhoudelijke keuze die de docent moet zien ("antwoord is een getal").
- `pattern-mask` is een XML Schema-regex, geen JavaScript-regex (verschillen in o.a. `^`/`$`).
- Breedte gaat via `expected-length` (hint) en/of `qti-input-width-*` (klasse).

### Extended text (`qti-extended-text-interaction`, `info§5.48#Data_ExtendedTextInteraction`)
Opbouw: `qti-prompt?`. Blokinteractie.
Attributen: `base` (10), `string-identifier`, `expected-length`, `pattern-mask`,
`placeholder-text`, `max-strings`, `min-strings` (0), `expected-lines` (hint, ±72 tekens per
regel), `format` plain/preformatted/xhtml (plain), `data-patternmask-message`.
Vocabulary (`vocab§1.2.3`): `qti-height-lines-3|6|15`, `qti-counter-up|down`,
`qti-writing-orientation-vertical-lr|rl`.
Valkuilen:
- Bij multiple/ordered (meerdere losse antwoorden) is `max-strings` verplicht, en
  `min-strings` ≤ `max-strings` (STR-01).
- `format="xhtml"` betekent dat de kandidaat opgemaakte tekst invoert; dat raakt de player,
  niet het item.
- Wordt meestal handmatig beoordeeld; scoring (stap 4) en rubric blocks voor de beoordelaar (stap 2,
  groep I) horen erbij.

## Familie 3 — grafisch

Gemeenschappelijk: een achtergrondafbeelding als `img`, `picture` of (verouderd) `object`, direct
na de prompt. Gebieden zijn `qti-hotspot-choice` of `qti-associable-hotspot` met `shape`
(circle, rect, poly, ellipse, default) en `coords` (beide verplicht), plus `hotspot-label`
(alt-tekst van het gebied). specRef `info§7.9#Derived_Coords`, `info§8.29#Enumerated_ShapeEnum`.
Valkuilen voor alle grafische interacties:
- `coords` zijn gehele getallen of percentages; aantal per shape (COORDS-01): rect
  links,boven,rechts,onder; circle x,y,straal; poly x1,y1,…,xn,yn met eerste = laatste punt;
  ellipse is verouderd. **`default`** (hele afbeelding) mag volgens de spec geen coördinaten
  hebben, maar de XSD eist ze; de editor schrijft dan `0,0,100%,100%` (ADR 0011).
- Coördinaten zijn ten opzichte van de afbeelding zoals die in het item staat; verandert
  `width`/`height` van de afbeelding, dan verschuiven de gebieden niet mee.
- De volgorde van de gebieden is de tabvolgorde voor toetsenbordgebruikers, en bij overlap
  wint het eerste. Een default-gebied moet als laatste (HOT-01).
- `hotspot-label` is de alternatieve tekst van een gebied; zonder labels is de vraag
  ontoegankelijk.

### Hotspot (`qti-hotspot-interaction`, `info§5.68#Data_HotspotInteraction`)
Opbouw: `qti-prompt?`, afbeelding, `qti-hotspot-choice+`. Attributen: `min-choices` (0),
`max-choices` (1), `data-min/max-selections-message`. Keuze: `identifier`, `shape`, `coords`,
`hotspot-label`, `template-identifier`, `show-hide`.
Juist antwoord: hotspot-identifier(s). Vocabulary (`vocab§1.2.5`): `qti-selections-dark|light`,
`qti-unselected-hidden`.
Valkuil: de spec raadt hotspot alleen aan als de ruimtelijke positie ertoe doet; anders choice.

### Select point (`qti-select-point-interaction`, `info§5.128#Data_SelectPointInteraction`)
Opbouw: `qti-prompt?`, afbeelding. Geen gebieden in de interactie zelf. Attributen:
`min-choices` (0), **`max-choices` (default 0 = onbeperkt)**.
Juist antwoord: punt(en) `x y` (gehele getallen); scoring meestal via **area mapping** (stap 4).
Valkuilen:
- Door default `max-choices` 0 moet de declaratie zonder verdere instelling `multiple` zijn
  (BIND-03); de meeste auteurs bedoelen één punt (dan `max-choices="1"`, single).
- De gebieden waartegen gescoord wordt staan in de area mapping van de declaratie, niet in de
  interactie, en mogen volgens de spec **niet** aan de kandidaat getoond worden. De editor moet
  ze wel tonen tijdens het bewerken.

### Graphic order (`qti-graphic-order-interaction`, `info§5.61#Data_GraphicOrderInteraction`)
Opbouw: `qti-prompt?`, afbeelding, `qti-hotspot-choice+`. Attributen: `min-choices`, `max-choices`
(geen defaults; zelfde regels als order, ORDER-01). Juist antwoord: geordende hotspot-identifiers.

### Graphic associate (`qti-graphic-associate-interaction`, `info§5.59#Data_GraphicAssociateInteraction`)
Opbouw: `qti-prompt?`, afbeelding, `qti-associable-hotspot+`. Attributen: `min-associations`
(geen default), `max-associations` (1). Gebied: als hotspot-choice plus **`match-max`
(verplicht)**, `match-min` (0), `match-group`. Juist antwoord: ongerichte paren van gebieden.

### Graphic gap match (`qti-graphic-gap-match-interaction`, `info§5.60#Data_GraphicGapMatchInteraction`)
Opbouw: `qti-prompt?`, afbeelding, `(qti-gap-text | qti-gap-img)+`, `qti-associable-hotspot+`.
Attributen: `min-associations`, `max-associations` (1), `data-min/max-selections-message`,
`data-choices-container-width`. Keuzes en gebieden als bij gap match resp. graphic associate.
Juist antwoord: gerichte paren *keuze* → *gebied*; een gebied mag meerdere keuzes krijgen en een
keuze mag meermaals aan hetzelfde gebied (dan herhaalt het paar).
Vocabulary (`vocab§1.2.10`): `qti-choices-top|bottom|left|right`, `qti-selections-dark|light`,
`qti-unselected-hidden`.
Valkuilen: altijd **multiple** (ook met één gebied); geen default-gebied (HOT-01).

### Position object (`qti-position-object-stage` + `qti-position-object-interaction`, `info§5.107`, `info§5.108`)
Opbouw: de **stage** (`qti-position-object-stage`, blok in het item body) bevat de
achtergrondafbeelding en daarna een of meer `qti-position-object-interaction`; elke interactie
bevat de **te verplaatsen** afbeelding (geen prompt).
Attributen interactie: `center-point` (twee gehele getallen: het "ankerpunt" in de te
verplaatsen afbeelding, default het midden), `min-choices` (geen default; als gezet ≥ 1, POS-01),
`max-choices` (1; 0 = onbeperkt).
Juist antwoord: punt(en) op de stage; scoring meestal via area mapping.
Valkuilen: dit is de enige interactie die uit twee niveaus bestaat; meerdere interacties delen
één stage en elk heeft een eigen response-declaratie. De stage kan niet in een `p`.

## Familie 4 — overig

### Slider (`qti-slider-interaction`, `info§5.134#Data_SliderInteraction`)
Opbouw: `qti-prompt?`. Attributen: **`lower-bound`, `upper-bound` (verplicht)**, `step` (1.0),
`step-label` (false), `orientation` (geen default), `reverse`.
Valkuilen:
- De XSD staat **geen negatieve grenzen** toe (type is niet-negatieve double), ook niet
  voor `step`. Een slider van -10 tot 10 kan dus niet geldig worden opgeslagen.
- `upper-bound` ≥ `lower-bound` (MINMAX-05). Bij base-type integer worden de grenzen afgerond.
- Een slider heeft geen beginpositie behalve via de default-waarde van de declaratie; de spec
  wijst op het probleem dat "niet aangeraakt" en "beginwaarde gekozen" niet te onderscheiden zijn.

### Media (`qti-media-interaction`, `info§5.92#Data_MediaInteraction`)
Opbouw: `qti-prompt?`, dan één `audio`, `video` of `object`. Attributen: **`autostart`
(verplicht)**, `min-plays` (0), `max-plays` (0 = onbeperkt), `loop` (false), `coords`.
De response telt hoe vaak het fragment is afgespeeld (integer).
Vocabulary (`vocab§1.2.11`): `data-qti-media-player-controls`, `data-qti-media-player-pause-*`
(staan niet in de XSD; naamgeving in de vocabulary is inconsistent, zie `doubt`).
Valkuilen: `autostart` heeft geen default; `max-plays` 0 is onbeperkt (MINMAX-04, gecorrigeerd).
De media-attributen van `audio`/`video` zelf (`controls`, `loop` …) bestaan daarnaast; `loop` op
de interactie en op het media-element kunnen botsen.

### Drawing (`qti-drawing-interaction`, `info§5.44#Data_DrawingInteraction`)
Opbouw: `qti-prompt?`, de tekenachtergrond als `img`/`picture`/`object`. Geen eigen attributen.
Response: een bestand in hetzelfde formaat als de achtergrond. Handmatige beoordeling.

### Upload (`qti-upload-interaction`, `info§5.165#Data_UploadInteraction`)
Opbouw: `qti-prompt?`. Attribuut: `type` (lijst van MIME-types die verwacht worden).
Response: één bestand. Handmatige beoordeling.

### End attempt (`qti-end-attempt-interaction`, `info§5.45#Data_EndAttemptInteraction`)
Leeg inline-element (een knop). Attributen: **`title` (verplicht**, de knoptekst, bijv. "Hint"),
`count-attempt` (boolean, geen default).
Gedrag: de response is `true` als de kandidaat via deze knop afrondt, anders `false`; de
default-waarde van de declaratie wordt genegeerd.
Valkuilen: het Information Model omschrijft `count-attempt` als "het aantal pogingen", terwijl het
een boolean is; de spec is hier onduidelijk (besloten in ADR 0011). Typisch gebruik is hints in een
adaptief item; dat raakt stap 4/5.

### Custom (`qti-custom-interaction`, `info§5.36#Data_CustomInteraction`)
**Verouderd** ten gunste van PCI. Vrije inhoud en vrije attributen in andere namespaces.
De editor hoeft hem niet te kunnen maken, maar moet hem **lezen, tonen als blok en ongewijzigd
bewaren**.

### Portable custom interaction (`qti-portable-custom-interaction`, `info§5.106#Data_PortableCustomInteraction`)
Opbouw: `qti-prompt?`, `qti-interaction-modules?`, **`qti-interaction-markup`** (verplicht),
`qti-template-variable*`, `qti-context-variable*`, `qti-stylesheet*` en `qti-catalog-info?`
(laatste twee nieuw in 3.0.1).
Attributen: **`custom-interaction-type-identifier`** (verplicht, URI; de spec raadt een URN aan),
`module` (module-id).
- `qti-interaction-modules`: `primary-configuration` (default `modules/module_resolution.js`),
  `secondary-configuration` (default `modules/fallback_module_resolution.js`), met
  `qti-interaction-module+` (`id` verplicht, `primary-path`, `fallback-path`).
- `qti-interaction-markup`: inhoud die aan de module wordt doorgegeven, plus HTML `template`-
  elementen met vrije inhoud.
- `qti-template-variable` (`template-identifier`) en `qti-context-variable` (`identifier`, ook
  `QTI_CONTEXT`) geven variabelen door aan de module.
Valkuilen:
- `module` óf `qti-interaction-modules` moet er zijn (PCI-03).
- Fallback-configuratie heet in het Implementation Guide `fallback-configuration`, in de XSD
  `secondary-configuration`; de editor schrijft de XSD-naam en zet bij import om na bevestiging
  (ADR 0010).
- Het Information Model noemt `modules/module_resolution.js` als default voor beide
  configuraties; de XSD geeft voor de secundaire `modules/fallback_module_resolution.js`. De XSD
  wint; schrijf de waarde liever expliciet.
- Template- en contextvariabelen moeten gedeclareerd zijn (PCI-01, PCI-02).
- De PCI-API (JavaScript) en het module-resolutieformaat staan in `impl` §2.5, §3.7.12 en
  bijlagen C/D; de module-bestanden horen in het pakket. Een "PCI-editor" kan de interactie zelf
  niet kennen: realistisch is markup, modules, variabelen en een voorbeeldweergave via de player.

## Validatieregels die de editors moeten voorkomen of tonen
NEST-01, MINMAX-01 t/m -05, STRID-01, BIND-01 t/m -03, IDREF-01, ORDER-01, POS-01, STR-01, HOT-01,
COORDS-01, PCI-01 t/m -03, SCOPE-01, ID-01, SHOW-01. Ernst en details in
[validatieregels.md](../../validatieregels.md). De meeste zijn te voorkomen door de UI (bijv. min en
max als gekoppeld bereik, cardinality afgeleid van het maximum); de rest hoort in de
problemenlijst.

## Open punten voor deze stap
Punten 1–3 en de `default`-coördinaten zijn besloten in
[ADR 0011](../../besluiten/0011-spec-onduidelijkheden-ronde-1.md), volgens het advies hieronder.

1. ~~**Orientation dubbel** (attribuut én klasse bij choice).~~ Besloten (ADR 0011): bij schrijven
   beide gelijk, bij lezen wint het attribuut, een afwijkende klasse wordt gemeld.
2. ~~**Negatieve sliderwaarden.**~~ Besloten (ADR 0011): de UI begrenst op ≥ 0. Melden bij
   1EdTech ligt bij de opdrachtgever.
3. ~~**`count-attempt`** op end-attempt.~~ Besloten (ADR 0011): tonen als "Counts as an attempt";
   de conformance-tester gaat na wat players doen.
4. **Area mapping bij select point en position object** wordt in stap 4 ontworpen, maar de
   gebieden zijn grafisch; de editors van familie 3 en stap 4 moeten dezelfde tekenfunctie delen.
