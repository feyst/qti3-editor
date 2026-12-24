# Walkthrough: ouder materiaal binnenhalen (ontwerper-d, 2026-12-23)

Basis: 4617e6f (met mijn first-use-2-patch). Chromium 1440×900 via Playwright (e2e-build, geheugenplatform).
De docent opent ouder materiaal uit `spec/examples-qti2` en `spec/examples-qti21`:
`choice_multiple_chocolade.xml` en `choice.xml` (QTI 2.2, los), `graphic_order.xml` (QTI 2.1, los), een
2.2-item met een blockquote om een keuzevraag (te zien als "niet te converteren") en
`CAT_Test01_Adaptive_EchoAdapt.zip` (een volledig 2.2-pakket met een toets). De scripts staan buiten de repo.
Ernst: **H** hinderlijk, **K** klein. De eigenaar is een voorstel; de lead verdeelt.

## Wat de docent ziet

1. **Los 2.2-item openen** (10): het item opent in een nieuw tabblad met een balk bovenaan: "Converted from
   QTI 2.2. 2 warnings need your attention. It is saved as QTI 3.0 in a new file: the QTI 2.x original stays as
   it is." met Show details, Copy report, Save report…, Dismiss. De vraag staat op de pagina; rechts de margin
   met de waarschuwingen. Het pakketpaneel heet "choc-qti3" en zegt "Not saved yet".
2. **2.1-item** (12/13): "Converted from QTI 2.1. 1 thing was changed, 5 warnings need your attention." Details:
   "Changed: The standard scoring is now named the way QTI 3.0 names it. Nothing changes for the student."
3. **Item met een deel dat niet kan** (20): het deel staat op de pagina in een gestippeld kader met de melding
   en de originele XML; in de margin "Error This part could not be converted…", met **Show the original** en
   **Take away the marker**. Show the original (22) opent een dialoog "What stood here in QTI 2.x" met de
   tekst en Copy/Close. De statusbalk zegt "1 error · 2 warnings"; Export for delivery noemt het deel.
4. **Pakket** (40, 41): "Converted from QTI 2.2. 10 things were changed, 1 error and 16 warnings need your
   attention." Details per item ("CAT02: 1 changed, 1 needs attention · Open item"), daarna "The packing
   list". Het pakket opent op de pagina "Packing list" met "Not right yet (17)".
5. **Opslaan als 3.0** (31, 32): Ctrl+S biedt de naam "choice-qti3" (het origineel blijft ongemoeid); na het
   opslaan staat het pad in het pakketpaneel en "Saved 14:00" onderin.
6. **Exporteren** (33): "Fix these before exporting … This refers to the file "images/sign.png", which is
   not in the package."

## Wat goed werkt

- De balk zegt in gewone woorden wat er gebeurd is en dat het origineel blijft zoals het is; de tellingen
  van de balk en de statusbalk komen overeen.
- Een deel dat niet over kan, is zichtbaar op de pagina, in de margin, in Problems en bij Export, en het
  origineel is te lezen en te kopiëren.
- De naam bij opslaan is nooit de naam van het 2.x-bestand: het origineel wordt niet overschreven.
- Show details noemt per item wat veranderd is en heeft een link naar het item.

## Wat de docent hindert

| # | Ernst | Wat | Waar | Eigenaar | Status |
|---|---|---|---|---|---|
| 1 | H | **"Show details" zegt "Nothing to report" terwijl de balk "2 warnings need your attention" zegt.** De waarschuwingen komen van de controle (margin en Problems), niet van de conversie; de docent denkt dat details ze moet tonen. | 10, 11 | ontwerper-d | **opgelost** (tekst: "Nothing was changed or left out. Warnings about the content are in the margin and in Problems.") |
| 2 | H | **In een pakket staat twaalf keer "Open item"**; een schermlezer kan de links niet uit elkaar houden, ook niet bij het toetsrij (het is de toets, geen item). | 41 | ontwerper-d | **opgelost** voor de items (aria-label "Open item CAT02"); de rij van de toets zegt nog "Open item" |
| 3 | H | **De originele XML van een deel dat niet over kan loopt buiten de pagina** (afgesneden regel, pagina breder dan zijn kolom; de margin schuift daardoor onder de pagina). | 20 | ontwerper-d | **opgelost** (`import.css`: omslaan binnen de pagina) |
|  4 | H | **Een ontbrekend plaatje is onzichtbaar op de pagina en pas bij Export een fout** ("This refers to the file images/sign.png, which is not in the package"). Op de pagina is het een lege plek; Check en margin melden niets. De docent ziet dus niet waar het plaatje hoort. Voorstel: een melding in de margin ("The picture sign.png is missing") met "Choose a picture…". | 30, 32, 33 | frontend-pakket / model-validatie | **opgelost** door ontwerper-b-testen-fixes-on-first-use.patch (controle: placeholder 'Picture not found: images/sign.png' en een fout in de margin) |
|  5 | H | **De taal instellen vraagt om een code in een leeg tekstvak** ("Language of the item" – "Set the language") in de margin, terwijl Problems een lijst talen biedt ("Choose a language": English, Nederlands…). Twee verschillende bediening voor dezelfde fout, en een docent kent "nl-NL" niet. Ook staat er "of the item" in de ene en "of the question" in de andere. | 10, 23 | frontend-overig (margin) | **opgelost** (margin toont dezelfde lijst talen als Problems; één label 'Language of the question') |
|  6 | H | **Een pakket opent op "Packing list" met 17 meldingen over identifiers** ("The identifier "i15211315856879705" differs from the identifier "i15211305971467662" of the item it points to (item-ref …)"), zonder knop die het herstelt. De docent weet niet wat een item-ref is. Voorstel: één knop "Make them match" en de melding in docenttaal. | 41 | model-pakket / frontend-pakket | open, naar model-validatie |
|  7 | H | **In de boom van het pakket staan identifiers als mapnamen** ("i15211315856879705" met één item "CAT02" eronder), terwijl Show QTI names uit staat. | 41 | frontend-pakket | open, naar ontwerper-c |
|  8 | K | **De balk blijft na het opslaan staan** met "It is saved as QTI 3.0 in a new file", terwijl het opgeslagen is. Voorstel: na opslaan "Saved as choice-qti3.zip." | 32 | ontwerper-d | **opgelost** ('It is now saved as QTI 3.0. The QTI 2.x original stays as it is.') |
|  9 | K | **Na "Take away the marker" blijft de melding "Not converted … Show on the page" in de details staan**; de knop wijst naar iets dat weg is ("That marker is no longer on the page"). | 24 | ontwerper-d | **opgelost** (de foutmelding verdwijnt uit de details als het teken weg is) |
|  10 | K | **"Its status in the packing list is Draft. It stays Draft until you change Status in its label."**: packing list en label zijn vaktaal. Voorstel: "It is marked Draft. It stays Draft until you set its status in Item › Label." | 20 | ontwerper-d (woordenlijst) | **opgelost** ('It is marked as a draft. It stays a draft until you change its Status in the label of the question.') |
|  11 | K | **De test in het pakket heet "Open item"** in de details ("CAT Test01 Adaptive EchoAdapt: 8 need attention · Open item"). | 41 | ontwerper-d | **opgelost** ('Open test' voor de toets) |
| 12 | K | **Export zet de itemnaam achter de foutmelding** ("… not in the package. Unattended Luggage") zonder scheiding. | 33 | frontend-pakket (export) | open |

## Opgelost in deze ronde

- Tegel Item op Start: tweede regel "A blank page for one or more questions" (`start.tiles.itemHint`,
  besluit spec-analist W1). Test: `first-use-start-save.spec.ts`.
- 1, 2 (items), 3: `apps/web/e2e/import-first-use.spec.ts`, plus `import-qti2.spec.ts` (labels van de
  Save-dialoog zijn sinds de vorige patch "One file (.zip)").

- Ronde 2 (`ontwerper-d-import-fixes-on-04dd3b2.patch`): H5, K8, K9, K10, K11; tests in `import-first-use.spec.ts`.

## Schermafbeeldingen

Map `walkthrough-import-2026-12-23/`: 10 (los 2.2-item), 20 (deel niet geconverteerd), 32 (na opslaan, het
plaatje ontbreekt), 41 (pakket met details).
