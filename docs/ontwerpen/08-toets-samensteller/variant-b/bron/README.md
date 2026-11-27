# Stap 8, variant B: bouwen en testen

Alle commando's draaien vanaf de root van de repo, na `pnpm install`. `<B>` staat voor
`docs/ontwerpen/08-toets-samensteller/variant-b/bron`.

| Stap | Commando | Wat het doet |
|---|---|---|
| 1 | `node <B>/build-engine.mjs` | Bundelt `parseItem`, `parseDocument`, `createItemSession`, `createTestEnvironment`, `runOutcomeProcessing`, `createContext` en `evaluateRuleCondition` uit `packages/qti-model` naar `engine.js` (IIFE `QtiEngine`). Alleen nodig als de engine verandert. |
| 2 | `sh <B>/build.sh` | Voegt `head.html`, `style.css`, `body.html`, `engine.js`, `model.js` en `ui.js` samen tot `../index.html`. |
| 3 | `node <B>/paths.mjs chromium` (of `webkit`) | Loopt de zes paden en de schaal door (53 controles). De XML (toets, 60-vragentoets, een vraag) en schermafbeeldingen komen in `$OUT` (standaard `<tmpdir>/qti3-8-variant-b`). |
| 4 | `node <B>/axe.mjs chromium` (of `webkit`) | Draait axe op 13 toestanden, in licht en donker. |
| 5 | `node spec/tools/validate.mjs "$OUT"/*.xml` | Valideert de XML; ook met `validate-xerces.mjs`. |

Bestanden:
- `model.js`: het pakket (12 vragen, XML per vraag), de toets als plat overzicht (`rows`), de boom
  met overerving (`buildTree`, `effIsc`), sprongen en voorwaarden als zinnen, de herkenningsvorm van
  de outcome processing (`opRules`), `testXML`, `problems` (TEST-01 t/m 08) en de doorloop
  (`simulate`). In de doorloop komen alle getallen en voorwaarden uit de engine; selectie, volgorde
  en het volgen van sprongen staan hier, want de engine heeft (nog) geen toetssessie.
- `ui.js`: pakketlijst, overzicht (tree), Properties met herkomst, dialogen, Points, Rules, XML,
  Run through, sneltoetsen en de demo-knoppen.

De stijl komt uit de app: `packages/ui/src/tokens/tokens.css` en `shell.css`, plus de `overrides.css`
van 0b (ADR 0031).
