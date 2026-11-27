# Stap 7, variant B: bouwen en testen

Alle commando's draaien vanaf de root van de repo, na `pnpm install`. `<B>` staat voor
`docs/ontwerpen/07-toegankelijkheid/variant-b/bron`.

| Stap | Commando | Wat het doet |
|---|---|---|
| 1 | `sh <B>/build.sh` | Voegt `head.html`, `style.css`, `body.html`, `model.js` en `ui.js` samen tot `../index.html`. Geen engine nodig: deze stap rekent geen scores. |
| 2 | `node <B>/paths.mjs chromium` (of `webkit`) | Loopt de zes paden door (41 controles). De XML (eindstand en `materials.xml` met alle soorten materiaal) en schermafbeeldingen komen in `$OUT` (standaard `<tmpdir>/qti3-7-variant-b`). |
| 3 | `node <B>/axe.mjs chromium` (of `webkit`) | Draait axe op 16 toestanden, in licht en donker. |
| 4 | `node spec/tools/validate.mjs "$OUT"/*.xml` | Valideert de XML; ook met `validate-xerces.mjs`. |

Bestanden:
- `model.js`: het item als blokken met tekstsegmenten (elk segment kan `cat`, `ssml`, `tts`, `kw`,
  `lang` hebben), de 15 supports in docentwoorden, `speech()` (wat een voorleestool of schermlezer
  zegt), `a11yCheck()` (de accessibility check met aanbevolen acties), `itemXML()` en
  `pnpChanges()`.
- `ui.js`: vel met kantlijnballonnen, contextmenu (Shift+F10), dialogen (alternatief, glossary,
  vertaling, uitspraak, materialen), Properties › Accessibility, Read aloud (Web Speech API),
  Simulate PNP, sneltoetsen en de demo-knoppen.

De stijl komt uit de app: `packages/ui/src/tokens/tokens.css` en `shell.css`, plus de `overrides.css`
van 0b (ADR 0031).
