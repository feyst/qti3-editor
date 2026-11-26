# Bron van 0b/variant-c

| Script | Wat |
|---|---|
| `build.mjs` | bouwt `../tokens.css` uit `../tokens.json` met het echte `packages/ui/scripts/build-tokens.mjs` (zonder `packages/ui` te wijzigen) |
| `stylepage.mjs` | schrijft `../index.html` en `out/contrast.md`; faalt als een paar uit `contrast-pairs.json` onder zijn eis komt |
| `shoot.mjs` | schermafbeeldingen van de echte app, licht en donker, met de variant erover; `--base` voor de huidige stijl; `--contrast` drukt de paren af |
| `app-fixes.css` | twee lay-outfouten van de app van nu, alleen voor de foto's |

De app voor de foto's is een e2e-build in een eigen map, statisch geserveerd:

```
cd apps/web && pnpm exec vite build --mode e2e --outDir /tmp/qe-0b-c --emptyOutDir
cd /tmp/qe-0b-c && python3 -m http.server 4392 --bind 127.0.0.1
cd docs/ontwerpen/00b-visuele-herziening/variant-c/bron
node build.mjs && node stylepage.mjs && node shoot.mjs --base && node shoot.mjs
```

`out/` is tussenresultaat en wordt niet gecommit.
