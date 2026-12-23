# Doorloop: een toets samenstellen uit bestaande vragen (23 dec 2026, ontwerper-c)

Gespeeld als docent met Playwright (`apps/web/e2e/walkthrough-test-compose.spec.ts`, schermafbeeldingen met
`WALK_SHOTS=<map>` in `walkthrough-toets-samenstellen-2026-12-23/`). Weg: pakket Biology openen, nieuwe toets, twee
secties benoemen, vragen toevoegen uit het pakket (Add items…), een vraag uit pakket Chemistry kopiëren (boommenu)
en plakken in een sectie, volgorde (Alt+Shift+Pijl), gewicht (Test score), Check, Try the test, Export for delivery.
De doorloop is nu een e2e-test (Chromium en WebKit) en bewaakt de opgeloste punten.

## Gevonden en hersteld (eigen gebied, met test)

- **H1** Een tweede pakket openen laat de pakketkolom dat pakket tonen, terwijl het tabblad van de toets vooraan
  blijft; een klik op dat tabblad deed niets. Plakken in de toets schreef de vraag dan in het verkeerde pakket
  (Chemistry) en de toets verwees naar `items/c1.xml`, dat er in Biology niet is. Pas Export hield het tegen
  ("The file items/c1.xml is not in the package"), de titels in de overzichtsrij werden "Question 1…4".
  Hersteld: een klik op het tabblad haalt ook zijn pakket terug (`controller.activate`), en Paste in een toets
  weigert met een zin als de toets niet in het pakket vooraan staat. Test: de doorloop (kolomkop "Biology" na de klik).
- **H2** De kaart in de kantlijn zei "To do · Add a question to this section · in section" voor beide lege
  secties, zonder te zeggen welke. Nu "in section “Cells”". Test: `test/liveProblems.test.ts`.
- **H3** Het Problems-paneel en de statusbalk van een toets lazen het laatst geschreven bestand, niet het
  tabblad: terwijl alle secties vragen hadden bleef "1 to do · section-1" staan. Ze lezen nu de toets zoals het
  tabblad hem heeft (`useLivePackage`, `package/liveTests.ts`), met het manifest zoals een save het maakt
  (zonder dat gaf elke gebruikte vraag een PKG-03-waarschuwing). Tests: `liveProblems.test.ts` (zonder
  `finalizePackage` faalt hij), de doorloop (status "No problems", paneel zonder meldingen).
- **K1** Kolom Points van de omtrek brak "unknown" af tot "unkno / wn"; breder gemaakt (`test.css`).
- **K2** Het Problems-paneel van een toets zei "No problems in this item."; nu "…in this test.".

## Daarna ook hersteld (eigen gebied, met tests)

- **H4** De paklijst leest nu de toets zoals het tabblad hem heeft (`useLivePackage`): geen "Add a question to this
  section" meer terwijl de sectie vragen heeft. Test: de doorloop.
- **H5** Een pakket dat je opent terwijl er al tabbladen open staan, krijgt zijn paklijst als tabblad, zodat je terug
  kunt naar zijn boom. Test: de doorloop (precies één tabblad "Packing list" na het openen van Chemistry).
- **K3** Een nieuwe toets in een pakket heet naar zijn titel (`new-test.xml`, daarna `new-test-2.xml`), zoals een nieuwe
  vraag; een losse toets blijft `qe-test.xml` en vraagt bij de eerste save zijn naam. Test: `test-outline.spec.ts`.
- **K4** Add items… sorteert op titel zoals de boom en toont de bestandsnaam alleen als twee vragen dezelfde titel
  hebben (anders in de tooltip).
- **H7** (uit de importdoorloop van ontwerper-d) De boom vouwt een map met één vraag en een technische id
  ("i15211315856879705") in de vraag, die op titel staat. Test: `package/treeFolders.test.ts`.

## Open, voor de lead

- **K5** (model-dev) Een keuzevraag met `match_correct` zonder `normal-maximum` toont "unknown" punten, terwijl het
  maximum 1 is. Vragen uit de editor hebben `normal-maximum`; geïmporteerde vaak niet.
- **K6** (eigenaar Properties) In WebKit zijn de keuzelijsten onder "Attempts and review" afgeknot ("Sam ▾",
  `09-outline-after-weight.png`, rechts).
- **K7** (toetsweergave) Test score: een leeg Weight-veld zegt niet dat het 1 telt; zet "1" als plaatshouder.
- **K8** (lead) Na Export for delivery verscheen geen zichtbare bevestiging (statusbalk blijft
  "Unsaved changes"); het bestand is er wel en XSD-geldig (`14-exported.png`).

## Goed gegaan

Volgorde en gewicht werken: het gewicht 2 telt door tot sectie (4), toets (5) en "Maximum"; Try the test toont
sectietitel en "Photosynthesis: 1 point"; de export bevat de vraag uit het andere pakket met zijn bestanden, de
toets en het manifest zijn XSD-geldig (beide validators).
