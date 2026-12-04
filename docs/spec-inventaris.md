# Spec-inventaris QTI 3.0

Opgesteld door de `qti-spec-analist`, 2026-11-26. Bron: de XSD's en documenten in
[bronnen.md](bronnen.md). Gegenereerde bestanden: `spec/coverage/index.json` en `spec/coverage/<categorie>.json`
(`node spec/tools/generate-inventory.mjs`; ADR 0008). Alle `specRef`-verwijzingen hieronder hebben de
vorm `<doc>§<sectie>#<anchor>`; `info` = ASI Information Model 3.0, `impl` = Best Practices
and Implementation Guide 3.0.1, `vocab` = Shared Vocabulary, `bind-3.0.1` = ASI
3.0.1-XSD-checklist, `md` = Metadata 3.0.

## Wat de matrix bevat

| Soort rij (`kind`) | Aantal | Herkomst |
|---|---:|---|
| `element` | 426 | Elke elementdeclaratie die vanaf de roots bereikbaar is. Zelfde naam met ander type = aparte rij (`qti-rubric-block[TestRubricBlockDType]`). |
| `attribute` | 7279 | Elk *effectief* attribuut per element (inclusief geërfde, via `extension` en `attributeGroup`), plus 198 wildcard-rijen (`@data-*`, `@{##other}*`). |
| `constraint` | 52 | Schematron-patronen die in de ASI-XSD zijn ingebed. |
| `vocabulary-class` / `-attribute` | 400 / 7 | `qti-*`-klassen en `data-*`-attributen uit `vocab` die níet in de XSD staan. |

Roots: de zes root-elementen van `info` §3 (`qti-assessment-item`, `-test`, `-section`,
`-stimulus`, `qti-outcome-declaration`, `qti-response-processing`), `imscp:manifest` uit
`cp-3.0.1`, en alle globale elementen van `md-3.0`.

Per element: `xsdType`, `contentModel` (compacte notatie: `,` volgorde, `|` keuze, `?*+`
en `{min,max}`; grote keuzes als `%set-NN`, uitgeschreven in `contentSets`), `mixed`,
`children`, `parents`, `specRef`. Per attribuut: `type` (`base`, `enum`, `pattern`,
`facets`, of `list`/`union`), `required`, `default`, `fixed`, `declaredIn` (het complexType
dat het attribuut declareert). Handmatige velden: `uiLocation`, `modelPath` (beide `null`),
`tests` (`[]`), `status` (`"todo"`); de generator bewaart ze per `id`.

Volledigheid is gecontroleerd door alle `<xs:element name>` en `<xs:attribute name>` uit de
ASI-XSD met grep te verzamelen en te vergelijken met de matrix: alle 278 elementnamen en
alle 221 attribuutnamen (plus `xml:lang`, `xml:base`) komen voor. Elke rij heeft een
`specRef`; alle gewone ASI-attributen verwijzen naar hun eigen *characteristic*-anchor
(waar het Information Model een andere naam gebruikt, zoals `language` voor `xml:lang`,
via een aliastabel in `spec/tools/spec-refs.mjs`).

### Aantallen per categorie

De categorieën zijn een redactionele keuze (de XSD kent ze niet), vastgelegd in
`spec/tools/categories.mjs`. Attributen volgen de categorie van hun element.

| Categorie | Elementen | Attributen | Constraints | Vocabulaire |
|---|---:|---:|---:|---:|
| Item (declaraties, item body, stylesheets) | 17 | 59 | 2 | 0 |
| Interacties en hun kind-elementen | 41 | 2050 | 44 | 51 |
| Response processing en expressietaal | 73 | 72 | 1 | 0 |
| Inhoud: HTML5, MathML, XInclude, rubric blocks, printed variables | 80 | 4363 | 4 | 351 |
| Feedback (modal, block, inline, test) | 8 | 194 | 0 | 0 |
| Templates (declaraties, processing, template-content) | 18 | 253 | 0 | 0 |
| Toets (test, test part, sections, outcome processing) | 27 | 119 | 0 | 0 |
| Stimulus | 3 | 67 | 0 | 0 |
| Catalog, companion materials, SSML, toegankelijkheid | 42 | 21 | 1 | 5 |
| Content packaging en metadata (CP, QTI-MD, LOM, CSM, AfA DRD) | 117 | 81 | 0 | 0 |
| **Totaal** | **426** | **7279** | **52** | **407** |

Ter oriëntatie:

- **ARIA domineert de attribuutrijen.** 5499 van de 7279 zijn `role` of `aria-*`; ze komen
  van `ARIABaseDType` (`info§5.2`) en zitten op vrijwel elk inhouds- en interactie-element.
  Uniek gedeclareerd (`declaredIn` + naam) zijn er in ASI 625 attributen; er zijn 225
  unieke attribuutnamen. Voor de UI betekent dit één generiek ARIA-paneel, niet 5499
  controls. De dekkingstest kan per `declaredIn` groeperen (zie twijfelpunt 5).
- **Expressietaal:** 73 elementen, waarvan 64 in de expressiekeuze (`%set-11`, gedeeld door
  RP, outcome processing, template processing, pre-conditions en branch rules).
- **HTML:** 76 HTML-elementen (inclusief `template` in `qti-interaction-markup`), plus
  `m:math`, `xi:include` en 12 SSML-elementen als *externe* rijen.
- **Packaging/metadata:** `imscp` 11, `lom` 65, `qtim` 14, `afa` 18, `csm` 7, `cpext` 2
  elementen.

### Validatie werkt

`node spec/tools/validate.mjs` valideert offline met libxml2 (xmllint, als WebAssembly via
npm `xmllint-wasm`; er is geen systeem-`xmllint` nodig). Getest op het hele officiële
voorbeeldcorpus (`1EdTech/qti-examples@7cde716`, 393 XML-bestanden), elk tegen het schema
uit zijn eigen `xsi:schemaLocation`:

| Schema | Geldig | Ongeldig | Toelichting ongeldig |
|---|---:|---:|---|
| `asi-3.0.0` | 287 | 2 | `qti-rubric-block` zonder verplichte `use`; `fallback-configuration` op `qti-interaction-modules` bestaat in geen van beide XSD's (twijfelpunt 9) |
| `asi-3.0.1` | 64 | 0 | |
| `cp-3.0.0` | 23 | 4 | 2 manifesten verwijzen naar CP 3.0.0 maar zeggen `schemaversion 3.0.1`; 2 gebruiken resource-type `imslti_xmlv1p1`, dat pas in CP 3.0.1 bestaat |
| `result-3.0`, `usagedata-3.0` | 3 | 1 | Eén resultaatbestand is niet well-formed |
| (overgeslagen) | 9 | | LOM-, LTI- en QTI 2.2-usagedata-bestanden zonder QTI 3-root |

Alle 6 standaard-RP-templates zijn geldig. Daarnaast zijn alle 353 ASI-bestanden van het
corpus geforceerd tegen `asi-3.0.1` gevalideerd: 351 geldig; de 2 ongeldige zijn dezelfde
twee die ook tegen 3.0.0 falen. Er is dus geen officieel voorbeeld dat door de stap naar
3.0.1 ongeldig wordt.

**Belangrijke beperking:** XSD-validatie controleert de ingebedde Schematron-regels niet
(zie hieronder). Een document kan dus XSD-geldig zijn en toch de spec schenden.

## 3.0.0 versus 3.0.1

De matrix volgt **ASI 3.0.1** (`imsqti_asiv3p0p1_v1p0.xsd`, Final Release, november 2024).
Dezelfde namespace als 3.0.0; alleen het `schemaLocation` verschilt. Met
`--asi asi-3.0.0` genereert de tool dezelfde inventaris voor 3.0.0; het verschil:

- **Toegevoegd in 3.0.1:** op `qti-stimulus-body` de volledige ARIA-set plus `id`, `class`,
  `lang`, `xml:lang`, `label`, `dir`, `data-catalog-idref`, `data-qti-suppress-tts`
  (56 attributen).
- **Gewijzigd in 3.0.1:**
  - `qti-portable-custom-interaction` mag nu ook `qti-stylesheet*` en `qti-catalog-info?`
    bevatten;
  - `qti-modal-feedback` vereist nu `qti-content-body` (was optioneel);
  - `qti-context-declaration/@identifier` en `qti-context-variable/@identifier` zijn
    `IdentifierDType` geworden (was `xs:ID`/`xs:IDREF`);
  - `qti-outcome-declaration/@normal-minimum` heeft nu default `0.0`;
  - `audio`/`video` `@autoplay|@loop|@muted|@controls` en `track/@default` accepteren
    `true|false|<naam>` (was `xs:boolean`);
  - `table` wordt `(caption?, col*, colgroup*, thead?, (tbody* | tr+), tfoot?)`;
  - `dl` wordt `(dt+ | dd+)*`.
- **CP 3.0.1** vereist `schemaversion` `3.0.1` (3.0.0: `3.0.0`), voegt resource-typen toe
  (o.a. `imslti_xmlv1p1`) en zet `cpext:variant` op `maxOccurs="0"`, waar 3.0.0
  `unbounded` had (twijfelpunt 3).

## Ingebedde Schematron-regels (normatief, niet door XSD-validatie gecontroleerd)

De ASI-XSD bevat in `xs:appinfo` 53 Schematron-patronen (52 met regels), 184 regels en
7399 asserties (`bind-3.0.1#SchematronRules`). xmllint en elke andere XSD-validator negeren
ze. Ze staan als `constraint`-rijen in de matrix. Inhoudelijk:

- **Extensie-attributen** (3 patronen, 6882 asserties): op elementen met een `anyAttribute`
  zijn alleen de gedeclareerde attributen of namen die beginnen met `data-` toegestaan. De
  XSD alleen laat via `##any lax` elk attribuut toe.
- **Geen geneste interacties** (20 patronen `RULE_SET_INTERACTION_xxA`): een interactie mag
  geen andere interactie bevatten.
- **Attribuutconsistentie** (`…xxB`, `INTERACTION-RELATED_1..4`): `max-choices ≥
  min-choices` (tenzij 0), `match-max ≥ match-min`, `upper-bound ≥ lower-bound`,
  `max-plays ≥ min-plays`, `string-identifier ≠ response-identifier`; en eisen aan de
  gebonden response-declaratie (drawing/upload: `base-type="file"`, end-attempt: `boolean`,
  (graphic-)gap-match: `directedPair`, inline-choice: `cardinality="single"`).
- **Overig:** geen `qti-outcome-minimum`/`-maximum`/`qti-test-variables` in item-RP
  (`GENERAL_1`); geen geneste `qti-rubric-block`; `mastery-value` tussen `normal-minimum` en
  `normal-maximum`; geen ARIA-`role` op `source`, en op `h1` alleen `heading`, `tab` of
  `presentation` (`ARIA_ROLES_1`; alleen `h1`, niet `h2..h6`); PCI-`qti-context-variable`
  en `-template-variable` moeten naar een bestaande declaratie verwijzen.

Fouten en zwaktes in de Schematron zelf (twijfelpunt 4; uitgewerkt in de regelcatalogus
`spec/rules/catalog.json` en [validatieregels.md](validatieregels.md)):

- De nestingregels (`…_01A` t/m `…_20A`) bevatten elf verschillende typfouten in elementnamen
  (o.a. `qti-ordeer-interaction`, `qti-uploadd-interaction`, `qi-gap-match-interaction`), waardoor
  per interactie een paar combinaties niet worden gecontroleerd.
- `RULE_SET_INTERACTION_13B` (`max-plays ≥ min-plays`) kent de uitzondering `max-plays="0"`
  (= onbeperkt) niet.

- `RULE_SET_INTERACTION_20A` gebruikt context `//qti:qti-custom-interation` (typfout); de
  regel voor `qti-custom-interaction` vuurt nooit.
- `RULE_SET_INTERACTION_20B` test `@templateIdentifier`, maar het attribuut heet
  `template-identifier`; elke PCI met een `qti-template-variable` faalt dus op deze regel.
- `RULE_SET_SPECIFIC_CLASS_RESPONSEDEC` regel 1 test `@max-choices` op
  `qti-inline-choice-interaction`, dat dat attribuut niet heeft; de regel vuurt nooit.
- De base-type-asserties (bijv. `INTERACTION_18B`: "base-type must be directedPair") testen
  of er *ergens* in het document zo'n declaratie is, niet of de declaratie van díe
  interactie klopt.

## Vergelijking met de startinventaris in 04

### Onjuist of onnauwkeurig (gecorrigeerd in 04)

1. **Item-attribuut `language`.** Zo heet de eigenschap in het Information Model
   (`info§4.1.4#RootCharacteristic_AssessmentItem.Attr_language`); in de XML (XSD) is het
   attribuut `xml:lang`. Een attribuut `language` is XSD-ongeldig. Verder zijn
   `identifier`, `title` en `time-dependent` verplicht; `label` en `adaptive` (default
   `false`) optioneel.
2. **`qti-outcome-declaration` "normal-/min-/max":** de attributen heten `normal-minimum`,
   `normal-maximum` en `mastery-value`; daarnaast `view`, `interpretation`,
   `long-interpretation`, `external-scored` (`externalMachine|human`) en
   `variable-identifier-ref` (`info§4.5`).
3. **"SSML-attributen":** SSML zit in QTI 3 als **elementen** in de SSML 1.1-namespace
   (`ssml:speak`, `ssml:prosody`, `ssml:say-as`, … 12 stuks, `info§2.13.2#SSML`) plus het
   attribuut `data-ssml`; niet als losse attributen.
4. **"PCI 1.0 zoals opgenomen in QTI 3.0":** de QTI 3-documentset heeft geen apart
   PCI-document. PCI is gedefinieerd in het Information Model (§2.4.4.6, §5.106) en het
   Implementation Guide (§2.5, §3.7.12, bijlagen C en D); dat zijn de bronnen.
5. **"Implementation Guide en Best Practices"** is één document: *Best Practices and
   Implementation Guide*, versie **3.0.1**. Het Information Model is versie **3.0** (er is
   geen 3.0.1-versie); de XSD is 3.0.1.
6. **Interactie-kind-elementen "fixed", "template-identifier/show-hide"** zijn attributen,
   geen kind-elementen.

### Ontbrak in 04 (toegevoegd in 04, volledig in de matrix)

- **Item:** `qti-context-declaration`; `qti-response-processing-fragment`; lookup tables
  `qti-match-table-entry`/`qti-interpolation-table-entry`; `qti-default-value`/`qti-value`.
- **Interacties:** kind-elementen `qti-simple-associable-choice`, `qti-simple-match-set`,
  `qti-gap-text`, `qti-gap-img`, `qti-associable-hotspot`, `qti-hotspot-choice`,
  `qti-position-object-stage`, `qti-label` (inline choice), en voor PCI
  `qti-interaction-modules`/`-module`, `qti-interaction-markup`, `qti-template-variable`,
  `qti-context-variable`.
- **Catalog/toegankelijkheid:** `qti-catalog`, `qti-card`, `qti-card-entry`,
  `qti-html-content`, `qti-file-href`; companion materials `qti-calculator`, `qti-rule`,
  `qti-protractor`, `qti-digital-material`, `qti-physical-material` met kinderen.
- **Toets:** `qti-adaptive-selection` (met `qti-adaptive-engine-ref`,
  `qti-adaptive-settings-ref`, `qti-metadata-ref`, `qti-usagedata-ref`); `xi:include` in
  secties; `qti-context-declaration`, `qti-stylesheet` en `qti-time-limits` op testniveau;
  `qti-outcome-processing-fragment`; `qti-exit-test`.
- **Inhoud:** het HTML-subset is exact 75 elementen (plus `template`), inclusief verouderde
  (`acronym`, `big`, `tt`) en zonder o.a. `mark`, `main`, `time`, `del`/`ins`, `iframe`,
  `canvas`, formulierelementen en inline `svg`.
- **Verpakking:** de 20 resource-typen van CP 3.0.1, QTI-metadata (`qtim:qtiMetadata`),
  het LOM-profiel, curriculum-standards-metadata (CSM/CASE) en AfA DRD
  (`accessForAllResource`) in `imscp:metadata`.
- **Standaard-RP-templates** (`match_correct`, `map_response`, `map_response_point`) als
  normatieve bestanden.

## Normatief maar niet uit de XSD af te leiden

Deze onderdelen moeten met tests en spec-tekst worden gedekt; de matrix bevat ze alleen
waar vermeld.

| Onderdeel | Bron | In de matrix? |
|---|---|---|
| Semantiek van response processing: elke operator, NULL-afhandeling, typeregels, `qti-exit-response` | `info§2.5`, `info§2.11` + klassebeschrijvingen §5 | Alleen als element; semantiek via RP-tabeltests (06, laag 4) |
| De drie standaard-RP-templates en hun gedrag | `info§2.5.1`, `spec/rptemplates/` | Nee (bestanden) |
| Item-sessielevenscyclus, ingebouwde variabelen (`numAttempts`, `duration`, `completionStatus`) | `info§2.2.1`, `info§2.2.2` | Nee |
| Template processing: volgorde, `qti-template-constraint` (herhalen, verwacht maximum 100 iteraties, eindig), `template-identifier`/`show-hide` | `info§2.7`, `info§5.150` | Alleen als element/attribuut |
| Toetsgedrag: navigation/submission mode, selection/ordering, pre-conditions, branch rules, time limits, item session control | `info§2.8`, `impl§4` | Alleen als element/attribuut |
| Outcome processing en testvariabelen | `info§2.9` | Alleen als element |
| Ingebedde Schematron-regels | `bind-3.0.1#SchematronRules` | Ja, `constraint`-rijen |
| Referentiële integriteit (bijv. `response-identifier` → bestaande `qti-response-declaration`, `href` → bestand in package) | Klassebeschrijvingen `info§5` | Nee |
| Shared vocabulary: `qti-*`-klassen en `data-*`-attributen buiten de XSD | `vocab` §1–2 | Ja, `vocabulary-*`-rijen |
| PCI-API (JavaScript-interfaces, communicatiebrug, JSON-binding van variabelen, module-resolutieformaat) | `impl§2.5`, bijlagen C en D | Nee |
| `format` van `qti-printed-variable` (printf-achtige syntaxis) | `impl` bijlage E | Alleen als attribuut |
| Catalog-gebruik en PNP-koppeling (welke kaart bij welke support) | `impl§5`, bijlage A | Nee |
| Packaging-regels (zip-structuur, `href`-resolutie, afhankelijkheden, varianten) | `impl§6`, CP 1.2 | Alleen manifest-XSD |
| Conformance-niveaus en featurelijst | `conf` §3, bijlage A | Nee; bruikbaar als prioritering |
| Inhoud van MathML en SSML | W3C MathML 3, SSML 1.1 | Alleen het instappunt (`m:math`, `ssml:*`) |
| Result reporting en usage data | `result-3.0`, `usagedata-3.0` | Nee (buiten editorscope) |

## Aanvullende bevindingen (tweede ronde)

Gevonden bij het opstellen van de regelcatalogus en de briefs voor stap 2 en 3. Regels staan in
[validatieregels.md](validatieregels.md); besluitbehoefte staat in de briefs als open punt.

1. **libxml2 controleert geen IDREF-integriteit**, Xerces wel (getest met beide). Dubbele ID's
   vangt libxml2 wel. Afgedekt met regel IDREF-01; architect is geïnformeerd.
2. **`qti-response-declaration/@identifier` is xs:ID** en `qti-text-entry-interaction/@response-identifier`
   en `@string-identifier` zijn xs:IDREF (bij alle andere interacties gewone identifiers).
   Element-`id`'s en response-identifiers delen dus één naamruimte.
3. **`aria-keyshorts`**: op lege elementen (`img`, `br`, `hr`, `col`, `source`, `track`,
   text-entry, end-attempt, `qti-gap`, `qti-hotspot-choice`, `qti-associable-hotspot`) declareert
   de XSD `aria-keyshorts` in plaats van `aria-keyshortcuts` (typfout in `ARIABaseEmptyDType`,
   `info§7.1.44`). Open punt in de brief van stap 2.
4. **Slidergrenzen kunnen niet negatief** zijn (`NonNegativeDoubleDType`); een slider van -10 tot
   10 is niet geldig uit te drukken.
5. **Shape `default`**: het Information Model zegt "geen coördinaten", de XSD eist `coords` met
   minstens drie waarden (COORDS-01).
6. **PCI `secondary-configuration`**: default volgens het Information Model
   `modules/module_resolution.js`, volgens de XSD `modules/fallback_module_resolution.js`.
7. **De nestingregels in de Schematron** bevatten naast de typfout in de context elf foute
   elementnamen in de asserties (zie ADR 0007 en NEST-01).

## Twijfelpunten

**Stand 2026-11-26:** besloten door de lead. 1–2 (licentie): ligt bij de opdrachtgever.
3: [ADR 0009](besluiten/0009-cp-varianten.md). 4: [ADR 0007](besluiten/0007-schematron-regels.md),
regels in [validatieregels.md](validatieregels.md). 5 en 10: [ADR 0008](besluiten/0008-dekking-per-declaratie.md)
(de matrix is nu per categorie gesplitst). 6: [ADR 0006](besluiten/0006-doelversie-qti-3-0-1.md).
7–8: vocabulaire nagelopen, twijfelachtige tokens hebben een `doubt`-veld; het aanbod in de UI
is een keuze in ontwerpstap 2. 9: [ADR 0010](besluiten/0010-pci-fallback-configuration.md).
De tekst hieronder is het oorspronkelijke advies.

1. **Licentie van de matrix.** Wij lezen de 1EdTech-licentie zo dat een lijst van namen,
   typen en anchors (zonder spec-tekst) onder "utilize … for the purpose of developing
   products that implement this Specification" valt en in de MIT-repo mag. De licentie
   verbiedt "modifications or derivatives of 1EdTech documents"; of een gegenereerde
   inventaris een *derivative* is, laat de licentie open. Advies: de opdrachtgever laat dit
   bevestigen (eventueel door 1EdTech) vóór de repo publiek wordt.
2. **Gebruik van de voorbeelden door niet-leden.** Het `NOTICE`-bestand van `qti-examples`
   zegt dat de voorbeelden beschikbaar zijn "to IMS Members". De repo is publiek, maar of
   niet-leden ze voor tests mogen gebruiken staat er niet. Wij gebruiken ze lokaal en in CI
   via `fetch.sh` en verspreiden ze niet.
3. **`cpext:variant` in CP 3.0.1** heeft `maxOccurs="0"`, terwijl `impl§6.6` packaging
   variants beschrijft en CP 3.0.0 ze toestond. De spec spreekt zichzelf hier tegen; de
   3.0.1-CP-XSD heeft bovendien status "Candidate Final". Voorlopig: geen varianten
   schrijven (de XSD wint), wel lezen. Vraagt een ADR.
4. **Fouten in de ingebedde Schematron** (zie boven). Voorstel: als we Schematron gaan
   draaien, passen we de *bedoelde* regels toe (typfout `interation` gecorrigeerd,
   `template-identifier` in plaats van `templateIdentifier`, base-type gekoppeld aan de
   eigen `response-identifier`) en laten we de dode inline-choice-regel weg. Dat is een
   interpretatie, dus een ADR waard; de officiële 1EdTech-validator kan anders oordelen.
5. **Granulariteit van de dekkingstest.** 04 eist een `uiLocation` per attribuut; met 5499
   ARIA-rijen is dat alleen haalbaar als één generiek control veel rijen dekt. Voorstel: de
   dekkingstest accepteert een `uiLocation` die via `declaredIn` voor alle elementen met
   dat attribuut geldt. Dat is een besluit voor de lead/architect, de matrix ondersteunt
   beide.
6. **Doelversie.** Wij nemen ASI **3.0.1** als validatiedoel (recentste Final Release,
   zelfde namespace). Veel bestaand materiaal (ook 287 officiële voorbeelden) verwijst
   naar 3.0.0. Open: welke `schemaLocation` schrijft de editor, en moet hij ook 3.0.0-geldig
   blijven? Door de verschillen hierboven kan output niet altijd beide zijn (bijv.
   `qti-modal-feedback` zonder `qti-content-body`). Vraagt een ADR.
7. **Shared vocabulary is intern inconsistent.** `vocab` §1.2.11.2–4 noemt
   `qti-media-player-pause-*` "data-attribute" en de tekst noemt ze ook zonder `data-`; alleen
   het overzicht in §1.2 heeft `data-qti-media-player-pause-*` (wij schrijven de `data-`-vorm en
   lezen beide, ADR 0047 §4); §1.1.5.1 beschrijft `qti-writing-mode-vertical-tb`
   als "horizontal" terwijl §2.13 `qti-writing-mode-horizontal-tb` noemt;
   `qti-writing-orientation-vertical-*` (§1.2) staat niet in §2; `qti-gap-placement` komt
   alleen in het overzicht van §1.2 voor. Al deze tokens staan in de matrix; welke de
   editor aanbiedt is een ontwerpkeuze.
8. **De vocabulaire-extractie is heuristisch** (tokens uit de HTML, met een kleine
   ruislijst in `spec/tools/vocab.mjs`). De XSD-rijen zijn exact; de 406 vocabulaire-rijen
   zijn met het oog nagelopen; 17 twijfelachtige hebben een `doubt`-veld met de reden
   (`data-qti-aria-details` is ruis en de drie `pause`-rijen zijn opgelost: ADR 0047 §4).
9. **PCI-moduleconfiguratie: XSD en Implementation Guide spreken elkaar tegen.** `impl`
   §3.7.12.4 ("Associating a PCI module to the interaction") zegt dat de auteur de fallback-configuratie zet met het attribuut
   `fallback-configuration`; de XSD (3.0.0 én 3.0.1) kent op `qti-interaction-modules`
   alleen `primary-configuration` en `secondary-configuration`. Een officieel voorbeeld
   (`packaging/pci/src/fractions_deps_2.xml`) volgt het Implementation Guide en is daardoor
   XSD-ongeldig. Voorlopig wint de XSD (elke output moet XSD-geldig zijn); bij import
   `fallback-configuration` als `secondary-configuration` lezen is een kandidaat-ADR.
10. **`matrix.json` is 5,6 MB.** Werkbaar, maar groot voor diffs. Als dat stoort kan de
    generator per categorie splitsen; nu niet gedaan.
