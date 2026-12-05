# Overdracht ontwerper B

## Opdracht
Nu: **toets-samensteller plak 3** (ADR 0046 met aanvulling 2026-12-05): *Edit rules myself…*, tekst
van test feedback en rubric in een documenttab, feedback *during* en op een part (TEST-09), *Insert
section from file…* en *Copy into this test*, adaptive selection, stylesheets en eigen declaraties op
Rules › Variables. Daarna ADR 0050 (gedeelde tekst als koptekst plus pakketblad; modelsteun 6077f4d).
Per plak een patch met alleen eigen hunks op HEAD: `<scratchpad>/patches/ontwerper-b-0046-3a.patch`
enz., getest in een eigen worktree. Niet committen.

## Klaar
- Plak 1, 2 en 3a van ADR 0046 staan op main (625659a, 6d68fdd, b193c0c, d5177b0).
- **Plak 3b** (2026-12-05), groen in de werkmap:
  - model `packages/editor/src/test-outline/sections.ts`: `readSectionFile`, `rebaseSection` (hrefs
    van het sectiebestand naar de toets), `addSectionRef` (plaats als *Add section*, via nieuwe
    `placeSection` in `edit.ts`), `copySectionIntoTest` (`rp.copyIntoTest`), `selectionMode`,
    `adaptiveOf`/`setAdaptiveRef` (`rp.setAdaptiveSelection`), `adaptiveRefIdentifier`.
    `outline.ts`: optie `sectionFile`, rijen uit het bestand met `inFile` en sleutel `<ref>:<pad>`,
    instellingen uit het bestand of van boven de ref; punten van de ref uit het bestand.
    Test: `test/test-outline/sections.test.ts` (8, XSD libxml2).
  - app: `SectionFileDialog.tsx` (werkbalk *Insert section from file…*), `useTest.sectionFile`,
    TestView (alleen-lezen rijen, melding bij bewerken), TestProperties (section-ref: titel uit
    bestand, File-keuze, *Copy into this test*; rij in bestand: `InFileProperties`; sectie: keuze
    All / Choose / Adaptive met vier refs), TryPanel (titels van vragen uit een sectiebestand),
    format (kolom "adaptive engine", punten "— chosen during the test").
  - e2e 16/16 in Chromium en WebKit, axe licht/donker/forced, beide validators.
- Ontwerpstappen 3b t/m 11 variant B: opgeleverd (zie `docs/ontwerpen/<stap>/variant-b/`).

## Bezig
- Patch 3b (`<scratchpad>/patches/ontwerper-b-0046-3b.patch`) in worktree controleren en melden.

## Volgende stap
- 3c: Instructions (rubric, `rp.addRubricBlock`/`setRubricBlock`/`readRubricBlocks`) en test
  feedback during/part (`rp.readTestFeedback`/`setTestFeedback`, TEST-09 during-feedback) met de
  tekst in een documenttab (afstemmen met frontend-editor over het documentvlak).
- Niet gedaan in 3b: *importeren* van een sectiebestand of engine-bestand van schijf (vraagt een
  haak in de gedeelde controller om een bestand aan het pakket toe te voegen).
- e2e: vanuit `apps/web`: `E2E_PORT=4397 E2E_OUT=<scratchpad>/dist-b npx playwright test
  e2e/test-outline.spec.ts --output=<scratchpad>/pw-out`.
