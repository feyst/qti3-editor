# bron — stap 4 scoring, definitief "The score sheet" (ADR 0034)

`../index.html` wordt gebouwd met `node build.mjs`; `node build.mjs --check` faalt als hij afwijkt van de
bronnen. Alles werkt met relatieve paden vanuit de repo; eerst `pnpm install` (Playwright, axe en rolldown
komen uit `apps/web`) en `spec/fetch.sh` (XSD's voor de validators).

| Bestand | Wat |
|---|---|
| `shell.html` | schil, stijl en het statische deel van de pagina |
| `fn.js` | de expressietaal: tabel met alle 64 expressies (groepen A–G), tokenizer, parser, printer, typecontrole (EXPR-01–04, TPL-02), i18n-sleutels (en/nl), zinnen in gewone taal en de zoek-rangorde |
| `model.js` | item lezen (DOMParser) en schrijven, standaardscoring (ADR 0029), herkenning, MAXSCORE, controles op declaraties en regels, de paden van de trace (`rulePaths`, `exprPaths`) en de vertaling van trace-events naar rijen (`runScoring`) |
| `trace.js` | roept de RP-engine aan met zijn trace-callback (`packages/qti-model/src/rp/trace.ts`, `scoring.md` §8); geen eigen rekenwerk |
| `app.js` | schil, itemweergave, tabbladen Points en Variables |
| `rules.js` | tabblad Rules (treegrid, formulebalk), regelbewerkingen, overgangen tussen lagen, dialogen (Insert function, Function arguments, Evaluate formula, New variable, Add a grade), Try scoring, gebeurtenissen |
| `engine-entry.ts` | ingang voor de bundel van de RP-engine van `packages/qti-model` (rolldown, IIFE `QtiRp`) |
| `samples/` | de vijf items die het prototype opent; `every-expression.xml` wordt gemaakt door `make-sample.mjs` (`--check`) |
| `scripts/build-tokens.mjs`, `src/tokens/` | ongewijzigde kopie van `packages/ui/scripts/build-tokens.mjs`; `build.mjs` kopieert `00b-visuele-herziening/definitief/tokens.json` (ADR 0031) erheen en plakt de CSS in de pagina |
| `build.mjs` | bouwt `../index.html` (`--check`) |
| `lib.mjs` | statische server op `docs/`, Playwright/axe, `OUTDIR`, beide XSD-validators, `canonical()` (C14N), en `open()` met de vaste controles (focus nooit op body, axe, paginafouten) |
| `run4a.mjs` | paden 1 en 2 (Points: punten per antwoord, marge ±0,5) |
| `run4b.mjs` | paden 3–6 (standaard → eigen regels → Shift+↓ en Ctrl+Shift+I → "beide goed: 3, anders de som", concept, kiezer per gat met kant-en-klare waarden en zoek-rangorde, Function arguments, voorbeeldleerlingen als kolommen, Ctrl+Shift+R, één live region, cijfertabel, Evaluate formula, Ctrl+Z) |
| `run4c.mjs` | gebieden met punten (de pen van ADR 0027, toetsenbord), bereik, extern scoren, het referentie-item met alle 64 expressies via het menu, printen ↔ parsen, verliesvrij lezen/schrijven van alle items (C14N), template-URL-varianten, treegrid-toetsen, Variables (template, context, match table, hernoemen, nieuwe variabele), "Back to standard…" met verlies |
| `run4d.mjs` | donker thema en forced colors: axe op alle tabbladen, de itemweergave en twee dialogen |
| `run4e.mjs` | overnames en herstelpunten van ADR 0034 die de paden niet raken: adaptief + ADAPT-01, lexicale vorm, de afwijkende regel, stap maken, naar de regel die SCORE zette, MAXSCORE "set by you"/leeg, F8, groepsnaam (verliesvrij), i18n |
| `test.mjs` | draait elke `run*.mjs` in Chromium en WebKit en valideert alle geschreven XML |

```sh
node docs/ontwerpen/04-scoring/definitief/bron/build.mjs --check
node docs/ontwerpen/04-scoring/definitief/bron/make-sample.mjs --check
node docs/ontwerpen/04-scoring/definitief/bron/test.mjs
node docs/ontwerpen/04-scoring/definitief/bron/run4b.mjs webkit      # één script, met log
```

Een run is groen als elk script `BODY 0` meldt, geen `○` (mislukte controle) heeft, elke axe-staat
`clean` is en er geen paginafouten zijn, en als beide validators "0 invalid" zeggen.
