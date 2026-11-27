# Stap 4, variant B: bouwen en testen

Alle commando's draaien vanaf de root van de repo, na `pnpm install`. `<B>` staat voor
`docs/ontwerpen/04-scoring/variant-b/bron`.

| Stap | Commando | Wat het doet |
|---|---|---|
| 1 | `node <B>/build-engine.mjs` | Bundelt de echte RP-engine (`packages/qti-model`: `parseItem`, `runResponseProcessing`) via de vite van de repo naar `engine.js` (IIFE `QtiEngine`). Alleen nodig als de engine verandert. |
| 2 | `sh <B>/build.sh` | Voegt de onderdelen samen tot `../index.html`. |
| 3 | `node <B>/paths.mjs chromium` (of `webkit`) | Loopt de zes paden door. De XML en de schermafbeeldingen komen in `$OUT` (standaard `<tmpdir>/qti3-4-variant-b`). |
| 4 | `node <B>/axe.mjs chromium` (of `webkit`) | Draait axe op 8 toestanden, in licht en donker. |
| 5 | `node spec/tools/validate.mjs "$OUT"/*.xml` | Valideert de XML; ook met `validate-xerces.mjs`. |

De onderdelen van `index.html`:

| Bestand | Inhoud |
|---|---|
| `head.html` | Laadt de tokens en `shell.css` van de app, en de `overrides.css` van 0b (ADR 0031). |
| `style.css` | De opmaak van dit prototype, alleen met `--qe-*`-tokens. |
| `body.html` | De opbouw van de pagina. |
| `catalog.js` | De 64 expressies. |
| `model.js` | Standaardvorm, typen, zinnen, trace en XML. |
| `ui.js` | De weergave en de interactie. |
