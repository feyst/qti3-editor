# Stap 5, variant B: bouwen en testen

Alle commando's draaien vanaf de root van de repo, na `pnpm install`. `<B>` staat voor
`docs/ontwerpen/05-feedback/variant-b/bron`.

| Stap | Commando | Wat het doet |
|---|---|---|
| 1 | `node <B>/build-engine.mjs` | Bundelt `parseItem`, `runResponseProcessing` en `createItemSession` uit `packages/qti-model` naar `engine.js` (IIFE `QtiEngine`). Alleen nodig als de engine verandert. |
| 2 | `sh <B>/build.sh` | Voegt `head.html`, `style.css`, `body.html`, `engine.js`, `model.js` en `ui.js` samen tot `../index.html`. |
| 3 | `node <B>/paths.mjs chromium` (of `webkit`) | Loopt de paden door. De XML en de schermafbeeldingen komen in `$OUT` (standaard `<tmpdir>/qti3-5-variant-b`). |
| 4 | `node <B>/axe.mjs chromium` (of `webkit`) | Draait axe op 9 toestanden, in licht en donker. |
| 5 | `node spec/tools/validate.mjs "$OUT"/*.xml` | Valideert de XML; ook met `validate-xerces.mjs`. |

De stijl komt uit de app: `packages/ui/src/tokens/tokens.css` en `shell.css`, plus de `overrides.css`
van 0b (ADR 0031).
