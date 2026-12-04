# frontend-a11y-check

**Opdracht**: Accessibility check, alt-teksten/afbeeldingen en ARIA van ADR 0043 (variant B + overname uit C); brief van de lead + `docs/ontwerpen/07-toegankelijkheid/variant-b/kaart.md`.

**Klaar** (getest):
- `packages/editor/src/a11y/`: `imageAlt.ts`, `aria.ts` (46 attributen uit de XSD, 42 in de algemene lijst, `data-qti-aria-*`, rollen per element), `check.ts` (findings + acties + `exportBlockers`), `checkFix.ts`, `longDescription.ts` (dunne adapter op `catalog.ts`), `imageMenu.ts` (Shift+F10 op plaatje), `texts-check.ts`, `checkApi.ts` (export via index). Test: `packages/editor/test/a11y/check.test.ts` (17).
- `apps/web/src/shell/a11y/`: `AccessibilityCheck.tsx` (dock in de problemenlijst, fixknoppen met objectnaam, focus na fix), `AltTextPanel.tsx`, `AriaRows.tsx`, `LongDescriptionDialog.tsx`, `ExportBlockedDialog.tsx`, `controls.ts`, `texts.ts`, `check.css`. Test: `check.test.tsx` (17). E2E: `apps/web/e2e/a11y-check.spec.ts` (4 tests, Chromium + WebKit groen, incl. axe licht/donker/forced colors).
- Item zonder taal blijft zonder taal (`itemModel.attrsFromItem` geeft `''`; Item-tab toont "Not set"), zodat AUTH-16 zichtbaar is; fix = keuze, nooit raden.
- `controller.guardExport()` + dialoog `exportBlocked`.

**Bezig**: niets onaf. Laatste handeling: lint/typecheck na kleine opruiming van `check.test.tsx` en `a11y-check.spec.ts` (ongebruikte import `sheet`).

**Volgende stap**:
- Export-commando's (`file.exportDelivery`, `file.export.*`, `file.checkPackage`) zijn nog niet gebonden: roep `controller.guardExport()` aan vóór het schrijven. Opslaan blijft toegestaan (ADR 0013/0030).
- "Say how it sounds" gaat naar `FORMULA_VOICE_CONTROL` (AccessibilityCheck.tsx); vervang door de spoken-tekstcontrol van de speech-agent. Tip "formule zonder voorleestekst" gebruikt `spoken`-attr, `alttext`, `aria-label`, span met suppress/catalog; eventueel afstemmen op `readAs` (qti-model).
- `LongDescriptionDialog` is de enige plek om te vervangen als de catalog-dialoog plaatjes leert.
- Ontbrekende laagregels: geen regel voor "catalog zonder kaart" of "bestandskaart zonder bestand".
- `PageProperties.test.tsx` stub-controller mist `page.currentItem`/`editItem` (door CatalogSection): 3 tests falen, catalog-agent.
