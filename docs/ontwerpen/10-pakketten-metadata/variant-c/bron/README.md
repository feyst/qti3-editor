# Bron van variant C (stap 10)

`../index.html` is gebouwd; bewerk de bestanden hier en bouw opnieuw.

| Bestand | Wat |
|---|---|
| `shell.html` | stijl (tokens van ADR 0031) en de schil (ADR 0012) |
| `engine-entry.ts` | wat uit `packages/qti-model` (cp + validatie) wordt gebundeld als `QtiRp`; plus het voorstel `renameFile` en `removeFile` |
| `fixtures.js` | de voorbeeldbestanden: 3.0.0-pakket "Tides" (8 vragen), de losse vraag |
| `label.js` | LOM en CSM lezen en schrijven; tabel `LINES` met elke LOM-regel |
| `core.js` | toestand, index (wie gebruikt wat), wijzigingen, aankomstverslag, controle, zip |
| `ui.js` | paklijst, etiket, dialogen, toetsenbord; testhaken in `window.__qe` |
| `build.mjs` | bouwt `../index.html` (rolldown uit de repo) |
| `lib.mjs` | Playwright en axe uit de repo, hulpfuncties voor de tests |
| `test-paths.mjs` | de zes paden van de brief, alleen met het toetsenbord |
| `test-extra.mjs` | axe op elke toestand en alles buiten de zes paden |

```
node build.mjs
node test-paths.mjs chromium      # en webkit
node test-extra.mjs chromium      # en webkit
node ../../../../../spec/tools/validate.mjs out
node ../../../../../spec/tools/validate-xerces.mjs out
```

De tests schrijven het manifest en elk QTI-document van de opgeslagen zips naar `out/` (niet in git);
de twee validators lopen daarover. Geen eigen manifestlogica: lezen, schrijven, upgraden, metadata
afleiden en valideren doet het model. Eigen code is er alleen voor wat het model nog niet heeft
(`renameFile`, `removeFile`, LOM/CSM in `label.js`); zie de rationale.
