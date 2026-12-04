# Stap 9, variant B: bouwen en testen

Alle commando's draaien vanaf de root van de repo, na `pnpm install`. `<B>` staat voor
`docs/ontwerpen/09-stimuli-companion/variant-b/bron`.

| Stap | Commando | Wat het doet |
|---|---|---|
| 1 | `node <B>/build-engine.mjs` | Bundelt `parseItem`, `parseStimulus`, `parseDocument`, `createManifest`, `addResource`, `writeManifest`, `getResources`, `validatePackage` en `formatMessage` uit `packages/qti-model` naar `engine.js` (IIFE `QtiEngine`). Alleen nodig als het model verandert. |
| 2 | `sh <B>/build.sh` | Voegt `head.html`, `style.css`, `body.html`, `engine.js`, `model.js` en `ui.js` samen tot `../index.html`. |
| 3 | `node <B>/paths.mjs chromium` (of `webkit`) | Loopt de zes paden, de andere problemen (CAT-01, CAT-03) en de eigenschappen van een stimulus door (62 controles). De XML (6 items, 2 stimuli, manifest) en schermafbeeldingen komen in `$OUT` (standaard `<tmpdir>/qti3-9-variant-b`). |
| 4 | `node <B>/axe.mjs chromium` (of `webkit`) | Draait axe op 15 toestanden, in licht en donker. |
| 5 | `node spec/tools/validate.mjs "$OUT"/*.xml` | Valideert de XML; ook met `validate-xerces.mjs`. |

Bestanden:
- `model.js`: het pakket (6 vragen over bijen, 1 stimulus met een tabel), XML per item en
  stimulus (`itemXML`, `stimXML`, `matXML`), de resources en dependencies van het pakket
  (`resources`, met `createManifest`/`addResource` uit het model) en de controle
  (`checkPackage` = `validatePackage` over alle documenten, met het manifest als context). Geen
  eigen regels.
- `ui.js`: pakketpaneel, het vel met de grijze gedeelde tekst, bewerken als koptekst
  (`startEdit`, de waarschuwingsbalk), de dialogen (*Make shared text*, *Use in other questions*,
  *Place*, *Insert shared text*, *Materials* voor een selectie, glossarium), de problemenlijst
  met oplossingen, sneltoetsen en de demoknoppen.

De beginstand is met opzet beschadigd: q6 wijst naar een stimulus die niet bestaat (STIM-01),
q5 heeft een formuleblad dat niet in het pakket zit (CAT-03) en *Bee facts* markeert "drone" als
glossariumwoord zonder uitleg (CAT-01; die stimulus is daardoor ook XSD-ongeldig, IDREF). De
XML in `$OUT` is de eindstand na de reparaties, en die is geldig.

De stijl komt uit de app: `packages/ui/src/tokens/tokens.css` en `shell.css`, plus de `overrides.css`
van 0b (ADR 0031).
