# Overdracht model-validatie

## Opdracht
De validatielaag in `packages/qti-model/src/validation/`: een regel-engine die elke regel uit
`spec/rules/catalog.json` implementeert (89 regels). Niet committen; `src/cp/` en `src/rp/` zijn van
model-dev. qti-model importeert nooit `@qti3-editor/conformance` (ADR 0017).

## Klaar
- Categorie `authoring` (ADR 0022): AUTH-01 t/m AUTH-10 in `rules/authoring.ts`; elk Problem heeft `category`.
  INC-01 t/m INC-05 zijn verwijderd.
- LABEL-01 sluit `track` uit (ADR 0024).
- ADR 0025: PKG-01 meldt `referenced-file-missing`; PKG-03 meldt alleen bestanden in het pakket;
  AUTH-08 telt interacties en `qti-printed-variable` mee; STIM-01 heeft `wrong-resource-type`.
- AUTH-09 (gebied zonder label) en AUTH-10 (documentvolgorde is het antwoord; ook bij shuffle met alleen fixed keuzes).
- ADR 0030: AUTH-13 (juist punt buiten scoringsgebieden, warning; %-gebieden overgeslagen, gebruikt `rp/geometry.ts`),
  AUTH-14 (`data-qte-not-drawn`, error), AUTH-10 niet bij `data-qte-keep-order="true"`,
  COORDS-01 waarschuwt bij % in `qti-area-map-entry` (`percent-in-area-map`).
- AUTH-15 (gap zonder juist woord, warning; alleen gap match, niet met `required`, niet zonder sleutel) en
  AUTH-11 clausule (d): `required-not-in-key` voor `required` gaps en `match-min` ≥ 1 die de sleutel niet gebruikt.
- AUTH-13 controleert ook %-gebieden met de afbeeldingsafmeting (`rp/image-size.ts`); zonder afmeting overslaan.
- VOCAB-01 (warning, category spec): waarden van de vier mediaspeler-`data-qti-media-player-*`-attributen op `qti-media-interaction` (in `rules/interactions.ts`).
- AUTH-02 telt `qti-printed-variable` mee als inhoud, op elke diepte (`hasVisibleContent`).
- TEST-09 (warning, ADR 0036 §2): pre-condition/branch rule op item-ref of sectie in een simultaan, niet-nonlinear part die een uitkomst leest (`rules/tests.ts`).
- TEST-02 uitgebreid (ADR 0037 §1): `exit-section-at-top` (warning) bij EXIT_SECTION op een sectie direct in een test part.
- FB-01 `identifier-never-set` kijkt ook in `qti-multiple`/`qti-ordered`: de base-values tellen mee, de outcome zelf als operand voegt niets toe (ADR 0029 §2b); een niet-constante operand betekent: niet statisch te beoordelen, geen melding.
- AUTH-12 (note): menselijk gescoord zonder `qti-rubric-block` met view `scorer`; één melding per item.
- AUTH-11 (sleutel buiten de grenzen, error; ADR 0026): min/max-choices, min/max-associations, match-max, gap dubbel gebruikt (alleen gap match; bij graphic gap match begrenst alleen match-max, info §5.60). Clausule (c): `unknown-or-reversed` voor onbekende of omgekeerde identifiers in sleutelwaarden.
- Eén oorzaak, één melding (ontwerper-c stap 9): STIM-01 meldt per stimulus-ref precies één variant (file-missing | wrong-root | not-a-resource | wrong-resource-type); PKG-03 slaat stimulus-refs over die STIM-01 al meldt; PKG-01 `file-not-in-resource` slaat bestanden over waar een stimulus-ref naar wijst. TEST-07 doet geen stimulus-refs. Test: `test/validation/single-cause.test.ts`; catalogustekst van STIM-01/PKG-01/PKG-03 aangepast. Conformance volledige run groen (2793 tests) voor AUTH-16.
- AUTH-16 (ADR 0038, warning, authoring): `no-language` (item/stimulus zonder xml:lang; "" mag) en `translation-without-language` (qti-card-entry zonder xml:lang in keyword-translation-kaart, parameter catalog-id) in `rules/authoring.ts`. Corpusbaseline: AUTH-16 `authoring-expected` toegevoegd (via UPDATE_VALIDATION_BASELINE=1).
- Stand: tsc, eslint en de volledige qti-model-suite groen (1226 tests).

## Werkwijze
- Catalogus wijzigt: `pnpm generate:rules`, dan `pnpm generate:rule-tests` (vanuit `packages/qti-model`).
- Gevallen staan in `test/validation/cases/<groep>.ts`, per regel minstens een positief en een negatief geval.
- Tests koppelen via de testnaam `[specRef] naam`; `catalog.test.ts` eist dat elke catalogusregel bestaat.
- `pnpm generate:rule-tests` herschrijft `rules.generated.test.ts`; draai daarna prettier.
- Na elke regelwijziging, zonder te vragen: dit bestand bijwerken en `conformance-tester` inlichten. Ook een minder
  strenge regel kan baseline-entries laten verdwijnen, en dan faalt de corpustest.
- Teksten in `messages.en.ts`, sleutel `validation.<REGEL>.<variant>`.

## Aandachtspunten
- Standaard-RP-templates lezen we niet uit; AUTH-06 gaat uit van de bekende uitgangen (SCORE, MAXSCORE, FEEDBACK, FEEDBACKBASIC).
- `numAttr` past de XSD-default toe; gebruik `attr(...)` om te weten of een attribuut er staat (AUTH-11 hangt daarvan af).
- Vitest gaf eenmalig een SIGSEGV in `test/xsd.test.ts`; herhalen was groen. Waarschijnlijk een flaky worker.
- `test/helpers/validate.ts` voldoet niet aan prettier (niet van ons).

## Open
- De corpusbaseline in `packages/conformance` moet ververst (conformance-tester): AUTH-09 geeft ongeveer 21 meldingen
  op het corpus (status authoring-expected). AUTH-11 hoort op het corpus 0 treffers te geven; conformance-tester bevestigt dat.
