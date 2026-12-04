# Stap 10, variant B: bouwen en testen

Alle commando's draaien vanaf de root van de repo, na `pnpm install`. `<B>` staat voor
`docs/ontwerpen/10-pakketten-metadata/variant-b/bron`.

| Stap | Commando | Wat het doet |
|---|---|---|
| 1 | `node <B>/build-engine.mjs` | Bundelt de pakketlaag van `packages/qti-model` (`readPackage`, `upgradeManifest`, `createPackage`, `addItem`, `addFile`, `addResource`, `finalizePackage`, `refreshItemMetadata`, `writePackage`, `writeManifest`, `documentReferences`, `validatePackage`, `deriveQtiMetadata` …) en de zip-functies van `packages/platform` (`zipPackage`, `unzipPackage`, fflate) naar `engine.js` (IIFE `QtiEngine`). |
| 2 | `sh <B>/build.sh` | Voegt `head.html`, `style.css`, `body.html`, `engine.js`, `model.js` en `ui.js` samen tot `../index.html`. |
| 3 | `node <B>/paths.mjs chromium` (of `webkit`) | Loopt de zes paden en de schaal door (73 controles). Elk opgeslagen pakket wordt uitgepakt naar `$OUT` (standaard `<tmpdir>/qti3-10-variant-b`): `*-anyway-*` (opgeslagen met 1 fout), `*-bees-*` (na de reparatie), `*-loose-*` (los item als pakket). |
| 4 | `node <B>/axe.mjs chromium` (of `webkit`) | Draait axe op 22 toestanden, in licht en donker. |
| 5 | `node spec/tools/validate.mjs "$OUT"/*.xml` | Valideert manifests, items en stimuli; ook met `validate-xerces.mjs`. |

Bestanden:
- `model.js`: drie voorbeeldbestanden als echte zip/XML-bytes (een QTI 3.0.0-pakket van "een ander
  programma", een los item, een bank met 200 vragen), het open pakket als `QtiPackage` van het model,
  en wat het model nog niet heeft: een bestand hernoemen met alle links (`renameFile`), een link
  naar een ander bestand laten wijzen (`repoint`), een bestand verwijderen met zijn resource
  (`removeFile`), en de metadatavelden (LOM en CSM als `XmlElement`'s in de resource of het
  manifest). Openen, upgraden, afronden, schrijven en controleren gaan via `QtiEngine`.
- `ui.js`: titelbalk, pakketpaneel, vel, Properties, *File* (Info, Open, Save as, Check package),
  de dialogen (importverslag, *Links to files*, hernoemen, *Point to*, *Add files*, *Insert picture*,
  leerdoel, controle bij opslaan) en de demoknoppen.

De voorbeeldbestanden zijn opzettelijk niet in orde. Zo heeft het 3.0.0-pakket een AfA-variant, een
plaatje met een verkeerde hoofdletter, een ongebruikt logo, verouderde QTI-metadata bij q3, een
andere titel in de metadata van q5, een lege keuze in q6 en een item zonder taal (q8).

De stijl komt uit de app: `packages/ui/src/tokens/tokens.css` en `shell.css`, plus de `overrides.css`
van 0b (ADR 0031).
