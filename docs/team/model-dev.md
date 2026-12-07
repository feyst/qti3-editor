# Overdracht model-dev

## Opdracht
`packages/qti-model`: getypeerd model, lossless parser/serializer, RP-/template-/outcome-engine,
content packaging (`src/cp/`). `src/validation/` is van model-validatie. Niet committen. qti-model
importeert nooit `@qti3-editor/conformance` (ADR 0017). `src` draait in browser én Node (guard in
`test/schema.test.ts`: geen `document.`, `window`, `Buffer`, `node:`).

## Klaar
- Content packaging (`src/cp/`): manifest CP 3.0.1, lossless round-trip van de 27 officiële
  manifesten, `upgradeManifest` op een kopie met rapport (ADR 0006), varianten lezen maar niet
  schrijven (ADR 0009), QTI-metadata afgeleid uit het item bij export (ADR 0015), pakket-API over
  `Map<path, Uint8Array>` (`readPackage`, `writePackage`, `createPackage`, `addItem`, ...).
- Procenten in coords (ADR 0030 §2): `parseCoords` bewaart `%`; `resolveCoords` (geometry.ts) rekent
  om tegen de afbeeldingsmaat; `readImageSizes` (image-size.ts) leest die uit de item-body;
  `RpContext.imageSizes` en `ProcessingOptions.imageSizes`; zonder maat melding
  `rp.coords-percent-no-size`. Tests: `describe('percentages in coords')` in `test/rp.test.ts`.

- Item-sessie over meerdere pogingen (`src/rp/item-session.ts`, `createItemSession(item, options)`
  met `submit(responses, { duration })`), volgens info§2.2.1, §2.2.2.3, §2.5 en ADR 0033.
  Non-adaptief: outcomes terug naar default per poging (`completionStatus` niet), `maxAttempts`
  default 1 (0 = onbeperkt, genegeerd bij adaptief), gerapporteerd: eerste set bij limiet 0/1,
  laatste bij > 1. Adaptief: outcomes mee, laatste set, `completionStatus` completed sluit.
  `numAttempts` 0 -> +1 aan het begin van elke poging, behalve na een poging die eindigde met
  `count-attempt="false"` (telt ook niet voor `maxAttempts`). `duration` loopt op, `completionStatus`
  not_attempted -> unknown. End-attempt-respons: in elke RP `true` voor de gebruikte knop, `false`
  voor de andere. Andere responses blijven staan. Templatewaarden eenmalig.
  `ProcessingOptions.outcomes` zet beginwaarden voor outcomes. Adapter `rp.sessionEngine`
  (`runItemSession({ itemXml, attempts: [{ responses, duration? }], seed?, maxAttempts? })`).
  Tests: `test/item-session.test.ts` (voorbeeld ADR 0029).

- Trace-callback (ADR 0034 nr. 2, `src/rp/trace.ts`): `ProcessingOptions.trace` en
  `ItemSessionOptions.trace`; events `expression` (post-order, value + type incl. NULL), `rule`
  (met `assigned`), `branch` (genomen tak + pad), `exit`, `template-restart`; padvorm van de
  validatielaag, `source` bij RP-templates, `attempt` bij sessies. Zonder callback geen `Tracer`
  (`ctx.trace` is undefined, elke plek is `ctx.trace?.`-bewaakt). Contract aan ontwerper-a gestuurd
  voor `scoring.md`. Tests: `test/trace.test.ts` (groep A-G) en
  `packages/conformance/src/rp/trace-equivalence.test.ts` (alle RP-gevallen met en zonder trace gelijk).

- Printed-variable-opmaak (`src/rp/printed-variable.ts`): `rp.formatPrintedVariable(value, options)`
  (tekst + `parts` met superscript-exponent + meldingen), `rp.printedVariableOptions(el, variable)` en
  `rp.renderPrintedVariable(el, values)` (base/index mogen een variabele noemen). info§7.30.x en
  info§2.3.4: format (E e f G g r R i o X x, flags, width, precision, literal tekst, %%), base, index,
  power-form, field, delimiter, mapping-indicator, record/multiple/ordered, NULL genegeerd. Exacte
  afronding (BigInt, half-even) en geen limiet op grootte. Tien lezingen staan in het kopcommentaar en
  zijn beslist in ADR 0035: float zonder format = kortste terug-leesbare tekst (niet `%g`), integer met
  e/f/g/r zonder melding, float met i/o/x/X met melding, width/precision max 100, uri/file krijgen `kind` in `parts`. Let op: het attribuut heet `field` (kiest één
  recordveld), niet "field-separator"; het scheidingsteken is `delimiter`. Tests:
  `test/printed-variable.test.ts` (29).

- `checkSerializable` ving onbekende attributen niet overal (stap 7, `unit` op `qti-minimum-length`).
  Oorzaak: (1) elementen met een simple type (`qti-minimum-length`, `-description`, `-physical-material`,
  `-calculator-type`, `qti-resource-icon`, `qti-file-href` in ItemFileInfo) werden overgeslagen
  ("niets structureels te controleren"), terwijl zo'n element geen enkel attribuut heeft;
  (2) een `##other`-wildcard (`qti-custom-operator`, `qti-selection`, `qti-ordering`) werd behandeld als
  `##any`, dus een niet-geprefixt attribuut ging erdoor. Opgelost in `src/validation/serializable.ts`
  (`isSimpleElement`, `checkSimple`, `anyOther`) en de generator (`anyAttributeOther` in
  `src/generated/schema.ts`; `##any` blijft: EXT-01 oordeelt over `data-*`). Tests:
  `test/unknown-attributes.test.ts` (alle elementen van de voorbeelden: wat de XSD weigert, weigert de
  check ook) en `packages/conformance/src/serializable-unknown-attributes.test.ts`. Let op: libxml2
  laat een niet-geprefixt attribuut op `qti-custom-operator` in een RP-positie door, Xerces niet; we
  volgen Xerces/de XSD.

- Test-sessie (`src/rp/test-session.ts`, ADR 0036/0037) afgebouwd en getest: `test/test-session.test.ts`
  (34 tests; testhelper `part()` laat attrs de defaults overschrijven; test over `qti-gt` op een
  `qti-sum`). `rp.formatModelMessage` + `rp.testSessionMessagesEn` (`src/rp/messages.en.ts`) geven
  Engelse tekst bij `plan.messages`/`messages` van de sessie; andere rp-codes vallen terug op de code.
- `unknown-attributes.test.ts` is snel (~4 s, steekproef van 6 XSD-docs, deterministisch).

- `readAs(root, options)` + `suppressConflicts(root)` + `parseDataSsml` (`src/read-as.ts`, ADR 0043,
  tests `test/read-as.test.ts`, 11): opties `reader` (computer-read-aloud | screen-reader), `supports`
  (card-support-namen), `lang`, `keywordEmphasis`, `tools`; resultaat `blocks` (spoken, cards, quiet),
  `changes` (code+params, `readas.*`, tabel `readAsMessagesEn`), `tools`. Wat bewust niet: geen
  catalog-overerving van ouder naar kind (alleen op het element zelf, zoals het prototype);
  `suppressConflicts` is nog geen validatieregel (model-validatie).

- `session.correctResponses` bevat nu ook de `qti-correct-response` uit de declaraties (overschreven door
  `qti-set-correct-response` uit template processing); test in `test/item-session.test.ts`.
- `rp.checkResponses(item, responses)` (`src/rp/response-validity.ts`, tests `test/response-validity.test.ts`):
  geldig-antwoord-controle (min/max-choices, -associations, -strings, match-min/max, required (gap, inline
  choice), pattern-mask, min/max-plays) met `customMessage` uit de `data-*-message`-attributen en
  `rp.responseMessagesEn`. Lezing: order zonder min-choices vraagt alle keuzes; niet-compileerbaar
  pattern-mask telt als geldig.
- Alle `rp.*`-codes hebben een Engelse tekst (`rp.rpMessagesEn`, `rp.formatModelMessage`); test in `rp.test.ts`.

- Conformance voor de toetssessie (`packages/conformance`): `test-session-cases/*.json` (ADR 0036/0037:
  overgeslagen items, EXIT_SECTION/-TESTPART/-TEST, SCORE_<sectie>-sprong, simultane part), types/loader/
  runner/engine in `src/rp/test-session-{types,load,run,engine}.ts`, `src/rp/test-session.test.ts`
  (bedrading, XSD-geldigheid van de gegenereerde toetsen en items, en de officiële voorbeeldtoetsen waarvan
  alle items aanwezig zijn, in drie scenario's, met `KNOWN_DEFECTS` voor fouten in de voorbeelden zelf);
  `coverage.ts` kent `runTestSessionCases`.
- Trace: `template-exhausted` (de laatste mislukking als de pogingen op zijn); `failures` in het
  preview-signaal is nu 100 bij 100 pogingen (was 99: alleen herstarts geteld).
- `ProcessingOptions.lockedTemplateValues` / `ItemSessionOptions.lockedTemplateValues` (ADR 0014
  "Lock values"): vastgezette templatevariabelen blijven staan, ook bij herstarts; onbekende naam geeft
  `rp.locked-value-unknown`. Tests in `test/rp.test.ts`.

- `rp.evaluateTraced` (ADR 0034, "Evaluate formula"): waarde plus stap per (sub)expressie, operanden eerst; test/evaluate.test.ts.
- Draws (ADR 0045/0014): `rp.drawOnce`, `firstDraws`, `refreshDraws`, `drawAgain`, `drawnVariables`, `setLocked`, `drawKey`, `FIRST_SEEDS`, type `Draw` (zelfde namen en vorm als packages/editor/src/template/draws.ts, plus `typedScore` en `roundingTails`); rightScore via runResponseProcessing, geen sessie. Test: test/draws.test.ts (5).
- ADR 0046 slice 2 (ontwerper-b): `rp/section-score.ts` (findSectionScores, sectionScoreOutcome, sectionOfScoreOutcome, ensureSectionScore, pruneSectionScores, syncSectionScoreWeights, buildPathRule, readPathRule, setPathRule, jumpTargets, jumpSkips; puur, geven nieuwe boom; index telt pre-conditions en branch rules samen); `Decision` heeft nu index, occurrence, values, skipped, en `skippedBy`/`skipped` hebben index; `rp/test-run.ts` (runTest, outcomeRuleSets, wrongResponses). Tests: test/section-score.test.ts, test/test-run.test.ts. jumpSkips: EXIT_TEST noemt latere parts in `parts`.
- ADR 0052 punt 4: `rp.feedbackVisibility(input)` (rp/feedback-visibility.ts) geeft {visible, reason, basis, feedbackOff} voor modal/block/inline en test feedback; `rp.itemSessionClosed`. Test: test/feedback-visibility.test.ts (11).
- ADR 0046 besl.3 (ontwerper-b): `rp/test-score.ts` (readTestScore, writeTestScore, setItemWeight, testHasWeights, testCategories). Referentievoorbeeld docs/besluiten/voorbeelden/0046-toetsscore.xml (libxml2-geldig; conformance/src/test-score.test.ts). `rp.itemFeedbackVisibility` (per feedback-element) erbij.
- ADR 0050/0051 pakketbouw (verdeeld met model-pakket, die renameFileChecked/checkFileName en setLomForRows doet): `cp/package-edit.ts` met `makeSharedText`, `copyStimulusForItem`, `suggestReplacement`, `pointReferences`, `markAsDraft`; `cp.rebaseReferences` in package.ts. Test: test/package-edit.test.ts (7, XSD-geldig). Bug gefixt: items uit een section-ref tellen mee in test-variabelen/MAXSCORE (test-session.ts `inlineSectionRefs`).
- Gedeelde attributen: `src/attributes.ts` (`attributesOf`, `sharedAttributesOf`, `elementNames`, `isDataAttributeName`, `checkAttributeValue`): per element uit de XSD de toegestane attributen en de gedeelde set (id/class/label, lang/xml:lang/dir, role+aria-*, catalog/tts/ssml, xml:base), met waardetype, limieten en `offered=false` voor de typefout `aria-keyshorts` (ADR 0011). Generator (`scripts/generate.ts`) en `generated/schema.ts` uitgebreid: `itemValues`, `members`, `min`, `max`, `pattern`. Test: test/attributes.test.ts (8). qti-model 1664 groen.
- ADR 0046 plak 3 (modelsteun): `src/child-order.ts` (`childRanks`, `childOrder`, `insertInOrder`, `isInOrder`: kindvolgorde uit de XSD-sequences voor élk element, dus ook item; één bron) en `rp/test-structure.ts` (test feedback lezen/schrijven + `testFeedbackVisibility`, rubric blocks op toets/part/sectie, `copyIntoTest` met hernoemen bij botsing, adaptive selection met vier refs, eigen test-outcomes + `outcomeUsers`). Test: test/test-structure.test.ts (17, XSD-geldig via libxml2). `writeTestScore`/`readTestScore` kennen per feedback `access`, `partId`, `showHide` (ook feedback in parts, geen dubbelen); `setRubricBlock` heeft `printedVariable` (ook in `readRubricBlocks`). qti-model 1685 groen. Wacht op afstemming met model-validatie over de kindvolgorde (voorstel: mijn `child-order.ts` is de bron).
- Hernoemen met verwijzingen: `src/rename.ts` `renameItemVariable`, `renameTestOutcome`, `renameItemRef` (puur; `{element, changed, refused?, counts per soort, total}`; weigert ongeldig/bezet/gereserveerd/vast door template/beheerd door testscore). Verwijzingstabellen (`REFERENCE_ATTRIBUTES`, `REFERENCE_ELEMENTS`) worden in test/rename.test.ts tegen de XSD gecontroleerd op volledigheid. `renameSection` (part, sectie, section-ref; branch-targets, section-identifier, SCORE_<sectie>). Test: test/rename.test.ts (17).
- F8 over de Checkup: `orderCheckup`, `problemKey`, `nextProblem`, `nextAfterFix` (checkup.ts, test/checkup.test.ts 15). Try every question now: `rp.startTryAll/stepTryAll/tryAllProgress/restartTryAll/replaceTryAllItem/summarizeTryAll/tryAllMessagesEn` (rp/try-all.ts, test/try-all.test.ts 6). `renameItemVariableInPackage(documents, itemPath, from, to)` (rename.ts; tests/secties die het item gebruiken: itemId.VAR, variable-mapping source, template-default, test-variables alleen ondubbelzinnig, rest in `ambiguous`; test/rename.test.ts 21).
- Voorstel aan lead (2026-12-05): 2) document hernoemen in pakket (identifier + resource + identifierref; afstemmen met model-pakket), 3) `renameItemVariableInPackage` (variable-mapping, test-variables), 4) Checkup F8-volgorde `nextProblem`, 5) Try every question now in stukken (stepper). Wacht op akkoord/volgorde van de lead.
- Plak 3c-2: `rp.rubricBlockContent`/`setRubricBlockContent`, `testFeedbackContent`/`setTestFeedbackContent`, `renameTestFeedback` (behoudt inhoud, volgt de FEEDBACK-regel, weigert bezet/ongeldig id). Test: test/test-structure.test.ts (22).
- Checkup (ADR 0052 besl.6): `src/checkup.ts` `groupPackageProblems({package, results?, xsd?})` groepeert validatePackage + checkPackageSerializable (via mergeProblems) in package / tests (per plek, met sectie) / questions / files, plus `kinds` (places, questions, files), `totals`, `blocksExport`, `blocksSave:false`. Test: test/checkup.test.ts (9). Regels zelf zijn van model-validatie.
- readAs: elke `ReadAsChange` heeft `path` (element) en `blockPath` (blok), `ReadAsBlock` heeft `path`; paden zoals validatie (`parsePath`/`resolvePath`), `block` blijft. Test: test/read-as.test.ts.
- readAs: `aria-label` op spans (screen-reader vervangt inhoud).

## Volgende stap
- Allow-skipping + extra tijd AF (lead): `submit()` weigert (rp.skipping-not-allowed, canRetry) bij allow-skipping=false als alle responses NULL/default zijn (info§7.19.6; item zonder responsevariabelen kan altijd door; simultane part niet geraakt). `TestSessionOptions.extraTime: {multiplier}|{fixedMinutes}|{unlimited:true}` (type `rp.ExtraTime`, impl§5.2.4, info§2.8.5) vervangt `timeFactor`: alleen max-time geschaald op alle niveaus, min-time ongemoeid, fixedMinutes alleen bij een test met max-time, unlimited = niet afgedwongen; `position.timeLimits` houdt de gedeclareerde waarden, `time()` de effectieve. Tests: test/test-time-limits.test.ts. Oude `timeFactor` staat nog in docs van anderen (ADR 0052, spec-brief 11, team/spec-analist.md).
- Corpus-test AF: `packages/conformance/src/synthetic-order.test.ts` loopt over `buildSyntheticCorpus().documents`: isInOrder op elk element en lossless round-trip (eigen canonicalForm + onafhankelijke xmldom-canonicalisatie). Synthetic.ts/-test niet aangeraakt.
- Klein werk AF: `resolveItemIncludes` + `IncludeOptions` (fragments/fragmentBase) in readAs, checkResponses (3e param), itemFeedbackVisibility (3e param), previewSignals; `rp.createManualClock`/`createScaledClock` (src/rp/test-clock.ts, geen systeemklok). Tests: test/xinclude.test.ts (25), test/test-clock.test.ts (6). Corpus-test (punt 5): model-validatie bouwt de generator (packages/conformance/src/synthetic.ts); ik doe round-trip + childOrder pas als zij bevestigen.
- Plak 3 ontwerper-d (ADR 0045, spec-brief §4) AF: `src/rp/template-rules.ts` (templateTargets, templateReadableVariables, templateFormulaViolations, checkTemplateTarget [TPL-01-varianten], templateRuleAllowedIn, insertTemplateRule met redirect van constraint, nestedTemplateConstraints, constraintVariablesWithoutDefault), `TemplateProcessingResult.maxAttempts` + tekst van rp.template-constraint-exhausted. Test: test/template-rules.test.ts (23). Wacht op reactie ontwerper-d (API-vorm) en model-validatie (export expressionType; evt. regel formule-leest-niet-template).
- Tijdslimiet-herstel AF (spec-analist/lead): min-time op test en part altijd; min-time tegen de echte volgende stap (dry-run van advance, ook branch rules, ook finish); keuzes a-d in de kop van test-session.ts; `TestSessionOptions.extraTime` (zie volgende regel; verving `timeFactor`); geen systeemklok (test). Tests: test/test-time-limits.test.ts (35). Wacht op controle/commit lead van tijdslimieten + context + xi:include samen.
- Punt 4 AF (xi:include): `src/xinclude.ts` (resolveIncludes/findIncludes/isInclude/xincludeMessagesEn; geen xpointer, geen parse=text, fallback, cyclus, relatieve href), `fragments`/`fragmentBase` in ProcessingOptions en ItemSessionOptions (rules van item/template/outcome), `fragments`/`base` in TestSessionOptions (test, secties, items). Test: test/xinclude.test.ts (20). Alle vier punten van de lead zijn af; wacht op feedback (o.a. ontwerper-c op klok/time()).
- Punt 3 AF (context): `src/rp/context-variables.ts` (qtiContextValue, readContextDeclarations, setContextDeclaration, removeContextDeclaration, contextUsers, pciContextVariables, undeclaredContextVariables), QTI_CONTEXT altijd resolved met 3 velden (processing.ts), `TestSessionOptions.context` {candidateIdentifier, environmentIdentifier, variables} naar items, regels en outcome processing. Test: test/context-variables.test.ts (15). Volgende: punt 4 (xi:include in secties en processing-fragmenten).
- Punt 1 AF (tijdslimieten): `TestSessionOptions.now` (seconden-klok) in `src/rp/test-session.ts`; `session.time()`, `position.locked`, `SubmitResult.late`, `ItemRecord.timedOutBy`, `NavigationResult.timedOut`, berichten rp.time-limit-exceeded / rp.late-submission-accepted / rp.min-time-not-reached (messages.en.ts), `duration`/`PART.duration`/`SECTION.duration` in outcome processing. Leeswijzen in de kop van test-session.ts (punt 6). Test: test/test-time-limits.test.ts (27). Wacht op reactie ontwerper-c op het API-voorstel. Daarna punt 3 (context-declaraties/QTI_CONTEXT) en 4 (xi:include).
- Punt 2 AF: `src/test-document.ts` (parseTest/parseSection/serializeTest/serializeSection, createTest/createTestPart/createSection/createSectionDocument/createItemRef/createSectionRef, testStructure/sectionStructure/listItemRefs, pure addTestPart/addSection/addItemRef/removeStructureNode), test/test-document.test.ts (13). Daarna punt 1 (tijdslimieten testsessie, overleg ontwerper-c over klok/signalen), dan 3 (context), 4 (xi:include). Punt 5->model-validatie, 6->model-pakket, 7->spec-analist.
- Gatenanalyse aan lead gestuurd (geen bouw): 1 tijdslimieten testsessie ~1,5d; 2 getypeerd test/sectie-document (parseTest/serializeTest/createTest/createSection, asiVersion) ~0,5-1d; 3 context-declaraties ~1d; 4 xi:include ~0,5d; 5 synthetisch XSD-corpus voor 93 ongeoefende elementen ~1,5d; 6 AfA DRD/cpext (model-pakket); 7 matrix-housekeeping. Wachten op keuze van de lead (voorstel: 2, dan 1, dan 3+4).
- Gedeelde attributen: lead wijst de UI-bouw (één sectie Properties op `attributesOf`) aan frontend toe; model is klaar.
- Deel 2: velden van `drawTemplate` uitbreiden op verzoek van ontwerper-d. Deel 3: reageren op feedback van ontwerper-b.
- Af: `readAs`-conformancetests (`packages/conformance/src/read-as.test.ts`) op de BPIG-catalogusvoorbeelden
  en de data-ssml-voorbeelden uit de spec (voorbeeld 4 daar heeft een typefout, `&#x34;`; vastgelegd in de
  test). `readAs` leest `data-reading-type` op card-entries (impl§5.1.1), zoekt catalogs ook in
  rubric-blocks en slaat `qti-catalog-info` over bij het voorlezen. `aria-label` (vervangt de inhoud) en `aria-hidden="true"` (overgeslagen) gelden voor de screenreader, niet voor
  de computerstem; formule: spoken-kaart > aria-label > alttext > tokens.
- Afstemmen met model-validatie over `suppressConflicts` (ADR 0048).
- Alle lijst-items van de lead zijn af. Wachten op feedback van frontend-overig/ontwerper-a op readAs;
  `suppressConflicts` als validatieregel aan model-validatie voorstellen.

## Eerder genoemd (vervallen/oud)
- `readAs` (PNP/voorlezen: welke inhoud een leerling met bepaalde supports krijgt en welke tekst gezegd
  wordt) in een package. Wachten tot de jury van stap 7 heeft gekozen; prototype van ontwerper-c staat
  in `docs/ontwerpen/07-toegankelijkheid/variant-c/bron/app.js`.

## Open
- Voorbeeld 0029: `FEEDBACK` is `multiple`, dus twee hint-pogingen geven `HINT_HINT_1` twee keer
  in de container (adaptief neemt outcomes mee). Een speler toont dat eenmalig; de RP-regel kan
  dit voorkomen met `qti-contains`. Niet in het voorbeeld aangepast.
- Conformance-gevallen met `%` in `packages/conformance/rp-cases` zijn niet toegevoegd (niet mijn pakket).
- Cirkelstraal in procenten (% van de kleinste zijde) is bevestigd: info §7.9 (Coords).
