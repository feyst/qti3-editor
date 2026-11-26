# bron — 0b variant A "De Office-familie"

Bron is `../tokens.json` en `../overrides.css`. Alles hier gebruikt relatieve paden vanuit de repo;
eerst `pnpm install` (Playwright en axe komen uit `apps/web`).

| Bestand | Wat |
|---|---|
| `scripts/build-tokens.mjs` | ongewijzigde kopie van `packages/ui/scripts/build-tokens.mjs`; maakt `src/tokens/tokens.css` uit `src/tokens/tokens.json` (bewijs dat de set bruikbaar is) |
| `src/tokens/tokens.json` | kopie van `../tokens.json`, door de scripts bijgewerkt vóór het bouwen |
| `src/tokens/tokens.css` | gegenereerd |
| `contrast.mjs` | WCAG-contrast van 47 paren in licht en donker; exit 1 bij een fout. `--json` voor de stijlpagina |
| `capture.mjs` | bouwt de echte app (`apps/web`, e2e-modus) in een tijdelijke map, laadt de variant over de eigen CSS heen en fotografeert Start, item met meerkeuze + Properties, open menu, problemenlijst, dialoog, smal scherm (licht + donker) en geforceerde kleuren naar `../screenshots/`, met axe per scherm. `--baseline` fotografeert de huidige stijl in een tijdelijke map. |
| `build-stylepage.mjs` | maakt `../index.html` (de echte `shell.css` en `app.css` + deze tokens en overrides, ingebed) |

```sh
node docs/ontwerpen/00b-visuele-herziening/variant-a/bron/contrast.mjs
node docs/ontwerpen/00b-visuele-herziening/variant-a/bron/capture.mjs
node docs/ontwerpen/00b-visuele-herziening/variant-a/bron/build-stylepage.mjs
```

Overnemen in `packages/ui`: `tokens.json` vervangen, `pnpm --filter @qti3-editor/ui tokens`,
`overrides.css` verdelen over `shell.css` (schil) en `apps/web/src/app.css` (vel), en in
`tokens.test.ts` de twee oude waarden (`h-ctrl`, `radius`) bijwerken.
