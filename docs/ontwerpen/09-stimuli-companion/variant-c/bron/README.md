# Bron en tests — stap 9, variant C

| Bestand | Wat |
|---|---|
| `shell.html` | Kop, stijl (tokens van ADR 0031; het blok "Step 9, variant C" onderaan de stijl) en de schil met het pakketpaneel |
| `engine-entry.ts` | Wat het prototype uit `packages/qti-model` gebruikt: `parseXml`, `parseItem`, `parseStimulus`, `createPackage`, `addItem`, `addStimulus`, `addFile`, `finalizePackage`, `getResources`, `writeManifest`, `validatePackage`, `checkSerializable`, `formatMessage` |
| `app.js` | Model, de XML van vragen en stimuli, het pakket en de check via het model, het vel met gedeelde gebieden, de hulpmiddelentabel, Properties |
| `build.mjs` | `node build.mjs` bundelt het model met rolldown en schrijft `../index.html` |
| `lib.mjs` | Gedeelde opzet van de tests (Playwright en axe-core uit de `node_modules` van de repo) |
| `test-paths.mjs` | De zes paden van de brief, alleen met het toetsenbord |
| `test-extra.mjs` | Eigen document, stylesheet en catalog, plaatsen, PKG-03, hulpmiddelen, axe |

```sh
node build.mjs
node test-paths.mjs chromium && node test-paths.mjs webkit
node test-extra.mjs chromium && node test-extra.mjs webkit
node ../../../../../spec/tools/validate.mjs out
node ../../../../../spec/tools/validate-xerces.mjs out
```

De tests schrijven per toestand een map met de bestanden van het pakket (vragen, stimuli,
`imsmanifest.xml`) en schermafdrukken naar `out/` (niet in git). `index.html` bevat het gebundelde
model: na een wijziging in `packages/qti-model/src` opnieuw bouwen.
