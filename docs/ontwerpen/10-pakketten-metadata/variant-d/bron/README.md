# bron — stap 10 pakketten en metadata, variant D "The register"

`../index.html` wordt gebouwd met `node build.mjs`; `node build.mjs --check` faalt als hij afwijkt van de
bronnen (ook als `packages/qti-model` intussen is gewijzigd: dan opnieuw bouwen). Alles werkt met relatieve
paden vanuit de repo; eerst `pnpm install` (Playwright, axe en rolldown komen uit `apps/web`) en `spec/fetch.sh`
(XSD's voor de validators).

| Bestand | Wat |
|---|---|
| `shell.html` | schil, stijl en het statische deel van de pagina (basis uit stap 9 variant D, tokens ADR 0031), stijl van het register, de zes paden |
| `model.js` | dunne laag op de engine: `openPackage` (lezen, `upgradeManifest`, verslag: bijgewerkt / bewaard / vervalt / wijkt af), `openLooseItem`, `rowsOf` (rijen van het register, ook de ontbrekende bestanden), `lomOf`, `goalsOf`, `qtiMetaOf`, `derivedOf`, `syncAutomatic`, `syncPackageLanguages` (ADR 0038), `addLocalFile`, `listFile`, `repoint`, `dropReferences`, `packageProblems`, `prepareSave` (kopie, `finalizePackage`, etiketten, `writePackage`, `validatePackage`). Geen eigen manifestlogica |
| `app.js` | schil, het register (raster, selectie, Ctrl+D, sorteren), weergaven en filter, dialogen (Open, Add files, Rename or move, Remove, Missing file, Title, Language, Keywords, Learning goal, label in een andere taal, Save as a package, Check before saving), het verslag, Properties, Problems met oplossingen, menu's en toetsen |
| `engine-entry.ts` | ingang voor de bundel uit `packages/qti-model`: de `cp`-API (`readPackage`, `upgradeManifest`, `writePackage`, `createPackage`, `addItem`, `addStimulus`, `addFile`, `addResource`, `finalizePackage`, `renameFile`, `removeFile`, `documentReferences`, LOM- en CSM-functies, `deriveQtiMetadata`, `checkQtiMetadata`, `refreshItemMetadata`), `parseXml`, `serializeXml`, `validatePackage`, `formatMessage` |
| `samples/biology/` | pakket in CP 3.0.0 met acht items: `cell-1..3` delen `media/cell.png`; `root-5` verwijst naar een plaatje dat er niet is; `light-6/7` gebruiken `texts/photosynthesis.xml` (bij `light-7` ontbreekt de dependency en klopt de sleutel niet: AUTH-11); `seed-8` heeft geen `xml:lang` (AUTH-16); het etiket van `cell-2` zegt iets anders dan het item; een Nederlandse gedeelde tekst met `cpext:variant` en AfA DRD; `usage/stats.xml`; LOM-velden zonder scherm bij `cell-1`. De plaatjes en het ongebruikte `media/old-diagram.png` voegt `app.js` toe |
| `samples/loose/moss-item.xml` | het losse item van pad 6 |
| (in `app.js`) `bigPackage()` | *school-bank.zip*: 200 items, 10 gedeelde teksten, 150 plaatjes |
| `scripts/build-tokens.mjs`, `src/tokens/` | kopie van `packages/ui/scripts/build-tokens.mjs`; `build.mjs` kopieert de tokens van ADR 0031 |
| `lib.mjs` | statische server, Playwright/axe, beide XSD-validators, `open()` met de vaste controles |
| `run10a.mjs` | paden 1 tot 3: 3.0.0-pakket openen en het verslag lezen; plaatje hernoemen dat drie items gebruiken; ongebruikt bestand en ontbrekend bestand oplossen; daarnaast AUTH-16 "Set language", bestanden toevoegen, verwijderen met gebruikers |
| `run10b.mjs` | paden 4 tot 6: titel, taal, trefwoorden en een CASE-leerdoel; opslaan met een fout (beide keuzes); los item als pakket; daarnaast meertalig etiket, Ctrl+D, de pakketrij en de inhoudstaal, AfA DRD in het opslagverslag, het pakket van 200 items; schrijft elk opgeslagen pakket naar OUT |
| `run10c.mjs` | donker thema en forced colors: axe op tien staten elk |
| `test.mjs` | draait elke `run*.mjs` in Chromium en WebKit en valideert alle geschreven XML |

```sh
node docs/ontwerpen/10-pakketten-metadata/variant-d/bron/build.mjs --check
node docs/ontwerpen/10-pakketten-metadata/variant-d/bron/test.mjs           # ± 4 minuten
node docs/ontwerpen/10-pakketten-metadata/variant-d/bron/run10b.mjs webkit  # één script, met log
```

Een run is groen als elk script `BODY 0` meldt, geen `○` heeft, elke axe-staat `clean` is, er geen
paginafouten zijn, en beide validators "0 invalid" zeggen.

Testhaak in de pagina: `window.qte` (`rows`, `row`, `problems`, `files`, `text`, `manifest`, `saved`,
`savedPaths`, `report`, `usedBy`, `lom`, `goals`, `check`).

Stand 2026-12-04: per engine 116 controles en 47 axe-staten (51 + 65 controles; 13 + 14 + 20 axe), 40 geschreven
XML-bestanden (manifesten, items, gedeelde teksten; beide engines samen) geldig in libxml2 en Xerces.
`usage/stats.xml` gaat niet naar de validators: daar is geen XSD voor in `spec/`.
