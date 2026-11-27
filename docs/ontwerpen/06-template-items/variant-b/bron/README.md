# Stap 6, variant B: bouwen en testen

Alle commando's draaien vanaf de root van de repo, na `pnpm install`. `<B>` staat voor
`docs/ontwerpen/06-template-items/variant-b/bron`.

| Stap | Commando | Wat het doet |
|---|---|---|
| 1 | `node <B>/build-engine.mjs` | Bundelt `parseItem`, `runResponseProcessing`, `runTemplateProcessing` en `createItemSession` uit `packages/qti-model` naar `engine.js` (IIFE `QtiEngine`). Alleen nodig als de engine verandert. |
| 2 | `sh <B>/build.sh` | Voegt `head.html`, `style.css`, `body.html`, `engine.js`, `model.js` en `ui.js` samen tot `../index.html`. |
| 3 | `node <B>/paths.mjs chromium` (of `webkit`) | Loopt de zes paden door (33 controles). De XML en een schermafbeelding komen in `$OUT` (standaard `<tmpdir>/qti3-6-variant-b`). |
| 4 | `node <B>/axe.mjs chromium` (of `webkit`) | Draait axe op 9 toestanden, in licht en donker. |
| 5 | `node spec/tools/validate.mjs "$OUT"/*.xml` | Valideert de XML; ook met `validate-xerces.mjs`. |

Bestanden:
- `model.js`: het item, de formuleparser (`a × b` → QTI-expressie), de herkenningsvorm van de
  template processing, de XML, de trekkingen (`rng(seed)` + `runTemplateProcessing`), Try it
  (`createItemSession`) en de getalopmaak (printf-subset).
- `ui.js`: vel met velden, trekkingenstrook, Variables, Rules, Properties, dialogen, sneltoetsen
  (Ctrl+F9, Alt+F9, F9, Ctrl+Z) en de demo-knoppen.

De stijl komt uit de app: `packages/ui/src/tokens/tokens.css` en `shell.css`, plus de `overrides.css`
van 0b (ADR 0031).
