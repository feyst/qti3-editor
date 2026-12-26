# Woordcontrole UI-teksten — 23 december 2026

Door spec-analist, op 7a33916. Ik heb alle Engelse UI-teksten nagelopen: 7.783 sleutel-tekstparen uit
`apps/web/src`, `packages/*/src` en `common.json`, verzameld op dezelfde manier als
`vocabulary.test.ts`. Ik heb ze vergeleken met de woordenlijst (W1–W31, V1–V9) en met de spec. Ik zocht naar:

- afgewezen termen;
- QTI-namen in docenttekst;
- twee woorden voor hetzelfde ding;
- zinnen die iets onwaars zeggen over de spec.

Wat eenduidig was, is hersteld in `spec-analist-words-on-7a33916.patch`. Elke herstelling heeft er
een regel in `apps/web/src/shell/vocabulary.ts` bij. De rest staat hieronder per eigenaar. Bij die
punten is een keuze nodig, of ligt de code van een ander in de weg.

## Hersteld in de patch

| Begrip | Was | Wordt | Sleutels | Regel in vocabulary.ts |
|---|---|---|---|---|
| W1 Item (bestand) | "this question", "the question file", "Stylesheets of this question" | item | `props.styles.item.title/intro/none` | W1, prefix `props.styles.item.` |
| W1 | label noemt een item "question" ("This is the title of the question itself", "The question is in English") | item | `pkgLabel.kind.item` (vult `{{kind}}` in ±10 labelzinnen) | W1, `pkgLabel.kind.item` |
| W1 | "Test run: 3 questions answered" (telt items, `run.items`) | items | `testView.try.ran(_one)` | W1, `testView.try.ran` |
| W1 | PKG-04 "differs from the question's title", "Use the title of the question", "not the question". PKG-04 geldt ook voor toets, gedeelde tekst en sectie (`rules/package.ts` scopes) | the title of the file / not the file itself | `validation.PKG-04.*`, `fix.PKG-04.use-document-title`, `fix.on-label` | W1, prefixes `validation.PKG-04.`, `fix.PKG-04.`, `fix.on-label` |
| Packing list | "package list" (6×), terwijl het venster "Packing list" heet (`packageList.title`, `menu.view.packageList`) | packing list | `importReport.bar.draft`, `importReport.package.manifest`, `packageList.report.kept.baseManifest`, `packageList.report.skipped.nested/doctype`, `validation.PKG-04.title-mismatch`, `fix.on-label` | nieuw: `/\bpackage list\b/i` |
| W3a Answer in een dropdown | "Option 2", "Dropdown options", "3 options", "Add the other options", "Shuffle options". In hetzelfde venster stond al "Add answer" | answer | `editor.interaction.inline-choice.*`, `editor.interaction.inline.made`, `page.props.inline.shuffle`, `editor.convert.no.blocks` | nieuw: W3a `options?` op die prefixes |
| W19 Value from outside | "Context variables", "Pass context variable", "A context variable is filled in…"; soortkolom "Context"/"context" | Values from outside / value from outside | `page.props.pci.contextVariable(s)`, `testView.vars.contextNote`, `testView.vars.kind.context`, `scoringView.vars.kind.context` | nieuw: `context variables?` en `^context$` |
| W10b Drawn value | soortkolom "template" in Scoring › Variables | drawn value | `scoringView.vars.kind.template` | nieuw, `keys` |
| Result (outcome-variabele) | "outcome" in docenttekst, terwijl meldingen en Scoring al "result" zeggen (`scoringView.vars.kind.outcome`, `plain.var.outcome`, RP-02, FB-01) | result | `editor.page.insert.reason.printedNotHere/printedNoOutcome`, `editor.scoring.notice.externalMoved/Merged`, `preview.feedback-not-shown.*`, `testView.preview.outcomesStopped`, `testView.try.outcome(s)`, `testView.vars.kind.outcome`, `page.props.outcome`, `scoring.check.testOnly` (haakje "(outcome processing)" weg) | nieuw: `outcomes?`, met 2 uitzonderingen (zie model-dev) |
| Answer code | "option name" (`#ChoiceA`), "the base type identifier" | answer code / holds answer codes (zoals SHOW-01 en `plain.type.identifier`) | `scoring.parse.hashName`, `testView.score.ownFeedbackHint`, `testView.score.noOutcome` | nieuw |
| W26 Look | "Look and classes" (aria-label van de klassengroep in de sectie Look), "Layout classes" | Look | `page.props.look`, `page.props.ixclass.title` | nieuw: exacte afgewezen sectienamen |
| W26 dode sleutels | "Answer variable and more" (3×), "Restrict the answer", "Pairs students may make" (2×), "Advanced", "More options": nergens meer gebruikt | verwijderd | `page.props.choice.answerVariable`, `page.props.pairs.variable`, `editor.graphic.props.more`, `page.props.inline.restrict`, `page.props.pairs.howMany`, `editor.graphic.associate.props.pairs`, `page.props.advanced`, `props.section.moreOptions` | W26-regel |
| Spec-zin | "so every player shows the lines" (`qti-bordered`). De Shared Vocabulary-gids (vocab §1, §1.1.6.2) zegt dat de klassen de interoperabiliteit vergroten, niet dat elke speler ze toont | "so players that follow the shared vocabulary show the lines" | `page.props.table.borderedHint` | — (geen woord, een bewering) |
| W10b/W19 | functiehulp VARIABLE: "answer, result, template or context variable" | "an answer, a result, a drawn value or a value from outside" | `packages/editor/src/scoring/functions.ts` (geen sleutelpaar, dus vocabulary.test ziet het niet) | — |

Tests die de oude tekst letterlijk noemden, zijn mee aangepast:

- `fix-buttons.spec.ts`;
- `interaction-inline.spec.ts`;
- `try-it.spec.ts`;
- `stylesheets.spec.ts`;
- `test-default-score.spec.ts`;
- `formula.test.ts`;
- `preview-signals.test.ts`;
- `fixes-package.test.ts`.

## Nieuw op 4617e6f

De woordtest faalde op 4617e6f met W1: elf nieuwe teksten voor kopiëren en plakken in de Packing list zeiden "question". De lead heeft ze in 04dd3b2 hersteld.

## H5 en H2 (doorloop eerste gebruik, ontwerper-d)

**H5, Start-tegel "Item".** Besluit: de naam blijft **Item**. Het staat vast in de woordenlijst, in de W1-rij.

- **Waarom één naam.** Een item kan meer vragen bevatten (W2). File › New, de tab "Untitled item", Properties en het pakket zeggen allemaal Item. Een Start met "Question" en een pakket met "Item" geeft één ding twee namen (regel 1).
- **Voor wie aan "vraag" denkt.** Op Start staan al de tegels Multiple choice en Short answer. Die maken meteen een item met die vraag.
- **Nog te bouwen (frontend).** De tegel Item krijgt een tweede regel "A blank page for one or more questions" (`start.tiles.itemHint`).
- **Hersteld in de patch.** "No recent items" wordt "Nothing opened recently": de Recent-lijst bevat bestanden van elke soort. De regel in vocabulary.ts geldt voor `start.noRecent` en `menu.file.noRecent`. In `open-like-word.spec.ts` is de verwachte tekst aangepast.

**H2, vier To do-meldingen na Insert › Multiple choice.** Een probe in packages/editor (harness, `insert.choice`, draft) gaf:

- 3× `AUTH-02 empty-choice`, één per leeg antwoord A–C, met dezelfde zin;
- 1× `RPT-01 needs-correct-response`.

Gemeld aan model-validatie, met dit voorstel:

- twee of meer lege antwoorden in één vraag worden één melding op de interactie ("Answers A, B and C are empty …");
- "Show where" springt naar het eerste lege antwoord;
- dat geldt ook buiten draft.

Ook gemeld: AUTH-01 en RPT-01 hebben dezelfde todo-tekst. De spec zegt hier niets over: AUTH-02 is een eigen auteursregel.

## Open, per eigenaar

### model-dev (qti-model, qti-import)

1. **"manifest" in de pakketmeldingen.** Zo'n 20 `cp.*`-meldingen en `validation.PKG-01.*` zeggen "manifest". Het venster heet "Packing list". Voorbeelden: `cp.doctype-present` "The manifest has a DOCTYPE line", `cp.organizations-not-empty`. Niet zelf hersteld, want een paar zijn bewust technisch (`cp.manifest-name-case` noemt `imsmanifest.xml`). Voorstel: "packing list" waar een docent de melding ziet.
2. **`qti-import/src/plain.ts`.** Regel 94 heeft `'the package list'` ("The package list was adjusted…") en regel 175 "a file that the package lists". Dit is niet aangeraakt, omdat jouw v2 van de importzinnen in dit bestand zit. Neem "packing list" mee. Ook doorgegeven in de review van v2, samen met de pakketfout bij unsupported-root (zie import-docentzinnen.md).
3. **PKG-04 `fix.PKG-04.use-metadata-title`.** Daar staat "Use the title from the metadata". De melding zelf zegt "the name in the packing list". Dat zijn twee woorden voor hetzelfde. Voorstel: "Use the name in the packing list: …". Ook `validation.PKG-04.identifier-mismatch` zegt "metadata identifier".
4. **Antwoordvariabele.** `rp.entered-text-*` zegt "The answer "{identifier}" holds …". `validation.*` zegt "The answer variable "{identifier}"". Voorstel: één woord, "answer variable".
5. **`validation.PKG-01.organizations-not-empty`.** "The organizations element of a QTI package must be empty" noemt een elementnaam. De bewering klopt wel: CP 3.0.1-XSD `OrganizationsDType` heeft een lege sequence (`imsqtiv3p0p1_imscpv1p2_v1p0.xsd`). Voorstel: zeg het in docenttaal.

### frontend-dev (apps/web)

6. **Uitkomstbestand.** `packageList.kind.outcomes` "outcomes file" en `packageList.report.kept.outcomes` "a file of outcome declarations" gaan over CP-resourcetype `imsqti_outcomes_xmlv3p0`. Ze staan nu als uitzondering in de Result-regel. Er is een docentwoord nodig dat niet botst met "results file" (`packageList.kind.results`).
7. **Leerdoelen bij een deel.** `pkgLabel.goals.partHint` zegt "for instance one of two questions in it … belong on the label of that question". De bewering "one set of goals for each label" klopt: CP 3.0.1-XSD `curriculumStandardsMetadataSet` maxOccurs 1, met `resourcePartId` op de set (`imsqtiv3p0_csmv1p1_v1p0.xsd`). Het voorbeeld van de spec is wel "a QTI-Item within a QTI-Assessment". "Question" is hier dus W1 (item) en geen vraag binnen een item. Even nalopen wat bedoeld is.
8. **Try it of Preview.** `template.draws.tryNote` zegt "to let Try it draw new values". `DrawNote` staat in `CitolabPreview`, dus ook in de Preview (W4). Als de zin in de Preview staat, moet het "Preview" zijn.
9. **`page.attr.body`.** "Attributes of the item body" gebruikt de QTI-term "item body". Voorstel: "Attributes of the item text".
10. **Arrival report.** `packageList.report.intro` "{{name}} was made for QTI {{version}}". W27 wijst "was made for QTI 3.0.1" af voor het aankomstrapport van een geconverteerd bestand. Hier gaat het over elk pakket dat geopend wordt. Controleer of de zin ook verschijnt bij een 2.x-bestand dat is omgezet. In dat geval geldt W27.

### editor (packages/editor; frontend-dev)

11. **Onware spec-zin.** `editor.page.more.reason.collapsibleNotHere` zegt dat de standaard `details` niet toestaat "inside a heading, a caption or a question". Volgens de ASI 3.0.1-XSD klopt dat voor koppen (`HTMLTextDType`), maar niet voor `caption` (`CaptionDType`), `figcaption` (`BaseHTML5FlowDType`), `qti-prompt` (`PromptDType`) en `qti-simple-choice` (`SimpleChoiceDType`): die nemen `details` wel. `collapsiblePlace` (`format/more.ts`) zet het blok toch al ná het blok. Voorstel: "Collapsible text cannot go here." zonder reden over de standaard, of de reden laten volgen uit `allowsChild`.
12. **QTI-elementnaam in docenttekst.** `scoring.row.group`, `scoring.row.groupNamed` en `scoring.say.group` eindigen op "(kept together, as qti-response-processing-fragment)". Voorstel: het haakje alleen met Show QTI names.
13. **Printed variable. Besloten (lead): W36 "Value shown in the text"; hersteld in de patch.** Het gaat om het kaderlabel, de melding bij invoegen, de reden bij een verboden plek, de help bij de toetstekst en het pakketblad, en `plain.el.printed-variable`. In `template.spec.ts` is de verwachte tekst aangepast. In een toetstekst heet het Insert-gebaar volgens besluit van de lead "Value of the test…", met de dialoog "Show a value of the test". Het menu-item bouwt ontwerper-b; nu staat er nog "Varies per student › Drawn value…". De help bij de toetstekst noemt geen menupad, zodat ze klopt voor én na die bouw.
14. **Kleine QTI-namen in hints.** Het gaat om `page.props.inline.visibleLabelHint` "(qti-label)" en `page.props.pci.change.prompt` "the text in qti-prompt". Beide bestaan in de XSD, dus ze zijn niet onwaar. Alleen met Show QTI names?

### Woordenlijst (lead / ontwerper)

15. **Besloten:** zie punt 13 (W36).
16. **Besloten:** Packing list, Result en Answer code zijn W33, W34 en W35 in de woordenlijst (W32 was intussen interactionKind). De regels in vocabulary.ts dragen die nummers.
17. **Besloten (lead, 26-12):** "Advanced" (`menu.item.advancedMenu.title`) blijft als menunaam onder Item. Het is een submenu voor constructeurs met vijf benoemde onderdelen (Variables, Response processing, Rules before the question, Catalog, Tools for students), zoals "Advanced" in de opties van Word. De W26-regel is bedoeld tegen verstoppen in Properties, en daar staat het niet; de uitzondering in de W26-regel blijft dus staan. In de bijlage (r. 216–220) staan ook de nu verwijderde sleutels.
18. **QTI 3.0 of 3.0.1.** `importReport.bar.saveHint` "saved as QTI 3.0" en `plain.ts` ("QTI 3.0 …") zeggen 3.0. `packageList.report.*` zegt "This editor writes QTI 3.0.1". Het is niet onwaar, want 3.0.1 is een revisie van 3.0. Waar de zin zegt wat de editor schrijft, is 3.0.1 preciezer.

## Spec-beweringen die kloppen

Ik heb ze nagelopen en ze blijven staan:

| Tekst | Bewering | Bron |
|---|---|---|
| `xinclude.xpointer`, `xinclude.parse-text` | xpointer verboden, fragmenten zijn parsed XML | info-3.0.1 §2.12 ("MUST NOT be used … must be treated as parsed xml") |
| `editor.page.insert.reason.includeNotHere` | `xi:include` niet in quote, figure, details | ASI 3.0.1-XSD `BlockQuoteDType`, `FigureDType`, `DetailsDType` (`figcaption` neemt het wel, maar dat staat er niet) |
| `editor.page.insert.reason.includeInlineNotHere` | niet in summary, bdo, ruby | XSD `BaseHTML5PhrasingDType`, `BDODType`, `RubyDType` |
| `page.props.table.colgroupHint` | geen breedte-attribuut voor een kolom | XSD `ColDType`: alleen `span` |
| `page.props.custom.readOnly`, `editor.ix.custom.card` | custom interaction deprecated | info-3.0.1 §5.36, §2.4.4.5 |
| `scoring.check.deprecated` | `substring` van stringMatch deprecated | info-3.0.1 §5.138 |
| `page.props.pci.fallbackWarn` | fallback-configuration is geen geldige QTI | XSD `qti-interaction-modules`: alleen `primary-`/`secondary-configuration` |
| `pkgLabel.kind.hint` | alleen exercise of questionnaire | md-bind §2.7.5.1 (Learning Resource Type: "only the values exercise or questionnaire should be used") |
| `pkgLabel.lang.gap` | elke gebruikte taal | md-bind §2.7.1.3 ("one value for each of the languages") |
| `pkgLabel.goals.partHint` | één set doelen per label | CP 3.0.1-XSD `curriculumStandardsMetadataSet` maxOccurs 1 |
| `scoring.check.patternAnchors` | `^` en `$` zijn gewone tekens | XML Schema Part 2, bijlage F (regex zonder ankers) |
