# Bron en tests — stap 7, variant C

| Bestand | Wat |
|---|---|
| `shell.html` | Kop, stijl (tokens van ADR 0031; het blok "Step 7, variant C" onderaan de stijl) en de schil |
| `engine-entry.ts` | Wat het prototype uit `packages/qti-model` gebruikt: `parseXml`, `validate`, `checkSerializable`, `formatMessage` |
| `app.js` | Model, de XML van het item, de check via het model, Read as op de geparste XML, het vel met de kantlijn, Properties |
| `build.mjs` | `node build.mjs` bundelt het model met rolldown (zoals stap 4 en 6) en schrijft `../index.html` |
| `lib.mjs` | Gedeelde opzet van de tests (Playwright en axe-core uit de `node_modules` van de repo) |
| `test-paths.mjs` | De zes paden van de brief, alleen met het toetsenbord |
| `test-extra.mjs` | Alle soorten notities, hulpmiddelen en uitspraak, ARIA, regels van het model, Read as, axe |

```sh
node build.mjs
node test-paths.mjs chromium && node test-paths.mjs webkit
node test-extra.mjs chromium && node test-extra.mjs webkit
node ../../../../../spec/tools/validate.mjs out
node ../../../../../spec/tools/validate-xerces.mjs out
```

`index.html` bevat het gebundelde model: na een wijziging in `packages/qti-model/src/validation`
opnieuw bouwen. De tests schrijven XML en schermafdrukken naar `out/` (niet in git) en falen ook
als de focus op `body` valt.
