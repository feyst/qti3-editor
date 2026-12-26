# 04 — QTI 3.0-scope

> **Bron van waarheid is de officiële 1EdTech-spec, niet dit document.** Deze lijst is een
> startinventaris om het werk te structureren. De volledige, *uit de XSD gegenereerde*
> inventaris staat in `spec/coverage/` (index + een bestand per categorie); uitleg, aantallen en de verschillen met
> deze lijst staan in [docs/spec-inventaris.md](../spec-inventaris.md).

## Normatieve bronnen

- QTI ASI-XSD **3.0.1** (`imsqti_asiv3p0p1_v1p0.xsd`; zelfde namespace als 3.0.0) en het
  ASI Information Model **3.0.1** (1 sep 2024; leidend sinds 2026-12-23, zie `docs/bronnen.md`;
  de `specRef`-anchors komen uit 3.0, met dezelfde nummering)
- QTI 3 *Best Practices and Implementation Guide* 3.0.1 (één document)
- QTI 3 Shared Vocabulary and CSS Classes (`qti-*`-klassen en enkele `data-*`-attributen)
- IMS Content Packaging 1.2 met het QTI 3.0.1-profiel (manifest-XSD), QTI 3.0 Metadata,
  het QTI-profiel van IEEE LOM, curriculum-standards-metadata (CASE) en AfA DRD 3.0
- De standaard-response-processing-templates (`match_correct`, `map_response`,
  `map_response_point`) onder `purl.imsglobal.org/spec/qti/v3p0/rptemplates/`
- PCI: QTI 3 heeft geen apart PCI-document; PCI is gedefinieerd in het Information Model
  (§2.4.4.6, §5.106) en het Implementation Guide (§2.5, §3.7.12, bijlagen C en D)
- De Schematron-regels die in de ASI-XSD zijn ingebed (normatief, maar niet gecontroleerd
  door XSD-validatie)
- QTI 3.0 Conformance and Certification en de publieke 1EdTech-voorbeelden
  (`1EdTech/qti-examples`); de conformance-testpakketten zelf zijn alleen voor leden
- Accessibility: catalog/companion-material-onderdelen en AfA PNP 3.0 voor zover relevant

Versies, URL's en licenties staan in [docs/bronnen.md](../bronnen.md). De 1EdTech-bestanden
mogen niet in deze MIT-repo; `spec/fetch.sh` haalt ze op.

## Startinventaris

**Item (`qti-assessment-item`)** — alle attributen (verplicht: identifier, title,
time-dependent; optioneel: label, `xml:lang`, adaptive, tool-name/-version);
`qti-context-declaration`; `qti-response-declaration` (alle cardinalities:
single/multiple/ordered/record; alle base-types: identifier, boolean, integer, float, string,
point, pair, directedPair, duration, file, uri), `qti-correct-response`, `qti-default-value`,
`qti-mapping`, `qti-area-mapping`; `qti-outcome-declaration` (incl. normal-minimum,
normal-maximum, mastery-value, external-scored, view, interpretation, lookup tables: match-
en interpolation-table); `qti-template-declaration`; `qti-template-processing`;
`qti-stylesheet`; `qti-companion-materials-info`; `qti-assessment-stimulus-ref`;
`qti-item-body`; `qti-catalog-info`; `qti-response-processing` (templates én volledige
expressietaal; ook `qti-response-processing-fragment`); `qti-modal-feedback`.

**Interacties** — choice, order, associate, match, gap-match, inline-choice, text-entry,
extended-text, hottext, hotspot, select-point, graphic-order, graphic-associate,
graphic-gap-match, position-object, slider, media, drawing, upload, end-attempt, custom,
portable-custom-interaction (22). Per interactie álle attributen (shuffle, max-/min-choices,
orientation, expected-length, pattern-mask, format, de `data-*`-attributen die de XSD per
interactie declareert, enz.; op keuzes ook fixed, template-identifier, show-hide) en alle
kind-elementen (prompt, simple-choice, simple-associable-choice, simple-match-set, gap,
gap-text, gap-img, hottext, hotspot-choice, associable-hotspot, inline-choice, label,
position-object-stage; voor PCI interaction-modules/-module, interaction-markup,
template-variable, context-variable).

**Inhoud** — het HTML-subset zoals de QTI 3-XSD het toestaat (75 elementen), MathML,
SSML (als `ssml:*`-elementen plus het attribuut `data-ssml`), ARIA-attributen,
`qti-feedback-block`/`-inline`, `qti-template-block`/`-inline`, `qti-printed-variable`,
`qti-rubric-block` (view, use), XInclude, shared-vocabulary-klassen.

**Toets (`qti-assessment-test`)** — `qti-test-part` (navigation-mode, submission-mode),
`qti-assessment-section` (geneste secties, visible, keep-together),
`qti-assessment-section-ref`, `qti-assessment-item-ref` (categorieën, weights,
variable-mapping, template-defaults), `qti-selection`, `qti-ordering`,
`qti-adaptive-selection`, `qti-time-limits`, `qti-item-session-control`,
`qti-pre-condition`, `qti-branch-rule`, `qti-outcome-processing`, `qti-test-feedback`,
`qti-rubric-block`; op testniveau ook context- en outcome-declaraties en stylesheets.

**Stimulus** — `qti-assessment-stimulus` als zelfstandig bewerkbaar document.

**Catalog en companion materials** — `qti-catalog`, `qti-card`, `qti-card-entry`,
`qti-html-content`, `qti-file-href`; calculator, rule, protractor, digital/physical material.

**Verpakking** — `imsmanifest.xml` (CP 3.0.1: `schemaversion` 3.0.1, 20 resource-typen),
afhankelijkheden, bestanden/media, metadata (QTI-metadata, LOM, CASE, AfA DRD), import en
export als .zip.

## Dekkingsmatrix

De matrix (`spec/coverage/index.json` plus één `spec/coverage/<categorie>.json` per categorie,
ADR 0008; gegenereerd door
`spec/tools/generate-inventory.mjs` + handmatig verrijkt) heeft een rij per XSD-element en
per (effectief) attribuut, plus rijen voor de ingebedde Schematron-regels (`constraint`) en
voor de shared-vocabulary-klassen buiten de XSD (`vocabulary-*`). Naast `id`, `kind`,
`category` en de typegegevens (zie [spec-inventaris](../spec-inventaris.md)) zijn de velden:

| Veld | Betekenis |
|---|---|
| `xsdPath` | Element/attribuut in de XSD |
| `specRef` | Paragraaf + anchor, vorm `<doc>§<sectie>#<anchor>` (bijv. `info§5.30.1#DataCharacteristic_ChoiceInteraction.Attr_shuffle`) |
| `uiLocation` | Waar in de UI in te stellen (scherm/paneel/control-id) |
| `modelPath` | Waar in het interne model |
| `tests` | Test-id's die dit dekken (round-trip, UI, validatie) |
| `status` | todo / ontwerp / gebouwd / getest |

Een test in CI faalt als een XSD-element of -attribuut **geen** `uiLocation` of **geen**
test heeft (na de opbouwfase; tot die tijd rapporteert hij het percentage per categorie). Zo
is "volledig feature-compleet" meetbaar in plaats van een belofte.

**Dekking per declaratie (ADR 0008).** Een attribuut dat in een basistype is gedeclareerd
(veld `declaredIn`, bijv. `ARIABaseDType` voor alle `aria-*`) mag één keer generiek gedekt
worden: één control en één set tests voor de combinatie `declaredIn` + attribuutnaam dekken dan
alle elementen die het attribuut via dat type krijgen (voor de UI alleen elementen uit
`spec/coverage/reach.json`, gemeten door een test). Die generieke dekkingen staan in
`index.json` (sectie `shared`). Heeft een element voor zo'n attribuut een eigen betekenis of
beperking (bijv. `role` op `h1`, of `class` met per interactie andere shared-vocabulary-klassen),
dan krijgt die rij een eigen `uiLocation`. Rijen van soort `constraint` worden gedekt door de
validatieregels in [validatieregels.md](../validatieregels.md) (`tests` verplicht,
`uiLocation` = de problemenlijst); rijen van soort `vocabulary-*` met een `doubt`-veld zijn
een ontwerpkeuze en tellen niet mee tot ze zijn aangenomen of afgewezen.
