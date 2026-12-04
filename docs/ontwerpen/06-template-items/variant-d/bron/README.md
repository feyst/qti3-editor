# bron — stap 6 template-items, variant D "Draws"

`../index.html` wordt gebouwd met `node build.mjs`; `node build.mjs --check` faalt als hij afwijkt van de
bronnen. Alles werkt met relatieve paden vanuit de repo; eerst `pnpm install` (Playwright, axe en rolldown komen
uit `apps/web`) en `spec/fetch.sh` (XSD's voor de validators).

| Bestand | Wat |
|---|---|
| `shell.html` | schil, stijl en het statische deel van de pagina (basis uit stap 5 variant D, tokens ADR 0031) |
| `fn.js` | ongewijzigde kopie van de formuletaal van stap 4 (`04-scoring/variant-a/bron/fn.js`): parser, printer, typecontrole, zinnen |
| `model.js` | item lezen en schrijven; variabelen, voorwaarden, "shown only when" (lijstvariabele `SHOWN`), antwoordformules → één vaste vorm van `qti-template-processing`; herkenning (standaardvorm opnieuw schrijven en letterlijk vergelijken); eigen regels; trekkingen via de engine met een seed |
| `app.js` | schil, vel met samenvoegvelden, dialogen (Insert value, Condition, Add a rule), tabel Draws, Show, Properties, werkmap (Points · Variables · Rules), Try it, probleemlijst |
| `engine-entry.ts` | ingang voor de bundel uit `packages/qti-model`: `runTemplateProcessing`, `seededRandom`, `createItemSession`, `runResponseProcessing`, `renderPrintedVariable` (ADR 0035), `parseXml`, regelcatalogus (`validate`, `formatMessage`) |
| `samples/` | de vier tabbladen: `1-multiply` (pad 1, 2, 5, 6), `2-price` (pad 3), `3-even` (pad 4), `4-larger` (item met eigen regels: if/else, default, exit) |
| `scripts/build-tokens.mjs`, `src/tokens/` | kopie van `packages/ui/scripts/build-tokens.mjs`; `build.mjs` kopieert de tokens van ADR 0031 |
| `lib.mjs` | statische server, Playwright/axe, beide XSD-validators, `open()` met de vaste controles |
| `run6a.mjs` | paden 1, 2, 5 en 6: twee variabelen en het antwoord als formule; voorwaarde a ≠ b en een onmogelijke voorwaarde (100 pogingen); vijf trekkingen, Lock, Draw again, Show; Try it met score |
| `run6b.mjs` | paden 3 en 4: prijs met 2 decimalen, alle printed-variable-attributen, float-sleutel afgerond (ADR 0029 §2d: `qti-equal-rounded`, `qti-round-to`, *Decimals in the answer*, oud bestand blijft tot de sleutel wijzigt); antwoord en tekst "only when a is even/odd", show-hide; Rules en Variables (formulebalk, Add a rule, Delete, eigen regels, default, math-/param-variable); `larger.xml` ongewijzigd terugschrijven |
| `run6c.mjs` | donker thema en forced colors: axe op negen staten |
| `test.mjs` | draait elke `run*.mjs` in Chromium en WebKit en valideert alle geschreven XML |

```sh
node docs/ontwerpen/06-template-items/variant-d/bron/build.mjs --check
node docs/ontwerpen/06-template-items/variant-d/bron/test.mjs           # ± 5 minuten
node docs/ontwerpen/06-template-items/variant-d/bron/run6b.mjs webkit   # één script, met log
```

Een run is groen als elk script `BODY 0` meldt, geen `○` heeft, elke axe-staat `clean` is, er geen
paginafouten zijn, en beide validators "0 invalid" zeggen.

Stand 2026-12-04: per engine 127 controles en 36 axe-staten (57 + 70 controles; 7 + 11 + 18 axe), 16 XML-bestanden
geldig in libxml2 en Xerces.
