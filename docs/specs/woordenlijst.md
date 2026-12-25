# Woordenlijst · één Engelse UI-term per begrip

**Status:** besloten (lead, 2026-12-12). Voorstel van samenhang-ux op main `37755ad`; frontend-overig bouwt het. Zie "Besluit van de lead" onder de open punten.

**Bronnen:**
- `docs/ontwerpen/samenhang-2026-12-12/ux-jury.md` (P2-1, P2-2);
- `bouwer-ontwerper-a.md` ("Wat telkens terugkwam");
- de locale-teksten in `apps/web/src` en `packages` (zie de bijlage voor hoe ze zijn verzameld).

Deze lijst gaat over de Engelse UI. De Nederlandse vertaling volgt later; zij erft dezelfde indeling in begrippen. Daarom staat bij elke keuze waarom het begrip apart blijft. Twee Engelse woorden die in het Nederlands samenvallen, horen dus niet als twee begrippen in de lijst.

## Regels

1. **Eén begrip, één term.**
   - Dezelfde term in menu, werkbalk, kaderlabel, Properties, dialoogtitel, statusbalk, zoekresultaat, kantlijnmelding en schermlezertekst.
   - Een kaderlabel op het vel is gelijk aan de menunaam die het maakte.
2. **De volgorde van voorrang:**
   1. Word-taal, als Word een woord heeft voor hetzelfde (Insert, Equation, Delete, Properties).
   2. Docenttaal (answer, student, points).
   3. Pas daarna de QTI-term.
3. **QTI-namen, identifiers en regelcodes alleen op vaste plekken.**
   - QTI-namen (`qti-…`, `RESPONSE`, `SCORE`, `QTI_CONTEXT`, `rubric block`, `stimulus`), identifiers (`item-1`, `ChoiceA`) en regelcodes (`AUTH-12`, `TEST-04`, `ADR 0036`) verschijnen alleen met View › Show QTI names, in tooltips en in de XML-weergave.
   - Ook in kantlijnmeldingen: daar schrijven de `validation.*`-teksten de docentterm, en de code staat in "Why" alleen met Show QTI names.
4. **Een document heet overal naar zijn titel.** Dat geldt voor tab, boom, pakketblad, outline en Add items. Zonder titel staat er "Untitled item" plus een volgnummer ("Untitled item 2"). Bestandsnamen en identifiers verschijnen alleen met Show QTI names.
5. **Hoofdletters.** Sentence case, en een beletselteken (…) alleen als er nog een venster volgt (Word-conventie).
6. **Zoeken (Alt+Q).** Het zoeken toont alleen termen uit deze lijst en labels die op het scherm staan. Het toont nooit i18n-sleutels en nooit losse optiewaarden ("1", "yes", "Same as above").

## Begrippen

De sleutels in de laatste kolom zijn de opvallendste. De volledige lijst per begrip staat in de bijlage, onder hetzelfde nummer.

| # | Begrip | Term | Afgewezen | Reden | Kernsleutels |
|---|---|---|---|---|---|
| W1 | Een vraagbestand (`qti-assessment-item`) | **Item**; meervoud **items**; zonder titel "Untitled item" | question (voor het bestand), Qe item, de bestandsnaam, de identifier | Een item kan meer dan één vraag bevatten (Scoring en Add feedback zeggen al "Question 1", "Question 2"), dus "question" moet vrij blijven voor W2. File › New, het Item-menu, de boom en de Item-tab gebruiken al Item. Toetsconstructeurs zeggen item. **Start (H5, 2026-12-23):** de tegel blijft **Item**, net als File › New › Item, de tabtitel "Untitled item" en het pakket. Wie aan "een vraag" denkt, heeft op Start al de tegels Multiple choice en Short answer: die maken een item mét die vraag. De tegel Item krijgt een tweede regel **"A blank page for one or more questions"** (`start.tiles.itemHint`, nog te bouwen). Die regel zegt wat een item is, in W2-taal, zonder het woord te vervangen. Een Start met "Question" en een pakket met "Item" zou één ding twee namen geven (regel 1). Daarom zegt de lege Recent-lijst ook niet "No recent items" (dat zijn bestanden van elke soort), maar "Nothing opened recently". | `testView.addQuestions` ("Add questions…" wordt "Add items…"), `testView.add.title`, `sharedSheet.question`, `sharedSheet.intro`, `packageList.count.questions`, `pkgLabel.kindOfFile.item` ("QTI question"); 119 sleutels in pakket, pakketblad, label en toets |
| W2 | Een interactie | **Question**; soortnaam gelijk aan de menunaam ("Match pairs", "Long answer") | interaction, "Matching question", "Picture gap question", "Pairing question", "Fill the gaps question", "Multiple choice question" (File › New) | Insert question is het Word-gebaar ("een vraag invoegen zoals een tabel"). Eén naam per soort; het kader zegt wat het menu zei. | `editor.page.object.interaction.*` (19), `menu.file.newMenu.multipleChoice` |
| W3a | Een mogelijk antwoord dat de student kiest of ordent (multiple choice, put in order, dropdown in text) | **Answer** ("Answer A", "Add answer") | choice, option, item | Docenttaal: "antwoord A". De placeholder zegt al Answer. | `editor.interaction.choice.summary`, `validation.AUTH-02.empty-choice` ("This choice is empty" wordt "This answer is empty"), `fix.AUTH-02.remove`, `editor.interaction.inline-choice.add` ("Add option" wordt "Add answer") |
| W3b | Een stuk dat de student koppelt of sleept (match pairs, connect pairs) | **Option**: "Left option 1", "Right option A", "Add left option" | Left item, Right item, item (`editor.menu.deleteItem` "Delete item", `editor.menu.itemProperties` "Item properties") | "Item" is W1. In een koppelvraag kiest de student niet één antwoord, hij maakt paren uit opties. Woorden en plaatjes die gesleept worden, houden hun eigen naam: Word, Picture or label. | `editor.interaction.match.*` (left/right heading, name, label, add, new, cornerHeader), `editor.interaction.associate.itemName`, `editor.interaction.associate.newItem`, `page.props.pairs.left*`, `page.props.pairs.right*`, `editor.menu.deleteItem`, `editor.menu.itemProperties` |
| W4 | Het hele item (of de toets) doorlopen zoals een student | **Preview** (Ctrl+F2), met paneel **Preview settings** | Try it (werkbalk, View-menu, `preview.bar`), Try this question, sitting, "Properties of this sitting", landmark "Result" | Word en browsers zeggen Preview. De statusbalk zegt al Preview. "Sitting" kent een docent niet. | `toolbar.preview`, `menu.view.preview`, `preview.bar`, `tryView.props.title`, `tryView.*` met sitting (13), `regions.result` |
| W5 | Eén vraag in haar kader uitproberen (ADR 0023) | **Try it** (Ctrl+Shift+F2) | Try this question (`menu.item.tryIt`) | Try it blijft het gebaar op het object. Zo heeft W4 geen twee namen en heeft dit gebaar er één. | `menu.item.tryIt`, `editor.menu.tryIt`, `editor.interaction.try.*` |
| W6 | Het antwoord inleveren in Preview en Try it | **Submit** | Check answer | "Check" is W7. Submit is wat spelers en LMS'en zeggen. | `preview.submit`, `editor.interaction.try.check`, `tryView.happened.nothingYet` |
| W7 | Het item of pakket controleren op problemen | **Check** (werkbalk), **Check item** (F7), **Check package** | — (blijft) | Word: "Check Accessibility", "Check Document". Het woord is alleen voor dit begrip. | `toolbar.check`, `menu.item.check`, `menu.file.checkPackage` |
| W8 | De score uitrekenen in Try scoring | **Calculate score** (F9 in Try scoring) | Check | Botst met W7. Het is een rekenstap, geen controle. | `scoringView.try.check` |
| W9a | Wiskunde in de tekst (MathML) | **Equation** | Formula (dialoogtitel, meldingen, schermlezer) | Word: Insert › Equation. De werkbalk en het menu zeggen het al. | `page.formulaTitle`, `page.formulaLinear`, `editor.page.cmd.formulaInserted`, `editor.page.cmd.formulaChanged`, `editor.page.object.formula`, `page.a11y.object.formula`, `a11y.read.formula` |
| W9b | Een uitdrukking in een regel (scoring, voor de vraag, toets) | **Formula**, **Formula bar** | — (blijft) | Excel-taal, past bij de regelbladen. Met W9a is het verschil nu duidelijk. | `scoringView.rules.formula*`, `template.rules.formula*`, `testView.*.formula` |
| W10a | Template processing | **Rules before the question** (tab: **Before the question**) | template processing (`menu.item.advancedMenu.templateProcessing`, `structure.node.templateProcessing`, `template.draws.help`) | Al gekozen in ADR 0045. Elke andere plek volgt. | `menu.item.advancedMenu.templateProcessing`, `structure.node.templateProcessing`, `template.draws.help` |
| W10b | Een templatevariabele die per student een andere waarde krijgt | **Drawn value** (Insert › … › Drawn value…); tabel **Draws** | "Value of a variable…", template variable, "Template content", clone | Docenttaal: "de getrokken waarde". Het Insert-submenu heet **Varies per student** en bevat "Text shown only when…", "Words shown only when…" en "Drawn value…". | `menu.insert.templateMenu.title`, `menu.insert.templateMenu.printed`, `template.value.title`, `editor.page.block.template`, `editor.page.object.template`, `scoringView.vars.kind.template`, `validation.AUTH-17.fixed-key` ("clone", "key") |
| W11 | Het goede antwoord | **Correct answer** (gebaar: **Mark correct**) | correct response, key | Docenttaal. Properties zegt het al. | `validation.RPT-01.needs-correct-response`, `validation.AUTH-01.no-correct-response`, `validation.AUTH-11.*`, `validation.AUTH-15.gap-without-word`, `validation.AUTH-17.fixed-key`, `scoringView.vars.responseNote` |
| W12 | Een gedeelde stimulus | **Shared text** | Stimulus, Shared stimulus, reading text | Het vel en het pakketblad zeggen het al. "Stimulus" is QTI- en onderzoekstaal. | `start.tiles.stimulus`, `menu.file.newMenu.stimulus`, `menu.insert.stimulus`, `package.stimuli`, `menu.file.importMenu.items`, `validation.STIM-*` |
| W13 | Companion material (rekenmachine, liniaal, …) | **Tool** ("Tools for students") | material(s), companion materials, Other material | "+ Tool" en het Insert-menu zeggen Tool. Een docent zegt "hulpmiddel". | `sharedSheet.materials.*`, `sharedSheet.heading`, `sharedSheet.col.other`, `menu.item.advancedMenu.companion`, `structure.node.companion`, `menu.insert.toolsMenu.other` |
| W14 | Een rubric block | **Instructions** ("Instructions for the scorer", "Instructions for …" per rol) | rubric block, For the scorer | Insert › Instructions for a role… en de toets ("Add instructions") zeggen het al. | `validation.AUTH-12.no-scorer-rubric`, `validation.SHOW-02.interaction-in-rubric`, `validation.RUBRIC-01.nested`, `page.props.scoring.rubric`, `page.props.scoring.rubricHelp` |
| W15 | Modal feedback | **Pop-up feedback** ("In a pop-up after submitting" in Add feedback) | Feedback after answering, Feedback in a window after answering, modal | Add feedback zegt het al. Insert › Feedback wordt één item "Feedback…" (ontwerper-a a9). | `menu.insert.feedbackMenu.modal`, `structure.node.feedback`, `validation.SHOW-02.interaction-in-modal-feedback`, `feedback.modal.*` |
| W16 | Wie de toets maakt | **Student** | candidate | Docenttaal. Het item zegt overal al student. | `testView.try.none`, `testView.score.feedbackHint`, `testView.own.dlg.exitNote`, `testView.view.candidate`, `testView.props.view.candidate`, `validation.AUTH-06.never-set`, `validation.AUTH-11.too-*` |
| W17a | Wat een vraag of item waard is | **Points** | — | Docenttaal. | — |
| W17b | Wat een student behaalde | **Score** | SCORE (zonder Show QTI names) | Ook in Try scoring en Preview wordt het "Score", niet `SCORE`. | `scoringView.try.*` (SCORE/MAXSCORE-weergave) |
| W17c | Het hoogst haalbare | **Maximum** ("Maximum points") | Highest, Highest score, MAXSCORE, normal maximum | Eén woord in Properties, Scoring, toets en kantlijn (ux-jury P2-4). | `scoringView.points.highest`, `scoringView.points.colHighest`, `page.props.scoring.points`, `scoringView.vars.normalMax`, `scoringView.vars.maxscore*`, `editor.ix.scoring.pointsLabel`, `testView.vars.normalMax` |
| W18 | PNP: wat een student nodig heeft | **Student needs**; in Preview één lijst **Student needs** bovenaan Preview settings (geen apart venster) | Simulate PNP, Supports the student asks for, Personal needs profile | "PNP" is jargon. Eén plek: zie properties-opbouw.md §T. | `tryView.props.supports`, `tryView.sentence.supports`, `a11y.catalog.alt.intro*` |
| W19 | QTI_CONTEXT | **Values from outside** (Student, Test, Environment) | "(QTI_CONTEXT)" in het label | De kop is goed. De QTI-naam staat alleen met Show QTI names. | `tryView.props.context.*` |
| W20 | Alt-tekst van een plaatje | **Description** ("Description for people who cannot see the picture"; het gebaar heet **Edit description…**) | alt text, "Edit alt text" | De invoegdialogen zeggen het al. | `editor.a11y.menu.editAlt` |
| W21 | De lijst met problemen en hun ernst | **Problems**; ernst **Error**, **Warning**, **Tip** | Note (kantlijn "1 note") | De toegankelijkheidscontrole zegt Tip. "Note" lijkt op Notes for the scorer (W14). | `problems.severity.note`, `marginView.count_*`, `marginView.solved_*` |
| W22 | Het blad met items × gedeelde teksten × tools | **Shared texts and tools** (menu, tab en kop) | Package sheet, "Shared texts and materials" | De naam zegt wat erop staat; menu en kop zijn gelijk. | `menu.view.sharedSheet`, `sharedSheet.title`, `sharedSheet.heading` |
| W23 | Instellingen van het item zelf | **Item properties…** (opent Properties › Item) | Item settings… | "Settings…" is voor de app (Edit › Settings…), "Properties" voor documentinhoud, zoals in Word. | `menu.item.settings` |
| W24 | Instellingen van de app | **Settings…** | — | Blijft. | `menu.edit.settings` |
| W25 | Taal van een tekst | De volledige taalnaam ("English (UK)") | taalcode ("en") in de statusbalk | Consequent met Properties. | statusbalk-taal (`StatusBarView.tsx`) |
| W26 | De secties van Properties | **General**, **How students answer**, **Correct answer and points**, **Look**, **More** | Look and classes, Advanced, Answer variable and more, More options, More at this level, Layout classes, Restrict the answer, Pairs students may make, How students click/order/connect, Correct areas, Correct pairs | Zie properties-opbouw.md. | `page.props.look`, `page.props.advanced`, `page.props.choice.answerVariable`, `page.props.pairs.variable`, `props.section.moreOptions`, `testView.props.testMore`, `editor.graphic.props.more`, `page.props.ixclass.title` |
| W27 | Een QTI 2.x-bestand dat bij het openen naar QTI 3.0.1 is omgezet | **Converted from QTI 2.2** (de balk boven het document; de lijst noemt elk item bij zijn titel, met **Open item**) | "was made for QTI 3.0.1" (aankomstrapport naast de balk: dat klinkt alsof het bestand al 3.0 was) | Het omgezette pakket is QTI 3.0.1 en heeft één rapport, de balk. Het origineel blijft ongewijzigd. | `importReport.*` |
| W31 | De attributen `id`, `label`, `data-ssml` en `xml:base` van een stuk tekst (Properties › More) | **Anchor name**, **Note for authors**, **Read-aloud markup**, **Address links start from** | Identifier, Authoring label, Speech markup (SSML), Base address | Docenttaal: wat het doet, niet de QTI- of XML-naam. De naam (`id`, `label`, `data-ssml`, `xml:base`) staat alleen met Show QTI names (regel 3). | `page.props.id`, `page.props.label`, `page.attr.label.id`, `page.attr.label.label`, `page.attr.label.data-ssml`, `page.attr.label.xml:base` |
| W32 | `interactionKind` in het etiket van een item (qtim:interactionKind, md§2.4.1.2) | **How the student answers** | Interaction kind, Kind of interaction (botst met Kind) | Docenttaal, een vrij veld van hoogstens 256 tekens. De QTI-naam staat alleen met Show QTI names (regel 3). | `pkgLabel.interactionKind`, `pkgLabel.interactionKind.hint`, `pkgLabel.interactionKind.tooLong` |
| W33 | Het overzicht van de bestanden in een pakket (`imsmanifest.xml`) | **Packing list** (venster, menu, meldingen) | package list, manifest (zonder Show QTI names) | Het venster en View › Packing list zeggen het al. "Manifest" is IMS CP-taal. Besluit lead 2026-12-23. | `packageList.title`, `menu.view.packageList`, `importReport.package.manifest`, `validation.PKG-04.title-mismatch`, `fix.on-label` |
| W34 | Een outcome-variabele (wat de regels zetten: score, feedbackwaarde, eigen variabele) | **Result** ("New result"; soortkolom "result") | outcome, Outcome(s) als kop of soort | Meldingen (RP-02, FB-01, TEST-07) en Scoring zeiden al result. Het CP-resourcetype `imsqti_outcomes_xmlv3p0` heet **result definitions file**, in de paklijst en in het rapport (2026-12-25). Besluit lead 2026-12-23. | `scoringView.vars.kind.outcome`, `testView.vars.kind.outcome`, `page.props.outcome`, `preview.feedback-not-shown.*` |
| W35 | Een waarde van basistype identifier (zoals `ChoiceA`) | **Answer code** ("holds answer codes") | option name, base type identifier | Zo zeiden SHOW-01 en `plain.type.identifier` het al. Besluit lead 2026-12-23. | `scoring.parse.hashName`, `testView.score.ownFeedbackHint`, `testView.score.noOutcome` |
| W36 | `qti-printed-variable`: een waarde die in de lopende tekst verschijnt | **Value shown in the text** (kaderlabel, melding, schermlezer) | Printed variable, "Value of the variable …" | Zo zei AUTH-06 het al. Het Insert-gebaar in een item blijft **Drawn value…** (W10b): dat zegt wát er verschijnt. In de tekst van een toets (instructies, toetsfeedback) heet het gebaar **Value of the test…**, en de dialoog blijft "Show a value of the test" (besluit lead 2026-12-23; menu nog te bouwen, ontwerper-b). Besluit lead 2026-12-23. | `editor.page.object.printedVariable(Of)`, `editor.page.cmd.printedInserted`, `editor.page.insert.reason.printedNotHere`, `plain.el.printed-variable`, `validation.AUTH-06.never-set` |

## Werkwoorden

| # | Handeling | Term | Afgewezen | Regel | Sleutels |
|---|---|---|---|---|---|
| V1 | Een nieuw document maken | **New** (File › New › …, "New in this package") | — | Alleen voor documenten (Word: File › New). | — |
| V2 | Iets op de cursorplek in de tekst of in een regel zetten | **Insert** (Insert › …, Insert question, Insert function) | — | Alleen voor een plek die de gebruiker aanwijst: cursor, geselecteerde rij. | — |
| V3 | Een onderdeel aan een lijst, tabel of structuur toevoegen | **Add …** ("Add answer", "Add left option", "Add area", "Add section", "Add items…", "Add feedback…") | "+ Tool", "+ Left item", "+ Right item", "+ Item", "+ Word", "+ Answer" (`doc.addAnswer`) | De knop zegt altijd het werkwoord met het ding. Een "+"-icoon mag ervoor, nooit in plaats van het woord. | `a11y.materials.add`, `editor.interaction.match.addLeft`, `editor.interaction.match.addRight`, `editor.interaction.associate.add`, `editor.interaction.gap.addWord`, `doc.addAnswer` |
| V4 | Iets laten verdwijnen | **Delete** (Delete-toets; "Delete answer", "Delete area", "Delete row") | Remove (voor iets dat verdwijnt), Forget ("Remove example students"), "Delete item" voor een optie | Word: Delete voor inhoud. Het is ook de naam van de toets. Na verwijderen volgt altijd "… deleted. Ctrl+Z restores it." | 52 sleutels, zie de bijlage onder V4 |
| V5 | Een koppeling of opmaak weghalen, terwijl het ding blijft bestaan | **Remove … from …** / **Remove link** / **Remove formatting** | Delete | Word: Remove Hyperlink. Zo blijft voor de docent zichtbaar dat de gedeelde tekst, het glossariumwoord of de opmaak niet weg is. | blijft: `a11y.catalog.glossary.remove`, `page.a11y.fix.removeLink`, `editor.ssml.menu.unwrap`, `sharedSheet.unlinked*` |
| V6 | Een waarde of veld leegmaken | **Clear** | — | Blijft (`scoringView.try.clear`). | — |
| V7 | De knoppen van een dialoog | De bevestigknop noemt de handeling ("Insert", "Add feedback", "Save"). De andere knop is **Cancel**. Een venster dat alleen informeert, heeft **Close**. | OK (alleen in meldingen zonder keuze), Done | Esc = Cancel. Enter = de standaardknop. | `common.ok`, en "Done" in het grafische kader (`editor.graphic.*`) |
| V8 | Eigenschappen openen | **Properties** (Shift+F10 › Properties; Alt+Enter) | "Item properties" voor een optie (zie W3b) | Ook in elk objectmenu, voor elke soort hetzelfde. | `editor.menu.itemProperties` |
| V9 | Een fout herstellen vanuit de kantlijn | **Fix**, en "Show where" | — | Blijft. | — |

## Open punten voor de lead

1. **W1 tegenover W2.** Het voorstel houdt Item voor het bestand en Question voor de interactie. Daardoor veranderen 119 sleutels in pakket, pakketblad en toets ("question" wordt "item"). Het alternatief is Question voor het bestand en "part" voor een interactie. Dat kost meer: Insert question, Scoring, Add feedback en alle kaderlabels zouden veranderen, en het Word-gebaar "insert a question" gaat verloren.
2. **W3a tegenover W3b.** Twee termen (Answer, Option) of één (Answer overal: "Left answer 1")? Ik raad twee aan. Een koppelvraag heeft geen antwoorden die je één voor één goed rekent.
3. **"Insert section from file…" en "Include from file…"** zijn twee QTI-constructies (`qti-assessment-section-ref` en `xi:include`). Een docent ziet ze als hetzelfde gebaar. Voorstel: allebei "Insert from file…", met de soort in de dialoog. Daarvoor is eerst een antwoord van spec-analist nodig of het gedrag gelijk genoeg is.
4. **Een goedkopere V4** zou Remove overal zijn (9 sleutels in plaats van 52). Ik raad het af, omdat de Delete-toets en Word Delete zeggen.

## Nederlands

Aanvulling 2026-12-25 (model-validatie, bij de Nederlandse vertaling). Zelfde begrippen en regels; `apps/web/src/shell/vocabulary.translations.test.ts` bewaakt de afgewezen woorden, per taal (`REJECTED`; een nieuwe taal krijgt daar een korte lijst) en de XML-woorden in alle talen. Vertalersuitvoer is vóór het landen te controleren met `I18N_OUT=<map>`.

| Begrip | Term | Afgewezen |
|---|---|---|
| W1 | **item** | vraag (voor het bestand) |
| W2 | **vraag** | interactie |
| W3a | **antwoord** | choice |
| W3b | **optie** | item |
| W16 | **leerling** | student, kandidaat |
| Gedeelde tekst | **gedeelde tekst** | stimulus |
| Paklijst (manifest) | **paklijst** | manifest |
| Instructies (rubric block) | **instructies** | rubric, rubriek |
| W19 | **waarde van buiten** | QTI_CONTEXT |

Meldingen en hun knoppen (`validation.*`, `fix.*`, `marginView.*`, `packageList.attention.*` en `.fix.*`) gebruiken geen XML-woorden: geen data-ssml, xpointer, bdo, aria-, srclang, src, href, organizations of "identificatie in de metadata". Wie de XML nodig heeft, ziet die in de XML-weergave of met QTI-namen tonen.

## Besluit van de lead

1. Item voor het bestand en Question voor de interactie, zoals voorgesteld.
2. Twee termen: Answer en Option.
3. Eén gebaar "Insert from file…", met de soort als echte keuze in de dialoog (advies spec-analist). In item-inhoud biedt de dialoog alleen "Fragment (include)" (`xi:include`). In een toets is "Section (reference)" (`qti-assessment-section-ref`) de standaard, met het veld Identifier, want alleen die soort kan een sprongdoel zijn. "Fragment (include)" is daar de tweede keuze. De editor zet de twee nooit stilzwijgend in elkaar om; wat gelezen is, wordt teruggeschreven als dezelfde constructie.
4. Delete voor wat verdwijnt en Remove … from … voor ontkoppelen, zoals voorgesteld.

## Bijlage · sleutels per begrip

**Hoe verzameld.**
- Alle `'sleutel': 'tekst'`-paren uit `apps/web/src/**` en `packages/**` (`*.ts`, `*.tsx`, zonder tests), plus `packages/ui/src/i18n/locales/en/common.json`. Samen 5580 paren op `37755ad`.
- Daarna per begrip gefilterd op de **afgewezen** varianten in de tekst, niet in de sleutel.
- Een lijst bevat dus alleen sleutels waarvan de tekst moet veranderen. Sleutels die de gekozen term al gebruiken, staan er niet in.
- Een handvol sleutels kan een vals positief zijn; dat zijn er vooral bij W3 en W10a. De bouwer controleert elke sleutel bij het herschrijven.
- De nummers in de bijlage zijn die van de tabellen hierboven.
- Het script staat in de scratchmap van samenhang-ux (`terms/dump.mjs`, `terms/gen.pl`) en is opnieuw te draaien na wijzigingen.

### W1 · Item (het bestand) — afgewezen: question/questions voor het bestand (119)

- `shell/package/label/texts.ts`: `pkgLabel.kind.item`, `pkgLabel.kindOfFile.item`, `pkgLabel.scoredBy.hint`, `pkgLabel.scoredBy.announced`, `pkgLabel.auto.kindOfQuestion`, `pkgLabel.auto.noQuestion`, `pkgLabel.auto.composite`, `pkgLabel.auto.scoring.responseprocessing`, `pkgLabel.auto.madeWith.none`, `pkgLabel.auto.count.item`, `pkgLabel.auto.count.item_one`, `pkgLabel.goals.partHint`, `pkgLabel.many.languageHint`
- `shell/package/texts.ts`: `packageList.keys`, `packageList.count.questions`, `packageList.count.questions_one`, `packageList.kind.item`, `packageList.doc.question`, `packageList.doc.question_one`, `packageList.report.adapted.documents`, `packageList.report.adapted.metadata`, `packageList.report.adapted.sharedMedia`, `packageList.attention.none`, `packageList.attention.kind.question`, `packageList.fix.keepStray.note`, `packageList.group.questions`, `packageList.show.nogoal`, `packageList.ticked`, `packageList.ticked_one`, `packageList.bulk.ticked`, `packageList.bulk.ticked_one`, `packageList.use.questions`, `packageList.use.questions_one`, `packageList.card.nothingUses`, `packageList.card.variantOf`, `packageList.card.noLabel`, `packageList.renamed`, `packageList.moved`, `packageList.openInTab`
- `shell/shared/texts.ts`: `sharedSheet.intro`, `sharedSheet.grid`, `sharedSheet.question`, `sharedSheet.keys`, `sharedSheet.noPackage`, `sharedSheet.noItems`, `sharedSheet.cell`, `sharedSheet.linked`, `sharedSheet.linked_one`, `sharedSheet.unlinked`, `sharedSheet.unlinked_one`, `sharedSheet.openInTab`, `sharedSheet.set`, `sharedSheet.set_one`, `sharedSheet.cleared`, `sharedSheet.cleared_one`, `sharedSheet.same`, `sharedSheet.same_one`, `sharedSheet.noneAbove`, `sharedSheet.dialog.title`, `sharedSheet.dialog.note`, `sharedSheet.dialog.ok`, `sharedSheet.materials.open`, `sharedSheet.materials.open_one`, `sharedSheet.materials.title`, `sharedSheet.materials.title_one`, `sharedSheet.materials.note`, `sharedSheet.materials.perQuestion`, `sharedSheet.materials.files`, `sharedSheet.materials.ok`, `sharedSheet.materials.done`, `sharedSheet.materials.done_one`, `sharedSheet.materials.doneDiffer`, `sharedSheet.useIn.open`, `sharedSheet.useIn.title`, `sharedSheet.useIn.usedBy`, `sharedSheet.useIn.usedBy_one`, `sharedSheet.useIn.questions`, `sharedSheet.useIn.note`, `sharedSheet.useIn.ok`, `sharedSheet.useIn.ok_one`, `sharedSheet.useIn.done`, `sharedSheet.useIn.done_one`, `sharedSheet.useIn.all`, `sharedSheet.missing.note`, `sharedSheet.missing.note_one`, `sharedSheet.missing.takeOutChoice`, `sharedSheet.missing.takeOutChoice_one`, `sharedSheet.missing.dependency`, `sharedSheet.missing.takeOut`, `sharedSheet.missing.pointed`, `sharedSheet.missing.pointed_one`, `sharedSheet.missing.takenOut`, `sharedSheet.missing.takenOut_one`, `sharedSheet.item.noPackage`, `sharedSheet.item.notInPackage`, `sharedSheet.item.noTexts`, `sharedSheet.item.usesAll`, `sharedSheet.item.insertTitle`, `sharedSheet.item.usedBy`, `sharedSheet.item.usedBy_one`, `sharedSheet.item.already`, `sharedSheet.item.already_one`, `sharedSheet.item.insertNote`, `sharedSheet.item.inserted`, `sharedSheet.item.inserted_one`, `sharedSheet.item.makeNote`, `sharedSheet.item.makeNote_one`, `sharedSheet.item.makeStays`, `sharedSheet.item.makePlace`, `sharedSheet.item.made`, `sharedSheet.head.label`, `sharedSheet.head.labelOne`, `sharedSheet.head.placeHere`, `sharedSheet.head.editing`, `sharedSheet.head.help`, `sharedSheet.head.closed`, `sharedSheet.head.warnTitle`, `sharedSheet.head.warnBody`, `sharedSheet.head.copied`

### W2 · Question (de interactie) — kaderlabels gelijk aan de menunaam (19)

- `editor/src/view/texts.ts`: `editor.page.object.interaction.choice`, `editor.page.object.interaction.order`, `editor.page.object.interaction.associate`, `editor.page.object.interaction.match`, `editor.page.object.interaction.gap-match`, `editor.page.object.interaction.hottext`, `editor.page.object.interaction.extended-text`, `editor.page.object.interaction.media`, `editor.page.object.interaction.slider`, `editor.page.object.interaction.upload`, `editor.page.object.interaction.select-point`, `editor.page.object.interaction.hotspot`, `editor.page.object.interaction.graphic-order`, `editor.page.object.interaction.graphic-associate`, `editor.page.object.interaction.graphic-gap-match`, `editor.page.object.interaction.position-object`, `editor.page.object.interaction.drawing`, `editor.page.object.interaction.custom`, `editor.page.object.interaction.portable-custom`

### W3a/W3b · Answer / Option — afgewezen: item, choice voor keuzes (45)

- `editor/src/view/commandTexts.ts`: `editor.page.cmd.choiceInserted`
- `editor/src/view/interactions/texts-endattempt.ts`: `editor.ix.endAttempt.lastGone`, `editor.scoring.notice.hintsLastGone`
- `editor/src/view/interactions/texts-match.ts`: `editor.interaction.match.leftHeading`, `editor.interaction.match.rightHeading`, `editor.interaction.match.leftName`, `editor.interaction.match.rightName`, `editor.interaction.match.leftLabel`, `editor.interaction.match.rightLabel`, `editor.interaction.match.addLeft`, `editor.interaction.match.addRight`, `editor.interaction.match.cornerHeader`, `editor.interaction.match.newLeft`, `editor.interaction.match.newRight`, `editor.interaction.associate.itemName`, `editor.interaction.associate.newItem`
- `editor/src/view/interactions/texts-menu.ts`: `editor.menu.itemProperties`, `editor.menu.deleteItem`
- `editor/src/view/interactions/texts.ts`: `editor.interaction.choice.summary`
- `editor/src/view/texts.ts`: `editor.page.object.inline.inline-choice`
- `qti-model/src/validation/fixes.ts`: `fix.AUTH-02.remove`, `fix.BIND-03.one-choice`, `fix.BIND-03.make-multiple`
- `qti-model/src/validation/messages.en.ts`: `validation.MINMAX-01.max-below-min`, `validation.ORDER-01.min-out-of-range`, `validation.ORDER-01.max-out-of-range`, `validation.ORDER-01.max-ignored`, `validation.POS-01.min-below-one`, `validation.ID-01.duplicate`, `validation.AUTH-02.empty-choice`, `validation.AUTH-03.too-few-choices`, `validation.AUTH-11.gap-reused`, `validation.AUTH-11.unknown-or-reversed`, `validation.AUTH-18.shared-visibility`, `validation.AUTH-10.document-order-is-answer`
- `shell/editorTexts.ts`: `page.props.pairs.leftMax`, `page.props.pairs.leftOne`, `page.props.pairs.leftMany`, `page.props.pairs.rightMax`, `page.props.pairs.rightMany`
- `shell/feedback/texts.ts`: `feedback.add.answersOnly`
- `shell/margin/texts.ts`: `marginView.whyAuthoring`
- `ui/src/i18n/locales/en/common.json`: `problems.noCorrectPlace`, `problems.emptyPromptPlace`, `problems.emptyAnswerPlace`

### W4 · Preview — afgewezen: Try it (voor het hele item), sitting (17)

- `shell/preview/texts.ts`: `tryView.notStarted`, `tryView.restarted`, `tryView.startedAgain`, `tryView.emptyScoreSolved`, `tryView.over`, `tryView.ended`, `tryView.endSitting`, `tryView.noReview`, `tryView.props.title`, `tryView.props.hint`, `tryView.happened.started`, `tryView.happened.fb.modalOff`, `tryView.happened.differDone`
- `ui/src/i18n/locales/en/common.json`: `menu.view.preview`, `menu.item.tryIt`, `toolbar.preview`, `preview.bar`

### W6 · Submit — afgewezen: Check answer (3)

- `editor/src/view/interactions/texts-inline.ts`: `editor.interaction.try.check`
- `shell/preview/texts.ts`: `tryView.happened.nothingYet`
- `ui/src/i18n/locales/en/common.json`: `preview.submit`

### W8 · Calculate score — afgewezen: Check (in Try scoring) (1)

- `shell/scoring/texts.ts`: `scoringView.try.check`

### W9a · Equation — afgewezen: Formula voor wiskunde in de tekst (5)

- `editor/src/view/commandTexts.ts`: `editor.page.cmd.formulaInserted`, `editor.page.cmd.formulaChanged`
- `editor/src/view/texts.ts`: `editor.page.object.formula`
- `shell/a11y/speechTexts.ts`: `a11y.read.formula`
- `shell/a11y/texts.ts`: `page.a11y.object.formula`

### W10a/W10b · Rules before the question / Drawn value — afgewezen: template, template processing, clone (33)

- `editor/src/page/insertRules.ts`: `editor.page.insert.reason.inFeedback`
- `editor/src/scoring/texts.ts`: `scoring.check.tplNotAnswer`, `scoring.check.patternVar`
- `editor/src/view/commandTexts.ts`: `editor.page.block.template`
- `editor/src/view/interactions/texts-problems.ts`: `editor.scoring.notice.standardToTemplate`
- `editor/src/view/texts.ts`: `editor.page.block.template`, `editor.page.object.roledescription.template`, `editor.page.object.template`
- `qti-model/src/rp/preview-signals.ts`: `preview.template-constraint-unsatisfiable`
- `qti-model/src/validation/messages.en.ts`: `validation.SHOW-02.interaction-in-template`, `validation.PV-01.not-printable`, `validation.RPT-01.needs-correct-response`, `validation.RPT-02.template-and-rules`, `validation.TPL-01.template-default-unknown`, `validation.TPL-03.nested`, `validation.TPL-04.not-a-template-variable`, `validation.DECL-04.unused-template`, `validation.AUTH-17.fixed-key`, `validation.AUTH-18.shared-visibility`
- `shell/interactionProps/pciTexts.ts`: `page.props.pci.templateVariables`, `page.props.pci.templateVariable`
- `shell/scoring/texts.ts`: `scoringView.bar.template`, `scoringView.vars.kind.template`
- `shell/template/texts.ts`: `template.value.title`, `template.draws.help`, `template.draws.fromTest`, `template.draws.fromTestValue`, `template.text.noVariables`, `template.rules.noTarget.variable`
- `ui/src/i18n/locales/en/common.json`: `menu.insert.templateMenu.title`, `menu.insert.templateMenu.printed`, `menu.item.advancedMenu.templateProcessing`, `structure.node.templateProcessing`

### W11 · Correct answer — afgewezen: correct response, key (14)

- `editor/src/view/interactions/graphic/texts-order.ts`: `editor.graphic.order.summary`
- `qti-model/src/validation/messages.en.ts`: `validation.MAP-01.invalid-map-key`, `validation.MAP-01.duplicate-map-key`, `validation.RPT-01.needs-correct-response`, `validation.AUTH-01.no-correct-response`, `validation.AUTH-11.too-many-values`, `validation.AUTH-11.too-few-values`, `validation.AUTH-11.match-max-exceeded`, `validation.AUTH-11.gap-reused`, `validation.AUTH-11.unknown-or-reversed`, `validation.AUTH-11.required-not-in-key`, `validation.AUTH-15.gap-without-word`, `validation.AUTH-17.fixed-key`
- `shell/scoring/texts.ts`: `scoringView.vars.responseNote`

### W12 · Shared text — afgewezen: stimulus, shared stimulus (12)

- `qti-model/src/cp/messages.en.ts`: `cp.not-qti`
- `qti-model/src/validation/messages.en.ts`: `validation.STIM-02.no-reference`, `validation.STIM-01.duplicate`, `validation.STIM-01.file-missing`, `validation.STIM-01.wrong-root`, `validation.STIM-01.not-a-resource`, `validation.STIM-01.wrong-resource-type`
- `ui/src/i18n/locales/en/common.json`: `menu.file.newMenu.stimulus`, `menu.file.importMenu.items`, `menu.insert.stimulus`, `start.tiles.stimulus`, `package.stimuli`

### W13 · Tool — afgewezen: material(s), companion materials (20)

- `shell/a11y/MaterialsLine.tsx`: `a11y.materials.change`
- `shell/shared/texts.ts`: `sharedSheet.heading`, `sharedSheet.intro`, `sharedSheet.grid`, `sharedSheet.keys`, `sharedSheet.col.other`, `sharedSheet.materials.open`, `sharedSheet.materials.open_one`, `sharedSheet.materials.title`, `sharedSheet.materials.title_one`, `sharedSheet.materials.note`, `sharedSheet.materials.sameLabel`, `sharedSheet.materials.madeSame`, `sharedSheet.materials.files`, `sharedSheet.materials.done`, `sharedSheet.materials.done_one`, `sharedSheet.materials.doneDiffer`
- `ui/src/i18n/locales/en/common.json`: `menu.insert.toolsMenu.other`, `menu.item.advancedMenu.companion`, `structure.node.companion`

### W14 · Instructions for … — afgewezen: rubric (block), For the scorer (5)

- `qti-model/src/validation/messages.en.ts`: `validation.SHOW-02.interaction-in-rubric`, `validation.RUBRIC-01.nested`, `validation.AUTH-12.no-scorer-rubric`
- `shell/editorTexts.ts`: `page.props.scoring.rubric`, `page.props.scoring.rubricHelp`

### W15 · Feedback in a pop-up — afgewezen: after answering, in a window, modal (3)

- `qti-model/src/validation/messages.en.ts`: `validation.SHOW-02.interaction-in-modal-feedback`
- `ui/src/i18n/locales/en/common.json`: `menu.insert.feedbackMenu.modal`, `structure.node.feedback`

### W16 · Student — afgewezen: candidate (5)

- `qti-model/src/cp/messages.en.ts`: `cp.report.catalog-card-offer`
- `qti-model/src/rp/messages.en.ts`: `rp.goto-linear`
- `qti-model/src/validation/messages.en.ts`: `validation.AUTH-06.never-set`, `validation.AUTH-11.too-many-values`, `validation.AUTH-11.too-few-values`

### W17c · Maximum — afgewezen: highest, Highest score, MAXSCORE, normal maximum (18)

- `editor/src/scoring/problemTexts.ts`: `scoring.problem.OUTCOME-01.negativeMax`
- `editor/src/view/interactions/texts-scoring.ts`: `editor.ix.scoring.pointsLabel`
- `qti-model/src/validation/fixes.ts`: `fix.OUTCOME-01.remove-normal-maximum`
- `qti-model/src/validation/messages.en.ts`: `validation.OUTCOME-01.maximum-not-positive`, `validation.OUTCOME-01.above-maximum`
- `shell/editorTexts.ts`: `page.props.scoring.points`, `page.props.scoring.margin.upper`
- `shell/scoring/texts.ts`: `scoringView.points.highest`, `scoringView.points.colHighest`, `scoringView.vars.normalMax`, `scoringView.vars.maxscore`, `scoringView.vars.maxscoreNote`, `scoringView.vars.table.help`, `scoringView.vars.grade.added`, `scoringView.vars.grade.why.noMax`, `scoringView.try.overMax`, `scoringView.try.setMax`, `scoringView.try.maxSet`

### W18 · Student needs — afgewezen: PNP, Supports the student asks for (7)

- `shell/a11y/catalogTexts.ts`: `a11y.catalog.alt.intro`, `a11y.catalog.alt.introWord`, `a11y.catalog.alt.added`
- `shell/a11y/simulateTexts.ts`: `a11y.simulate.open`, `a11y.simulate.title`
- `shell/preview/texts.ts`: `tryView.props.supports`, `tryView.sentence.supports`

### W26 · Look / More — afgewezen: Look and classes, Advanced, Answer variable and more, More options, More at this level, Layout classes (9)

- `editor/src/view/interactions/graphic/texts-graphic.ts`: `editor.graphic.props.more`
- `shell/editorTexts.ts`: `page.props.look`, `page.props.classesAll`, `page.props.advanced`, `page.props.choice.answerVariable`, `page.props.pairs.variable`, `page.props.ixclass.title`
- `ui/src/i18n/locales/en/common.json`: `menu.item.advancedMenu.title`, `props.section.moreOptions`

### W23 · Item properties… — afgewezen: Item settings… (1)

- `ui/src/i18n/locales/en/common.json`: `menu.item.settings`

### W21 · Tip — afgewezen: Note als ernstniveau (5)

- `shell/margin/texts.ts`: `marginView.count_one`, `marginView.count_other`, `marginView.solved_one`, `marginView.solved_other`
- `ui/src/i18n/locales/en/common.json`: `problems.severity.note`

### W20 · Description — afgewezen: alt text (1)

- `editor/src/a11y/texts-check.ts`: `editor.a11y.menu.editAlt`

### W19 · Values from outside — QTI_CONTEXT alleen met Show QTI names (3)

- `shell/preview/texts.ts`: `tryView.props.context.candidateIdentifier`, `tryView.props.context.testIdentifier`, `tryView.props.context.environmentIdentifier`

### V3 · Add … — afgewezen: "+ …" (6)

- `editor/src/view/interactions/texts-match.ts`: `editor.interaction.match.addLeft`, `editor.interaction.match.addRight`, `editor.interaction.associate.add`
- `editor/src/view/interactions/texts-text.ts`: `editor.interaction.gap.addWord`
- `shell/a11y/catalogTexts.ts`: `a11y.materials.add`
- `ui/src/i18n/locales/en/common.json`: `doc.addAnswer`

### V4 · Delete — afgewezen: Remove voor iets dat verdwijnt (Remove blijft voor "Remove … from …", links en opmaak) (52)

- `editor/src/view/interactions/graphic/texts-gap.ts`: `editor.graphic.gap.removePiece`, `editor.graphic.gap.remove`, `editor.graphic.gap.menu.removePiece`
- `editor/src/view/interactions/graphic/texts-graphic.ts`: `editor.graphic.props.removePoint`
- `editor/src/view/interactions/texts-media.ts`: `editor.ix.media.removeTrack`, `editor.ix.media.removeFile`, `editor.ix.upload.removeType`
- `editor/src/view/interactions/texts-menu.ts`: `editor.menu.removeGap`
- `editor/src/view/interactions/texts-pci.ts`: `editor.ix.pci.row.remove`
- `editor/src/view/interactions/texts-text.ts`: `editor.interaction.gap.removeGap`, `editor.interaction.gap.removeWord`
- `qti-model/src/validation/fixes.ts`: `fix.DECL-04.remove-declaration`, `fix.AUTH-02.remove`, `fix.AUTH-08.remove`
- `shell/a11y/catalogTexts.ts`: `a11y.catalog.alt.remove`, `a11y.catalog.translate.removeRow`, `a11y.catalog.data.remove`, `a11y.catalog.translate.removeAll`, `a11y.materials.remove`, `a11y.materials.removeNamed`
- `shell/a11y/speechTexts.ts`: `a11y.speech.dialog.remove`
- `shell/a11y/texts.ts`: `page.a11y.long.remove`
- `shell/attributes/texts.ts`: `page.attr.dataRemove`
- `shell/editorTexts.ts`: `page.props.custom.other.remove`, `page.props.object.remove`, `page.props.media.paramRemove`
- `shell/feedback/texts.ts`: `feedback.modal.remove`, `feedback.modal.removeName`
- `shell/include/texts.ts`: `include.props.remove`
- `shell/interactionProps/pciTexts.ts`: `page.props.pci.moduleRemove`
- `shell/package/label/texts.ts`: `pkgLabel.goals.remove`, `pkgLabel.list.remove`, `pkgLabel.list.removePart`, `pkgLabel.list.removePartOf`, `pkgLabel.list.removeRow`, `pkgLabel.more.remove`, `pkgLabel.more.removeLine`, `pkgLabel.kept.remove`, `pkgLabel.kept.removeThis`
- `shell/package/texts.ts`: `packageList.fix.removeStray`, `packageList.fix.removeForeign`, `packageList.card.remove`, `packageList.card.remove.label`, `packageList.card.removeGo`, `packageList.card.removeGo_one`, `packageList.control.remove`
- `shell/scoring/texts.ts`: `scoringView.vars.table.removeRow`, `scoringView.vars.table.remove`, `scoringView.vars.record.remove`, `scoringView.try.forgetStudents`
- `shell/template/texts.ts`: `template.draws.remove`, `template.draws.removeName`
