# Dekkingsaudit: kan elke QTI 3-feature via de UI worden ingesteld?

Stand 2026-12-04, door ontwerper-a. Harde eis: `docs/specs/01-visie-en-uitgangspunten.md`. Inventaris:
`spec/coverage/` (426 elementen, 7.279 attribuutrijen, 52 constraints, 407 vocabulaire-rijen; ADR 0008).
In de matrix is `uiLocation` nog overal leeg. Deze audit vult dat voorlopig in vanuit de besloten
ontwerpen. Het is een ontwerpaudit: wat gebouwd is, staat in de matrix zelf (`status`).

**Bronnen per stap.**
- Besloten: stap 1 (ADR 0012), 2 (0019), 3a/3b/3c (0023, 0027, 0032), 4 (0034), 5 (0042, variant D),
  6 (0045, variant D) en 7 (0043, variant B). Gebruikt zijn de `definitief/kaart.md` of de kaart van de
  winnende variant, plus de "overnemen"- en "herstellen"-punten van de ADR.
- Lopend, nog zonder ADR: stap 8 (alleen mijn eigen variant A; die van B en C heb ik niet geopend),
  stap 9 en 10 (alleen de spec-brief, geen varianten bekeken) en stap 11 (mijn variant A).

**Legenda.**

| Code | Betekenis |
|---|---|
| **B** | Besloten ontwerp met een vaste plek in de UI (ADR + pad). Dit telt als dekking, ook als die plek alleen ontworpen is en nog niet gebouwd. |
| **L** | Lopende stap: de spec-brief vraagt het en een variant geeft het een plek, maar er is nog geen besluit. |
| **X** | Bewust niet in de UI, met een ADR; lezen en bewaren blijft verplicht. |
| **—** | Nergens: geen besloten of lopend ontwerp maakt dit instelbaar. |

Paden staan in de UI-taal (Engels), zoals in de kaarten. "S2 §E" betekent:
`docs/ontwerpen/02-item-documentvlak/definitief/kaart.md`, groep E.

## 1. De "nergens"-lijst en de open uitzonderingen

| # | Element/attribuut | Huidige stand | Voorstel |
|---|---|---|---|
| 1 | `object` + `param` (`name`, `value`, `valuetype`, `type`) in de inhoud | S2 §E: "alleen lezen en bewaren; niet aangeboden bij invoegen (verouderd)". Als achtergrond van grafische interacties is `object` wel te kiezen (S3b, S3c). | **Stap 2**: *Insert › More › Embedded object (old)…* met data, type en maat, en in Properties een tabel *Parameters* (naam, waarde, valuetype). Wil het team dat niet, dan een ADR-uitzondering zoals bij de match table. |
| 2 | `qti-custom-operator` (`class`, `definition`, vrije attributen) | S4 §4G: gelezen en exact bewaard; rij alleen-lezen. | **Stap 4**: *Insert function › G. Extension › Custom operator…* met class, definition en argumenten als formule. De preview meldt "not previewable" (PREV-03, stap 11). |
| 3 | `qti-custom-interaction` | S3c: kaart "Outdated custom question", niet te maken of te wijzigen. Er is geen ADR die dit als uitzondering vastlegt. | **Spec-analist + ADR**: uitzondering in de matrix (verouderd ten gunste van PCI), of in **stap 3c** een bronveld voor de markup, zoals bij `qti-interaction-markup`. |
| 4 | `qti-response-processing/@template-location` | S4 §3: gelezen en bewaard, niet instelbaar. | **Stap 4**: Points › bij standaardscoring *More › Template file location*. |
| 5 | `loop` op `audio`/`video` binnen `qti-media-interaction` | S3c: niet aangeboden, omdat `loop` van de interactie het regelt. | **Stap 3c**: bij een afwijkende waarde de melding uit de kaart, met als fix "Use the question's setting". Anders een ADR-uitzondering. |
| 6 | Uitbreidingen (`{##other}`) op `qti-selection` en `qti-ordering` | S8 (mijn A): "extra settings from another tool", alleen lezen. | **Stap 8**: alleen lezen en bewaren is juist: het zijn geen QTI-features. Wel uitsluiten in de matrix. |
| 7 | `qti-outcome-processing-fragment`, `xi:include` in een toets | S8 (mijn A): vergrendelde rij "Included rules". | **Stap 8**: zoals stap 4 (*Group of rules*, S4 §3) en *Insert › Shared fragment* (S2 §L). Mee te nemen in de ADR van stap 8. |
| 8 | QTI-metadata `qtim:*` (14 elementen) | Spec-brief 10, open punt 3 (ADR 0015): de editor genereert ze, alleen `toolVendor` en `scoringMode` met de hand. | **Stap 10**: *Package › Properties › QTI metadata* als alleen-lezen weergave, met `toolVendor` en `scoringMode` bewerkbaar. Afgeleide velden horen als uitzondering "afgeleid" in de matrix. |
| 9 | LOM-velden die het QTI-profiel niet aanraadt: `structure`, `aggregationLevel`, `technical/requirement` (+ `orComposite`, `type`, `name`, `minimumVersion`, `maximumVersion`), `installationRemarks`, `otherPlatformRequirements`, `duration`, `interactivityType`, `interactivityLevel`, `semanticDensity`, `intendedEndUserRole`, `typicalAgeRange`, `difficulty`, `annotation`, `classification`/`taxonPath`/`taxon` | Spec-brief 10 §3 noemt de categorieën, maar vraagt niet om een plek in de UI voor de afgeraden velden. | **Stap 10**: naast het gewone formulier *All metadata (LOM)…*: een boom met alle 65 elementen. Afgeraden velden staan alleen daar, met "not recommended by the QTI profile". |
| 10 | `aria-keyshorts` op lege elementen | **X** volgens ADR 0011, maar de matrix heeft er geen uitzondering voor; alleen ADR 0014 en 0015 staan erin. | **Matrix-bijhouder**: uitzondering met scope `ui` en ADR 0011 toevoegen. |
| 11 | `qti-match-table` + `-entry` | **X** ADR 0014 (uitzondering staat in de matrix). | Niets. |
| 12 | AfA DRD `afa:*` (18 elementen), `cpext:variant`/`cpext:metadata` | **X** ADR 0009/0015 (uitzondering staat in de matrix). | Niets. |
| 13 | Vier `doubt`-rijen in de vocabulaire (`data-qti-aria-details`, `data-qti-media-player-pause-*`) | B in S3c (*Player of the test (uncertain)*) en S7. Ze tellen niet mee zolang ze niet zijn aangenomen of afgewezen. | **Spec-analist**: aannemen of afwijzen. |

Alleen schets in een lopende stap (nog geen gat, wel een risico voor de ADR):
- Stap 8, mijn A: `qti-adaptive-selection` met `qti-adaptive-engine-ref`, `-settings-ref`,
  `qti-usagedata-ref` en `qti-metadata-ref`; verder `qti-assessment-section-ref`, `qti-rubric-block` en
  `qti-stylesheet` op toetsniveau, `qti-test-feedback access="during"` en declaraties op toetsniveau.
- Stap 11, mijn A: `duration` (bij time-dependent), de end-attempt-knop in de preview, en de
  geldigheidscontrole buiten `min-choices`.

## 2. Gemeenschappelijke attributen (ADR 0008: één generieke control per declaratie)

| Declaratie (`declaredIn`) | Attributen | Waar | Stand |
|---|---|---|---|
| `BaseSequence*DType` (8 varianten, ±1.030 rijen) | `id` | S2 §J *Advanced › ID*; interacties: *Answer variable and more › ID* (S3a/3b/3c) | B 0019/0023 |
| | `class` | S2 §J/§K *Look and classes*, *All style classes…* | B 0019 |
| | `lang`, `xml:lang` | S2 §J veld *Language* (ADR 0016; nooit raden: ADR 0038) | B 0019/0038 |
| | `label` | S2 §J *Advanced › Authoring label* (+ `tool-name`/`-version`, LABEL-01) | B 0019 |
| | `xml:base` | S2 §J *Advanced › Base address* | B 0019 |
| | `dir` | S2 §J *Direction* | B 0019 |
| | `data-catalog-idref` | S7 *Alternative for …* (één catalog per stuk inhoud) | B 0043 |
| | `data-qti-suppress-tts` | S7 *Don’t read “…” aloud*; Properties › *Reading aloud* (schrijft `computer-read-aloud`) | B 0043 |
| | `data-ssml` | S7 *How “…” sounds* (vorm 2) | B 0043 |
| | `data-*` | S2 §J *Advanced › Add data-… attribute* (EXT-01) | B 0019 |
| | `response-identifier` (Full/RIdent) | Afgeleid bij invoegen; *Answer variable › Name* (S3a) | B 0023 |
| `ARIABaseDType`, `ARIABaseEmptyDType` (±5.500 rijen, 47 attributen) | `aria-label`, `-describedby`, `-live`, `-hidden`, `role` | S7 *For screen readers (ARIA)*; `role` beperkt per element (S2 §J, ARIA-01/02) | B 0043 |
| | de overige 42 `aria-*` | S7: algemene attributenlijst, één control per attribuut; IDREF's met een keuzelijst | B 0043 (ontwerp) |
| | `aria-keyshorts` op lege elementen | niet aangeboden | X 0011 (zie §1 #10) |

## 3. Item, declaraties, stylesheets (17 elementen)

| Element | Attributen | Waar | Stand |
|---|---|---|---|
| `qti-assessment-item` | identifier, title, label, xml:lang, tool-name/-version, adaptive, time-dependent, data-* | S1 *Item › Properties* (bestand); title bij eerste keer opslaan; xml:lang via AUTH-16-fix (ADR 0038) | B 0012 |
| `qti-item-body` | gemeenschappelijk | het vel zelf (S2); kantlijn en Properties | B 0019 |
| `qti-response-declaration` | identifier, cardinality, base-type | afgeleid bij invoegen; *Answer variable* (S3a); Variables (S4 §1) | B 0023/0034 |
| `qti-outcome-declaration` | alle 11 (view, interpretation, long-interpretation, normal-min/max, mastery-value, external-scored, variable-identifier-ref …) | S4 §1 Variables › details | B 0034 |
| `qti-context-declaration` | identifier, cardinality, base-type | S4 §1/§6 *New variable… › Context value* | B 0034 |
| `qti-correct-response`, `qti-default-value` | interpretation | sleutel op het vel (S3a); *Starting value*; S4 §2 | B 0023/0034 |
| `qti-value` | field-identifier, base-type (record) | S4 Variables (record-waarden), FIELD | B 0034 |
| `qti-mapping`, `qti-map-entry` | lower/upper-bound, default-value; map-key, mapped-value, case-sensitive | S4 §2 Points; S3a *Ignore capitals* | B 0034/0020 |
| `qti-area-mapping`, `qti-area-map-entry` | idem; shape, coords | S3b (de pen) + S4 §2 | B 0027/0034 |
| `qti-interpolation-table` (+ entry) | default-value; source-value, include-boundary, target-value | S4 §5 *Conversion table* | B 0034 |
| `qti-match-table` (+ entry) | — | alleen-lezen kader | X 0014 |
| `qti-stylesheet` | href, type, media, title | S2 §K *Format › Item stylesheets…* | B 0019 |
| `qti-catalog-info` | — | S7 (catalog per stuk inhoud) | B 0043 |
| `qti-companion-materials-info` | — | S7 *Materials…* | B 0043 |
| `qti-assessment-stimulus-ref` | identifier, href, title | S1 *Insert › Shared stimulus…*; spec-brief 9 §2 | B 0012 / L stap 9 |

## 4. Interacties en hun kind-elementen (41 elementen)

Bij alle interacties: één anatomie (ADR 0023): de sleutel op het vel, *How students answer*, *Look*
(shared-vocabulary-klassen) en *Answer variable and more*. Alle eigen attributen van de interactie staan in
de kaart van de stap; de strenge controle (attribuutnaam in backticks of als `@naam`) vond er geen enkele
die ontbreekt.

| Element(en) | Waar | Stand |
|---|---|---|
| choice, order, match, associate, gap-match, inline-choice, hottext | S3a "Familie 1" (per interactie een sectie) | B 0023 |
| text-entry, extended-text (incl. pattern-mask, data-patternmask-message, format, placeholder-text, string-identifier, counter) | S3a "Familie 2" | B 0023 |
| hotspot, select-point, graphic-order, graphic-associate, graphic-gap-match, position-object (+ stage) | S3b "Per interactie"; gebieden met de pen | B 0027 |
| slider, media, drawing, upload, end-attempt | S3c "Per interactie" (de zin als formulier) | B 0032 |
| portable-custom-interaction, `qti-interaction-modules`/`-module`, `qti-interaction-markup` (+ `template`), `qti-template-variable`, `qti-context-variable` | S3c "Portable custom interaction" (ADR 0010) | B 0032 |
| custom-interaction | alleen lezen | — (§1 #3) |
| simple-choice, simple-associable-choice, simple-match-set, inline-choice, hottext, gap, gap-text, gap-img, hotspot-choice, associable-hotspot (identifier, fixed, template-identifier, show-hide, match-group, match-max/min, shape, coords, hotspot-label, object-label, top/left, required) | rijen op het vel (S3a "Keuzes (gemeenschappelijk)", S3b); `template-identifier`/`show-hide` via *Shown only when* (S6) | B 0023/0027/0045 |
| `qti-prompt`, `qti-label` | S2 §G (prompt op het vel); S3a *Visible label* | B 0019/0023 |
| interactiespecifieke `data-*` (data-min/max-selections-message, data-choices-container-width, data-first-column-header, data-prompt, data-qti-media-player-*) | in de sectie van de interactie (S3a/S3c) | B 0023/0032 |

## 5. Response processing en expressietaal (73 elementen)

| Element(en) | Waar | Stand |
|---|---|---|
| `qti-response-processing` (template) | S4 §0: Points "Standard scoring … written as template X" | B 0034 |
| `@template-location` | gelezen en bewaard | — (§1 #4) |
| response-condition/-if/-else-if/-else, set-outcome-value, lookup-outcome-value, exit-response, response-processing-fragment | S4 §3 tabblad Rules (If / Otherwise if / Otherwise, *Group of rules*) | B 0034 |
| alle 64 expressies, groep A–F (incl. any-n min/max, equal tolerance-*, equal-rounded, round-to, math-operator/-constant name, stats-operator, string-match, substring, pattern-match, inside, index, repeat, random-*, field-value, test-functies met section-identifier/include-/exclude-category/weight-identifier) | S4 §4 *Insert function* + *Function arguments* | B 0034 |
| `qti-custom-operator` | alleen-lezen rij | — (§1 #2) |

## 6. Inhoud: HTML5, MathML, XInclude, rubric, printed variable (80 elementen)

| Element(en) | Waar | Stand |
|---|---|---|
| p, h1–h6, address, blockquote, pre, div, hr, section/article/aside/header/footer/nav, details/summary, figure/figcaption | S2 §A (Paragraph style, Insert › Layout section, Expandable section) | B 0019 |
| em, strong, b, i, sub, sup, span, br, code, kbd, samp, var, cite, dfn, abbr, acronym, q, small, big, tt, label, bdi, bdo, ruby/rb/rt/rtc/rp, a (href, type) | S2 §B (Format, More text styles, Ctrl+K, Insert › Ruby text) | B 0019 |
| ul, ol, li, dl, dt, dd | S2 §C | B 0019 |
| table, caption, colgroup, col, thead, tbody, tfoot, tr, th, td (summary, span, headers, scope, abbr, axis, rowspan, colspan, align, valign) | S2 §D (*Properties › Table / Cell*) | B 0019 |
| img, picture, source (src, alt, longdesc, srcset, media, sizes …), audio, video, track (alle attributen) | S2 §E (Picture-dialoog, *Insert › Audio or video…*, *Captions and subtitles*) | B 0019 |
| object, param | alleen lezen | — (§1 #1) |
| `m:math` (+ MathML via xs:any) | S2 §F *Insert equation* (Alt+=); attributen op formules ADR 0039 | B 0019/0039 |
| `xi:include` | S2 §L *Insert › Shared fragment (XInclude)…* | B 0019 |
| `qti-printed-variable` (identifier, format, base, index, power-form, field, delimiter, mapping-indicator) | S2 §H *Insert › Printed variable* + Properties; *Number format* (ADR 0035, 0045) | B 0019/0035 |
| `qti-rubric-block` (view, use) + content-body | S2 §I *Insert › Instructions for a role*; scorer-instructies S3c | B 0019/0032 |
| shared-vocabulary-klassen (400 rijen: layout, width, height, margin, padding, list, text, display, float, well, bordered, input, labels, choices, counter …) | S2 §K *Look and classes* (±14 per doel) + *All style classes…*; interactieklassen in S3a/3b/3c *Look* | B 0019/0023 |
| `data-qti-a11y-content-role`, `data-qti-aria-*` | S7 *This text is*; algemene ARIA-lijst | B 0043 |

## 7. Feedback (8 elementen)

| Element | Attributen | Waar | Stand |
|---|---|---|---|
| `qti-modal-feedback` | outcome-identifier, identifier, show-hide, title, data-* | S5 *Add feedback* (Ctrl+Shift+F) › *In a pop-up*; Properties › *Where and how* | B 0042 |
| `qti-feedback-block` (beide typen), `qti-feedback-inline` | outcome-identifier, identifier, show-hide | S5 *Where* (block / inline / inside every answer); S2 §H | B 0042 |
| `qti-content-body` (feedback) | — | de tekst in het kader (S2 §H) | B 0019 |
| `qti-test-feedback` | access, outcome-identifier, identifier, show-hide, title | S5 verwijst naar *Test › Feedback*; S8 (mijn A): atEnd ✓, during en part als schets | L stap 8 |

## 8. Templates (18 elementen)

| Element(en) | Waar | Stand |
|---|---|---|
| `qti-template-declaration` (incl. param-variable, math-variable) | Alt+Shift+F (veld «a»); S4 Variables › *Template value* | B 0045/0034 |
| `qti-template-processing`, set-template-value, set-correct-response, set-default-value, template-constraint, template-condition/-if/-else-if/-else, exit-template | S6 "Template processing" (Rules-werkmap; *Add a rule…*; *Condition*) | B 0045 |
| `qti-template-block`/`-inline` (beide typen) + content-body | S2 §H *Insert › Template block / inline*; S6 *Shown only when* (`SHOW_<id>`) | B 0019/0045 |
| `qti-template-default` | S6 → stap 8; S8 (mijn A) *Template values…* | L stap 8 |

## 9. Toets (27 elementen) — stap 8 lopend; plekken uit mijn variant A

| Element(en) | Waar | Stand |
|---|---|---|
| assessment-test, test-part (navigation-/submission-mode), assessment-section (visible, keep-together, required, fixed), assessment-item-ref (required, fixed, category, href) | S8 §1 Outline + Properties | L |
| selection (select, with-replacement), ordering (shuffle) | S8 §2 *Selection and order* | L |
| item-session-control (alle 7) | S8 §3 *Per item (session control)* | L |
| time-limits (min/max-time, allow-late-submission) | S8 §4 *Time* | L |
| pre-condition, branch-rule (target), exit-test | S8 §5 *Only show this if…*, *Jump after this…* | L |
| outcome-processing, outcome-condition/-if/-else-if/-else, weight, variable-mapping, template-default | S8 §6–7 (Test score, Rules) | L |
| outcome-processing-fragment, `xi:include` | vergrendelde rij | — (§1 #7) |
| section-ref, adaptive-selection + refs, usagedata-ref, metadata-ref, rubric en stylesheet op toetsniveau | S8 schets | L (schets) |

## 10. Stimulus (3) — stap 9 lopend

| Element | Waar | Stand |
|---|---|---|
| `qti-assessment-stimulus` (identifier, title, label, xml:lang, tool-name/-version, data-*), `qti-stimulus-body` | S1 *File › New › Stimulus* (eigen tab, *Page*-weergave); spec-brief 9 §1 | B 0012 (schil) / L stap 9 |
| `qti-assessment-stimulus-ref` | zie §3 | B / L |

## 11. Catalog, companion materials, SSML (42 elementen)

| Element(en) | Waar | Stand |
|---|---|---|
| catalog (id), card (support, `ext:`), card-entry (xml:lang, default), html-content, file-href (mime-type) | S7 *Alternative for …*, *Translate “…”*, *Own support…* | B 0043 |
| companion-materials-info, calculator (+ type, description), calculator-info (mime-type, label, file-href, resource-icon), rule (+ rule-system-si/-us, minimum-length, major-/minor-increment unit), protractor (+ increment-si/-us), digital-material, physical-material | S7 *Materials…* (*A calculator*, *A ruler of …*, *A protractor*, *More*); digital material → stap 9 | B 0043 / L stap 9 |
| `ssml:*` (12 elementen) | S7: gelezen en getoond als gestippeld woord; bewerken via *More options* / Alt+Q; voorkeursvorm `data-ssml` | B 0043 |

## 12. Pakket en metadata (117 elementen) — stap 10 lopend

| Element(en) | Waar | Stand |
|---|---|---|
| `imscp:manifest`, `resources`, `resource` (identifier, type, href, xml:base), `file`, `dependency`, `metadata`, `organizations`, `schema`, `schemaversion` | S1 paneel *Package*, *File › Open / Import / Export*; spec-brief 10 §1 | B 0012 / L stap 10 |
| `lom:*` (65) | spec-brief 10 §3 (en ADR 0041, meertalig) | L stap 10; afgeraden velden — (§1 #9) |
| `csm:*` (7, alle attributen) | spec-brief 10 §4 | L stap 10 |
| `qtim:*` (14) | gegenereerd (ADR 0015) | — (§1 #8) |
| `afa:*` (18), `cpext:*` (2) | niet in 3.0.1 | X 0009/0015 |

## 13. Constraints (52 Schematron-rijen)

Alle 52 komen terecht in de problemenlijst (ADR 0005/0007): F8, regel-id met *Why?*, klik naar het
element, en een fix waar die bestaat (stap 11, mijn A §5). Een groot deel wordt in de editors al
voorkomen: BIND-02/03, MINMAX-*, NEST-01, ORDER-01.

## Werkwijze
Ik heb `spec/coverage/*.json` per element uitgelezen, met de eigen attributen apart van de gedeelde
(`declaredIn` BaseSequence*/ARIABase*). Een script zocht elk element en attribuut (als `naam` of
`@naam`) in de genoemde kaarten en ADR's. Wat het niet vond, of wat een kaart "alleen lezen",
"bewaard" of "niet aangeboden" noemt, heb ik met de hand nagelopen. Daaruit komt §1. Een vermelding in
een kaart heb ik als plek geteld. Of het gebouwde product die plek ook echt heeft, staat in de matrix
(`status`) en in de e2e-tests.
