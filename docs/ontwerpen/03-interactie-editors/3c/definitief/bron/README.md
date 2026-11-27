# Bron en tests — stap 3c definitief

| Bestand | Wat |
|---|---|
| `shell.html` | Kop, stijl (tokens van ADR 0031 + de blokken "ADR 0032" en "ADR 0031" onderaan de stijl), iconen en de schil |
| `app.js` | Model, weergave (bijwerken ter plekke), zinnen (`SENT`), Properties, Problems, Try it, XML |
| `build.sh` | `sh build.sh` schrijft `../index.html` (shell + script) |
| `test-paths.mjs` | De zes paden van de brief, alleen met het toetsenbord, plus regels en XML |
| `test-extra.mjs` | Voorbeeldinhoud, zeldzame opties, muis op de slider, ADR 0010, modulestatus, axe op 29 toestanden |

```sh
sh build.sh
node test-paths.mjs chromium && node test-paths.mjs webkit
node test-extra.mjs chromium && node test-extra.mjs webkit
node ../../../../../spec/tools/validate.mjs out
node ../../../../../spec/tools/validate-xerces.mjs out
```

De tests schrijven XML en schermafdrukken naar `out/` (niet in git). Playwright en axe-core
komen uit de `node_modules` van de repo. De tests falen ook als de focus op `body` valt of een
veld tijdens een wijziging verlaat.
