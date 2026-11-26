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

## Open
- De cirkelstraal in procenten (% van de kleinste zijde) wacht op bevestiging van de spec-analist;
  staat zo in ADR 0030 §2. Wijzigt het, dan alleen `axisOf` in `src/rp/geometry.ts` aanpassen.
- Conformance-gevallen met `%` in `packages/conformance/rp-cases` zijn niet toegevoegd (niet mijn pakket).
