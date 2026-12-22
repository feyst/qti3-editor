# Walkthrough QTI 2.x-import als docent (ontwerper-a, 2026-12-19)

Basis: main 1fe21f8; opnieuw nagelopen op b469f4d (2026-12-22), de schermafbeeldingen zijn van die stand. Webbuild in Chromium, 1440×900.
Sinds b469f4d gedraagt de standaard-e2e-omgeving zich als de desktop (slepen via het venster, niet via de pagina). Het script sleept daarom in een tweede tab met de webopslag (`?env=browser:firefox`); daar staat de melding "This browser cannot save back to your files" boven (08–10, 22). Script:
`/home/mark/qti3-work/ontwerper-a/walk/zz-import-walk.spec.ts` (niet in de repo). Bijbehorende ADR: 0063.

## Wat de docent doet

1. **Een officieel 2.2-voorbeeld openen.** Het item is `hottext.xml` uit `spec/examples-qti2`. De docent opent het met File › Open (Ctrl+O). Daarna bekijkt de docent achtereenvolgens:
   - de berichtbalk;
   - Show details;
   - Copy report en Save report…;
   - Ctrl+S;
   - Dismiss.
2. **Een tweede 2.2-voorbeeld in de webversie slepen.** Het item is `likert.xml`. Daarna sleept de docent er een `.docx` in.
3. **Een 2.1-pakket openen.** Het pakket is een zip met een 2.1-pakketlijst. Er zitten zes items in:
   - vijf officiële 2.1-voorbeelden uit `spec/examples-qti21`: choice_multiple, match, slider, text_entry en towns;
   - één item dat niet helemaal om te zetten is. Dat is het officiële 2.1-`choice.xml`, met de vraag in een `<blockquote>`. Geen enkel officieel voorbeeld bevat zo'n onomzetbaar deel, dus dit is de enige gemaakte variant.
   Daarna bekijkt de docent:
   - Show details;
   - Towns, met 25 meldingen;
   - het gemarkeerde item: Show on the page en Check (F7);
   - File › Save as…;
   - Save report….
4. **Het officiële 2.2-CAT-pakket in de webversie slepen.** Het pakket is `CAT_Test01_Adaptive_CitoCat.zip`.

Ernst: **B** blokkeert, **H** hinderlijk, **K** klein. De eigenaar is een voorstel; de lead verdeelt.

Dit is een levend overzicht: ontwerper-a houdt de kolom Status bij tot alle punten af zijn.

## Wat goed werkt

- Er is geen apart importmenu. Openen en slepen herkennen 2.1 en 2.2 zelf. Dat voelt als een oud .doc openen in Word.
- De berichtbalk staat boven het document, zoals de gele balk van Word (Compatibility Mode, Protected View).
- De berichtbalk is rustig en heeft geen SaaS-uiterlijk.
- De eerste zin zegt wat er gebeurd is ("Converted from QTI 2.2."), met tellingen erachter.
- De balk belooft dat het origineel blijft staan. Dat klopt: Ctrl+S en Save as vragen om een nieuwe naam (`…-qti3`), en het 2.x-bestand blijft staan, even groot (5965 bytes; de e2e controleert de bytes).
- De opgeslagen bestanden zijn QTI 3.0. De pakketlijst krijgt de status `draft` als er iets niet omgezet kon worden.
- De knoppen zijn echte knoppen met een woord erop. Show details heeft `aria-expanded`. De balk is een region "Import report".
- Na Copy report, Save report… en Dismiss hoort een schermlezer een bevestiging: "The import report is copied." / "… is saved as report.txt." / "… is put away."
- Na Dismiss staat de focus in het document, niet op `body`.
- Save report… biedt .txt en .json aan. Het tekstrapport is leesbaar.
- Het onomzetbare deel staat als omlijnde markering op het vel. Het is ook een Error in de kantlijn, in Problems en in "Not right yet". Zo belandt het niet ongemerkt in een export.
- Slepen toont een duidelijke laag: "Drop the file to open it" en "A QTI item or package, also from QTI 2.1 or 2.2." (08).

## Wat een docent hindert

| # | Ernst | Wat | Waar (schermafbeelding) | Eigenaar | Status |
|---|---|---|---|---|---|
| 1 | B | **Twee rapporten die elkaar tegenspreken.** Op de Packing list van een omgezet pakket staat onder de importbalk ook het oude "Arrival report". Dat zegt: "old-21-qti3 was made for QTI 3.0.1 … Adapted (0) · Nothing had to be adapted". Het pakket was 2.1 en is wel aangepast. | 12, 22 | frontend-overig | deels op b469f4d: het Arrival report zegt nu "was converted from QTI 2.1 to QTI 3.0.1 when it was opened" en spreekt de versie niet meer tegen. Maar er staan nog twee rapporten onder elkaar, en het tweede zegt "Adapted (0) · Nothing had to be adapted" terwijl de balk "12 things were changed" zegt (12, 22) |
| 2 | B | **De meldingen zijn in QTI-taal, niet in docenttaal.** Voorbeelden: "`<rubricBlock>` had no use, which QTI 3.0 requires here; use="instructions" is written…", "now stands in a qti-content-body", "The response processing template http://www.imsglobal.org/… is https://purl.imsglobal.org/…", "`<mapEntry>` has no caseSensitive; QTI 2.1 requires it in its information model but not in its schema, so the meaning is undefined". Dat gaat in tegen woordenlijst regel 3: QTI-namen alleen met Show QTI names. Docenttaal is bijvoorbeeld: "The instructions had no reader; they are now shown to the student." / "Scored as right-or-wrong, as before." / "Answers in this question are compared without regard to capitals." De technische zin past in het opgeslagen rapport en achter "Why". | 03, 14, 16 | model-dev (`qti-import`, `ImportMessage.text`), met spec-analist voor de juiste docentzin per code | in de maak bij model-dev (docentzinnen per code). Op b469f4d nog dezelfde zinnen ("<rubricBlock> had no use…", de template-URL's, "<mapEntry> has no caseSensitive…") (03, 14, 16) |
| 3 | B | **De markering is ook QTI-taal, en de vraag is weg.** Op het vel staat "Not converted from QTI 2.x: `<choiceInteraction>` is not converted: QTI 3.0 does not allow qti-choice-interaction inside blockquote." Wat er stond (de vraag en de antwoorden) is niet te zien en niet terug te halen. Er is ook geen herstelknop zoals "Take the question out of the quote". Een docent kan dus alleen opnieuw beginnen. Word houdt in zo'n geval de inhoud en zegt wat er anders is. | 16, 17 | model-dev (inhoud in de markering bewaren), frontend-editor (Fix in de kantlijn) | in de maak bij model-dev en frontend-editor (het origineel bewaren). Op b469f4d is er al een herstelknop *Take away the marker*, maar de markering is nog QTI-taal en de vraag en antwoorden zijn weg (16) |
| 4 | H | **"Need your attention" valt niet af te werken.** De balk zegt bij Towns "25 need your attention", maar de kantlijn toont 1 warning, en die gaat over taal. Over het hele 2.1-pakket zegt de balk "44 need your attention", maar de statusbalk telt 3 errors en 6 warnings. De docent kan de 44 nergens afvinken. Ook is niet duidelijk wanneer de status draft vervalt ("until you have looked at what needs attention"). | 12, 14 | frontend-overig (importbalk), model-validatie (meldingen als kantlijnwerk) | geleverd in `model-validatie-import-count-heading-group`, nog niet op main. Op b469f4d zegt de balk nog "44 need your attention" en de statusbalk "3 errors, 6 warnings" (12) |
| 5 | H | **25 keer dezelfde zin.** Towns geeft 25 identieke regels "Check this: `<mapEntry>` has no caseSensitive …", eentje per regelnummer. Groepeer ze ("25 answers: …"), met de regels erachter. | 14 | model-dev / frontend-overig | geleverd in `model-validatie-import-count-heading-group`, nog niet op main. Op b469f4d geeft Towns nog 25 dezelfde regels (14) |
| 6 | H | **Na het openen hoort een schermlezer niets van de omzetting.** De balk is een region zonder aankondiging. Na Ctrl+O en na slepen bevat de live region alleen "1 of 1" en "Not saved yet"; de focus gaat naar het document. Een blinde docent weet dus niet dat het bestand is omgezet en dat er iets aandacht vraagt. Kondig de eerste zin van de balk aan, zoals Word dat doet. | (log `LIVE after-open-22`) | frontend-overig | dicht op main b469f4d (lead). Bij het nalopen: na het openen van één item hoort de schermlezer "Converted from QTI 2.2. …" (log `LIVE after-open-22`). Na het openen van het 2.1-pakket bevatte de live region alleen "The import report is put away." (log `LIVE after-open-21`); dat is bij de volgende run opnieuw na te gaan |
| 7 | H | **F6 slaat de balk over.** F6 gaat van het pakketpaneel naar het document, Properties, de statusbalk, het menu en de tabs, maar nooit naar de importbalk. Met Tab is de balk wel bereikbaar: hij staat tussen het pakketpaneel en "Show as". Shift+Tab vanuit het document komt er niet. In Word bereikt F6 de berichtbalk. | (log `FOCUS item22 F6`) | frontend-overig | dicht op main b469f4d: F6 komt vanuit het pakketpaneel eerst op *Show details* in de balk, en Shift+Tab vanuit het document bereikt de balk (log `FOCUS item22 F6`, `shift-tab`) |
| 8 | H | **Bestandsnamen en identifiers in plaats van titels.** De pakketbalk noemt items "choice_multiple.xml", "towns.xml" en bij CAT "items/i15211309494372699/qti.xml". De boom van het CAT-pakket toont mapnamen ("i15211305971467662") als groep boven elk item. Dat gaat in tegen woordenlijst regel 4: een document heet overal naar zijn titel. | 12, 22 | frontend-overig (importbalk), model-pakket (boom: mappen niet als groep) | titels in de CAT-boom: geleverd in `frontend-overig-cat-tree-titles-on-b469f4d-stack.patch`, nog niet op main. Op b469f4d staan nog "choice_multiple.xml" en "items/i15211309494372699/qti.xml" in de balk en mapnamen als groep in de boom (12, 22) |
| 9 | H | **De weigering van een verkeerd bestand blijft onzichtbaar.** Na het slepen van `notes.docx` verschijnt er niets op het scherm. De controller kreeg "Not a .zip or .xml file: notes.docx". Die tekst is hardcoded Engels uit `packages/platform`, niet de i18n-tekst `importReport.drop.refused`. | 10 | frontend-overig | open op b469f4d: na het slepen van `notes.docx` niets in beeld (10); de controller kreeg nog "Not a .zip or .xml file: notes.docx" |
| 10 | H | **Een importfout staat onder "Accessibility check".** Na F7 toont Problems de fout "This part could not be converted from QTI 2.x" onder de kop "Accessibility check" ("Errors: 1 · Warnings: 1"). Het is geen toegankelijkheidsprobleem. | 18 | frontend-overig (Problems-paneel) | geleverd in `model-validatie-import-count-heading-group`, nog niet op main. Op b469f4d staat de importfout nog onder "Accessibility check" (18) |
| 11 | H | **QTI-waarden in Properties en op het vel van een omgezet item.** Op het vel staat "Instructions for candidate". In Properties staat "Shown to: candidate" en "Kind of instructions: instructions". Volgens de woordenlijst is het "student" (W16), en een vrij tekstveld met de ruwe `view`-waarde hoort hier niet. Dit is waarschijnlijk niet importspecifiek, maar 2.x-materiaal toont het meteen. | 03, 05 | frontend-properties | open op b469f4d: "Instructions for candidate" op het vel, "Shown to: candidate" en "Kind of instructions: instructions" in Properties (05, 09) |
| 12 | K | **Het knoplabel per item is wisselend.** In de pakketbalk heet de knop naast een item bij het 2.1-pakket "Show on the page" en bij het CAT-pakket "Open item". Beide doen hetzelfde: het item openen. Gebruik overal "Open item"; "Show on the page" is voor één melding. | 12, 22 | frontend-overig | open op b469f4d: "Show on the page" bij het 2.1-pakket, "Open item" bij CAT (12, 22) |
| 13 | K | **Grammatica van de tellingen.** "quoted.xml: 1 changed, 1 need attention" moet "1 needs attention" zijn (meervoudsleutel). "0 need attention" kan weg. "converted, nothing had to be changed" naast "1 changed, 0 need attention" leest als twee stijlen. | 12, 22 | frontend-overig | open op b469f4d: "1 need attention", "0 need attention" en "converted, nothing had to be changed" (12, 22) |
| 14 | K | **Na Show on the page blijft de focus waar hij was.** De selectie gaat wel naar de markering (Properties toont Quote › Block), maar er is geen zichtbare markering van de selectie, en de focus en de schermlezer blijven op "Item text". | 17 | frontend-editor | open op b469f4d: Properties toont Quote › Block, maar de focus blijft op "Item text" en de selectie is niet te zien (17) |
| 15 | K | **Eén los 2.x-item opslaan geeft "Save package" met Package (.zip) gekozen.** De docent opende één .xml. Word zou bij een .doc hetzelfde soort bestand voorstellen. Hier is dat Single item (.xml) "hottext-qti3". | 05 | frontend-overig | open op b469f4d: Save package met Package (.zip) gekozen (05) |
| 16 | K | **Een nieuw, nog niet opgeslagen omgezet item heeft geen punt op de tab.** De statusbalk zegt "Not saved yet", maar de tab toont geen •. Bij nieuwe items in de toetsdoorloop staat de punt er wel. | 02, 09 | frontend-editor | open op b469f4d: de tab "Identifying Sentence Errors" heeft geen punt terwijl de statusbalk "Not saved yet" zegt (02) |
| 17 | K | **De live region houdt een oude tekst vast.** Na het slepen blijft "Drop the file to open it." in de live region staan, ook na een volgende handeling. | (log `LIVE after-open-21`) | frontend-overig | open op b469f4d: na het openen van het pakket staat "The import report is put away." nog in de live region (log `LIVE after-open-21`) |

## Schermafbeeldingen

Uitsneden als WebP; alleen wat een punt bewijst.

| Nr | Wat |
|---|---|
| 02 | 2.2-item via File › Open: berichtbalk, tab, pakketpaneel "hottext-qti3" |
| 03 | Show details: de drie meldingen |
| 05 | Ctrl+S: Save package, met Package (.zip) gekozen |
| 08 | Slepen: de laag "Drop the file to open it" |
| 09 | Gesleept 2.2-item (likert) |
| 10 | Een `.docx` gesleept: geen zichtbare melding |
| 12 | 2.1-pakket: pakketbalk met details, daaronder het Arrival report |
| 14 | Towns: 25 keer dezelfde melding |
| 16 | Het gemarkeerde item: markering op het vel, Error in de kantlijn |
| 17 | Na Show on the page |
| 18 | Na F7: Problems met de kop "Accessibility check" |
| 22 | Gesleept CAT-pakket: paden in de balk, mapnamen in de boom, Arrival report |
