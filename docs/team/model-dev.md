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

- Item-sessie over meerdere pogingen (`src/rp/item-session.ts`, `createItemSession(item, options)`
  met `submit(responses, { duration })`): info§2.2.1, §2.2.2.3, §2.5. Non-adaptief: outcomes terug
  naar default per poging, eerste set gerapporteerd; adaptief: outcomes mee, laatste set,
  `completionStatus` completed sluit. `numAttempts` 0 -> +1 per poging, `duration` loopt op,
  `completionStatus` not_attempted -> unknown. `count-attempt="false"` (info§5.45.3): een poging
  waarin alleen zulke end-attempt-knoppen zijn ingedrukt telt niet. Templatewaarden eenmalig.
  Responses blijven staan, de indruk van een end-attempt-knop niet. `maxAttempts` optie.
  `ProcessingOptions.outcomes` zet beginwaarden voor outcomes. Adapter `rp.sessionEngine`
  (`runItemSession({ itemXml, attempts: [{ responses, duration? }], seed?, maxAttempts? })`) in
  `engine-adapter.ts`. Tests: `test/item-session.test.ts` (voorbeeld ADR 0029).

## Open
- Interpretaties ter bevestiging door spec-analist: count-attempt (spec formuleert het los), responses
  blijven staan tussen pogingen, end-attempt-respons niet, gerapporteerde set bij non-adaptief.
- Voorbeeld 0029: `FEEDBACK` is `multiple`, dus twee hint-pogingen geven `HINT_HINT_1` twee keer
  in de container (adaptief neemt outcomes mee). Een speler toont dat eenmalig; de RP-regel kan
  dit voorkomen met `qti-contains`. Niet in het voorbeeld aangepast.
- Conformance-gevallen met `%` in `packages/conformance/rp-cases` zijn niet toegevoegd (niet mijn pakket).
- Cirkelstraal in procenten (% van de kleinste zijde) is bevestigd: info §7.9 (Coords).
