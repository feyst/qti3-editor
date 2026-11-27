# Bron en tests — stap 4, variant C

| Bestand | Wat |
|---|---|
| `shell.html` | Kop, stijl (tokens van ADR 0031; het blok "Step 4, variant C" onderaan de stijl) en de schil |
| `catalog.js` | De expressietaal als één tabel: naam, zin, operanden met hun soort, attributen, resultaat, NULL-gedrag |
| `engine.js` | Soorten en controles, de zin van een expressie, een kleine evaluator (ADR 0018), de XML van regels |
| `app.js` | Model, standaardvorm en herkenning (ADR 0029), het blad, de kiezer, Variables, Properties, Problems, de XML van het item |
| `build.sh` | `sh build.sh` schrijft `../index.html` |
| `lib.mjs` | Gedeelde opzet van de tests (Playwright en axe-core uit de `node_modules` van de repo) |
| `test-paths.mjs` | De zes paden van de brief, alleen met het toetsenbord |
| `test-extra.mjs` | Lagen heen en terug, template, gebieden, soorten die niet passen, alle expressies, axe |

```sh
sh build.sh
node test-paths.mjs chromium && node test-paths.mjs webkit
node test-extra.mjs chromium && node test-extra.mjs webkit
node ../../../../../spec/tools/validate.mjs out
node ../../../../../spec/tools/validate-xerces.mjs out
```

De tests schrijven XML en schermafdrukken naar `out/` (niet in git) en falen ook als de focus op
`body` valt.
