# Bron van variant C (stap 11)

`../index.html` is gebouwd; bewerk de bestanden hier en bouw opnieuw.

| Bestand | Wat |
|---|---|
| `shell.html` | stijl (tokens van ADR 0031) en de schil (ADR 0012) |
| `engine-entry.ts` | wat uit `packages/qti-model` wordt gebundeld als `QtiRp`: parser, `validate`, `checkSerializable`, `fixesFor`/`applyFix`, `createItemSession`, `checkResponses`, `previewSignals`/`previewScenarios` |
| `fixtures.js` | het voorbeeldpakket: acht vragen voor de zes paden en een bank van 200 |
| `core.js` | documenten, meldingen (XSD, regels, signalen, upgrade), het toepassen van de oplossingen van het model, hoe een regel en een expressie in woorden staan |
| `try.js` | de afname: scenario, starten, trekken en vastzetten, inleveren, het verslag |
| `ui.js` | pagina, kantlijn, Properties, Checkup, toetsenbord; testhaken in `window.__qe` |
| `build.mjs` | bouwt `../index.html` (rolldown uit de repo) |
| `lib.mjs` | Playwright en axe uit de repo, hulpfuncties voor de tests |
| `test-paths.mjs` | de zes paden van de brief, alleen met het toetsenbord |
| `test-extra.mjs` | axe op elke toestand (licht en donker) en alles buiten de zes paden |

```
node build.mjs
node test-paths.mjs chromium      # en webkit
node test-extra.mjs chromium      # en webkit
node ../../../../../spec/tools/validate.mjs out
node ../../../../../spec/tools/validate-xerces.mjs out
```

De tests schrijven de XML van de vragen (begin, na de paden, na de extra's) naar `out/` (niet in
git); de twee validators lopen daarover. Geen eigen scoring of validatie: elke score, elke regel die
liep, elke melding en elke oplossing komt uit het model, net als de vraag of een antwoord geldig is
en het vastzetten van een templatewaarde. Eigen code is er alleen voor wat de player doet (tekenen,
schudden, feedback tonen of verbergen); zie de rationale.
