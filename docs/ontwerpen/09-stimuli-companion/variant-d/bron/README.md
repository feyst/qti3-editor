# bron — stap 9 stimuli en companion materials, variant D "The sharing sheet"

`../index.html` wordt gebouwd met `node build.mjs`; `node build.mjs --check` faalt als hij afwijkt van de
bronnen. Alles werkt met relatieve paden vanuit de repo; eerst `pnpm install` (Playwright, axe en rolldown komen
uit `apps/web`) en `spec/fetch.sh` (XSD's voor de validators).

| Bestand | Wat |
|---|---|
| `shell.html` | schil, stijl en het statische deel van de pagina (basis uit stap 6 variant D, tokens ADR 0031), pakketpaneel, de zes paden |
| `model.js` | pakket lezen en schrijven: item (refs met plaats player / here / left / right en breedte, ADR 0015 en 0040; companion materials in de vaste volgorde), stimulus, manifest (resource + dependency); `link`, `unlink`, `setPlace`, `shareBlocks`, `copyFor`, `usedBy`; `packageProblems` = `validatePackage` van de engine |
| `app.js` | schil, vel met gekoppelde objecten, de stimulus als document met de vraag bij de eerste toets, het deelblad (raster, selectie, Ctrl+D, "differs"), dialogen (Share text, Calculator, Ruler, Protractor, Other material, Repair the link, Use an existing shared text), Properties, Problems met oplossingen, pakketpaneel |
| `engine-entry.ts` | ingang voor de bundel uit `packages/qti-model`: `parseXml`, `parseManifest`, `validate`, `validatePackage`, `formatMessage` |
| `samples/` | het pakket: `items/wadden-1..4` (leestekst nog in item 1), `items/tides-5` (gebruikt `stimuli/tide-table.xml`, dependency ontbreekt: PKG-03), `items/seals-6` (koppeling naar een bestand dat er niet is: STIM-01; basic calculator), `imsmanifest.xml` |
| `scripts/build-tokens.mjs`, `src/tokens/` | kopie van `packages/ui/scripts/build-tokens.mjs`; `build.mjs` kopieert de tokens van ADR 0031 |
| `lib.mjs` | statische server, Playwright/axe, beide XSD-validators, `open()` met de vaste controles |
| `run9a.mjs` | paden 1 tot 4: gedeelde tekst maken uit drie alinea's en aan drie items hangen in het deelblad; links van de vraag met breedte (ADR 0040) en round-trip; tekst wijzigen met de vraag "used by 4 items"; tweede gedeelde tekst (tabel) |
| `run9b.mjs` | paden 5 en 6: dezelfde rekenmachine voor vijf items, de afwijkende gelijk trekken; liniaal, gradenboog, ander materiaal; kapotte koppeling en ontbrekende dependency repareren vanuit Problems; kopie voor één item; stylesheet; filters; manifest als QTI |
| `run9c.mjs` | donker thema en forced colors: axe op negen staten elk |
| `test.mjs` | draait elke `run*.mjs` in Chromium en WebKit en valideert alle geschreven XML |

```sh
node docs/ontwerpen/09-stimuli-companion/variant-d/bron/build.mjs --check
node docs/ontwerpen/09-stimuli-companion/variant-d/bron/test.mjs           # ± 5 minuten
node docs/ontwerpen/09-stimuli-companion/variant-d/bron/run9b.mjs webkit   # één script, met log
```

Een run is groen als elk script `BODY 0` meldt, geen `○` heeft, elke axe-staat `clean` is, er geen
paginafouten zijn, en beide validators "0 invalid" zeggen.

Testhaak in de pagina: `window.qte` (`files`, `xml`, `problems`, `usedBy`, `stims`, `cols`, `rows`, `item`, `reread`).

Stand 2026-12-04: per engine 119 controles en 40 axe-staten (58 + 61 controles; 10 + 12 + 18 axe), 138 geschreven
XML-bestanden (items, stimuli, manifesten; beide engines samen) geldig in libxml2 en Xerces.
