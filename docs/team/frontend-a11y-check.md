# frontend-a11y-check

**Opdracht**: Accessibility check, alt-teksten/afbeeldingen en ARIA van ADR 0043 (variant B + overname uit C); brief van de lead + `docs/ontwerpen/07-toegankelijkheid/variant-b/kaart.md`.

**Klaar** (getest):
- `packages/editor/src/a11y/`: `imageAlt.ts`, `aria.ts` (46 attributen uit de XSD, 42 in de algemene lijst, `data-qti-aria-*`, rollen per element), `check.ts` (findings + acties + `exportBlockers`), `checkFix.ts`, `longDescription.ts` (dunne adapter op `catalog.ts`), `imageMenu.ts` (Shift+F10 op plaatje), `texts-check.ts`, `checkApi.ts` (export via index). Test: `packages/editor/test/a11y/check.test.ts` (19, incl. CAT-03/04).
- `apps/web/src/shell/a11y/`: `AccessibilityCheck.tsx` (dock in de problemenlijst, fixknoppen met objectnaam, focus na fix), `AltTextPanel.tsx`, `AriaRows.tsx`, `LongDescriptionDialog.tsx`, `ExportBlockedDialog.tsx`, `controls.ts`, `texts.ts`, `check.css`. Test: `check.test.tsx` (18). E2E: `apps/web/e2e/a11y-check.spec.ts` (5 tests, Chromium + WebKit groen, incl. axe licht/donker/forced colors).
- Item zonder taal blijft zonder taal (`itemModel.attrsFromItem` geeft `''`; Item-tab toont "Not set"), zodat AUTH-16 zichtbaar is; fix = keuze, nooit raden.
- `controller.guardExport()` + dialoog `exportBlocked`.

- Eén `<ul class="qe-problems">` in de dock (findings + overige problemen); `objectAt`/shell begrenzen `pos` op `doc.content.size` (RangeError-fix).
- CAT-03/CAT-04: object `alternative`, actie `editAlternative` ("Edit the alternative") opent de catalogusdialoog (`mode: 'alternative'`) bij het blok dat naar de catalogus wijst (`catalogHostPos`). Geen laagfix beschikbaar, dus geen automatische reparatie; zonder verwijzend blok geen actie.
- `runCommand` in `e2e/helpers.ts` niet meer aanpassen (frontend-overig beheert het).

**Bezig**: niets onaf. Volledige e2e op poort 4875 (`E2E_OUT=dist-e2e-a11y-check3`) was gestart; uitslag in het rapport.

**Volgende stap**:
- Export-commando's (`file.exportDelivery`, `file.export.*`, `file.checkPackage`) zijn nog niet gebonden: roep `controller.guardExport()` aan vóór het schrijven. Opslaan blijft toegestaan (ADR 0013/0030).
- "Say how it sounds" gaat naar `FORMULA_VOICE_CONTROL` (AccessibilityCheck.tsx); vervang door de spoken-tekstcontrol van de speech-agent.
- `LongDescriptionDialog` is de enige plek om te vervangen als de catalog-dialoog plaatjes leert.
- Als de laag een fix voor CAT-03/04 krijgt (`fixesFor`), de knop daaraan koppelen.
- `check.test.tsx` faalt nu volledig door andermans bindingtabel (`view.readAloud` Ctrl+Shift+Space staat op de verboden lijst); niet mijn bestand, melden/herstellen door de speech-agent.
- `PageProperties.test.tsx` stub-controller mist `page.currentItem`/`editItem`: 3 tests falen, catalog-agent.
