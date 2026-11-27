# bron — stap 5 feedback, variant D "Who sees what"

`../index.html` wordt gebouwd met `node build.mjs`; `node build.mjs --check` faalt als hij afwijkt van de
bronnen. Alles werkt met relatieve paden vanuit de repo; eerst `pnpm install` (Playwright, axe en rolldown komen
uit `apps/web`) en `spec/fetch.sh` (XSD's voor de validators).

| Bestand | Wat |
|---|---|
| `shell.html` | schil, stijl en het statische deel van de pagina (basisstijl overgenomen uit de werkmap van stap 4) |
| `fn.js` | ongewijzigde kopie van de formuletaal van stap 4 (`04-scoring/variant-a/bron/fn.js`): parser, printer, typecontrole, zinnen |
| `model.js` | item lezen en schrijven, voorwaarden in gewone taal → marks en regels (ADR 0029 §2, §2a, §2b), herkenning (letterlijk: standaardvorm opnieuw schrijven en vergelijken), voorbeeldleerlingen, de item-sessie per leerling |
| `app.js` | schil, vel met blokmodel, dialoog Add feedback, tabel Who sees what, Show as, Properties, werkmap (Points · Variables · Rules), Add a feedback rule, Try it, probleemlijst |
| `engine-entry.ts` | ingang voor de bundel: `createItemSession`, `runResponseProcessing`, `parseXml` en de regelcatalogus (`validate`, `formatMessage`) van `packages/qti-model` |
| `samples/` | 1–5 zijn de tabbladen; `6-hint-example.xml` is een kopie van `docs/besluiten/voorbeelden/0029-adaptief-hint-feedback.xml` (pad 6, herkenning) |
| `scripts/build-tokens.mjs`, `src/tokens/` | kopie van `packages/ui/scripts/build-tokens.mjs`; `build.mjs` kopieert de tokens van ADR 0031 |
| `lib.mjs` | statische server, Playwright/axe, beide XSD-validators, `open()` met de vaste controles (kopie uit stap 4) |
| `run5a.mjs` | paden 1 en 2 (pop-up bij goed/fout, feedback in elk antwoord) + Try it met de pop-up als dialoog |
| `run5b.mjs` | paden 3 en 4 (score ≥ 2; hintknop, hinttekst en fout-feedback binnen de guard) |
| `run5c.mjs` | paden 5 en 6 (feedbackregel in Rules, FB-01, step by step + ADAPT-01; Show as en Try it op het ADR 0029-voorbeeld) |
| `run5d.mjs` | donker thema en forced colors: axe op vel, dialoog, Show as, Problems, Rules, Try it |
| `test.mjs` | draait elke `run*.mjs` in Chromium en WebKit en valideert alle geschreven XML |

```sh
node docs/ontwerpen/05-feedback/variant-d/bron/build.mjs --check
node docs/ontwerpen/05-feedback/variant-d/bron/test.mjs
node docs/ontwerpen/05-feedback/variant-d/bron/run5c.mjs webkit      # één script, met log
```

Een run is groen als elk script `BODY 0` meldt, geen `○` heeft, elke axe-staat `clean` is, er geen
paginafouten zijn, en beide validators "0 invalid" zeggen.
