# Bron en tests — stap 6, variant C

| Bestand | Wat |
|---|---|
| `shell.html` | Kop, stijl (tokens van ADR 0031; het blok "Step 6, variant C" onderaan de stijl) en de schil |
| `engine-entry.ts` | Wat het prototype uit `packages/qti-model` gebruikt: `parseItem`, `runTemplateProcessing`, `createItemSession`, `seededRandom` |
| `formula.js` | Formules in de notatie van de werkmap lezen, typeren, terugschrijven en als XML schrijven (geen evaluatie) |
| `app.js` | Model, de XML van het item, trekkingen via de engine, het vel, de zinnen, de trekkingstabel, de Rules-tab, Try it |
| `build.mjs` | `node build.mjs` bundelt de engine met rolldown (zoals stap 4) en schrijft `../index.html` |
| `lib.mjs` | Gedeelde opzet van de tests (Playwright en axe-core uit de `node_modules` van de repo) |
| `test-paths.mjs` | De zes paden van de brief, alleen met het toetsenbord |
| `test-extra.mjs` | Soorten waarden, formules, voorwaarden, afdrukinstellingen, Rules-tab, axe |

```sh
node build.mjs
node test-paths.mjs chromium && node test-paths.mjs webkit
node test-extra.mjs chromium && node test-extra.mjs webkit
node ../../../../../spec/tools/validate.mjs out
node ../../../../../spec/tools/validate-xerces.mjs out
```

`index.html` bevat de gebundelde engine: na een wijziging in `packages/qti-model/src/rp` opnieuw
bouwen. De tests schrijven XML en schermafdrukken naar `out/` (niet in git) en falen ook als de
focus op `body` valt.
