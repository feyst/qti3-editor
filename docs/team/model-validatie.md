# Overdracht model-validatie

## Opdracht
De validatielaag in `packages/qti-model/src/validation/`: een regel-engine die elke regel uit
`spec/rules/catalog.json` implementeert (93 regels). Niet committen; `src/cp/` en `src/rp/` zijn van
model-dev. qti-model importeert nooit `@qti3-editor/conformance` (ADR 0017).

## Klaar
- Categorie `authoring` (ADR 0022): AUTH-01 t/m AUTH-10 in `rules/authoring.ts`; elk Problem heeft `category`.
  INC-01 t/m INC-05 zijn verwijderd.
- LABEL-01 sluit `track` uit (ADR 0024).
- ADR 0025: PKG-01 meldt `referenced-file-missing`; PKG-03 meldt alleen bestanden in het pakket;
  AUTH-08 telt interacties en `qti-printed-variable` mee; STIM-01 heeft `wrong-resource-type`.
- AUTH-09 (gebied zonder label) en AUTH-10 (documentvolgorde is het antwoord; ook bij shuffle met alleen fixed keuzes).
- ADR 0030: AUTH-13 (juist punt buiten scoringsgebieden, warning; %-gebieden overgeslagen, gebruikt `rp/geometry.ts`),
  AUTH-14 (`data-qte-not-drawn`, error), AUTH-10 niet bij `data-qte-keep-order="true"`,
  COORDS-01 waarschuwt bij % in `qti-area-map-entry` (`percent-in-area-map`).
- AUTH-15 (gap zonder juist woord, warning; alleen gap match, niet met `required`, niet zonder sleutel) en
  AUTH-11 clausule (d): `required-not-in-key` voor `required` gaps en `match-min` ≥ 1 die de sleutel niet gebruikt.
- AUTH-13 controleert ook %-gebieden met de afbeeldingsafmeting (`rp/image-size.ts`); zonder afmeting overslaan.
- VOCAB-01 (warning, category spec): waarden van de vier mediaspeler-`data-qti-media-player-*`-attributen op `qti-media-interaction` (in `rules/interactions.ts`).
- AUTH-02 telt `qti-printed-variable` mee als inhoud, op elke diepte (`hasVisibleContent`).
- TEST-09 (warning, ADR 0036 §2): pre-condition/branch rule op item-ref of sectie in een simultaan, niet-nonlinear part die een uitkomst leest (`rules/tests.ts`).
- TEST-02 uitgebreid (ADR 0037 §1): `exit-section-at-top` (warning) bij EXIT_SECTION op een sectie direct in een test part.
- FB-01 `identifier-never-set` kijkt ook in `qti-multiple`/`qti-ordered`: de base-values tellen mee, de outcome zelf als operand voegt niets toe (ADR 0029 §2b); een niet-constante operand betekent: niet statisch te beoordelen, geen melding.
- AUTH-12 (note): menselijk gescoord zonder `qti-rubric-block` met view `scorer`; één melding per item.
- AUTH-11 (sleutel buiten de grenzen, error; ADR 0026): min/max-choices, min/max-associations, match-max, gap dubbel gebruikt (alleen gap match; bij graphic gap match begrenst alleen match-max, info §5.60). Clausule (c): `unknown-or-reversed` voor onbekende of omgekeerde identifiers in sleutelwaarden.
- Eén oorzaak, één melding (ontwerper-c stap 9): STIM-01 meldt per stimulus-ref precies één variant (file-missing | wrong-root | not-a-resource | wrong-resource-type); PKG-03 slaat stimulus-refs over die STIM-01 al meldt; PKG-01 `file-not-in-resource` slaat bestanden over waar een stimulus-ref naar wijst. TEST-07 doet geen stimulus-refs. Test: `test/validation/single-cause.test.ts`; catalogustekst van STIM-01/PKG-01/PKG-03 aangepast. Conformance volledige run groen (2793 tests) voor AUTH-16.
- AUTH-16 (ADR 0038, warning, authoring): `no-language` (item/stimulus zonder xml:lang; "" mag) en `translation-without-language` (qti-card-entry zonder xml:lang in keyword-translation-kaart, parameter catalog-id) in `rules/authoring.ts`. Corpusbaseline: AUTH-16 `authoring-expected` toegevoegd (via UPDATE_VALIDATION_BASELINE=1).
- Laag 3 (preview-signalen, spec-brief stap 11 §5): `rp.previewSignals(item, opts)` in `src/rp/preview-signals.ts`, test `test/preview-signals.test.ts`. Signalen: `feedback-not-shown` (ruleId FB-01, met reason + ran/notRun-trace), `template-constraint-unsatisfiable` (PREV-01), `null-score` (PREV-02), `not-previewable` (custom operator, PCI zonder laadbare module; PREV-03). PREV-01..03 staan nog NIET in de catalogus (spec-analist). Onuitgewerkt: NULL-score alleen voor SCORE; toetsniveau niet.
- Stap-9-bevindingen ontwerper-b: IDREF-01 kijkt niet meer naar `data-catalog-idref` (CAT-01 is eigenaar); PKG-03 `undeclared-dependency` draait nu per document (scopes item/stimulus/test/section), meldt bij het element dat het bestand gebruikt (bijv. `img@src`) met params `href`+`path` (geen resource-id); `unknown-dependency` blijft op het manifest. Corpusbaseline PKG-03 verschoven (5 manifests naar 7 items). PKG-04 heeft nog een `resource`-param op het manifest (niet gevraagd). Conformance-fixtures `save-open-problems` kregen `xml:lang` (AUTH-16).
- EXPR-03 uitgebreid (ADR 0029 §2d): standaardtemplates match_correct/CC2_match/CC2_match_basic met float RESPONSE geven `float-operand` (warning, operator qti-match, attribute template), duration geeft `duration-operand` (error). Corpusbaseline: 2 voorbeelden, `warning-confirmed`.
- Stap-10-bevindingen ontwerper-c: `checkPackageSerializable(pkg)` + `isQtiDocument` (validation/batch.ts): XSD-check alleen op QTI-documenten, LOM/usage data/manifest overgeslagen (geen `unknown-root`); `checkSerializable` zelf onaangeroerd (model-dev). `checkQtiMetadata` meldt toolName/toolVersion alleen als het item ze zelf heeft. Tests in `single-cause.test.ts`.
- AUTH-17 `fixed-key` en AUTH-18 `shared-visibility` (ADR 0044) in `rules/authoring.ts`; `CHOICE_ELEMENTS` geexporteerd uit interactions.ts. AUTH-17 leest "RP leest een templatevariabele" als: qti-variable of attribuutwaarde die een templatedeclaratie noemt (niet elke qti-variable). Test op het ADR-0029-voorbeeld in `test/validation/auth-17-example.test.ts`. Baseline: AUTH-17 2 voorbeelden (mc_calc5), authoring-expected; ID-01 ongewijzigd.
- PKG-06 (md§2.7.1.3, warning, scope manifest): `lom-language-missing` / `lom-language-incomplete` voor manifest- en resource-LOM tegenover de xml:lang-waarden van de documenten (manifest-LOM: vereniging over het pakket; geen LOM: geen melding). Baseline: 3 manifests, example-violates-spec.
- PKG-01 `referenced-file-missing` draait nu per document (scopes item/stimulus/test/section) en meldt bij het element (bijv. `qti-stylesheet@href`), params `href`+`path`; de rest van PKG-01 blijft op het manifest. Baseline PKG-01 verschoven (5 manifests naar 7 documenten). Opmerking: `test/package-api.test.ts` (niet van ons) gaf eerder tsc-fouten.
- Preview: `rp.previewScenarios(item, scenarios[], opts)` neemt de doorsnede (feedback-not-shown alleen als in alle scenario's verborgen, `detail.scenarios`); `rp.previewMessagesEn` + `rp.formatModelMessage(msg, rp.previewMessagesEn)` geven Engelse teksten. Feedback-code is nu `preview.feedback-not-shown.<reason>`.
- PKG-04 meldt nu bij het document (root, attribute identifier/title; params metadata+document); baseline PKG-04 verschoven. PREV-01..03 staan in catalog.signals (spec-analist); PREVIEW_SIGNALS volgt (PREV-03 `note`, specRef incl. custom-interaction, FB-01 uit RULE_META); `qti-custom-interaction` geeft `preview.custom-interaction`; test vergelijkt met de catalogus.
- Conformance sneller (263s -> ~86s onder load 15): `validateGroup` valideert in tot 4 parallelle xmllint-chunks (min 40 docs), `mapLimit` (src/pool.ts) in roundtrip.test.ts voor de c14n-lussen. Zelfde tests, geen dekking verloren (2793 groen).
- TTS-01 (ADR 0048, warning): onderdrukking erft; vergelijkt met de vereniging van alle voorouders (`rules/structure.ts`). `suppressConflicts` in read-as.ts (model-dev) is daarop aangepast en getest (all onder screen-reader, reader > all > andere reader).
- `checkSerializable`: nieuwe XSD-variant `dangling-idref` voor een `data-catalog-idref` zonder `id` in het bestand (xs:IDREF, Xerces; libxml2 mist het). Gevolg: een item met zo'n open CAT-01 is niet meer "XSD-geldig opslaan"; de editor moet het voorkomen (ADR 0013).
- ALT-01 bewust niet gewijzigd (zie opmerking aan lead): alt="" zonder merkteken is HTML-"decoratief".
- AUTH-19 (ADR 0049 §5, warning): `media-loops`. ADR 0049 kreeg een alinea over alt-tekst bij import (ALT-01).
- Fixes per regel: `fixesFor(doc, problem)` / `applyFix(doc, problem, fixId, input?)` / `fixMessagesEn` / `formatFix` in `src/validation/fixes.ts` (pure bewerking op een kopie; 11 regels: ALT-01, MINMAX-01, ID-01, AUTH-02, AUTH-08, ARIA-02, OUTCOME-01, EXT-01, AUTH-16, BIND-03, FB-01); test `test/validation/fixes.test.ts`. Volgende stap: fixes voor meer regels, per regel in de MAKERS-tabel. CAT-04 is gebouwd (gecommit).
- Incrementele pakketvalidatie (ADR 0005): `createPackageValidator()` in `src/validation/incremental.ts`; `update(pkg)` geeft precies wat `validatePackage(pkg)` geeft, maar valideert alleen documenten waarvan de eigen hash of een gelezen afhankelijkheid veranderde. Afhankelijkheden worden per document opgespoord via een volgende pakketweergave (bestandsbestaan, één document, manifest, hele lijst), dus nieuwe regels hoeven niets aan te passen. Documenten worden per objectidentiteit gehasht (structural sharing in de editor loopt dan gratis). Zuivere data, geen DOM; geschikt voor een Web Worker. `lastValidated` toont wat opnieuw liep. Test `test/validation/incremental.test.ts`: gelijkheid met validatePackage over 120 willekeurige bewerkingen (document, manifest, bestanden, verwijzingen) en een meting. Meting (200 items, load ~22): koud 280-590 ms, één item opnieuw 40-57 ms mediaan (doel < 100). Een item-edit valideert het item, het manifest (leest alle documenten) en een toets die het item refereert; kosten zitten vooral in de toets met 200 refs (~45 ms).
- `usedBy(pkg, target)` (ADR 0050, `src/cp/used-by.ts`, export via cp/index.ts): items die een pad gebruiken (stimulus-ref, bestand, stylesheet; wat de getoonde stimulus gebruikt telt mee; tests/secties tellen niet) of een companion-materiaal (`{ material: 'qti-calculator' }`); één keer per item; werkt op `QtiPackage` of op `{ documents }`; `materialsOf(doc)`. Test `test/cp-used-by.test.ts`.
- `checkSerializable`: ID/IDREF-integriteit voor alle xs:ID/xs:IDREF(S)-attributen uit de XSD (generator schrijft `integrity` per attribuut in `generated/schema.ts`): `duplicate-id` en `dangling-idref` (ook aria-*, text-entry `response-identifier` zonder declaratie). Gecontroleerd met validate-xerces; tests in `test/validation/serializable.test.ts`.
- DECL-03 (variabele niet gedeclareerd / geen response / geen mapping), in `rules/variables.ts`, cases in `cases/processing.ts`; corpusbaseline onveranderd.
- PKG-06 gebruikt nu `cp/languages.ts` (`languagesUsed`, `languageGap`; ADR 0051), geen eigen `languagesIn` meer.
- PKG-07 (error): vreemd element in `file/metadata` (ADR 0051/0013), regel via `cp.findForeignFileMetadata` in `rules/package.ts`; fix `remove` in fixes.ts (haalt precies het gemelde element weg); cases (positief/negatief/deviation) en fixtest.
- Volgorde van fixes (ADR 0052 herstel 3): `fixesFor` probeert elke fix op een kopie en valideert opnieuw; een fix die een nieuwe error maakt komt laatst, een fix die het probleem laat staan na de oplossende; verder blijft de tabelvolgorde. Test in fixes.test.ts. Volgende: TEST-09-variant (access="during" in simultaneous part) bouwen zodra spec-analist hem in de catalogus zet.
- TEST-09 variant `during-feedback` (warning): `qti-test-feedback access="during"` direct in een simultaneous test part; cases + generated tests.
- `mergeProblems(rules, xsd)` (batch.ts): één lijst voor de kantlijn; XSD `dangling-idref`/`duplicate-id` vervalt als IDREF-01 of CAT-01 dezelfde oorzaak al meldt. De XSD-problemen blijven de exportbewaking. Frontend (check.ts, problemenlijst) moet deze functie gebruiken.
- Snelheidstests load-bestendig: `incremental.test.ts` meet één item tegenover de hele validatie in dezelfde run (< 1/10, plafond 1000 ms); `package-performance.test.ts` schaalt zijn budgetten met `test/helpers/load-factor.ts`.
- Baseline geërfde ongeldige inhoud (ADR 0013-aanvulling): `invalidQti`, `invalidQtiBaseline`, `newInvalidQti(before|baseline, after)` in `src/validation/baseline.ts`. Telt XSD- en regel-errors via mergeProblems; herkent een fout op regel+variant+attribuut+ketting van namen/identifiers vanaf de root (niet op positie), met telling voor gelijke fouten. De baseline is platte data (JSON-vast). Test `test/validation/baseline.test.ts`. UI: baseline bij openen, `newInvalidQti` na elke wijziging.
- TPL-03 (error): `qti-template-constraint` alleen direct in `qti-template-processing` (info§5.150); variant `nested`; geen fix; cases positief/negatief/deviation.
- Klaar: synthetische corpus (gatenanalyse punt 5): `packages/conformance/src/synthetic.ts` (278 documenten uit de XSD-tabellen, 0 'unbuilt', overrides met spec-paragraaf in `OVERRIDES`) en `src/synthetic.test.ts` (4 tests: geen gaten, libxml2 in batches van 25, Xerces in één run, parse→serialize via C14N; timeouts × `loadFactor()`; ±130-190 s onder belasting). Let op: ongeldige documenten maken xmllint traag (60-140 s per chunk van 10 tegen ±5 s), dus een trage run wijst bijna altijd op een generatorfout. `expressionType(root, expression)` is geëxporteerd (validation/index), nog niet gecommit.
- Stand: tsc, eslint en `test/validation` groen.

## Werkwijze
- Catalogus wijzigt: `pnpm generate:rules`, dan `pnpm generate:rule-tests` (vanuit `packages/qti-model`).
- Gevallen staan in `test/validation/cases/<groep>.ts`, per regel minstens een positief en een negatief geval.
- Tests koppelen via de testnaam `[specRef] naam`; `catalog.test.ts` eist dat elke catalogusregel bestaat.
- `pnpm generate:rule-tests` herschrijft `rules.generated.test.ts`; draai daarna prettier.
- Na elke regelwijziging, zonder te vragen: dit bestand bijwerken en `conformance-tester` inlichten. Ook een minder
  strenge regel kan baseline-entries laten verdwijnen, en dan faalt de corpustest.
- Teksten in `messages.en.ts`, sleutel `validation.<REGEL>.<variant>`.

## Aandachtspunten
- Standaard-RP-templates lezen we niet uit; AUTH-06 gaat uit van de bekende uitgangen (SCORE, MAXSCORE, FEEDBACK, FEEDBACKBASIC).
- `numAttr` past de XSD-default toe; gebruik `attr(...)` om te weten of een attribuut er staat (AUTH-11 hangt daarvan af).
- Vitest gaf eenmalig een SIGSEGV in `test/xsd.test.ts`; herhalen was groen. Waarschijnlijk een flaky worker.
- `test/helpers/validate.ts` voldoet niet aan prettier (niet van ons).

## Open
- De corpusbaseline in `packages/conformance` moet ververst (conformance-tester): AUTH-09 geeft ongeveer 21 meldingen
  op het corpus (status authoring-expected). AUTH-11 hoort op het corpus 0 treffers te geven; conformance-tester bevestigt dat.
- Klaar (nog niet gecommit): TPL-04 (`rules/processing.ts`, gebruikt `ctx.variables`, niet model-dev's helper: qti-correct/-default en attribuutverwijzingen bewust niet), INC-01 (`rules/structure.ts`, fix `INC-01.remove-attribute`), STIM-02 (`rules/structure.ts`), AUTH-20 (`rules/authoring.ts`); cases in `test/validation/cases/{processing,authoring}.ts`, fixtest in `fixes.test.ts`, `expressionType` + `test/validation/expression-type.test.ts`.
