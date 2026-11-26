# bron — 0b definitief

Bron is `../tokens.json` en `../overrides.css`; relatieve paden vanuit de repo, eerst `pnpm install`.

| Bestand | Wat |
|---|---|
| `scripts/build-tokens.mjs` | ongewijzigde kopie van `packages/ui/scripts/build-tokens.mjs` (maakt `src/tokens/tokens.css`) |
| `contrast.mjs` | WCAG-contrast van 47 paren in licht en donker; exit 1 bij een fout |
| `capture.mjs` | bouwt `apps/web` (e2e) in een tijdelijke map, laadt tokens + overrides over de app-CSS en fotografeert naar `../screenshots/` in Chromium en WebKit (licht, donker, forced colors), met axe per scherm. `ENGINES=webkit` voor één engine, `--no-build` om de laatste build te hergebruiken. |

```sh
node docs/ontwerpen/00b-visuele-herziening/definitief/bron/contrast.mjs
node docs/ontwerpen/00b-visuele-herziening/definitief/bron/capture.mjs
```
