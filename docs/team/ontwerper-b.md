# Overdracht ontwerper B

## Opdracht
Nu: **toets-samensteller plak 3** (ADR 0046 met aanvulling 2026-12-05): *Edit rules myself…*, tekst
van test feedback en rubric in een documenttab, feedback *during* en op een part (TEST-09), *Insert
section from file…* en *Copy into this test*, adaptive selection, stylesheets en eigen declaraties op
Rules › Variables. Daarna ADR 0050 (gedeelde tekst als koptekst plus pakketblad; modelsteun 6077f4d).
Per plak een patch met alleen eigen hunks op HEAD: `<scratchpad>/patches/ontwerper-b-0046-3a.patch`
enz., getest in een eigen worktree. Niet committen.

## Klaar
- Plak 1 en 2 van ADR 0046 staan op main (625659a, 6d68fdd, b193c0c).
- **Plak 3a** (2026-12-05), groen in de werkmap:
  - model `packages/editor/src/test-outline/`: `ownRules.ts` (outcome processing als regels van de
    scoring-editor via hernoemen; invoegen, wijzigen, verplaatsen, verwijderen, Otherwise (if);
    sectiescores van sprongen vergrendeld), `variables.ts` (declaraties van de toets op
    `readDeclarations`/`writeDeclaration`, "written by the editor", in gebruik via `rp.outcomeUsers`;
    stylesheets). `edit.ts`: `insertOrdered` gebruikt nu `insertInOrder` van het model (XSD-volgorde,
    één bron). Test: `test/test-outline/ownRules.test.ts` (10, XSD libxml2).
  - app `apps/web/src/shell/test/`: RulesSheet (standaard alleen-lezen + *Edit rules myself…* met
    bevestiging; eigen regels als grid met werkbalk en toetsen), OwnRuleDialog, VariablesPanel (alle
    attributen, opzoektabel), StylesheetsDialog (werkbalk *Style sheets…*), ScoreSheet (na eigen
    regels alleen gewichten), TestProperties (toetsrij: "Style sheets: n", "Variables: n").
  - e2e `apps/web/e2e/test-outline.spec.ts`: 14/14 in Chromium en WebKit; axe licht/donker/forced;
    opgeslagen toets geldig in libxml2 en Xerces.
- Ontwerpstappen 3b t/m 11 variant B: opgeleverd (zie `docs/ontwerpen/<stap>/variant-b/`).

## Bezig
- Patch 3a bouwen en in worktree `<scratchpad>/wt-b3` controleren; dan melden aan de lead.

## Volgende stap
- 3b: *Insert section from file…* / *Copy into this test* (`rp.copyIntoTest`), adaptive selection in
  Properties van een sectie (`rp.readAdaptiveSelection`/`setAdaptiveSelection`).
- 3c: Instructions (rubric, `rp.addRubricBlock` e.a.) en test feedback during/part
  (`rp.readTestFeedback`/`setTestFeedback`, TEST-09 during-feedback) met de tekst in een documenttab
  (afstemmen met frontend-editor over het documentvlak).
- e2e: vanuit `apps/web`: `E2E_PORT=4397 E2E_OUT=<scratchpad>/dist-b npx playwright test
  e2e/test-outline.spec.ts --output=<scratchpad>/pw-out`.
