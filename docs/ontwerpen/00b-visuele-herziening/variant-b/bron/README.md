# Variant B (0b): bouwen en testen

Alle commando's draaien vanaf de root van de repo. `<B>` staat voor
`docs/ontwerpen/00b-visuele-herziening/variant-b/bron`.

1. **Tokens genereren.**
   ```sh
   sh <B>/build.sh
   ```
   Dit draait de ongewijzigde `packages/ui/scripts/build-tokens.mjs` op `../tokens.json`, schrijft
   `<B>/tokens.css` en controleert het contrast (`contrast.mjs`).
2. **De echte app bouwen en serveren.**
   ```sh
   (cd apps/web && pnpm exec vite build --mode e2e --outDir <map>)
   (cd <map> && python3 -m http.server 4291 --bind 127.0.0.1)
   ```
3. **Schermafbeeldingen maken.** Voeg `--webkit` toe voor WebKit en `--baseline` voor de huidige
   stijl zonder variant B.
   ```sh
   node <B>/shots.mjs http://127.0.0.1:4291 docs/ontwerpen/00b-visuele-herziening/variant-b/screenshots
   ```
4. **Toegankelijkheid controleren.** Draai axe op de app, eventueel met `--webkit`:
   ```sh
   node <B>/axe.mjs http://127.0.0.1:4291
   ```
   De contrasttabel als markdown krijg je met `node <B>/contrast.mjs --md`.

## Overnemen in de app

Dit doet frontend zodra de jury heeft gekozen:
- kopieer `../tokens.json` naar `packages/ui/src/tokens/tokens.json` en draai
  `pnpm --filter @qti3-editor/ui tokens`;
- voeg `../overrides.css` samen met `packages/ui/src/styles/shell.css` en `apps/web/src/app.css`;
- pas in `tokens.test.ts` de verwachte `--qe-h-ctrl` (2rem) en `--qe-radius` (6px) aan.
