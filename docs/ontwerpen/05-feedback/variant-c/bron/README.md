# Bron en tests — stap 5, variant C

| Bestand | Wat |
|---|---|
| `shell.html` | Kop, stijl (tokens van ADR 0031; het blok "Step 5, variant C" onderaan de stijl) en de schil |
| `catalog.js`, `engine.js` | De expressietabel, de evaluator en de XML van regels uit stap 4 variant C, ongewijzigd |
| `app.js` | Model, voorwaarden → regels, situaties en sessie, het vel, de zin, de lijst, de Rules-tab, Try it, de XML |
| `build.sh` | `sh build.sh` schrijft `../index.html` |
| `lib.mjs` | Gedeelde opzet van de tests (Playwright en axe-core uit de `node_modules` van de repo) |
| `test-paths.mjs` | De zes paden van de brief, alleen met het toetsenbord |
| `test-extra.mjs` | Template, show/hide, soorten, situaties, lijst, problemen, eigen regels, axe |

```sh
sh build.sh
node test-paths.mjs chromium && node test-paths.mjs webkit
node test-extra.mjs chromium && node test-extra.mjs webkit
node ../../../../../spec/tools/validate.mjs out
node ../../../../../spec/tools/validate-xerces.mjs out
```

De tests schrijven XML en schermafdrukken naar `out/` (niet in git) en falen ook als de focus op
`body` valt.
